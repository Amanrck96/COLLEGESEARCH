import bcrypt from 'bcryptjs';
import { query, getPool } from './_lib/db.js';
import {
  signToken,
  verifyToken,
  setAuthCookie,
  clearAuthCookie,
  requireRole,
  recordAuditLog,
} from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const action = req.query?.action || req.body?.action || '';

    // GET /api/auth?action=me -> verify current session
    if (req.method === 'GET' && (action === 'me' || action === '')) {
      const user = verifyToken(req);
      if (!user) {
        return res.status(200).json({ authenticated: false, user: null });
      }
      return res.status(200).json({ authenticated: true, user });
    }

    // GET /api/auth?action=users -> list Admin CRM staff users (SUPERADMIN or ADMIN)
    if (req.method === 'GET' && action === 'users') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;
      const { rows } = await query(
        `SELECT id, email, name, role, is_active, created_at, last_login_at
         FROM admin_users ORDER BY id ASC`
      );
      return res.status(200).json({ users: rows });
    }

    // POST /api/auth?action=logout
    if (req.method === 'POST' && action === 'logout') {
      clearAuthCookie(res);
      return res.status(200).json({ success: true });
    }

    // POST /api/auth?action=login
    if (req.method === 'POST' && (action === 'login' || !action)) {
      const { email, password } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const { rows } = await query(
        `SELECT id, email, password_hash, name, role, is_active
         FROM admin_users
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [String(email).trim()]
      );

      const user = rows[0];
      if (!user || !user.is_active) {
        return res.status(401).json({ error: 'Invalid credentials or disabled account.' });
      }

      const ok = await bcrypt.compare(String(password), user.password_hash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      await getPool().query(`UPDATE admin_users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
      const token = signToken(user);
      setAuthCookie(res, token);
      await recordAuditLog(user, 'Login', `Admin user logged in: ${user.email} (${user.role})`);

      return res.status(200).json({
        success: true,
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      });
    }

    // POST /api/auth?action=create-user -> SUPERADMIN creates staff account
    if (req.method === 'POST' && action === 'create-user') {
      const actor = requireRole(req, res, 'SUPERADMIN');
      if (!actor) return;

      const { email, password, name, role = 'OPERATOR' } = req.body || {};
      if (!email || !password || !name) {
        return res.status(400).json({ error: 'Email, password, and name are required.' });
      }
      const allowedRoles = ['SUPERADMIN', 'ADMIN', 'OPERATOR', 'VIEWER'];
      const normalizedRole = String(role).toUpperCase();
      if (!allowedRoles.includes(normalizedRole)) {
        return res.status(400).json({ error: 'Invalid role specified.' });
      }

      const hash = await bcrypt.hash(String(password), 10);
      const { rows } = await query(
        `INSERT INTO admin_users (email, password_hash, name, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, name, role, is_active, created_at`,
        [String(email).trim().toLowerCase(), hash, String(name).trim(), normalizedRole]
      );

      await recordAuditLog(actor, 'Create Staff User', `Created ${normalizedRole}: ${email}`);
      return res.status(201).json({ user: rows[0] });
    }

    // PUT /api/auth -> update staff password / role (SUPERADMIN)
    if (req.method === 'PUT') {
      const actor = requireRole(req, res, 'SUPERADMIN');
      if (!actor) return;

      const { userId, password, role, isActive } = req.body || {};
      if (!userId) {
        return res.status(400).json({ error: 'userId is required.' });
      }

      if (password && String(password).length >= 6) {
        const hash = await bcrypt.hash(String(password), 10);
        await query(`UPDATE admin_users SET password_hash = $1 WHERE id = $2`, [hash, Number(userId)]);
      }
      if (role) {
        await query(`UPDATE admin_users SET role = $1 WHERE id = $2`, [String(role).toUpperCase(), Number(userId)]);
      }
      if (typeof isActive === 'boolean') {
        await query(`UPDATE admin_users SET is_active = $1 WHERE id = $2`, [isActive, Number(userId)]);
      }

      await recordAuditLog(actor, 'Update Staff User', `Updated staff user ID ${userId}`);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Auth API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
