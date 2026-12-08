import React, { useState, useContext } from 'react';
import { Navbar, Nav, Container, Form, Button, InputGroup, Row, Col, Badge } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FaAngleRight, FaGlobeAsia, FaUserGraduate, FaCog, FaSignOutAlt, FaSearch } from 'react-icons/fa';
import { SiteContext } from '../contexts/SiteContext';
import { AuthContext } from '../contexts/AuthContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useTranslation } from '../utils/i18n';
import { navData } from '../data/navData';

const Header = () => {
  const { siteData } = useContext(SiteContext);
  const { mbaTabs, engTabs, medTabs, desTabs, moreTabs, studyTabs, counselingTabs, onlineTabs } = siteData.header;

  const { currentUser, handleLogout } = useContext(AuthContext);
  const { student, logoutStudent, trackActivity } = useContext(StudentAuthContext);
  const { t, lang, toggleLang } = useTranslation();
  const navigate = useNavigate();
  const [headerSearch, setHeaderSearch] = useState('');

  const [activeMbaTab, setActiveMbaTab] = useState(mbaTabs[0] || '');
  const [activeEngTab, setActiveEngTab] = useState(engTabs[0] || '');
  const [activeMedTab, setActiveMedTab] = useState(medTabs[0] || '');
  const [activeDesTab, setActiveDesTab] = useState(desTabs[0] || '');
  const [activeMoreTab, setActiveMoreTab] = useState(moreTabs[0] || '');
  const [activeStudyTab, setActiveStudyTab] = useState(studyTabs[0] || '');
  const [activeCounselingTab, setActiveCounselingTab] = useState(counselingTabs[0] || '');
  const [activeOnlineTab, setActiveOnlineTab] = useState(onlineTabs[0] || '');

  return (
    <div className="custom-header-wrapper">
      {siteData?.announcement?.show && siteData?.announcement?.text && (
        <div
          className="text-center py-1 px-3 small fw-semibold"
          style={{ backgroundColor: '#f26822', color: '#fff', fontSize: '0.82rem' }}
        >
          <Link to={siteData.announcement.link || '/admissions'} className="text-white text-decoration-none">
            {siteData.announcement.text} <span className="ms-1 text-decoration-underline">View</span>
          </Link>
        </div>
      )}
      {/* Top Search Tier */}
      <div className="search-tier d-none d-xl-block">
        <Container fluid className="px-4 px-xxl-5 d-flex align-items-center">
          <Link to="/" className="text-white text-decoration-none fw-bold fs-4 me-5" style={{letterSpacing: '1px'}}>
            <span style={{color: 'var(--white)'}}>{siteData?.brand?.primary || 'thecollege'}</span>
            <span style={{color: '#f26822'}}>{siteData?.brand?.accent || 'compass'}</span>
          </Link>

          <div className="flex-grow-1 ms-4 me-4">
            <Form
              className="d-flex mx-auto"
              style={{ maxWidth: '720px' }}
              onSubmit={(e) => {
                e.preventDefault();
                if (headerSearch.trim() && student) {
                  trackActivity('SEARCH', {
                    pagePath: '/colleges',
                    metadata: { q: headerSearch.trim(), filters: {}, source: 'header' },
                  });
                }
                navigate(headerSearch.trim() ? `/colleges?q=${encodeURIComponent(headerSearch.trim())}` : '/colleges');
              }}
            >
              <InputGroup>
                <Form.Control
                  name="q"
                  type="search"
                  placeholder={t('searchPlaceholderHeader')}
                  className="border-0 rounded-0"
                  style={{ boxShadow: 'none', padding: '12px 20px' }}
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                />
                <Button type="submit" className="btn-search-orange rounded-0" style={{ padding: '0 32px' }}>
                  {t('searchBtn')}
                </Button>
              </InputGroup>
            </Form>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Button
              size="sm"
              variant="outline-light"
              data-testid="lang-toggle"
              className="rounded-pill px-3 fw-bold"
              onClick={toggleLang}
              title="Switch English / Hindi"
            >
              <FaGlobeAsia className="me-1" /> {lang === 'en' ? 'हिंदी' : 'EN'}
            </Button>
          </div>
        </Container>
      </div>

      {/* Bottom Nav Tier with Mega Menus */}
      <Navbar expand="xl" variant="dark" className="custom-navbar position-relative">
        <Container fluid className="px-3 px-xl-4 px-xxl-5 position-relative">
          <Navbar.Brand as={Link} to="/" className="d-xl-none fw-bold text-white py-2">
            {siteData?.brand?.primary || 'thecollege'}<span style={{color: '#f26822'}}>{siteData?.brand?.accent || 'compass'}</span>
          </Navbar.Brand>
          <div className="d-flex d-xl-none align-items-center gap-2 ms-auto me-2">
            <Button
              size="sm"
              variant="outline-light"
              className="rounded-pill px-2 fw-bold"
              style={{ fontSize: '11px' }}
              onClick={toggleLang}
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </Button>
          </div>
          <Navbar.Toggle aria-controls="main-navbar" className="border-0 shadow-none"/>
          <Navbar.Collapse id="main-navbar" className="navbar-collapse-custom">
            <Form
              className="d-xl-none my-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (headerSearch.trim() && student) {
                  trackActivity('SEARCH', {
                    pagePath: '/colleges',
                    metadata: { q: headerSearch.trim(), filters: {}, source: 'header-mobile' },
                  });
                }
                navigate(headerSearch.trim() ? `/colleges?q=${encodeURIComponent(headerSearch.trim())}` : '/colleges');
              }}
            >
              <InputGroup size="sm">
                <Form.Control
                  type="search"
                  placeholder={t('searchPlaceholderHeader')}
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                />
                <Button type="submit" className="btn-search-orange">
                  <FaSearch />
                </Button>
              </InputGroup>
            </Form>
            <Nav className="me-auto align-items-xl-center flex-xl-nowrap">
              
              {/* MBA MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/colleges" className="fw-semibold">MBA <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="MBA streams">
                    {mbaTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeMbaTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeMbaTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveMbaTab(tab)}
                        onFocus={() => setActiveMbaTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveMbaTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeMbaTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.mba[activeMbaTab] ? (
                       <Row className="gx-5">
                         {navData.mba[activeMbaTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeMbaTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* ENGINEERING MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/colleges" className="fw-semibold">ENGINEERING <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Engineering streams">
                    {engTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeEngTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeEngTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveEngTab(tab)}
                        onFocus={() => setActiveEngTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveEngTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeEngTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.engineering && navData.engineering[activeEngTab] ? (
                       <Row className="gx-5">
                         {navData.engineering[activeEngTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeEngTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* MEDICAL MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/colleges" className="fw-semibold">MEDICAL <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Medical streams">
                    {medTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeMedTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeMedTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveMedTab(tab)}
                        onFocus={() => setActiveMedTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveMedTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeMedTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.medical && navData.medical[activeMedTab] ? (
                       <Row className="gx-5">
                         {navData.medical[activeMedTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeMedTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* DESIGN MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/colleges" className="fw-semibold">DESIGN <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Design streams">
                    {desTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeDesTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeDesTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveDesTab(tab)}
                        onFocus={() => setActiveDesTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveDesTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeDesTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.design && navData.design[activeDesTab] ? (
                       <Row className="gx-5">
                         {navData.design[activeDesTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeDesTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* MORE MEGA MENU (Sarkari) */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/rankings" className="fw-semibold">MORE <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="More streams">
                    {moreTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeMoreTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeMoreTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveMoreTab(tab)}
                        onFocus={() => setActiveMoreTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveMoreTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeMoreTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.more && navData.more[activeMoreTab] ? (
                       <Row className="gx-5">
                         {navData.more[activeMoreTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeMoreTab} Information</div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* STUDY ABROAD MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/study-abroad" className="fw-semibold">STUDY ABROAD <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Study Abroad streams">
                    {studyTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeStudyTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeStudyTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveStudyTab(tab)}
                        onFocus={() => setActiveStudyTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveStudyTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeStudyTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.studyAbroad && navData.studyAbroad[activeStudyTab] ? (
                       <Row className="gx-5">
                         {navData.studyAbroad[activeStudyTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeStudyTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* COUNSELING MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/career" className="fw-semibold">COUNSELING <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Counseling services">
                    {counselingTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeCounselingTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeCounselingTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveCounselingTab(tab)}
                        onFocus={() => setActiveCounselingTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveCounselingTab(tab); }}
                      >
                        <div>
                          {tab} 
                          {tab === 'My Recommendations' && <span className="badge bg-primary ms-2 rounded-0" style={{fontSize: '9px', padding: '3px 5px'}}>NEW</span>}
                        </div>
                        <FaAngleRight className={activeCounselingTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.counseling && navData.counseling[activeCounselingTab] ? (
                       <Row className="gx-5">
                         {navData.counseling[activeCounselingTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeCounselingTab} Information</div>
                    )}
                  </div>
                </div>
              </div>

              {/* ONLINE COURSES MEGA MENU */}
              <div className="nav-item">
                <Nav.Link as={Link} to="/courses" className="fw-semibold">ONLINE <span className="nav-chevron" aria-hidden="true">▼</span></Nav.Link>
                <div className="mega-menu-wrapper text-start">
                  <div className="mega-sidebar" role="tablist" aria-label="Online Courses categories">
                    {onlineTabs.map(tab => (
                      <div 
                        key={tab}
                        role="tab"
                        aria-selected={activeOnlineTab === tab}
                        tabIndex={0}
                        className={`mega-sidebar-item ${activeOnlineTab === tab ? 'active' : ''}`}
                        onMouseEnter={() => setActiveOnlineTab(tab)}
                        onFocus={() => setActiveOnlineTab(tab)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveOnlineTab(tab); }}
                      >
                        {tab} <FaAngleRight className={activeOnlineTab === tab ? 'text-primary' : 'text-muted opacity-50'}/>
                      </div>
                    ))}
                  </div>
                  <div className="mega-content">
                    {navData.online && navData.online[activeOnlineTab] ? (
                       <Row className="gx-5">
                         {navData.online[activeOnlineTab].map((col, idx) => (
                           <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2]) : 6}>
                             {col.title && <div className="mega-title mt-2">{col.title}</div>}
                             {col.links.map((link, lidx) => (
                               <Link key={lidx} to={link.url} className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}>
                                 {link.title} {link.isMore && <FaAngleRight/>}
                               </Link>
                             ))}
                           </Col>
                         ))}
                       </Row>
                    ) : (
                      <div className="text-muted">Explore {activeOnlineTab} Information</div>
                    )}
                  </div>
                </div>
              </div>
            </Nav>
            
            <Nav className="ms-auto align-items-xl-center gap-2 flex-xl-nowrap py-2 py-xl-0">
              {student ? (
                <>
                  <Button
                    as={Link}
                    to="/student/dashboard"
                    size="sm"
                    variant="light"
                    className="nav-action-btn text-primary shadow-sm"
                  >
                    <FaUserGraduate />
                    <span className="text-truncate" style={{ maxWidth: '110px' }}>{student.name}</span>
                    <Badge bg="primary">{student.studentCode}</Badge>
                  </Button>
                  <Button
                    variant="outline-light"
                    size="sm"
                    className="nav-action-btn"
                    onClick={logoutStudent}
                  >
                    {t('logout')}
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/student/login" className="nav-link nav-action-link px-2">
                    {t('studentLogin')}
                  </Link>
                  <Button
                    as={Link}
                    to="/student/register"
                    size="sm"
                    variant="outline-warning"
                    className="nav-action-btn text-warning"
                  >
                    {t('studentRegister')}
                  </Button>
                </>
              )}

              {currentUser ? (
                <>
                  <span
                    className="text-white small d-none d-xxl-inline-flex align-items-center gap-1 text-nowrap px-2 py-1 rounded-pill"
                    style={{ backgroundColor: 'rgba(255,255,255,0.12)', fontSize: '11px' }}
                  >
                    <strong>{currentUser.name}</strong>
                    <Badge bg="warning" text="dark">{currentUser.role.toUpperCase()}</Badge>
                  </span>
                  <Button
                    as={Link}
                    to="/admin"
                    size="sm"
                    variant="warning"
                    className="nav-action-btn shadow-sm"
                  >
                    <FaCog />
                    <span>{t('adminCrm')}</span>
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    className="nav-action-btn border-0 shadow-sm"
                    onClick={handleLogout}
                  >
                    <FaSignOutAlt />
                    <span>{t('logout')}</span>
                  </Button>
                </>
              ) : (
                <Link to="/admin" className="nav-link nav-action-link px-2 opacity-75">
                  {t('adminCrmLogin')}
                </Link>
              )}
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </div>
  );
};

export default Header;
