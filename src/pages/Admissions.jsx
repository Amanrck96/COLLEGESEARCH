import React, { useState, useEffect, useContext } from 'react';
import { Container, Row, Col, Card, Badge, Button, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';

const Admissions = () => {
  const { fetchColleges } = useContext(CollegeContext);
  const [admissionColleges, setAdmissionColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchColleges({ sortBy: 'rating', limit: 10 })
      .then((res) => setAdmissionColleges(res?.colleges || []))
      .catch(() => setAdmissionColleges([]))
      .finally(() => setLoading(false));
  }, [fetchColleges]);

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <div className="bg-primary text-white py-5 text-center">
        <Container>
          <h1 className="fw-bold mb-3">Admissions Updates & Open Inquiries</h1>
          <p className="fs-5 opacity-75">Top active institutions accepting applications in our live directory.</p>
        </Container>
      </div>

      <Container className="my-5">
        {loading ? (
          <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
        ) : (
          <Row className="justify-content-center g-4">
            {admissionColleges.map((college) => {
              const primaryCourse = college.courses?.[0]?.title || college.type || 'All Programs';
              return (
                <Col lg={8} key={college.id}>
                  <Card className="border-0 shadow-sm custom-card">
                    <Card.Body className="d-flex flex-column flex-md-row align-items-md-center p-4">
                      <div className="bg-primary text-white p-3 rounded text-center me-md-4 mb-3 mb-md-0" style={{ minWidth: '90px' }}>
                        <div className="fw-bold fs-4">2026</div>
                        <div className="small text-uppercase">Open</div>
                      </div>
                      <div className="flex-grow-1">
                        <Badge bg="success" className="mb-2 px-3 py-1">Active Admissions</Badge>
                        <Card.Title className="fw-bold fs-5 text-dark mb-1">{college.name}</Card.Title>
                        <div className="text-muted small fw-semibold mb-1">{primaryCourse} • {college.location}, {college.state}</div>
                        <div className="text-muted small">Exams: {college.exams || 'Merit / Direct'} • Fees: {college.fees || 'Contact'}</div>
                      </div>
                      <div className="mt-3 mt-md-0 ms-md-4">
                        <Button variant="outline-primary" className="rounded-pill px-4 py-2 w-100" onClick={() => navigate(`/colleges/${college.id}`)}>
                          View & Apply
                        </Button>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              );
            })}
            {admissionColleges.length === 0 && (
              <Col className="text-center text-muted py-5">No active admissions listings found.</Col>
            )}
          </Row>
        )}
      </Container>
    </div>
  );
};

export default Admissions;
