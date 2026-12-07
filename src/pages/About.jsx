import React, { useContext } from 'react';
import { Container, Row, Col, Card } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';
import { SiteContext } from '../contexts/SiteContext';

const About = () => {
  const { systemStats, loading } = useContext(CollegeContext);
  const { siteData } = useContext(SiteContext);

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <section className="bg-white py-5 text-center">
        <Container>
          <motion.h1 initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="fw-bold text-primary mb-4">
            {siteData?.about?.title || 'About thecollegecompass'}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="fs-5 text-muted mx-auto" style={{ maxWidth: '800px', lineHeight: '1.8' }}>
            {siteData?.about?.description || 'Our mission is to empower students with transparent, database-verified details on colleges, entrance exams, placements, and fee structures across India.'}
          </motion.p>
        </Container>
      </section>

      <Container className="mt-5">
        <Row className="g-4 text-center">
          <Col md={4}>
            <Card className="border-0 shadow-sm h-100 p-4">
              <h2 className="display-4 fw-bold text-warning mb-3">
                {loading ? '...' : Number(systemStats.totalColleges || 0).toLocaleString()}
              </h2>
              <h5 className="fw-bold text-dark">Active Colleges</h5>
              <p className="text-muted small">Live verified institutions maintained directly via Admin CRM & Excel sync.</p>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm h-100 p-4">
              <h2 className="display-4 fw-bold text-success mb-3">
                {loading ? '...' : Number(systemStats.totalCourses || 0).toLocaleString()}
              </h2>
              <h5 className="fw-bold text-dark">Courses Indexed</h5>
              <p className="text-muted small">Structured degree & diploma programs across Engineering, MBA, Medical, Law & Design.</p>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm h-100 p-4">
              <h2 className="display-4 fw-bold text-info mb-3">
                {loading ? '...' : Number(systemStats.totalExams || 0).toLocaleString()}
              </h2>
              <h5 className="fw-bold text-dark">Entrance Exams</h5>
              <p className="text-muted small">Schedules, eligibility, patterns, and accepting colleges.</p>
            </Card>
          </Col>
        </Row>

        <div className="mt-5 bg-primary text-white p-5 rounded-4 text-center shadow">
          <h3 className="fw-bold mb-3">{siteData?.about?.ctaTitle || 'Ready to Start Your Journey?'}</h3>
          <p className="mb-4 opacity-75">{siteData?.about?.ctaSubtitle || 'Explore live college listings and request direct admission counseling.'}</p>
          <Link to="/colleges" className="btn btn-warning btn-lg rounded-pill fw-bold shadow-sm" style={{ backgroundColor: 'var(--accent-gold)' }}>
            Explore Colleges
          </Link>
        </div>
      </Container>
    </div>
  );
};

export default About;
