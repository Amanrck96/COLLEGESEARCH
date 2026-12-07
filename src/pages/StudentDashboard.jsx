import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Container, Row, Col, Card, Badge, Button, Nav, Table, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaUserGraduate, FaBookmark, FaHistory, FaSearch, FaEnvelopeOpenText, FaTrash, FaSignOutAlt,
} from 'react-icons/fa';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';
import CollegeImg from '../components/CollegeImg';

const LEAD_BADGE = {
  New: 'primary',
  Contacted: 'info',
  Interested: 'warning',
  Closed: 'success',
};

const StudentDashboard = () => {
  const {
    student,
    studentLoading,
    fetchStudentDashboard,
    updateStudentProfile,
    toggleSaveCollege,
    logoutStudent,
  } = useContext(StudentAuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('leads');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', targetCourse: '', preferredCity: '', preferredState: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetchStudentDashboard();
      setData(res);
      setProfileForm({
        name: res.profile?.name || '',
        phone: res.profile?.phone || '',
        targetCourse: res.profile?.targetCourse || '',
        preferredCity: res.profile?.preferredCity || '',
        preferredState: res.profile?.preferredState || '',
      });
    } catch (err) {
      showToast(err.message || 'Could not load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [student, fetchStudentDashboard, showToast]);

  useEffect(() => {
    if (!studentLoading && !student) {
      navigate('/student/login');
    } else if (student) {
      loadDashboard();
    }
  }, [student, studentLoading, navigate, loadDashboard]);

  const handleUnsave = async (college) => {
    await toggleSaveCollege(college);
    showToast(`Removed ${college.name} from saved list`, 'info');
    loadDashboard();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateStudentProfile(profileForm);
      showToast('Profile preferences updated!', 'success');
      loadDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  if (studentLoading || (!student && !loading)) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" variant="primary" />
        <p className="text-muted mt-2">Loading Student Portal...</p>
      </Container>
    );
  }

  const profile = data?.profile || student;
  const savedColleges = data?.savedColleges || [];
  const viewedColleges = data?.viewedColleges || [];
  const searchHistory = data?.searchHistory || [];
  const leads = data?.leads || [];

  return (
    <div className="py-4 bg-light min-vh-100">
      <Container>
        {/* Top Student Header */}
        <Card className="border-0 shadow-sm mb-4 bg-primary text-white rounded-4 overflow-hidden">
          <Card.Body className="p-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="bg-white text-primary p-3 rounded-circle">
                <FaUserGraduate size={28} />
              </div>
              <div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <h4 className="fw-bold mb-0">{profile?.name}</h4>
                  <Badge bg="warning" text="dark" className="fs-6">{profile?.studentCode}</Badge>
                  <Badge bg="light" text="primary">{profile?.status || 'Active'}</Badge>
                </div>
                <div className="small opacity-75 mt-1">
                  {profile?.email || 'No email'} {profile?.phone ? `• ${profile.phone}` : ''}
                  {profile?.targetCourse ? ` • Target: ${profile.targetCourse}` : ''}
                </div>
              </div>
            </div>
            <div className="d-flex gap-2">
              <Button as={Link} to="/colleges" variant="light" size="sm" className="rounded-pill px-3 fw-bold text-primary">
                Browse Colleges
              </Button>
              <Button
                variant="outline-light"
                size="sm"
                className="rounded-pill px-3"
                onClick={async () => {
                  await logoutStudent();
                  navigate('/');
                }}
              >
                <FaSignOutAlt className="me-1" /> Logout
              </Button>
            </div>
          </Card.Body>
        </Card>

        {/* KPI Counters */}
        <Row className="g-3 mb-4">
          <Col xs={6} lg={3}>
            <Card className="border-0 shadow-sm p-3 text-center">
              <div className="text-muted small fw-semibold">SAVED COLLEGES</div>
              <h3 className="fw-bold text-primary mb-0">{savedColleges.length}</h3>
            </Card>
          </Col>
          <Col xs={6} lg={3}>
            <Card className="border-0 shadow-sm p-3 text-center">
              <div className="text-muted small fw-semibold">VIEWED COLLEGES</div>
              <h3 className="fw-bold text-info mb-0">{viewedColleges.length}</h3>
            </Card>
          </Col>
          <Col xs={6} lg={3}>
            <Card className="border-0 shadow-sm p-3 text-center">
              <div className="text-muted small fw-semibold">SEARCHES RUN</div>
              <h3 className="fw-bold text-warning mb-0">{searchHistory.length}</h3>
            </Card>
          </Col>
          <Col xs={6} lg={3}>
            <Card className="border-0 shadow-sm p-3 text-center">
              <div className="text-muted small fw-semibold">MY INQUIRIES</div>
              <h3 className="fw-bold text-success mb-0">{leads.length}</h3>
            </Card>
          </Col>
        </Row>

        {/* Navigation Tabs */}
        <Nav variant="pills" className="bg-white p-2 rounded-3 shadow-sm mb-4 gap-2 flex-wrap">
          <Nav.Item>
            <Nav.Link active={tab === 'leads'} onClick={() => setTab('leads')} style={{ cursor: 'pointer' }}>
              <FaEnvelopeOpenText className="me-1" /> My Inquiries ({leads.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link active={tab === 'saved'} onClick={() => setTab('saved')} style={{ cursor: 'pointer' }}>
              <FaBookmark className="me-1" /> Saved Colleges ({savedColleges.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link active={tab === 'viewed'} onClick={() => setTab('viewed')} style={{ cursor: 'pointer' }}>
              <FaHistory className="me-1" /> Viewed Colleges ({viewedColleges.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link active={tab === 'searches'} onClick={() => setTab('searches')} style={{ cursor: 'pointer' }}>
              <FaSearch className="me-1" /> Search History ({searchHistory.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link active={tab === 'profile'} onClick={() => setTab('profile')} style={{ cursor: 'pointer' }}>
              <FaUserGraduate className="me-1" /> Profile Settings
            </Nav.Link>
          </Nav.Item>
        </Nav>

        {loading ? (
          <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
        ) : (
          <>
            {tab === 'leads' && (
              <Card className="border-0 shadow-sm p-4">
                <h5 className="fw-bold text-primary mb-3">My Admission Inquiries & Lead Statuses</h5>
                <div className="table-responsive">
                  <Table hover className="small align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th>College</th>
                        <th>Course</th>
                        <th>Source</th>
                        <th>Status</th>
                        <th>Counselor Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leads.length > 0 ? leads.map((l) => (
                        <tr key={l.id}>
                          <td className="text-muted text-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                          <td className="fw-bold text-primary">{l.college || 'General Counseling'}</td>
                          <td>{l.course || '—'}</td>
                          <td><Badge bg="light" text="dark" className="border">{l.sourcePage}</Badge></td>
                          <td><Badge bg={LEAD_BADGE[l.status] || 'secondary'}>{l.status}</Badge></td>
                          <td>{l.notes || l.message || 'Queued with admissions team'}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="6" className="text-center py-4 text-muted">No inquiries yet. Apply or request a callback from any college page!</td></tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              </Card>
            )}

            {tab === 'saved' && (
              <Row className="g-4">
                {savedColleges.length > 0 ? savedColleges.map((c, idx) => (
                  <Col md={6} lg={4} key={c.id}>
                    <Card className="border-0 shadow-sm h-100">
                      <div style={{ height: '160px' }}>
                        <CollegeImg college={c} index={idx} />
                      </div>
                      <Card.Body className="d-flex flex-column">
                        <h6 className="fw-bold text-primary mb-1">{c.name}</h6>
                        <div className="text-muted small mb-2">{c.city || c.location}, {c.state} • {c.fees}</div>
                        <div className="d-flex gap-2 mt-auto">
                          <Link to={`/colleges/${c.id}`} className="btn btn-sm btn-outline-primary rounded-pill flex-grow-1">View</Link>
                          <Button size="sm" variant="outline-danger" className="rounded-pill" onClick={() => handleUnsave(c)}>
                            <FaTrash />
                          </Button>
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                )) : (
                  <Col><Card className="border-0 shadow-sm p-4 text-center text-muted">No saved colleges yet. Click Save on any college card to bookmark it here.</Card></Col>
                )}
              </Row>
            )}

            {tab === 'viewed' && (
              <Card className="border-0 shadow-sm p-4">
                <h5 className="fw-bold text-primary mb-3">Recently Viewed Colleges</h5>
                <div className="table-responsive">
                  <Table hover className="small align-middle mb-0">
                    <thead className="table-light">
                      <tr><th>College</th><th>Location</th><th>Fees</th><th>Viewed On</th><th></th></tr>
                    </thead>
                    <tbody>
                      {viewedColleges.length > 0 ? viewedColleges.map((c) => (
                        <tr key={c.id}>
                          <td className="fw-bold text-primary">{c.name}</td>
                          <td>{c.city || c.location}, {c.state}</td>
                          <td>{c.fees || 'Contact'}</td>
                          <td className="text-muted">{c.viewedAt ? new Date(c.viewedAt).toLocaleString() : ''}</td>
                          <td><Link to={`/colleges/${c.id}`} className="btn btn-sm btn-outline-primary rounded-pill">Revisit</Link></td>
                        </tr>
                      )) : (
                        <tr><td colSpan="5" className="text-center py-4 text-muted">No viewed colleges logged yet.</td></tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              </Card>
            )}

            {tab === 'searches' && (
              <Card className="border-0 shadow-sm p-4">
                <h5 className="fw-bold text-primary mb-3">Your Search History</h5>
                <div className="table-responsive">
                  <Table hover className="small align-middle mb-0">
                    <thead className="table-light">
                      <tr><th>Time</th><th>Keywords</th><th>Filters Used</th><th>Results</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {searchHistory.length > 0 ? searchHistory.map((s) => {
                        const sp = new URLSearchParams();
                        if (s.query) sp.set('q', s.query);
                        Object.entries(s.filters || {}).forEach(([k, v]) => { if (v) sp.set(k, v); });
                        return (
                          <tr key={s.id}>
                            <td className="text-muted text-nowrap">{new Date(s.createdAt).toLocaleString()}</td>
                            <td className="fw-semibold">{s.query || '(filter search)'}</td>
                            <td>
                              {Object.entries(s.filters || {}).filter(([, v]) => v).map(([k, v]) => (
                                <Badge key={k} bg="light" text="dark" className="border me-1">{k}: {v}</Badge>
                              ))}
                            </td>
                            <td>{s.resultsCount ?? '—'}</td>
                            <td><Link to={`/colleges?${sp.toString()}`} className="btn btn-sm btn-outline-primary rounded-pill">Re-run</Link></td>
                          </tr>
                        );
                      }) : (
                        <tr><td colSpan="5" className="text-center py-4 text-muted">No searches recorded yet.</td></tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              </Card>
            )}

            {tab === 'profile' && (
              <Card className="border-0 shadow-sm p-4">
                <h5 className="fw-bold text-primary mb-3">Edit Student Profile & Counseling Preferences</h5>
                <Form onSubmit={handleSaveProfile}>
                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Full Name</Form.Label>
                      <Form.Control value={profileForm.name} onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))} />
                    </Col>
                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Phone Number</Form.Label>
                      <Form.Control value={profileForm.phone} onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))} />
                    </Col>
                    <Col md={4}>
                      <Form.Label className="small fw-semibold">Target Course</Form.Label>
                      <Form.Control value={profileForm.targetCourse} onChange={(e) => setProfileForm((p) => ({ ...p, targetCourse: e.target.value }))} />
                    </Col>
                    <Col md={4}>
                      <Form.Label className="small fw-semibold">Preferred City</Form.Label>
                      <Form.Control value={profileForm.preferredCity} onChange={(e) => setProfileForm((p) => ({ ...p, preferredCity: e.target.value }))} />
                    </Col>
                    <Col md={4}>
                      <Form.Label className="small fw-semibold">Preferred State</Form.Label>
                      <Form.Control value={profileForm.preferredState} onChange={(e) => setProfileForm((p) => ({ ...p, preferredState: e.target.value }))} />
                    </Col>
                  </Row>
                  <Button type="submit" variant="primary" className="mt-3 rounded-pill px-4" disabled={savingProfile}>
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </Button>
                </Form>
              </Card>
            )}
          </>
        )}
      </Container>
    </div>
  );
};

export default StudentDashboard;
