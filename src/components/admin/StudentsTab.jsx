import React, { useState, useEffect, useCallback } from 'react';
import { Card, Form, Table, Button, Badge, InputGroup, Spinner, Modal, Row, Col, Nav } from 'react-bootstrap';
import { FaSearch, FaFileExcel, FaSyncAlt, FaEye, FaUserGraduate, FaClock, FaTrash } from 'react-icons/fa';
import * as XLSX from 'xlsx';

const STATUS_BADGE = {
  Active: 'success',
  Contacted: 'info',
  Priority: 'warning',
  Inactive: 'secondary',
};

const ACTION_BADGE = {
  REGISTER: 'success',
  LOGIN: 'primary',
  LOGOUT: 'secondary',
  SEARCH: 'info',
  COLLEGE_VIEW: 'dark',
  COLLEGE_SAVE: 'warning',
  COLLEGE_UNSAVE: 'secondary',
  COMPARE: 'primary',
  LEAD_SUBMIT: 'success',
  REVIEW_SUBMIT: 'warning',
  TIME_SPENT: 'light',
  PASSWORD_RESET: 'danger',
  PROFILE_UPDATE: 'info',
};

const StudentsTab = ({ buildFetchOpts, canEdit, canDelete, showToast, onMutated }) => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [hasLeadsFilter, setHasLeadsFilter] = useState('All');
  const [activeWindow, setActiveWindow] = useState('All');

  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState('timeline');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [adminStatus, setAdminStatus] = useState('Active');
  const [adminNotes, setAdminNotes] = useState('');
  const [editProfile, setEditProfile] = useState({ name: '', phone: '', targetCourse: '', preferredState: '' });
  const [savingAdmin, setSavingAdmin] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ action: 'list' });
      if (q.trim()) sp.set('q', q.trim());
      if (statusFilter !== 'All') sp.set('status', statusFilter);
      if (hasLeadsFilter !== 'All') sp.set('hasLeads', hasLeadsFilter);
      if (activeWindow !== 'All') sp.set('activeWindow', activeWindow);

      const res = await fetch(`/api/students?${sp.toString()}`, buildFetchOpts());
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load students');
      setStudents(data.students || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, hasLeadsFilter, activeWindow, buildFetchOpts, showToast]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 200);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const openStudentProfile = async (studentId) => {
    setLoadingDetail(true);
    setDetailTab('timeline');
    setActionFilter('ALL');
    try {
      const res = await fetch(`/api/students?action=detail&id=${encodeURIComponent(studentId)}`, buildFetchOpts());
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load student profile');
      setDetail(data);
      setAdminStatus(data.student.status || 'Active');
      setAdminNotes(data.student.adminNotes || '');
      setEditProfile({
        name: data.student.name || '',
        phone: data.student.phone || '',
        targetCourse: data.student.targetCourse || '',
        preferredState: data.student.preferredState || '',
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveAdminNotes = async (e) => {
    e.preventDefault();
    if (!detail?.student?.id) return;
    setSavingAdmin(true);
    try {
      const res = await fetch(
        '/api/students?action=admin-update',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: detail.student.id,
            status: adminStatus,
            adminNotes,
            ...editProfile,
          }),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update student CRM fields');
      setDetail((prev) => ({ ...prev, student: data.student }));
      setStudents((prev) => prev.map((s) => (s.id === data.student.id ? { ...s, ...data.student } : s)));
      onMutated?.();
      showToast('Student profile, status & notes updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleDeleteStudent = async (studentObj) => {
    if (!studentObj?.id) return;
    if (!window.confirm(`Permanently delete student ${studentObj.studentCode} (${studentObj.name}) and their activity logs?`)) return;
    try {
      const res = await fetch(`/api/students?action=admin-delete&id=${studentObj.id}`, buildFetchOpts({ method: 'DELETE' }));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setStudents((prev) => prev.filter((s) => s.id !== studentObj.id));
      if (detail?.student?.id === studentObj.id) setDetail(null);
      onMutated?.();
      showToast(`Deleted student ${studentObj.studentCode}`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportStudentsExcel = () => {
    const rows = students.map((s) => ({
      'Student ID': s.studentCode,
      Name: s.name,
      Email: s.email,
      Phone: s.phone,
      'Target Course': s.targetCourse,
      'Preferred State': s.preferredState,
      Status: s.status,
      Leads: s.leadsCount || 0,
      'Saved Colleges': s.savedCount || 0,
      'College Views': s.viewsCount || 0,
      Searches: s.searchesCount || 0,
      'Last Active': s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString() : '',
      'Registered At': s.createdAt ? new Date(s.createdAt).toLocaleString() : '',
      'Admin Notes': s.adminNotes || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, `CollegeCompass_Students_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`Exported ${rows.length} students to Excel`, 'success');
  };

  const handleExportSingleStudentExcel = () => {
    if (!detail?.student) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        {
          'Student ID': detail.student.studentCode,
          Name: detail.student.name,
          Email: detail.student.email,
          Phone: detail.student.phone,
          Status: detail.student.status,
          'Target Course': detail.student.targetCourse,
          'Preferred State': detail.student.preferredState,
          'Admin Notes': detail.student.adminNotes,
          'Last Active': detail.student.lastActiveAt,
        },
      ]),
      'Profile'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        (detail.timeline || []).map((ev) => ({
          Timestamp: new Date(ev.createdAt).toLocaleString(),
          Action: ev.activityType,
          Page: ev.pagePath,
          College: ev.collegeName || '',
          Details: JSON.stringify(ev.metadata || {}),
        }))
      ),
      'ActivityTimeline'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        (detail.leads || []).map((l) => ({
          Created: new Date(l.createdAt).toLocaleString(),
          College: l.college,
          Course: l.course,
          Source: l.sourcePage,
          Status: l.status,
          Notes: l.notes,
        }))
      ),
      'Leads'
    );
    XLSX.writeFile(wb, `${detail.student.studentCode}_Activity_Report.xlsx`);
    showToast(`Exported full profile & timeline for ${detail.student.studentCode}`, 'success');
  };

  const filteredTimeline = (detail?.timeline || []).filter(
    (ev) => actionFilter === 'ALL' || ev.activityType === actionFilter
  );

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h5 className="fw-bold text-primary mb-1">
            <FaUserGraduate className="me-2" />Students Directory &amp; Activity CRM
          </h5>
          <span className="text-muted small">
            Track registered students, college views, searches, saves, comparisons &amp; linked inquiries in real time.
          </span>
        </div>
        <div className="d-flex gap-2">
          <Button size="sm" variant="outline-secondary" className="rounded-pill px-3" onClick={loadStudents}>
            <FaSyncAlt className={loading ? 'fa-spin me-1' : 'me-1'} /> Refresh
          </Button>
          <Button size="sm" variant="success" className="rounded-pill px-3" onClick={handleExportStudentsExcel}>
            <FaFileExcel className="me-1" /> Export Students ({students.length})
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Row className="g-2 mb-3">
        <Col md={4}>
          <InputGroup size="sm">
            <InputGroup.Text className="bg-light"><FaSearch className="text-muted" /></InputGroup.Text>
            <Form.Control
              placeholder="Search Student ID (STU-...), name, email, phone..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </InputGroup>
        </Col>
        <Col md={2}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Contacted">Contacted</option>
            <option value="Priority">Priority</option>
            <option value="Inactive">Inactive</option>
          </Form.Select>
        </Col>
        <Col md={3}>
          <Form.Select size="sm" value={hasLeadsFilter} onChange={(e) => setHasLeadsFilter(e.target.value)}>
            <option value="All">Leads: Any</option>
            <option value="yes">Has Inquiries / Leads</option>
            <option value="no">No Leads Yet</option>
          </Form.Select>
        </Col>
        <Col md={3}>
          <Form.Select size="sm" value={activeWindow} onChange={(e) => setActiveWindow(e.target.value)}>
            <option value="All">Last Active: Any Time</option>
            <option value="now">Active Now (15 min)</option>
            <option value="today">Active Today</option>
            <option value="7d">Active Last 7 Days</option>
          </Form.Select>
        </Col>
      </Row>

      <div className="table-responsive" style={{ maxHeight: '580px', overflowY: 'auto' }}>
        <Table hover className="align-middle small mb-0">
          <thead className="table-light sticky-top">
            <tr>
              <th>Student ID</th>
              <th>Student Details</th>
              <th>Targets</th>
              <th>Activity Metrics</th>
              <th>Status</th>
              <th>Last Active</th>
              <th className="text-end">Profile</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="text-center py-5"><Spinner size="sm" className="me-2" />Loading students...</td></tr>
            ) : students.length > 0 ? (
              students.map((s) => (
                <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => openStudentProfile(s.id)}>
                  <td><Badge bg="dark">{s.studentCode}</Badge></td>
                  <td>
                    <div className="fw-bold text-primary">{s.name}</div>
                    <div className="text-muted">{s.email || '—'} {s.phone ? `• ${s.phone}` : ''}</div>
                  </td>
                  <td>
                    <div>{s.targetCourse || 'Any Stream'}</div>
                    <div className="text-muted">{s.preferredState || 'India'}</div>
                  </td>
                  <td>
                    <Badge bg="success" className="me-1">{s.leadsCount || 0} Leads</Badge>
                    <Badge bg="info" text="dark" className="me-1">{s.viewsCount || 0} Views</Badge>
                    <Badge bg="warning" text="dark" className="me-1">{s.savedCount || 0} Saved</Badge>
                    <Badge bg="light" text="dark" className="border">{s.searchesCount || 0} Searches</Badge>
                  </td>
                  <td><Badge bg={STATUS_BADGE[s.status] || 'secondary'}>{s.status}</Badge></td>
                  <td className="text-muted text-nowrap">
                    <FaClock className="me-1" />{s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString() : '—'}
                  </td>
                  <td className="text-end text-nowrap">
                    <Button
                      size="sm"
                      variant="outline-primary"
                      className="rounded-pill px-3 me-1"
                      onClick={(e) => { e.stopPropagation(); openStudentProfile(s.id); }}
                    >
                      <FaEye className="me-1" /> Timeline
                    </Button>
                    {canDelete && (
                      <Button
                        size="sm"
                        variant="link"
                        className="text-danger p-1"
                        title="Delete Student"
                        onClick={(e) => { e.stopPropagation(); handleDeleteStudent(s); }}
                      >
                        <FaTrash />
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan="7" className="text-center py-5 text-muted">No registered students matching filters.</td></tr>
            )}
          </tbody>
        </Table>
      </div>

      {/* Full Student Profile & Chronological Activity Timeline Modal */}
      <Modal show={Boolean(detail) || loadingDetail} onHide={() => setDetail(null)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary d-flex align-items-center gap-2 flex-wrap">
            <span>{detail?.student?.name || 'Loading Student Profile...'}</span>
            {detail?.student && <Badge bg="dark">{detail.student.studentCode}</Badge>}
            {detail?.student && <Badge bg={STATUS_BADGE[detail.student.status] || 'secondary'}>{detail.student.status}</Badge>}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: '78vh', overflowY: 'auto' }}>
          {loadingDetail || !detail ? (
            <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
          ) : (
            <>
              <Row className="g-3 mb-4">
                <Col md={7}>
                  <Card className="bg-light border-0 p-3 h-100 small">
                    <div className="fw-bold text-dark mb-2">Student Identity &amp; Preferences</div>
                    <div><strong>Email:</strong> {detail.student.email || '—'} • <strong>Phone:</strong> {detail.student.phone || '—'}</div>
                    <div><strong>Target Course:</strong> {detail.student.targetCourse || 'Not set'} • <strong>Preferred State:</strong> {detail.student.preferredState || 'India'}</div>
                    <div><strong>Registered:</strong> {new Date(detail.student.createdAt).toLocaleString()} • <strong>Last Active:</strong> {new Date(detail.student.lastActiveAt).toLocaleString()}</div>
                    <div className="mt-2 d-flex gap-2 flex-wrap">
                      <Badge bg="primary">{(detail.timeline || []).length} Timeline Events</Badge>
                      <Badge bg="warning" text="dark">{(detail.savedColleges || []).length} Saved</Badge>
                      <Badge bg="info" text="dark">{(detail.viewedColleges || []).length} Viewed Colleges</Badge>
                      <Badge bg="success">{(detail.leads || []).length} Inquiries/Leads</Badge>
                    </div>
                  </Card>
                </Col>
                <Col md={5}>
                  <Card className="border p-3 h-100 small">
                    <Form onSubmit={handleSaveAdminNotes}>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold text-primary">Counselor CRM Controls</span>
                        <Button size="sm" variant="outline-success" type="button" onClick={handleExportSingleStudentExcel}>
                          <FaFileExcel className="me-1" /> Export Excel
                        </Button>
                      </div>
                      <Row className="g-2 mb-2">
                        <Col sm={6}>
                          <Form.Label className="mb-1 fw-semibold">Name</Form.Label>
                          <Form.Control size="sm" value={editProfile.name} onChange={(e) => setEditProfile((p) => ({ ...p, name: e.target.value }))} disabled={!canEdit} />
                        </Col>
                        <Col sm={6}>
                          <Form.Label className="mb-1 fw-semibold">Phone</Form.Label>
                          <Form.Control size="sm" value={editProfile.phone} onChange={(e) => setEditProfile((p) => ({ ...p, phone: e.target.value }))} disabled={!canEdit} />
                        </Col>
                        <Col sm={6}>
                          <Form.Label className="mb-1 fw-semibold">Target Course</Form.Label>
                          <Form.Control size="sm" value={editProfile.targetCourse} onChange={(e) => setEditProfile((p) => ({ ...p, targetCourse: e.target.value }))} disabled={!canEdit} />
                        </Col>
                        <Col sm={6}>
                          <Form.Label className="mb-1 fw-semibold">Preferred State</Form.Label>
                          <Form.Control size="sm" value={editProfile.preferredState} onChange={(e) => setEditProfile((p) => ({ ...p, preferredState: e.target.value }))} disabled={!canEdit} />
                        </Col>
                      </Row>
                      <Form.Group className="mb-2">
                        <Form.Label className="mb-1 fw-semibold">Status</Form.Label>
                        <Form.Select size="sm" value={adminStatus} onChange={(e) => setAdminStatus(e.target.value)} disabled={!canEdit}>
                          <option value="Active">Active</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Priority">Priority</option>
                          <option value="Inactive">Inactive</option>
                        </Form.Select>
                      </Form.Group>
                      <Form.Group className="mb-2">
                        <Form.Label className="mb-1 fw-semibold">CRM Admin Notes</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={2}
                          size="sm"
                          value={adminNotes}
                          onChange={(e) => setAdminNotes(e.target.value)}
                          disabled={!canEdit}
                          placeholder="Counselor assessment, callback summary..."
                        />
                      </Form.Group>
                      {canEdit && (
                        <Button type="submit" size="sm" variant="primary" className="w-100" disabled={savingAdmin}>
                          {savingAdmin ? 'Saving...' : 'Save Student Changes'}
                        </Button>
                      )}
                    </Form>
                  </Card>
                </Col>
              </Row>

              <Nav variant="tabs" className="mb-3 small fw-semibold">
                <Nav.Item>
                  <Nav.Link active={detailTab === 'timeline'} onClick={() => setDetailTab('timeline')} style={{ cursor: 'pointer' }}>
                    Activity Timeline ({(detail.timeline || []).length})
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link active={detailTab === 'saved'} onClick={() => setDetailTab('saved')} style={{ cursor: 'pointer' }}>
                    Saved Colleges ({(detail.savedColleges || []).length})
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link active={detailTab === 'viewed'} onClick={() => setDetailTab('viewed')} style={{ cursor: 'pointer' }}>
                    Viewed Colleges ({(detail.viewedColleges || []).length})
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link active={detailTab === 'searches'} onClick={() => setDetailTab('searches')} style={{ cursor: 'pointer' }}>
                    Search History ({(detail.searchHistory || []).length})
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link active={detailTab === 'leads'} onClick={() => setDetailTab('leads')} style={{ cursor: 'pointer' }}>
                    Inquiries / Leads ({(detail.leads || []).length})
                  </Nav.Link>
                </Nav.Item>
              </Nav>

              {detailTab === 'timeline' && (
                <div>
                  <div className="d-flex justify-content-end mb-2">
                    <Form.Select size="sm" style={{ width: 'auto' }} value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
                      <option value="ALL">All Actions</option>
                      {Object.keys(ACTION_BADGE).map((act) => (
                        <option key={act} value={act}>{act}</option>
                      ))}
                    </Form.Select>
                  </div>
                  <div className="table-responsive" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                    <Table size="sm" hover className="small mb-0">
                      <thead className="table-light sticky-top">
                        <tr><th>Timestamp</th><th>Action</th><th>Page / Target</th><th>Details</th></tr>
                      </thead>
                      <tbody>
                        {filteredTimeline.map((ev) => (
                          <tr key={ev.id}>
                            <td className="text-muted text-nowrap">{new Date(ev.createdAt).toLocaleString()}</td>
                            <td>
                              <Badge bg={ACTION_BADGE[ev.activityType] || 'secondary'} text={ACTION_BADGE[ev.activityType] === 'light' ? 'dark' : undefined}>
                                {ev.activityType}
                              </Badge>
                            </td>
                            <td>
                              <span className="fw-semibold">{ev.collegeName || ev.pagePath || '—'}</span>
                            </td>
                            <td className="text-muted">
                              {ev.activityType === 'SEARCH'
                                ? `q="${ev.metadata?.q || ''}" | filters=${JSON.stringify(ev.metadata?.filters || {})} (${ev.metadata?.resultsCount ?? '?'} hits)`
                                : ev.activityType === 'TIME_SPENT'
                                ? `${ev.metadata?.durationSeconds || 0}s on ${ev.pagePath}`
                                : Object.keys(ev.metadata || {}).length > 0
                                ? JSON.stringify(ev.metadata)
                                : '—'}
                            </td>
                          </tr>
                        ))}
                        {filteredTimeline.length === 0 && (
                          <tr><td colSpan="4" className="text-center py-4 text-muted">No recorded actions for this filter.</td></tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                </div>
              )}

              {detailTab === 'saved' && (
                <Table size="sm" hover className="small">
                  <thead className="table-light"><tr><th>College</th><th>Location</th><th>Fees</th><th>Rating</th></tr></thead>
                  <tbody>
                    {(detail.savedColleges || []).map((c) => (
                      <tr key={c.id}><td className="fw-bold">{c.name}</td><td>{c.city}, {c.state}</td><td>{c.fees}</td><td>★ {c.rating}</td></tr>
                    ))}
                  </tbody>
                </Table>
              )}

              {detailTab === 'viewed' && (
                <Table size="sm" hover className="small">
                  <thead className="table-light"><tr><th>College</th><th>Location</th><th>Last Viewed</th></tr></thead>
                  <tbody>
                    {(detail.viewedColleges || []).map((c) => (
                      <tr key={c.id}><td className="fw-bold">{c.name}</td><td>{c.city}, {c.state}</td><td>{c.viewedAt ? new Date(c.viewedAt).toLocaleString() : '—'}</td></tr>
                    ))}
                  </tbody>
                </Table>
              )}

              {detailTab === 'searches' && (
                <Table size="sm" hover className="small">
                  <thead className="table-light"><tr><th>Time</th><th>Keywords</th><th>Filters Used</th><th>Results</th></tr></thead>
                  <tbody>
                    {(detail.searchHistory || []).map((s) => (
                      <tr key={s.id}>
                        <td>{new Date(s.createdAt).toLocaleString()}</td>
                        <td className="fw-semibold">{s.query || '(filter search)'}</td>
                        <td>{JSON.stringify(s.filters || {})}</td>
                        <td>{s.resultsCount ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}

              {detailTab === 'leads' && (
                <Table size="sm" hover className="small">
                  <thead className="table-light"><tr><th>Date</th><th>College</th><th>Course</th><th>Source</th><th>Status</th><th>Notes</th></tr></thead>
                  <tbody>
                    {(detail.leads || []).map((l) => (
                      <tr key={l.id}>
                        <td>{new Date(l.createdAt).toLocaleString()}</td>
                        <td className="fw-bold">{l.college || 'General'}</td>
                        <td>{l.course || '—'}</td>
                        <td>{l.sourcePage}</td>
                        <td><Badge bg="primary">{l.status}</Badge></td>
                        <td>{l.notes || l.message || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </>
          )}
        </Modal.Body>
      </Modal>
    </Card>
  );
};

export default StudentsTab;
