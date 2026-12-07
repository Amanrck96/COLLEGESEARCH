import crypto from 'crypto';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

function detectImageTypeFromBytes(buf) {
  if (!buf || buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  // GIF: GIF8
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  // WEBP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function isStorageConfigured() {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
    (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

/**
 * Upload an image Buffer into Vercel Blob or Supabase Storage.
 */
export async function uploadImageBuffer(buffer, filenameHint, contentType = 'image/jpeg') {
  if (!buffer || buffer.length < 100) {
    throw new Error('Image buffer is empty or corrupted');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error(`Image exceeds 10MB limit (${(buffer.length / 1024 / 1024).toFixed(2)}MB)`);
  }

  const ext = MIME_TO_EXT[contentType] || 'jpg';
  const safeBase = String(filenameHint || 'college')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'college';
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 10);
  const objectPath = `colleges/${safeBase}-${hash}.${ext}`;

  // Option A: Vercel Blob
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob');
    const blob = await put(objectPath, buffer, {
      access: 'public',
      contentType,
      addRandomSuffix: false,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return { hostedUrl: blob.url, provider: 'vercel-blob' };
  }

  // Option B: Supabase Storage
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const supabaseUrl = process.env.SUPABASE_URL.replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'college-images';

    const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`;
    let res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: buffer,
    });

    // If bucket doesn't exist yet, auto-create public bucket and retry once
    if (res.status === 404 || res.status === 400) {
      const errText = await res.text();
      if (errText.toLowerCase().includes('bucket') || res.status === 404) {
        await fetch(`${supabaseUrl}/storage/v1/bucket`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id: bucket, name: bucket, public: true }),
        });
        res = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': contentType,
            'x-upsert': 'true',
          },
          body: buffer,
        });
      } else {
        throw new Error(`Supabase upload failed (${res.status}): ${errText}`);
      }
    }

    if (!res.ok) {
      const bodyText = await res.text();
      throw new Error(`Supabase upload failed (${res.status}): ${bodyText}`);
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
    return { hostedUrl: publicUrl, provider: 'supabase-storage' };
  }

  throw new Error('No image storage provider configured. Set BLOB_READ_WRITE_TOKEN or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.');
}

/**
 * Download an image from a remote HTTP(S) URL, validate bytes/MIME, and store in Blob/Supabase.
 */
export async function downloadAndHostImage(imageUrl, collegeName = 'college') {
  const url = String(imageUrl || '').trim();
  if (!url) throw new Error('Empty image URL');

  // Relative local site paths are already hosted statically
  if (url.startsWith('/')) {
    return { hostedUrl: url, provider: 'static' };
  }

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    throw new Error(`Invalid image URL protocol: ${url}`);
  }

  // If already stored in our own Blob or Supabase host, keep as-is
  if (
    url.includes('.public.blob.vercel-storage.com') ||
    (process.env.SUPABASE_URL && url.startsWith(process.env.SUPABASE_URL))
  ) {
    return { hostedUrl: url, provider: 'existing-hosted' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  let response;
  try {
    response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CollegeCompassSync/1.0)',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching image`);
  }

  const arrayBuf = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const headerMime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const detectedMime = detectImageTypeFromBytes(buffer);
  const resolvedMime = MIME_TO_EXT[headerMime] ? headerMime : detectedMime;

  if (!resolvedMime || !resolvedMime.startsWith('image/')) {
    throw new Error(`Invalid image content-type (${headerMime || 'unknown'})`);
  }

  return uploadImageBuffer(buffer, collegeName, resolvedMime);
}
