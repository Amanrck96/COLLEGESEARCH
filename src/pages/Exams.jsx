import React, { useState, useContext } from 'react';
import { Container, Row, Col, Card, Badge, Button, Form, InputGroup, Modal, Spinner } from 'react-bootstrap';
import { FaCalendarAlt, FaSearch, FaExternalLinkAlt, FaCheckCircle, FaLaptop, FaUserCheck } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';
import { getCampusFallback } from '../utils/campusFallback';

const Exams = () => {
  const { exams, loading } = useContext(CollegeContext);
  const [filter, setFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExam, setSelectedExam] = useState(null);
  const navigate = useNavigate();

  const streams = ['All', ...Array.from(new Set((exams || []).map((e) => e.stream || e.tag).filter(Boolean)))];

  const filteredExams = (exams || []).filter((ex) => {
    const matchStream = filter === 'All' || (ex.stream || ex.tag) === filter;
    const q = searchTerm.toLowerCase();
    const matchQuery = !q ||
      (ex.name || '').toLowerCase().includes(q) ||
      (ex.fullName || '').toLowerCase().includes(q) ||
      (ex.conductingBody || '').toLowerCase().includes(q);
    return matchStream && matchQuery;
  });

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <div className="bg-primary text-white py-5 text-center">
        <Container>
          <h1 className="fw-bold mb-3">Entrance Exams & Schedules</h1>
          <p className="fs-5 opacity-75 mb-4">Dates, eligibility, syllabi & accepting colleges loaded dynamically from our database.</p>
          <div className="mx-auto" style={{ maxWidth: '550px' }}>
            <InputGroup className="shadow">
              <InputGroup.Text className="bg-white border-0"><FaSearch color="var(--primary)" /></InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Search exams (e.g. JEE Main, CAT, NEET, CLAT)..."
                className="border-0 shadow-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </div>
        </Container>
      </div>

      <Container className="mt-5">
        <div className="d-flex justify-content-center gap-2 mb-5 flex-wrap">
          {streams.map((cat) => (
            <Badge
              key={cat}
              pill
              bg={filter === cat ? 'warning' : 'white'}
              text="dark"
              className="px-4 py-2 border shadow-sm"
              style={{ cursor: 'pointer', fontSize: '14px' }}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="primary" />
            <p className="text-muted mt-2">Loading entrance exams...</p>
          </div>
        ) : (
          <Row className="g-4">
            {filteredExams.map((exam, idx) => (
              <Col md={6} lg={4} key={exam.id || exam.slug}>
                <Card className="custom-card h-100 border-0 shadow-sm overflow-hidden">
                  <div style={{ height: '160px', overflow: 'hidden' }} className="position-relative bg-secondary">
                    <img
                      src={exam.img || getCampusFallback(exam.name, idx)}
                      alt={exam.name}
                      className="w-100 h-100 object-fit-cover"
                      style={{ filter: 'brightness(75%)' }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getCampusFallback(exam.name, idx);
                      }}
                    />
                    <Badge bg="warning" text="dark" className="position-absolute top-0 end-0 m-3">{exam.level}</Badge>
                    <Badge bg="primary" className="position-absolute bottom-0 start-0 m-3">{exam.stream || exam.tag}</Badge>
                  </div>
                  <Card.Body className="d-flex flex-column p-4">
                    <h5 className="fw-bold text-primary mb-1">{exam.name}</h5>
                    <div className="text-muted small mb-3">{exam.fullName}</div>
                    <div className="small text-secondary mb-2"><FaCalendarAlt className="me-2 text-warning" /><strong>Dates:</strong> {exam.date || 'TBA'}</div>
                    <div className="small text-secondary mb-3"><FaLaptop className="me-2 text-info" /><strong>Mode:</strong> {exam.mode || 'CBT / Offline'}</div>
                    <div className="d-flex gap-2 mt-auto">
                      <Button variant="outline-primary" size="sm" className="rounded-pill flex-grow-1" onClick={() => setSelectedExam(exam)}>
                        Syllabus & Details
                      </Button>
                      <Button variant="primary" size="sm" className="rounded-pill flex-grow-1" onClick={() => navigate(`/colleges?q=${encodeURIComponent(exam.name.split(' ')[0])}`)}>
                        Colleges
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
            {filteredExams.length === 0 && (
              <Col className="text-center text-muted py-5">No exams found in the database matching your search.</Col>
            )}
          </Row>
        )}
      </Container>

      <Modal show={Boolean(selectedExam)} onHide={() => setSelectedExam(null)} size="lg" centered>
        {selectedExam && (
          <>
            <Modal.Header closeButton>
              <Modal.Title className="fw-bold text-primary">{selectedExam.name} — {selectedExam.fullName}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <p className="mb-2"><FaUserCheck className="me-2 text-primary" /><strong>Conducting Body:</strong> {selectedExam.conductingBody}</p>
              <p className="mb-2"><FaCalendarAlt className="me-2 text-warning" /><strong>Exam Dates:</strong> {selectedExam.date}</p>
              <p className="mb-2"><FaCheckCircle className="me-2 text-success" /><strong>Eligibility:</strong> {selectedExam.eligibility}</p>
              <p className="mb-2"><strong>Duration:</strong> {selectedExam.duration}</p>
              <p className="mb-2"><strong>Exam Pattern:</strong> {selectedExam.examPattern}</p>
              <p className="mb-2"><strong>Syllabus:</strong> {selectedExam.syllabus}</p>
              <p className="mb-0"><strong>Accepting Institutions:</strong> {selectedExam.acceptingCollegesCount}</p>
            </Modal.Body>
            <Modal.Footer>
              {selectedExam.website && (
                <Button variant="outline-primary" href={selectedExam.website} target="_blank" rel="noopener noreferrer">
                  Official Portal <FaExternalLinkAlt className="ms-1" />
                </Button>
              )}
              <Button variant="primary" onClick={() => { setSelectedExam(null); navigate(`/colleges?q=${encodeURIComponent(selectedExam.name.split(' ')[0])}`); }}>
                Browse Accepting Colleges
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
};

export default Exams;
