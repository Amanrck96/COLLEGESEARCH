import { query, refreshSiteStatsSnapshot } from '../_lib/db.js';
import { verifyToken, requireRole, recordAuditLog } from '../_lib/auth.js';
import { serializeCollege } from '../_lib/mappers.js';
import { downloadAndHostImage } from '../_lib/storage.js';
import { parseFeeRange, computeCourseFeeRange, formatFeeDisplay, isPlaceholderFeeString } from '../../shared/feeUtils.js';

const STOP_WORDS = new Set([
  'top', 'best', 'in', 'of', 'for', 'the', 'and', 'colleges', 'college',
  'institutes', 'institute', 'universities', 'university', 'list',
]);

function expandSearchToken(tok) {
  const clean = tok.replace(/\./g, '');
  const map = {
    btech: ['b.tech', 'btech', 'b.e.', 'engineering'],
    be: ['b.tech', 'btech', 'b.e.', 'engineering'],
    engineering: ['b.tech', 'btech', 'b.e.', 'engineering', 'technology'],
    mba: ['mba', 'pgdm', 'management', 'business'],
    pgdm: ['mba', 'pgdm', 'management'],
    management: ['mba', 'pgdm', 'management', 'business'],
    medical: ['medical', 'mbbs', 'neet', 'medicine', 'hospital'],
    mbbs: ['medical', 'mbbs', 'medicine'],
    dental: ['dental', 'bds', 'mds'],
    pharmacy: ['pharma', 'pharmacy', 'b.pharm', 'd.pharm'],
    neet: ['medical', 'mbbs', 'neet'],
    bangalore: ['bangalore', 'bengaluru'],
    bengaluru: ['bangalore', 'bengaluru'],
    bombay: ['bombay', 'mumbai'],
    mumbai: ['bombay', 'mumbai'],
    iit: ['iit', 'indian institute of technology'],
    iits: ['iit', 'indian institute of technology'],
    iim: ['iim', 'indian institute of management'],
    iims: ['iim', 'indian institute of management'],
    nit: ['nit', 'national institute of technology'],
    nits: ['nit', 'national institute of technology'],
    iiit: ['iiit', 'indian institute of information technology'],
    iiits: ['iiit', 'indian institute of information technology'],
    aiims: ['aiims', 'all india institute of medical sciences'],
    govt: ['government', 'public/government', 'institute of national importance'],
    government: ['government', 'public/government', 'institute of national importance'],
    deemed: ['deemed'],
  };
  if (map[clean]) return map[clean];
  if (clean.endsWith('s') && clean.length > 3) return [tok, clean, clean.slice(0, -1)];
  return [tok, clean];
}

