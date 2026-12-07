import { requireRole, recordAuditLog } from './_lib/auth.js';
import { uploadImageBuffer, downloadAndHostImage } from './_lib/storage.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const actor = requireRole(req, res, 'OPERATOR');
    if (!actor) return;

    const { dataUrl, imageUrl, filename = 'college-image' } = req.body || {};

    if (imageUrl && !dataUrl) {
      const result = await downloadAndHostImage(imageUrl, filename);
      await recordAuditLog(actor, 'Upload Image URL', `Hosted remote image -> ${result.hostedUrl}`);
      return res.status(200).json({ success: true, url: result.hostedUrl, provider: result.provider });
    }

    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Provide a valid base64 dataUrl or imageUrl.' });
    }

    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Malformed base64 image payload.' });
    }

    const mime = match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    const result = await uploadImageBuffer(buffer, filename, mime);

    await recordAuditLog(actor, 'Upload Image File', `Uploaded ${filename} (${mime}) -> ${result.hostedUrl}`);
    return res.status(200).json({ success: true, url: result.hostedUrl, provider: result.provider });
  } catch (err) {
    console.error('Upload API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
