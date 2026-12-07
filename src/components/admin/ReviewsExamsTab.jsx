import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Card, Table, Button, Badge, Spinner, Row, Col, Form, Modal } from 'react-bootstrap';
import { FaCheck, FaTimes, FaTrash, FaPlus, FaCog, FaUserPlus } from 'react-icons/fa';
import { CollegeContext } from '../../contexts/CollegeContext';

export const ReviewsModerationTab = ({ buildFetchOpts, canModerate, showToast, onMutated }) => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reviews?status=${statusFilter}`, buildFetchOpts());
      const data = await res.json();
      setReviews(data.reviews || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, buildFetchOpts, showToast]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleStatus = async (id, status) => {
    try {
      const res = await fetch(
        '/api/reviews',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status }),
        })
      );
      if (!res.ok) throw new Error('Moderation failed');
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      onMutated?.();
      showToast(`Review marked ${status}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`/api/reviews?id=${id}`, buildFetchOpts({ method: 'DELETE' }));
      if (!res.ok) throw new Error('Delete failed');
      setReviews((prev) => prev.filter((r) => r.id !== id));
      onMutated?.();
      showToast('Review deleted', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h5 className="fw-bold text-primary mb-0">Reviews & Correction Flags</h5>
        <Form.Select size="sm" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All</option>
          <option value="PENDING">Pending Only</option>
          <option value="APPROVED">Approved Only</option>
          <option value="REJECTED">Rejected Only</option>
        </Form.Select>
      </div>

      <div className="table-responsive">
        <Table hover className="align-middle small mb-0">
          <thead className="table-light">
            <tr>
              <th>Type</th>
              <th>College</th>
              <th>Author</th>
              <th>Rating / Field</th>
              <th>Content</th>
              <th>Status</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="text-center py-4"><Spinner size="sm" /></td></tr>
            ) : reviews.length > 0 ? (
              reviews.map((r) => (
                <tr key={r.id}>
                  <td><Badge bg={r.reviewType === 'INACCURACY' ? 'danger' : 'info'}>{r.reviewType}</Badge></td>
                  <td className="fw-semibold text-primary">{r.collegeName || `#${r.collegeId}`}</td>
                  <td>{r.authorName}</td>
                  <td>{r.reviewType === 'INACCURACY' ? r.fieldName : `★ ${r.rating}`}</td>
                  <td style={{ maxWidth: '280px' }}>{r.content}</td>
                  <td><Badge bg={r.status === 'APPROVED' ? 'success' : r.status === 'PENDING' ? 'warning' : 'secondary'}>{r.status}</Badge></td>
                  <td className="text-end text-nowrap">
                    {canModerate && (
                      <>
                        <Button size="sm" variant="outline-success" className="me-1 py-0 px-2" onClick={() => handleStatus(r.id, 'APPROVED')} title="Approve"><FaCheck /></Button>
                        <Button size="sm" variant="outline-warning" className="me-1 py-0 px-2" onClick={() => handleStatus(r.id, 'REJECTED')} title="Reject"><FaTimes /></Button>
                        <Button size="sm" variant="outline-danger" className="py-0 px-2" onClick={() => handleDelete(r.id)} title="Delete"><FaTrash /></Button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan="7" className="text-center py-4 text-muted">No reviews found.</td></tr>
            )}
          </tbody>
        </Table>
      </div>
    </Card>
  );
};

export const ExamsManagerTab = ({ buildFetchOpts, canEdit, canDelete, showToast }) => {
  const { exams, fetchExams, refreshStats } = useContext(CollegeContext);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', fullName: '', conductingBody: '', stream: 'Engineering', level: 'National', date: '', mode: 'CBT', website: '', img: '' });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        '/api/exams',
        buildFetchOpts({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
      );
      if (!res.ok) throw new Error('Could not save exam');
      setShowModal(false);
      setForm({ name: '', fullName: '', conductingBody: '', stream: 'Engineering', level: 'National', date: '', mode: 'CBT', website: '', img: '' });
      await Promise.all([fetchExams(), refreshStats()]);
      showToast('Exam saved to Postgres!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this exam?')) return;
    const res = await fetch(`/api/exams?id=${id}`, buildFetchOpts({ method: 'DELETE' }));
    if (res.ok) {
      await Promise.all([fetchExams(), refreshStats()]);
      showToast('Exam removed.', 'info');
    }
  };

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="fw-bold text-primary mb-0">Entrance Exams Manager ({exams.length})</h5>
        {canEdit && (
          <Button size="sm" variant="primary" className="rounded-pill px-3" onClick={() => setShowModal(true)}>
            <FaPlus className="me-1" /> Add Exam
          </Button>
        )}
      </div>

      <Table hover size="sm" className="align-middle small">
        <thead className="table-light">
          <tr><th>Name</th><th>Stream</th><th>Level</th><th>Dates</th><th>Conducting Body</th><th className="text-end">Action</th></tr>
        </thead>
        <tbody>
          {exams.map((ex) => (
            <tr key={ex.id}>
              <td className="fw-bold text-primary">{ex.name}</td>
              <td><Badge bg="secondary">{ex.stream || ex.tag}</Badge></td>
              <td>{ex.level}</td>
              <td>{ex.date}</td>
              <td>{ex.conductingBody}</td>
              <td className="text-end">
                {canDelete && <Button size="sm" variant="link" className="text-danger p-0" onClick={() => handleDelete(ex.id)}><FaTrash /></Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton><Modal.Title className="fw-bold text-primary">Add / Update Exam</Modal.Title></Modal.Header>
        <Form onSubmit={handleSave}>
          <Modal.Body>
            <Row className="g-2">
              <Col md={6}><Form.Label className="small fw-semibold">Short Name *</Form.Label><Form.Control required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. CUET UG 2026" /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Stream</Form.Label><Form.Control value={form.stream} onChange={(e) => setForm((p) => ({ ...p, stream: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Full Name</Form.Label><Form.Control value={form.fullName} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Exam Dates</Form.Label><Form.Control value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} placeholder="May 15, 2026" /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Conducting Body</Form.Label><Form.Control value={form.conductingBody} onChange={(e) => setForm((p) => ({ ...p, conductingBody: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Official Website</Form.Label><Form.Control value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} /></Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Exam'}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Card>
  );
};

export const SystemSettingsTab = ({ buildFetchOpts, isSuperAdmin, isAdmin, showToast, stats, onSaved }) => {
  const [heroTitle, setHeroTitle] = useState(stats?.siteConfig?.heroTitle || '');
  const [heroSubtitle, setHeroSubtitle] = useState(stats?.siteConfig?.heroSubtitle || '');
  const [contactEmail, setContactEmail] = useState(stats?.siteConfig?.contactEmail || '');
  const [contactPhone, setContactPhone] = useState(stats?.siteConfig?.contactPhone || '');
  const [staffUsers, setStaffUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'OPERATOR' });
  const [savingConfig, setSavingConfig] = useState(false);

  const loadStaff = useCallback(async () => {
    if (!isAdmin) return;
    const res = await fetch('/api/auth?action=users', buildFetchOpts());
    if (res.ok) {
      const data = await res.json();
      setStaffUsers(data.users || []);
    }
  }, [isAdmin, buildFetchOpts]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch(
        '/api/stats',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ heroTitle, heroSubtitle, contactEmail, contactPhone }),
        })
      );
      if (!res.ok) throw new Error('Save failed');
      onSaved?.();
      showToast('Website config updated in Postgres!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(
        '/api/auth?action=create-user',
        buildFetchOpts({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newUser),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create user');
      setNewUser({ name: '', email: '', password: '', role: 'OPERATOR' });
      loadStaff();
      showToast('Staff account created!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <Card className="border-0 shadow-sm p-4">
        <h5 className="fw-bold text-primary mb-3"><FaCog className="me-2" />Public Website Text & Contact Settings</h5>
        <Form onSubmit={handleSaveConfig}>
          <Row className="g-3">
            <Col md={12}><Form.Label className="small fw-semibold">Hero Headline</Form.Label><Form.Control value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} /></Col>
            <Col md={12}><Form.Label className="small fw-semibold">Hero Subtitle</Form.Label><Form.Control value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} /></Col>
            <Col md={6}><Form.Label className="small fw-semibold">Contact Email</Form.Label><Form.Control value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></Col>
            <Col md={6}><Form.Label className="small fw-semibold">Contact Phone</Form.Label><Form.Control value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} /></Col>
          </Row>
          <Button type="submit" variant="primary" className="mt-3 rounded-pill px-4" disabled={!isAdmin || savingConfig}>
            {savingConfig ? 'Saving...' : 'Save Website Settings'}
          </Button>
        </Form>
      </Card>

      {isAdmin && (
        <Card className="border-0 shadow-sm p-4">
          <h5 className="fw-bold text-primary mb-3">Admin CRM Staff Accounts</h5>
          <Table size="sm" hover className="small mb-4">
            <thead className="table-light">
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th></tr>
            </thead>
            <tbody>
              {staffUsers.map((u) => (
                <tr key={u.id}>
                  <td className="fw-semibold">{u.name}</td>
                  <td>{u.email}</td>
                  <td><Badge bg="primary">{u.role}</Badge></td>
                  <td><Badge bg={u.is_active ? 'success' : 'secondary'}>{u.is_active ? 'Active' : 'Disabled'}</Badge></td>
                  <td className="text-muted">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </Table>

          {isSuperAdmin && (
            <Form onSubmit={handleCreateUser} className="border-top pt-3">
              <h6 className="fw-bold mb-2"><FaUserPlus className="me-1" /> Create New Staff Member</h6>
              <Row className="g-2 align-items-end">
                <Col md={3}><Form.Control size="sm" required placeholder="Name" value={newUser.name} onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))} /></Col>
                <Col md={3}><Form.Control size="sm" required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))} /></Col>
                <Col md={2}><Form.Control size="sm" required type="password" placeholder="Password" value={newUser.password} onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))} /></Col>
                <Col md={2}>
                  <Form.Select size="sm" value={newUser.role} onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}>
                    <option value="VIEWER">VIEWER</option>
                    <option value="OPERATOR">OPERATOR</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="SUPERADMIN">SUPERADMIN</option>
                  </Form.Select>
                </Col>
                <Col md={2}><Button type="submit" size="sm" variant="success" className="w-100">Create User</Button></Col>
              </Row>
            </Form>
          )}
        </Card>
      )}
    </div>
  );
};
