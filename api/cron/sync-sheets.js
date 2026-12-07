import { query } from '../_lib/db.js';
import { syncFromExcelUrl } from '../_lib/excelSync.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // Verify Vercel Cron secret if configured
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers?.authorization || '';
      if (authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized cron invocation.' });
      }
    }

    const settingsRes = await query(`SELECT value FROM site_stats WHERE key = 'settings'`);
    const settings = settingsRes.rows[0]?.value || {};
    const targetUrl = String(settings.excelSyncUrl || process.env.EXCEL_SYNC_URL || '').trim();

    if (!targetUrl) {
      return res.status(200).json({
        skipped: true,
        reason: 'No excelSyncUrl configured in CRM settings or EXCEL_SYNC_URL env var.',
      });
    }

    const result = await syncFromExcelUrl({
      url: targetUrl,
      triggerType: 'CRON',
      deactivateMissing: Boolean(settings.deactivateMissingOnUrlSync),
      actor: { name: 'Vercel Hourly Cron', role: 'CRON' },
    });

    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('Cron sync error:', err);
    return res.status(500).json({ error: err.message });
  }
}
