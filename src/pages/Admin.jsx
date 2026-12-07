import React, { useState, useContext, useEffect, useCallback } from 'react';
import { Container, Row, Col, Card, Form, Button, Badge, Alert, Nav, Spinner, Table } from 'react-bootstrap';
import { FaUserShield, FaSignOutAlt, FaExternalLinkAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import { CollegeContext } from '../contexts/CollegeContext';
import { SiteContext } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';

import DashboardTab from '../components/admin/DashboardTab';
import LeadsTab from '../components/admin/LeadsTab';
import StudentsTab from '../components/admin/StudentsTab';
import CollegesTab from '../components/admin/CollegesTab';
import ExcelSyncTab from '../components/admin/ExcelSyncTab';
import ContentCmsTab from '../components/admin/ContentCmsTab';
import { ReviewsModerationTab, ExamsManagerTab, SystemSettingsTab } from '../components/admin/ReviewsExamsTab';

const Admin = () => {
  const { currentUser, authLoading, handleLogin, handleLogout, hasRole } = useContext(AuthContext);
  const { systemStats, refreshStats, buildFetchOpts, uploadImage } = useContext(CollegeContext);
  const { refreshSiteConfig } = useContext(SiteContext);
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [auditLogs, setAuditLogs] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const loadAuditLogs = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await fetch('/api/audit-logs?limit=120', buildFetchOpts());
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } catch {
      // ignore transient
    }
  }, [currentUser, buildFetchOpts]);

  const refreshAllAdminData = useCallback(async () => {
    await Promise.all([refreshStats(), loadAuditLogs()]);
  }, [refreshStats, loadAuditLogs]);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    Promise.all([
      refreshStats(),
      fetch('/api/audit-logs?limit=120', buildFetchOpts())
        .then((r) => (r.ok ? r.json() : { logs: [] }))
        .catch(() => ({ logs: [] })),
    ]).then(([, logsData]) => {
      if (active) setAuditLogs(logsData?.logs || []);
    });
    return () => { active = false; };
  }, [currentUser, refreshStats, buildFetchOpts]);

  const onLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    const res = await handleLogin(email, password);
    setLoggingIn(false);
    if (!res.success) {
      setLoginError(res.message || 'Invalid staff credentials');
    } else {
      showToast(`Signed in to CRM as ${res.user.name} (${res.user.role})`, 'success');
    }
  };

  if (authLoading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" variant="primary" />
        <p className="text-muted mt-2">Verifying Admin CRM session...</p>
      </Container>
    );
  }

  if (!currentUser) {
    return (
      <Container className="py-5">
        <Card className="p-4 p-md-5 mx-auto border-0 shadow" style={{ maxWidth: '460px', borderRadius: '16px' }}>
          <div className="text-center mb-4">
            <div className="d-inline-flex p-3 rounded-circle bg-primary bg-opacity-10 text-primary mb-3">
              <FaUserShield size={36} />
            </div>
            <h3 className="fw-bold text-dark mb-1">Admin CRM Login</h3>
            <p className="text-muted small">JWT-protected database administration portal</p>
          </div>

          {loginError && <Alert variant="danger" className="py-2 small text-center">{loginError}</Alert>}

          <Form onSubmit={onLoginSubmit}>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold text-muted">Staff Email</Form.Label>
              <Form.Control
                type="email"
                required
                placeholder="admin@thecollegecompass.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Form.Group>
            <Form.Group className="mb-4">
              <Form.Label className="small fw-semibold text-muted">Password</Form.Label>
              <Form.Control
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Form.Group>
            <Button type="submit" variant="primary" className="btn-primary-custom w-100 rounded-pill py-2 fw-bold" disabled={loggingIn}>
              {loggingIn ? 'Signing in...' : 'Sign In to Admin CRM'}
            </Button>
          </Form>

          <div className="text-center mt-4">
            <Link to="/" className="small text-muted text-decoration-none">← Return to Public Website</Link>
          </div>
        </Card>
      </Container>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      {/* Top CRM Banner */}
      <div className="bg-white border-bottom px-4 py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h4 className="fw-bold mb-0 text-primary d-flex align-items-center">
              <FaUserShield className="me-2 text-warning" /> CollegeCompass Admin CRM
            </h4>
            <Badge bg="dark" pill>{currentUser.role}</Badge>
          </div>
          <div className="text-muted small">
            Signed in as <strong>{currentUser.name}</strong> ({currentUser.email}) • PostgreSQL Single Source of Truth
          </div>
        </div>
        <div className="d-flex gap-2">
          <Button as={Link} to="/" size="sm" variant="outline-primary" className="rounded-pill px-3">
            <FaExternalLinkAlt className="me-1" /> Live Website
          </Button>
          <Button size="sm" variant="outline-danger" className="rounded-pill px-3" onClick={handleLogout}>
            <FaSignOutAlt className="me-1" /> Logout
          </Button>
        </div>
      </div>

      <Row className="g-0">
        {/* Sidebar */}
        <Col md={2} className="bg-white border-end" style={{ minHeight: 'calc(100vh - 75px)' }}>
          <div className="p-3">
            <Nav className="flex-column nav-pills gap-1">
              {[
                { id: 'dashboard', label: '📊 Dashboard' },
                { id: 'students', label: `🎓 Students (${systemStats.totalStudents ?? 0})` },
                { id: 'leads', label: `📩 Leads (${systemStats.totalLeads ?? 0})` },
                { id: 'colleges', label: `🏫 Colleges (${systemStats.totalColleges ?? 0})` },
                { id: 'excel', label: '📁 Excel & Auto Sync' },
                { id: 'reviews', label: `⭐ Reviews (${systemStats.reviewsPending ?? 0})` },
                { id: 'exams', label: `📝 Exams (${systemStats.totalExams ?? 0})` },
                { id: 'cms', label: '🗞️ News & Scholarships' },
                { id: 'logs', label: '📜 Audit Logs' },
                { id: 'settings', label: '⚙️ Settings & Staff' },
              ].map((t) => (
                <Nav.Link
                  key={t.id}
                  style={{ cursor: 'pointer' }}
                  className={`py-2 px-3 rounded-pill small fw-semibold ${activeTab === t.id ? 'active' : 'text-secondary'}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  {t.label}
                </Nav.Link>
              ))}
            </Nav>
          </div>
        </Col>

        {/* Active Workspace */}
        <Col md={10} className="p-4">
          {activeTab === 'dashboard' && (
            <DashboardTab
              stats={systemStats}
              auditLogs={auditLogs}
              onRefresh={refreshAllAdminData}
              onSwitchTab={setActiveTab}
            />
          )}

          {activeTab === 'students' && (
            <StudentsTab
              buildFetchOpts={buildFetchOpts}
              canEdit={hasRole('OPERATOR')}
              canDelete={hasRole('ADMIN')}
              showToast={showToast}
              onMutated={refreshAllAdminData}
            />
          )}

          {activeTab === 'leads' && (
            <LeadsTab
              buildFetchOpts={buildFetchOpts}
              canEdit={hasRole('OPERATOR')}
              canDelete={hasRole('ADMIN')}
              showToast={showToast}
              onMutated={refreshAllAdminData}
            />
          )}

          {activeTab === 'colleges' && (
            <CollegesTab
              canEdit={hasRole('OPERATOR')}
              canDelete={hasRole('ADMIN')}
              showToast={showToast}
              onMutated={refreshAllAdminData}
            />
          )}

          {activeTab === 'excel' && (
            <ExcelSyncTab
              buildFetchOpts={buildFetchOpts}
              canSync={hasRole('ADMIN')}
              showToast={showToast}
              onMutated={refreshAllAdminData}
            />
          )}

          {activeTab === 'reviews' && (
            <ReviewsModerationTab
              buildFetchOpts={buildFetchOpts}
              canModerate={hasRole('OPERATOR')}
              showToast={showToast}
              onMutated={refreshAllAdminData}
            />
          )}

          {activeTab === 'exams' && (
            <ExamsManagerTab
              buildFetchOpts={buildFetchOpts}
              canEdit={hasRole('OPERATOR')}
              canDelete={hasRole('ADMIN')}
              showToast={showToast}
            />
          )}

          {activeTab === 'cms' && (
            <ContentCmsTab
              buildFetchOpts={buildFetchOpts}
              canEdit={hasRole('ADMIN')}
              showToast={showToast}
              stats={systemStats}
              uploadImage={uploadImage}
              onSaved={() => { refreshAllAdminData(); refreshSiteConfig(); }}
            />
          )}

          {activeTab === 'logs' && (
            <Card className="border-0 shadow-sm p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold text-primary mb-0">System Audit Logs</h5>
                <Button size="sm" variant="outline-secondary" onClick={loadAuditLogs}>Refresh</Button>
              </div>
              <div className="table-responsive" style={{ maxHeight: '600px', overflowY: 'auto' }}>
                <Table hover size="sm" className="small mb-0">
                  <thead className="table-light sticky-top">
                    <tr><th>Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Details</th></tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="text-muted text-nowrap">{l.timestamp}</td>
                        <td className="fw-semibold">{l.user}</td>
                        <td><Badge bg="light" text="dark" className="border">{l.role}</Badge></td>
                        <td><Badge bg="primary">{l.action}</Badge></td>
                        <td>{l.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Card>
          )}

          {activeTab === 'settings' && (
            <SystemSettingsTab
              buildFetchOpts={buildFetchOpts}
              isSuperAdmin={hasRole('SUPERADMIN')}
              isAdmin={hasRole('ADMIN')}
              currentUser={currentUser}
              uploadImage={uploadImage}
              showToast={showToast}
              stats={systemStats}
              onSaved={() => { refreshAllAdminData(); refreshSiteConfig(); }}
            />
          )}
        </Col>
      </Row>
    </div>
  );
};

export default Admin;
