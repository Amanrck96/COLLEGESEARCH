import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query, getPool, refreshSiteStatsSnapshot } from './_lib/db.js';
import {
  signStudentToken,
  verifyStudentToken,
  setStudentAuthCookie,
  clearStudentAuthCookie,
  normalizePhone,
  getClientIp,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
  logStudentActivity,
  requireRole,
  recordAuditLog,
} from './_lib/auth.js';
import { serializeCollege, serializeLead, serializeStudent } from './_lib/mappers.js';

const ALLOWED_ACTIVITIES = new Set([
  'LOGIN',
  'LOGOUT',
  'REGISTER',
  'PASSWORD_RESET',
  'PAGE_VIEW',
  'SEARCH',
  'COLLEGE_VIEW',
  'COLLEGE_SAVE',
  'COLLEGE_UNSAVE',
  'COMPARE',
  'REVIEW_SUBMIT',
  'LEAD_SUBMIT',
  'TIME_SPENT',
  'PROFILE_UPDATE',
]);

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

async function getSavedCollegeIds(studentId) {
  const { rows } = await query(
    `SELECT college_id FROM student_saved_colleges WHERE student_id = $1 ORDER BY created_at DESC`,
    [studentId]
  );
  return rows.map((r) => Number(r.college_id));
}

export default async function handler(req, res) {
  try {
    const body = parseBody(req);
    const action = String(req.query?.action || body.action || '').trim();
    res.setHeader('Cache-Control', 'no-store');

    // =====================================================
    // 1. STUDENT SESSION CHECK: GET /api/students?action=me
    // =====================================================
    if (req.method === 'GET' && (action === 'me' || !action)) {
      const tokenStudent = verifyStudentToken(req);
      if (!tokenStudent) {
        return res.status(200).json({ authenticated: false, student: null, savedIds: [] });
      }
      const { rows } = await query(`SELECT * FROM students WHERE id = $1 LIMIT 1`, [tokenStudent.id]);
      if (!rows[0] || rows[0].status === 'Inactive') {
        return res.status(200).json({ authenticated: false, student: null, savedIds: [] });
      }
      const savedIds = await getSavedCollegeIds(rows[0].id);
      return res.status(200).json({
        authenticated: true,
        student: serializeStudent(rows[0]),
        savedIds,
      });
    }

    // =====================================================
    // 2. STUDENT DASHBOARD: GET /api/students?action=dashboard
    // =====================================================
    if (req.method === 'GET' && action === 'dashboard') {
      const tokenStudent = verifyStudentToken(req);
      if (!tokenStudent) {
        return res.status(401).json({ error: 'Please sign in as a student to view your dashboard.' });
      }
      const stRes = await query(`SELECT * FROM students WHERE id = $1 LIMIT 1`, [tokenStudent.id]);
      const student = stRes.rows[0];
      if (!student) {
        return res.status(404).json({ error: 'Student account not found.' });
      }

      const [savedRes, viewedRes, searchRes, leadsRes, statsRes] = await Promise.all([
        query(
          `SELECT c.* FROM student_saved_colleges s
           JOIN colleges c ON c.id = s.college_id
           WHERE s.student_id = $1 AND c.is_active = TRUE
           ORDER BY s.created_at DESC LIMIT 100`,
          [student.id]
        ),
        query(
          `SELECT DISTINCT ON (c.id) c.*, a.created_at AS viewed_at
           FROM student_activities a
           JOIN colleges c ON c.id = a.college_id
           WHERE a.student_id = $1 AND a.activity_type = 'COLLEGE_VIEW' AND c.is_active = TRUE
           ORDER BY c.id, a.created_at DESC
           LIMIT 50`,
          [student.id]
        ),
        query(
          `SELECT id, metadata, page_path, created_at
           FROM student_activities
           WHERE student_id = $1 AND activity_type = 'SEARCH'
           ORDER BY created_at DESC LIMIT 50`,
          [student.id]
        ),
        query(
          `SELECT * FROM leads
           WHERE student_id = $1
              OR (student_id IS NULL AND (
                ($2 <> '' AND LOWER(email) = LOWER($2)) OR ($3 <> '' AND RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 10) = $3)
              ))
           ORDER BY created_at DESC LIMIT 100`,
          [student.id, student.email || '', student.phone || '']
        ),
        query(
          `SELECT
             COUNT(*) FILTER (WHERE activity_type = 'SEARCH')::int AS searches_count,
             COUNT(*) FILTER (WHERE activity_type = 'COLLEGE_VIEW')::int AS views_count,
             COALESCE(SUM((metadata->>'durationSeconds')::int) FILTER (WHERE activity_type = 'TIME_SPENT'), 0)::int AS time_spent_seconds
           FROM student_activities WHERE student_id = $1`,
          [student.id]
        ),
      ]);

      const viewedSorted = [...viewedRes.rows].sort(
        (a, b) => new Date(b.viewed_at).getTime() - new Date(a.viewed_at).getTime()
      );

      return res.status(200).json({
        profile: {
          ...serializeStudent(student),
          searchesCount: statsRes.rows[0]?.searches_count || 0,
          viewsCount: statsRes.rows[0]?.views_count || 0,
          timeSpentSeconds: statsRes.rows[0]?.time_spent_seconds || 0,
        },
        savedColleges: savedRes.rows.map((r) => serializeCollege(r)),
        viewedColleges: viewedSorted.map((r) => ({ ...serializeCollege(r), viewedAt: r.viewed_at })),
        searchHistory: searchRes.rows.map((r) => ({
          id: r.id,
          query: r.metadata?.q || '',
          filters: r.metadata?.filters || {},
          resultsCount: r.metadata?.resultsCount ?? null,
          pagePath: r.page_path,
          createdAt: r.created_at,
        })),
        leads: leadsRes.rows.map(serializeLead),
      });
    }

    // =====================================================
    // 3. STUDENT REGISTER: POST /api/students?action=register
    // =====================================================
    if (req.method === 'POST' && action === 'register') {
      const {
        name = '',
        email = '',
        phone = '',
        password = '',
        targetCourse = '',
        preferredCity = '',
        preferredState = '',
        securityAnswer = '',
        consentTracking = false,
      } = body;

      const cleanName = String(name).trim();
      const cleanEmail = String(email).trim().toLowerCase();
      const cleanPhone = normalizePhone(phone);

      if (!cleanName || cleanName.length < 2) {
        return res.status(400).json({ error: 'Full name is required.' });
      }
      if (!cleanEmail && !cleanPhone) {
        return res.status(400).json({ error: 'Please provide an email address or phone number.' });
      }
      if (!password || String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      if (!consentTracking) {
        return res.status(400).json({ error: 'Please accept the activity & counseling privacy notice to register.' });
      }

      if (cleanEmail) {
        const dupEmail = await query(`SELECT id FROM students WHERE LOWER(email) = LOWER($1) LIMIT 1`, [cleanEmail]);
        if (dupEmail.rows.length > 0) {
          return res.status(409).json({ error: 'An account with this email already exists.' });
        }
      }
      if (cleanPhone) {
        const dupPhone = await query(`SELECT id FROM students WHERE phone = $1 LIMIT 1`, [cleanPhone]);
        if (dupPhone.rows.length > 0) {
          return res.status(409).json({ error: 'An account with this phone number already exists.' });
        }
      }

      const passwordHash = await bcrypt.hash(String(password), 10);
      const recoveryRaw = String(securityAnswer || cleanPhone || cleanEmail).trim().toLowerCase();
      const recoveryHash = await bcrypt.hash(recoveryRaw, 10);
      const securityHint = securityAnswer
        ? 'Your security answer (registered recovery PIN/word)'
        : 'Registered phone number / email';

      const db = getPool();
      const seqRes = await db.query(`SELECT nextval('student_code_seq')::int AS num`);
      const studentCode = `STU-${String(seqRes.rows[0].num).padStart(6, '0')}`;

      const { rows } = await db.query(
        `INSERT INTO students (
          student_code, name, email, phone, password_hash,
          target_course, preferred_city, preferred_state,
          security_hint, recovery_answer_hash, consent_tracking, last_login_at, last_active_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,NOW(),NOW())
        RETURNING *`,
        [
          studentCode,
          cleanName,
          cleanEmail,
          cleanPhone,
          passwordHash,
          String(targetCourse || '').trim(),
          String(preferredCity || '').trim(),
          String(preferredState || '').trim(),
          securityHint,
          recoveryHash,
        ]
      );

      const created = rows[0];
      const token = signStudentToken(created);
      setStudentAuthCookie(res, token);

      await logStudentActivity({
        studentId: created.id,
        studentCode: created.student_code,
        activityType: 'REGISTER',
        pagePath: '/student/register',
        metadata: { targetCourse: created.target_course, preferredState: created.preferred_state },
        req,
      });
      await refreshSiteStatsSnapshot();
      await recordAuditLog(
        { name: created.name, role: 'STUDENT' },
        'Student Registered',
        `${created.student_code} (${created.email || created.phone})`
      );

      return res.status(201).json({
        success: true,
        token,
        student: serializeStudent(created),
        savedIds: [],
      });
    }

    // =====================================================
    // 4. STUDENT LOGIN: POST /api/students?action=login
    // =====================================================
    if (req.method === 'POST' && action === 'login') {
      const { identifier = '', email = '', phone = '', password = '' } = body;
      const rawId = String(identifier || email || phone || '').trim();
      if (!rawId || !password) {
        return res.status(400).json({ error: 'Email or phone and password are required.' });
      }

      const normPhone = normalizePhone(rawId);
      const normEmail = rawId.toLowerCase();
      const clientIp = getClientIp(req);
      const ipKey = `student-login:ip:${clientIp}`;
      const idKey = `student-login:id:${normEmail}`;

      const [ipLimit, idLimit] = await Promise.all([checkRateLimit(ipKey, 15), checkRateLimit(idKey, 5)]);
      if (ipLimit.blocked || idLimit.blocked) {
        const retrySec = Math.max(ipLimit.retryAfterSec || 0, idLimit.retryAfterSec || 0, 60);
        res.setHeader('Retry-After', String(retrySec));
        return res.status(429).json({
          error: `Too many failed login attempts. Please wait ${Math.ceil(retrySec / 60)} minute(s) and try again.`,
          retryAfterSec: retrySec,
        });
      }

      const { rows } = await query(
        `SELECT * FROM students
         WHERE LOWER(email) = $1
            OR ($2 <> '' AND phone = $2)
            OR UPPER(student_code) = UPPER($3)
         LIMIT 1`,
        [normEmail, normPhone, rawId]
      );

      const student = rows[0];
      if (!student || student.status === 'Inactive') {
        await Promise.all([recordFailedAttempt(ipKey, 15), recordFailedAttempt(idKey, 5)]);
        return res.status(401).json({ error: 'Invalid email/phone or password.' });
      }

      const ok = await bcrypt.compare(String(password), student.password_hash);
      if (!ok) {
        const resAttempt = await recordFailedAttempt(idKey, 5);
        await recordFailedAttempt(ipKey, 15);
        if (resAttempt.locked) {
          res.setHeader('Retry-After', '300');
          return res.status(429).json({
            error: 'Account login temporarily rate-limited due to 5 failed attempts. Try again in 5 minutes or reset password.',
            retryAfterSec: 300,
          });
        }
        return res.status(401).json({ error: 'Invalid email/phone or password.' });
      }

      await Promise.all([clearRateLimit(idKey), clearRateLimit(ipKey)]);
      await query(`UPDATE students SET last_login_at = NOW(), last_active_at = NOW() WHERE id = $1`, [student.id]);

      const token = signStudentToken(student);
      setStudentAuthCookie(res, token);

      await logStudentActivity({
        studentId: student.id,
        studentCode: student.student_code,
        activityType: 'LOGIN',
        pagePath: '/student/login',
        metadata: { method: rawId.includes('@') ? 'email' : 'phone' },
        req,
      });
      await refreshSiteStatsSnapshot();

      const savedIds = await getSavedCollegeIds(student.id);
      return res.status(200).json({
        success: true,
        token,
        student: serializeStudent(student),
        savedIds,
      });
    }

    // =====================================================
    // 5. STUDENT LOGOUT: POST /api/students?action=logout
    // =====================================================
    if (req.method === 'POST' && action === 'logout') {
      const tokenStudent = verifyStudentToken(req);
      if (tokenStudent) {
        await logStudentActivity({
          studentId: tokenStudent.id,
          studentCode: tokenStudent.studentCode,
          activityType: 'LOGOUT',
          pagePath: body.pagePath || '/',
          req,
        });
      }
      clearStudentAuthCookie(res);
      return res.status(200).json({ success: true });
    }

    // =====================================================
    // 6. FORGOT PASSWORD (VERIFIED PROOF STEP) & RESET PASSWORD
    // =====================================================
    if (req.method === 'POST' && action === 'forgot-password') {
      const { identifier = '', recoveryProof = '' } = body;
      const rawId = String(identifier).trim();
      const rawProof = String(recoveryProof).trim().toLowerCase();
      if (!rawId || !rawProof) {
        return res.status(400).json({ error: 'Registered email/phone and recovery proof (phone or security answer) are required.' });
      }

      const clientIp = getClientIp(req);
      const rateKey = `student-forgot:${clientIp}:${rawId.toLowerCase()}`;
      const limit = await checkRateLimit(rateKey, 5);
      if (limit.blocked) {
        return res.status(429).json({ error: 'Too many password reset requests. Please try again later.' });
      }

      const normPhone = normalizePhone(rawId);
      const { rows } = await query(
        `SELECT * FROM students
         WHERE LOWER(email) = LOWER($1) OR ($2 <> '' AND phone = $2) OR UPPER(student_code) = UPPER($1)
         LIMIT 1`,
        [rawId, normPhone]
      );
      const student = rows[0];
      if (!student) {
        await recordFailedAttempt(rateKey, 5);
        return res.status(400).json({ error: 'Verification failed. Check your account email/phone and recovery details.' });
      }

      const proofPhone = normalizePhone(rawProof);
      const phoneMatch = Boolean(student.phone && proofPhone && proofPhone === student.phone);
      const secMatch = student.recovery_answer_hash
        ? await bcrypt.compare(rawProof, student.recovery_answer_hash)
        : false;

      if (!phoneMatch && !secMatch) {
        await recordFailedAttempt(rateKey, 5);
        return res.status(400).json({ error: 'Verification failed. Check your account email/phone and recovery details.' });
      }

      await clearRateLimit(rateKey);
      const resetToken = crypto.randomBytes(16).toString('hex');
      const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

      await query(
        `UPDATE students
         SET reset_token_hash = $1, reset_expires_at = NOW() + INTERVAL '15 minutes'
         WHERE id = $2`,
        [resetTokenHash, student.id]
      );

      return res.status(200).json({
        verified: true,
        resetToken,
        studentCode: student.student_code,
        message: 'Identity verified. Set your new password below (valid for 15 minutes).',
      });
    }

    if (req.method === 'POST' && action === 'reset-password') {
      const { identifier = '', resetToken = '', newPassword = '' } = body;
      const rawId = String(identifier).trim();
      if (!rawId || !resetToken || !newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: 'Valid account, reset token, and new password (min 6 chars) required.' });
      }

      const tokenHash = crypto.createHash('sha256').update(String(resetToken).trim()).digest('hex');
      const normPhone = normalizePhone(rawId);

      const { rows } = await query(
        `SELECT * FROM students
         WHERE (LOWER(email) = LOWER($1) OR ($2 <> '' AND phone = $2) OR UPPER(student_code) = UPPER($1))
           AND reset_token_hash = $3
           AND reset_expires_at > NOW()
         LIMIT 1`,
        [rawId, normPhone, tokenHash]
      );
      const student = rows[0];
      if (!student) {
        return res.status(400).json({ error: 'Invalid or expired password reset session.' });
      }

      const newHash = await bcrypt.hash(String(newPassword), 10);
      await query(
        `UPDATE students
         SET password_hash = $1, reset_token_hash = '', reset_expires_at = NULL, updated_at = NOW()
         WHERE id = $2`,
        [newHash, student.id]
      );

      await Promise.all([
        clearRateLimit(`student-login:id:${student.email}`),
        clearRateLimit(`student-login:id:${student.phone}`),
        logStudentActivity({
          studentId: student.id,
          studentCode: student.student_code,
          activityType: 'PASSWORD_RESET',
          pagePath: '/student/forgot-password',
          req,
        }),
      ]);

      return res.status(200).json({ success: true, message: 'Password updated! You can now sign in with your new password.' });
    }

    // =====================================================
    // 7. ACTIVITY TRACKER & SAVE / UNSAVE COLLEGES
    // =====================================================
    if (req.method === 'POST' && action === 'track') {
      const tokenStudent = verifyStudentToken(req);
      if (!tokenStudent) {
        return res.status(200).json({ tracked: false });
      }

      const events = Array.isArray(body.events) ? body.events.slice(0, 20) : [body];
      let recorded = 0;
      for (const ev of events) {
        const type = String(ev?.activityType || '').toUpperCase();
        if (!ALLOWED_ACTIVITIES.has(type)) continue;
        await logStudentActivity({
          studentId: tokenStudent.id,
          studentCode: tokenStudent.studentCode,
          activityType: type,
          pagePath: ev.pagePath || '/',
          collegeId: ev.collegeId || null,
          collegeName: ev.collegeName || '',
          metadata: ev.metadata || {},
          req,
        });
        recorded++;
      }

      return res.status(200).json({ tracked: true, recorded });
    }

    if (req.method === 'POST' && (action === 'save' || action === 'unsave')) {
      const tokenStudent = verifyStudentToken(req);
      if (!tokenStudent) {
        return res.status(401).json({ error: 'Please log in as a student to save colleges.' });
      }

      const collegeId = parseInt(body.collegeId || req.query?.collegeId, 10);
      if (Number.isNaN(collegeId)) {
        return res.status(400).json({ error: 'Valid collegeId is required.' });
      }

      const colRes = await query(`SELECT id, name FROM colleges WHERE id = $1 LIMIT 1`, [collegeId]);
      const collegeName = colRes.rows[0]?.name || body.collegeName || `College #${collegeId}`;

      if (action === 'save') {
        await query(
          `INSERT INTO student_saved_colleges (student_id, college_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [tokenStudent.id, collegeId]
        );
        await logStudentActivity({
          studentId: tokenStudent.id,
          studentCode: tokenStudent.studentCode,
          activityType: 'COLLEGE_SAVE',
          pagePath: body.pagePath || `/colleges/${collegeId}`,
          collegeId,
          collegeName,
          req,
        });
      } else {
        await query(`DELETE FROM student_saved_colleges WHERE student_id = $1 AND college_id = $2`, [
          tokenStudent.id,
          collegeId,
        ]);
        await logStudentActivity({
          studentId: tokenStudent.id,
          studentCode: tokenStudent.studentCode,
          activityType: 'COLLEGE_UNSAVE',
          pagePath: body.pagePath || `/colleges/${collegeId}`,
          collegeId,
          collegeName,
          req,
        });
      }

      const savedIds = await getSavedCollegeIds(tokenStudent.id);
      return res.status(200).json({ success: true, savedIds });
    }

    // =====================================================
    // 8. STUDENT SELF-PROFILE UPDATE: PUT /api/students?action=profile
    // =====================================================
    if (req.method === 'PUT' && action === 'profile') {
      const tokenStudent = verifyStudentToken(req);
      if (!tokenStudent) {
        return res.status(401).json({ error: 'Student login required.' });
      }

      const { name, targetCourse, preferredCity, preferredState, phone } = body;
      const cleanPhone = phone !== undefined ? normalizePhone(phone) : undefined;
      if (cleanPhone) {
        const dup = await query(`SELECT id FROM students WHERE phone = $1 AND id <> $2 LIMIT 1`, [
          cleanPhone,
          tokenStudent.id,
        ]);
        if (dup.rows.length > 0) {
          return res.status(409).json({ error: 'Another account already uses that phone number.' });
        }
      }

      const { rows } = await query(
        `UPDATE students SET
          name = COALESCE(NULLIF($1, ''), name),
          phone = COALESCE($2, phone),
          target_course = COALESCE($3, target_course),
          preferred_city = COALESCE($4, preferred_city),
          preferred_state = COALESCE($5, preferred_state),
          updated_at = NOW(),
          last_active_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [
          name !== undefined ? String(name).trim() : null,
          cleanPhone !== undefined ? cleanPhone : null,
          targetCourse !== undefined ? String(targetCourse).trim() : null,
          preferredCity !== undefined ? String(preferredCity).trim() : null,
          preferredState !== undefined ? String(preferredState).trim() : null,
          tokenStudent.id,
        ]
      );

      await logStudentActivity({
        studentId: tokenStudent.id,
        studentCode: tokenStudent.studentCode,
        activityType: 'PROFILE_UPDATE',
        pagePath: '/student/dashboard',
        req,
      });

      return res.status(200).json({ success: true, student: serializeStudent(rows[0]) });
    }

    // =====================================================
    // 9. ADMIN CRM: LIST STUDENTS, PROFILE + TIMELINE, UPDATE STATUS/NOTES
    // =====================================================
    if (req.method === 'GET' && action === 'list') {
      const actor = requireRole(req, res, 'VIEWER');
      if (!actor) return;

      const { q = '', status = 'All', hasLeads = 'All', activeWindow = 'All' } = req.query || {};
      const conditions = ['1=1'];
      const params = [];
      let p = 1;

      if (q && String(q).trim()) {
        params.push(`%${String(q).trim()}%`);
        const idx = p++;
        conditions.push(
          `(LOWER(s.student_code) LIKE LOWER($${idx}) OR LOWER(s.name) LIKE LOWER($${idx}) OR LOWER(s.email) LIKE LOWER($${idx}) OR s.phone LIKE $${idx})`
        );
      }

      if (status && status !== 'All') {
        params.push(status);
        conditions.push(`s.status = $${p++}`);
      }

      if (activeWindow === 'now') {
        conditions.push(`s.last_active_at >= NOW() - INTERVAL '15 minutes'`);
      } else if (activeWindow === 'today') {
        conditions.push(`s.last_active_at >= DATE_TRUNC('day', NOW())`);
      } else if (activeWindow === '7d') {
        conditions.push(`s.last_active_at >= NOW() - INTERVAL '7 days'`);
      }

      let havingSql = '';
      if (hasLeads === 'yes') {
        havingSql = `HAVING COUNT(DISTINCT l.id) > 0`;
      } else if (hasLeads === 'no') {
        havingSql = `HAVING COUNT(DISTINCT l.id) = 0`;
      }

      const { rows } = await query(
        `SELECT s.*,
           COUNT(DISTINCT l.id)::int AS leads_count,
           COUNT(DISTINCT sc.college_id)::int AS saved_count,
           COUNT(DISTINCT CASE WHEN sa.activity_type = 'COLLEGE_VIEW' THEN sa.id END)::int AS views_count,
           COUNT(DISTINCT CASE WHEN sa.activity_type = 'SEARCH' THEN sa.id END)::int AS searches_count,
           COUNT(DISTINCT sa.id)::int AS activities_count
         FROM students s
         LEFT JOIN leads l ON l.student_id = s.id
         LEFT JOIN student_saved_colleges sc ON sc.student_id = s.id
         LEFT JOIN student_activities sa ON sa.student_id = s.id
         WHERE ${conditions.join(' AND ')}
         GROUP BY s.id
         ${havingSql}
         ORDER BY s.last_active_at DESC
         LIMIT 500`,
        params
      );

      return res.status(200).json({ students: rows.map(serializeStudent) });
    }

    if (req.method === 'GET' && action === 'detail') {
      const actor = requireRole(req, res, 'VIEWER');
      if (!actor) return;

      const rawId = String(req.query?.id || '').trim();
      if (!rawId) return res.status(400).json({ error: 'Student id or studentCode is required.' });

      const isNumeric = /^\d+$/.test(rawId);
      const { rows } = await query(
        isNumeric
          ? `SELECT * FROM students WHERE id = $1 LIMIT 1`
          : `SELECT * FROM students WHERE UPPER(student_code) = UPPER($1) LIMIT 1`,
        [isNumeric ? Number(rawId) : rawId]
      );
      const student = rows[0];
      if (!student) return res.status(404).json({ error: 'Student not found.' });

      const [timelineRes, savedRes, viewedRes, leadsRes] = await Promise.all([
        query(
          `SELECT * FROM student_activities WHERE student_id = $1 ORDER BY created_at DESC LIMIT 300`,
          [student.id]
        ),
        query(
          `SELECT c.* FROM student_saved_colleges sc
           JOIN colleges c ON c.id = sc.college_id
           WHERE sc.student_id = $1 ORDER BY sc.created_at DESC`,
          [student.id]
        ),
        query(
          `SELECT DISTINCT ON (c.id) c.*, a.created_at AS viewed_at
           FROM student_activities a
           JOIN colleges c ON c.id = a.college_id
           WHERE a.student_id = $1 AND a.activity_type = 'COLLEGE_VIEW'
           ORDER BY c.id, a.created_at DESC`,
          [student.id]
        ),
        query(`SELECT * FROM leads WHERE student_id = $1 ORDER BY created_at DESC`, [student.id]),
      ]);

      return res.status(200).json({
        student: serializeStudent(student),
        timeline: timelineRes.rows.map((ev) => ({
          id: ev.id,
          activityType: ev.activity_type,
          pagePath: ev.page_path,
          collegeId: ev.college_id,
          collegeName: ev.college_name,
          metadata: ev.metadata || {},
          ipAddress: ev.ip_address,
          createdAt: ev.created_at,
        })),
        savedColleges: savedRes.rows.map((c) => serializeCollege(c)),
        viewedColleges: viewedRes.rows.map((c) => ({ ...serializeCollege(c), viewedAt: c.viewed_at })),
        searchHistory: timelineRes.rows
          .filter((ev) => ev.activity_type === 'SEARCH')
          .map((ev) => ({
            id: ev.id,
            query: ev.metadata?.q || '',
            filters: ev.metadata?.filters || {},
            resultsCount: ev.metadata?.resultsCount ?? null,
            createdAt: ev.created_at,
          })),
        leads: leadsRes.rows.map(serializeLead),
      });
    }

    if (req.method === 'PUT' && action === 'admin-update') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const { id, status, adminNotes, name, phone, targetCourse, preferredState } = body;
      if (!id) return res.status(400).json({ error: 'Student id is required.' });

      const validStatuses = ['Active', 'Contacted', 'Priority', 'Inactive'];
      if (status && !validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid student status.' });
      }

      const { rows } = await query(
        `UPDATE students SET
          status = COALESCE($1, status),
          admin_notes = COALESCE($2, admin_notes),
          name = COALESCE($3, name),
          phone = COALESCE($4, phone),
          target_course = COALESCE($5, target_course),
          preferred_state = COALESCE($6, preferred_state),
          updated_at = NOW()
         WHERE id = $7 RETURNING *`,
        [
          status ?? null,
          adminNotes ?? null,
          name !== undefined && String(name).trim() ? String(name).trim() : null,
          phone !== undefined ? normalizePhone(phone) : null,
          targetCourse !== undefined ? String(targetCourse).trim() : null,
          preferredState !== undefined ? String(preferredState).trim() : null,
          Number(id),
        ]
      );
      if (!rows[0]) return res.status(404).json({ error: 'Student not found.' });

      await recordAuditLog(
        actor,
        'Update Student CRM',
        `${rows[0].student_code}: Status=${rows[0].status}`
      );
      return res.status(200).json({ success: true, student: serializeStudent(rows[0]) });
    }

    if (req.method === 'DELETE' && action === 'admin-delete') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;
      const sid = parseInt(req.query?.id || body.id, 10);
      if (Number.isNaN(sid)) return res.status(400).json({ error: 'Valid student id is required.' });

      await query(`UPDATE leads SET student_id = NULL WHERE student_id = $1`, [sid]);
      await query(`DELETE FROM student_activities WHERE student_id = $1`, [sid]);
      await query(`DELETE FROM student_saved_colleges WHERE student_id = $1`, [sid]);
      const { rows } = await query(`DELETE FROM students WHERE id = $1 RETURNING student_code, name`, [sid]);
      if (!rows[0]) return res.status(404).json({ error: 'Student not found.' });

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Delete Student', `Deleted student ${rows[0].student_code} (${rows[0].name})`);
      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ error: `Unsupported method or action (${req.method} ${action})` });
  } catch (err) {
    console.error('Students API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
