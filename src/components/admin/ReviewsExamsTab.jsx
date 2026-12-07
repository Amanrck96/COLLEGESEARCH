import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Card, Table, Button, Badge, Spinner, Row, Col, Form, Modal } from 'react-bootstrap';
import { FaCheck, FaTimes, FaTrash, FaPlus, FaCog, FaUserPlus, FaEdit, FaKey, FaToggleOn, FaToggleOff } from 'react-icons/fa';
import { CollegeContext } from '../../contexts/CollegeContext';
import { DEFAULT_SITE_SETTINGS } from '../../../api/_lib/cmsDefaults';
import { uploadImageFile } from '../../utils/uploadHelper';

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

const EMPTY_EXAM_FORM = {
  id: null,
  slug: '',
  name: '',
  fullName: '',
  conductingBody: '',
  stream: 'Engineering',
  level: 'National',
  date: '',
  regDeadline: '',
  mode: 'Computer Based Test (CBT)',
  duration: '',
  eligibility: '',
  acceptingCollegesCount: '',
  syllabus: '',
  examPattern: '',
  website: '',
  img: '/images/campuses/campus_iit_delhi.jpg',
};

export const ExamsManagerTab = ({ buildFetchOpts, canEdit, canDelete, showToast }) => {
  const { exams, fetchExams, refreshStats, uploadImage } = useContext(CollegeContext);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_EXAM_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const openNewExam = () => {
    setForm(EMPTY_EXAM_FORM);
    setShowModal(true);
  };

  const openEditExam = (ex) => {
    setForm({
      id: ex.id || null,
      slug: ex.slug || '',
      name: ex.name || '',
      fullName: ex.fullName || '',
      conductingBody: ex.conductingBody || '',
      stream: ex.stream || ex.tag || 'Engineering',
      level: ex.level || 'National',
      date: ex.date || '',
      regDeadline: ex.regDeadline || '',
      mode: ex.mode || 'Computer Based Test (CBT)',
      duration: ex.duration || '',
      eligibility: ex.eligibility || '',
      acceptingCollegesCount: ex.acceptingCollegesCount || '',
      syllabus: ex.syllabus || '',
      examPattern: ex.examPattern || '',
      website: ex.website || '',
      img: ex.img || '/images/campuses/campus_iit_delhi.jpg',
    });
    setShowModal(true);
  };

  const handleExamImgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadImage) return;
    setUploadingImg(true);
    try {
      const url = await uploadImageFile(uploadImage, file);
      setForm((p) => ({ ...p, img: url }));
      showToast('Exam banner uploaded!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const res = await fetch(
        '/api/exams',
        buildFetchOpts({
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save exam');
      setShowModal(false);
      setForm(EMPTY_EXAM_FORM);
      await Promise.all([fetchExams(), refreshStats()]);
      showToast(isEdit ? 'Exam updated in Postgres!' : 'Exam saved to Postgres!', 'success');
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
          <Button size="sm" variant="primary" className="rounded-pill px-3" onClick={openNewExam}>
            <FaPlus className="me-1" /> Add Exam
          </Button>
        )}
      </div>

      <div className="table-responsive">
        <Table hover size="sm" className="align-middle small mb-0">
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
                <td className="text-end text-nowrap">
                  {canEdit && (
                    <Button size="sm" variant="link" className="text-primary p-1" onClick={() => openEditExam(ex)} title="Edit Exam">
                      <FaEdit />
                    </Button>
                  )}
                  {canDelete && (
                    <Button size="sm" variant="link" className="text-danger p-1" onClick={() => handleDelete(ex.id)} title="Delete Exam">
                      <FaTrash />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton><Modal.Title className="fw-bold text-primary">{form.id ? `Edit Exam — ${form.name}` : 'Add / Update Exam'}</Modal.Title></Modal.Header>
        <Form onSubmit={handleSave}>
          <Modal.Body>
            <Row className="g-2">
              <Col md={6}><Form.Label className="small fw-semibold">Short Name *</Form.Label><Form.Control required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. CUET UG 2026" /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">URL Slug</Form.Label><Form.Control value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))} placeholder="auto-generated if blank" /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Stream</Form.Label><Form.Control value={form.stream} onChange={(e) => setForm((p) => ({ ...p, stream: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Level</Form.Label><Form.Control value={form.level} onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Mode</Form.Label><Form.Control value={form.mode} onChange={(e) => setForm((p) => ({ ...p, mode: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Full Name</Form.Label><Form.Control value={form.fullName} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Exam Dates</Form.Label><Form.Control value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} placeholder="May 15, 2026" /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Reg Deadline</Form.Label><Form.Control value={form.regDeadline} onChange={(e) => setForm((p) => ({ ...p, regDeadline: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Duration</Form.Label><Form.Control value={form.duration} onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Conducting Body</Form.Label><Form.Control value={form.conductingBody} onChange={(e) => setForm((p) => ({ ...p, conductingBody: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Accepting Colleges</Form.Label><Form.Control value={form.acceptingCollegesCount} onChange={(e) => setForm((p) => ({ ...p, acceptingCollegesCount: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Official Website</Form.Label><Form.Control value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} /></Col>
              <Col md={8}><Form.Label className="small fw-semibold">Banner Image URL</Form.Label><Form.Control value={form.img} onChange={(e) => setForm((p) => ({ ...p, img: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Upload Banner</Form.Label><Form.Control type="file" size="sm" accept="image/*" disabled={uploadingImg} onChange={handleExamImgUpload} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Eligibility</Form.Label><Form.Control as="textarea" rows={2} value={form.eligibility} onChange={(e) => setForm((p) => ({ ...p, eligibility: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Syllabus</Form.Label><Form.Control as="textarea" rows={2} value={form.syllabus} onChange={(e) => setForm((p) => ({ ...p, syllabus: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Exam Pattern</Form.Label><Form.Control as="textarea" rows={2} value={form.examPattern} onChange={(e) => setForm((p) => ({ ...p, examPattern: e.target.value }))} /></Col>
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

export const SystemSettingsTab = ({ buildFetchOpts, isSuperAdmin, isAdmin, showToast, stats, onSaved, currentUser, uploadImage }) => {
  const [cfg, setCfg] = useState(() => ({ ...DEFAULT_SITE_SETTINGS, ...(stats?.siteConfig || {}) }));
  const [staffUsers, setStaffUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'OPERATOR' });
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  useEffect(() => {
    if (stats?.siteConfig) {
      setCfg((prev) => ({
        ...DEFAULT_SITE_SETTINGS,
        ...prev,
        ...stats.siteConfig,
        socialLinks: {
          ...DEFAULT_SITE_SETTINGS.socialLinks,
          ...(stats.siteConfig.socialLinks || {}),
        },
        quickLinks: Array.isArray(stats.siteConfig.quickLinks)
          ? stats.siteConfig.quickLinks
          : DEFAULT_SITE_SETTINGS.quickLinks,
        popularCategories: Array.isArray(stats.siteConfig.popularCategories)
          ? stats.siteConfig.popularCategories
          : DEFAULT_SITE_SETTINGS.popularCategories,
      }));
    }
  }, [stats]);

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
      const {
        brandPrimary, brandAccent, showAnnouncement, announcementText, announcementLink,
        heroTitle, heroSubtitle, heroBgImage,
        ctaTitle, ctaSubtitle, ctaButtonText, ctaButtonLink,
        footerDescription, contactEmail, contactPhone, contactAddress,
        socialLinks, quickLinks, popularCategories,
        aboutTitle, aboutDescription, aboutCtaTitle, aboutCtaSubtitle,
      } = cfg;
      const res = await fetch(
        '/api/stats',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandPrimary, brandAccent, showAnnouncement, announcementText, announcementLink,
            heroTitle, heroSubtitle, heroBgImage,
            ctaTitle, ctaSubtitle, ctaButtonText, ctaButtonLink,
            footerDescription, contactEmail, contactPhone, contactAddress,
            socialLinks, quickLinks, popularCategories,
            aboutTitle, aboutDescription, aboutCtaTitle, aboutCtaSubtitle,
          }),
        })
      );
      if (!res.ok) throw new Error('Save failed');
      onSaved?.();
      showToast('All website settings synced live to Postgres!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleHeroBgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadImage) return;
    setUploadingHero(true);
    try {
      const url = await uploadImageFile(uploadImage, file);
      setCfg((p) => ({ ...p, heroBgImage: url }));
      showToast('Hero background image uploaded!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingHero(false);
    }
  };

  const updateLinkList = (field, idx, key, val) => {
    setCfg((p) => ({
      ...p,
      [field]: (p[field] || []).map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const addLinkRow = (field) => {
    setCfg((p) => ({
      ...p,
      [field]: [...(p[field] || []), { id: Date.now(), title: 'New Link', url: '/colleges' }],
    }));
  };

  const removeLinkRow = (field, idx) => {
    setCfg((p) => ({
      ...p,
      [field]: (p[field] || []).filter((_, i) => i !== idx),
    }));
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

  const handleUpdateStaff = async (userId, patch, toastLabel) => {
    try {
      const res = await fetch(
        '/api/auth',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, ...patch }),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update staff account');
      await loadStaff();
      showToast(toastLabel, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteStaff = async (user) => {
    if (!window.confirm(`Permanently delete staff user ${user.email}?`)) return;
    try {
      const res = await fetch(`/api/auth?userId=${user.id}`, buildFetchOpts({ method: 'DELETE' }));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await loadStaff();
      showToast(`Deleted staff ${user.email}`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <Card className="border-0 shadow-sm p-4">
        <h5 className="fw-bold text-primary mb-1"><FaCog className="me-2" />Full Website Design, Branding, Navigation &amp; Contact Control</h5>
        <p className="text-muted small mb-4">Every setting below updates the live public website immediately without code changes or redeployment.</p>

        <Form onSubmit={handleSaveConfig}>
          <Row className="g-3">
            <Col md={12}><div className="fw-bold text-dark border-bottom pb-1 small">Brand &amp; Live Announcement Bar</div></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Brand First Part</Form.Label><Form.Control value={cfg.brandPrimary || ''} onChange={(e) => setCfg((p) => ({ ...p, brandPrimary: e.target.value }))} /></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Brand Highlight Part</Form.Label><Form.Control value={cfg.brandAccent || ''} onChange={(e) => setCfg((p) => ({ ...p, brandAccent: e.target.value }))} /></Col>
            <Col md={4} className="d-flex align-items-end">
              <Form.Check
                type="switch"
                id="announcement-switch"
                label="Show Top Announcement Bar"
                checked={Boolean(cfg.showAnnouncement)}
                onChange={(e) => setCfg((p) => ({ ...p, showAnnouncement: e.target.checked }))}
                className="fw-semibold small mb-2"
              />
            </Col>
            <Col md={8}><Form.Label className="small fw-semibold">Announcement Banner Text</Form.Label><Form.Control value={cfg.announcementText || ''} onChange={(e) => setCfg((p) => ({ ...p, announcementText: e.target.value }))} /></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Announcement Link</Form.Label><Form.Control value={cfg.announcementLink || ''} onChange={(e) => setCfg((p) => ({ ...p, announcementLink: e.target.value }))} placeholder="/admissions" /></Col>

            <Col md={12} className="mt-4"><div className="fw-bold text-dark border-bottom pb-1 small">Homepage Hero &amp; Career Guidance CTA Banner</div></Col>
            <Col md={12}><Form.Label className="small fw-semibold">Hero Headline</Form.Label><Form.Control value={cfg.heroTitle || ''} onChange={(e) => setCfg((p) => ({ ...p, heroTitle: e.target.value }))} /></Col>
            <Col md={12}><Form.Label className="small fw-semibold">Hero Subtitle</Form.Label><Form.Control value={cfg.heroSubtitle || ''} onChange={(e) => setCfg((p) => ({ ...p, heroSubtitle: e.target.value }))} /></Col>
            <Col md={8}><Form.Label className="small fw-semibold">Hero Background Image URL</Form.Label><Form.Control value={cfg.heroBgImage || ''} onChange={(e) => setCfg((p) => ({ ...p, heroBgImage: e.target.value }))} /></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Upload Hero Background</Form.Label><Form.Control type="file" size="sm" accept="image/*" disabled={uploadingHero} onChange={handleHeroBgUpload} /></Col>
            <Col md={6}><Form.Label className="small fw-semibold">Bottom CTA Headline</Form.Label><Form.Control value={cfg.ctaTitle || ''} onChange={(e) => setCfg((p) => ({ ...p, ctaTitle: e.target.value }))} /></Col>
            <Col md={6}><Form.Label className="small fw-semibold">Bottom CTA Button Label &amp; Link</Form.Label>
              <div className="d-flex gap-2">
                <Form.Control value={cfg.ctaButtonText || ''} onChange={(e) => setCfg((p) => ({ ...p, ctaButtonText: e.target.value }))} placeholder="Button text" />
                <Form.Control value={cfg.ctaButtonLink || ''} onChange={(e) => setCfg((p) => ({ ...p, ctaButtonLink: e.target.value }))} placeholder="/career" style={{ maxWidth: '150px' }} />
              </div>
            </Col>
            <Col md={12}><Form.Label className="small fw-semibold">Bottom CTA Subtitle</Form.Label><Form.Control value={cfg.ctaSubtitle || ''} onChange={(e) => setCfg((p) => ({ ...p, ctaSubtitle: e.target.value }))} /></Col>

            <Col md={12} className="mt-4"><div className="fw-bold text-dark border-bottom pb-1 small">About Page Content</div></Col>
            <Col md={6}><Form.Label className="small fw-semibold">About Page Headline</Form.Label><Form.Control value={cfg.aboutTitle || ''} onChange={(e) => setCfg((p) => ({ ...p, aboutTitle: e.target.value }))} /></Col>
            <Col md={6}><Form.Label className="small fw-semibold">About CTA Headline</Form.Label><Form.Control value={cfg.aboutCtaTitle || ''} onChange={(e) => setCfg((p) => ({ ...p, aboutCtaTitle: e.target.value }))} /></Col>
            <Col md={12}><Form.Label className="small fw-semibold">About Mission Paragraph</Form.Label><Form.Control as="textarea" rows={2} value={cfg.aboutDescription || ''} onChange={(e) => setCfg((p) => ({ ...p, aboutDescription: e.target.value }))} /></Col>

            <Col md={12} className="mt-4"><div className="fw-bold text-dark border-bottom pb-1 small">Contact Details, Footer Text &amp; Social Media Links</div></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Contact Email</Form.Label><Form.Control value={cfg.contactEmail || ''} onChange={(e) => setCfg((p) => ({ ...p, contactEmail: e.target.value }))} /></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Contact Phone</Form.Label><Form.Control value={cfg.contactPhone || ''} onChange={(e) => setCfg((p) => ({ ...p, contactPhone: e.target.value }))} /></Col>
            <Col md={4}><Form.Label className="small fw-semibold">Office Address</Form.Label><Form.Control value={cfg.contactAddress || ''} onChange={(e) => setCfg((p) => ({ ...p, contactAddress: e.target.value }))} /></Col>
            <Col md={12}><Form.Label className="small fw-semibold">Footer Brand Description</Form.Label><Form.Control as="textarea" rows={2} value={cfg.footerDescription || ''} onChange={(e) => setCfg((p) => ({ ...p, footerDescription: e.target.value }))} /></Col>
            <Col md={3}><Form.Label className="small fw-semibold">Facebook URL</Form.Label><Form.Control size="sm" value={cfg.socialLinks?.facebook || ''} onChange={(e) => setCfg((p) => ({ ...p, socialLinks: { ...(p.socialLinks || {}), facebook: e.target.value } }))} /></Col>
            <Col md={3}><Form.Label className="small fw-semibold">Twitter / X URL</Form.Label><Form.Control size="sm" value={cfg.socialLinks?.twitter || ''} onChange={(e) => setCfg((p) => ({ ...p, socialLinks: { ...(p.socialLinks || {}), twitter: e.target.value } }))} /></Col>
            <Col md={3}><Form.Label className="small fw-semibold">Instagram URL</Form.Label><Form.Control size="sm" value={cfg.socialLinks?.instagram || ''} onChange={(e) => setCfg((p) => ({ ...p, socialLinks: { ...(p.socialLinks || {}), instagram: e.target.value } }))} /></Col>
            <Col md={3}><Form.Label className="small fw-semibold">LinkedIn URL</Form.Label><Form.Control size="sm" value={cfg.socialLinks?.linkedin || ''} onChange={(e) => setCfg((p) => ({ ...p, socialLinks: { ...(p.socialLinks || {}), linkedin: e.target.value } }))} /></Col>

            <Col md={6} className="mt-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-bold small text-dark">Footer Quick Links</span>
                <Button type="button" size="sm" variant="outline-primary" className="py-0 px-2" onClick={() => addLinkRow('quickLinks')}><FaPlus /> Add</Button>
              </div>
              {(cfg.quickLinks || []).map((lnk, idx) => (
                <div key={lnk.id || idx} className="d-flex gap-1 mb-1">
                  <Form.Control size="sm" value={lnk.title} onChange={(e) => updateLinkList('quickLinks', idx, 'title', e.target.value)} placeholder="Label" />
                  <Form.Control size="sm" value={lnk.url} onChange={(e) => updateLinkList('quickLinks', idx, 'url', e.target.value)} placeholder="/path" />
                  <Button type="button" size="sm" variant="outline-danger" className="py-0 px-2" onClick={() => removeLinkRow('quickLinks', idx)}><FaTrash /></Button>
                </div>
              ))}
            </Col>

            <Col md={6} className="mt-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-bold small text-dark">Footer Popular Categories</span>
                <Button type="button" size="sm" variant="outline-primary" className="py-0 px-2" onClick={() => addLinkRow('popularCategories')}><FaPlus /> Add</Button>
              </div>
              {(cfg.popularCategories || []).map((cat, idx) => (
                <div key={cat.id || idx} className="d-flex gap-1 mb-1">
                  <Form.Control size="sm" value={cat.title} onChange={(e) => updateLinkList('popularCategories', idx, 'title', e.target.value)} placeholder="Label" />
                  <Form.Control size="sm" value={cat.url} onChange={(e) => updateLinkList('popularCategories', idx, 'url', e.target.value)} placeholder="/colleges?course=..." />
                  <Button type="button" size="sm" variant="outline-danger" className="py-0 px-2" onClick={() => removeLinkRow('popularCategories', idx)}><FaTrash /></Button>
                </div>
              ))}
            </Col>
          </Row>

          <Button type="submit" variant="primary" className="mt-4 rounded-pill px-4 fw-bold" disabled={!isAdmin || savingConfig}>
            {savingConfig ? 'Saving All Settings...' : 'Save All Website Settings'}
          </Button>
        </Form>
      </Card>

      {isAdmin && (
        <Card className="border-0 shadow-sm p-4">
          <h5 className="fw-bold text-primary mb-3">Admin CRM Staff Accounts &amp; RBAC Control</h5>
          <div className="table-responsive mb-4">
            <Table size="sm" hover className="small align-middle mb-0">
              <thead className="table-light">
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th>{isSuperAdmin && <th className="text-end">Manage</th>}</tr>
              </thead>
              <tbody>
                {staffUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="fw-semibold">{u.name} {isSelf && <Badge bg="secondary" style={{ fontSize: '9px' }}>You</Badge>}</td>
                      <td>{u.email}</td>
                      <td>
                        {isSuperAdmin ? (
                          <Form.Select
                            size="sm"
                            style={{ width: 'auto' }}
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => handleUpdateStaff(u.id, { role: e.target.value }, `Updated ${u.email} role to ${e.target.value}`)}
                          >
                            <option value="VIEWER">VIEWER</option>
                            <option value="OPERATOR">OPERATOR</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SUPERADMIN">SUPERADMIN</option>
                          </Form.Select>
                        ) : (
                          <Badge bg="primary">{u.role}</Badge>
                        )}
                      </td>
                      <td><Badge bg={u.is_active ? 'success' : 'secondary'}>{u.is_active ? 'Active' : 'Disabled'}</Badge></td>
                      <td className="text-muted text-nowrap">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}</td>
                      {isSuperAdmin && (
                        <td className="text-end text-nowrap">
                          <Button
                            size="sm"
                            variant="link"
                            className="text-primary p-1"
                            title="Reset Password"
                            onClick={() => { setResetTarget(u); setResetPasswordVal(''); }}
                          >
                            <FaKey />
                          </Button>
                          <Button
                            size="sm"
                            variant="link"
                            className={u.is_active ? 'text-warning p-1' : 'text-success p-1'}
                            title={u.is_active ? 'Disable Account' : 'Enable Account'}
                            disabled={isSelf}
                            onClick={() => handleUpdateStaff(u.id, { isActive: !u.is_active }, `${u.is_active ? 'Disabled' : 'Enabled'} ${u.email}`)}
                          >
                            {u.is_active ? <FaToggleOn size={16} /> : <FaToggleOff size={16} />}
                          </Button>
                          <Button
                            size="sm"
                            variant="link"
                            className="text-danger p-1"
                            title="Delete Staff User"
                            disabled={isSelf}
                            onClick={() => handleDeleteStaff(u)}
                          >
                            <FaTrash />
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>

          {isSuperAdmin && (
            <Form onSubmit={handleCreateUser} className="border-top pt-3">
              <h6 className="fw-bold mb-2"><FaUserPlus className="me-1" /> Create New Staff Member</h6>
              <Row className="g-2 align-items-end">
                <Col md={3}><Form.Control size="sm" required placeholder="Name" value={newUser.name} onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))} /></Col>
                <Col md={3}><Form.Control size="sm" required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))} /></Col>
                <Col md={2}><Form.Control size="sm" required type="password" placeholder="Password (6+)" value={newUser.password} onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))} /></Col>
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

      {/* Reset Staff Password Modal */}
      <Modal show={Boolean(resetTarget)} onHide={() => setResetTarget(null)} centered size="sm">
        <Modal.Header closeButton><Modal.Title className="fs-6 fw-bold">Reset Password</Modal.Title></Modal.Header>
        <Form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resetTarget || resetPasswordVal.length < 6) return;
            await handleUpdateStaff(resetTarget.id, { password: resetPasswordVal }, `Password updated for ${resetTarget.email}`);
            setResetTarget(null);
            setResetPasswordVal('');
          }}
        >
          <Modal.Body>
            <div className="small text-muted mb-2">New password for <strong>{resetTarget?.email}</strong></div>
            <Form.Control
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button size="sm" variant="outline-secondary" onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button size="sm" type="submit" variant="primary">Save Password</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};
