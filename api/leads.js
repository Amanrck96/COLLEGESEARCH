import { query, refreshSiteStatsSnapshot } from './_lib/db.js';
import { verifyToken, requireRole, recordAuditLog, verifyStudentToken, logStudentActivity } from './_lib/auth.js';
import { serializeLead } from './_lib/mappers.js';

export default async function handler(req, res) {
  try {
    // Public Lead Submission (Contact form, Callback Request, Apply Inquiry, Newsletter)
    if (req.method === 'POST') {
      const {
        name,
        phone = '',
        email = '',
        collegeId = null,
        college = '',
        collegeName = '',
        course = '',
        message = '',
        sourcePage = 'Website',
      } = req.body || {};

      if (!name || (!phone && !email)) {
        return res.status(400).json({ error: 'Name and either phone or email are required.' });
      }

      const loggedStudent = verifyStudentToken(req);
      const adminActor = verifyToken(req);
      const validStatuses = ['New', 'Contacted', 'Interested', 'Closed'];
      const initialStatus = adminActor && validStatuses.includes(req.body?.status) ? req.body.status : 'New';
      const initialAssigned = adminActor && req.body?.assignedTo ? String(req.body.assignedTo).trim() : '';
      const initialNotes = adminActor && req.body?.notes ? String(req.body.notes).trim() : '';
      const resolvedCollege = String(college || collegeName || '').trim();
      const parsedCollegeId = collegeId ? parseInt(collegeId, 10) : null;

      const { rows } = await query(
        `INSERT INTO leads (name, phone, email, college_id, college_name, course, message, source_page, status, assigned_to, notes, student_id, student_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          String(name).trim(),
          String(phone).trim(),
          String(email).trim(),
          Number.isNaN(parsedCollegeId) ? null : parsedCollegeId,
          resolvedCollege,
          String(course).trim(),
          String(message).trim(),
          String(sourcePage).trim(),
          initialStatus,
          initialAssigned,
          initialNotes,
          loggedStudent ? loggedStudent.id : null,
          loggedStudent ? loggedStudent.studentCode : '',
        ]
      );

      const lead = rows[0];
      if (loggedStudent) {
        await logStudentActivity({
          studentId: loggedStudent.id,
          studentCode: loggedStudent.studentCode,
          activityType: 'LEAD_SUBMIT',
          pagePath: sourcePage,
          collegeId: Number.isNaN(parsedCollegeId) ? null : parsedCollegeId,
          collegeName: resolvedCollege,
          metadata: { leadId: lead.id, course: String(course).trim(), sourcePage: String(sourcePage).trim() },
          req,
        });
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(
        {
          name: String(name).trim(),
          role: loggedStudent ? `STUDENT (${loggedStudent.studentCode})` : 'PUBLIC_LEAD',
        },
        'Lead Submitted',
        `${sourcePage}: ${name} (${phone || email})${resolvedCollege ? ` for ${resolvedCollege}` : ''}`
      );

      return res.status(201).json({ success: true, lead: serializeLead(lead) });
    }

    // GET /api/leads -> Admin CRM list with search & filters
    if (req.method === 'GET') {
      const actor = requireRole(req, res, 'VIEWER');
      if (!actor) return;

      const { q, status, sourcePage } = req.query || {};
      const conditions = ['1=1'];
      const params = [];
      let p = 1;

      if (q && String(q).trim()) {
        params.push(`%${String(q).trim()}%`);
        const idx = p++;
        conditions.push(
          `(LOWER(name) LIKE LOWER($${idx}) OR LOWER(email) LIKE LOWER($${idx}) OR LOWER(phone) LIKE LOWER($${idx}) OR LOWER(college_name) LIKE LOWER($${idx}) OR LOWER(course) LIKE LOWER($${idx}) OR LOWER(student_code) LIKE LOWER($${idx}) OR LOWER(notes) LIKE LOWER($${idx}))`
        );
      }

      if (status && status !== 'All') {
        params.push(status);
        conditions.push(`status = $${p++}`);
      }

      if (sourcePage && sourcePage !== 'All') {
        params.push(sourcePage);
        conditions.push(`source_page = $${p++}`);
      }

      const { rows } = await query(
        `SELECT * FROM leads WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT 500`,
        params
      );

      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ leads: rows.map(serializeLead) });
    }

    // PUT /api/leads -> Update status / notes / assigned_to in Admin CRM
    if (req.method === 'PUT') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const { id, status, notes, assignedTo } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Lead id is required.' });

      const validStatuses = ['New', 'Contacted', 'Interested', 'Closed'];
      if (status && !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
      }

      const { rows } = await query(
        `UPDATE leads SET
          status = COALESCE($1, status),
          notes = COALESCE($2, notes),
          assigned_to = COALESCE($3, assigned_to),
          updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [status ?? null, notes ?? null, assignedTo ?? null, Number(id)]
      );

      if (rows.length === 0) return res.status(404).json({ error: 'Lead not found.' });

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Lead Updated', `Updated lead #${id} -> Status: ${rows[0].status}`);
      return res.status(200).json({ lead: serializeLead(rows[0]) });
    }

    // DELETE /api/leads?id=...
    if (req.method === 'DELETE') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;

      const id = parseInt(req.query?.id || req.body?.id, 10);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'Valid lead id required.' });

      await query(`DELETE FROM leads WHERE id = $1`, [id]);
      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Lead Deleted', `Deleted lead #${id}`);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Leads API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
