import React, { useState, useContext, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Badge, Button, ListGroup, Spinner } from 'react-bootstrap';
import { FaExchangeAlt, FaTimes } from 'react-icons/fa';
import { useSearchParams, Link } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import CollegeImg from '../components/CollegeImg';
import { formatFeeDisplay } from '../../shared/feeUtils';

const CompareColleges = () => {
  const { fetchColleges } = useContext(CollegeContext);
  const { student, trackActivity } = useContext(StudentAuthContext);
  const [searchParams] = useSearchParams();
  const [selectedColleges, setSelectedColleges] = useState([]);
  const [loadingSelected, setLoadingSelected] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Load initial IDs from query params cleanly from Postgres API
  useEffect(() => {
    const idsParam = searchParams.get('ids');
    const c1 = searchParams.get('c1') || searchParams.get('c');
    const c2 = searchParams.get('c2');
    const c3 = searchParams.get('c3');

    let initial = [];
    if (idsParam) {
      initial = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
    } else {
      if (c1) initial.push(c1);
      if (c2) initial.push(c2);
      if (c3) initial.push(c3);
    }

    if (initial.length > 0) {
      setLoadingSelected(true);
      fetchColleges({ ids: initial.slice(0, 3).join(',') })
        .then((res) => {
          const cols = res?.colleges || [];
          setSelectedColleges(cols);
          if (student && cols.length > 0) {
            trackActivity('COMPARE', {
              pagePath: '/compare',
              metadata: { comparedIds: cols.map((c) => c.id), comparedNames: cols.map((c) => c.name) },
            });
          }
        })
        .catch(() => setSelectedColleges([]))
        .finally(() => setLoadingSelected(false));
    }
  }, [searchParams, fetchColleges, student, trackActivity]);

  // Debounced live DB search for comparison selector
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetchColleges({ q: searchQuery.trim(), limit: 8 });
        const selectedSet = new Set(selectedColleges.map((c) => c.id));
        setSuggestions((res.colleges || []).filter((c) => !selectedSet.has(c.id)));
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedColleges, fetchColleges]);

  const handleSelect = (college) => {
    if (selectedColleges.length < 3) {
      const updated = [...selectedColleges, college];
      setSelectedColleges(updated);
      if (student) {
        trackActivity('COMPARE', {
          pagePath: '/compare',
          collegeId: college.id,
          collegeName: college.name,
          metadata: { comparedIds: updated.map((c) => c.id), comparedNames: updated.map((c) => c.name) },
        });
      }
    }
    setSearchQuery('');
    setSuggestions([]);
    setShowSearch(false);
  };

  const handleRemove = (id) => {
    setSelectedColleges((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="pt-2 min-vh-100 bg-light pb-5">
      <div className="bg-primary text-white py-5 text-center">
        <Container>
          <h1 className="fw-bold mb-3"><FaExchangeAlt className="me-3" />Compare Colleges</h1>
          <p className="fs-5 opacity-75">Compare up to 3 institutions side-by-side using real-time database metrics.</p>
        </Container>
      </div>

      <Container className="my-5">
        {loadingSelected && (
          <div className="text-center py-4"><Spinner animation="border" variant="primary" /></div>
        )}

        <Row className="g-4 justify-content-center">
          {selectedColleges.map((college) => (
            <Col md={4} key={college.id}>
              <Card className="border-0 shadow-sm text-center h-100 position-relative p-3">
                <Button
                  variant="link"
                  className="position-absolute top-0 end-0 text-muted p-2"
                  onClick={() => handleRemove(college.id)}
                  style={{ zIndex: 10 }}
                >
                  <FaTimes size={18} />
                </Button>
                <div style={{ height: '140px', borderRadius: '8px', overflow: 'hidden' }} className="mb-3">
                  <CollegeImg college={college} />
                </div>
                <h6 className="fw-bold text-primary mb-1 text-truncate">{college.name}</h6>
                <span className="text-muted small mb-2 d-block">{college.location}, {college.state}</span>
                <div className="mt-auto">
                  <Badge bg="info" className="py-2 px-3 w-100 text-truncate">{college.type}</Badge>
                </div>
              </Card>
            </Col>
          ))}

          {selectedColleges.length < 3 && (
            <Col md={4}>
              <Card className="border-dashed border-2 text-center h-100 d-flex flex-column align-items-center justify-content-center p-4 bg-white shadow-sm" style={{ minHeight: '240px' }}>
                {!showSearch ? (
                  <Button variant="outline-primary" className="rounded-pill px-4 py-2" onClick={() => setShowSearch(true)}>
                    + Add College
                  </Button>
                ) : (
                  <div className="w-100 position-relative">
                    <Form.Control
                      type="text"
                      placeholder="Search any college..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      autoFocus
                      className="rounded-pill"
                    />
                    {searching && <div className="text-muted small mt-2"><Spinner size="sm" className="me-1" /> Searching...</div>}
                    {suggestions.length > 0 && (
                      <ListGroup className="position-absolute w-100 shadow mt-1 text-start" style={{ zIndex: 1000, maxHeight: '240px', overflowY: 'auto' }}>
                        {suggestions.map((c) => (
                          <ListGroup.Item key={c.id} action onClick={() => handleSelect(c)} className="small">
                            <strong>{c.name}</strong>
                            <div className="text-muted" style={{ fontSize: '11px' }}>{c.city || c.location}, {c.state}</div>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    )}
                    <Button size="sm" variant="link" className="text-muted mt-2" onClick={() => setShowSearch(false)}>Cancel</Button>
                  </div>
                )}
              </Card>
            </Col>
          )}
        </Row>

        {selectedColleges.length > 0 && (
          <Card className="border-0 shadow-sm mt-5 overflow-auto">
            <Card.Header className="bg-white py-3 fw-bold text-primary">Side-by-Side Comparison</Card.Header>
            <table className="table table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: '20%' }}>Parameter</th>
                  {selectedColleges.map((c) => <th key={c.id}>{c.name}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="fw-semibold">Location</td>
                  {selectedColleges.map((c) => <td key={c.id}>{c.location}, {c.state}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Ranking</td>
                  {selectedColleges.map((c) => <td key={c.id}>#{c.ranking}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Student Rating</td>
                  {selectedColleges.map((c) => <td key={c.id}>★ {c.rating} ({c.reviewsCount} reviews)</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Annual / Program Fees</td>
                  {selectedColleges.map((c) => <td key={c.id}>{formatFeeDisplay(c)}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Average Package</td>
                  {selectedColleges.map((c) => <td key={c.id}>{c.averagePackage || 'N/A'}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Highest Package</td>
                  {selectedColleges.map((c) => <td key={c.id}>{c.highestPackage || 'N/A'}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Exams Accepted</td>
                  {selectedColleges.map((c) => <td key={c.id}>{c.exams || 'Merit Based'}</td>)}
                </tr>
                <tr>
                  <td className="fw-semibold">Profile</td>
                  {selectedColleges.map((c) => (
                    <td key={c.id}>
                      <Link to={`/colleges/${c.id}`} className="btn btn-sm btn-outline-primary rounded-pill">View Full Profile</Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </Card>
        )}
      </Container>
    </div>
  );
};

export default CompareColleges;
