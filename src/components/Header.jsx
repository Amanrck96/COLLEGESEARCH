import React, { useState, useContext, useEffect, useRef } from 'react';
import { Navbar, Nav, Container, Form, Button, InputGroup, Row, Col, Badge } from 'react-bootstrap';
import { Link, useNavigate, useLocation } from 'react-router-dom';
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
  const location = useLocation();
  const wrapperRef = useRef(null);
  const lockMenuIdRef = useRef(null);

  const [headerSearch, setHeaderSearch] = useState('');
  const [openMenu, setOpenMenu] = useState(null); // { key, routeKey }
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const currentRouteKey = `${location.pathname}${location.search}`;
  const activeMenuKey = openMenu && openMenu.routeKey === currentRouteKey ? openMenu.key : null;

  const [activeTabs, setActiveTabs] = useState({
    mba: mbaTabs[0] || '',
    engineering: engTabs[0] || '',
    medical: medTabs[0] || '',
    design: desTabs[0] || '',
    more: moreTabs[0] || '',
    studyAbroad: studyTabs[0] || '',
    counseling: counselingTabs[0] || '',
    online: onlineTabs[0] || '',
  });

  // Close open menu on Escape key, browser Back/Forward, or clicking outside header
  useEffect(() => {
    const handlePop = () => {
      setOpenMenu(null);
      setMobileNavOpen(false);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    if (!activeMenuKey && !mobileNavOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileNavOpen(false);
      }
    };
    const handlePointerDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpenMenu(null);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [activeMenuKey, mobileNavOpen]);

  const closeMenusOnAction = (menuKey = '__all__') => {
    lockMenuIdRef.current = menuKey;
    setOpenMenu(null);
    setMobileNavOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const setActiveSubTab = (menuKey, tab) => {
    setActiveTabs((prev) => ({ ...prev, [menuKey]: tab }));
  };

  const menus = [
    { key: 'mba', label: 'MBA', to: '/colleges', ariaLabel: 'MBA streams', tabs: mbaTabs, section: navData.mba },
    { key: 'engineering', label: 'ENGINEERING', to: '/colleges', ariaLabel: 'Engineering streams', tabs: engTabs, section: navData.engineering },
    { key: 'medical', label: 'MEDICAL', to: '/colleges', ariaLabel: 'Medical streams', tabs: medTabs, section: navData.medical },
    { key: 'design', label: 'DESIGN', to: '/colleges', ariaLabel: 'Design streams', tabs: desTabs, section: navData.design },
    { key: 'more', label: 'MORE', to: '/rankings', ariaLabel: 'More streams', tabs: moreTabs, section: navData.more },
    { key: 'studyAbroad', label: 'STUDY ABROAD', to: '/study-abroad', ariaLabel: 'Study Abroad streams', tabs: studyTabs, section: navData.studyAbroad },
    { key: 'counseling', label: 'COUNSELING', to: '/career', ariaLabel: 'Counseling services', tabs: counselingTabs, section: navData.counseling, showNewBadgeOn: 'My Recommendations' },
    { key: 'online', label: 'ONLINE', to: '/courses', ariaLabel: 'Online Courses categories', tabs: onlineTabs, section: navData.online },
  ];

  return (
    <div
      ref={wrapperRef}
      className="custom-header-wrapper"
      onMouseLeave={() => {
        lockMenuIdRef.current = null;
        setOpenMenu(null);
      }}
    >
      {siteData?.announcement?.show && siteData?.announcement?.text && (
        <div
          className="text-center py-1 px-3 small fw-semibold"
          style={{ backgroundColor: '#f26822', color: '#fff', fontSize: '0.82rem' }}
        >
          <Link
            to={siteData.announcement.link || '/admissions'}
            className="text-white text-decoration-none"
            onClick={() => closeMenusOnAction('__announcement__')}
          >
            {siteData.announcement.text} <span className="ms-1 text-decoration-underline">View</span>
          </Link>
        </div>
      )}

      {/* Top Search Tier */}
      <div className="search-tier d-none d-xl-block">
        <Container fluid className="px-4 px-xxl-5 d-flex align-items-center">
          <Link
            to="/"
            className="text-white text-decoration-none fw-bold fs-4 me-5"
            style={{ letterSpacing: '1px' }}
            onClick={() => closeMenusOnAction('__brand__')}
          >
            <span style={{ color: 'var(--white)' }}>{siteData?.brand?.primary || 'thecollege'}</span>
            <span style={{ color: '#f26822' }}>{siteData?.brand?.accent || 'compass'}</span>
          </Link>

          <div className="flex-grow-1 ms-4 me-4">
            <Form
              className="d-flex mx-auto"
              style={{ maxWidth: '720px' }}
              onSubmit={(e) => {
                e.preventDefault();
                closeMenusOnAction('__search__');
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
      <Navbar
        expand="xl"
        variant="dark"
        expanded={mobileNavOpen}
        onToggle={(next) => setMobileNavOpen(next)}
        className="custom-navbar position-relative"
      >
        <Container fluid className="px-3 px-xl-4 px-xxl-5 position-relative">
          <Navbar.Brand
            as={Link}
            to="/"
            className="d-xl-none fw-bold text-white py-2"
            onClick={() => closeMenusOnAction('__brand__')}
          >
            {siteData?.brand?.primary || 'thecollege'}<span style={{ color: '#f26822' }}>{siteData?.brand?.accent || 'compass'}</span>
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
          <Navbar.Toggle aria-controls="main-navbar" className="border-0 shadow-none" />
          <Navbar.Collapse id="main-navbar" className="navbar-collapse-custom">
            <Form
              className="d-xl-none my-2"
              onSubmit={(e) => {
                e.preventDefault();
                closeMenusOnAction('__mobile_search__');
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
              {menus.map((menu) => {
                const isOpen = activeMenuKey === menu.key;
                const currentSubTab = activeTabs[menu.key] || menu.tabs[0] || '';
                const columns = menu.section?.[currentSubTab];

                return (
                  <div
                    key={menu.key}
                    className={`nav-item ${isOpen ? 'mega-open' : ''}`}
                    onMouseEnter={() => {
                      if (window.innerWidth < 1200) return;
                      if (lockMenuIdRef.current === menu.key) return;
                      lockMenuIdRef.current = null;
                      setOpenMenu({ key: menu.key, routeKey: currentRouteKey });
                    }}
                    onMouseLeave={() => {
                      if (window.innerWidth < 1200) return;
                      if (lockMenuIdRef.current === menu.key) {
                        lockMenuIdRef.current = null;
                      }
                      setOpenMenu((prev) => (prev?.key === menu.key ? null : prev));
                    }}
                  >
                    <Nav.Link
                      as={Link}
                      to={menu.to}
                      className="fw-semibold"
                      aria-expanded={isOpen}
                      onClick={(e) => {
                        if (window.innerWidth < 1200) {
                          e.preventDefault();
                          setOpenMenu((prev) =>
                            prev?.key === menu.key ? null : { key: menu.key, routeKey: currentRouteKey }
                          );
                          return;
                        }
                        closeMenusOnAction(menu.key);
                      }}
                    >
                      {menu.label} <span className="nav-chevron" aria-hidden="true">▼</span>
                    </Nav.Link>

                    <div className="mega-menu-wrapper text-start">
                      <div className="mega-sidebar" role="tablist" aria-label={menu.ariaLabel}>
                        {menu.tabs.map((tab) => {
                          const isTabActive = currentSubTab === tab;
                          return (
                            <div
                              key={tab}
                              role="tab"
                              aria-selected={isTabActive}
                              tabIndex={0}
                              className={`mega-sidebar-item ${isTabActive ? 'active' : ''}`}
                              onMouseEnter={() => setActiveSubTab(menu.key, tab)}
                              onFocus={() => setActiveSubTab(menu.key, tab)}
                              onClick={() => setActiveSubTab(menu.key, tab)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setActiveSubTab(menu.key, tab);
                                }
                              }}
                            >
                              <div>
                                {tab}
                                {menu.showNewBadgeOn && tab === menu.showNewBadgeOn && (
                                  <span className="badge bg-primary ms-2 rounded-0" style={{ fontSize: '9px', padding: '3px 5px' }}>
                                    NEW
                                  </span>
                                )}
                              </div>
                              <FaAngleRight className={isTabActive ? 'text-primary' : 'text-muted opacity-50'} />
                            </div>
                          );
                        })}
                      </div>

                      <div className="mega-content">
                        {columns ? (
                          <Row className="gx-5">
                            {columns.map((col, idx) => (
                              <Col key={idx} md={col.colClass ? parseInt(col.colClass.split('-')[2], 10) : 6}>
                                {col.title && <div className="mega-title mt-2">{col.title}</div>}
                                {col.links.map((link, lidx) => (
                                  <Link
                                    key={lidx}
                                    to={link.url}
                                    className={`mega-link ${link.isMore ? 'text-primary mt-3' : ''}`}
                                    onClick={() => closeMenusOnAction(menu.key)}
                                  >
                                    {link.title} {link.isMore && <FaAngleRight />}
                                  </Link>
                                ))}
                              </Col>
                            ))}
                          </Row>
                        ) : (
                          <div className="text-muted">Explore {currentSubTab} Information</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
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
                    onClick={() => closeMenusOnAction('__student__')}
                  >
                    <FaUserGraduate />
                    <span className="text-truncate" style={{ maxWidth: '110px' }}>{student.name}</span>
                    <Badge bg="primary">{student.studentCode}</Badge>
                  </Button>
                  <Button
                    variant="outline-light"
                    size="sm"
                    className="nav-action-btn"
                    onClick={() => {
                      closeMenusOnAction('__student_logout__');
                      logoutStudent();
                    }}
                  >
                    {t('logout')}
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/student/login"
                    className="nav-link nav-action-link px-2"
                    onClick={() => closeMenusOnAction('__student_login__')}
                  >
                    {t('studentLogin')}
                  </Link>
                  <Button
                    as={Link}
                    to="/student/register"
                    size="sm"
                    variant="outline-warning"
                    className="nav-action-btn text-warning"
                    onClick={() => closeMenusOnAction('__student_reg__')}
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
                    onClick={() => closeMenusOnAction('__admin__')}
                  >
                    <FaCog />
                    <span>{t('adminCrm')}</span>
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    className="nav-action-btn border-0 shadow-sm"
                    onClick={() => {
                      closeMenusOnAction('__admin_logout__');
                      handleLogout();
                    }}
                  >
                    <FaSignOutAlt />
                    <span>{t('logout')}</span>
                  </Button>
                </>
              ) : (
                <Link
                  to="/admin"
                  className="nav-link nav-action-link px-2 opacity-75"
                  onClick={() => closeMenusOnAction('__admin_login__')}
                >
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
