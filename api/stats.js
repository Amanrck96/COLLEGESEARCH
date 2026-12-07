import { query, ensureSchema, getPool } from './_lib/db.js';
import { verifyToken, requireRole, recordAuditLog } from './_lib/auth.js';
import { isStorageConfigured } from './_lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.query?.health === '1') {
      await ensureSchema();
      const dbRes = await getPool().query('SELECT NOW() AS server_time');
      return res.status(200).json({
        status: 'OK',
        database: 'connected',
        storageConfigured: isStorageConfigured(),
        serverTime: dbRes.rows[0]?.server_time,
      });
    }

    if (req.query?.auditLogs === '1') {
      const actor = requireRole(req, res, 'VIEWER');
      if (!actor) return;
      const limit = Math.min(300, Math.max(10, parseInt(req.query?.limit || '100', 10)));
      const { rows } = await query(
        `SELECT id, actor_name, actor_role, action, details, created_at
         FROM audit_logs ORDER BY created_at DESC LIMIT $1`,
        [limit]
      );
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        logs: rows.map((r) => ({
          id: r.id,
          user: r.actor_name,
          role: r.actor_role,
          action: r.action,
          details: r.details,
          timestamp: new Date(r.created_at).toLocaleString(),
          createdAt: r.created_at,
        })),
      });
    }

    if (req.method === 'GET') {
      await ensureSchema();
      const db = getPool();
      const isAdmin = Boolean(verifyToken(req));

      const [
        collegeCounts,
        examCount,
        reviewCount,
        leadCounts,
        statusBreakdown,
        syncRow,
        settingsRow,
        studentCounts,
        topCollegesRes,
        topKeywordsRes,
      ] = await Promise.all([
        db.query(`
          SELECT
            COUNT(*)::int AS total_all,
            COUNT(*) FILTER (WHERE is_active = TRUE AND published = TRUE)::int AS active_published,
            COALESCE(SUM(reviews_count) FILTER (WHERE is_active = TRUE AND published = TRUE), 0)::bigint AS total_reviews,
            COALESCE(SUM(jsonb_array_length(courses)) FILTER (WHERE is_active = TRUE AND published = TRUE), 0)::int AS total_courses
          FROM colleges
        `),
        db.query(`SELECT COUNT(*)::int AS cnt FROM exams WHERE is_active = TRUE`),
        db.query(`SELECT COUNT(*)::int AS cnt FROM reviews WHERE status = 'PENDING'`),
        db.query(`
          SELECT
            COUNT(*)::int AS total_leads,
            COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('day', NOW()))::int AS new_leads_today
          FROM leads
        `),
        db.query(`SELECT status, COUNT(*)::int AS cnt FROM leads GROUP BY status`),
        db.query(`SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 1`),
        db.query(`SELECT value FROM site_stats WHERE key = 'settings'`),
        isAdmin
          ? db.query(`
              SELECT
                COUNT(*)::int AS total_students,
                COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('day', NOW()))::int AS new_students_today,
                COUNT(*) FILTER (WHERE last_active_at >= NOW() - INTERVAL '15 minutes')::int AS active_now
              FROM students
            `)
          : Promise.resolve({ rows: [] }),
        isAdmin
          ? db.query(`
              SELECT college_id, college_name, COUNT(*)::int AS hits
              FROM student_activities
              WHERE college_id IS NOT NULL AND college_name <> ''
                AND activity_type IN ('COLLEGE_VIEW', 'COLLEGE_SAVE', 'LEAD_SUBMIT')
              GROUP BY college_id, college_name
              ORDER BY hits DESC LIMIT 6
            `)
          : Promise.resolve({ rows: [] }),
        isAdmin
          ? db.query(`
              SELECT
                COALESCE(NULLIF(TRIM(metadata->>'q'), ''), CONCAT_WS(', ', NULLIF(metadata->'filters'->>'state', ''), NULLIF(metadata->'filters'->>'course', ''), NULLIF(metadata->'filters'->>'type', ''))) AS term,
                COUNT(*)::int AS hits
              FROM student_activities
              WHERE activity_type = 'SEARCH'
              GROUP BY term
              HAVING COALESCE(NULLIF(TRIM(metadata->>'q'), ''), CONCAT_WS(', ', NULLIF(metadata->'filters'->>'state', ''), NULLIF(metadata->'filters'->>'course', ''), NULLIF(metadata->'filters'->>'type', ''))) <> ''
              ORDER BY hits DESC LIMIT 6
            `)
          : Promise.resolve({ rows: [] }),
      ]);

      const settings = settingsRow.rows[0]?.value || {};
      const lastSync = syncRow.rows[0] || null;
      const leadsByStatus = { New: 0, Contacted: 0, Interested: 0, Closed: 0 };
      for (const r of statusBreakdown.rows) {
        leadsByStatus[r.status] = r.cnt;
      }

      const payload = {
        totalColleges: collegeCounts.rows[0]?.active_published || 0,
        allCollegesInDb: collegeCounts.rows[0]?.total_all || 0,
        totalCourses: collegeCounts.rows[0]?.total_courses || 0,
        totalReviewsCount: Number(collegeCounts.rows[0]?.total_reviews || 0),
        totalExams: examCount.rows[0]?.cnt || 0,
        reviewsPending: isAdmin ? (reviewCount.rows[0]?.cnt || 0) : undefined,
        totalLeads: isAdmin ? (leadCounts.rows[0]?.total_leads || 0) : undefined,
        newLeadsToday: isAdmin ? (leadCounts.rows[0]?.new_leads_today || 0) : undefined,
        leadsByStatus: isAdmin ? leadsByStatus : undefined,
        totalStudents: isAdmin ? (studentCounts.rows[0]?.total_students || 0) : undefined,
        newStudentsToday: isAdmin ? (studentCounts.rows[0]?.new_students_today || 0) : undefined,
        activeStudentsNow: isAdmin ? (studentCounts.rows[0]?.active_now || 0) : undefined,
        mostSearchedColleges: isAdmin ? topCollegesRes.rows : undefined,
        mostSearchedKeywords: isAdmin ? topKeywordsRes.rows : undefined,
        lastSyncTime: lastSync?.finished_at || lastSync?.started_at || null,
        lastSyncStatus: lastSync?.status || null,
        storageConfigured: isAdmin ? isStorageConfigured() : undefined,
        siteConfig: {
          heroTitle: settings.heroTitle || 'Find Colleges, Courses & Exams that are Best for You',
          heroSubtitle: settings.heroSubtitle || 'Explore verified college rankings, authentic student reviews, structured courses, and reliable fee data.',
          footerDescription: settings.footerDescription || '',
          contactEmail: settings.contactEmail || 'support@thecollegecompass.com',
          contactPhone: settings.contactPhone || '+91 1800-456-7890',
          contactAddress: settings.contactAddress || '123 Knowledge Tower, Edu City, Bengaluru 560001',
        },
        settings: isAdmin ? settings : undefined,
      };

      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(payload);
    }

    if (req.method === 'PUT') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;

      const body = req.body || {};
      const currentRes = await query(`SELECT value FROM site_stats WHERE key = 'settings'`);
      const current = currentRes.rows[0]?.value || {};
      const merged = {
        ...current,
        ...(body.excelSyncUrl !== undefined ? { excelSyncUrl: String(body.excelSyncUrl).trim() } : {}),
        ...(typeof body.deactivateMissingOnUrlSync === 'boolean'
          ? { deactivateMissingOnUrlSync: body.deactivateMissingOnUrlSync }
          : {}),
        ...(body.heroTitle !== undefined ? { heroTitle: String(body.heroTitle) } : {}),
        ...(body.heroSubtitle !== undefined ? { heroSubtitle: String(body.heroSubtitle) } : {}),
        ...(body.footerDescription !== undefined ? { footerDescription: String(body.footerDescription) } : {}),
        ...(body.contactEmail !== undefined ? { contactEmail: String(body.contactEmail) } : {}),
        ...(body.contactPhone !== undefined ? { contactPhone: String(body.contactPhone) } : {}),
        ...(body.contactAddress !== undefined ? { contactAddress: String(body.contactAddress) } : {}),
      };

      await query(
        `INSERT INTO site_stats (key, value, updated_at)
         VALUES ('settings', $1::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [JSON.stringify(merged)]
      );

      await recordAuditLog(actor, 'Update Settings', 'Updated site configuration / Excel Sync URL');
      return res.status(200).json({ success: true, settings: merged });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Stats API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
