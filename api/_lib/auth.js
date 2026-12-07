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
      id: user.id,
      email: user.email,
      name: user.name,
      role: String(user.role || 'VIEWER').toUpperCase(),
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

export function extractToken(req) {
  const auth = req.headers?.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies.cc_token || null;
}

export function verifyToken(req) {
  const token = extractToken(req);
  if (!token) return null;
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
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
