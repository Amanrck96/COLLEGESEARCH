import { query } from './_lib/db.js';
import { requireRole } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const actor = requireRole(req, res, 'VIEWER');
    if (!actor) return;

    const limit = Math.min(300, Math.max(10, parseInt(req.query?.limit || '100', 10)));
    const { rows } = await query(
      `SELECT id, actor_name, actor_role, action, details, created_at
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT $1`,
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
  } catch (err) {
    console.error('Audit logs API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
