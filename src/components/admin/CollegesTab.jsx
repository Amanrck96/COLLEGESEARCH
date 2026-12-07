import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Card, Form, Table, Button, Badge, InputGroup, Spinner, Modal, Row, Col } from 'react-bootstrap';
import { FaPlus, FaEdit, FaTrash, FaSearch, FaSyncAlt, FaImage } from 'react-icons/fa';
import { CollegeContext } from '../../contexts/CollegeContext';

const EMPTY_FORM = {
  name: '',
  shortName: '',
  city: '',
  location: '',
  state: '',
  country: 'India',
  address: '',
  phone: '',
  email: '',
  website: '',
  type: 'Private',
  ranking: 100,
  rating: 4.5,
  fees: '',
  highestPackage: '',
  averagePackage: '',
  placements: '',
  exams: '',
  about: '',
  img: '',
  published: true,
  featured: false,
  coursesText: '',
};

const CollegesTab = ({ canEdit, canDelete, showToast, onMutated }) => {
  const { fetchColleges, addCollege, updateCollege, deleteCollege, uploadImage } = useContext(CollegeContext);

  const [list, setList] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const limit = 20;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchColleges({ page, limit, q: search.trim(), admin: 'true', sortBy: 'name' });
      setList(res.colleges || []);
      setTotal(res.totalCount || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, fetchColleges, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 220);
    return () => clearTimeout(t);
  }, [loadData]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({
      name: c.name || '',
      shortName: c.shortName || '',
      city: c.city || c.location || '',
      location: c.location || c.city || '',
      state: c.state || '',
      country: c.country || 'India',
      address: c.address || '',
      phone: c.phone || '',
      email: c.email || '',
      website: c.website || '',
      type: c.type || 'Private',
      ranking: c.ranking || 100,
      rating: c.rating || 4.5,
      fees: c.fees || '',
      highestPackage: c.highestPackage || '',
      averagePackage: c.averagePackage || '',
      placements: c.placements || '',
      exams: c.exams || '',
      about: c.about || '',
      img: c.img || '',
      published: c.published !== false,
      featured: c.featured === true,
      coursesText: (c.courses || []).map((cr) => cr.title || cr.name).filter(Boolean).join(' | '),
    });
    setShowModal(true);
  };

  const handleImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await uploadImage({
        dataUrl,
        filename: form.name || file.name.replace(/\.[^.]+$/, ''),
      });
      setForm((p) => ({ ...p, img: res.url }));
      showToast(`Uploaded campus image via ${res.provider}!`, 'success');
    } catch (err) {
      showToast(err.message || 'Image upload failed (check Blob/Supabase env keys)', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const courses = form.coursesText
        ? form.coursesText.split(/[|;]/).map((s) => s.trim()).filter(Boolean).map((title) => ({
            title,
            duration: 'Full Time',
            fees: form.fees || 'Contact Institute',
            eligibility: 'As per norms',
          }))
        : [];

      const payload = {
        ...form,
        location: form.location || form.city,
        ranking: Number(form.ranking) || 100,
        rating: Number(form.rating) || 4.5,
        courses,
      };

      if (editingId) {
        await updateCollege(editingId, payload);
        showToast(`Updated "${form.name}" in database!`, 'success');
      } else {
        await addCollege(payload);
        showToast(`Created "${form.name}" in database!`, 'success');
      }
      setShowModal(false);
      await loadData();
      onMutated?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}" permanently from PostgreSQL?`)) return;
    try {
      await deleteCollege(id);
      showToast(`Deleted "${name}".`, 'info');
      await loadData();
      onMutated?.();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 pb-3 border-bottom">
        <div style={{ maxWidth: '420px', width: '100%' }}>
          <InputGroup size="sm">
            <InputGroup.Text className="bg-light"><FaSearch className="text-muted" /></InputGroup.Text>
            <Form.Control
              placeholder="Search colleges by name, city, state..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </InputGroup>
        </div>

        <div className="d-flex align-items-center gap-2">
          <Badge bg="primary" className="px-3 py-2 rounded-pill">Total: {total.toLocaleString()}</Badge>
          <Button size="sm" variant="outline-secondary" className="rounded-pill" onClick={loadData}>
            <FaSyncAlt className={loading ? 'fa-spin' : ''} />
          </Button>
          {canEdit && (
            <Button size="sm" variant="primary" className="rounded-pill px-3 fw-bold" onClick={openNew}>
              <FaPlus className="me-1" /> Add College
            </Button>
          )}
        </div>
      </div>

      <div className="table-responsive" style={{ maxHeight: '600px', overflowY: 'auto' }}>
        <Table hover className="align-middle small mb-0">
          <thead className="table-light sticky-top">
            <tr>
              <th>Image</th>
              <th>Name & Code</th>
              <th>City / State</th>
              <th>Rank / Rating</th>
              <th>Fees / Avg CTC</th>
              <th>Status</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="text-center py-5"><Spinner size="sm" className="me-2" />Loading colleges...</td></tr>
            ) : list.length > 0 ? (
              list.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.img ? (
                      <img src={c.img} alt="" style={{ width: '54px', height: '38px', objectFit: 'cover', borderRadius: '6px' }} />
                    ) : (
                      <div className="bg-light text-muted text-center rounded d-flex align-items-center justify-content-center" style={{ width: '54px', height: '38px' }}>
                        <FaImage />
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="fw-bold text-primary">{c.name}</div>
                    <div className="text-muted">ID #{c.id} {c.shortName ? `• ${c.shortName}` : ''}</div>
                  </td>
                  <td>{c.city || c.location}, {c.state}</td>
                  <td>#{c.ranking} • <span className="text-warning fw-bold">★ {c.rating}</span></td>
                  <td>
                    <div>{c.fees || '—'}</div>
                    <div className="text-muted">{c.averagePackage || '—'}</div>
                  </td>
                  <td>
                    <Badge bg={c.published ? 'success' : 'secondary'} className="me-1">{c.published ? 'Published' : 'Draft'}</Badge>
                    {c.featured && <Badge bg="warning" text="dark">Featured</Badge>}
                  </td>
                  <td className="text-end text-nowrap">
                    {canEdit && (
                      <Button size="sm" variant="link" className="text-primary p-1" onClick={() => openEdit(c)}><FaEdit /></Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="link" className="text-danger p-1" onClick={() => handleDelete(c.id, c.name)}><FaTrash /></Button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan="7" className="text-center py-5 text-muted">No colleges found. Add one manually or upload an Excel file!</td></tr>
            )}
          </tbody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top small">
          <span className="text-muted">Page {page} of {totalPages}</span>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="outline-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Add / Edit College Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary">{editingId ? 'Edit College' : 'Add New College'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSave}>
          <Modal.Body style={{ maxHeight: '75vh', overflowY: 'auto' }}>
            <Row className="g-3">
              <Col md={8}>
                <Form.Label className="small fw-semibold">College Name *</Form.Label>
                <Form.Control required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Short Name</Form.Label>
                <Form.Control value={form.shortName} onChange={(e) => setForm((p) => ({ ...p, shortName: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">City *</Form.Label>
                <Form.Control required value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value, location: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">State *</Form.Label>
                <Form.Control required value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Country</Form.Label>
                <Form.Control value={form.country} onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Type</Form.Label>
                <Form.Select value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                  {form.type && !['Private', 'Government', 'Public/Government', 'Autonomous', 'Public-Private', 'Deemed University', 'Institute of National Importance'].includes(form.type) && (
                    <option value={form.type}>{form.type}</option>
                  )}
                  <option value="Private">Private</option>
                  <option value="Government">Government</option>
                  <option value="Public/Government">Public/Government</option>
                  <option value="Autonomous">Autonomous</option>
                  <option value="Public-Private">Public-Private</option>
                  <option value="Deemed University">Deemed University</option>
                  <option value="Institute of National Importance">Institute of National Importance</option>
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Ranking</Form.Label>
                <Form.Control type="number" value={form.ranking} onChange={(e) => setForm((p) => ({ ...p, ranking: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Rating (0-5)</Form.Label>
                <Form.Control type="number" step="0.1" max="5" min="0" value={form.rating} onChange={(e) => setForm((p) => ({ ...p, rating: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Fees</Form.Label>
                <Form.Control placeholder="₹2.5 Lakhs/Year" value={form.fees} onChange={(e) => setForm((p) => ({ ...p, fees: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Highest Package</Form.Label>
                <Form.Control placeholder="₹25 LPA" value={form.highestPackage} onChange={(e) => setForm((p) => ({ ...p, highestPackage: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Average Package</Form.Label>
                <Form.Control placeholder="₹8.5 LPA" value={form.averagePackage} onChange={(e) => setForm((p) => ({ ...p, averagePackage: e.target.value }))} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Exams Accepted</Form.Label>
                <Form.Control placeholder="JEE Main, CAT, MHT CET" value={form.exams} onChange={(e) => setForm((p) => ({ ...p, exams: e.target.value }))} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Official Website</Form.Label>
                <Form.Control placeholder="https://..." value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} />
              </Col>
              <Col md={12}>
                <Form.Label className="small fw-semibold">Courses Offered (separate by | )</Form.Label>
                <Form.Control placeholder="B.Tech CSE | MBA Business Analytics | BBA" value={form.coursesText} onChange={(e) => setForm((p) => ({ ...p, coursesText: e.target.value }))} />
              </Col>
              <Col md={12}>
                <Form.Label className="small fw-semibold">About Institution</Form.Label>
                <Form.Control as="textarea" rows={2} value={form.about} onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))} />
              </Col>

              {/* Image Upload OR Image URL */}
              <Col md={12}>
                <Card className="p-3 bg-light border">
                  <Form.Label className="small fw-bold mb-2">Campus Image (Upload File OR Paste URL)</Form.Label>
                  <Row className="g-3 align-items-center">
                    <Col md={3}>
                      {form.img ? (
                        <img src={form.img} alt="Preview" className="w-100 rounded border" style={{ height: '85px', objectFit: 'cover' }} />
                      ) : (
                        <div className="bg-white border rounded text-muted small d-flex align-items-center justify-content-center" style={{ height: '85px' }}>No Image</div>
                      )}
                    </Col>
                    <Col md={9}>
                      <Form.Control
                        type="file"
                        accept="image/*"
                        size="sm"
                        className="mb-2"
                        disabled={uploadingImg}
                        onChange={handleImageFile}
                      />
                      <Form.Control
                        size="sm"
                        placeholder="Or paste image URL (auto-hosted when saved)"
                        value={form.img}
                        onChange={(e) => setForm((p) => ({ ...p, img: e.target.value }))}
                      />
                      {uploadingImg && <div className="small text-primary mt-1"><Spinner size="sm" className="me-1" /> Uploading image to cloud storage...</div>}
                    </Col>
                  </Row>
                </Card>
              </Col>

              <Col md={6}>
                <Form.Check
                  type="switch"
                  id="col-pub"
                  label="Published (visible on public website)"
                  checked={form.published}
                  onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
                />
              </Col>
              <Col md={6}>
                <Form.Check
                  type="switch"
                  id="col-feat"
                  label="Featured (show on Home Page)"
                  checked={form.featured}
                  onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving || uploadingImg}>
              {saving ? 'Saving to DB...' : editingId ? 'Save Changes' : 'Create College'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Card>
  );
};

export default CollegesTab;
