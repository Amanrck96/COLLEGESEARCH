import React, { useState, useEffect, useContext, useRef } from 'react';
import { Container, Row, Col, Card, Form, Badge, Button, InputGroup, Spinner, Modal } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FaSearch, FaMapMarkerAlt, FaStar, FaFilter, FaExchangeAlt, FaBookmark, FaRegBookmark, FaMagic, FaTimes, FaUndoAlt } from 'react-icons/fa';

import { CollegeContext } from '../contexts/CollegeContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../utils/i18n';
import CollegeImg from '../components/CollegeImg';
import { getCampusFallback } from '../utils/campusFallback';
import { formatFeeDisplay, formatSingleFee } from '../../shared/feeUtils';

const FEE_SLIDER_MAX = 2500000;
const FEE_SLIDER_STEP = 25000;

const sanitizeFilterText = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  if (['unknown', 'undefined', 'null', 'n/a', 'na', 'none', 'all'].includes(s.toLowerCase())) return '';
  return s;
};

const shortStreamName = (val) => {
  const s = sanitizeFilterText(val);
  if (!s) return '';
  return s.replace(/\s*\([^)]*\)\s*/g, '').trim();
};

const formatFeeChipLabel = (minFee, maxFee, legacyRange) => {
  const minN = minFee ? Number(minFee) : 0;
  const maxN = maxFee ? Number(maxFee) : 0;
  if (minN > 0 || (maxN > 0 && maxN < FEE_SLIDER_MAX)) {
    if (minN > 0 && maxN > 0 && maxN < FEE_SLIDER_MAX) {
      return `${formatSingleFee(minN, 'INR')}–${formatSingleFee(maxN, 'INR')}`;
    }
    if (minN > 0) return `${formatSingleFee(minN, 'INR')}+`;
    if (maxN > 0) return `Up to ${formatSingleFee(maxN, 'INR')}`;
  }
  const legacyLabels = {
    under_1: 'Under ₹1L',
    '1_3': '₹1L–₹3L',
    '3_5': '₹3L–₹5L',
    above_5: 'Above ₹5L',
  };
  return legacyLabels[legacyRange] || '';
};

const DEFAULT_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Delhi NCR',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu',
  'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const DEFAULT_COURSES = [
  'Engineering (B.Tech / B.E. / M.Tech)',
  'Management (MBA / PGDM / BBA)',
  'Medical (MBBS / MD / MS)',
  'Pharmacy (B.Pharm / D.Pharm)',
  'Computer Applications (BCA / MCA)',
  'Law (LLB / BA LLB / LLM)',
  'Design & Fashion (B.Des / M.Des)',
  'Science (B.Sc / M.Sc)',
  'Commerce & Banking (B.Com / M.Com)',
];

