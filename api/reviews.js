import { query, getPool, refreshSiteStatsSnapshot } from './_lib/db.js';
import { verifyToken, requireRole, recordAuditLog, verifyStudentToken, logStudentActivity } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { collegeId, status } = req.query || {};
      const isAdmin = Boolean(verifyToken(req));
      const conditions = ['1=1'];
      const params = [];
      let p = 1;

      if (collegeId) {
        params.push(parseInt(collegeId, 10));
        conditions.push(`r.college_id = $${p++}`);
      }

      if (!isAdmin) {
        conditions.push(`r.status = 'APPROVED'`);
      } else if (status && status !== 'ALL') {
        params.push(status);
        conditions.push(`r.status = $${p++}`);
      }

      const { rows } = await query(
        `SELECT r.*, c.name AS college_name
         FROM reviews r
         LEFT JOIN colleges c ON c.id = r.college_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY r.created_at DESC
         LIMIT 200`,
        params
      );

      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        reviews: rows.map((r) => ({
          id: r.id,
          collegeId: r.college_id,
          collegeName: r.college_name || '',
          authorName: r.author_name,
          rating: Number(r.rating),
          content: r.content,
          status: r.status,
          reviewType: r.review_type,
          fieldName: r.field_name,
          createdAt: r.created_at,
          timestamp: new Date(r.created_at).toLocaleDateString(),
        })),
      });
    }

    if (req.method === 'POST') {
      const { collegeId, authorName, rating = 5, content, reviewType = 'REVIEW', fieldName = '' } = req.body || {};
      if (!collegeId || !authorName || !content) {
        return res.status(400).json({ error: 'collegeId, authorName, and content are required.' });
      }

      const loggedStudent = verifyStudentToken(req);
      const { rows } = await query(
        `INSERT INTO reviews (college_id, author_name, rating, content, status, review_type, field_name, student_id, student_code)
         VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, $7, $8)
         RETURNING *`,
        [
          Number(collegeId),
          String(authorName).trim(),
          Math.min(5, Math.max(1, Number(rating) || 5)),
          String(content).trim(),
          String(reviewType),
          String(fieldName),
          loggedStudent ? loggedStudent.id : null,
          loggedStudent ? loggedStudent.studentCode : '',
        ]
      );

      if (loggedStudent) {
        await logStudentActivity({
          studentId: loggedStudent.id,
          studentCode: loggedStudent.studentCode,
          activityType: 'REVIEW_SUBMIT',
          pagePath: `/colleges/${collegeId}`,
          collegeId: Number(collegeId),
          metadata: { reviewType: String(reviewType), rating: Number(rating) || 5 },
          req,
        });
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(
        { name: String(authorName).trim(), role: 'PUBLIC' },
        reviewType === 'INACCURACY' ? 'Inaccuracy Report' : 'Review Submitted',
        `College #${collegeId}: ${String(content).slice(0, 80)}`
      );

      return res.status(201).json({ success: true, review: rows[0] });
    }

    if (req.method === 'PUT') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const { id, status } = req.body || {};
      if (!id || !['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
        return res.status(400).json({ error: 'Valid id and status (APPROVED/REJECTED/PENDING) required.' });
      }

      const db = getPool();
      const { rows } = await db.query(
        `UPDATE reviews SET status = $1 WHERE id = $2 RETURNING *`,
        [status, Number(id)]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'Review not found.' });

      const rev = rows[0];
      // Recalculate college rating & reviews_count when approved
      if (rev.review_type === 'REVIEW') {
        const agg = await db.query(
          `SELECT COUNT(*)::int AS cnt, COALESCE(AVG(rating), 4.5)::numeric(3,2) AS avg_rating
           FROM reviews WHERE college_id = $1 AND status = 'APPROVED' AND review_type = 'REVIEW'`,
          [rev.college_id]
        );
        if (agg.rows[0].cnt > 0) {
          await db.query(
            `UPDATE colleges SET reviews_count = GREATEST(reviews_count, $1), rating = $2, updated_at = NOW() WHERE id = $3`,
            [agg.rows[0].cnt, Number(agg.rows[0].avg_rating), rev.college_id]
          );
        }
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Moderate Review', `Review #${id} marked ${status}`);
      return res.status(200).json({ success: true, review: rev });
    }

    if (req.method === 'DELETE') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;
      const id = parseInt(req.query?.id || req.body?.id, 10);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'Valid review id required.' });

      await query(`DELETE FROM reviews WHERE id = $1`, [id]);
      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Delete Review', `Deleted review #${id}`);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Reviews API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
