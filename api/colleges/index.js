import { query, refreshSiteStatsSnapshot } from '../_lib/db.js';
import { verifyToken, requireRole, recordAuditLog } from '../_lib/auth.js';
import { serializeCollege } from '../_lib/mappers.js';
import { downloadAndHostImage } from '../_lib/storage.js';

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

async function handleGetFilters(res) {
  const { rows } = await query(
    `SELECT DISTINCT COALESCE(NULLIF(country, ''), 'India') AS country,
            NULLIF(TRIM(state), '') AS state,
            NULLIF(TRIM(COALESCE(NULLIF(city, ''), location)), '') AS city
     FROM colleges
     WHERE is_active = TRUE AND published = TRUE`
  );

  const countrySet = new Set(['India']);
  const stateMap = new Map();
  const citiesByState = {};

  for (const r of rows) {
    if (r.country) countrySet.add(r.country);
    if (r.state) {
      const canonicalState = normalizeStateDisplay(r.state);
      if (!canonicalState || canonicalState.toLowerCase() === 'india top') continue;
      if (!stateMap.has(canonicalState.toLowerCase())) {
        stateMap.set(canonicalState.toLowerCase(), canonicalState);
      }
      const stateLabel = stateMap.get(canonicalState.toLowerCase());
      if (r.city) {
        const cityLabel = normalizeCityDisplay(r.city);
        if (!citiesByState[stateLabel]) citiesByState[stateLabel] = new Map();
        if (!citiesByState[stateLabel].has(cityLabel.toLowerCase())) {
          citiesByState[stateLabel].set(cityLabel.toLowerCase(), cityLabel);
        }
      }
    }
  }

  const formattedCities = {};
  for (const [st, cMap] of Object.entries(citiesByState)) {
    formattedCities[st] = Array.from(cMap.values()).sort((a, b) => a.localeCompare(b));
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    countries: Array.from(countrySet).sort(),
    states: Array.from(stateMap.values()).sort((a, b) => a.localeCompare(b)),
    citiesByState: formattedCities,
    courses: [
      'Engineering (B.Tech / B.E. / M.Tech)',
      'Management (MBA / PGDM / BBA)',
      'Medical (MBBS / MD / MS)',
      'Pharmacy (B.Pharm / D.Pharm)',
      'Computer Applications (BCA / MCA)',
      'Law (LLB / BA LLB / LLM)',
      'Design & Fashion (B.Des / M.Des)',
      'Science (B.Sc / M.Sc)',
      'Commerce & Banking (B.Com / M.Com)',
    ],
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
          avgFee: c.fees || c.fee || row.fees || 'Contact for details',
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
        params.push(`%${state.trim()}%`);
        const idx = p++;
        conditions.push(`(LOWER(state) LIKE LOWER($${idx}) OR LOWER(location) LIKE LOWER($${idx}))`);
      }

      if (city && city.toLowerCase() !== 'all') {
        params.push(`%${city.trim()}%`);
        const idx = p++;
        conditions.push(`(LOWER(city) LIKE LOWER($${idx}) OR LOWER(location) LIKE LOWER($${idx}) OR LOWER(name) LIKE LOWER($${idx}))`);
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

      if (feeRange) {
        // Annualized rupees numeric extraction SQL expression (safe against multi-number strings)
        const feeValSql = `
          CASE
            WHEN ${safeFeeNumExpr} IS NULL THEN NULL
            WHEN LOWER(fees) LIKE '%lakh%' OR ${safeFeeNumExpr} < 100
              THEN ${safeFeeNumExpr} * 100000
            ELSE ${safeFeeNumExpr}
          END
        `;
        if (feeRange === 'under_1') conditions.push(`(${feeValSql}) < 100000`);
        if (feeRange === '1_3') conditions.push(`(${feeValSql}) BETWEEN 100000 AND 300000`);
        if (feeRange === '3_5') conditions.push(`(${feeValSql}) > 300000 AND (${feeValSql}) <= 500000`);
        if (feeRange === 'above_5') conditions.push(`(${feeValSql}) > 500000`);
      }

      const whereSql = conditions.join(' AND ');

      const feeSortExpr = `
        COALESCE(
          CASE
            WHEN ${safeFeeNumExpr} IS NULL THEN NULL
            WHEN LOWER(fees) LIKE '%lakh%' OR ${safeFeeNumExpr} < 100
              THEN ${safeFeeNumExpr} * 100000
            ELSE ${safeFeeNumExpr}
          END,
          99999999
        )
      `;

      let orderSql = 'rating DESC, ranking ASC';
      if (sortBy === 'ranking') orderSql = 'ranking ASC, rating DESC';
      else if (sortBy === 'name') orderSql = 'name ASC';
      else if (sortBy === 'reviews') orderSql = 'reviews_count DESC';
      else if (sortBy === 'fees_low') orderSql = `${feeSortExpr} ASC`;
      else if (sortBy === 'fees_high') orderSql = `${feeSortExpr} DESC`;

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

      const { rows } = await query(
        `INSERT INTO colleges (
          external_key, name, short_name, city, location, state, country, address,
          phone, email, website, rating, ranking, type, ownership, about, fees,
          exams_accepted, highest_package, average_package, placements, highlights,
          top_recruiters, facilities, courses, logo_url, image_url, source_image_url,
          established, published, featured, verified, sync_source
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb,$25::jsonb,$26,$27,$28,$29,$30,$31,TRUE,'manual'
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
          String(body.fees || '').trim(),
          String(body.exams || '').trim(),
          String(body.highestPackage || '').trim(),
          String(body.averagePackage || '').trim(),
          String(body.placements || '').trim(),
          String(body.highlights || '').trim(),
          String(body.topRecruiters || '').trim(),
          JSON.stringify(Array.isArray(body.facilities) ? body.facilities : []),
          JSON.stringify(Array.isArray(body.courses) ? body.courses : []),
          String(body.logo || '').trim(),
          finalImg,
          sourceImg,
          String(body.established || '').trim(),
          body.published !== false,
          body.featured === true,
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
