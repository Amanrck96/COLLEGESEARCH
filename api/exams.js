import { query, refreshSiteStatsSnapshot } from './_lib/db.js';
import { requireRole, recordAuditLog } from './_lib/auth.js';
import { serializeExam } from './_lib/mappers.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { rows } = await query(`SELECT * FROM exams WHERE is_active = TRUE ORDER BY id ASC`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ exams: rows.map(serializeExam) });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const b = req.body || {};
      if (!b.name) return res.status(400).json({ error: 'Exam name is required.' });
      const slug = (b.slug || String(b.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) || `exam-${Date.now()}`;

      const params = [
        slug,
        String(b.name).trim(),
        b.fullName || b.name,
        b.conductingBody || '',
        b.stream || b.tag || 'Engineering',
        b.level || 'National',
        b.mode || '',
        b.date || '',
        b.regDeadline || '',
        b.eligibility || '',
        b.duration || '',
        b.acceptingCollegesCount || '',
        b.syllabus || '',
        b.examPattern || '',
        b.website || '',
        b.img || '/images/campuses/campus_architecture_1.jpg',
      ];

      let rows;
      if (b.id && !Number.isNaN(Number(b.id))) {
        const resUpd = await query(
          `UPDATE exams SET
            slug = $1, name = $2, full_name = $3, conducting_body = $4, stream = $5,
            level = $6, mode = $7, exam_date = $8, reg_deadline = $9, eligibility = $10,
            duration = $11, accepting_colleges_count = $12, syllabus = $13, exam_pattern = $14,
            website = $15, image_url = $16, is_active = TRUE, updated_at = NOW()
           WHERE id = $17
           RETURNING *`,
          [...params, Number(b.id)]
        );
        rows = resUpd.rows;
        if (rows.length === 0) return res.status(404).json({ error: 'Exam not found.' });
      } else {
        const resIns = await query(
          `INSERT INTO exams (
            slug, name, full_name, conducting_body, stream, level, mode, exam_date,
            reg_deadline, eligibility, duration, accepting_colleges_count, syllabus,
            exam_pattern, website, image_url
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
          ON CONFLICT (slug) DO UPDATE SET
            name = EXCLUDED.name,
            full_name = EXCLUDED.full_name,
            conducting_body = EXCLUDED.conducting_body,
            stream = EXCLUDED.stream,
            level = EXCLUDED.level,
            mode = EXCLUDED.mode,
            exam_date = EXCLUDED.exam_date,
            reg_deadline = EXCLUDED.reg_deadline,
            eligibility = EXCLUDED.eligibility,
            duration = EXCLUDED.duration,
            accepting_colleges_count = EXCLUDED.accepting_colleges_count,
            syllabus = EXCLUDED.syllabus,
            exam_pattern = EXCLUDED.exam_pattern,
            website = EXCLUDED.website,
            image_url = EXCLUDED.image_url,
            is_active = TRUE,
            updated_at = NOW()
          RETURNING *`,
          params
        );
        rows = resIns.rows;
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Save Exam', `Saved exam: ${b.name}`);
      return res.status(req.method === 'PUT' ? 200 : 201).json(serializeExam(rows[0]));
    }

    if (req.method === 'DELETE') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;
      const id = parseInt(req.query?.id || req.body?.id, 10);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'Valid exam id required.' });

      await query(`DELETE FROM exams WHERE id = $1`, [id]);
      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Delete Exam', `Deleted exam #${id}`);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Exams API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
