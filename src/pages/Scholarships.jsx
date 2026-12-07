import React, { useState, useContext } from 'react';
import { Container, Row, Col, Card, Badge, Button, InputGroup, Form, Modal } from 'react-bootstrap';
import { FaMoneyBillWave, FaGraduationCap, FaSearch, FaCheckCircle, FaExternalLinkAlt, FaCalendarAlt, FaShieldAlt } from 'react-icons/fa';
import { SiteContext } from '../contexts/SiteContext';
import { DEFAULT_SCHOLARSHIPS } from '../../api/_lib/cmsDefaults';

export const NATIONAL_SCHOLARSHIPS = DEFAULT_SCHOLARSHIPS;

const Scholarships = () => {
  const { siteData } = useContext(SiteContext);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedScholarship, setSelectedScholarship] = useState(null);

  const scholarshipsList = Array.isArray(siteData?.scholarships) && siteData.scholarships.length > 0
    ? siteData.scholarships
    : DEFAULT_SCHOLARSHIPS;

  const categories = ['All', ...Array.from(new Set(scholarshipsList.map((s) => s.category).filter(Boolean)))];

  const filtered = scholarshipsList.filter((s) => {
    const matchesCat = selectedCategory === 'All' || (s.category || '').toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = (s.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (s.provider || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (s.target || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      {/* Hero Banner */}
      <div className="bg-primary text-white py-5 text-center shadow-sm">
        <Container>
          <span className="badge bg-warning text-dark px-3 py-2 rounded-pill fw-bold text-uppercase mb-3">
            Financial Aid & Grants 2026
          </span>
          <h1 className="fw-bold mb-3 display-5">National Education Scholarships Directory</h1>
          <p className="fs-5 opacity-75 mx-auto" style={{ maxWidth: '750px' }}>
            Verified government, corporate, and trust scholarship schemes. Find financial aid for engineering, medical, degree, and diploma education.
          </p>

          <div className="mx-auto mt-4" style={{ maxWidth: '650px' }}>
            <InputGroup size="lg" className="shadow rounded-pill overflow-hidden bg-white p-1">
              <InputGroup.Text className="bg-white border-0 ps-3">
                <FaSearch className="text-primary" />
              </InputGroup.Text>
              <Form.Control 
                placeholder="Search scholarships by title, provider or field (e.g. AICTE, Reliance, Tata, Girls)..."
                className="border-0 shadow-none ps-2"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </div>
        </Container>
      </div>

      <Container className="my-5">
        {/* Category Pills */}
        <div className="d-flex justify-content-center gap-2 mb-5 flex-wrap">
          {categories.map(cat => (
            <Badge 
              key={cat}
              bg={selectedCategory === cat ? 'primary' : 'white'}
              text={selectedCategory === cat ? 'white' : 'dark'}
              className="px-4 py-2 border shadow-sm cursor-pointer rounded-pill"
              style={{ cursor: 'pointer', fontSize: '14px', fontWeight: '600' }}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        {/* Scholarships Grid */}
        <Row className="g-4">
          {filtered.map(s => (
            <Col md={6} lg={4} key={s.id}>
              <Card className="border-0 shadow-sm h-100 custom-card p-3 d-flex flex-column">
                <Card.Body className="d-flex flex-column flex-grow-1">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <div className="d-inline-flex p-2 rounded-circle bg-warning bg-opacity-10">
                      <FaMoneyBillWave className="text-warning fs-4" />
                    </div>
                    <Badge bg="light" text="dark" className="border px-3 py-1 fw-semibold">
                      {s.category}
                    </Badge>
                  </div>

                  <h5 className="fw-bold text-dark mb-1">{s.title}</h5>
                  <div className="text-muted small mb-3">{s.provider}</div>

                  <div className="bg-light p-3 rounded mb-3">
                    <div className="text-success fw-bold fs-6 mb-1">
                      💰 {s.amount}
                    </div>
                    <div className="text-danger small">
                      <FaCalendarAlt className="me-1" /> Deadline: {s.deadline}
                    </div>
                  </div>

                  <div className="small text-secondary mb-4 flex-grow-1">
                    <strong>Eligibility:</strong> {(s.eligibility || '').substring(0, 95)}...
                  </div>

                  <div className="d-flex gap-2 mt-auto">
                    <Button 
                      variant="primary" 
                      className="w-100 rounded-pill fw-bold"
                      onClick={() => setSelectedScholarship(s)}
                    >
                      View Details & Criteria
                    </Button>
                    <a 
                      href={s.link} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="btn btn-outline-secondary rounded-pill px-3"
                      title="Apply on Official Portal"
                    >
                      <FaExternalLinkAlt />
                    </a>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}

          {filtered.length === 0 && (
            <Col xs={12} className="text-center py-5 text-muted">
              <h4>No scholarship schemes found matching "{searchTerm}".</h4>
              <p>Try searching for AICTE, Central Sector, Reliance, or Tata Trusts.</p>
            </Col>
          )}
        </Row>
      </Container>

      {/* Scholarship Modal */}
      {selectedScholarship && (
        <Modal show={true} onHide={() => setSelectedScholarship(null)} size="lg" centered>
          <Modal.Header closeButton className="border-0 pb-0">
            <div>
              <Badge bg="success" className="mb-2">{selectedScholarship.category}</Badge>
              <Modal.Title className="fw-bold fs-4">{selectedScholarship.title}</Modal.Title>
              <div className="text-muted small">{selectedScholarship.provider}</div>
            </div>
          </Modal.Header>
          <Modal.Body className="p-4">
            <div className="bg-success bg-opacity-10 p-3 rounded mb-4 text-center border border-success border-opacity-25">
              <div className="text-muted small fw-bold">TOTAL SCHOLARSHIP GRANT</div>
              <h3 className="fw-bold text-success mb-0">{selectedScholarship.amount}</h3>
            </div>

            <Row className="g-3 mb-4">
              <Col sm={6}>
                <div className="p-3 bg-light rounded h-100">
                  <div className="text-muted small fw-bold">TARGET APPLICANTS</div>
                  <div className="fw-semibold text-dark">{selectedScholarship.target}</div>
                </div>
              </Col>
              <Col sm={6}>
                <div className="p-3 bg-light rounded h-100">
                  <div className="text-muted small fw-bold">APPLICATION WINDOW</div>
                  <div className="fw-semibold text-danger">Closes on {selectedScholarship.deadline}</div>
                </div>
              </Col>
              <Col sm={6}>
                <div className="p-3 bg-light rounded h-100">
                  <div className="text-muted small fw-bold">PORTAL / MODE</div>
                  <div className="fw-semibold text-dark">{selectedScholarship.applicationMode}</div>
                </div>
              </Col>
              <Col sm={6}>
                <div className="p-3 bg-light rounded h-100">
                  <div className="text-muted small fw-bold">COURSES COVERED</div>
                  <div className="fw-semibold text-dark">{selectedScholarship.coursesCovered}</div>
                </div>
              </Col>
            </Row>

            <div className="mb-3">
              <h6 className="fw-bold text-dark d-flex align-items-center">
                <FaCheckCircle className="me-2 text-primary" /> Eligibility Requirements
              </h6>
              <p className="text-secondary small ps-4">{selectedScholarship.eligibility}</p>
            </div>

            <div className="mb-3">
              <h6 className="fw-bold text-dark d-flex align-items-center">
                <FaShieldAlt className="me-2 text-warning" /> Mandatory Verification Documents
              </h6>
              <p className="text-secondary small ps-4">{selectedScholarship.documentsRequired}</p>
            </div>
          </Modal.Body>
          <Modal.Footer className="border-0 pt-0 d-flex justify-content-between">
            <Button variant="secondary" className="rounded-pill" onClick={() => setSelectedScholarship(null)}>
              Close
            </Button>
            <a 
              href={selectedScholarship.link} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="btn btn-primary rounded-pill px-4 fw-bold"
            >
              <FaExternalLinkAlt className="me-2" /> Apply on Official Portal
            </a>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default Scholarships;
