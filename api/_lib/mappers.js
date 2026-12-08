import { formatFeeDisplay, parseFeeRange, computeCourseFeeRange } from '../../shared/feeUtils.js';

/**
 * Convert a PostgreSQL `colleges` row (with optional `images` array) into the API DTO.
 */
export function serializeCollege(row, images = null) {
  if (!row) return null;
  const imgUrl = row.image_url || '';
  const galleryList = Array.isArray(images) && images.length > 0
    ? images.filter((i) => i.status === 'ACTIVE').map((i) => i.hosted_url)
    : (imgUrl ? [imgUrl] : []);

  const courseList = Array.isArray(row.courses) ? row.courses : [];
  const rawFees = row.fees || '';
  const hasExplicitDbRange = row.fee_min != null || row.fee_max != null;
  const parsedRange = hasExplicitDbRange
    ? parseFeeRange({
        feeMin: row.fee_min,
        feeMax: row.fee_max,
        feeCurrency: row.fee_currency || 'INR',
        fees: rawFees,
      })
    : parseFeeRange({ fees: rawFees, feeCurrency: row.fee_currency || 'INR' });
  const effectiveRange = parsedRange.feeMin != null
    ? parsedRange
    : computeCourseFeeRange(courseList, parsedRange.feeCurrency);
  const formattedFees = formatFeeDisplay({
    feeMin: effectiveRange.feeMin,
    feeMax: effectiveRange.feeMax,
    feeCurrency: effectiveRange.feeCurrency,
    fees: rawFees,
    courses: courseList,
  });

  return {
    id: Number(row.id),
    externalKey: row.external_key || '',
    name: row.name,
    shortName: row.short_name || '',
    city: row.city || row.location || '',
    location: row.location || row.city || '',
    state: row.state || '',
    country: row.country || 'India',
    address: row.address || '',
    phone: row.phone || '',
    email: row.email || '',
    website: row.website || '',
    rating: Number(row.rating) || 4.5,
    reviewsCount: Number(row.reviews_count) || 0,
    reviews: Number(row.reviews_count) || 0,
    type: row.type || 'Private',
    ownership: row.ownership || '',
    about: row.about || '',
    ranking: Number(row.ranking) || 100,
    fees: formattedFees,
    rawFees,
    feeMin: effectiveRange.feeMin,
    feeMax: effectiveRange.feeMax,
    feeCurrency: effectiveRange.feeCurrency || 'INR',
    exams: row.exams_accepted || '',
    highestPackage: row.highest_package || '',
    averagePackage: row.average_package || '',
    placements: row.placements || '',
    highlights: row.highlights || '',
    facilities: Array.isArray(row.facilities) ? row.facilities : [],
    topRecruiters: row.top_recruiters || '',
    courses: courseList,
    logo: row.logo_url || '',
    img: imgUrl,
    image: imgUrl,
    sourceImageUrl: row.source_image_url || '',
    gallery: galleryList,
    mapUrl: row.map_url || '',
    established: row.established || '',
    isActive: row.is_active !== false,
    published: row.published !== false,
    featured: row.featured === true,
    verified: row.verified === true,
    syncSource: row.sync_source || 'manual',
    _source: row.sync_source === 'sheet_url' ? 'Google Sheet / Excel Sync' : 'Live Postgres DB',
    _lastSync: row.updated_at ? new Date(row.updated_at).toLocaleDateString() : '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeExam(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    fullName: row.full_name || row.name,
    conductingBody: row.conducting_body || '',
    stream: row.stream || 'Engineering',
    tag: row.stream || 'Engineering',
    level: row.level || 'National',
    mode: row.mode || '',
    date: row.exam_date || '',
    regDeadline: row.reg_deadline || '',
    eligibility: row.eligibility || '',
    duration: row.duration || '',
    acceptingCollegesCount: row.accepting_colleges_count || '',
    syllabus: row.syllabus || '',
    examPattern: row.exam_pattern || '',
    website: row.website || '',
    img: row.image_url || '',
    isActive: row.is_active !== false,
  };
}

export function serializeLead(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    studentId: row.student_id ? Number(row.student_id) : null,
    studentCode: row.student_code || '',
    name: row.name,
    phone: row.phone || '',
    email: row.email || '',
    collegeId: row.college_id || null,
    college: row.college_name || '',
    course: row.course || '',
    message: row.message || '',
    sourcePage: row.source_page || 'Website',
    status: row.status || 'New',
    notes: row.notes || '',
    assignedTo: row.assigned_to || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeStudent(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    studentCode: row.student_code,
    name: row.name,
    email: row.email || '',
    phone: row.phone || '',
    targetCourse: row.target_course || '',
    preferredCity: row.preferred_city || '',
    preferredState: row.preferred_state || '',
    securityHint: row.security_hint || 'Registered Phone / Recovery PIN',
    status: row.status || 'Active',
    adminNotes: row.admin_notes || '',
    consentTracking: row.consent_tracking !== false,
    lastActiveAt: row.last_active_at,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.leads_count !== undefined ? { leadsCount: Number(row.leads_count) } : {}),
    ...(row.saved_count !== undefined ? { savedCount: Number(row.saved_count) } : {}),
    ...(row.views_count !== undefined ? { viewsCount: Number(row.views_count) } : {}),
    ...(row.searches_count !== undefined ? { searchesCount: Number(row.searches_count) } : {}),
    ...(row.activities_count !== undefined ? { activitiesCount: Number(row.activities_count) } : {}),
  };
}
