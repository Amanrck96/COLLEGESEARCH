import * as XLSX from 'xlsx';
import { query, getPool, refreshSiteStatsSnapshot } from './db.js';
import { downloadAndHostImage } from './storage.js';
import { recordAuditLog } from './auth.js';
import { parseFeeRange, computeCourseFeeRange, formatFeeDisplay, isPlaceholderFeeString } from '../../shared/feeUtils.js';

export function normalizeSheetUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';

  // Published Google Sheet: .../pubhtml or .../pub -> force xlsx output
  if (url.includes('docs.google.com/spreadsheets/d/e/')) {
    if (url.includes('output=csv') || url.includes('output=xlsx')) return url;
    return url.replace(/\/pubhtml.*$/, '/pub?output=xlsx').replace(/\/pub\b.*$/, '/pub?output=xlsx');
  }

  // Standard Google Sheet edit/view link -> export xlsx
  const match = url.match(/https?:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && !url.includes('/export')) {
    const id = match[1];
    const gidMatch = url.match(/gid=(\d+)/);
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx${gidMatch ? `&gid=${gidMatch[1]}` : ''}`;
  }

  return url;
}

function makeExternalKey(name, city, explicitKey = '') {
  if (explicitKey && String(explicitKey).trim()) {
    return String(explicitKey).trim().slice(0, 120);
  }
  const slug = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return `${slug(name)}::${slug(city || 'india')}`.slice(0, 180);
}

function parseBool(val, defaultVal = true) {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  if (['false', '0', 'no', 'inactive', 'disabled', 'draft'].includes(s)) return false;
  if (['true', '1', 'yes', 'active', 'enabled', 'published'].includes(s)) return true;
  return defaultVal;
}

function parseCourses(raw, defaultFee = '') {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through to delimited parse
    }
  }
  return str
    .split(/[|;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((title) => ({
      title,
      duration: 'Full Time',
      fees: defaultFee && !isPlaceholderFeeString(defaultFee) ? defaultFee : '',
      eligibility: 'As per institute norms',
    }));
}

function parseFacilities(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore
    }
  }
  return str.split(',').map((s) => s.trim()).filter(Boolean);
}

function pickField(row, mapping, canonicalKey, aliases = []) {
  if (mapping && mapping[canonicalKey] && row[mapping[canonicalKey]] !== undefined) {
    return row[mapping[canonicalKey]];
  }
  if (row[canonicalKey] !== undefined) return row[canonicalKey];
  const lowerEntries = Object.entries(row);
  const candidates = [canonicalKey, ...aliases].map((a) => a.toLowerCase().replace(/[\s_-]+/g, ''));
  for (const [k, v] of lowerEntries) {
    const normK = String(k).toLowerCase().replace(/[\s_-]+/g, '');
    if (candidates.includes(normK) && v !== undefined && v !== null) {
      return v;
    }
  }
  return '';
}

function extractNormalizedRow(rawRow, mapping = null) {
  const name = String(pickField(rawRow, mapping, 'name', ['college_name', 'college', 'institute', 'university'])).trim();
  const city = String(pickField(rawRow, mapping, 'city', ['location', 'town'])).trim();
  const location = String(pickField(rawRow, mapping, 'location', ['city'])).trim() || city;
  const state = String(pickField(rawRow, mapping, 'state', ['province'])).trim();
  const explicitKey = String(pickField(rawRow, mapping, 'college_id', ['external_key', 'externalKey', 'id', 'slug'])).trim();
  const imageUrl = String(pickField(rawRow, mapping, 'image_url', ['imageUrl', 'img', 'image', 'photo', 'campus_image'])).trim();
  const statusRaw = pickField(rawRow, mapping, 'status', ['is_active', 'active']);
  const rawFees = String(pickField(rawRow, mapping, 'fees', ['fee', 'annual_fees', 'tuition', 'fee_range'])).trim();
  const rawFeeMin = pickField(rawRow, mapping, 'fee_min', ['feeMin', 'min_fee', 'minimum_fee']);
  const rawFeeMax = pickField(rawRow, mapping, 'fee_max', ['feeMax', 'max_fee', 'maximum_fee']);
  const rawCurrency = String(pickField(rawRow, mapping, 'fee_currency', ['feeCurrency', 'currency'])).trim().toUpperCase();
  const rawCoursesInput = pickField(rawRow, mapping, 'courses', ['programs', 'streams']);
  const parsedCourses = parseCourses(rawCoursesInput, isPlaceholderFeeString(rawFees) ? '' : rawFees);

  let parsedFee = parseFeeRange({
    feeMin: rawFeeMin,
    feeMax: rawFeeMax,
    feeCurrency: rawCurrency || undefined,
    fees: rawFees,
  });
  if (parsedFee.feeMin == null && parsedCourses.length > 0) {
    parsedFee = computeCourseFeeRange(parsedCourses, parsedFee.feeCurrency);
  }
  const fees = parsedFee.feeMin != null
    ? formatFeeDisplay(parsedFee, '')
    : (isPlaceholderFeeString(rawFees) ? '' : rawFees);

  const isActive = parseBool(statusRaw, true);
  const published = parseBool(pickField(rawRow, mapping, 'published', ['visible']), isActive);
  const featured = parseBool(pickField(rawRow, mapping, 'featured', []), false);

  const ratingNum = parseFloat(pickField(rawRow, mapping, 'rating', ['score'])) || 4.5;
  const rankingNum = parseInt(pickField(rawRow, mapping, 'ranking', ['rank', 'nirf_rank']), 10) || 100;

  return {
    explicitKey,
    externalKey: makeExternalKey(name, city || location, explicitKey),
    name,
    shortName: String(pickField(rawRow, mapping, 'short_name', ['shortName', 'code', 'acronym'])).trim(),
    city: city || location,
    location: location || city,
    state,
    country: String(pickField(rawRow, mapping, 'country', [])).trim() || 'India',
    address: String(pickField(rawRow, mapping, 'address', [])).trim() || [location, state].filter(Boolean).join(', '),
    phone: String(pickField(rawRow, mapping, 'phone', ['contact', 'mobile'])).trim(),
    email: String(pickField(rawRow, mapping, 'email', [])).trim(),
    website: String(pickField(rawRow, mapping, 'website', ['url', 'portal'])).trim(),
    rating: Math.min(5, Math.max(0, ratingNum)),
    ranking: rankingNum > 0 ? rankingNum : 100,
    type: String(pickField(rawRow, mapping, 'type', ['ownership', 'category'])).trim() || 'Private',
    ownership: String(pickField(rawRow, mapping, 'ownership', ['type'])).trim(),
    about: String(pickField(rawRow, mapping, 'about', ['description', 'overview'])).trim(),
    fees,
    feeMin: parsedFee.feeMin,
    feeMax: parsedFee.feeMax,
    feeCurrency: parsedFee.feeCurrency || 'INR',
    examsAccepted: String(pickField(rawRow, mapping, 'exams_accepted', ['exams', 'entrance_exam', 'entrance_exams'])).trim(),
    highestPackage: String(pickField(rawRow, mapping, 'highest_package', ['highestPackage', 'max_ctc'])).trim(),
    averagePackage: String(pickField(rawRow, mapping, 'average_package', ['averagePackage', 'avg_ctc'])).trim(),
    placements: String(pickField(rawRow, mapping, 'placements', ['placement_rate'])).trim(),
    highlights: String(pickField(rawRow, mapping, 'highlights', [])).trim(),
    topRecruiters: String(pickField(rawRow, mapping, 'top_recruiters', ['topRecruiters', 'recruiters'])).trim(),
    established: String(pickField(rawRow, mapping, 'established', ['estd', 'year'])).trim(),
    facilities: parseFacilities(pickField(rawRow, mapping, 'facilities', ['amenities'])),
    courses: parsedCourses,
    imageUrl,
    isActive,
    published,
    featured,
  };
}

/**
 * Upsert an array of raw Excel rows into PostgreSQL `colleges` & `college_images`,
 * logging full metrics into `sync_runs`.
 */
export async function runCollegeSyncRows({
  rows,
  triggerType = 'MANUAL_UPLOAD',
  sourceUrl = '',
  mapping = null,
  deactivateMissing = false,
  actor = { name: 'System', role: 'SYSTEM' },
}) {
  const { rows: runInsertRows } = await query(
    `INSERT INTO sync_runs (trigger_type, source_url, status, total_rows) VALUES ($1, $2, 'RUNNING', $3) RETURNING id`,
    [triggerType, sourceUrl, rows.length]
  );
  const runId = runInsertRows[0].id;

  let addedCount = 0;
  let updatedCount = 0;
  let deactivatedCount = 0;
  let imagesSynced = 0;
  let failedCount = 0;
  const errors = [];
  const touchedCollegeIds = new Set();

  const db = getPool();

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 2; // Excel 1-indexed + header row
    try {
      const dto = extractNormalizedRow(rows[i], mapping);
      if (!dto.name) {
        failedCount++;
        errors.push({ row: rowNumber, college: '(missing name)', error: 'College Name is required' });
        continue;
      }

      // Match existing college by numeric id, external_key, or normalized (name + city)
      let existing = null;
      if (dto.explicitKey && /^\d+$/.test(dto.explicitKey)) {
        const byId = await db.query(`SELECT * FROM colleges WHERE id = $1`, [Number(dto.explicitKey)]);
        existing = byId.rows[0] || null;
      }
      if (!existing) {
        const byKey = await db.query(`SELECT * FROM colleges WHERE external_key = $1`, [dto.externalKey]);
        existing = byKey.rows[0] || null;
      }
      if (!existing && dto.city) {
        const byNameCity = await db.query(
          `SELECT * FROM colleges WHERE LOWER(TRIM(name)) = LOWER($1) AND LOWER(TRIM(COALESCE(NULLIF(city, ''), location))) = LOWER($2) LIMIT 1`,
          [dto.name, dto.city]
        );
        existing = byNameCity.rows[0] || null;
      }
      if (!existing && !dto.city) {
        const byNameOnly = await db.query(
          `SELECT * FROM colleges WHERE LOWER(TRIM(name)) = LOWER($1) LIMIT 1`,
          [dto.name]
        );
        existing = byNameOnly.rows[0] || null;
      }

      const syncSource = triggerType === 'MANUAL_UPLOAD' ? 'excel_upload' : 'sheet_url';

      // Image change detection: only download & host if URL is non-empty AND changed
      let finalImageUrl = existing?.image_url || '';
      let finalSourceImageUrl = existing?.source_image_url || '';
      let imageErrorMsg = null;

      const incomingImg = dto.imageUrl;
      if (incomingImg && incomingImg !== finalSourceImageUrl && incomingImg !== finalImageUrl) {
        try {
          const uploaded = await downloadAndHostImage(incomingImg, dto.name);
          finalImageUrl = uploaded.hostedUrl;
          finalSourceImageUrl = incomingImg;
          imagesSynced++;
        } catch (imgErr) {
          // Keep existing image untouched and log error
          imageErrorMsg = imgErr.message;
          errors.push({
            row: rowNumber,
            college: dto.name,
            url: incomingImg,
            error: `Image sync failed (kept old image): ${imgErr.message}`,
          });
          failedCount++;
        }
      }

      let targetCollegeId;
      if (existing) {
        targetCollegeId = existing.id;
        await db.query(
          `UPDATE colleges SET
            name = $1,
            short_name = COALESCE(NULLIF($2, ''), short_name),
            city = COALESCE(NULLIF($3, ''), city),
            location = COALESCE(NULLIF($4, ''), location),
            state = COALESCE(NULLIF($5, ''), state),
            country = COALESCE(NULLIF($6, ''), country),
            address = COALESCE(NULLIF($7, ''), address),
            phone = COALESCE(NULLIF($8, ''), phone),
            email = COALESCE(NULLIF($9, ''), email),
            website = COALESCE(NULLIF($10, ''), website),
            rating = $11,
            ranking = $12,
            type = COALESCE(NULLIF($13, ''), type),
            ownership = COALESCE(NULLIF($14, ''), ownership),
            about = COALESCE(NULLIF($15, ''), about),
            fees = COALESCE(NULLIF($16, ''), fees),
            exams_accepted = COALESCE(NULLIF($17, ''), exams_accepted),
            highest_package = COALESCE(NULLIF($18, ''), highest_package),
            average_package = COALESCE(NULLIF($19, ''), average_package),
            placements = COALESCE(NULLIF($20, ''), placements),
            highlights = COALESCE(NULLIF($21, ''), highlights),
            top_recruiters = COALESCE(NULLIF($22, ''), top_recruiters),
            established = COALESCE(NULLIF($23, ''), established),
            facilities = CASE WHEN jsonb_array_length($24::jsonb) > 0 THEN $24::jsonb ELSE facilities END,
            courses = CASE WHEN jsonb_array_length($25::jsonb) > 0 THEN $25::jsonb ELSE courses END,
            image_url = $26,
            source_image_url = $27,
            is_active = $28,
            published = $29,
            featured = $30,
            sync_source = $31,
            fee_min = COALESCE($32, fee_min),
            fee_max = COALESCE($33, fee_max),
            fee_currency = COALESCE(NULLIF($34, ''), fee_currency),
            updated_at = NOW()
          WHERE id = $35`,
          [
            dto.name,
            dto.shortName,
            dto.city,
            dto.location,
            dto.state,
            dto.country,
            dto.address,
            dto.phone,
            dto.email,
            dto.website,
            dto.rating,
            dto.ranking,
            dto.type,
            dto.ownership,
            dto.about,
            dto.fees,
            dto.examsAccepted,
            dto.highestPackage,
            dto.averagePackage,
            dto.placements,
            dto.highlights,
            dto.topRecruiters,
            dto.established,
            JSON.stringify(dto.facilities),
            JSON.stringify(dto.courses),
            finalImageUrl,
            finalSourceImageUrl,
            dto.isActive,
            dto.published,
            dto.featured,
            syncSource,
            dto.feeMin,
            dto.feeMax,
            dto.feeCurrency,
            existing.id,
          ]
        );
        updatedCount++;
        if (existing.is_active && !dto.isActive) {
          deactivatedCount++;
        }
      } else {
        const ins = await db.query(
          `INSERT INTO colleges (
            external_key, name, short_name, city, location, state, country, address,
            phone, email, website, rating, ranking, type, ownership, about, fees,
            exams_accepted, highest_package, average_package, placements, highlights,
            top_recruiters, established, facilities, courses, image_url, source_image_url,
            is_active, published, featured, verified, sync_source,
            fee_min, fee_max, fee_currency
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25::jsonb,$26::jsonb,$27,$28,$29,$30,$31,TRUE,$32,$33,$34,$35
          ) RETURNING id`,
          [
            dto.externalKey,
            dto.name,
            dto.shortName,
            dto.city,
            dto.location,
            dto.state,
            dto.country,
            dto.address,
            dto.phone,
            dto.email,
            dto.website,
            dto.rating,
            dto.ranking,
            dto.type,
            dto.ownership,
            dto.about,
            dto.fees,
            dto.examsAccepted,
            dto.highestPackage,
            dto.averagePackage,
            dto.placements,
            dto.highlights,
            dto.topRecruiters,
            dto.established,
            JSON.stringify(dto.facilities),
            JSON.stringify(dto.courses),
            finalImageUrl,
            finalSourceImageUrl,
            dto.isActive,
            dto.published,
            dto.featured,
            syncSource,
            dto.feeMin,
            dto.feeMax,
            dto.feeCurrency,
          ]
        );
        targetCollegeId = ins.rows[0].id;
        addedCount++;
      }

      touchedCollegeIds.add(targetCollegeId);

      // Record primary image tracking in college_images
      if (imageErrorMsg) {
        await db.query(
          `INSERT INTO college_images (college_id, source_url, hosted_url, is_primary, status, error_message)
           VALUES ($1, $2, $3, FALSE, 'FAILED', $4)`,
          [targetCollegeId, incomingImg, finalImageUrl || '', imageErrorMsg]
        );
      } else if (incomingImg && finalImageUrl && incomingImg === finalSourceImageUrl) {
        await db.query(`UPDATE college_images SET is_primary = FALSE WHERE college_id = $1`, [targetCollegeId]);
        await db.query(
          `INSERT INTO college_images (college_id, source_url, hosted_url, is_primary, status)
           VALUES ($1, $2, $3, TRUE, 'ACTIVE')`,
          [targetCollegeId, finalSourceImageUrl, finalImageUrl]
        );
      }
    } catch (rowErr) {
      failedCount++;
      errors.push({
        row: rowNumber,
        college: rows[i]?.name || rows[i]?.Name || 'Unknown',
        error: rowErr.message,
      });
    }
  }

  // Deactivate rows removed from the remote sheet (either sheet-managed rows or all if configured)
  if ((triggerType === 'CRON' || triggerType === 'MANUAL_URL') && rows.length > 0 && touchedCollegeIds.size > 0) {
    const idArr = Array.from(touchedCollegeIds);
    const scopeSql = deactivateMissing
      ? `UPDATE colleges SET is_active = FALSE, updated_at = NOW() WHERE is_active = TRUE AND id <> ALL($1::int[])`
      : `UPDATE colleges SET is_active = FALSE, updated_at = NOW() WHERE is_active = TRUE AND sync_source = 'sheet_url' AND id <> ALL($1::int[])`;
    const deactRes = await db.query(scopeSql, [idArr]);
    deactivatedCount += deactRes.rowCount || 0;
  }

  const finalStatus = failedCount === 0 ? 'SUCCESS' : addedCount + updatedCount > 0 ? 'PARTIAL' : 'FAILED';

  await db.query(
    `UPDATE sync_runs SET
      status = $1,
      added_count = $2,
      updated_count = $3,
      deactivated_count = $4,
      images_synced = $5,
      failed_count = $6,
      errors = $7::jsonb,
      finished_at = NOW()
     WHERE id = $8`,
    [
      finalStatus,
      addedCount,
      updatedCount,
      deactivatedCount,
      imagesSynced,
      failedCount,
      JSON.stringify(errors.slice(0, 100)),
      runId,
    ]
  );

  await refreshSiteStatsSnapshot();
  await recordAuditLog(
    actor,
    `Excel Sync (${triggerType})`,
    `Rows: ${rows.length}, Added: ${addedCount}, Updated: ${updatedCount}, Deactivated: ${deactivatedCount}, Images: ${imagesSynced}, Failed: ${failedCount}`
  );

  return {
    runId,
    status: finalStatus,
    totalRows: rows.length,
    added: addedCount,
    updated: updatedCount,
    deactivated: deactivatedCount,
    imagesSynced,
    failed: failedCount,
    errors: errors.slice(0, 50),
  };
}

/**
 * Download an Excel (.xlsx/.xls/.csv) or published Google Sheet URL and sync to Postgres.
 */
export async function syncFromExcelUrl({
  url,
  triggerType = 'MANUAL_URL',
  deactivateMissing = false,
  actor = { name: 'Cron Scheduler', role: 'SYSTEM' },
}) {
  const normalizedUrl = normalizeSheetUrl(url);
  if (!normalizedUrl) {
    throw new Error('No Excel / Google Sheet URL configured.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let res;
  try {
    res = await fetch(normalizedUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'CollegeCompass-ExcelSync/1.0' },
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    await query(
      `INSERT INTO sync_runs (trigger_type, source_url, status, failed_count, errors, finished_at)
       VALUES ($1, $2, 'FAILED', 1, $3::jsonb, NOW())`,
      [triggerType, normalizedUrl, JSON.stringify([{ row: 0, error: `Download failed: HTTP ${res.status}` }])]
    );
    throw new Error(`Failed to fetch spreadsheet URL (HTTP ${res.status})`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  let workbook;
  if (contentType.includes('text/csv') || normalizedUrl.includes('output=csv') || normalizedUrl.endsWith('.csv')) {
    workbook = XLSX.read(buffer.toString('utf8'), { type: 'string' });
  } else {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Downloaded spreadsheet contains no sheets.');
  }

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { defval: '' });
  return runCollegeSyncRows({
    rows,
    triggerType,
    sourceUrl: normalizedUrl,
    deactivateMissing,
    actor,
  });
}
