import { query, refreshSiteStatsSnapshot } from '../_lib/db.js';
import { verifyToken, requireRole, recordAuditLog } from '../_lib/auth.js';
import { serializeCollege } from '../_lib/mappers.js';
import { downloadAndHostImage } from '../_lib/storage.js';
import { parseFeeRange, computeCourseFeeRange, formatFeeDisplay, isPlaceholderFeeString } from '../../shared/feeUtils.js';

export default async function handler(req, res) {
  try {
    const id = parseInt(req.query?.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Valid numeric college id is required.' });
    }

    if (req.method === 'GET') {
      const isAdminView = req.query?.admin === 'true' && Boolean(verifyToken(req));
      const { rows } = await query(`SELECT * FROM colleges WHERE id = $1 AND is_active = TRUE`, [id]);
      const row = rows[0];
      if (!row || (!isAdminView && row.published === false)) {
        return res.status(404).json({ error: 'College not found' });
      }

      const imgRes = await query(
        `SELECT * FROM college_images WHERE college_id = $1 AND status = 'ACTIVE' ORDER BY is_primary DESC, id ASC`,
        [id]
      );
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(serializeCollege(row, imgRes.rows));
    }

    if (req.method === 'PUT') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const existingRes = await query(`SELECT * FROM colleges WHERE id = $1`, [id]);
      const existing = existingRes.rows[0];
      if (!existing) {
        return res.status(404).json({ error: 'College not found' });
      }

      const body = req.body || {};
      let nextImageUrl = body.img ?? body.imageUrl ?? existing.image_url;
      let nextSourceImageUrl = existing.source_image_url;

      if (
        nextImageUrl &&
        nextImageUrl !== existing.image_url &&
        nextImageUrl !== existing.source_image_url &&
        (String(nextImageUrl).startsWith('http://') || String(nextImageUrl).startsWith('https://'))
      ) {
        nextSourceImageUrl = String(nextImageUrl).trim();
        try {
          const uploaded = await downloadAndHostImage(nextSourceImageUrl, body.name || existing.name);
          nextImageUrl = uploaded.hostedUrl;
        } catch {
          // Preserve provided URL cleanly if external host transfer unavailable
          nextImageUrl = nextSourceImageUrl;
        }
      }

      const feeTouched =
        body.fees !== undefined ||
        body.feeMin !== undefined ||
        body.feeMax !== undefined ||
        body.feeCurrency !== undefined ||
        body.clearFees === true;
      const incomingCourses = Array.isArray(body.courses) ? body.courses : existing.courses;
      let nextFees = existing.fees;
      let nextFeeMin = existing.fee_min != null ? Number(existing.fee_min) : null;
      let nextFeeMax = existing.fee_max != null ? Number(existing.fee_max) : null;
      let nextFeeCurrency = existing.fee_currency || 'INR';

      if (feeTouched) {
        const candidateCurrency = String(body.feeCurrency ?? existing.fee_currency ?? 'INR').trim().toUpperCase() || 'INR';
        const hasExplicitMin = body.feeMin !== undefined && body.feeMin !== '' && body.feeMin !== null && Number(body.feeMin) > 0;
        const hasExplicitMax = body.feeMax !== undefined && body.feeMax !== '' && body.feeMax !== null && Number(body.feeMax) > 0;
        const rawFeeStr = body.fees !== undefined ? String(body.fees || '').trim() : existing.fees;

        if (body.clearFees === true) {
          nextFeeMin = null;
          nextFeeMax = null;
          nextFeeCurrency = candidateCurrency;
          nextFees = '';
        } else if (hasExplicitMin || hasExplicitMax) {
          const parsed = parseFeeRange({
            feeMin: hasExplicitMin ? Number(body.feeMin) : Number(body.feeMax),
            feeMax: hasExplicitMax ? Number(body.feeMax) : Number(body.feeMin),
            feeCurrency: candidateCurrency,
          });
          nextFeeMin = parsed.feeMin;
          nextFeeMax = parsed.feeMax;
          nextFeeCurrency = parsed.feeCurrency;
          nextFees = formatFeeDisplay(parsed, '');
        } else if (rawFeeStr && !isPlaceholderFeeString(rawFeeStr)) {
          const parsed = parseFeeRange(rawFeeStr, candidateCurrency);
          nextFeeMin = parsed.feeMin;
          nextFeeMax = parsed.feeMax;
          nextFeeCurrency = parsed.feeCurrency;
          nextFees = parsed.feeMin != null ? formatFeeDisplay(parsed, '') : rawFeeStr;
        } else if (Array.isArray(body.courses) && body.courses.length > 0 && body.fees === undefined) {
          const cRange = computeCourseFeeRange(body.courses, candidateCurrency);
          nextFeeMin = cRange.feeMin;
          nextFeeMax = cRange.feeMax;
          nextFeeCurrency = cRange.feeCurrency;
          nextFees = nextFeeMin != null ? formatFeeDisplay(cRange, '') : '';
        } else {
          nextFeeMin = null;
          nextFeeMax = null;
          nextFeeCurrency = candidateCurrency;
          nextFees = '';
        }
      } else if (Array.isArray(body.courses) && nextFeeMin == null) {
        const cRange = computeCourseFeeRange(incomingCourses, nextFeeCurrency);
        if (cRange.feeMin != null) {
          nextFeeMin = cRange.feeMin;
          nextFeeMax = cRange.feeMax;
          nextFeeCurrency = cRange.feeCurrency;
          nextFees = formatFeeDisplay(cRange, '');
        }
      }

      const { rows } = await query(
        `UPDATE colleges SET
          name = COALESCE($1, name),
          short_name = COALESCE($2, short_name),
          city = COALESCE($3, city),
          location = COALESCE($4, location),
          state = COALESCE($5, state),
          country = COALESCE($6, country),
          address = COALESCE($7, address),
          phone = COALESCE($8, phone),
          email = COALESCE($9, email),
          website = COALESCE($10, website),
          rating = COALESCE($11, rating),
          ranking = COALESCE($12, ranking),
          type = COALESCE($13, type),
          ownership = COALESCE($14, ownership),
          about = COALESCE($15, about),
          fees = $16,
          exams_accepted = COALESCE($17, exams_accepted),
          highest_package = COALESCE($18, highest_package),
          average_package = COALESCE($19, average_package),
          placements = COALESCE($20, placements),
          highlights = COALESCE($21, highlights),
          top_recruiters = COALESCE($22, top_recruiters),
          facilities = COALESCE($23::jsonb, facilities),
          courses = COALESCE($24::jsonb, courses),
          logo_url = COALESCE($25, logo_url),
          image_url = $26,
          source_image_url = $27,
          established = COALESCE($28, established),
          published = COALESCE($29, published),
          featured = COALESCE($30, featured),
          fee_min = $31,
          fee_max = $32,
          fee_currency = $33,
          updated_at = NOW()
        WHERE id = $34
        RETURNING *`,
        [
          body.name ?? null,
          body.shortName ?? null,
          body.city ?? null,
          body.location ?? null,
          body.state ?? null,
          body.country ?? null,
          body.address ?? null,
          body.phone ?? null,
          body.email ?? null,
          body.website ?? null,
          body.rating !== undefined ? Number(body.rating) : null,
          body.ranking !== undefined ? Number(body.ranking) : null,
          body.type ?? null,
          body.ownership ?? null,
          body.about ?? null,
          nextFees,
          body.exams ?? null,
          body.highestPackage ?? null,
          body.averagePackage ?? null,
          body.placements ?? null,
          body.highlights ?? null,
          body.topRecruiters ?? null,
          Array.isArray(body.facilities) ? JSON.stringify(body.facilities) : null,
          Array.isArray(body.courses) ? JSON.stringify(body.courses) : null,
          body.logo ?? null,
          nextImageUrl || '',
          nextSourceImageUrl || '',
          body.established ?? null,
          typeof body.published === 'boolean' ? body.published : null,
          typeof body.featured === 'boolean' ? body.featured : null,
          nextFeeMin,
          nextFeeMax,
          nextFeeCurrency,
          id,
        ]
      );

      if (nextImageUrl && nextImageUrl !== existing.image_url) {
        await query(`UPDATE college_images SET is_primary = FALSE WHERE college_id = $1`, [id]);
        await query(
          `INSERT INTO college_images (college_id, source_url, hosted_url, is_primary, status)
           VALUES ($1, $2, $3, TRUE, 'ACTIVE')`,
          [id, nextSourceImageUrl || nextImageUrl, nextImageUrl]
        );
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Update College', `Updated college #${id}: ${rows[0].name}`);
      return res.status(200).json(serializeCollege(rows[0]));
    }

    if (req.method === 'DELETE') {
      const actor = requireRole(req, res, 'ADMIN');
      if (!actor) return;

      const { rows } = await query(`DELETE FROM colleges WHERE id = $1 RETURNING id, name`, [id]);
      if (rows.length === 0) {
        return res.status(404).json({ error: 'College not found' });
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Delete College', `Deleted college #${id}: ${rows[0].name}`);
      return res.status(200).json({ success: true, id });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('College detail API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
