import React, { useContext, useState } from 'react';
import { Container, Row, Col, Form, Button } from 'react-bootstrap';
import { FaFacebook, FaTwitter, FaInstagram, FaLinkedin, FaPaperPlane, FaPhoneAlt, FaEnvelope, FaMapMarkerAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { SiteContext } from '../contexts/SiteContext';
import { CollegeContext } from '../contexts/CollegeContext';
import { useToast } from '../contexts/ToastContext';

const Footer = () => {
  const { siteData } = useContext(SiteContext);
  const { submitLead } = useContext(CollegeContext);
  const { showToast } = useToast();
  const { description, social, quickLinks, popularCategories, contactInfo } = siteData.footer;
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      await submitLead({
        name: 'Newsletter Subscriber',
        email: newsletterEmail.trim(),
        sourcePage: 'Newsletter',
        message: 'Subscribed to admission alerts via footer newsletter',
      });
      setNewsletterEmail('');
      showToast('Subscribed! Admission updates inquiry logged in CRM.', 'success');
    } catch (err) {
      showToast(err.message || 'Subscription failed', 'error');
    } finally {
      setSubscribing(false);
    }
  };
  return (
    <footer className="footer mt-auto">
      <Container>
        <Row className="gy-4">
          <Col lg={4} md={6}>
            <div className="mb-4">
              <h3 className="fw-bold mb-3 d-flex align-items-center">
                <span className="text-white">{siteData?.brand?.primary || 'thecollege'}</span>
                <span style={{ color: 'var(--accent-light)' }}>{siteData?.brand?.accent || 'compass'}</span>
              </h3>
              <p style={{ color: 'rgba(255,255,255,0.7)', lineHeight: '1.8' }}>
                {description}
              </p>
              <div className="d-flex gap-3 mt-4">
                {social.facebook && <a href={social.facebook} target="_blank" rel="noopener noreferrer" className="text-white fs-5"><FaFacebook /></a>}
                {social.twitter && <a href={social.twitter} target="_blank" rel="noopener noreferrer" className="text-white fs-5"><FaTwitter /></a>}
                {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="text-white fs-5"><FaInstagram /></a>}
                {social.linkedin && <a href={social.linkedin} target="_blank" rel="noopener noreferrer" className="text-white fs-5"><FaLinkedin /></a>}
              </div>
            </div>
          </Col>
          
          <Col lg={2} md={6} sm={6}>
            <h5>Quick Links</h5>
            {quickLinks.map(link => (
              <Link key={link.id} to={link.url}>{link.title}</Link>
            ))}
          </Col>

          <Col lg={3} md={6} sm={6}>
            <h5>Popular Categories</h5>
            {popularCategories.map(cat => (
              <Link key={cat.id} to={cat.url}>{cat.title}</Link>
            ))}
          </Col>

          <Col lg={3} md={6}>
            <h5>Contact Info</h5>
            <div className="d-flex align-items-center mb-3" style={{ color: 'rgba(255,255,255,0.7)' }}>
              <FaMapMarkerAlt className="me-3 fs-5" color="var(--accent-gold)" />
              <span>{contactInfo.address}</span>
            </div>
            <div className="d-flex align-items-center mb-3" style={{ color: 'rgba(255,255,255,0.7)' }}>
              <FaPhoneAlt className="me-3 fs-5" color="var(--accent-gold)" />
              <span>{contactInfo.phone}</span>
            </div>
            <div className="d-flex align-items-center mb-4" style={{ color: 'rgba(255,255,255,0.7)' }}>
              <FaEnvelope className="me-3 fs-5" color="var(--accent-gold)" />
              <span>{contactInfo.email}</span>
            </div>
            
            <h6 className="text-white mb-3">Newsletter Signup</h6>
            <Form className="d-flex" onSubmit={handleSubscribe}>
              <Form.Control
                type="email"
                required
                placeholder="Your email..."
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="rounded-start border-0"
              />
              <Button type="submit" disabled={subscribing} variant="warning" className="rounded-end border-0" style={{ background: 'var(--accent-gold)' }}>
                <FaPaperPlane />
              </Button>
            </Form>
          </Col>
        </Row>
        
        <div className="footer-bottom">
          <p className="mb-0">
            &copy; {new Date().getFullYear()} thecollegecompass Platform. All Rights Reserved.
            <br />
            Designed strictly for modern education branding.
          </p>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
