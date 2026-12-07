import React, { useState, useContext, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, InputGroup } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FaUserGraduate, FaShieldAlt, FaEye, FaEyeSlash, FaCheckCircle } from 'react-icons/fa';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';

const StudentRegister = () => {
  const { student, registerStudent } = useContext(StudentAuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    securityAnswer: '',
    targetCourse: '',
    preferredState: '',
    consentTracking: true,
  });
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (student) navigate('/student/dashboard');
  }, [student, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.email.trim() && !form.phone.trim()) {
      setErrorMsg('Please provide at least an email address or a phone number.');
      return;
    }
    if (!form.consentTracking) {
      setErrorMsg('Please accept the privacy & counseling tracking notice.');
      return;
    }

    setSubmitting(true);
    const res = await registerStudent(form);
    setSubmitting(false);

    if (res.success) {
      showToast(`Welcome ${res.student.name}! Your Student ID is ${res.student.studentCode}`, 'success');
      navigate('/student/dashboard');
    } else {
      setErrorMsg(res.message || 'Registration failed');
    }
  };

  return (
    <div className="py-5 bg-light min-vh-100">
      <Container>
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <Card className="border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="bg-primary text-white p-4 text-center">
                <FaUserGraduate size={36} className="mb-2 text-warning" />
                <h3 className="fw-bold mb-1">Student Registration</h3>
                <p className="small opacity-75 mb-0">
                  Create your personal discovery account & receive a unique Student ID (e.g. STU-000001)
                </p>
              </div>

              <Card.Body className="p-4 p-md-5">
                {errorMsg && <Alert variant="danger" className="small">{errorMsg}</Alert>}

                <Form onSubmit={handleSubmit}>
                  <Row className="g-3">
                    <Col md={12}>
                      <Form.Label className="small fw-semibold">Full Name *</Form.Label>
                      <Form.Control
                        required
                        placeholder="e.g. Priya Verma"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Email Address</Form.Label>
                      <Form.Control
                        type="email"
                        placeholder="priya@example.com"
                        value={form.email}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Phone Number</Form.Label>
                      <Form.Control
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={form.phone}
                        onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Password * (min 6 chars)</Form.Label>
                      <InputGroup>
                        <Form.Control
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="Create a strong password"
                          value={form.password}
                          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                        />
                        <Button variant="outline-secondary" type="button" onClick={() => setShowPass((v) => !v)}>
                          {showPass ? <FaEyeSlash /> : <FaEye />}
                        </Button>
                      </InputGroup>
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Recovery PIN / City Word</Form.Label>
                      <Form.Control
                        placeholder="Used for Forgot Password (e.g. Mumbai)"
                        value={form.securityAnswer}
                        onChange={(e) => setForm((p) => ({ ...p, securityAnswer: e.target.value }))}
                      />
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Target Course / Stream</Form.Label>
                      <Form.Select
                        value={form.targetCourse}
                        onChange={(e) => setForm((p) => ({ ...p, targetCourse: e.target.value }))}
                      >
                        <option value="">Select Stream (Optional)</option>
                        <option value="Engineering">Engineering (B.Tech / M.Tech)</option>
                        <option value="Management">Management (MBA / PGDM)</option>
                        <option value="Medical">Medical (MBBS / BDS)</option>
                        <option value="Law">Law (LLB / CLAT)</option>
                        <option value="Design">Design & Architecture</option>
                        <option value="Commerce">Commerce & Banking</option>
                      </Form.Select>
                    </Col>

                    <Col md={6}>
                      <Form.Label className="small fw-semibold">Preferred State</Form.Label>
                      <Form.Control
                        placeholder="e.g. Maharashtra, Karnataka"
                        value={form.preferredState}
                        onChange={(e) => setForm((p) => ({ ...p, preferredState: e.target.value }))}
                      />
                    </Col>

                    <Col md={12}>
                      <Alert variant="info" className="small mb-2 border-0 bg-primary bg-opacity-10 text-dark">
                        <div className="fw-bold text-primary mb-1">
                          <FaShieldAlt className="me-1" /> Student Counseling & Privacy Notice
                        </div>
                        To help personalize your college shortlist and assist our counseling team, your activity
                        (searches, viewed/saved colleges, comparisons, inquiries, and page engagement) is linked with
                        your Student ID. Passwords are always stored encrypted with bcrypt.
                      </Alert>
                      <Form.Check
                        type="checkbox"
                        id="student-consent-chk"
                        required
                        checked={form.consentTracking}
                        onChange={(e) => setForm((p) => ({ ...p, consentTracking: e.target.checked }))}
                        label="I understand and agree that my activity is logged with my Student ID to assist admission counseling."
                        className="small fw-medium"
                      />
                    </Col>
                  </Row>

                  <Button
                    type="submit"
                    variant="primary"
                    className="btn-primary-custom w-100 rounded-pill py-2 fw-bold mt-4"
                    disabled={submitting}
                  >
                    {submitting ? 'Creating Account...' : <><FaCheckCircle className="me-2" />Create Student Account</>}
                  </Button>
                </Form>

                <div className="text-center mt-4 small">
                  Already have a student account?{' '}
                  <Link to="/student/login" className="fw-bold text-primary text-decoration-none">
                    Sign In Here
                  </Link>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default StudentRegister;
