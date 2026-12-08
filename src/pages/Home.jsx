import React, { useState, useEffect, useContext } from 'react';
import { Container, Row, Col, Card, Badge, Spinner } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { FaUniversity, FaBookOpen, FaStar, FaChevronRight } from 'react-icons/fa';
import { CollegeContext } from '../contexts/CollegeContext';
import { SiteContext } from '../contexts/SiteContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useTranslation } from '../utils/i18n';
import CollegeImg from '../components/CollegeImg';

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

const Home = () => {
  const { featuredColleges, exams, systemStats, fetchCoursesCatalog, loading } = useContext(CollegeContext);
  const { siteData } = useContext(SiteContext);
  const { student, trackActivity } = useContext(StudentAuthContext);
  const { t, lang } = useTranslation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [trendingCourses, setTrendingCourses] = useState([]);

  useEffect(() => {
    fetchCoursesCatalog()
      .then((res) => {
        const list = (res?.courses || []).slice(0, 4).map((c) => ({
          ...c,
          icon: <FaBookOpen size={30} color="var(--accent-light)" />,
        }));
        setTrendingCourses(list);
      })
      .catch(() => setTrendingCourses([]));
  }, [fetchCoursesCatalog]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      if (student) {
        trackActivity('SEARCH', {
          pagePath: '/colleges',
          metadata: { q: searchQuery.trim(), filters: {}, source: 'home_hero' },
        });
      }
      navigate(`/colleges?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/colleges');
    }
  };

  return (
    <div className="overflow-hidden">
      {/* Hero Section */}
      <section
        className="hero-section text-center d-flex align-items-center justify-content-center"
        style={
          siteData?.hero?.bgImage && siteData.hero.bgImage !== '/images/campuses/campus_iit_delhi.jpg'
            ? {
                backgroundImage: `linear-gradient(135deg, rgba(16, 44, 59, 0.85) 0%, rgba(16, 44, 59, 0.72) 100%), url('${siteData.hero.bgImage}')`,
              }
            : undefined
        }
      >
        <Container style={{ zIndex: 1, position: 'relative' }}>
          <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-2">
            {lang === 'hi' ? t('heroHeadline') : (siteData?.hero?.title || t('heroHeadline'))}
          </motion.h1>

          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.6 }} className="fs-5 mb-4 text-white opacity-90 mx-auto" style={{ maxWidth: '800px', fontWeight: 400 }}>
            {lang === 'hi' ? t('heroSubtitleText') : (siteData?.hero?.subtitle || t('heroSubtitleText'))}
          </motion.p>

          {/* Live DB Counters (never hardcoded) */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25, duration: 0.6 }} className="fs-6 mb-4 fw-medium" style={{ color: '#f8f9fa' }}>
            {loading ? '...' : `${Number(systemStats.totalColleges || 0).toLocaleString()} ${t('collegesLabel')}`}
            <span className="mx-2 text-warning">•</span>
            {loading ? '...' : `${Number(systemStats.totalCourses || 0).toLocaleString()} ${t('coursesLabel')}`}
            <span className="mx-2 text-warning">•</span>
            {loading ? '...' : `${Number(systemStats.totalReviewsCount || 0).toLocaleString()} ${t('reviewsLabel')}`}
            <span className="mx-2 text-warning">•</span>
            {loading ? '...' : `${Number(systemStats.totalExams || exams.length || 0).toLocaleString()} ${t('examsLabel')}`}
          </motion.div>

          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.35 }}>
            <form onSubmit={handleSearch} className="hero-search-wrapper w-100">
              <input
                type="text"
                placeholder={t('heroSearchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn-search-orange">{t('searchBtn')}</button>
            </form>
          </motion.div>
        </Container>
      </section>

      {/* Popular Colleges */}
      <section className="py-5 bg-white">
        <Container>
          <div className="section-title">
            <h2>{t('popularCollegesTitle')}</h2>
            <p>{t('popularCollegesSub')}</p>
          </div>
          <Row className="g-4">
            {loading ? (
              <Col xs={12} className="text-center py-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2 text-muted">Loading featured colleges from database...</p>
              </Col>
            ) : featuredColleges.length > 0 ? (
              featuredColleges.map((college, idx) => (
                <Col md={6} lg={3} key={college.id}>
                  <motion.div variants={fadeInUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} className="h-100">
                    <Card className="custom-card h-100 border-0">
                      <CollegeImg college={college} index={idx} className="card-img-top-custom" style={{ height: '200px' }} />
                      <Card.Body className="d-flex flex-column">
                        <div className="mb-2 d-flex justify-content-between align-items-center">
                          <span className="badge bg-light text-primary text-truncate" style={{ maxWidth: '65%' }}>{college.type}</span>
                          <Badge bg="warning" text="dark"><FaStar className="mb-1 me-1" />{college.rating}</Badge>
                        </div>
                        <div className="d-flex align-items-center mb-2 gap-2">
                          {college.logo && (
                            <img
                              src={college.logo}
                              alt=""
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '4px', border: '1px solid #eee', padding: '1px', backgroundColor: 'white', flexShrink: 0 }}
                            />
                          )}
                          <Card.Title className="fw-bold text-primary mb-0 flex-grow-1 text-truncate" style={{ fontSize: '1rem', lineHeight: '1.25' }} title={college.name}>
                            {college.name}
                          </Card.Title>
                        </div>
                        <Card.Text className="text-muted mb-3 small">
                          <span className="d-inline-flex align-items-center">
                            <FaUniversity className="me-2 text-primary" />
                            <span>{college.location || college.city || college.state}</span>
                          </span>
                        </Card.Text>
                        <Link to={`/colleges/${college.id}`} state={{ college }} className="btn btn-outline-primary rounded-pill w-100 mt-auto">
                          {t('viewDetails')}
                        </Link>
                      </Card.Body>
                    </Card>
                  </motion.div>
                </Col>
              ))
            ) : (
              <Col xs={12} className="text-center py-4 text-muted">
                No published colleges available yet. Add or import colleges via the Admin CRM.
              </Col>
            )}
          </Row>

          <div className="text-center mt-5">
            <Link to="/colleges" className="btn btn-primary-custom">
              {lang === 'hi'
                ? `${t('viewAllColleges')}${systemStats.totalColleges > 0 ? ` (${Number(systemStats.totalColleges).toLocaleString()})` : ''}`
                : `View All ${systemStats.totalColleges > 0 ? Number(systemStats.totalColleges).toLocaleString() : ''} Colleges`}{' '}
              <FaChevronRight />
            </Link>
          </div>
        </Container>
      </section>

      {/* Popular Courses */}
      <section className="py-5 bg-light">
        <Container>
          <div className="section-title">
            <h2>{t('trendingCoursesTitle')}</h2>
            <p>{t('trendingCoursesSub')}</p>
          </div>
          <Row className="g-4">
            {trendingCourses.length > 0 ? (
              trendingCourses.map((course, idx) => (
                <Col md={6} lg={3} key={idx}>
                  <motion.div variants={fadeInUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
                    <Card className="custom-card h-100 p-3 text-center border-0 shadow-sm align-items-center">
                      <div className="p-3 bg-light rounded-circle mb-3" style={{ width: '70px', height: '70px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {course.icon}
                      </div>
                      <Card.Body>
                        <Card.Title className="fw-bold mb-3" style={{ color: 'var(--primary)' }}>{course.title}</Card.Title>
                        <Card.Text className="text-muted small mb-1">Duration: <strong>{course.duration}</strong></Card.Text>
                        <Card.Text className="text-muted small mb-3">Offered by: <strong>{course.collegesCount} Colleges</strong></Card.Text>
                        <Link to={`/colleges?q=${encodeURIComponent(course.title)}`} className="text-decoration-none fw-bold" style={{ color: 'var(--accent-light)' }}>
                          Explore <FaChevronRight />
                        </Link>
                      </Card.Body>
                    </Card>
                  </motion.div>
                </Col>
              ))
            ) : (
              <Col><p className="text-muted text-center pt-3">Loading live courses from database...</p></Col>
            )}
          </Row>
        </Container>
      </section>

      {/* Upcoming Exams & Admission Updates */}
      <section className="py-5 bg-white">
        <Container>
          <Row className="g-4">
            <Col lg={6}>
              <div className="mb-4">
                <h3 className="fw-bold text-primary border-bottom pb-3 border-2 border-primary" style={{ display: 'inline-block' }}>{t('upcomingExamsTitle')}</h3>
              </div>
              <Row className="gy-3">
                {loading ? (
                  <Col xs={12} className="text-center py-4">
                    <Spinner animation="border" variant="primary" size="sm" />
                    <span className="ms-2 text-muted small">Loading exams...</span>
                  </Col>
                ) : exams.length > 0 ? (
                  exams.slice(0, 4).map((exam) => (
                    <Col sm={12} key={exam.id || exam.slug}>
                      <motion.div variants={fadeInUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                        <div className="d-flex align-items-center bg-light p-3 rounded-3 shadow-sm border-start border-4 border-primary">
                          <div className="bg-white rounded p-3 text-center shadow-sm me-4" style={{ minWidth: '95px' }}>
                            {(() => {
                              const parts = (exam.date || '').split(' ');
                              return (
                                <>
                                  <div className="fs-6 fw-bold text-primary">{parts[0] || 'TBA'}</div>
                                  <div className="fs-5 fw-bold">{(parts[1] || '').replace(',', '')}</div>
                                </>
                              );
                            })()}
                          </div>
                          <div className="flex-grow-1">
                            <h5 className="mb-1 fw-bold text-primary">{exam.name}</h5>
                            <div className="text-muted small"><Badge bg="secondary" className="me-2">{exam.stream || exam.tag}</Badge>{exam.level} Level</div>
                          </div>
                          <Link to="/exams" className="btn btn-sm btn-outline-primary rounded-pill">Info</Link>
                        </div>
                      </motion.div>
                    </Col>
                  ))
                ) : (
                  <p className="text-muted">No exams found in database.</p>
                )}
              </Row>
              <div className="mt-4"><Link to="/exams" className="text-decoration-none fw-bold" style={{ color: 'var(--accent-gold)' }}>See all exams <FaChevronRight /></Link></div>
            </Col>

            <Col lg={6}>
              <div className="mb-4">
                <h3 className="fw-bold text-primary border-bottom pb-3 border-2 border-warning" style={{ display: 'inline-block' }}>{t('needGuidanceTitle')}</h3>
              </div>
              <Card className="border-0 shadow-sm bg-light">
                <Card.Body className="p-4">
                  <h5 className="fw-bold text-primary mb-2">Direct Counseling & College Comparisons</h5>
                  <p className="text-muted small mb-4">
                    Compare placements, fee structures, and cutoffs side-by-side or request a callback directly from our verified counselors.
                  </p>
                  <div className="d-flex flex-wrap gap-2">
                    <Link to="/compare" className="btn btn-primary rounded-pill px-4">{t('compareColleges')}</Link>
                    <Link to="/contact" className="btn btn-outline-primary rounded-pill px-4">{t('requestCallback')}</Link>
                    <Link to="/rankings" className="btn btn-warning rounded-pill px-4 text-dark fw-semibold">{t('viewRankings')}</Link>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </section>

      {/* CTA Section */}
      <section className="py-5" style={{ background: 'var(--accent-light)', color: '#fff' }}>
        <Container className="text-center py-4">
          <h2 className="fw-bold text-white mb-3">{siteData?.cta?.title || 'Confused About Your Career Path?'}</h2>
          <p className="fs-5 mb-4">{siteData?.cta?.subtitle || 'Explore curated streams, compare institutions, or connect with our counseling team.'}</p>
          <Link to={siteData?.cta?.buttonLink || '/career'} className="btn btn-accent-custom btn-lg shadow">
            {siteData?.cta?.buttonText || 'Start Career Guidance Test'}
          </Link>
        </Container>
      </section>
    </div>
  );
};

export default Home;