function normalizeStateDisplay(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const lower = s.toLowerCase().replace(/\s+/g, ' ');
  const fixed = {
    chhatisgarh: 'Chhattisgarh',
    chhattisgarh: 'Chhattisgarh',
    'delhi ncr': 'Delhi NCR',
    delhi: 'Delhi',
    'andaman & nicobar': 'Andaman & Nicobar',
    'dadra & nagar haveli and daman & diu': 'Dadra & Nagar Haveli and Daman & Diu',
    'jammu & kashmir': 'Jammu & Kashmir',
  };
  if (fixed[lower]) return fixed[lower];
  return lower.replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeCityDisplay(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return s;
}

function expandStreamTokens(courseParam) {
  const lower = String(courseParam).toLowerCase().trim();
  if (lower.includes('tech') || lower.includes('engineering')) return ['b.tech', 'btech', 'engineering', 'technology', 'b.e.'];
  if (lower.includes('mba') || lower.includes('management')) return ['mba', 'pgdm', 'management', 'business'];
  if (lower.includes('medical') || lower.includes('mbbs')) return ['medical', 'mbbs', 'medicine', 'hospital', 'health'];
  if (lower.includes('pharm')) return ['pharma', 'pharmacy', 'b.pharm', 'd.pharm'];
  if (lower.includes('bca') || lower.includes('mca') || lower.includes('computer')) return ['bca', 'mca', 'computer', 'software'];
  if (lower.includes('law')) return ['law', 'llb', 'll.b', 'juridical', 'nlu'];
  if (lower.includes('design') || lower.includes('fashion')) return ['design', 'fashion', 'b.des', 'nift'];
  if (lower.includes('science')) return ['b.sc', 'm.sc', 'science'];
  if (lower.includes('commerce')) return ['b.com', 'm.com', 'commerce', 'account'];
  return [lower];
}

function isJunkLabel(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || ['unknown', 'null', 'undefined', 'india top', 'n/a', 'na', 'tamil', 'west'].includes(s);
}

const STREAM_DEFINITIONS = [
  { label: 'Engineering (B.Tech / B.E. / M.Tech)', col: 'cnt_eng' },
  { label: 'Management (MBA / PGDM / BBA)', col: 'cnt_mba' },
  { label: 'Medical (MBBS / MD / MS)', col: 'cnt_med' },
  { label: 'Pharmacy (B.Pharm / D.Pharm)', col: 'cnt_pharm' },
  { label: 'Computer Applications (BCA / MCA)', col: 'cnt_comp' },
  { label: 'Law (LLB / BA LLB / LLM)', col: 'cnt_law' },
  { label: 'Design & Fashion (B.Des / M.Des)', col: 'cnt_design' },
  { label: 'Science (B.Sc / M.Sc)', col: 'cnt_sci' },
  { label: 'Commerce & Banking (B.Com / M.Com)', col: 'cnt_com' },
];

async function handleGetFilters(res) {
  const [geoRes, facetsRes] = await Promise.all([
    query(
      `SELECT DISTINCT COALESCE(NULLIF(TRIM(country), ''), 'India') AS country,
              NULLIF(TRIM(state), '') AS state,
              NULLIF(TRIM(COALESCE(NULLIF(TRIM(city), ''), TRIM(location))), '') AS city
       FROM colleges
       WHERE is_active = TRUE AND published = TRUE`
    ),
    query(`
      SELECT
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(b\\.?tech|btech|engineering|technology|b\\.e\\.)')::int AS cnt_eng,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(mba|pgdm|management|business)')::int AS cnt_mba,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(medical|mbbs|medicine|hospital)')::int AS cnt_med,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(pharma|pharmacy|b\\.pharm|d\\.pharm)')::int AS cnt_pharm,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(\\bbca\\b|\\bmca\\b|computer|software)')::int AS cnt_comp,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(\\blaw\\b|\\bllb\\b|ll\\.b|juridical|\\bnlu\\b)')::int AS cnt_law,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(design|fashion|b\\.des|nift)')::int AS cnt_design,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(b\\.sc|m\\.sc|science)')::int AS cnt_sci,
        COUNT(*) FILTER (WHERE LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text)) ~ '(b\\.com|m\\.com|commerce|account)')::int AS cnt_com,
        COUNT(*) FILTER (WHERE LOWER(type) LIKE '%private%' AND LOWER(type) NOT LIKE '%deemed%')::int AS cnt_private,
        COUNT(*) FILTER (WHERE LOWER(type) LIKE '%government%' OR LOWER(type) LIKE '%public%' OR LOWER(type) LIKE '%national importance%' OR LOWER(type) LIKE '%central university%' OR LOWER(ownership) LIKE '%government%')::int AS cnt_govt,
        COUNT(*) FILTER (WHERE LOWER(type) LIKE '%deemed%' OR LOWER(ownership) LIKE '%deemed%')::int AS cnt_deemed,
        COUNT(*) FILTER (WHERE LOWER(type) LIKE '%national importance%')::int AS cnt_ini,
        COUNT(*) FILTER (WHERE fee_min IS NOT NULL)::int AS cnt_priced,
        COALESCE(MIN(CASE WHEN fee_min IS NOT NULL THEN CASE WHEN UPPER(fee_currency) = 'USD' THEN fee_min * 85 ELSE fee_min END END), 0)::bigint AS min_fee,
        COALESCE(MAX(CASE WHEN COALESCE(fee_max, fee_min) IS NOT NULL THEN CASE WHEN UPPER(fee_currency) = 'USD' THEN COALESCE(fee_max, fee_min) * 85 ELSE COALESCE(fee_max, fee_min) END END), 2500000)::bigint AS max_fee,
        COUNT(*) FILTER (WHERE LOWER(facilities::text) LIKE '%hostel%')::int AS cnt_hostel_yes,
        COUNT(*) FILTER (WHERE LOWER(facilities::text) NOT LIKE '%hostel%')::int AS cnt_hostel_no,
        COUNT(*) FILTER (WHERE COALESCE(CASE WHEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric >= 1000 THEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric / 100000.0 ELSE SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric END, 0) >= 5)::int AS cnt_pkg_5,
        COUNT(*) FILTER (WHERE COALESCE(CASE WHEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric >= 1000 THEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric / 100000.0 ELSE SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric END, 0) >= 10)::int AS cnt_pkg_10,
        COUNT(*) FILTER (WHERE COALESCE(CASE WHEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric >= 1000 THEN SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric / 100000.0 ELSE SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)')::numeric END, 0) >= 15)::int AS cnt_pkg_15,
        COUNT(*) FILTER (WHERE rating >= 4.5)::int AS cnt_r45,
        COUNT(*) FILTER (WHERE rating >= 4.0)::int AS cnt_r40,
        COUNT(*) FILTER (WHERE rating >= 3.5)::int AS cnt_r35,
        COUNT(*) FILTER (WHERE rating >= 3.0)::int AS cnt_r30
      FROM colleges
      WHERE is_active = TRUE AND published = TRUE
    `),
  ]);

  const rows = geoRes.rows;
  const f = facetsRes.rows[0] || {};
  const countrySet = new Set();
  const stateMap = new Map();
  const citiesByState = {};

  for (const r of rows) {
    if (r.country && !isJunkLabel(r.country)) countrySet.add(r.country);
    if (r.state && !isJunkLabel(r.state)) {
      const canonicalState = normalizeStateDisplay(r.state);
      if (!canonicalState || isJunkLabel(canonicalState)) continue;
      if (!stateMap.has(canonicalState.toLowerCase())) {
        stateMap.set(canonicalState.toLowerCase(), canonicalState);
      }
      const stateLabel = stateMap.get(canonicalState.toLowerCase());
      if (r.city && !isJunkLabel(r.city)) {
        const cityLabel = normalizeCityDisplay(r.city);
        if (cityLabel && !isJunkLabel(cityLabel)) {
          if (!citiesByState[stateLabel]) citiesByState[stateLabel] = new Map();
          if (!citiesByState[stateLabel].has(cityLabel.toLowerCase())) {
            citiesByState[stateLabel].set(cityLabel.toLowerCase(), cityLabel);
          }
        }
      }
    }
  }

  const formattedCities = {};
  for (const [st, cMap] of Object.entries(citiesByState)) {
    formattedCities[st] = Array.from(cMap.values()).sort((a, b) => a.localeCompare(b));
  }

  const courses = STREAM_DEFINITIONS.filter((s) => Number(f[s.col]) > 0).map((s) => s.label);
  const types = [
    { value: 'Private', label: 'Private', count: Number(f.cnt_private) || 0 },
    { value: 'Government', label: 'Public / Government', count: Number(f.cnt_govt) || 0 },
    { value: 'Deemed', label: 'Deemed University', count: Number(f.cnt_deemed) || 0 },
    { value: 'National Importance', label: 'Institute of National Importance', count: Number(f.cnt_ini) || 0 },
  ].filter((t) => t.count > 0);

  const placementOptions = [
    { value: 'above_5', label: 'Above ₹5 LPA', count: Number(f.cnt_pkg_5) || 0 },
    { value: 'above_10', label: 'Above ₹10 LPA', count: Number(f.cnt_pkg_10) || 0 },
    { value: 'above_15', label: 'Above ₹15 LPA', count: Number(f.cnt_pkg_15) || 0 },
  ].filter((o) => o.count > 0);

  const ratingOptions = [
    { value: '4.5', label: '4.5+ ★ (Top Tier)', count: Number(f.cnt_r45) || 0 },
    { value: '4', label: '4.0+ ★', count: Number(f.cnt_r40) || 0 },
    { value: '3.5', label: '3.5+ ★', count: Number(f.cnt_r35) || 0 },
    { value: '3', label: '3.0+ ★', count: Number(f.cnt_r30) || 0 },
  ].filter((o) => o.count > 0);

  const hostelOptions = [
    { value: 'yes', label: 'Yes (On-Campus Hostel)', count: Number(f.cnt_hostel_yes) || 0 },
    { value: 'no', label: 'Not Listed / Day Campus', count: Number(f.cnt_hostel_no) || 0 },
  ].filter((o) => o.count > 0);

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    countries: Array.from(countrySet).sort(),
    states: Array.from(stateMap.values()).sort((a, b) => a.localeCompare(b)),
    citiesByState: formattedCities,
    courses,
    types,
    placementOptions,
    ratingOptions,
    hostelOptions,
    feeBounds: {
      min: Number(f.min_fee) || 0,
      max: Math.max(Number(f.max_fee) || 2500000, 100000),
      pricedCount: Number(f.cnt_priced) || 0,
    },
  });
}

