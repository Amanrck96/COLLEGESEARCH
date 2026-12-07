import jwt from 'jsonwebtoken';
import { query } from './db.js';

const ROLE_WEIGHT = {
  VIEWER: 1,
  OPERATOR: 2,
  ADMIN: 3,
  SUPERADMIN: 4,
};

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-only-jwt-secret-change-in-production';
}

export function signToken(user) {
  return jwt.sign(
    {
      kind: 'admin',
      id: user.id,
      email: user.email,
      name: user.name,
      role: String(user.role || 'VIEWER').toUpperCase(),
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function signStudentToken(student) {
  return jwt.sign(
    {
      kind: 'student',
      id: student.id,
      studentCode: student.student_code,
      name: student.name,
      email: student.email || '',
      phone: student.phone || '',
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

export function extractToken(req, cookieName = 'cc_token') {
  const auth = req.headers?.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies[cookieName] || null;
}

export function verifyToken(req) {
  const token = extractToken(req, 'cc_token');
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || decoded.kind === 'student' || !ROLE_WEIGHT[String(decoded.role || '').toUpperCase()]) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function verifyStudentToken(req) {
  const cookies = parseCookies(req);
  const auth = req.headers?.authorization || '';
  let token = cookies.cc_student_token || null;
  if (!token && auth.startsWith('Bearer ')) {
    token = auth.slice(7).trim();
  }
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || decoded.kind !== 'student' || !decoded.id) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function setStudentAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `cc_student_token=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearStudentAuthCookie(res) {
  res.setHeader('Set-Cookie', 'cc_student_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function getClientIp(req) {
  const fwd = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

export async function checkRateLimit(key, maxAttempts = 5, windowMs = 15 * 60 * 1000) {
  const { rows } = await query(`SELECT attempts, window_start, locked_until FROM auth_rate_limits WHERE key = $1`, [key]);
  const rec = rows[0];
  if (!rec) return { blocked: false, remaining: maxAttempts };

  const now = Date.now();
  if (rec.locked_until && new Date(rec.locked_until).getTime() > now) {
    const retryAfterSec = Math.ceil((new Date(rec.locked_until).getTime() - now) / 1000);
    return { blocked: true, retryAfterSec };
  }

  const windowStartMs = new Date(rec.window_start).getTime();
  if (now - windowStartMs > windowMs) {
    await query(`DELETE FROM auth_rate_limits WHERE key = $1`, [key]);
    return { blocked: false, remaining: maxAttempts };
  }

  if (rec.attempts >= maxAttempts) {
    return { blocked: true, retryAfterSec: Math.ceil((windowStartMs + windowMs - now) / 1000) };
  }

  return { blocked: false, remaining: maxAttempts - rec.attempts };
}

export async function recordFailedAttempt(key, maxAttempts = 5, lockMs = 5 * 60 * 1000, windowMs = 15 * 60 * 1000) {
  const { rows } = await query(`SELECT attempts, window_start FROM auth_rate_limits WHERE key = $1`, [key]);
  const now = new Date();
  if (!rows[0] || now.getTime() - new Date(rows[0].window_start).getTime() > windowMs) {
    await query(
      `INSERT INTO auth_rate_limits (key, attempts, window_start, locked_until)
       VALUES ($1, 1, NOW(), NULL)
       ON CONFLICT (key) DO UPDATE SET attempts = 1, window_start = NOW(), locked_until = NULL`,
      [key]
    );
    return { attempts: 1, locked: false };
  }

  const nextAttempts = (rows[0].attempts || 0) + 1;
  const lockedUntil = nextAttempts >= maxAttempts ? new Date(now.getTime() + lockMs) : null;
  await query(
    `UPDATE auth_rate_limits SET attempts = $1, locked_until = $2 WHERE key = $3`,
    [nextAttempts, lockedUntil, key]
  );
  return { attempts: nextAttempts, locked: Boolean(lockedUntil) };
}

export async function clearRateLimit(key) {
  try {
    await query(`DELETE FROM auth_rate_limits WHERE key = $1`, [key]);
  } catch {
    // non-fatal
  }
}

export async function logStudentActivity({
  studentId,
  studentCode = '',
  activityType,
  pagePath = '',
  collegeId = null,
  collegeName = '',
  metadata = {},
  req = null,
}) {
  if (!studentId || !activityType) return;
  try {
    const ip = req ? getClientIp(req) : '';
    const ua = req ? String(req.headers?.['user-agent'] || '').slice(0, 220) : '';
    await query(
      `INSERT INTO student_activities
        (student_id, student_code, activity_type, page_path, college_id, college_name, metadata, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
      [
        Number(studentId),
        String(studentCode || ''),
        String(activityType).toUpperCase().slice(0, 40),
        String(pagePath || '').slice(0, 250),
        collegeId ? Number(collegeId) : null,
        String(collegeName || '').slice(0, 200),
        JSON.stringify(metadata && typeof metadata === 'object' ? metadata : {}),
        ip,
        ua,
      ]
    );
    await query(`UPDATE students SET last_active_at = NOW() WHERE id = $1`, [Number(studentId)]);
  } catch (err) {
    console.warn('Student activity insert failed:', err.message);
  }
}

export function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `cc_token=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(res) {
  res.setHeader('Set-Cookie', 'cc_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

/**
 * Verify JWT and minimum role level. Sends 401/403 directly when unauthorized.
 */
export function requireRole(req, res, minRole = 'VIEWER') {
  const user = verifyToken(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in to Admin CRM.' });
    return null;
  }
  const userWeight = ROLE_WEIGHT[String(user.role || '').toUpperCase()] || 0;
  const requiredWeight = ROLE_WEIGHT[String(minRole).toUpperCase()] || 1;
  if (userWeight < requiredWeight) {
    res.status(403).json({ error: `Insufficient permissions. Requires ${minRole} role.` });
    return null;
  }
  return user;
}

export async function recordAuditLog(actor, action, details = '') {
  try {
    await query(
      `INSERT INTO audit_logs (actor_name, actor_role, action, details) VALUES ($1, $2, $3, $4)`,
      [
        actor?.name || 'System',
        actor?.role || 'SYSTEM',
        String(action || 'Event'),
        String(details || ''),
      ]
    );
  } catch (err) {
    console.warn('Audit log insert failed:', err.message);
  }
}
