import React from 'react';
import { Row, Col, Card, Badge, Button, ListGroup } from 'react-bootstrap';
import { FaSchool, FaUserGraduate, FaClock, FaExclamationTriangle, FaSyncAlt, FaFileExcel } from 'react-icons/fa';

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
    </div>
  );
};

export default DashboardTab;
