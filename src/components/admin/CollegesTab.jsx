import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Card, Form, Table, Button, Badge, InputGroup, Spinner, Modal, Row, Col } from 'react-bootstrap';
import { FaPlus, FaEdit, FaTrash, FaSearch, FaSyncAlt, FaImage, FaExternalLinkAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { CollegeContext } from '../../contexts/CollegeContext';
import { uploadImageFile } from '../../utils/uploadHelper';
import { formatFeeDisplay } from '../../../shared/feeUtils';

const EMPTY_COURSE_ROW = {
  title: '',
  duration: '4 Years',
  fees: '',
  eligibility: 'As per norms',
};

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
  ownership: '',
  ranking: 100,
  rating: 4.5,
  fees: '',
  feeMin: '',
  feeMax: '',
  feeCurrency: 'INR',
  highestPackage: '',
  averagePackage: '',
  placements: '',
  topRecruiters: '',
  exams: '',
  about: '',
  img: '',
  published: true,
  featured: false,
  coursesList: [],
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
    const parsedCourses = Array.isArray(c.courses)
      ? c.courses
          .map((cr) => ({
            title: cr.title || cr.name || '',
            duration: cr.duration || 'Full Time',
            fees: cr.fees || cr.fee || '',
            eligibility: cr.eligibility || 'As per norms',
          }))
          .filter((cr) => cr.title)
      : [];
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
      ownership: c.ownership || '',
      ranking: c.ranking || 100,
      rating: c.rating || 4.5,
      fees: c.rawFees ?? (c.fees === 'Fee not available' ? '' : c.fees || ''),
      feeMin: c.feeMin != null ? String(c.feeMin) : '',
      feeMax: c.feeMax != null ? String(c.feeMax) : '',
      feeCurrency: c.feeCurrency || 'INR',
      highestPackage: c.highestPackage || '',
      averagePackage: c.averagePackage || '',
      placements: c.placements || '',
      topRecruiters: c.topRecruiters || '',
      exams: c.exams || '',
      about: c.about || '',
      img: c.img || '',
      published: c.published !== false,
      featured: c.featured === true,
      coursesList: parsedCourses,
    });
    setShowModal(true);
  };

  const handleImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadImageFile(
        ({ dataUrl, filename }) => uploadImage({ dataUrl, filename: form.name || filename }),
        file
      );
      setForm((p) => ({ ...p, img: url }));
      showToast('Uploaded campus image to cloud storage!', 'success');
    } catch (err) {
      showToast(err.message || 'Image upload failed (check Blob/Supabase env keys)', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const updateCourseRow = (idx, key, val) => {
    setForm((p) => ({
      ...p,
      coursesList: (p.coursesList || []).map((row, i) => (i === idx ? { ...row, [key]: val } : row)),
    }));
  };

  const addCourseRow = () => {
    setForm((p) => ({
      ...p,
      coursesList: [
        ...(p.coursesList || []),
        { ...EMPTY_COURSE_ROW, fees: p.fees || '' },
      ],
    }));
  };

  const removeCourseRow = (idx) => {
    setForm((p) => ({
      ...p,
      coursesList: (p.coursesList || []).filter((_, i) => i !== idx),
    }));
  };

  const applyBaseFeeToAllCourses = () => {
    if (!form.fees?.trim()) {
      showToast('Enter a Summary Fees amount above first.', 'warning');
      return;
    }
    setForm((p) => ({
      ...p,
      coursesList: (p.coursesList || []).map((row) => ({ ...row, fees: p.fees.trim() })),
    }));
    showToast(`Applied "${form.fees.trim()}" to all ${(form.coursesList || []).length} courses. Click Save Changes to persist.`, 'info');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const courses = (form.coursesList || [])
        .map((cr) => ({
          title: String(cr.title || '').trim(),
          duration: String(cr.duration || 'Full Time').trim(),
          fees: String(cr.fees || '').trim(),
          eligibility: String(cr.eligibility || 'As per norms').trim(),
        }))
        .filter((cr) => cr.title);

      const { coursesList: _unused, ...restForm } = form;
      const hasNumericRange = form.feeMin !== '' || form.feeMax !== '';
      const clearFees = !form.fees?.trim() && !hasNumericRange && courses.every((cr) => !cr.fees);
      const payload = {
        ...restForm,
        location: form.location || form.city,
        ranking: Number(form.ranking) || 100,
        rating: Number(form.rating) || 4.5,
        feeMin: form.feeMin !== '' ? Number(form.feeMin) : '',
        feeMax: form.feeMax !== '' ? Number(form.feeMax) : '',
        feeCurrency: form.feeCurrency || 'INR',
        clearFees,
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
              placeholder="Search colleges by ID (#161), name, city, state..."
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
                    <Button
                      as={Link}
                      to={`/colleges/${c.id}`}
                      target="_blank"
                      size="sm"
                      variant="link"
                      className="text-secondary p-1"
                      title="Open Live Public Page"
                    >
                      <FaExternalLinkAlt size={12} />
                    </Button>
                    {canEdit && (
                      <Button size="sm" variant="link" className="text-primary p-1" onClick={() => openEdit(c)} title="Edit College & Fees"><FaEdit /></Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="link" className="text-danger p-1" onClick={() => handleDelete(c.id, c.name)} title="Delete College"><FaTrash /></Button>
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
      <Modal show={showModal} onHide={() => setShowModal(false)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary">{editingId ? `Edit College #${editingId}` : 'Add New College'}</Modal.Title>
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
              <Col md={3}>
                <Form.Label className="small fw-semibold">Fee Currency</Form.Label>
                <Form.Select value={form.feeCurrency} onChange={(e) => setForm((p) => ({ ...p, feeCurrency: e.target.value }))}>
                  <option value="INR">INR (₹ / Year)</option>
                  <option value="USD">USD ($ / Year)</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="small fw-semibold">Min Annual Fee ({form.feeCurrency || 'INR'})</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  placeholder="e.g. 120000"
                  value={form.feeMin}
                  onChange={(e) => setForm((p) => ({ ...p, feeMin: e.target.value }))}
                />
              </Col>
              <Col md={3}>
                <Form.Label className="small fw-semibold">Max Annual Fee ({form.feeCurrency || 'INR'})</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  placeholder="e.g. 350000"
                  value={form.feeMax}
                  onChange={(e) => setForm((p) => ({ ...p, feeMax: e.target.value }))}
                />
              </Col>
              <Col md={3}>
                <Form.Label className="small fw-semibold">Fee Display / Text Fallback</Form.Label>
                <Form.Control
                  placeholder="e.g. ₹1.2L/year"
                  value={form.fees}
                  onChange={(e) => setForm((p) => ({ ...p, fees: e.target.value }))}
                />
                <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                  Public badge preview:{' '}
                  <strong className="text-dark">
                    {formatFeeDisplay({
                      feeMin: form.feeMin !== '' ? Number(form.feeMin) : null,
                      feeMax: form.feeMax !== '' ? Number(form.feeMax) : null,
                      feeCurrency: form.feeCurrency || 'INR',
                      fees: form.fees,
                      courses: form.coursesList,
                    })}
                  </strong>
                </div>
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Highest Package</Form.Label>
                <Form.Control placeholder="₹25 LPA" value={form.highestPackage} onChange={(e) => setForm((p) => ({ ...p, highestPackage: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Average Package</Form.Label>
                <Form.Control placeholder="₹8.5 LPA" value={form.averagePackage} onChange={(e) => setForm((p) => ({ ...p, averagePackage: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Phone</Form.Label>
                <Form.Control value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Email</Form.Label>
                <Form.Control value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Official Website</Form.Label>
                <Form.Control placeholder="https://..." value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Exams Accepted</Form.Label>
                <Form.Control placeholder="JEE Main, CAT, MHT CET" value={form.exams} onChange={(e) => setForm((p) => ({ ...p, exams: e.target.value }))} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Top Recruiters / Placement Note</Form.Label>
                <Form.Control placeholder="TCS, Infosys, Microsoft..." value={form.topRecruiters} onChange={(e) => setForm((p) => ({ ...p, topRecruiters: e.target.value }))} />
              </Col>

              {/* Structured Courses, Fees / Amounts, Duration & Eligibility Editor */}
              <Col md={12}>
                <Card className="p-3 bg-light border">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <div>
                      <Form.Label className="small fw-bold mb-0 text-primary">
                        Courses, Fees / Amounts, Duration &amp; Eligibility ({(form.coursesList || []).length})
                      </Form.Label>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Edit individual course fees (amount), duration, and eligibility shown on the public Courses &amp; Fees tab.
                      </div>
                    </div>
                    <div className="d-flex gap-2 flex-wrap">
                      {(form.coursesList || []).length > 0 && (
                        <Button type="button" size="sm" variant="outline-secondary" className="rounded-pill px-3" onClick={applyBaseFeeToAllCourses}>
                          Apply Summary Fee to All
                        </Button>
                      )}
                      <Button type="button" size="sm" variant="primary" className="rounded-pill px-3" onClick={addCourseRow}>
                        <FaPlus className="me-1" /> Add Course
                      </Button>
                    </div>
                  </div>

                  {(form.coursesList || []).length > 0 ? (
                    <div className="table-responsive" style={{ maxHeight: '260px', overflowY: 'auto' }}>
                      <Table size="sm" bordered className="bg-white align-middle mb-0 small">
                        <thead className="table-light sticky-top">
                          <tr>
                            <th style={{ minWidth: '180px' }}>Program / Course Name</th>
                            <th style={{ minWidth: '110px' }}>Duration</th>
                            <th style={{ minWidth: '165px' }}>Fees / Amount</th>
                            <th style={{ minWidth: '170px' }}>Eligibility</th>
                            <th style={{ width: '42px' }} />
                          </tr>
                        </thead>
                        <tbody>
                          {(form.coursesList || []).map((cr, idx) => (
                            <tr key={idx}>
                              <td>
                                <Form.Control
                                  size="sm"
                                  required
                                  value={cr.title}
                                  placeholder="e.g. B.Tech in CSE"
                                  onChange={(e) => updateCourseRow(idx, 'title', e.target.value)}
                                />
                              </td>
                              <td>
                                <Form.Control
                                  size="sm"
                                  value={cr.duration}
                                  placeholder="4 Years"
                                  onChange={(e) => updateCourseRow(idx, 'duration', e.target.value)}
                                />
                              </td>
                              <td>
                                <Form.Control
                                  size="sm"
                                  value={cr.fees}
                                  placeholder="₹4.5 Lakhs - ₹8.5 Lakhs"
                                  onChange={(e) => updateCourseRow(idx, 'fees', e.target.value)}
                                />
                              </td>
                              <td>
                                <Form.Control
                                  size="sm"
                                  value={cr.eligibility}
                                  placeholder="10+2 with 60% PCM"
                                  onChange={(e) => updateCourseRow(idx, 'eligibility', e.target.value)}
                                />
                              </td>
                              <td className="text-center">
                                <Button type="button" size="sm" variant="link" className="text-danger p-0" onClick={() => removeCourseRow(idx)} title="Remove Course">
                                  <FaTrash />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <div className="text-muted small py-2 text-center bg-white rounded border">
                      No courses listed yet. Click <strong>+ Add Course</strong> to add programs with custom fee amounts.
                    </div>
                  )}
                </Card>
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
