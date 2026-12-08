import React, { useState, useEffect, useCallback } from 'react';
import { Card, Form, Button, Table, Badge, Row, Col, Spinner, Alert, Modal } from 'react-bootstrap';
import { FaFileExcel, FaSyncAlt, FaDownload, FaUpload, FaCheckCircle, FaExclamationTriangle, FaLink } from 'react-icons/fa';
import * as XLSX from 'xlsx';
import { analyzeExcelFeeDuplicates, formatFeeDisplay, parseFeeRange } from '../../../shared/feeUtils';

const DB_COLUMNS = [
  { key: 'college_id', label: 'Unique Key / college_id' },
  { key: 'name', label: 'College Name *' },
  { key: 'short_name', label: 'Short Name / Code' },
  { key: 'city', label: 'City *' },
  { key: 'state', label: 'State' },
  { key: 'country', label: 'Country' },
  { key: 'type', label: 'Type (Private/Govt)' },
  { key: 'fees', label: 'Fees (Display or Range)' },
  { key: 'fee_min', label: 'Fee Min (Numeric/Year)' },
  { key: 'fee_max', label: 'Fee Max (Numeric/Year)' },
  { key: 'fee_currency', label: 'Fee Currency (INR/USD)' },
  { key: 'rating', label: 'Rating' },
  { key: 'ranking', label: 'Ranking' },
  { key: 'highest_package', label: 'Highest Package' },
  { key: 'average_package', label: 'Average Package' },
  { key: 'placements', label: 'Placements %' },
  { key: 'exams_accepted', label: 'Exams Accepted' },
  { key: 'courses', label: 'Courses (separate by | )' },
  { key: 'website', label: 'Website' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'about', label: 'About Description' },
  { key: 'image_url', label: 'Image URL (Auto-Hosted)' },
  { key: 'status', label: 'Status (active/inactive)' },
  { key: 'featured', label: 'Featured (true/false)' },
];

