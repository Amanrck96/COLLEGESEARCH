import React, { useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Button, Alert } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { FaGlobeAmericas, FaGraduationCap, FaUniversity, FaBookOpen, FaArrowRight } from 'react-icons/fa';

const DESTINATIONS = [
  {
    country: 'USA',
    flag: '🇺🇸',
    highlights: 'STEM OPT (3 Years), Ivy League & Top Public Research Universities',
    avgFee: '$22K - $55K/year',
    exams: ['GRE', 'GMAT', 'SAT', 'TOEFL', 'IELTS'],
    popularFields: 'Computer Science, MS Data Science, MBA, Engineering',
  },
  {
    country: 'UK',
    flag: '🇬🇧',
    highlights: '1-Year Master Programs, 2-Year Graduate Route Visa, Russell Group',
    avgFee: '$18K - $38K/year',
    exams: ['IELTS', 'PTE', 'GMAT', 'GRE'],
    popularFields: 'Finance, Business Analytics, Law, Public Health',
  },
  {
    country: 'Canada',
    flag: '🇨🇦',
    highlights: 'Post-Graduation Work Permit (PGWP), Co-op Degrees, PR Pathways',
    avgFee: '$15K - $32K/year',
    exams: ['IELTS', 'PTE', 'TOEFL', 'GRE'],
    popularFields: 'Software Engineering, Supply Chain, Healthcare Management',
  },
  {
    country: 'Australia',
    flag: '🇦🇺',
    highlights: 'Group of Eight (Go8) Universities, Post-Study Work Rights',
    avgFee: '$18K - $36K/year',
    exams: ['IELTS', 'PTE', 'TOEFL'],
    popularFields: 'IT, Nursing, Mining & Civil Engineering, Accounting',
  },
  {
    country: 'Germany',
    flag: '🇩🇪',
    highlights: 'Low/Zero Tuition at Public Universities (TU9), Engineering Hub',
    avgFee: '$500 - $12K/year',
    exams: ['IELTS', 'TOEFL', 'GRE'],
    popularFields: 'Mechanical Engineering, Automotive, AI, Renewable Energy',
  },
  {
    country: 'Ireland',
    flag: '🇮🇪',
    highlights: 'European Tech Headquarters Hub, 2-Year Stay-Back Option',
    avgFee: '$14K - $28K/year',
    exams: ['IELTS', 'TOEFL', 'PTE'],
    popularFields: 'Cloud Computing, FinTech, Pharma, Biotechnology',
  },
  {
    country: 'France',
    flag: '🇫🇷',
    highlights: 'Grandes Écoles (HEC, INSEAD, ESSEC), Strong Luxury & MBA Track',
    avgFee: '$10K - $35K/year',
    exams: ['GMAT', 'GRE', 'IELTS', 'TOEFL'],
    popularFields: 'Luxury Brand Management, Finance, Hospitality, Aerospace',
  },
];

const StudyAbroad = () => {
  const [searchParams] = useSearchParams();
  const queryText = (searchParams.get('q') || '').trim();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [queryText]);

  const normalizedQuery = queryText.toLowerCase();
  const matchedDestinations = normalizedQuery
    ? DESTINATIONS.filter(
        (d) =>
          normalizedQuery.includes(d.country.toLowerCase()) ||
          d.popularFields.toLowerCase().includes(normalizedQuery)
      )
    : DESTINATIONS;

  const displayList = matchedDestinations.length > 0 ? matchedDestinations : DESTINATIONS;

  return (
    <div className="bg-light min-vh-100 py-5">
      <Container>
        <Card className="border-0 shadow-sm p-4 p-md-5 mb-4 text-white" style={{ background: 'linear-gradient(135deg, #0b1b32 0%, #1d4e89 100%)' }}>
          <Row className="align-items-center g-4">
            <Col lg={8}>
              <Badge bg="warning" text="dark" className="mb-2 px-3 py-1 rounded-pill fw-bold">
                <FaGlobeAmericas className="me-1" /> Global Admissions &amp; Exam Hub
              </Badge>
              <h1 className="fw-bold mb-2">
                {queryText ? `Study Abroad: ${queryText}` : 'Explore Top Study Abroad Destinations'}
              </h1>
              <p className="text-white-50 mb-0">
                Compare typical international tuition estimates, required entrance &amp; English proficiency tests, and career pathways across leading global education destinations.
              </p>
            </Col>
            <Col lg={4} className="text-lg-end d-flex flex-wrap gap-2 justify-content-lg-end">
              <Button as={Link} to="/exams?q=IELTS" variant="warning" className="fw-bold text-dark rounded-pill px-4">
                International Exams
              </Button>
              <Button as={Link} to="/colleges" variant="outline-light" className="rounded-pill px-4">
                Browse Domestic Directory
              </Button>
            </Col>
          </Row>
        </Card>

        {queryText && (
          <Alert variant="info" className="border-0 shadow-sm d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
            <span>
              Showing study abroad destination guides matching <strong>&ldquo;{queryText}&rdquo;</strong>.
              International partner universities added via Admin CRM automatically appear in the main directory under Country filters.
            </span>
            <Link to="/study-abroad" className="btn btn-sm btn-outline-primary rounded-pill px-3">
              View All Destinations
            </Link>
          </Alert>
        )}

        <Row className="g-4">
          {displayList.map((dest) => (
            <Col md={6} lg={4} key={dest.country}>
              <Card className="border-0 shadow-sm h-100 hover-lift">
                <Card.Body className="p-4 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <h4 className="fw-bold text-primary mb-0">
                      <span className="me-2">{dest.flag}</span>Study in {dest.country}
                    </h4>
                    <Badge bg="light" text="dark" className="border fw-semibold">
                      {dest.avgFee}
                    </Badge>
                  </div>
                  <p className="text-muted small mb-3">{dest.highlights}</p>
                  <div className="mb-3">
                    <div className="small fw-semibold text-dark mb-1">
                      <FaGraduationCap className="me-1 text-primary" /> Popular Streams
                    </div>
                    <div className="small text-muted">{dest.popularFields}</div>
                  </div>
                  <div className="mb-4">
                    <div className="small fw-semibold text-dark mb-1">
                      <FaBookOpen className="me-1 text-success" /> Key Entrance &amp; Language Tests
                    </div>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {dest.exams.map((ex) => (
                        <Link
                          key={ex}
                          to={`/exams?q=${encodeURIComponent(ex)}`}
                          className="badge text-decoration-none px-2 py-1"
                          style={{ backgroundColor: '#e8f4f4', color: '#005b60', border: '1px solid #b8dcde' }}
                        >
                          {ex}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center">
                    <Link to="/career" className="small fw-bold text-primary text-decoration-none">
                      Free Counseling <FaArrowRight className="ms-1" />
                    </Link>
                    <Link to="/scholarships" className="small text-muted text-decoration-none">
                      <FaUniversity className="me-1" /> Scholarships
                    </Link>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      </Container>
    </div>
  );
};

export default StudyAbroad;
