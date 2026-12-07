import React, { useState, useEffect, useCallback } from 'react';
import { Card, Form, Table, Button, Badge, InputGroup, Spinner, Modal, Row, Col } from 'react-bootstrap';
import { FaSearch, FaFileExcel, FaEdit, FaTrash, FaSyncAlt, FaPlus } from 'react-icons/fa';
import * as XLSX from 'xlsx';

const LEAD_STATUSES = ['New', 'Contacted', 'Interested', 'Closed'];

const STATUS_BADGE = {
  New: 'primary',
  Contacted: 'info',
  Interested: 'warning',
  Closed: 'success',
};

const LeadsTab = ({ buildFetchOpts, canEdit, canDelete, showToast, onMutated }) => {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');

  const [editingLead, setEditingLead] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', phone: '', email: '', college: '', course: '', status: 'New', assignedTo: '', notes: '', sourcePage: 'Admin Manual' });

  const handleCreateLead = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        '/api/leads',
        buildFetchOpts({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newLead),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not add lead');
      setShowAddModal(false);
      setNewLead({ name: '', phone: '', email: '', college: '', course: '', status: 'New', assignedTo: '', notes: '', sourcePage: 'Admin Manual' });
      await loadLeads();
      onMutated?.();
      showToast('Lead added to CRM!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (statusFilter !== 'All') sp.set('status', statusFilter);
      if (sourceFilter !== 'All') sp.set('sourcePage', sourceFilter);

      const res = await fetch(`/api/leads?${sp.toString()}`, buildFetchOpts());
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load leads');
      setLeads(data.leads || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, sourceFilter, buildFetchOpts, showToast]);

  useEffect(() => {
    const t = setTimeout(loadLeads, 200);
    return () => clearTimeout(t);
  }, [loadLeads]);

  const handleExportExcel = () => {
    const rows = leads.map((l) => ({
      ID: l.id,
      'Student ID': l.studentCode || 'Guest',
      Name: l.name,
      Phone: l.phone,
      Email: l.email,
      College: l.college,
      Course: l.course,
      'Source Page': l.sourcePage,
      Status: l.status,
      'Assigned To': l.assignedTo,
      Notes: l.notes,
      Message: l.message,
      'Created At': l.createdAt ? new Date(l.createdAt).toLocaleString() : '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `CollegeCompass_Leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast(`Exported ${rows.length} leads to Excel`, 'success');
  };

  const handleSaveLead = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        '/api/leads',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingLead.id,
            status: editingLead.status,
            assignedTo: editingLead.assignedTo,
            notes: editingLead.notes,
          }),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update lead');
      setLeads((prev) => prev.map((l) => (l.id === editingLead.id ? data.lead : l)));
      setEditingLead(null);
      onMutated?.();
      showToast('Lead updated successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async (id) => {
    if (!window.confirm('Delete this lead permanently from database?')) return;
    try {
      const res = await fetch(`/api/leads?id=${id}`, buildFetchOpts({ method: 'DELETE' }));
      if (!res.ok) throw new Error('Delete failed');
      setLeads((prev) => prev.filter((l) => l.id !== id));
      onMutated?.();
      showToast('Lead deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <Card className="border-0 shadow-sm p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h5 className="fw-bold text-primary mb-1">Leads & Inquiries CRM</h5>
          <span className="text-muted small">Every Contact, Callback Request, and Apply Inquiry submitted anywhere on the website appears here instantly.</span>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          {canEdit && (
            <Button size="sm" variant="primary" className="rounded-pill px-3" onClick={() => setShowAddModal(true)}>
              <FaPlus className="me-1" /> Add Lead
            </Button>
          )}
          <Button size="sm" variant="outline-secondary" className="rounded-pill px-3" onClick={loadLeads}>
            <FaSyncAlt className={loading ? 'fa-spin me-1' : 'me-1'} /> Refresh
          </Button>
          <Button size="sm" variant="success" className="rounded-pill px-3" onClick={handleExportExcel}>
            <FaFileExcel className="me-1" /> Export Excel ({leads.length})
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Row className="g-2 mb-3">
        <Col md={5}>
          <InputGroup size="sm">
            <InputGroup.Text className="bg-light"><FaSearch className="text-muted" /></InputGroup.Text>
            <Form.Control
              placeholder="Search Student ID (STU-...), name, phone, email, college, notes..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </InputGroup>
        </Col>
        <Col md={3}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Form.Select>
        </Col>
        <Col md={4}>
          <Form.Select size="sm" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="All">All Source Pages</option>
            <option value="Apply Inquiry">Apply Inquiry</option>
            <option value="Callback Request">Callback Request</option>
            <option value="Contact">Contact Page</option>
            <option value="Newsletter">Newsletter Signup</option>
            <option value="Legacy Import">Legacy Import</option>
          </Form.Select>
        </Col>
      </Row>

      <div className="table-responsive" style={{ maxHeight: '580px', overflowY: 'auto' }}>
        <Table hover className="align-middle small mb-0">
          <thead className="table-light sticky-top">
            <tr>
              <th>Name & Contact</th>
              <th>College / Course</th>
              <th>Source</th>
              <th>Status</th>
              <th>Assigned To</th>
              <th>Notes</th>
              <th>Created</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="8" className="text-center py-5"><Spinner size="sm" className="me-2" />Loading leads...</td></tr>
            ) : leads.length > 0 ? (
              leads.map((l) => (
                <tr key={l.id}>
                  <td>
                    <div className="fw-bold text-dark d-flex align-items-center gap-1 flex-wrap">
                      <span>{l.name}</span>
                      {l.studentCode && <Badge bg="dark" style={{ fontSize: '10px' }}>{l.studentCode}</Badge>}
                    </div>
                    <div className="text-muted">{l.phone || '—'}</div>
                    <div className="text-muted">{l.email || '—'}</div>
                  </td>
                  <td>
                    <div className="fw-semibold text-primary">{l.college || 'General Inquiry'}</div>
                    <div className="text-muted">{l.course || '—'}</div>
                  </td>
                  <td><Badge bg="light" text="dark" className="border">{l.sourcePage}</Badge></td>
                  <td><Badge bg={STATUS_BADGE[l.status] || 'secondary'}>{l.status}</Badge></td>
                  <td>{l.assignedTo || 'Unassigned'}</td>
                  <td style={{ maxWidth: '200px' }} className="text-truncate" title={l.notes || l.message}>
                    {l.notes || l.message || '—'}
                  </td>
                  <td className="text-muted text-nowrap">{l.createdAt ? new Date(l.createdAt).toLocaleString() : ''}</td>
                  <td className="text-end text-nowrap">
                    {canEdit && (
                      <Button size="sm" variant="link" className="text-primary p-1" onClick={() => setEditingLead({ ...l })}>
                        <FaEdit />
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="sm" variant="link" className="text-danger p-1" onClick={() => handleDeleteLead(l.id)}>
                        <FaTrash />
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan="8" className="text-center py-5 text-muted">No leads found matching filters.</td></tr>
            )}
          </tbody>
        </Table>
      </div>

      {/* Edit Lead Modal */}
      <Modal show={Boolean(editingLead)} onHide={() => setEditingLead(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-primary">Manage Lead — {editingLead?.name}</Modal.Title>
        </Modal.Header>
        {editingLead && (
          <Form onSubmit={handleSaveLead}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Lead Status</Form.Label>
                <Form.Select value={editingLead.status} onChange={(e) => setEditingLead((p) => ({ ...p, status: e.target.value }))}>
                  {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Assigned Counselor</Form.Label>
                <Form.Control
                  placeholder="Counselor name"
                  value={editingLead.assignedTo || ''}
                  onChange={(e) => setEditingLead((p) => ({ ...p, assignedTo: e.target.value }))}
                />
              </Form.Group>
              <Form.Group>
                <Form.Label className="small fw-semibold">CRM Follow-Up Notes</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={editingLead.notes || ''}
                  onChange={(e) => setEditingLead((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Call outcome, next follow-up date..."
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline-secondary" onClick={() => setEditingLead(null)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Lead Changes'}
              </Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>

      {/* Manual Add Lead Modal */}
      <Modal show={showAddModal} onHide={() => setShowAddModal(false)} centered>
        <Modal.Header closeButton><Modal.Title className="fw-bold text-primary">Add New Lead Manually</Modal.Title></Modal.Header>
        <Form onSubmit={handleCreateLead}>
          <Modal.Body>
            <Row className="g-2">
              <Col md={6}><Form.Label className="small fw-semibold">Name *</Form.Label><Form.Control required value={newLead.name} onChange={(e) => setNewLead((p) => ({ ...p, name: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Phone *</Form.Label><Form.Control required value={newLead.phone} onChange={(e) => setNewLead((p) => ({ ...p, phone: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Email</Form.Label><Form.Control type="email" value={newLead.email} onChange={(e) => setNewLead((p) => ({ ...p, email: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Status</Form.Label><Form.Select value={newLead.status} onChange={(e) => setNewLead((p) => ({ ...p, status: e.target.value }))}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Form.Select></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Target College</Form.Label><Form.Control value={newLead.college} onChange={(e) => setNewLead((p) => ({ ...p, college: e.target.value }))} /></Col>
              <Col md={6}><Form.Label className="small fw-semibold">Course</Form.Label><Form.Control value={newLead.course} onChange={(e) => setNewLead((p) => ({ ...p, course: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">Assigned Counselor</Form.Label><Form.Control value={newLead.assignedTo} onChange={(e) => setNewLead((p) => ({ ...p, assignedTo: e.target.value }))} /></Col>
              <Col md={12}><Form.Label className="small fw-semibold">CRM Notes</Form.Label><Form.Control as="textarea" rows={2} value={newLead.notes} onChange={(e) => setNewLead((p) => ({ ...p, notes: e.target.value }))} /></Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Adding...' : 'Create Lead'}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Card>
  );
};

export default LeadsTab;