async function handleGetCoursesCatalog(res) {
  const { rows } = await query(
    `SELECT id, name, fees, courses
     FROM colleges
     WHERE is_active = TRUE AND published = TRUE AND jsonb_array_length(courses) > 0
     ORDER BY ranking ASC, rating DESC
     LIMIT 800`
  );

  const uniqueMap = new Map();
  for (const row of rows) {
    for (const c of row.courses || []) {
      const title = String(c.title || c.name || '').trim();
      if (!title) continue;
      const key = title.toUpperCase();
      if (!uniqueMap.has(key)) {
        const t = `${c.type || ''} ${title}`.toLowerCase();
        let category = 'Other';
        if (/b\.?tech|btech|engineering|computer science|m\.?tech|mca|bca|diploma/.test(t)) category = 'Engineering';
        else if (/mba|bba|pgdm|management|business/.test(t)) category = 'Management';
        else if (/mbbs|medical|pharm|dental|nursing/.test(t)) category = 'Medical';
        else if (/design|nift|fashion/.test(t)) category = 'Design';
        else if (/law|llb/.test(t)) category = 'Law';
        else if (/b\.?sc|m\.?sc|science/.test(t)) category = 'Science';
        else if (/b\.?com|m\.?com|commerce/.test(t)) category = 'Commerce';
        else if (/b\.?a|m\.?a|arts/.test(t)) category = 'Arts';

        uniqueMap.set(key, {
          title,
          category,
          duration: c.duration || 'Full Time',
          avgFee: formatFeeDisplay({ fees: c.fees || c.fee || row.fees || '' }),
          collegesCount: 1,
        });
      } else {
        uniqueMap.get(key).collegesCount += 1;
      }
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    courses: Array.from(uniqueMap.values()).sort((a, b) => b.collegesCount - a.collegesCount),
  });
}

