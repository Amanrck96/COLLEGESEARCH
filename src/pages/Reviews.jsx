import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Spinner } from 'react-bootstrap';
import { FaStar, FaQuoteLeft } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';

const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetch('/api/reviews')
      .then((r) => (r.ok ? r.json() : { reviews: [] }))
      .then((data) => setReviews((data.reviews || []).filter((r) => r.reviewType === 'REVIEW')))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <div className="bg-primary text-white py-5 text-center">
        <Container>
          <h1 className="fw-bold mb-3">Honest Student Reviews</h1>
          <p className="fs-5 opacity-75">Admin-verified student reviews published live from our database.</p>
        </Container>
      </div>

      <Container className="my-5">
        {loading ? (
          <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
        ) : (
          <Row className="g-4">
            {reviews.map((r) => (
              <Col md={6} lg={4} key={r.id}>
                <Card
                  className="border-0 shadow-sm h-100 custom-card cursor-pointer"
                  onClick={() => r.collegeId && navigate(`/colleges/${r.collegeId}`)}
                >
                  <Card.Body className="p-4 d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <Badge bg="success" className="px-3 py-1">Verified</Badge>
                      <div className="text-warning">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <FaStar key={i} color={i < Math.round(r.rating) ? '#ffc107' : '#dee2e6'} />
                        ))}
                        <span className="ms-2 text-muted small">({r.rating})</span>
                      </div>
                    </div>
                    <FaQuoteLeft className="text-primary opacity-25 mb-2" size={24} />
                    <Card.Text className="text-muted small flex-grow-1">"{r.content}"</Card.Text>
                    <div className="border-top pt-3 mt-3">
                      <div className="fw-bold text-primary text-truncate">{r.collegeName || `College #${r.collegeId}`}</div>
                      <div className="text-muted small">Reviewed by {r.authorName} • {r.timestamp}</div>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
            {reviews.length === 0 && (
              <Col className="text-center text-muted py-5">
                No approved student reviews yet. Submit a review on any college detail page!
              </Col>
            )}
          </Row>
        )}
      </Container>
    </div>
  );
};

export default Reviews;
