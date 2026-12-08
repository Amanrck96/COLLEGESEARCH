const PLACEHOLDER_FEE_SET = new Set([
  '',
  '-',
  '--',
  'na',
  'n/a',
  'none',
  'null',
  'undefined',
  'unknown',
  'tbd',
  'varies',
  'contact',
  'contact institute',
  'contact for details',
  'contact college',
  'fee not available',
  'not available',
  'fellowship provided',
]);

export function isPlaceholderFeeString(raw) {
  if (raw == null) return true;
  const s = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s || PLACEHOLDER_FEE_SET.has(s)) return true;
  if (/^contact\b/i.test(s) || /^fee not available/i.test(s) || /^unknown$/i.test(s)) return true;
  return false;
}

export function detectCurrency(raw, explicitCurrency) {
  const exp = String(explicitCurrency || '').trim().toUpperCase();
  if (exp === 'USD' || exp === 'INR') return exp;
  const s = String(raw || '');
  if (/\$|\busd\b/i.test(s)) return 'USD';
  return 'INR';
}

function getUnitMultiplier(text, currency) {
  const s = String(text || '').toLowerCase();
  if (currency === 'INR') {
    if (/\b(cr|crore|crores)\b/.test(s)) return 10000000;
    if (/\b(lakh|lakhs|lac|lacs|lpa)\b/.test(s) || /\d\s*l(\b|\/|\s|$)/i.test(s)) return 100000;
  }
  if (/\d\s*k(\b|\/|\s|$)/i.test(s) || /\bthousand\b/.test(s)) return 1000;
  return 1;
}

function parseSingleTokenAmount(token, inheritedMultiplier, currency) {
  const cleaned = String(token || '').trim();
  if (!cleaned) return null;
  const ownMult = getUnitMultiplier(cleaned, currency);
  const mult = ownMult > 1 ? ownMult : inheritedMultiplier;
  // Match first currency-like number (with optional commas/decimals)
  const m = cleaned.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  let num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0) return null;

  // Reject bare academic years like "2025" or "2026" when there's no multiplier and value sits cleanly in 2020..2035
  if (mult === 1 && num >= 2020 && num <= 2035 && Number.isInteger(num) && /202\d|batch|session/i.test(cleaned)) {
    return null;
  }

  // If number is already written in full (e.g. ₹1,25,000) despite inherited Lakh on partner token, don't multiply again
  const finalVal = (ownMult === 1 && mult >= 1000 && num >= 1000) ? num : num * mult;
  if (!Number.isFinite(finalVal) || finalVal <= 0 || finalVal > 500000000) return null;
  return Math.round(finalVal);
}

/**
 * Parses a fee string or structured { feeMin, feeMax, feeCurrency } into normalized numeric bounds.
 * Returns { feeMin: number|null, feeMax: number|null, feeCurrency: 'INR'|'USD' }.
 */
export function parseFeeRange(rawOrObj, explicitCurrency) {
  if (rawOrObj && typeof rawOrObj === 'object' && !Array.isArray(rawOrObj)) {
    const currency = detectCurrency(rawOrObj.fees || rawOrObj.rawFees || '', explicitCurrency || rawOrObj.feeCurrency || rawOrObj.fee_currency);
    const nMin = rawOrObj.feeMin ?? rawOrObj.fee_min;
    const nMax = rawOrObj.feeMax ?? rawOrObj.fee_max;
    const hasMin = nMin != null && nMin !== '' && Number.isFinite(Number(nMin)) && Number(nMin) > 0;
    const hasMax = nMax != null && nMax !== '' && Number.isFinite(Number(nMax)) && Number(nMax) > 0;
    if (hasMin || hasMax) {
      const a = hasMin ? Math.round(Number(nMin)) : Math.round(Number(nMax));
      const b = hasMax ? Math.round(Number(nMax)) : a;
      return { feeMin: Math.min(a, b), feeMax: Math.max(a, b), feeCurrency: currency };
    }
    rawOrObj = rawOrObj.fees ?? rawOrObj.rawFees ?? rawOrObj.fee ?? '';
  }

  const raw = String(rawOrObj || '').trim();
  const feeCurrency = detectCurrency(raw, explicitCurrency);
  if (isPlaceholderFeeString(raw)) {
    return { feeMin: null, feeMax: null, feeCurrency };
  }

  // Pure numeric string input
  if (/^\d+(?:\.\d+)?$/.test(raw.replace(/,/g, ''))) {
    const v = Math.round(Number(raw.replace(/,/g, '')));
    if (v > 0 && v <= 500000000) return { feeMin: v, feeMax: v, feeCurrency };
    return { feeMin: null, feeMax: null, feeCurrency };
  }

  // Strip trailing annotations like "(Total Subsidized)" only after checking tokens
  const stripped = raw
    .replace(/\/\s*(yr|year|annum|semester|sem)\b/gi, '')
    .replace(/\bper\s*(year|annum)\b/gi, '')
    .replace(/\(.*?\)/g, ' ');

  const parts = stripped.split(/\s*(?:-|–|—|\bto\b)\s*/i).filter(Boolean);
  if (parts.length === 0) return { feeMin: null, feeMax: null, feeCurrency };

  // Inherit unit from right-most token if range written as "1.5 - 3.5 Lakhs"
  const lastPartMult = getUnitMultiplier(parts[parts.length - 1], feeCurrency);
  const vals = [];
  for (const part of parts) {
    const val = parseSingleTokenAmount(part, lastPartMult, feeCurrency);
    if (val != null && val >= 500) {
      vals.push(val);
    }
  }

  if (vals.length === 0) return { feeMin: null, feeMax: null, feeCurrency };
  const feeMin = Math.min(...vals);
  const feeMax = Math.max(...vals);
  return { feeMin, feeMax, feeCurrency };
}

