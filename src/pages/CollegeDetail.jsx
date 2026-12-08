import React, { useState, useEffect, useContext, useRef } from 'react';
import { Container, Row, Col, Card, Nav, Tab, Badge, Button, Form, Table, Spinner, InputGroup, Modal, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  FaMapMarkerAlt, FaStar, FaBuilding, FaInfoCircle, FaPhoneAlt, FaGlobe,
  FaEnvelope, FaBriefcase, FaGraduationCap, FaCheckCircle, FaBed, FaSearch, FaExchangeAlt,
  FaBookmark, FaRegBookmark, FaAward,
} from 'react-icons/fa';
import { useParams, useLocation, Link, useNavigate } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';
import { SiteContext } from '../contexts/SiteContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';
import CollegeImg from '../components/CollegeImg';
import CollegeMapView from '../components/CollegeMapView';
import { useTranslation } from '../utils/i18n';
import { NATIONAL_SCHOLARSHIPS } from './Scholarships';
import { formatFeeDisplay } from '../../shared/feeUtils';

const CollegeDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { fetchCollegeById, submitLead, submitReview } = useContext(CollegeContext);
  const { siteData } = useContext(SiteContext);
  const { student, savedIds, toggleSaveCollege, trackActivity } = useContext(StudentAuthContext);
  const { showToast } = useToast();
  const { t } = useTranslation();

  const [college, setCollege] = useState(location.state?.college || null);
  const [detailLoading, setDetailLoading] = useState(!location.state?.college);
  const [collegeReviews, setCollegeReviews] = useState([]);
  const [activeTab, setActiveTab] = useState(new URLSearchParams(location.search).get('tab') || 'overview');
  const [courseSearch, setCourseSearch] = useState('');

  // Apply Inquiry Modal state
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyName, setApplyName] = useState('');
  const [applyPhone, setApplyPhone] = useState('');
  const [applyEmail, setApplyEmail] = useState('');
  const [applyCourse, setApplyCourse] = useState('');
  const [applySubmitting, setApplySubmitting] = useState(false);

  // Callback Sidebar Form state
  const [callbackName, setCallbackName] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackEmail, setCallbackEmail] = useState('');
  const [callbackSubmitting, setCallbackSubmitting] = useState(false);
  const [callbackDone, setCallbackDone] = useState(false);

  // Review Form state
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // Inaccuracy Modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const viewedKeyRef = useRef('');

  useEffect(() => {
    if (!student || !college?.id) return;
    const key = `${student.id}:${college.id}`;
    if (viewedKeyRef.current === key) return;
    viewedKeyRef.current = key;
    trackActivity('COLLEGE_VIEW', {
      pagePath: `/colleges/${college.id}`,
      collegeId: college.id,
      collegeName: college.name,
      metadata: { city: college.city || college.location, state: college.state },
    });
  }, [student, college, trackActivity]);

  useEffect(() => {
    let active = true;
    setDetailLoading(true);
    fetchCollegeById(id)
      .then((data) => {
        if (active) setCollege(data);
      })
      .catch(() => {
        if (active && !location.state?.college) setCollege(null);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    fetch(`/api/reviews?collegeId=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : { reviews: [] }))
      .then((data) => {
        if (active) setCollegeReviews(data.reviews || []);
      })
      .catch(() => {});

    return () => { active = false; };
  }, [id, fetchCollegeById, location.state?.college]);

  useEffect(() => {
    if (student) {
      setApplyName((p) => p || student.name || '');
      setApplyPhone((p) => p || student.phone || '');
      setApplyEmail((p) => p || student.email || '');
      setCallbackName((p) => p || student.name || '');
      setCallbackPhone((p) => p || student.phone || '');
      setCallbackEmail((p) => p || student.email || '');
      setReviewName((p) => p || student.name || '');
    }
  }, [student]);

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    const validTabs = ['overview', 'courses', 'admissions', 'placements', 'reviews', 'facilities', 'gallery', 'scholarships'];
    if (tab && validTabs.includes(tab)) setActiveTab(tab);
  }, [location.search]);

  const getSafeWebsiteUrl = (target) => {
    let web = String(target?.website || '').trim();
    if (!web || web === '#' || web.includes('example.com')) {
      return `https://www.google.com/search?q=${encodeURIComponent(`${target?.name || ''} official website`)}`;
    }
    return web.startsWith('http://') || web.startsWith('https://') ? web : `https://${web}`;
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!applyName || (!applyPhone && !applyEmail)) {
      showToast('Please enter your name and phone or email.', 'warning');
      return;
    }
    setApplySubmitting(true);
    try {
      await submitLead({
        name: applyName,
        phone: applyPhone,
        email: applyEmail,
        collegeId: college.id,
        collegeName: college.name,
        course: applyCourse || college.courses?.[0]?.title || '',
        sourcePage: 'Apply Inquiry',
      });
      setShowApplyModal(false);
      setApplyName('');
      setApplyPhone('');
      setApplyEmail('');
      setApplyCourse('');
      showToast(`Admission inquiry for ${college.name} saved to counselor CRM!`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit inquiry', 'error');
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleCallbackSubmit = async (e) => {
    e.preventDefault();
    if (!callbackName || !callbackPhone) {
      showToast('Please fill your name and phone number.', 'warning');
      return;
    }
    setCallbackSubmitting(true);
    try {
      await submitLead({
        name: callbackName,
        phone: callbackPhone,
        email: callbackEmail,
        collegeId: college.id,
        collegeName: college.name,
        sourcePage: 'Callback Request',
      });
      setCallbackDone(true);
      setCallbackName('');
      setCallbackPhone('');
      setCallbackEmail('');
      showToast('Callback request saved! Counselor will call you soon.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit callback request', 'error');
    } finally {
      setCallbackSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewContent.trim()) {
      showToast('Please enter your name and review comment.', 'warning');
      return;
    }
    try {
      await submitReview({
        collegeId: college.id,
        authorName: reviewName,
        rating: reviewRating,
        content: reviewContent,
      });
      setReviewSubmitted(true);
      setReviewContent('');
      showToast('Review submitted for admin moderation!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to submit review', 'error');
    }
  };

  if (detailLoading) {
    return (
      <Container className="my-5 text-center">
        <Spinner animation="border" variant="primary" style={{ width: '3rem', height: '3rem' }} />
        <h4 className="mt-3 text-muted">Loading college profile from database...</h4>
      </Container>
    );
  }

  if (!college) {
    return <Container className="my-5 text-center"><h3>College not found</h3><Link to="/colleges" className="btn btn-primary mt-3">Browse All Colleges</Link></Container>;
  }

  const filteredCourses = (college.courses || []).filter((c) =>
    String(c.title || c.name || '').toLowerCase().includes(courseSearch.toLowerCase())
  );

  return (
    <div className="pt-2">
      {/* Header Banner */}
      <section className="bg-light pb-5 position-relative">
        <div style={{ height: '360px', width: '100%', overflow: 'hidden' }} className="position-relative">
          <CollegeImg college={college} className="w-100 h-100 object-fit-cover" style={{ filter: 'brightness(55%)' }} />
          <Container className="position-absolute bottom-0 start-50 translate-middle-x pb-4">
            <Row className="align-items-end text-white">
              <Col md={8}>
                <div className="d-flex align-items-center mb-3 flex-wrap gap-2">
                  <Badge bg="warning" text="dark" className="fs-6"><FaStar className="me-1 mb-1" />{college.rating} Rating</Badge>
                  <Badge bg="primary" className="fs-6">{college.type}</Badge>
                  <Badge bg="secondary" className="fs-6">{college.country || 'India'}</Badge>
                  {college.ranking && <Badge bg="info" className="fs-6">Rank #{college.ranking}</Badge>}
                </div>
                <div className="d-flex align-items-center mb-2 gap-3 flex-wrap flex-md-nowrap">
                  {college.logo && (
                    <img
                      src={college.logo}
                      alt={`${college.name} logo`}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      style={{ width: '64px', height: '64px', objectFit: 'contain', backgroundColor: 'white', borderRadius: '8px', padding: '4px' }}
                    />
                  )}
                  <h1 className="fw-bold display-6 mb-0 text-white" style={{ lineHeight: '1.2' }}>{college.name}</h1>
                </div>
                <div className="fs-6 mb-0 opacity-90">
                  <FaMapMarkerAlt className="me-2 text-danger" />
                  <span>{college.address || `${college.location || college.city}, ${college.state}`}</span>
                </div>
              </Col>
              <Col md={4} className="text-md-end mt-3 mt-md-0">
                <Button className="btn-primary-custom btn-lg shadow w-100 mb-2" onClick={() => setShowApplyModal(true)}>
                  {t('applyAdmission')}
                </Button>
                <div className="d-flex gap-2">
                  <Button
                    variant={savedIds.includes(college.id) ? 'warning' : 'outline-light'}
                    className="rounded-pill fw-semibold px-3"
                    onClick={async () => {
                      const r = await toggleSaveCollege(college);
                      if (r?.requiresAuth) {
                        showToast('Please log in as a student to save colleges.', 'info');
                        navigate('/student/login');
                        return;
                      }
                      showToast(r.saved ? `Saved ${college.name}!` : `Unsaved ${college.name}`, 'info');
                    }}
                  >
                    {savedIds.includes(college.id) ? <FaBookmark className="me-1" /> : <FaRegBookmark className="me-1" />}
                    {savedIds.includes(college.id) ? t('savedCollege') : t('saveCollege')}
                  </Button>
                  <Button
                    as={Link}
                    to={`/compare?ids=${college.id}`}
                    variant="outline-light"
                    className="flex-grow-1 rounded-pill fw-semibold"
                    onClick={() => student && trackActivity('COMPARE', { pagePath: '/compare', collegeId: college.id, collegeName: college.name, metadata: { comparedIds: [college.id] } })}
                  >
                    <FaExchangeAlt className="me-1" /> Compare
                  </Button>
                  <Button
                    variant="outline-light"
                    className="flex-grow-1 rounded-pill fw-semibold"
                    onClick={() => window.open(getSafeWebsiteUrl(college), '_blank', 'noopener,noreferrer')}
                  >
                    <FaGlobe className="me-1" /> Website ↗
                  </Button>
                </div>
              </Col>
            </Row>
          </Container>
        </div>
      </section>

      {/* Main Content */}
      <Container className="my-5">
        <Row>
          <Col lg={8}>
            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
              <Nav variant="tabs" className="mb-4 bg-white p-2 rounded-top shadow-sm border-0 d-flex flex-nowrap overflow-auto" style={{ whiteSpace: 'nowrap' }}>
                <Nav.Item><Nav.Link eventKey="overview" className={`fw-medium rounded ${activeTab === 'overview' ? 'bg-primary text-white' : 'text-dark'}`}>{t('overview')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="courses" className={`fw-medium rounded ${activeTab === 'courses' ? 'bg-primary text-white' : 'text-dark'}`}>{t('coursesFees')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="admissions" className={`fw-medium rounded ${activeTab === 'admissions' ? 'bg-primary text-white' : 'text-dark'}`}>{t('admissions')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="placements" className={`fw-medium rounded ${activeTab === 'placements' ? 'bg-primary text-white' : 'text-dark'}`}>{t('placements')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="reviews" className={`fw-medium rounded ${activeTab === 'reviews' ? 'bg-primary text-white' : 'text-dark'}`}>{t('reviews')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="facilities" className={`fw-medium rounded ${activeTab === 'facilities' ? 'bg-primary text-white' : 'text-dark'}`}>{t('facilities')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="gallery" className={`fw-medium rounded ${activeTab === 'gallery' ? 'bg-primary text-white' : 'text-dark'}`}>{t('gallery')}</Nav.Link></Nav.Item>
                <Nav.Item><Nav.Link eventKey="scholarships" className={`fw-medium rounded ${activeTab === 'scholarships' ? 'bg-primary text-white' : 'text-dark'}`}>{t('scholarshipsCutoffs')}</Nav.Link></Nav.Item>
              </Nav>

              <Tab.Content>
                <Tab.Pane eventKey="overview">
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                    <Card className="border-0 shadow-sm mb-4">
                      <Card.Body className="p-4">
                        <h4 className="fw-bold text-primary mb-3">About {college.name}</h4>
                        <p className="text-muted" style={{ lineHeight: '1.8' }}>
                          {college.about || `${college.name} is located in ${college.city || college.location}, ${college.state}.`}
                        </p>
                        <h5 className="fw-bold text-dark mt-4 mb-3">Key Facts</h5>
                        <ul className="list-group list-group-flush border-top border-bottom">
                          <li className="list-group-item d-flex justify-content-between text-muted"><span className="fw-medium text-dark">City / Location</span> {college.city || college.location}</li>
                          <li className="list-group-item d-flex justify-content-between text-muted"><span className="fw-medium text-dark">State</span> {college.state || 'India'}</li>
                          <li className="list-group-item d-flex justify-content-between text-muted"><span className="fw-medium text-dark">Fees Overview</span> {formatFeeDisplay(college)}</li>
                          <li className="list-group-item d-flex justify-content-between text-muted"><span className="fw-medium text-dark">Ranking</span> #{college.ranking || 100}</li>
                          <li className="list-group-item d-flex justify-content-between text-muted"><span className="fw-medium text-dark">Established</span> {college.established || 'N/A'}</li>
                        </ul>
                      </Card.Body>
                    </Card>
                  </motion.div>
                </Tab.Pane>

                <Tab.Pane eventKey="courses">
                  <Card className="border-0 shadow-sm p-4 mb-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
                      <h4 className="fw-bold text-primary mb-2">Courses & Fee Structure</h4>
                      <Form.Group style={{ width: '250px' }}>
                        <InputGroup size="sm">
                          <InputGroup.Text><FaSearch /></InputGroup.Text>
                          <Form.Control placeholder="Filter courses..." value={courseSearch} onChange={(e) => setCourseSearch(e.target.value)} />
                        </InputGroup>
                      </Form.Group>
                    </div>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle border">
                        <thead className="table-light text-center">
                          <tr>
                            <th className="text-start">Program</th>
                            <th>Duration</th>
                            <th>Fees</th>
                            <th>Eligibility</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCourses.length > 0 ? filteredCourses.map((c, idx) => (
                            <tr key={idx} className="text-center">
                              <td className="text-start fw-bold text-dark">{c.title || c.name}</td>
                              <td className="text-muted small">{c.duration || 'Full Time'}</td>
                              <td className="text-dark fw-bold">
                                {(() => {
                                  const rawCf = c.fees || c.fee || '';
                                  return rawCf ? formatFeeDisplay({ fees: rawCf, feeCurrency: college.feeCurrency }) : 'Fee not available';
                                })()}
                              </td>
                              <td className="text-muted small">{c.eligibility || 'As per norms'}</td>
                              <td>
                                <Button
                                  variant="outline-primary"
                                  size="sm"
                                  className="rounded-pill px-3"
                                  onClick={() => {
                                    setApplyCourse(c.title || c.name || '');
                                    setShowApplyModal(true);
                                  }}
                                >
                                  Enquire
                                </Button>
                              </td>
                            </tr>
                          )) : (
                            <tr><td colSpan="5" className="text-center text-muted py-4">No courses listed yet. Use Enquire Now for program details.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="admissions">
                  <Card className="border-0 shadow-sm p-4">
                    <h4 className="fw-bold text-primary mb-4">Admissions & Accepted Exams</h4>
                    <div className="p-3 bg-light rounded mb-4">
                      <h6 className="fw-bold"><FaGraduationCap className="me-2 text-primary" />Entrance Exams Accepted</h6>
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        {(college.exams || 'Merit Based').split(',').map((ex) => (
                          <Badge key={ex} bg="info" className="py-2 px-3 fs-6">{ex.trim()}</Badge>
                        ))}
                      </div>
                    </div>
                    <Button variant="primary" className="rounded-pill px-4" onClick={() => setShowApplyModal(true)}>
                      Start Admission Inquiry
                    </Button>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="placements">
                  <Row className="g-4 mb-4">
                    <Col md={4}>
                      <Card className="border-0 shadow-sm h-100 bg-primary text-white text-center p-4">
                        <Card.Title className="fs-6 fw-bold mb-1">Highest Package</Card.Title>
                        <h2 className="display-6 fw-bold mb-0">{college.highestPackage || 'N/A'}</h2>
                      </Card>
                    </Col>
                    <Col md={4}>
                      <Card className="border-0 shadow-sm h-100 text-dark text-center p-4" style={{ backgroundColor: '#fff4ed' }}>
                        <Card.Title className="fs-6 fw-bold mb-1">Average Package</Card.Title>
                        <h2 className="display-6 fw-bold mb-0">{college.averagePackage || 'N/A'}</h2>
                      </Card>
                    </Col>
                    <Col md={4}>
                      <Card className="border-0 shadow-sm h-100 bg-success text-white text-center p-4">
                        <Card.Title className="fs-6 fw-bold mb-1">Placement Highlights</Card.Title>
                        <div className="fw-bold fs-5 mt-2">{college.placements || 'Active Cell'}</div>
                      </Card>
                    </Col>
                  </Row>
                  <Card className="border-0 shadow-sm p-4">
                    <h5 className="fw-bold mb-3"><FaBriefcase className="me-2 text-primary" />Top Recruiters</h5>
                    <div className="d-flex flex-wrap gap-2">
                      {(college.topRecruiters ? college.topRecruiters.split(',') : ['Top Industry Partners']).map((r) => (
                        <Badge key={r} bg="light" text="dark" className="border py-2 px-3">{r.trim()}</Badge>
                      ))}
                    </div>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="reviews">
                  <Card className="border-0 shadow-sm p-4 mb-4">
                    <h4 className="fw-bold text-primary mb-4">Verified Student Reviews</h4>
                    <div className="d-flex align-items-center mb-4 p-3 bg-light rounded">
                      <h1 className="display-4 fw-bold text-dark mb-0 me-3">{college.rating}</h1>
                      <div>
                        <div className="text-warning fs-5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <FaStar key={i} className={i < Math.round(college.rating) ? 'text-warning' : 'text-muted'} />
                          ))}
                        </div>
                        <span className="text-muted small">{collegeReviews.length} approved DB review(s) • Total ratings count: {college.reviewsCount}</span>
                      </div>
                    </div>

                    {collegeReviews.length > 0 ? collegeReviews.map((r) => (
                      <div key={r.id} className="border-bottom pb-3 mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <h6 className="fw-bold mb-0">{r.authorName} <Badge bg="success" className="ms-2">Verified</Badge></h6>
                          <span className="text-muted small">{r.timestamp}</span>
                        </div>
                        <div className="text-warning mb-1 small">
                          {Array.from({ length: Math.round(r.rating) }).map((_, i) => <FaStar key={i} />)}
                        </div>
                        <p className="text-muted mb-0">"{r.content}"</p>
                      </div>
                    )) : (
                      <p className="text-muted">No published student reviews yet. Be the first to submit a review below!</p>
                    )}
                  </Card>

                  <Card className="border-0 shadow-sm p-4">
                    <h5 className="fw-bold text-dark mb-3">Submit a Review</h5>
                    {reviewSubmitted && (
                      <Alert variant="success">Review submitted and queued for Admin moderation!</Alert>
                    )}
                    <Form onSubmit={handleReviewSubmit}>
                      <Row className="g-3 mb-3">
                        <Col md={8}>
                          <Form.Label className="small fw-semibold text-muted">Your Name</Form.Label>
                          <Form.Control required value={reviewName} onChange={(e) => setReviewName(e.target.value)} placeholder="Your Name" />
                        </Col>
                        <Col md={4}>
                          <Form.Label className="small fw-semibold text-muted">Rating</Form.Label>
                          <Form.Select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}>
                            <option value="5">★ 5 - Excellent</option>
                            <option value="4">★ 4 - Very Good</option>
                            <option value="3">★ 3 - Average</option>
                            <option value="2">★ 2 - Fair</option>
                            <option value="1">★ 1 - Poor</option>
                          </Form.Select>
                        </Col>
                      </Row>
                      <Form.Group className="mb-3">
                        <Form.Label className="small fw-semibold text-muted">Your Experience</Form.Label>
                        <Form.Control as="textarea" rows={3} required value={reviewContent} onChange={(e) => setReviewContent(e.target.value)} placeholder="Share thoughts on faculty, infrastructure, hostels, and placements..." />
                      </Form.Group>
                      <Button type="submit" variant="primary">Submit Review</Button>
                    </Form>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="facilities">
                  <Card className="border-0 shadow-sm p-4">
                    <h4 className="fw-bold text-primary mb-4">Campus Facilities</h4>
                    <Row className="g-3">
                      {(college.facilities && college.facilities.length > 0
                        ? college.facilities
                        : ['Library', 'Hostel', 'Wi-Fi Campus', 'Laboratories', 'Sports Complex', 'Cafeteria']
                      ).map((f, idx) => (
                        <Col xs={6} md={4} key={idx}>
                          <div className="p-3 bg-light rounded text-primary border text-center fw-semibold small">
                            <FaBuilding className="mb-2 d-block mx-auto" size={24} />
                            {f}
                          </div>
                        </Col>
                      ))}
                    </Row>
                    <div className="mt-4 pt-3 border-top small text-muted">
                      <FaBed className="me-2 text-primary" /> Contact campus admissions for updated hostel & accommodation fee slabs.
                    </div>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="gallery">
                  <Card className="border-0 shadow-sm p-4">
                    <h4 className="fw-bold text-primary mb-4">Campus Gallery</h4>
                    <Row className="g-3">
                      {(college.gallery || []).length > 0 ? college.gallery.map((imgUrl, idx) => (
                        <Col xs={6} md={4} key={idx}>
                          <div className="overflow-hidden rounded shadow-sm" style={{ height: '160px' }}>
                            <img src={imgUrl} alt={`${college.name} view ${idx + 1}`} className="w-100 h-100 object-fit-cover" />
                          </div>
                        </Col>
                      )) : (
                        <Col><p className="text-muted">Only primary campus image currently attached.</p></Col>
                      )}
                    </Row>
                  </Card>
                </Tab.Pane>

                <Tab.Pane eventKey="scholarships">
                  <Card className="border-0 shadow-sm p-4">
                    <h4 className="fw-bold text-primary mb-3"><FaAward className="me-2 text-warning" />Scholarships, Merit Aid &amp; Cutoff Benchmarks</h4>
                    <p className="text-muted small mb-4">
                      Students admitted to <strong>{college.name}</strong> (Rank #{college.ranking || 100}) can apply for central, state, and merit-cum-means financial aid programs:
                    </p>
                    <Row className="g-3 mb-4">
                      {(Array.isArray(siteData?.scholarships) && siteData.scholarships.length > 0 ? siteData.scholarships : NATIONAL_SCHOLARSHIPS).slice(0, 4).map((sch) => (
                        <Col md={6} key={sch.id}>
                          <div className="p-3 border rounded bg-light h-100">
                            <Badge bg="primary" className="mb-2">{sch.category}</Badge>
                            <h6 className="fw-bold text-dark mb-1">{sch.title}</h6>
                            <div className="text-success fw-semibold small mb-1">{sch.amount}</div>
                            <p className="text-muted small mb-0">{sch.eligibility}</p>
                          </div>
                        </Col>
                      ))}
                    </Row>
                    <div className="p-3 bg-primary bg-opacity-10 rounded small">
                      <strong>Accepted Cutoff Exams:</strong> {college.exams || 'University Entrance / Merit Counseling'} •{' '}
                      <Link to="/scholarships" className="fw-bold text-primary">Explore All Scholarships →</Link>
                    </div>
                  </Card>
                </Tab.Pane>
              </Tab.Content>
            </Tab.Container>
          </Col>

          {/* Right Sidebar */}
          <Col lg={4}>
            <Card className="border-0 shadow-sm mb-4">
              <Card.Header className="bg-primary text-white fw-bold py-3"><FaInfoCircle className="me-2" />Contact Institute</Card.Header>
              <Card.Body>
                <div className="d-flex align-items-center mb-3">
                  <div className="bg-light p-2 rounded text-primary me-3"><FaGlobe size={20} /></div>
                  <div className="overflow-hidden w-100">
                    <div className="text-muted small">Website</div>
                    <a href={getSafeWebsiteUrl(college)} target="_blank" rel="noopener noreferrer" className="fw-semibold text-primary text-truncate d-block">
                      {college.website || 'Search Official Website ↗'}
                    </a>
                  </div>
                </div>
                <div className="d-flex align-items-center mb-3">
                  <div className="bg-light p-2 rounded text-primary me-3"><FaPhoneAlt size={20} /></div>
                  <div>
                    <div className="text-muted small">Phone</div>
                    <span className="fw-medium text-dark">{college.phone || 'Not Available'}</span>
                  </div>
                </div>
                {college.email && (
                  <div className="d-flex align-items-center mb-3">
                    <div className="bg-light p-2 rounded text-primary me-3"><FaEnvelope size={20} /></div>
                    <div>
                      <div className="text-muted small">Email</div>
                      <span className="fw-medium text-dark small">{college.email}</span>
                    </div>
                  </div>
                )}

                <h6 className="fw-bold mb-3 border-top pt-3">Campus Location</h6>
                <CollegeMapView college={college} height="210px" />
              </Card.Body>
            </Card>

            {/* Callback Request -> Saved directly to Postgres leads */}
            <Card className="border-0 shadow-lg" style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}>
              <Card.Body className="p-4 text-white">
                <h5 className="fw-bold mb-1 text-warning">Need Admission Help?</h5>
                <p className="small mb-3 opacity-75">Request a free callback from our counseling desk.</p>
                {callbackDone && (
                  <Alert variant="success" className="py-2 small">
                    <FaCheckCircle className="me-1" /> Callback logged! We will call you soon.
                  </Alert>
                )}
                <Form onSubmit={handleCallbackSubmit}>
                  <input type="text" className="form-control mb-2 rounded-pill" placeholder="Your Name *" value={callbackName} onChange={(e) => setCallbackName(e.target.value)} required />
                  <input type="tel" className="form-control mb-2 rounded-pill" placeholder="Phone Number *" value={callbackPhone} onChange={(e) => setCallbackPhone(e.target.value)} required />
                  <input type="email" className="form-control mb-3 rounded-pill" placeholder="Email Address" value={callbackEmail} onChange={(e) => setCallbackEmail(e.target.value)} />
                  <Button type="submit" variant="warning" className="w-100 rounded-pill fw-bold shadow" disabled={callbackSubmitting}>
                    {callbackSubmitting ? 'Saving...' : 'Request Callback'}
                  </Button>
                </Form>
              </Card.Body>
            </Card>

            <Button variant="outline-danger" className="w-100 rounded-pill mt-3 fw-bold shadow-sm" onClick={() => setShowReportModal(true)}>
              Report Incorrect Details
            </Button>
          </Col>
        </Row>
      </Container>

      {/* Apply Inquiry Modal */}
      <Modal show={showApplyModal} onHide={() => setShowApplyModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary">Admission Inquiry — {college.name}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleApplySubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Full Name *</Form.Label>
              <Form.Control required value={applyName} onChange={(e) => setApplyName(e.target.value)} placeholder="Enter full name" />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Phone Number *</Form.Label>
              <Form.Control required type="tel" value={applyPhone} onChange={(e) => setApplyPhone(e.target.value)} placeholder="+91 98765 43210" />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Email Address</Form.Label>
              <Form.Control type="email" value={applyEmail} onChange={(e) => setApplyEmail(e.target.value)} placeholder="you@example.com" />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Interested Course</Form.Label>
              <Form.Control value={applyCourse} onChange={(e) => setApplyCourse(e.target.value)} placeholder="e.g. B.Tech CSE, MBA" />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowApplyModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={applySubmitting}>
              {applySubmitting ? 'Submitting...' : 'Submit Inquiry'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Inaccuracy Report Modal */}
      <Modal show={showReportModal} onHide={() => setShowReportModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-danger">Report Incorrect Information</Modal.Title>
        </Modal.Header>
        <Form onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await submitReview({
              collegeId: college.id,
              authorName: String(fd.get('reporter') || 'Visitor'),
              rating: 5,
              content: String(fd.get('details') || ''),
              reviewType: 'INACCURACY',
              fieldName: String(fd.get('field') || 'Other'),
            });
            setShowReportModal(false);
            showToast('Correction report sent to Admin CRM!', 'success');
          } catch (err) {
            showToast(err.message || 'Could not submit report', 'error');
          }
        }}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Your Name</Form.Label>
              <Form.Control name="reporter" defaultValue="Visitor" required />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Field</Form.Label>
              <Form.Select name="field" required>
                <option value="Fees">Fees & Tuition</option>
                <option value="Placements">Placements</option>
                <option value="Hostel">Hostel / Facilities</option>
                <option value="Contact">Contact / Website</option>
                <option value="Other">Other</option>
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Details / Correction</Form.Label>
              <Form.Control as="textarea" rows={3} name="details" required placeholder="Describe the updated detail..." />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowReportModal(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Submit Flag</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default CollegeDetail;
