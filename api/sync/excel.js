import { query } from '../_lib/db.js';
import { requireRole } from '../_lib/auth.js';
import { runCollegeSyncRows, syncFromExcelUrl } from '../_lib/excelSync.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const actor = requireRole(req, res, 'VIEWER');
      if (!actor) return;

      const [runsRes, settingsRes] = await Promise.all([
        query(`SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 30`),
        query(`SELECT value FROM site_stats WHERE key = 'settings'`),
      ]);

      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        runs: runsRes.rows,
        settings: settingsRes.rows[0]?.value || {},
      });
    }

    if (req.method === 'POST') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;

      const mode = req.query?.mode || req.body?.mode || 'upload';

      // Mode 1: Sync now from configured Excel / Google Sheet URL
      if (mode === 'url') {
        const settingsRes = await query(`SELECT value FROM site_stats WHERE key = 'settings'`);
        const settings = settingsRes.rows[0]?.value || {};
        const targetUrl = String(req.body?.url || settings.excelSyncUrl || process.env.EXCEL_SYNC_URL || '').trim();
        const deactivateMissing =
          typeof req.body?.deactivateMissing === 'boolean'
            ? req.body.deactivateMissing
            : Boolean(settings.deactivateMissingOnUrlSync);

        if (!targetUrl) {
          return res.status(400).json({ error: 'Please save an Excel or Google Sheet URL first.' });
        }

        const result = await syncFromExcelUrl({
          url: targetUrl,
          triggerType: 'MANUAL_URL',
          deactivateMissing,
          actor,
        });
        return res.status(200).json({ success: true, ...result });
      }

      // Mode 2: Manual Excel Upload from Admin CRM (parsed rows + mapping)
      const { rows, mapping = null, sourceName = 'manual-upload.xlsx' } = req.body || {};
      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: 'No Excel rows supplied for import.' });
      }

      const result = await runCollegeSyncRows({
        rows,
        triggerType: 'MANUAL_UPLOAD',
        sourceUrl: sourceName,
        mapping,
        actor,
      });
      return res.status(200).json({ success: true, ...result });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Excel Sync API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