function trimZeros(numStr) {
  return numStr.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

export function formatSingleFee(amount, currency = 'INR') {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (String(currency).toUpperCase() === 'USD') {
    if (n >= 1000) {
      return `$${trimZeros((n / 1000).toFixed(n % 1000 === 0 ? 0 : 1))}K`;
    }
    return `$${Math.round(n).toLocaleString('en-US')}`;
  }
  if (n >= 10000000) {
    return `₹${trimZeros((n / 10000000).toFixed(2))} Cr`;
  }
  if (n >= 100000) {
    return `₹${trimZeros((n / 100000).toFixed(2))}L`;
  }
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function computeCourseFeeRange(courses, explicitCurrency = 'INR') {
  if (!Array.isArray(courses) || courses.length === 0) {
    return { feeMin: null, feeMax: null, feeCurrency: explicitCurrency, validCourseCount: 0 };
  }
  let minVal = Infinity;
  let maxVal = 0;
  let validCourseCount = 0;
  let resolvedCurrency = detectCurrency('', explicitCurrency);

  for (const c of courses) {
    if (!c || typeof c !== 'object') continue;
    const parsed = parseFeeRange(
      {
        feeMin: c.feeMin ?? c.fee_min,
        feeMax: c.feeMax ?? c.fee_max,
        feeCurrency: c.feeCurrency || c.fee_currency || resolvedCurrency,
        fees: c.fees || c.fee || '',
      },
      c.feeCurrency || c.fee_currency || resolvedCurrency
    );
    if (parsed.feeMin != null) {
      validCourseCount += 1;
      resolvedCurrency = parsed.feeCurrency;
      if (parsed.feeMin < minVal) minVal = parsed.feeMin;
      if ((parsed.feeMax ?? parsed.feeMin) > maxVal) maxVal = parsed.feeMax ?? parsed.feeMin;
    }
  }

  if (validCourseCount === 0 || !Number.isFinite(minVal) || maxVal <= 0) {
    return { feeMin: null, feeMax: null, feeCurrency: resolvedCurrency, validCourseCount: 0 };
  }
  return { feeMin: minVal, feeMax: maxVal, feeCurrency: resolvedCurrency, validCourseCount };
}

/**
 * Formats a college or fee input into canonical display (e.g. "₹1.2L/year", "₹1.2L - ₹3.5L/year", "$18K/year", or "Fee not available").
 */
export function formatFeeDisplay(input, fallbackLabel = 'Fee not available') {
  if (input == null) return fallbackLabel;

  let parsed;
  if (typeof input === 'object' && !Array.isArray(input)) {
    parsed = parseFeeRange(input);
    if (parsed.feeMin == null && Array.isArray(input.courses) && input.courses.length > 0) {
      parsed = computeCourseFeeRange(input.courses, parsed.feeCurrency);
    }
  } else {
    parsed = parseFeeRange(String(input));
  }

  if (parsed.feeMin == null || parsed.feeMin <= 0) {
    return fallbackLabel;
  }

  const currency = parsed.feeCurrency || 'INR';
  const minStr = formatSingleFee(parsed.feeMin, currency);
  const maxStr = parsed.feeMax && parsed.feeMax > parsed.feeMin ? formatSingleFee(parsed.feeMax, currency) : '';

  if (!minStr) return fallbackLabel;
  if (maxStr && maxStr !== minStr) {
    return `${minStr} - ${maxStr}/year`;
  }
  return `${minStr}/year`;
}

/**
 * Detects if > 50% of uploaded rows share an identical non-empty fee value.
 */
export function analyzeExcelFeeDuplicates(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    return { hasWarning: false, percentage: 0, topFeeLabel: '', matchCount: 0, totalRows: rows?.length || 0, nonEmptyCount: 0 };
  }
  const counts = new Map();
  let nonEmptyCount = 0;

  for (const row of rows) {
    const parsed = parseFeeRange(row);
    let key = '';
    let display = '';
    if (parsed.feeMin != null) {
      nonEmptyCount += 1;
      key = `${parsed.feeCurrency}:${parsed.feeMin}:${parsed.feeMax ?? parsed.feeMin}`;
      display = formatFeeDisplay(parsed);
    } else {
      const raw = String(row?.fees ?? row?.['Annual Fees'] ?? row?.Fees ?? '').trim();
      if (raw && !isPlaceholderFeeString(raw)) {
        nonEmptyCount += 1;
        key = `raw:${raw.toLowerCase()}`;
        display = raw;
      }
    }
    if (!key) continue;
    const prev = counts.get(key) || { count: 0, display };
    prev.count += 1;
    counts.set(key, prev);
  }

  let top = { count: 0, display: '' };
  for (const entry of counts.values()) {
    if (entry.count > top.count) top = entry;
  }

  const denominator = rows.length;
  const pct = denominator > 0 ? Math.round((top.count / denominator) * 100) : 0;
  const nonEmptyPct = nonEmptyCount > 0 ? Math.round((top.count / nonEmptyCount) * 100) : 0;
  const hasWarning = top.count > 1 && (top.count / denominator > 0.5 || (nonEmptyCount >= 2 && top.count / nonEmptyCount > 0.5));

  return {
    hasWarning,
    percentage: Math.max(pct, nonEmptyPct),
    rowSharePct: pct,
    topFeeLabel: top.display,
    matchCount: top.count,
    totalRows: denominator,
    nonEmptyCount,
  };
}
