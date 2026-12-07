import React, { useState, useEffect } from 'react';
import { Card, Nav, Table, Button, Badge, Modal, Form, Row, Col } from 'react-bootstrap';
import { FaPlus, FaEdit, FaTrash, FaUndo, FaNewspaper, FaMoneyBillWave } from 'react-icons/fa';
import { DEFAULT_SCHOLARSHIPS, DEFAULT_ARTICLES } from '../../../api/_lib/cmsDefaults';
import { uploadImageFile } from '../../utils/uploadHelper';

const EMPTY_SCHOLARSHIP = {
  id: '',
  title: '',
  provider: '',
  category: 'Merit-cum-Means',
  target: '',
  amount: '',
  eligibility: '',
  deadline: '',
  applicationMode: 'Online',
  coursesCovered: '',
  documentsRequired: '',
  link: 'https://scholarships.gov.in',
};

const EMPTY_ARTICLE = {
  id: '',
  title: '',
  category: 'Entrance Exams',
  date: '24 Oct 2026',
  day: '24',
  month: 'Oct',
  year: '2026',
  readTime: '4 min read',
  summary: '',
  content: '',
  img: '/images/campuses/campus_iit_delhi.jpg',
};

const ContentCmsTab = ({ buildFetchOpts, canEdit, showToast, stats, uploadImage, onSaved }) => {
  const [subTab, setSubTab] = useState('scholarships');
  const [scholarships, setScholarships] = useState(() => stats?.siteConfig?.scholarships || DEFAULT_SCHOLARSHIPS);
  const [articles, setArticles] = useState(() => stats?.siteConfig?.articles || DEFAULT_ARTICLES);
  const [saving, setSaving] = useState(false);

  const [schModal, setSchModal] = useState(false);
  const [schEditIdx, setSchEditIdx] = useState(null);
  const [schForm, setSchForm] = useState(EMPTY_SCHOLARSHIP);

  const [artModal, setArtModal] = useState(false);
  const [artEditIdx, setArtEditIdx] = useState(null);
  const [artForm, setArtForm] = useState(EMPTY_ARTICLE);
  const [uploadingImg, setUploadingImg] = useState(false);

  useEffect(() => {
    if (Array.isArray(stats?.siteConfig?.scholarships)) {
      setScholarships(stats.siteConfig.scholarships);
    }
    if (Array.isArray(stats?.siteConfig?.articles)) {
      setArticles(stats.siteConfig.articles);
    }
  }, [stats]);

  const persistCmsField = async (patch, successMsg) => {
    setSaving(true);
    try {
      const res = await fetch(
        '/api/stats',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update CMS content');
      onSaved?.();
      showToast(successMsg, 'success');
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  // --- Scholarships Handlers ---
  const openNewSch = () => {
    setSchEditIdx(null);
    setSchForm({ ...EMPTY_SCHOLARSHIP, id: `sch-${Date.now()}` });
    setSchModal(true);
  };

  const openEditSch = (item, idx) => {
    setSchEditIdx(idx);
    setSchForm({ ...EMPTY_SCHOLARSHIP, ...item });
    setSchModal(true);
  };

  const saveScholarship = async (e) => {
    e.preventDefault();
    const clean = {
      ...schForm,
      id: schForm.id || `sch-${Date.now()}`,
      title: schForm.title.trim(),
    };
    const next = schEditIdx !== null
      ? scholarships.map((s, i) => (i === schEditIdx ? clean : s))
      : [clean, ...scholarships];
    const ok = await persistCmsField({ scholarships: next }, 'Scholarships directory updated live!');
    if (ok) {
      setScholarships(next);
      setSchModal(false);
    }
  };

  const deleteScholarship = async (idx) => {
    if (!window.confirm('Delete this scholarship scheme from the public directory?')) return;
    const next = scholarships.filter((_, i) => i !== idx);
    const ok = await persistCmsField({ scholarships: next }, 'Scholarship deleted.');
    if (ok) setScholarships(next);
  };

  // --- News / Articles Handlers ---
  const openNewArt = () => {
    setArtEditIdx(null);
    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    setArtForm({
      ...EMPTY_ARTICLE,
      id: Date.now(),
      day: String(now.getDate()).padStart(2, '0'),
      month: months[now.getMonth()],
      year: String(now.getFullYear()),
      date: `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`,
    });
    setArtModal(true);
  };

  const openEditArt = (item, idx) => {
    setArtEditIdx(idx);
    setArtForm({ ...EMPTY_ARTICLE, ...item });
    setArtModal(true);
  };

  const handleArtImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadImage) return;
    setUploadingImg(true);
    try {
      const url = await uploadImageFile(uploadImage, file);
      setArtForm((p) => ({ ...p, img: url }));
      showToast('Article cover image uploaded!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const saveArticle = async (e) => {
    e.preventDefault();
    const parts = String(artForm.date || '').trim().split(/\s+/);
    const clean = {
      ...artForm,
      id: artForm.id || Date.now(),
      title: artForm.title.trim(),
      day: artForm.day || parts[0] || '01',
      month: artForm.month || parts[1] || 'Jan',
      year: artForm.year || parts[2] || String(new Date().getFullYear()),
    };
    const next = artEditIdx !== null
      ? articles.map((a, i) => (i === artEditIdx ? clean : a))
      : [clean, ...articles];
    const ok = await persistCmsField({ articles: next }, 'News & Articles updated live!');
    if (ok) {
      setArticles(next);
      setArtModal(false);
    }
  };

  const deleteArticle = async (idx) => {
    if (!window.confirm('Delete this article from the News bulletin?')) return;
    const next = articles.filter((_, i) => i !== idx);
    const ok = await persistCmsField({ articles: next }, 'Article removed.');
    if (ok) setArticles(next);
  };

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h5 className="fw-bold text-primary mb-1">Public Content CMS (News &amp; Scholarships)</h5>
          <span className="text-muted small">Add, edit, or delete public Scholarships and News Articles synced live with PostgreSQL.</span>
        </div>
        <Nav variant="pills" className="small fw-semibold">
          <Nav.Item>
            <Nav.Link active={subTab === 'scholarships'} onClick={() => setSubTab('scholarships')} style={{ cursor: 'pointer' }}>
              <FaMoneyBillWave className="me-1" /> Scholarships ({scholarships.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link active={subTab === 'articles'} onClick={() => setSubTab('articles')} style={{ cursor: 'pointer' }}>
              <FaNewspaper className="me-1" /> News &amp; Articles ({articles.length})
            </Nav.Link>
          </Nav.Item>
        </Nav>
      </div>

      {subTab === 'scholarships' && (
        <>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline-secondary"
              className="rounded-pill px-3"
              disabled={!canEdit || saving}
              onClick={async () => {
                if (!window.confirm('Restore default scholarships list?')) return;
                const ok = await persistCmsField({ scholarships: DEFAULT_SCHOLARSHIPS }, 'Default scholarships restored.');
                if (ok) setScholarships(DEFAULT_SCHOLARSHIPS);
              }}
            >
              <FaUndo className="me-1" /> Reset Defaults
            </Button>
            {canEdit && (
              <Button size="sm" variant="primary" className="rounded-pill px-3" onClick={openNewSch}>
                <FaPlus className="me-1" /> Add Scholarship
              </Button>
            )}
          </div>
          <div className="table-responsive">
            <Table hover size="sm" className="align-middle small mb-0">
              <thead className="table-light">
                <tr><th>Title</th><th>Provider</th><th>Category</th><th>Amount</th><th>Deadline</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {scholarships.map((s, idx) => (
                  <tr key={s.id || idx}>
                    <td className="fw-bold text-primary">{s.title}</td>
                    <td>{s.provider}</td>
                    <td><Badge bg="light" text="dark" className="border">{s.category}</Badge></td>
                    <td className="text-success fw-semibold">{s.amount}</td>
                    <td>{s.deadline}</td>
                    <td className="text-end text-nowrap">
                      {canEdit && (
                        <>
                          <Button size="sm" variant="link" className="text-primary p-1" onClick={() => openEditSch(s, idx)} title="Edit Scholarship">
                            <FaEdit />
                          </Button>
                          <Button size="sm" variant="link" className="text-danger p-1" onClick={() => deleteScholarship(idx)} title="Delete Scholarship">
                            <FaTrash />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {scholarships.length === 0 && (
                  <tr><td colSpan="6" className="text-center py-4 text-muted">No scholarships configured.</td></tr>
                )}
              </tbody>
            </Table>
          </div>
        </>
      )}

      {subTab === 'articles' && (
        <>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline-secondary"
              className="rounded-pill px-3"
              disabled={!canEdit || saving}
              onClick={async () => {
                if (!window.confirm('Restore default articles list?')) return;
                const ok = await persistCmsField({ articles: DEFAULT_ARTICLES }, 'Default articles restored.');
                if (ok) setArticles(DEFAULT_ARTICLES);
              }}
            >
              <FaUndo className="me-1" /> Reset Defaults
            </Button>
            {canEdit && (
              <Button size="sm" variant="primary" className="rounded-pill px-3" onClick={openNewArt}>
                <FaPlus className="me-1" /> Add Article
              </Button>
            )}
          </div>
          <div className="table-responsive">
            <Table hover size="sm" className="align-middle small mb-0">
              <thead className="table-light">
                <tr><th>Date</th><th>Headline</th><th>Category</th><th>Read Time</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {articles.map((a, idx) => (
                  <tr key={a.id || idx}>
                    <td className="text-nowrap text-muted">{a.date}</td>
                    <td className="fw-bold text-dark">{a.title}</td>
                    <td><Badge bg="info" text="dark">{a.category}</Badge></td>
                    <td className="text-nowrap">{a.readTime}</td>
                    <td className="text-end text-nowrap">
                      {canEdit && (
                        <>
                          <Button size="sm" variant="link" className="text-primary p-1" onClick={() => openEditArt(a, idx)} title="Edit Article">
                            <FaEdit />
                          </Button>
                          <Button size="sm" variant="link" className="text-danger p-1" onClick={() => deleteArticle(idx)} title="Delete Article">
                            <FaTrash />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {articles.length === 0 && (
                  <tr><td colSpan="5" className="text-center py-4 text-muted">No news articles published.</td></tr>
                )}
              </tbody>
            </Table>
          </div>
        </>
      )}

      {/* Scholarship Add/Edit Modal */}
      <Modal show={schModal} onHide={() => setSchModal(false)} size="lg" centered>
        <Modal.Header closeButton><Modal.Title className="fw-bold text-primary">{schEditIdx !== null ? 'Edit Scholarship' : 'Add New Scholarship'}</Modal.Title></Modal.Header>
        <Form onSubmit={saveScholarship}>
          <Modal.Body>
            <Row className="g-2">
              <Col md={8}><Form.Label className="small fw-semibold">Title *</Form.Label><Form.Control required value={schForm.title} onChange={(e) => setSchForm((p) => ({ ...p, title: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Category *</Form.Label><Form.Control required value={schForm.category} onChange={(e) => setSchForm((p) => ({ ...p, category: e.target.value }))} placeholder="Merit-cum-Means" /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Provider / Organization *</Form.Label><Form.Control required value={schForm.provider} onChange={(e) => setSchForm((p) => ({ ...p, provider: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Target Audience</Form.Label><Form.Control value={schForm.target} onChange={(e) => setSchForm((p) => ({ ...p, target: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Benefit / Amount *</Form.Label><Form.Control required value={schForm.amount} onChange={(e) => setSchForm((p) => ({ ...p, amount: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Deadline *</Form.Label><Form.Control required value={schForm.deadline} onChange={(e) => setSchForm((p) => ({ ...p, deadline: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Application Mode</Form.Label><Form.Control value={schForm.applicationMode} onChange={(e) => setSchForm((p) => ({ ...p, applicationMode: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Courses Covered</Form.Label><Form.Control value={schForm.coursesCovered} onChange={(e) => setSchForm((p) => ({ ...p, coursesCovered: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Official Portal Link</Form.Label><Form.Control value={schForm.link} onChange={(e) => setSchForm((p) => ({ ...p, link: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Eligibility Criteria *</Form.Label><Form.Control as="textarea" rows={2} required value={schForm.eligibility} onChange={(e) => setSchForm((p) => ({ ...p, eligibility: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Documents Required</Form.Label><Form.Control as="textarea" rows={2} value={schForm.documentsRequired} onChange={(e) => setSchForm((p) => ({ ...p, documentsRequired: e.target.value }))} /></Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setSchModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Scholarship'}</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Article Add/Edit Modal */}
      <Modal show={artModal} onHide={() => setArtModal(false)} size="lg" centered>
        <Modal.Header closeButton><Modal.Title className="fw-bold text-primary">{artEditIdx !== null ? 'Edit Article' : 'Publish News / Article'}</Modal.Title></Modal.Header>
        <Form onSubmit={saveArticle}>
          <Modal.Body>
            <Row className="g-2">
              <Col md={12}><Form.Label className="small fw-semibold">Headline *</Form.Label><Form.Control required value={artForm.title} onChange={(e) => setArtForm((p) => ({ ...p, title: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Category *</Form.Label><Form.Control required value={artForm.category} onChange={(e) => setArtForm((p) => ({ ...p, category: e.target.value }))} /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Display Date *</Form.Label><Form.Control required value={artForm.date} onChange={(e) => setArtForm((p) => ({ ...p, date: e.target.value }))} placeholder="24 Oct 2026" /></Col>
              <Col md={4}><Form.Label className="small fw-semibold">Read Time</Form.Label><Form.Control value={artForm.readTime} onChange={(e) => setArtForm((p) => ({ ...p, readTime: e.target.value }))} placeholder="4 min read" /></Col>
              <Col md={8}><Form.Label className="small fw-semibold">Cover Image URL</Form.Label><Form.Control value={artForm.img} onChange={(e) => setArtForm((p) => ({ ...p, img: e.target.value }))} /></Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Upload Cover</Form.Label>
                <Form.Control type="file" size="sm" accept="image/*" disabled={uploadingImg} onChange={handleArtImageUpload} />
              </Col>
              <Col md={12}><Form.Label className="small fw-semibold">Summary *</Form.Label><Form.Control as="textarea" rows={2} required value={artForm.summary} onChange={(e) => setArtForm((p) => ({ ...p, summary: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Full Article Body *</Form.Label><Form.Control as="textarea" rows={5} required value={artForm.content} onChange={(e) => setArtForm((p) => ({ ...p, content: e.target.value }))} /></Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setArtModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save Article'}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Card>
  );
};

export default ContentCmsTab;