const Colleges = () => {
  const { fetchColleges, fetchFilters, submitLead } = useContext(CollegeContext);
  const { student, savedIds, toggleSaveCollege, trackActivity } = useContext(StudentAuthContext);
  const { showToast } = useToast();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [collegesList, setCollegesList] = useState([]);
  const [totalColleges, setTotalColleges] = useState(0);
  const [collegesLoading, setCollegesLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [compareIds, setCompareIds] = useState([]);
  const [smartSuggest, setSmartSuggest] = useState(null);
  const lastSearchLogRef = useRef('');
  const itemsPerPage = 12;

  // Apply Inquiry Modal state
  const [applyCollege, setApplyCollege] = useState(null);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCourse, setLeadCourse] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);

  const searchTerm = sanitizeFilterText(searchParams.get('q'));
  const filterCountry = sanitizeFilterText(searchParams.get('country'));
  const filterState = sanitizeFilterText(searchParams.get('state'));
  const filterCity = sanitizeFilterText(searchParams.get('city'));
  const filterCourse = sanitizeFilterText(searchParams.get('course'));
  const filterFeeRange = sanitizeFilterText(searchParams.get('feeRange'));
  const filterMinFee = sanitizeFilterText(searchParams.get('minFee'));
  const filterMaxFee = sanitizeFilterText(searchParams.get('maxFee'));
  const filterRating = sanitizeFilterText(searchParams.get('rating'));
  const filterPlacement = sanitizeFilterText(searchParams.get('placement'));
  const filterHostel = sanitizeFilterText(searchParams.get('hostel'));
  const filterType = sanitizeFilterText(searchParams.get('type'));
  const sortBy = sanitizeFilterText(searchParams.get('sortBy')) || 'rating';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const [localSearch, setLocalSearch] = useState(searchTerm);
  const [sliderMin, setSliderMin] = useState(() => (filterMinFee ? Number(filterMinFee) : 0));
  const [sliderMax, setSliderMax] = useState(() => (filterMaxFee ? Number(filterMaxFee) : FEE_SLIDER_MAX));
  const feeDebounceRef = useRef(null);

  useEffect(() => {
    setLocalSearch(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (filterFeeRange === 'under_1') {
      setSliderMin(0);
      setSliderMax(100000);
    } else if (filterFeeRange === '1_3') {
      setSliderMin(100000);
      setSliderMax(300000);
    } else if (filterFeeRange === '3_5') {
      setSliderMin(300000);
      setSliderMax(500000);
    } else if (filterFeeRange === 'above_5') {
      setSliderMin(500000);
      setSliderMax(FEE_SLIDER_MAX);
    } else {
      setSliderMin(filterMinFee ? Number(filterMinFee) : 0);
      setSliderMax(filterMaxFee ? Number(filterMaxFee) : FEE_SLIDER_MAX);
    }
  }, [filterMinFee, filterMaxFee, filterFeeRange]);

  const applyFeeBounds = (nextMinVal, nextMaxVal) => {
    if (feeDebounceRef.current) {
      clearTimeout(feeDebounceRef.current);
      feeDebounceRef.current = null;
    }
    const cleanMin = Math.max(0, Math.min(FEE_SLIDER_MAX, Number(nextMinVal) || 0));
    const cleanMax = Math.max(cleanMin, Math.min(FEE_SLIDER_MAX, Number(nextMaxVal) || FEE_SLIDER_MAX));
    setSliderMin(cleanMin);
    setSliderMax(cleanMax);
    const next = new URLSearchParams(searchParams);
    next.delete('feeRange');
    if (cleanMin > 0) next.set('minFee', String(cleanMin));
    else next.delete('minFee');
    if (cleanMax < FEE_SLIDER_MAX) next.set('maxFee', String(cleanMax));
    else next.delete('maxFee');
    next.set('page', '1');
    setSearchParams(next);
  };

  const scheduleFeeBounds = (nextMinVal, nextMaxVal) => {
    if (feeDebounceRef.current) clearTimeout(feeDebounceRef.current);
    feeDebounceRef.current = setTimeout(() => {
      applyFeeBounds(nextMinVal, nextMaxVal);
    }, 180);
  };

  useEffect(() => {
    const trimmed = localSearch;
    if (trimmed === searchTerm) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed.trim()) next.set('q', trimmed.trim());
      else next.delete('q');
      next.set('page', '1');
      setSearchParams(next);
    }, 250);
    return () => clearTimeout(t);
  }, [localSearch, searchTerm, searchParams, setSearchParams]);

  const updateParam = (key, val, resetCity = false) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (resetCity) next.delete('city');
    next.set('page', '1');
    setSearchParams(next);
  };

  const setCurrentPage = (updater) => {
    const resolved = typeof updater === 'function' ? updater(currentPage) : updater;
    const next = new URLSearchParams(searchParams);
    next.set('page', String(resolved));
    setSearchParams(next);
  };

  // Load distinct filter lists purely from Postgres API (hiding empty options)
  const [dropdownData, setDropdownData] = useState({
    countries: ['India'],
    states: DEFAULT_STATES,
    citiesByState: {},
    courses: DEFAULT_COURSES,
    types: [
      { value: 'Private', label: 'Private' },
      { value: 'Government', label: 'Public / Government' },
      { value: 'Deemed', label: 'Deemed University' },
      { value: 'National Importance', label: 'Institute of National Importance' },
    ],
    placementOptions: [
      { value: 'above_15', label: 'Above ₹15 LPA' },
      { value: 'above_10', label: 'Above ₹10 LPA' },
      { value: 'above_5', label: 'Above ₹5 LPA' },
    ],
    ratingOptions: [
      { value: '4.5', label: '★ 4.5 & Above' },
      { value: '4', label: '★ 4.0 & Above' },
      { value: '3.5', label: '★ 3.5 & Above' },
      { value: '3', label: '★ 3.0 & Above' },
    ],
    hostelOptions: [
      { value: 'yes', label: 'Available' },
      { value: 'no', label: 'Not Listed / Day Campus' },
    ],
    feeBounds: { min: 0, max: FEE_SLIDER_MAX },
  });

  useEffect(() => {
    fetchFilters()
      .then((data) => {
        if (data) {
          setDropdownData((prev) => ({
            countries: data.countries || prev.countries,
            states: data.states || prev.states,
            citiesByState: data.citiesByState || {},
            courses: data.courses || prev.courses,
            types: data.types || prev.types,
            placementOptions: data.placementOptions || prev.placementOptions,
            ratingOptions: data.ratingOptions || prev.ratingOptions,
            hostelOptions: data.hostelOptions || prev.hostelOptions,
            feeBounds: data.feeBounds || prev.feeBounds,
          }));
        }
      })
      .catch(() => {});
  }, [fetchFilters]);

  useEffect(() => {
    let active = true;
    const loadColleges = async () => {
      setCollegesLoading(true);
      setLoadError('');
      try {
        const data = await fetchColleges({
          q: searchTerm,
          country: filterCountry,
          state: filterState,
          city: filterCity,
          course: filterCourse,
          feeRange: filterFeeRange,
          minFee: filterMinFee,
          maxFee: filterMaxFee,
          rating: filterRating,
          placement: filterPlacement,
          hostel: filterHostel,
          type: filterType,
          sortBy,
          page: currentPage,
          limit: itemsPerPage,
        });
        if (active) {
          setCollegesList(data.colleges || []);
          setTotalColleges(data.totalCount || 0);
          setSmartSuggest(null);

          if ((data.totalCount || 0) === 0 && searchTerm.trim()) {
            fetch(`/api/colleges?mode=suggest&q=${encodeURIComponent(searchTerm.trim())}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((sug) => { if (active && sug) setSmartSuggest(sug); })
              .catch(() => {});
          }
        }
      } catch (err) {
        if (active) {
          setLoadError(err.message || 'Unable to fetch colleges from server');
          setCollegesList([]);
        }
      } finally {
        if (active) setCollegesLoading(false);
      }
    };

    loadColleges();
    return () => { active = false; };
  }, [
    fetchColleges,
    searchTerm,
    filterCountry,
    filterState,
    filterCity,
    filterCourse,
    filterFeeRange,
    filterMinFee,
    filterMaxFee,
    filterRating,
    filterPlacement,
    filterHostel,
    filterType,
    sortBy,
    currentPage,
  ]);

  useEffect(() => {
    if (!student || collegesLoading) return;
    const activeFilters = {
      ...(filterCountry ? { country: filterCountry } : {}),
      ...(filterState ? { state: filterState } : {}),
      ...(filterCity ? { city: filterCity } : {}),
      ...(filterCourse ? { course: filterCourse } : {}),
      ...(filterFeeRange ? { feeRange: filterFeeRange } : {}),
      ...(filterMinFee ? { minFee: filterMinFee } : {}),
      ...(filterMaxFee ? { maxFee: filterMaxFee } : {}),
      ...(filterRating ? { rating: filterRating } : {}),
      ...(filterPlacement ? { placement: filterPlacement } : {}),
      ...(filterHostel ? { hostel: filterHostel } : {}),
      ...(filterType ? { type: filterType } : {}),
      ...(sortBy && sortBy !== 'rating' ? { sortBy } : {}),
    };
    if (!searchTerm.trim() && Object.keys(activeFilters).length === 0) return;
    const sig = JSON.stringify({ q: searchTerm.trim(), activeFilters, page: currentPage });
    if (lastSearchLogRef.current === sig) return;
    lastSearchLogRef.current = sig;
    trackActivity('SEARCH', {
      pagePath: '/colleges',
      metadata: { q: searchTerm.trim(), filters: activeFilters, resultsCount: totalColleges },
    });
  }, [
    student,
    collegesLoading,
    totalColleges,
    searchTerm,
    filterCountry,
    filterState,
    filterCity,
    filterCourse,
    filterFeeRange,
    filterMinFee,
    filterMaxFee,
    filterRating,
    filterPlacement,
    filterHostel,
    filterType,
    sortBy,
    currentPage,
    trackActivity,
  ]);

  useEffect(() => {
    if (student) {
      setLeadName((p) => p || student.name || '');
      setLeadPhone((p) => p || student.phone || '');
      setLeadEmail((p) => p || student.email || '');
    }
  }, [student]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, filterCountry, filterState, filterCity, filterCourse, filterFeeRange, filterMinFee, filterMaxFee, filterRating, filterPlacement, filterHostel, filterType, sortBy]);

  const uniqueCities = filterState && dropdownData.citiesByState[filterState]
    ? dropdownData.citiesByState[filterState]
    : [];
  const totalPages = Math.ceil(totalColleges / itemsPerPage);

  const resetAllFilters = () => {
    setLocalSearch('');
    setSliderMin(0);
    setSliderMax(FEE_SLIDER_MAX);
    setSearchParams(new URLSearchParams());
  };

  const feeFilterLabel = formatFeeChipLabel(filterMinFee, filterMaxFee, filterFeeRange);
  const matchedTypeObj = (dropdownData.types || []).find((o) => o.value.toLowerCase() === filterType.toLowerCase());
  const typeDisplayLabel = matchedTypeObj ? matchedTypeObj.label : sanitizeFilterText(filterType);
  const matchedPlacementObj = (dropdownData.placementOptions || []).find((o) => o.value === filterPlacement);
  const placementDisplayLabel = matchedPlacementObj ? matchedPlacementObj.label : sanitizeFilterText(filterPlacement);

  const activeChips = [
    searchTerm && { key: 'q', label: `Search: "${searchTerm}"`, onRemove: () => { setLocalSearch(''); updateParam('q', ''); } },
    filterCountry && { key: 'country', label: `Country: ${filterCountry}`, onRemove: () => updateParam('country', '') },
    filterState && { key: 'state', label: `State: ${filterState}`, onRemove: () => updateParam('state', '', true) },
    filterCity && { key: 'city', label: `City: ${filterCity}`, onRemove: () => updateParam('city', '') },
    filterCourse && { key: 'course', label: `Stream: ${shortStreamName(filterCourse)}`, onRemove: () => updateParam('course', '') },
    feeFilterLabel && {
      key: 'fee',
      label: `Fees: ${feeFilterLabel}`,
      onRemove: () => {
        setSliderMin(0);
        setSliderMax(FEE_SLIDER_MAX);
        const next = new URLSearchParams(searchParams);
        next.delete('feeRange');
        next.delete('minFee');
        next.delete('maxFee');
        next.set('page', '1');
        setSearchParams(next);
      },
    },
    filterPlacement && { key: 'placement', label: `Placement: ${placementDisplayLabel}`, onRemove: () => updateParam('placement', '') },
    filterHostel && { key: 'hostel', label: filterHostel === 'yes' ? 'Hostel: Available' : 'Hostel: Not Listed', onRemove: () => updateParam('hostel', '') },
    filterType && { key: 'type', label: `Type: ${typeDisplayLabel}`, onRemove: () => updateParam('type', '') },
    filterRating && { key: 'rating', label: `Rating: ${filterRating}+ ★`, onRemove: () => updateParam('rating', '') },
  ].filter(Boolean);

  const buildDynamicHeading = () => {
    const streamTxt = shortStreamName(filterCourse);
    const noun = streamTxt ? `${streamTxt} Colleges` : 'Colleges';
    const typePrefix = typeDisplayLabel ? `${typeDisplayLabel} ` : '';
    const locParts = [filterCity, filterState].filter(Boolean);
    const locSuffix = locParts.length > 0
      ? ` in ${locParts.join(', ')}`
      : filterCountry
      ? ` in ${filterCountry}`
      : ' in India';
    const extraParts = [
      feeFilterLabel,
      filterRating ? `${filterRating}+ ★` : '',
      placementDisplayLabel,
      filterHostel === 'yes' ? 'With Hostel' : filterHostel === 'no' ? 'No Hostel Listed' : '',
      searchTerm ? `"${searchTerm}"` : '',
    ].filter(Boolean);

    if (activeChips.length === 0) return t('exploreColleges');
    return `${typePrefix}${noun}${locSuffix}${extraParts.length > 0 ? ` · ${extraParts.join(' · ')}` : ''}`;
  };
  const dynamicHeading = buildDynamicHeading();

  const toggleCompare = (college) => {
    const id = typeof college === 'object' ? college.id : college;
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 colleges at a time.', 'warning');
        return prev;
      }
      const next = [...prev, id];
      if (student && typeof college === 'object') {
        trackActivity('COMPARE', {
          pagePath: '/colleges',
          collegeId: college.id,
          collegeName: college.name,
          metadata: { comparedIds: next },
        });
      }
      return next;
    });
  };

  const handleBookmarkClick = async (college) => {
    try {
      const res = await toggleSaveCollege(college);
      if (res?.requiresAuth) {
        showToast('Sign in to your Student account to save colleges!', 'info');
        navigate('/student/login');
        return;
      }
      showToast(res.saved ? `Saved ${college.name} to your Student Dashboard!` : `Removed ${college.name} from saved colleges.`, res.saved ? 'success' : 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!leadName || (!leadPhone && !leadEmail)) {
      showToast('Please enter your name and phone or email.', 'warning');
      return;
    }
    setLeadSubmitting(true);
    try {
      await submitLead({
        name: leadName,
        phone: leadPhone,
        email: leadEmail,
        collegeId: applyCollege.id,
        collegeName: applyCollege.name,
        course: leadCourse || applyCollege.courses?.[0]?.title || '',
        sourcePage: 'Apply Inquiry',
      });
      showToast(`Admission inquiry for ${applyCollege.name} submitted! Our counselor will reach out soon.`, 'success');
      setApplyCollege(null);
      setLeadName('');
      setLeadPhone('');
      setLeadEmail('');
      setLeadCourse('');
    } catch (err) {
      showToast(err.message || 'Submission failed.', 'error');
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div className="pt-2 bg-light min-vh-100">
      <Container className="py-5">
        <Row className="mb-4 align-items-center">
          <Col md={7}>
            <h2 className="fw-bold text-primary mb-2" data-testid="colleges-dynamic-header">{dynamicHeading}</h2>
            <p className="text-muted mb-0">Live catalog powered directly by our central PostgreSQL database.</p>
          </Col>
          <Col md={5}>
            <Form className="d-flex w-100" onSubmit={(e) => { e.preventDefault(); }}>
              <InputGroup className="shadow-sm">
                <InputGroup.Text className="bg-white border-end-0"><FaSearch color="var(--primary)" /></InputGroup.Text>
                <Form.Control
                  type="text"
                  placeholder="Search by college name, city, state, or course..."
                  className="border-start-0 ps-0 border-end-0"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  style={{ boxShadow: 'none' }}
                />
                {localSearch && (
                  <Button variant="outline-secondary" onClick={() => { setLocalSearch(''); updateParam('q', ''); }}>Clear</Button>
                )}
              </InputGroup>
            </Form>
          </Col>
        </Row>

        {compareIds.length > 0 && (
          <div className="bg-white p-3 rounded shadow-sm border mb-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span className="fw-semibold text-primary">
              <FaExchangeAlt className="me-2" />
              Selected for Comparison: {compareIds.length} / 3 colleges
            </span>
            <div className="d-flex gap-2">
              <Button size="sm" variant="outline-secondary" onClick={() => setCompareIds([])}>Clear</Button>
              <Button size="sm" variant="primary" onClick={() => navigate(`/compare?ids=${compareIds.join(',')}`)}>
                Compare Now
              </Button>
            </div>
          </div>
        )}

        <Row className="g-4">
          {/* Sidebar Filters */}
          <Col lg={3}>
            <Card className="border-0 shadow-sm p-4 text-dark mb-4">
              <div className="d-flex align-items-center mb-3 text-primary fw-bold">
                <FaFilter className="me-2" /> {t('advancedFilters')}
              </div>
              <Form>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">{t('keywordSearch')}</Form.Label>
                  <Form.Control
                    size="sm"
                    type="text"
                    placeholder="Search name, city..."
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Country</Form.Label>
                  <Form.Select size="sm" value={filterCountry} onChange={(e) => updateParam('country', e.target.value)}>
                    <option value="">All Countries</option>
                    {dropdownData.countries.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">State / Province</Form.Label>
                  <Form.Select size="sm" value={filterState} onChange={(e) => updateParam('state', e.target.value, true)}>
                    <option value="">All States</option>
                    {dropdownData.states.map((st) => <option key={st} value={st}>{st}</option>)}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">City</Form.Label>
                  <Form.Select size="sm" value={filterCity} onChange={(e) => updateParam('city', e.target.value)}>
                    <option value="">{filterState && uniqueCities.length > 0 ? `All Cities in ${filterState}` : 'All Cities'}</option>
                    {uniqueCities.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Course / Stream</Form.Label>
                  <Form.Select size="sm" value={filterCourse} onChange={(e) => updateParam('course', e.target.value)}>
                    <option value="">All Streams</option>
                    {dropdownData.courses.map((co) => <option key={co} value={co}>{co}</option>)}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="small fw-semibold text-muted mb-0">Annual Fees Range</Form.Label>
                    <Badge bg="light" text="primary" className="border small">
                      {feeFilterLabel || 'Any Fees'}
                    </Badge>
                  </div>
                  <div className="bg-light rounded p-2 border">
                    <div className="d-flex justify-content-between small text-muted mb-1">
                      <span>Min: <strong>{sliderMin > 0 ? formatSingleFee(sliderMin, 'INR') : '₹0'}</strong></span>
                      <span>Max: <strong>{sliderMax >= FEE_SLIDER_MAX ? '₹25L+' : formatSingleFee(sliderMax, 'INR')}</strong></span>
                    </div>
                    <Form.Label htmlFor="fee-min-slider" className="visually-hidden">Minimum Annual Fee</Form.Label>
                    <Form.Range
                      id="fee-min-slider"
                      data-testid="fee-min-slider"
                      min={0}
                      max={FEE_SLIDER_MAX - FEE_SLIDER_STEP}
                      step={FEE_SLIDER_STEP}
                      value={sliderMin}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        const clampedMax = Math.max(v, sliderMax);
                        setSliderMin(v);
                        if (v > sliderMax) setSliderMax(clampedMax);
                        scheduleFeeBounds(v, clampedMax);
                      }}
                      onMouseUp={() => applyFeeBounds(sliderMin, sliderMax)}
                      onTouchEnd={() => applyFeeBounds(sliderMin, sliderMax)}
                    />
                    <Form.Label htmlFor="fee-max-slider" className="visually-hidden">Maximum Annual Fee</Form.Label>
                    <Form.Range
                      id="fee-max-slider"
                      data-testid="fee-max-slider"
                      min={FEE_SLIDER_STEP}
                      max={FEE_SLIDER_MAX}
                      step={FEE_SLIDER_STEP}
                      value={sliderMax}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        const clampedMin = Math.min(v, sliderMin);
                        setSliderMax(v);
                        if (v < sliderMin) setSliderMin(clampedMin);
                        scheduleFeeBounds(clampedMin, v);
                      }}
                      onMouseUp={() => applyFeeBounds(sliderMin, sliderMax)}
                      onTouchEnd={() => applyFeeBounds(sliderMin, sliderMax)}
                    />
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {[
                        { label: 'Under ₹1L', min: 0, max: 100000 },
                        { label: '₹1L–₹3L', min: 100000, max: 300000 },
                        { label: '₹3L–₹5L', min: 300000, max: 500000 },
                        { label: '₹5L+', min: 500000, max: FEE_SLIDER_MAX },
                      ].map((preset) => {
                        const isActive =
                          sliderMin === preset.min &&
                          sliderMax === preset.max &&
                          Boolean(feeFilterLabel);
                        return (
                          <Button
                            key={preset.label}
                            type="button"
                            size="sm"
                            variant={isActive ? 'primary' : 'outline-secondary'}
                            className="py-0 px-2"
                            style={{ fontSize: '11px' }}
                            onClick={() => applyFeeBounds(preset.min, preset.max)}
                          >
                            {preset.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Average Package</Form.Label>
                  <Form.Select size="sm" value={filterPlacement} onChange={(e) => updateParam('placement', e.target.value)}>
                    <option value="">Any CTC Package</option>
                    {(dropdownData.placementOptions || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Hostel</Form.Label>
                  <Form.Select size="sm" value={filterHostel} onChange={(e) => updateParam('hostel', e.target.value)}>
                    <option value="">Hostel (Any)</option>
                    {(dropdownData.hostelOptions || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Ownership Type</Form.Label>
                  <Form.Select size="sm" value={filterType} onChange={(e) => updateParam('type', e.target.value)}>
                    <option value="">Any Type</option>
                    {(dropdownData.types || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold text-muted">Minimum Rating</Form.Label>
                  <Form.Select size="sm" value={filterRating} onChange={(e) => updateParam('rating', e.target.value)}>
                    <option value="">Any Rating</option>
                    {(dropdownData.ratingOptions || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Button variant="outline-primary" className="w-100 btn-sm rounded-pill mt-2" onClick={resetAllFilters}>
                  <FaUndoAlt className="me-1" /> Reset filters
                </Button>
              </Form>
            </Card>
          </Col>

          {/* College Results */}
          <Col lg={9}>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
              <span className="text-muted fw-medium" data-testid="colleges-result-count">
                {Number(totalColleges).toLocaleString()} Colleges Found{activeChips.length > 0 ? ` — ${dynamicHeading}` : ''}
              </span>
              <div className="d-flex align-items-center gap-2">
                {activeChips.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline-danger"
                    className="rounded-pill px-3"
                    data-testid="reset-filters-btn"
                    onClick={resetAllFilters}
                  >
                    <FaUndoAlt className="me-1" /> Reset filters
                  </Button>
                )}
                <span className="text-muted small">Sort By:</span>
                <Form.Select size="sm" value={sortBy} onChange={(e) => updateParam('sortBy', e.target.value)} style={{ width: 'auto' }}>
                  <option value="rating">Highest Rating</option>
                  <option value="ranking">Top Ranked</option>
                  <option value="fees_low">Lowest Fees</option>
                  <option value="fees_high">Highest Fees</option>
                  <option value="reviews">Most Reviewed</option>
                  <option value="name">Name (A-Z)</option>
                </Form.Select>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3 p-2 bg-white rounded border" data-testid="active-filter-chips">
                <span className="small fw-semibold text-muted me-1">Active:</span>
                {activeChips.map((chip) => (
                  <Button
                    key={chip.key}
                    type="button"
                    size="sm"
                    variant="light"
                    className="border rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1 text-primary fw-medium"
                    style={{ fontSize: '12px' }}
                    onClick={chip.onRemove}
                    title={`Remove ${chip.label}`}
                  >
                    <span>{chip.label}</span>
                    <FaTimes aria-label={`Remove ${chip.label}`} style={{ fontSize: '10px' }} />
                  </Button>
                ))}
              </div>
            )}

            {loadError && (
              <div className="alert alert-danger">{loadError}</div>
            )}

            <Row className="g-4">
              {collegesLoading ? (
                <Col md={12} className="text-center py-5">
                  <Spinner animation="border" variant="primary" style={{ width: '3rem', height: '3rem' }} />
                  <h5 className="text-primary mt-3 fw-bold">Loading colleges from live database...</h5>
                </Col>
              ) : collegesList.length > 0 ? (
                (() => {
                  const seenImages = new Set();
                  return collegesList.map((rawCollege, idx) => {
                    let college = rawCollege;
                    const candidate = college.img || college.image;
                    if (candidate && seenImages.has(candidate)) {
                      const altFallback = getCampusFallback(college.name || String(college.id), idx + 1);
                      college = { ...college, img: altFallback, image: altFallback };
                      seenImages.add(altFallback);
                    } else if (candidate) {
                      seenImages.add(candidate);
                    }

                    const isSelectedCompare = compareIds.includes(college.id);
                    return (
                      <Col md={6} key={college.id}>
                        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="h-100">
                          <Card className="custom-card h-100 border-0">
                            <div className="position-relative w-100 overflow-hidden" style={{ height: '215px', minHeight: '215px', maxHeight: '215px' }}>
                              <CollegeImg college={college} index={idx} className="card-img-top-custom" style={{ height: '215px' }} />
                              <Badge bg="warning" text="dark" className="position-absolute shadow" style={{ top: '14px', right: '14px', fontSize: '13px', zIndex: 2 }}>
                                <FaStar className="me-1 mb-1" />{college.rating}
                              </Badge>
                              <div className="position-absolute d-flex gap-1" style={{ top: '14px', left: '14px', zIndex: 2 }}>
                                <Button
                                  size="sm"
                                  variant={isSelectedCompare ? 'primary' : 'light'}
                                  className="shadow-sm rounded-pill px-2 py-1"
                                  style={{ fontSize: '11px' }}
                                  onClick={() => toggleCompare(college)}
                                >
                                  <FaExchangeAlt className="me-1" />
                                  {isSelectedCompare ? 'Added' : 'Compare'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant={savedIds.includes(college.id) ? 'danger' : 'light'}
                                  className="shadow-sm rounded-pill px-2 py-1"
                                  style={{ fontSize: '11px' }}
                                  onClick={() => handleBookmarkClick(college)}
                                  title={savedIds.includes(college.id) ? 'Saved in Student Dashboard' : 'Save college'}
                                >
                                  {savedIds.includes(college.id) ? <FaBookmark className="me-1" /> : <FaRegBookmark className="me-1" />}
                                  {savedIds.includes(college.id) ? t('savedCollege') : t('saveCollege')}
                                </Button>
                              </div>
                            </div>
                            <Card.Body className="d-flex flex-column">
                              <div className="mb-2 d-flex flex-wrap gap-1">
                                <Badge bg="light" text="primary" className="border text-truncate" style={{ maxWidth: '100%' }}>{college.type}</Badge>
                                {college.ranking <= 50 && <Badge bg="primary">Rank #{college.ranking}</Badge>}
                                {college.featured && <Badge bg="warning" text="dark">Featured</Badge>}
                              </div>
                              <div className="d-flex align-items-center mb-1 gap-2">
                                {college.logo && (
                                  <img
                                    src={college.logo}
                                    alt=""
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                    style={{ width: '34px', height: '34px', objectFit: 'contain', borderRadius: '4px', border: '1px solid #eee', padding: '2px', backgroundColor: 'white', flexShrink: 0 }}
                                  />
                                )}
                                <Card.Title className="fw-bold text-primary mb-0" style={{ fontSize: '1.05rem', lineHeight: '1.25' }}>{college.name}</Card.Title>
                              </div>
                              <Card.Text className="text-muted small mb-3" data-testid="college-card-location">
                                <FaMapMarkerAlt className="me-1 text-danger" />
                                {[college.location || college.city, college.state].filter(Boolean).join(', ')}
                              </Card.Text>

                              <div className="bg-light p-3 rounded-3 mb-3 d-flex justify-content-between text-center align-items-center">
                                <div>
                                  <div className="text-muted small mb-1">Fees</div>
                                  <div className="fw-bold text-dark small" data-testid="college-card-fees">{formatFeeDisplay(college)}</div>
                                </div>
                                <div>
                                  <div className="text-muted small mb-1">Avg Package</div>
                                  <div className="fw-bold text-dark small">{college.averagePackage || 'N/A'}</div>
                                </div>
                              </div>

                              <div className="d-flex gap-2 mt-auto">
                                <Link to={`/colleges/${college.id}`} state={{ college }} className="btn btn-outline-primary flex-grow-1 rounded-pill">
                                  View Info
                                </Link>
                                <Button
                                  variant="primary"
                                  className="btn-primary-custom flex-grow-1 rounded-pill shadow-none"
                                  style={{ padding: '8px 15px' }}
                                  onClick={() => setApplyCollege(college)}
                                >
                                  Apply Now
                                </Button>
                              </div>
                            </Card.Body>
                          </Card>
                        </motion.div>
                      </Col>
                    );
                  });
                })()
              ) : (
                <Col className="text-center py-4">
                  <h4 className="text-muted">No colleges matched your filters.</h4>
                  <Button variant="outline-primary" className="rounded-pill mt-2 mb-4" onClick={() => { setLocalSearch(''); setSearchParams(new URLSearchParams()); }}>
                    Reset Filters
                  </Button>

                  {smartSuggest && (
                    <Card className="border-0 shadow-sm p-4 text-start mt-3 bg-white">
                      <h5 className="fw-bold text-primary mb-2">
                        <FaMagic className="me-2 text-warning" />
                        Smart Search Suggestions ({smartSuggest.source === 'gemini' ? 'Gemini AI Fallback' : 'Smart Match Fallback'})
                      </h5>
                      {(smartSuggest.suggestedQueries || []).length > 0 && (
                        <div className="d-flex flex-wrap gap-2 mb-3">
                          {smartSuggest.suggestedQueries.map((sq, i) => (
                            <Button key={i} size="sm" variant="outline-primary" className="rounded-pill" onClick={() => updateParam('q', sq)}>
                              Try: {sq}
                            </Button>
                          ))}
                        </div>
                      )}
                      <Row className="g-3">
                        {(smartSuggest.colleges || []).map((sc) => (
                          <Col md={4} key={sc.id}>
                            <Card className="h-100 border bg-light p-3">
                              <div className="fw-bold text-primary small">{sc.name}</div>
                              <div className="text-muted" style={{ fontSize: '12px' }}>{sc.city || sc.location}, {sc.state}</div>
                              <Link to={`/colleges/${sc.id}`} className="btn btn-sm btn-primary rounded-pill mt-2">View College</Link>
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    </Card>
                  )}
                </Col>
              )}
            </Row>

            {totalPages > 1 && (
              <div className="d-flex justify-content-center mt-5">
                <nav>
                  <ul className="pagination">
                    <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>Previous</button>
                    </li>
                    <li className="page-item active">
                      <span className="page-link">{currentPage} / {totalPages}</span>
                    </li>
                    <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>Next</button>
                    </li>
                  </ul>
                </nav>
              </div>
            )}
          </Col>
        </Row>
      </Container>

      {/* Apply Inquiry Modal -> Saved Directly to DB */}
      <Modal show={Boolean(applyCollege)} onHide={() => setApplyCollege(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary">Apply / Enquire — {applyCollege?.name}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleApplySubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Full Name *</Form.Label>
              <Form.Control required placeholder="Enter your full name" value={leadName} onChange={(e) => setLeadName(e.target.value)} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Phone Number *</Form.Label>
              <Form.Control required type="tel" placeholder="+91 98765 43210" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Email Address</Form.Label>
              <Form.Control type="email" placeholder="you@example.com" value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label className="small fw-semibold">Preferred Course</Form.Label>
              <Form.Control placeholder="e.g. B.Tech CSE, MBA" value={leadCourse} onChange={(e) => setLeadCourse(e.target.value)} />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setApplyCollege(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={leadSubmitting}>
              {leadSubmitting ? 'Submitting...' : 'Submit Inquiry'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default Colleges;