const ExcelSyncTab = ({ buildFetchOpts, canSync, showToast, onMutated }) => {
  // Automatic URL sync state
  const [sheetUrl, setSheetUrl] = useState('');
  const [deactivateMissing, setDeactivateMissing] = useState(false);
  const [savingUrl, setSavingUrl] = useState(false);
  const [syncingUrl, setSyncingUrl] = useState(false);
  const [syncRuns, setSyncRuns] = useState([]);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [errorModalRun, setErrorModalRun] = useState(null);
  const [lastSyncResult, setLastSyncResult] = useState(null);

  // Manual Upload state
  const [fileName, setFileName] = useState('');
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [excelRows, setExcelRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [importing, setImporting] = useState(false);

  const loadSyncData = useCallback(async () => {
    setLoadingRuns(true);
    try {
      const res = await fetch('/api/sync/excel', buildFetchOpts());
      const data = await res.json();
      if (res.ok) {
        setSyncRuns(data.runs || []);
        if (data.settings) {
          setSheetUrl(data.settings.excelSyncUrl || '');
          setDeactivateMissing(Boolean(data.settings.deactivateMissingOnUrlSync));
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingRuns(false);
    }
  }, [buildFetchOpts, showToast]);

  useEffect(() => {
    loadSyncData();
  }, [loadSyncData]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingUrl(true);
    try {
      const res = await fetch(
        '/api/stats',
        buildFetchOpts({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            excelSyncUrl: sheetUrl.trim(),
            deactivateMissingOnUrlSync: deactivateMissing,
          }),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save sync URL');
      showToast('Excel / Google Sheet sync URL saved to database!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleSyncNow = async () => {
    if (!sheetUrl.trim()) {
      showToast('Enter and save an Excel or Google Sheet URL first.', 'warning');
      return;
    }
    setSyncingUrl(true);
    try {
      const res = await fetch(
        '/api/sync/excel?mode=url',
        buildFetchOpts({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: sheetUrl.trim(), deactivateMissing }),
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'URL Sync failed');
      setLastSyncResult(data);
      await loadSyncData();
      onMutated?.();
      showToast(`Sync complete: +${data.added} added, ${data.updated} updated, ${data.imagesSynced} images hosted!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncingUrl(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (rows.length === 0) {
          showToast('Spreadsheet contains no data rows.', 'warning');
          return;
        }
        const headers = Object.keys(rows[0]);
        setExcelHeaders(headers);
        setExcelRows(rows);

        // Guess default column mappings
        const autoMap = {};
        DB_COLUMNS.forEach(({ key }) => {
          const normKey = key.toLowerCase().replace(/[\s_-]+/g, '');
          const match = headers.find((h) => {
            const normH = String(h).toLowerCase().replace(/[\s_-]+/g, '');
            return normH === normKey || normH.includes(normKey) || normKey.includes(normH);
          });
          if (match) autoMap[key] = match;
        });
        setMapping(autoMap);
        showToast(`Parsed ${rows.length} rows from "${file.name}". Review mapping below.`, 'info');
      } catch (err) {
        showToast(`Failed to read Excel file: ${err.message}`, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleManualImport = async () => {
    if (excelRows.length === 0) return;
    setImporting(true);
    try {
      // Import in chunks of 100 rows so serverless timeouts are avoided
      let totalAdded = 0;
      let totalUpdated = 0;
      let totalImages = 0;
      let totalFailed = 0;
      const allErrors = [];

      const CHUNK = 100;
      for (let i = 0; i < excelRows.length; i += CHUNK) {
        const slice = excelRows.slice(i, i + CHUNK);
        const res = await fetch(
          '/api/sync/excel',
          buildFetchOpts({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rows: slice,
              mapping,
              sourceName: fileName || 'manual-upload.xlsx',
            }),
          })
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Import failed');
        totalAdded += data.added || 0;
        totalUpdated += data.updated || 0;
        totalImages += data.imagesSynced || 0;
        totalFailed += data.failed || 0;
        if (Array.isArray(data.errors)) allErrors.push(...data.errors);
      }

      setLastSyncResult({
        status: totalFailed === 0 ? 'SUCCESS' : 'PARTIAL',
        totalRows: excelRows.length,
        added: totalAdded,
        updated: totalUpdated,
        deactivated: 0,
        imagesSynced: totalImages,
        failed: totalFailed,
        errors: allErrors,
      });
      setExcelRows([]);
      setExcelHeaders([]);
      setFileName('');
      await loadSyncData();
      onMutated?.();
      showToast(`Imported ${totalAdded} new, updated ${totalUpdated}, hosted ${totalImages} images!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    const sample = [
      {
        college_id: 'uaiu-karjat',
        name: 'Universal AI University',
        short_name: 'UAIU Karjat',
        city: 'Karjat',
        state: 'Maharashtra',
        country: 'India',
        type: 'Private University',
        fees: '₹3.8 Lakhs/Year',
        fee_min: 380000,
        fee_max: 380000,
        fee_currency: 'INR',
        rating: 4.8,
        ranking: 16,
        highest_package: '₹25 LPA',
        average_package: '₹10.8 LPA',
        placements: '98%',
        exams_accepted: 'JEE Main, CAT, MHT CET',
        courses: 'B.Tech Artificial Intelligence | Global MBA AI | B.Des UI/UX',
        website: 'https://universalai.in',
        phone: '+91 22 4883 4883',
        email: 'admissions@universalai.in',
        about: "India's First Artificial Intelligence University nestled in Karjat valley.",
        image_url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=900&q=80',
        status: 'active',
        featured: 'true',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CollegesTemplate');
    XLSX.writeFile(wb, 'CollegeCompass_Sync_Template.xlsx');
  };

  const mappedRowsForValidation = excelRows.map((r) => ({
    fees: mapping.fees ? r[mapping.fees] : (r.fees ?? r.Fees ?? r.fee ?? r['Annual Fees'] ?? ''),
    feeMin: mapping.fee_min ? r[mapping.fee_min] : (r.fee_min ?? r.feeMin ?? r['Fee Min'] ?? ''),
    feeMax: mapping.fee_max ? r[mapping.fee_max] : (r.fee_max ?? r.feeMax ?? r['Fee Max'] ?? ''),
    feeCurrency: mapping.fee_currency ? r[mapping.fee_currency] : (r.fee_currency ?? r.feeCurrency ?? r.currency ?? 'INR'),
  }));
  const feeAudit = analyzeExcelFeeDuplicates(mappedRowsForValidation);

  const previewRows = excelRows.slice(0, 8).map((r, idx) => {
    const nameVal = mapping.name ? r[mapping.name] : (r.name || r.Name || '');
    const cityVal = mapping.city ? r[mapping.city] : (r.city || r.City || r.location || '');
    const imgVal = mapping.image_url ? r[mapping.image_url] : (r.image_url || r.img || '');
    const idVal = mapping.college_id ? r[mapping.college_id] : (r.college_id || '');
    const mFee = mappedRowsForValidation[idx] || {};
    const feeVal = formatFeeDisplay(parseFeeRange(mFee));
    return { rowNum: idx + 2, idVal, nameVal, cityVal, feeVal, imgVal, valid: Boolean(String(nameVal).trim()) };
  });

  return (
    <div className="d-flex flex-column gap-4">
      {lastSyncResult && (
        <Alert variant={lastSyncResult.failed > 0 ? 'warning' : 'success'} dismissible onClose={() => setLastSyncResult(null)}>
          <div className="fw-bold mb-1">
            {lastSyncResult.failed > 0 ? <FaExclamationTriangle className="me-2" /> : <FaCheckCircle className="me-2" />}
            Sync Run Summary ({lastSyncResult.status})
          </div>
          <div className="small">
            Processed <strong>{lastSyncResult.totalRows}</strong> rows: <strong>{lastSyncResult.added}</strong> added,{' '}
            <strong>{lastSyncResult.updated}</strong> updated, <strong>{lastSyncResult.deactivated}</strong> deactivated,{' '}
            <strong>{lastSyncResult.imagesSynced}</strong> images downloaded & hosted,{' '}
            <strong>{lastSyncResult.failed}</strong> error(s).
          </div>
        </Alert>
      )}

      {/* SECTION A: Automatic URL + Scheduled Cron Sync */}
      <Card className="border-0 shadow-sm p-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-primary mb-1"><FaLink className="me-2" />Automatic Google Sheet / Excel URL Sync</h5>
            <p className="text-muted small mb-0">
              Configured URL is checked automatically by Vercel Cron (<code>/api/cron/sync-sheets</code>, daily on Hobby / hourly if upgraded to Pro) or anytime via <strong>Sync Now</strong>. Changed <code>image_url</code> values are downloaded &amp; hosted cleanly.
            </p>
          </div>
          <Button size="sm" variant="outline-primary" className="rounded-pill px-3" onClick={downloadTemplate}>
            <FaDownload className="me-1" /> Download Template (.xlsx)
          </Button>
        </div>

        <Form onSubmit={handleSaveSettings}>
          <Row className="g-3 align-items-end">
            <Col lg={8}>
              <Form.Label className="small fw-semibold">Published Excel (.xlsx/.csv) or Google Sheet URL</Form.Label>
              <Form.Control
                placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=xlsx or direct .xlsx URL"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                disabled={!canSync}
              />
            </Col>
            <Col lg={4} className="d-flex gap-2">
              <Button type="submit" variant="outline-primary" className="flex-grow-1" disabled={!canSync || savingUrl}>
                {savingUrl ? 'Saving...' : 'Save URL'}
              </Button>
              <Button
                type="button"
                variant="success"
                className="flex-grow-1 fw-bold"
                disabled={!canSync || syncingUrl}
                onClick={handleSyncNow}
              >
                {syncingUrl ? <><Spinner size="sm" className="me-1" /> Syncing...</> : <><FaSyncAlt className="me-1" /> Sync Now</>}
              </Button>
            </Col>
            <Col xs={12}>
              <Form.Check
                type="checkbox"
                id="deactivate-missing-chk"
                label="Full catalog replace: deactivate existing DB colleges that are not present in this sheet"
                checked={deactivateMissing}
                onChange={(e) => setDeactivateMissing(e.target.checked)}
                className="small text-muted"
              />
            </Col>
          </Row>
        </Form>
      </Card>

      {/* SECTION B: Manual Excel Upload + Column Mapping + Validation Preview */}
      <Card className="border-0 shadow-sm p-4">
        <h5 className="fw-bold text-primary mb-2"><FaUpload className="me-2" />Manual Excel Upload & Column Mapping</h5>
        <p className="text-muted small mb-3">
          Upload an <code>.xlsx</code>, <code>.xls</code>, or <code>.csv</code> file. Existing colleges match automatically by <code>college_id</code> or <code>name + city</code>.
        </p>

        <Form.Control type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} disabled={!canSync || importing} className="mb-3" />

        {excelRows.length > 0 && (
          <div className="mt-3">
            <h6 className="fw-bold text-dark mb-2">1. Column Mapping ({excelRows.length} rows detected in {fileName})</h6>
            <Row className="g-2 mb-4">
              {DB_COLUMNS.map((col) => (
                <Col sm={6} md={4} lg={3} key={col.key}>
                  <Form.Label className="small text-muted mb-1">{col.label}</Form.Label>
                  <Form.Select
                    size="sm"
                    value={mapping[col.key] || ''}
                    onChange={(e) => setMapping((p) => ({ ...p, [col.key]: e.target.value }))}
                  >
                    <option value="">-- Skip / Unmapped --</option>
                    {excelHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                  </Form.Select>
                </Col>
              ))}
            </Row>

            <h6 className="fw-bold text-dark mb-2">2. Validation Preview (First {previewRows.length} rows)</h6>
            {feeAudit.hasWarning && (
              <Alert variant="warning" className="mb-3" data-testid="excel-duplicate-fee-warning">
                <FaExclamationTriangle className="me-2" />
                <strong>Duplicate Fee Warning ({feeAudit.percentage}%):</strong>{' '}
                <strong>{feeAudit.matchCount}</strong> of <strong>{feeAudit.totalRows}</strong> rows share the identical fee value{' '}
                <code>{feeAudit.topFeeLabel}</code> (&gt;50%). Make sure each college has its own actual fee before importing.
              </Alert>
            )}
            <div className="table-responsive mb-3">
              <Table bordered size="sm" className="small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Row</th>
                    <th>Match Key</th>
                    <th>Name</th>
                    <th>City</th>
                    <th>Parsed Fee</th>
                    <th>Image URL</th>
                    <th>Validation</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((p) => (
                    <tr key={p.rowNum}>
                      <td>{p.rowNum}</td>
                      <td>{p.idVal || `${p.nameVal}+${p.cityVal}`}</td>
                      <td className="fw-semibold">{p.nameVal || '(empty)'}</td>
                      <td>{p.cityVal || '—'}</td>
                      <td>{p.feeVal}</td>
                      <td style={{ maxWidth: '220px' }} className="text-truncate">{p.imgVal || '—'}</td>
                      <td>
                        <Badge bg={p.valid ? 'success' : 'danger'}>{p.valid ? 'Valid' : 'Missing Name'}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <Button variant="primary" className="rounded-pill px-4 fw-bold" disabled={importing} onClick={handleManualImport}>
              {importing ? <><Spinner size="sm" className="me-2" /> Importing & Hosting Images...</> : `Import All ${excelRows.length} Rows to Postgres`}
            </Button>
          </div>
        )}
      </Card>

      {/* SECTION C: Sync Runs History Log */}
      <Card className="border-0 shadow-sm p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold text-primary mb-0"><FaFileExcel className="me-2" />Sync History (sync_runs)</h5>
          <Button size="sm" variant="outline-secondary" onClick={loadSyncData}>Refresh</Button>
        </div>

        <div className="table-responsive">
          <Table hover size="sm" className="align-middle small mb-0">
            <thead className="table-light">
              <tr>
                <th>Time</th>
                <th>Trigger</th>
                <th>Status</th>
                <th>Total</th>
                <th>Added</th>
                <th>Updated</th>
                <th>Deactivated</th>
                <th>Images</th>
                <th>Failed</th>
                <th>Errors</th>
              </tr>
            </thead>
            <tbody>
              {loadingRuns ? (
                <tr><td colSpan="10" className="text-center py-4"><Spinner size="sm" /></td></tr>
              ) : syncRuns.length > 0 ? (
                syncRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="text-nowrap">{new Date(run.started_at).toLocaleString()}</td>
                    <td><Badge bg="light" text="dark" className="border">{run.trigger_type}</Badge></td>
                    <td>
                      <Badge bg={run.status === 'SUCCESS' ? 'success' : run.status === 'PARTIAL' ? 'warning' : 'danger'}>
                        {run.status}
                      </Badge>
                    </td>
                    <td>{run.total_rows}</td>
                    <td className="text-success fw-bold">+{run.added_count}</td>
                    <td className="text-primary fw-bold">{run.updated_count}</td>
                    <td>{run.deactivated_count}</td>
                    <td>{run.images_synced}</td>
                    <td className={run.failed_count > 0 ? 'text-danger fw-bold' : ''}>{run.failed_count}</td>
                    <td>
                      {Array.isArray(run.errors) && run.errors.length > 0 ? (
                        <Button size="sm" variant="link" className="p-0 text-danger" onClick={() => setErrorModalRun(run)}>
                          View ({run.errors.length})
                        </Button>
                      ) : 'None'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="10" className="text-center py-4 text-muted">No Excel sync runs recorded yet.</td></tr>
              )}
            </tbody>
          </Table>
        </div>
      </Card>

      <Modal show={Boolean(errorModalRun)} onHide={() => setErrorModalRun(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold text-danger">Sync Run #{errorModalRun?.id} Errors</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {(errorModalRun?.errors || []).map((err, i) => (
            <Alert key={i} variant="danger" className="py-2 small">
              <strong>Row {err.row} ({err.college || 'Unknown'}):</strong> {err.error}
              {err.url && <div className="text-muted text-break">URL: {err.url}</div>}
            </Alert>
          ))}
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default ExcelSyncTab;
