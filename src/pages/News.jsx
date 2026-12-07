import React, { useState, useContext } from 'react';
import { Container, Row, Col, Card, Badge, Button, InputGroup, Form, Modal } from 'react-bootstrap';
import { FaCalendarAlt, FaSearch, FaClock, FaBookOpen, FaShareAlt, FaTag, FaNewspaper } from 'react-icons/fa';
import { SiteContext } from '../contexts/SiteContext';
import { DEFAULT_ARTICLES } from '../../api/_lib/cmsDefaults';

export const EDUCATION_ARTICLES = DEFAULT_ARTICLES;

const News = () => {
  const { siteData } = useContext(SiteContext);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeArticle, setActiveArticle] = useState(null);

  const articlesList = Array.isArray(siteData?.articles) && siteData.articles.length > 0
    ? siteData.articles
    : DEFAULT_ARTICLES;

  const categories = ['All', ...Array.from(new Set(articlesList.map((a) => a.category).filter(Boolean)))];

  const filtered = articlesList.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = (item.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.summary || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      {/* Banner */}
      <div className="bg-primary text-white py-5 text-center shadow-sm">
        <Container>
          <span className="badge bg-warning text-dark px-3 py-2 rounded-pill fw-bold text-uppercase mb-3">
            Higher Education Bulletin 2026
          </span>
          <h1 className="fw-bold mb-3 display-5">Education News, Admission Alerts & Articles</h1>
          <p className="fs-5 opacity-75 mx-auto" style={{ maxWidth: '750px' }}>
            Curated updates on national entrance exams, JoSAA counseling schedules, IIM cutoffs, NIRF rankings, and university guidelines.
          </p>

          <div className="mx-auto mt-4" style={{ maxWidth: '650px' }}>
            <InputGroup size="lg" className="shadow rounded-pill overflow-hidden bg-white p-1">
              <InputGroup.Text className="bg-white border-0 ps-3">
                <FaSearch className="text-primary" />
              </InputGroup.Text>
              <Form.Control 
                placeholder="Search articles, notifications, counseling (e.g. JEE, NEET, JoSAA, NIRF)..."
                className="border-0 shadow-none ps-2"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </div>
        </Container>
      </div>

      <Container className="my-5">
        {/* Category Filter Pills */}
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

        {/* Articles List */}
        <Row className="g-4">
          {filtered.map(article => (
            <Col lg={6} key={article.id}>
              <Card className="border-0 shadow-sm h-100 custom-card overflow-hidden d-flex flex-column flex-sm-row">
                <div 
                  className="bg-primary text-white p-3 d-flex flex-column align-items-center justify-content-center text-center flex-shrink-0" 
                  style={{ minWidth: '110px', minHeight: '120px' }}
                >
                  <h2 className="mb-0 fw-bold">{article.day}</h2>
                  <span className="small text-uppercase fw-semibold">{article.month}</span>
                  <span className="small opacity-75">{article.year}</span>
                </div>

                <Card.Body className="d-flex flex-column p-4">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <Badge bg="light" text="primary" className="border px-2 py-1 fw-bold">
                      <FaTag className="me-1" /> {article.category}
                    </Badge>
                    <span className="small text-muted">
                      <FaClock className="me-1" /> {article.readTime}
                    </span>
                  </div>

                  <h5 className="fw-bold text-dark mb-2 leading-snug">{article.title}</h5>
                  <Card.Text className="text-muted small mb-4 flex-grow-1">
                    {article.summary}
                  </Card.Text>

                  <div>
                    <Button 
                      variant="outline-primary" 
                      size="sm" 
                      className="rounded-pill px-4 fw-bold"
                      onClick={() => setActiveArticle(article)}
                    >
                      <FaBookOpen className="me-1" /> Read Full Article &raquo;
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}

          {filtered.length === 0 && (
            <Col xs={12} className="text-center py-5 text-muted">
              <h4>No education articles found matching "{searchTerm}".</h4>
              <p>Try searching for JEE, NEET, IIM, or JoSAA counseling.</p>
            </Col>
          )}
        </Row>
      </Container>

      {/* Article Reader Modal */}
      {activeArticle && (
        <Modal show={true} onHide={() => setActiveArticle(null)} size="lg" centered>
          <Modal.Header closeButton className="border-0 pb-0">
            <div>
              <Badge bg="primary" className="mb-2">{activeArticle.category}</Badge>
              <Modal.Title className="fw-bold fs-4">{activeArticle.title}</Modal.Title>
              <div className="text-muted small mt-1">
                <FaCalendarAlt className="me-1" /> Published on {activeArticle.date} • <FaClock className="ms-2 me-1" /> {activeArticle.readTime}
              </div>
            </div>
          </Modal.Header>
          <Modal.Body className="p-4">
            <div className="mb-4 rounded overflow-hidden" style={{ maxHeight: '250px' }}>
              <img 
                src={activeArticle.img || '/images/campuses/campus_architecture_1.jpg'} 
                alt={activeArticle.title}
                onError={(e) => {
                  if (!e.currentTarget.dataset.fb) {
                    e.currentTarget.dataset.fb = '1';
                    e.currentTarget.src = '/images/campuses/campus_architecture_1.jpg';
                  }
                }}
                style={{ width: '100%', height: '220px', objectFit: 'cover' }}
              />
            </div>

            <div className="p-3 bg-light rounded mb-4 text-dark fw-semibold small border-start border-4 border-primary">
              {activeArticle.summary}
            </div>

            <div className="text-secondary" style={{ whiteSpace: 'pre-line', lineHeight: '1.8' }}>
              {activeArticle.content}
            </div>
          </Modal.Body>
          <Modal.Footer className="border-0 pt-0">
            <Button variant="secondary" className="rounded-pill px-4" onClick={() => setActiveArticle(null)}>
              Close Reader
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default News;
