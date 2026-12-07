import React, { useState, useEffect, useContext } from 'react';
import { Container, Card, Badge, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';

const Rankings = () => {
  const { fetchColleges } = useContext(CollegeContext);
  const [filter, setFilter] = useState('All');
  const [rankedColleges, setRankedColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const handleCategoryClick = (cat) => {
    setFilter(cat);
    setLoading(true);
  };

  useEffect(() => {
    let active = true;
    fetchColleges({
      sortBy: 'ranking',
      limit: 50,
      ...(filter !== 'All' ? { course: filter } : {}),
    })
      .then((res) => {
        if (active) setRankedColleges(res?.colleges || []);
      })
      .catch(() => {
        if (active) setRankedColleges([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filter, fetchColleges]);

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <div className="bg-primary text-white py-5 text-center">
        <Container>
          <h1 className="fw-bold mb-3">College Rankings 2026</h1>
          <p className="fs-5 opacity-75">Live rankings sorted directly from our verified database.</p>
        </Container>
      </div>

      <Container className="mt-5">
        <div className="d-flex justify-content-center gap-2 mb-5 flex-wrap">
          {['All', 'Engineering', 'Medical', 'Management', 'Design', 'Law'].map((cat) => (
            <Badge
              key={cat}
              pill
              bg={filter === cat ? 'warning' : 'white'}
              text="dark"
              className="px-4 py-2 border shadow-sm"
              style={{ cursor: 'pointer', fontSize: '15px' }}
              onClick={() => handleCategoryClick(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        <Card className="border-0 shadow-sm overflow-auto">
          <Card.Body className="p-0">
            {loading ? (
              <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
            ) : (
              <table className="table table-hover align-middle mb-0">
                <thead className="table-primary text-white">
                  <tr>
                    <th className="px-4 py-3 text-white">Rank</th>
                    <th className="text-white">Institute Name</th>
                    <th className="text-white">Location</th>
                    <th className="text-white">Type</th>
                    <th className="pe-4 text-white">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedColleges.map((r, index) => (
                    <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/colleges/${r.id}`)}>
                      <td className="px-4 fw-bold fs-5 text-primary">#{index + 1}</td>
                      <td>
                        <div className="fw-bold text-dark">{r.name}</div>
                        <span className="text-muted small">DB Ranking: #{r.ranking}</span>
                      </td>
                      <td>{r.location || r.city}, {r.state}</td>
                      <td><Badge bg="light" text="primary" className="border">{r.type}</Badge></td>
                      <td className="pe-4 fw-bold text-warning">★ {r.rating}</td>
                    </tr>
                  ))}
                  {rankedColleges.length === 0 && (
                    <tr><td colSpan="5" className="text-center py-5 text-muted">No ranked colleges found for this category.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </Card.Body>
        </Card>
      </Container>
    </div>
  );
};

export default Rankings;
