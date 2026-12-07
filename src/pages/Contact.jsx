import React, { useState, useContext, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { FaPhoneAlt, FaEnvelope, FaMapMarkerAlt, FaCheckCircle } from 'react-icons/fa';
import { CollegeContext } from '../contexts/CollegeContext';
import { SiteContext } from '../contexts/SiteContext';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';

const Contact = () => {
  const { submitLead } = useContext(CollegeContext);
  const { siteData } = useContext(SiteContext);
  const { student } = useContext(StudentAuthContext);
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    college: '',
    course: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (student) {
      setFormData((prev) => ({
        ...prev,
        name: prev.name || student.name || '',
        phone: prev.phone || student.phone || '',
        email: prev.email || student.email || '',
        course: prev.course || student.targetCourse || '',
      }));
    }
  }, [student]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || (!formData.phone && !formData.email)) {
      showToast('Please enter your name along with phone or email.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await submitLead({
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        college: formData.college,
        course: formData.course,
        message: formData.message,
        sourcePage: 'Contact',
      });
      setSubmitted(true);
      showToast('Inquiry received and logged in our counselor queue!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not submit form. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-2 pb-5">
      <Container className="pt-5">
        <Row className="g-5">
          <Col lg={5}>
            <div className="mb-5">
              <h2 className="fw-bold text-primary mb-3">Get in Touch</h2>
              <p className="text-muted">Have a query regarding college admissions or counseling? Send us a message and our team will contact you promptly.</p>
            </div>

            <Card className="border-0 shadow-sm bg-primary text-white p-4">
              <div className="d-flex align-items-center mb-4">
                <div className="bg-white text-primary p-3 rounded-circle me-3"><FaMapMarkerAlt size={24} /></div>
                <div><h6 className="fw-bold mb-1">Office Location</h6><span className="small opacity-75">{siteData?.footer?.contactInfo?.address}</span></div>
              </div>
              <div className="d-flex align-items-center mb-4">
                <div className="bg-white text-primary p-3 rounded-circle me-3"><FaPhoneAlt size={24} /></div>
                <div><h6 className="fw-bold mb-1">Phone Number</h6><span className="small opacity-75">{siteData?.footer?.contactInfo?.phone}</span></div>
              </div>
              <div className="d-flex align-items-center">
                <div className="bg-white text-primary p-3 rounded-circle me-3"><FaEnvelope size={24} /></div>
                <div><h6 className="fw-bold mb-1">Email Address</h6><span className="small opacity-75">{siteData?.footer?.contactInfo?.email}</span></div>
              </div>
            </Card>
          </Col>

          <Col lg={7}>
            <Card className="border-0 shadow p-4 p-md-5">
              <h4 className="fw-bold text-dark mb-4">Send us an Admission Inquiry</h4>
              {submitted ? (
                <Alert variant="success" className="p-4 rounded-3 text-center">
                  <FaCheckCircle className="text-success fs-1 mb-3" />
                  <h5 className="fw-bold text-success">Thank You, {formData.name}!</h5>
                  <p className="mb-3 text-muted">Your inquiry has been saved to our CRM and assigned to our counseling desk.</p>
                  <Button
                    variant="outline-success"
                    size="sm"
                    className="rounded-pill px-4"
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: '', phone: '', email: '', college: '', course: '', message: '' });
                    }}
                  >
                    Submit Another Inquiry
                  </Button>
                </Alert>
              ) : (
                <Form onSubmit={handleSubmit}>
                  <Row className="g-3 mb-4">
                    <Col md={6}>
                      <Form.Control
                        type="text"
                        required
                        placeholder="Your Name *"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.name}
                        onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Control
                        type="tel"
                        required
                        placeholder="Phone Number *"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.phone}
                        onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Control
                        type="email"
                        required
                        placeholder="Your Email *"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.email}
                        onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Control
                        type="text"
                        placeholder="Target College / Course"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.college}
                        onChange={(e) => setFormData((p) => ({ ...p, college: e.target.value }))}
                      />
                    </Col>
                    <Col md={12}>
                      <Form.Control
                        type="text"
                        placeholder="Preferred Course Stream (e.g. B.Tech CSE, MBA)"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.course}
                        onChange={(e) => setFormData((p) => ({ ...p, course: e.target.value }))}
                      />
                    </Col>
                    <Col md={12}>
                      <Form.Control
                        as="textarea"
                        rows={4}
                        required
                        placeholder="Your Message *"
                        className="p-3 bg-light border-0 rounded"
                        value={formData.message}
                        onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
                      />
                    </Col>
                  </Row>
                  <Button type="submit" variant="primary" className="btn-primary-custom w-100 py-3 shadow" disabled={submitting}>
                    {submitting ? <><Spinner size="sm" className="me-2" /> Sending...</> : 'Send Message'}
                  </Button>
                </Form>
              )}
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default Contact;
