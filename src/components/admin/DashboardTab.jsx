import React from 'react';
import { Row, Col, Card, Badge, Button, ListGroup } from 'react-bootstrap';
import { FaSchool, FaUserGraduate, FaClock, FaExclamationTriangle, FaSyncAlt, FaFileExcel, FaSearch, FaFire } from 'react-icons/fa';

const DashboardTab = ({ stats, auditLogs, onRefresh, onSwitchTab }) => {
  const leadsByStatus = stats.leadsByStatus || { New: 0, Contacted: 0, Interested: 0, Closed: 0 };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h5 className="fw-bold text-primary mb-0">Live PostgreSQL CRM Dashboard</h5>
        <Button size="sm" variant="outline-primary" className="rounded-pill px-3" onClick={onRefresh}>
          <FaSyncAlt className="me-1" /> Refresh Counters
        </Button>
      </div>

      {/* Primary KPI Counters */}
      <Row className="g-3 mb-4">
        <Col sm={6} lg={3}>
          <Card className="border-0 shadow-sm p-3 h-100 bg-white border-start border-4 border-primary">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small fw-semibold">ACTIVE COLLEGES</div>
                <h2 className="fw-bold text-primary mb-0">{Number(stats.totalColleges || 0).toLocaleString()}</h2>
                <div className="text-muted" style={{ fontSize: '11px' }}>All DB rows: {Number(stats.allCollegesInDb || 0).toLocaleString()}</div>
              </div>
              <FaSchool size={28} className="text-primary opacity-50" />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="border-0 shadow-sm p-3 h-100 bg-white border-start border-4 border-success">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small fw-semibold">TOTAL LEADS</div>
                <h2 className="fw-bold text-success mb-0">{Number(stats.totalLeads || 0).toLocaleString()}</h2>
                <div className="text-success fw-semibold" style={{ fontSize: '11px' }}>
                  +{Number(stats.newLeadsToday || 0)} New Today
                </div>
              </div>
              <FaUserGraduate size={28} className="text-success opacity-50" />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="border-0 shadow-sm p-3 h-100 bg-white border-start border-4 border-warning">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small fw-semibold">REVIEWS PENDING</div>
                <h2 className="fw-bold text-warning mb-0">{Number(stats.reviewsPending || 0)}</h2>
                <div className="text-muted" style={{ fontSize: '11px' }}>Awaiting moderation</div>
              </div>
              <FaExclamationTriangle size={28} className="text-warning opacity-50" />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="border-0 shadow-sm p-3 h-100 bg-white border-start border-4 border-info">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small fw-semibold">LAST EXCEL SYNC</div>
                <div className="fw-bold text-dark mt-1" style={{ fontSize: '14px' }}>
                  {stats.lastSyncTime ? new Date(stats.lastSyncTime).toLocaleString() : 'Never run'}
                </div>
                <Badge bg={stats.lastSyncStatus === 'SUCCESS' ? 'success' : stats.lastSyncStatus ? 'warning' : 'secondary'} className="mt-1">
                  {stats.lastSyncStatus || 'IDLE'}
                </Badge>
              </div>
              <FaClock size={26} className="text-info opacity-50" />
            </div>
          </Card>
        </Col>
      </Row>

      <Row className="g-4">
        {/* Leads by Status Breakdown */}
        <Col lg={5}>
          <Card className="border-0 shadow-sm p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-primary mb-0">Leads by Status</h6>
              <Button size="sm" variant="link" className="p-0" onClick={() => onSwitchTab('leads')}>Open Leads CRM →</Button>
            </div>
            <ListGroup variant="flush">
              {[
                { label: 'New', color: 'primary', val: leadsByStatus.New || 0 },
                { label: 'Contacted', color: 'info', val: leadsByStatus.Contacted || 0 },
                { label: 'Interested', color: 'warning', val: leadsByStatus.Interested || 0 },
                { label: 'Closed', color: 'success', val: leadsByStatus.Closed || 0 },
              ].map((item) => (
                <ListGroup.Item key={item.label} className="d-flex justify-content-between align-items-center px-0">
                  <span className="fw-medium">{item.label}</span>
                  <Badge bg={item.color} pill className="px-3 py-2">{item.val}</Badge>
                </ListGroup.Item>
              ))}
            </ListGroup>

            <div className="mt-4 pt-3 border-top">
              <Button variant="success" size="sm" className="rounded-pill px-3 me-2" onClick={() => onSwitchTab('excel')}>
                <FaFileExcel className="me-1" /> Excel Bulk / Auto Sync
              </Button>
              <Button variant="outline-primary" size="sm" className="rounded-pill px-3" onClick={() => onSwitchTab('colleges')}>
                Manage Colleges
              </Button>
            </div>
          </Card>
        </Col>

        {/* Recent Audit Activity */}
        <Col lg={7}>
          <Card className="border-0 shadow-sm p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-primary mb-0">Recent Database Activity</h6>
              <Button size="sm" variant="link" className="p-0" onClick={() => onSwitchTab('logs')}>Full Audit Log →</Button>
            </div>
            <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
              {(auditLogs || []).slice(0, 12).map((log) => (
                <div key={log.id} className="border-bottom py-2 small d-flex justify-content-between gap-2">
                  <div>
                    <Badge bg="light" text="dark" className="border me-2">{log.action}</Badge>
                    <span className="text-dark">{log.details}</span>
                  </div>
                  <div className="text-muted text-nowrap" style={{ fontSize: '11px' }}>
                    {log.user} • {log.timestamp}
                  </div>
                </div>
              ))}
              {(!auditLogs || auditLogs.length === 0) && (
                <div className="text-muted small py-3">No recent activity logged yet.</div>
              )}
            </div>
          </Card>
        </Col>
      </Row>

      {/* Student Activity & Search Analytics (all from DB) */}
      <Row className="g-3 mt-3">
        <Col md={4}>
          <Card className="border-0 shadow-sm p-3 h-100 border-start border-4 border-dark">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div>
                <div className="text-muted small fw-semibold">REGISTERED STUDENTS</div>
                <h2 className="fw-bold text-dark mb-0">{Number(stats.totalStudents || 0).toLocaleString()}</h2>
                <div className="small mt-1">
                  <Badge bg="success" className="me-1">+{Number(stats.newStudentsToday || 0)} New Today</Badge>
                  <Badge bg="warning" text="dark">{Number(stats.activeStudentsNow || 0)} Active Now (15m)</Badge>
                </div>
              </div>
              <FaUserGraduate size={28} className="text-dark opacity-50" />
            </div>
            <Button size="sm" variant="outline-dark" className="mt-2 rounded-pill" onClick={() => onSwitchTab('students')}>
              Open Students CRM →
            </Button>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="border-0 shadow-sm p-3 h-100">
            <h6 className="fw-bold text-primary mb-2 small">
              <FaFire className="me-1 text-warning" />Most Searched / Viewed Colleges
            </h6>
            <ListGroup variant="flush" className="small">
              {(stats.mostSearchedColleges || []).length > 0 ? (
                stats.mostSearchedColleges.map((c, idx) => (
                  <ListGroup.Item key={idx} className="px-0 py-1 d-flex justify-content-between">
                    <span className="text-truncate me-2">{c.college_name}</span>
                    <Badge bg="light" text="dark" className="border">{c.hits} hits</Badge>
                  </ListGroup.Item>
                ))
              ) : (
                <div className="text-muted py-2">No tracked college hits yet.</div>
              )}
            </ListGroup>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="border-0 shadow-sm p-3 h-100">
            <h6 className="fw-bold text-primary mb-2 small">
              <FaSearch className="me-1 text-info" />Most Searched Keywords / Filters
            </h6>
            <ListGroup variant="flush" className="small">
              {(stats.mostSearchedKeywords || []).length > 0 ? (
                stats.mostSearchedKeywords.map((k, idx) => (
                  <ListGroup.Item key={idx} className="px-0 py-1 d-flex justify-content-between">
                    <span className="text-truncate me-2">{k.term}</span>
                    <Badge bg="info" text="dark">{k.hits} searches</Badge>
                  </ListGroup.Item>
                ))
              ) : (
                <div className="text-muted py-2">No student search history yet.</div>
              )}
            </ListGroup>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DashboardTab;