async function handleAiSearchSuggest(req, res) {
  const rawQ = String(req.query?.q || '').trim();
  const baseTokens = rawQ
    .toLowerCase()
    .replace(/[^\w\s.]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));

  let geminiKeywords = [];
  let aiSource = 'smart-fallback';
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';

  if (apiKey && rawQ.length >= 3) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const prompt = `Extract 3 concise Indian college search phrases (city, course, exam, or institute type) from this query as a plain JSON array of strings only: "${rawQ.replace(/"/g, '')}"`;
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (gRes.ok) {
        const gData = await gRes.json();
        const text = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed)) {
            geminiKeywords = parsed.map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
            if (geminiKeywords.length > 0) aiSource = 'gemini';
          }
        }
      }
    } catch {
      // Fallback gracefully when Gemini quota/network unavailable
    } finally {
      clearTimeout(timer);
    }
  }

  const allSearchTokens = Array.from(
    new Set([
      ...baseTokens.flatMap((t) => expandSearchToken(t)),
      ...geminiKeywords.flatMap((phrase) =>
        phrase.toLowerCase().split(/\s+/).filter((t) => t.length > 2 && !STOP_WORDS.has(t))
      ),
    ])
  ).slice(0, 6);

  let suggestions = [];
  if (allSearchTokens.length > 0) {
    const params = [];
    const orClauses = allSearchTokens.map((tok, i) => {
      params.push(`%${tok}%`);
      return `LOWER(CONCAT_WS(' ', name, city, state, type, exams_accepted, courses::text)) LIKE $${i + 1}`;
    });
    const { rows } = await query(
      `SELECT * FROM colleges
       WHERE is_active = TRUE AND published = TRUE AND (${orClauses.join(' OR ')})
       ORDER BY rating DESC, ranking ASC
       LIMIT 6`,
      params
    );
    suggestions = rows.map((r) => serializeCollege(r));
  }

  if (suggestions.length === 0) {
    const { rows } = await query(
      `SELECT * FROM colleges WHERE is_active = TRUE AND published = TRUE ORDER BY featured DESC, ranking ASC LIMIT 6`
    );
    suggestions = rows.map((r) => serializeCollege(r));
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    source: aiSource,
    suggestedQueries: geminiKeywords.length > 0 ? geminiKeywords : baseTokens.slice(0, 3),
    colleges: suggestions,
  });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const {
        mode,
        ids,
        q,
        country,
        state,
        city,
        type,
        course,
        feeRange,
        minFee,
        maxFee,
        rating,
        placement,
        hostel,
        exam,
        featured,
        sortBy = 'rating',
        page = '1',
        limit = '12',
        admin,
      } = req.query || {};

      if (mode === 'filters') return handleGetFilters(res);
      if (mode === 'courses') return handleGetCoursesCatalog(res);
      if (mode === 'suggest') return handleAiSearchSuggest(req, res);

      // Compare endpoint / specific IDs batch lookup
      if (ids) {
        const idList = String(ids)
          .split(',')
          .map((n) => parseInt(n.trim(), 10))
          .filter((n) => !Number.isNaN(n));
        if (idList.length === 0) return res.status(200).json({ colleges: [], totalCount: 0 });
        const { rows } = await query(
          `SELECT * FROM colleges WHERE id = ANY($1::int[]) AND is_active = TRUE`,
          [idList]
        );
        return res.status(200).json({ colleges: rows.map((r) => serializeCollege(r)), totalCount: rows.length });
      }

      const isAdminView = admin === 'true' && Boolean(verifyToken(req));
      const conditions = ['is_active = TRUE'];
      const params = [];
      let p = 1;

      if (!isAdminView) {
        conditions.push('published = TRUE');
      }

      if (featured === 'true') {
        conditions.push('featured = TRUE');
      }

      if (q && String(q).trim()) {
        const rawQ = String(q).toLowerCase().trim();
        const adminNumericId = isAdminView ? rawQ.replace(/^#/, '') : '';
        if (isAdminView && /^\d+$/.test(adminNumericId)) {
          params.push(parseInt(adminNumericId, 10));
          conditions.push(`id = $${p++}`);
        } else {
          const rawTokens = rawQ.replace(/[^\w\s.]/g, ' ').split(/\s+/).filter((t) => t.length > 1 && !STOP_WORDS.has(t));
          const searchableExpr = `LOWER(CONCAT_WS(' ', name, short_name, city, location, state, country, type, ownership, about, exams_accepted, courses::text))`;

          if (rawTokens.length > 0) {
            for (const tok of rawTokens.slice(0, 6)) {
              const synonyms = expandSearchToken(tok);
              const orParts = synonyms.map((syn) => {
                params.push(`%${syn}%`);
                return `${searchableExpr} LIKE $${p++}`;
              });
              conditions.push(`(${orParts.join(' OR ')})`);
            }
          } else {
            params.push(`%${rawQ}%`);
            conditions.push(`${searchableExpr} LIKE $${p++}`);
          }
        }
      }

      if (country && country.toLowerCase() !== 'all') {
        params.push(country.trim());
        conditions.push(`LOWER(COALESCE(NULLIF(country, ''), 'India')) = LOWER($${p++})`);
      }

      if (state && state.toLowerCase() !== 'all') {
        const cleanState = state.trim();
        params.push(cleanState);
        const idx = p++;
        conditions.push(`LOWER(TRIM(state)) = LOWER($${idx})`);
      }

      if (city && city.toLowerCase() !== 'all') {
        const cleanCity = city.trim();
        const cityLower = cleanCity.toLowerCase();
        const cityAliases =
          cityLower === 'bangalore' || cityLower === 'bengaluru'
            ? ['Bangalore', 'Bengaluru']
            : cityLower === 'gurgaon' || cityLower === 'gurugram'
            ? ['Gurgaon', 'Gurugram']
            : cityLower === 'viluppuram' || cityLower === 'villupuram'
            ? ['Viluppuram', 'Villupuram']
            : [cleanCity];

        const cityOrs = [];
        for (const alias of cityAliases) {
          params.push(alias);
          const eqIdx = p++;
          params.push(`${alias},%`);
          const startIdx = p++;
          params.push(`%, ${alias}`);
          const endIdx = p++;
          cityOrs.push(`LOWER(TRIM(city)) = LOWER($${eqIdx})`);
          cityOrs.push(`LOWER(TRIM(location)) = LOWER($${eqIdx})`);
          cityOrs.push(`LOWER(TRIM(location)) LIKE LOWER($${startIdx})`);
          cityOrs.push(`LOWER(TRIM(location)) LIKE LOWER($${endIdx})`);
        }
        conditions.push(`(${cityOrs.join(' OR ')})`);
      }

      if (type && type.toLowerCase() !== 'all') {
        const lowerType = type.trim().toLowerCase();
        if (lowerType === 'government' || lowerType === 'govt') {
          conditions.push(`(LOWER(type) LIKE '%government%' OR LOWER(type) LIKE '%public%' OR LOWER(type) LIKE '%national importance%' OR LOWER(type) LIKE '%central university%' OR LOWER(ownership) LIKE '%government%')`);
        } else {
          params.push(`%${lowerType}%`);
          const idx = p++;
          conditions.push(`(LOWER(type) LIKE LOWER($${idx}) OR LOWER(ownership) LIKE LOWER($${idx}))`);
        }
      }

      if (rating && !Number.isNaN(parseFloat(rating))) {
        params.push(parseFloat(rating));
        conditions.push(`rating >= $${p++}`);
      }

      if (exam) {
        params.push(`%${exam.trim()}%`);
        conditions.push(`LOWER(exams_accepted) LIKE LOWER($${p++})`);
      }

      if (course && course.toLowerCase() !== 'all') {
        const tokens = expandStreamTokens(course);
        const targetExpr = `LOWER(CONCAT_WS(' ', about, type, exams_accepted, courses::text))`;
        const orParts = tokens.map((tok) => {
          params.push(`%${tok}%`);
          return `${targetExpr} LIKE $${p++}`;
        });
        conditions.push(`(${orParts.join(' OR ')})`);
      }

      if (hostel === 'yes') {
        conditions.push(`LOWER(facilities::text) LIKE '%hostel%'`);
      } else if (hostel === 'no') {
        conditions.push(`LOWER(facilities::text) NOT LIKE '%hostel%'`);
      }

      if (placement) {
        const threshold = placement === 'above_15' ? 15 : placement === 'above_10' ? 10 : placement === 'above_5' ? 5 : 0;
        if (threshold > 0) {
          params.push(threshold);
          const rawPkgNum = `NULLIF(SUBSTRING(REPLACE(average_package, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)'), '')::numeric`;
          conditions.push(
            `COALESCE(CASE WHEN ${rawPkgNum} >= 1000 THEN ${rawPkgNum} / 100000.0 ELSE ${rawPkgNum} END, 0) >= $${p++}`
          );
        }
      }

      const safeFeeNumExpr = `NULLIF(SUBSTRING(REPLACE(fees, ',', '') FROM '([0-9]+(?:\\.[0-9]+)?)'), '')::numeric`;
      const legacyFeeExpr = `
        CASE
          WHEN ${safeFeeNumExpr} IS NULL THEN NULL
          WHEN LOWER(fees) LIKE '%lakh%' OR ${safeFeeNumExpr} < 100
            THEN ${safeFeeNumExpr} * 100000
          ELSE ${safeFeeNumExpr}
        END
      `;
      const feeMinInrExpr = `
        CASE
          WHEN fee_min IS NOT NULL THEN CASE WHEN UPPER(fee_currency) = 'USD' THEN fee_min * 85 ELSE fee_min END
          ELSE ${legacyFeeExpr}
        END
      `;
      const feeMaxInrExpr = `
        CASE
          WHEN COALESCE(fee_max, fee_min) IS NOT NULL THEN CASE WHEN UPPER(fee_currency) = 'USD' THEN COALESCE(fee_max, fee_min) * 85 ELSE COALESCE(fee_max, fee_min) END
          ELSE ${legacyFeeExpr}
        END
      `;

      const parsedMinFee = minFee !== undefined && minFee !== '' ? Number(minFee) : NaN;
      const parsedMaxFee = maxFee !== undefined && maxFee !== '' ? Number(maxFee) : NaN;

      if ((!Number.isNaN(parsedMinFee) && parsedMinFee > 0) || (!Number.isNaN(parsedMaxFee) && parsedMaxFee > 0)) {
        conditions.push(`(${feeMinInrExpr}) IS NOT NULL`);
        if (!Number.isNaN(parsedMinFee) && parsedMinFee > 0) {
          params.push(parsedMinFee);
          conditions.push(`(${feeMaxInrExpr}) >= $${p++}`);
        }
        if (!Number.isNaN(parsedMaxFee) && parsedMaxFee > 0) {
          params.push(parsedMaxFee);
          conditions.push(`(${feeMinInrExpr}) <= $${p++}`);
        }
      } else if (feeRange) {
        conditions.push(`(${feeMinInrExpr}) IS NOT NULL`);
        if (feeRange === 'under_1') conditions.push(`(${feeMinInrExpr}) < 100000`);
        if (feeRange === '1_3') conditions.push(`(${feeMaxInrExpr}) >= 100000 AND (${feeMinInrExpr}) <= 300000`);
        if (feeRange === '3_5') conditions.push(`(${feeMaxInrExpr}) > 300000 AND (${feeMinInrExpr}) <= 500000`);
        if (feeRange === 'above_5') conditions.push(`(${feeMaxInrExpr}) > 500000`);
      }

      const whereSql = conditions.join(' AND ');

      let orderSql = '(fee_min IS NULL) ASC, rating DESC, ranking ASC, id ASC';
      if (sortBy === 'ranking') orderSql = 'ranking ASC, rating DESC, id ASC';
      else if (sortBy === 'name') orderSql = 'name ASC, id ASC';
      else if (sortBy === 'reviews') orderSql = 'reviews_count DESC, id ASC';
      else if (sortBy === 'fees_low') orderSql = `${feeMinInrExpr} ASC NULLS LAST, rating DESC, id ASC`;
      else if (sortBy === 'fees_high') orderSql = `${feeMaxInrExpr} DESC NULLS LAST, rating DESC, id ASC`;

      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
      const offset = (pageNum - 1) * limitNum;

      const countRes = await query(`SELECT COUNT(*)::int AS total FROM colleges WHERE ${whereSql}`, params);
      const totalCount = countRes.rows[0]?.total || 0;

      const dataParams = [...params, limitNum, offset];
      const listRes = await query(
        `SELECT * FROM colleges WHERE ${whereSql} ORDER BY ${orderSql} LIMIT $${p++} OFFSET $${p++}`,
        dataParams
      );

      res.setHeader('Cache-Control', 'no-store');

      return res.status(200).json({
        colleges: listRes.rows.map((r) => serializeCollege(r)),
        totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum),
      });
    }

    // POST /api/colleges -> Admin/Operator creates a new college manually
    if (req.method === 'POST') {
      const actor = requireRole(req, res, 'OPERATOR');
      if (!actor) return;

      const body = req.body || {};
      if (!body.name || !String(body.name).trim()) {
        return res.status(400).json({ error: 'College name is required.' });
      }

      let finalImg = String(body.img || body.imageUrl || '').trim();
      const sourceImg = finalImg;
      if (finalImg.startsWith('http://') || finalImg.startsWith('https://')) {
        try {
          const uploaded = await downloadAndHostImage(finalImg, body.name);
          finalImg = uploaded.hostedUrl;
        } catch {
          // Allow direct external URL fallback if storage isn't configured yet
        }
      }

      const city = String(body.city || body.location || '').trim();
      const externalKey = `manual-${Date.now()}-${String(body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
      const courseList = Array.isArray(body.courses) ? body.courses : [];
      const candidateCurrency = String(body.feeCurrency || 'INR').trim().toUpperCase() || 'INR';
      const hasExplicitMin = body.feeMin !== undefined && body.feeMin !== '' && Number(body.feeMin) > 0;
      const hasExplicitMax = body.feeMax !== undefined && body.feeMax !== '' && Number(body.feeMax) > 0;
      const rawFeesStr = String(body.fees || '').trim();
      let feeParsed = (hasExplicitMin || hasExplicitMax)
        ? parseFeeRange({
            feeMin: hasExplicitMin ? Number(body.feeMin) : Number(body.feeMax),
            feeMax: hasExplicitMax ? Number(body.feeMax) : Number(body.feeMin),
            feeCurrency: candidateCurrency,
          })
        : parseFeeRange(rawFeesStr, candidateCurrency);
      if (feeParsed.feeMin == null && courseList.length > 0 && body.clearFees !== true) {
        feeParsed = computeCourseFeeRange(courseList, candidateCurrency);
      }
      const cleanFeesStr = feeParsed.feeMin != null
        ? formatFeeDisplay(feeParsed, '')
        : (isPlaceholderFeeString(rawFeesStr) ? '' : rawFeesStr);

      const { rows } = await query(
        `INSERT INTO colleges (
          external_key, name, short_name, city, location, state, country, address,
          phone, email, website, rating, ranking, type, ownership, about, fees,
          exams_accepted, highest_package, average_package, placements, highlights,
          top_recruiters, facilities, courses, logo_url, image_url, source_image_url,
          established, published, featured, verified, sync_source,
          fee_min, fee_max, fee_currency
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb,$25::jsonb,$26,$27,$28,$29,$30,$31,TRUE,'manual',$32,$33,$34
        ) RETURNING *`,
        [
          externalKey,
          String(body.name).trim(),
          String(body.shortName || '').trim(),
          city,
          String(body.location || city).trim(),
          String(body.state || '').trim(),
          String(body.country || 'India').trim(),
          String(body.address || '').trim(),
          String(body.phone || '').trim(),
          String(body.email || '').trim(),
          String(body.website || '').trim(),
          Number(body.rating) || 4.5,
          Number(body.ranking) || 100,
          String(body.type || 'Private').trim(),
          String(body.ownership || '').trim(),
          String(body.about || '').trim(),
          cleanFeesStr,
          String(body.exams || '').trim(),
          String(body.highestPackage || '').trim(),
          String(body.averagePackage || '').trim(),
          String(body.placements || '').trim(),
          String(body.highlights || '').trim(),
          String(body.topRecruiters || '').trim(),
          JSON.stringify(Array.isArray(body.facilities) ? body.facilities : []),
          JSON.stringify(courseList),
          String(body.logo || '').trim(),
          finalImg,
          sourceImg,
          String(body.established || '').trim(),
          body.published !== false,
          body.featured === true,
          feeParsed.feeMin,
          feeParsed.feeMax,
          feeParsed.feeCurrency || 'INR',
        ]
      );

      const created = rows[0];
      if (finalImg) {
        await query(
          `INSERT INTO college_images (college_id, source_url, hosted_url, is_primary, status)
           VALUES ($1, $2, $3, TRUE, 'ACTIVE')`,
          [created.id, sourceImg, finalImg]
        );
      }

      await refreshSiteStatsSnapshot();
      await recordAuditLog(actor, 'Create College', `Added college #${created.id}: ${created.name}`);
      return res.status(201).json(serializeCollege(created));
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Colleges API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
