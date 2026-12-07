import React, { useState, useContext, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, InputGroup, Spinner } from 'react-bootstrap';
import { useNavigate, Link } from 'react-router-dom';
import { FaUserShield, FaLock, FaEnvelope, FaEye, FaEyeSlash, FaArrowLeft } from 'react-icons/fa';
import { AuthContext } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const Login = () => {
  const { currentUser, handleLogin } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser) {
      navigate('/admin');
    }
  }, [currentUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Please enter email and password.', 'warning');
      return;
    }
    setSubmitting(true);
    const res = await handleLogin(email, password);
    setSubmitting(false);
    if (res.success) {
      showToast(`Signed in as ${res.user.name} (${res.user.role})`, 'success');
      navigate('/admin');
    } else {
      showToast(res.message || 'Invalid credentials', 'error');
    }
  };

  return (
    <div className="login-page-wrapper" style={{ minHeight: '100vh', backgroundColor: '#f8fafc', paddingTop: '60px' }}>
      <Container className="py-5">
        <div className="mb-4">
          <Link to="/" className="text-decoration-none text-muted small d-inline-flex align-items-center gap-2">
            <FaArrowLeft /> Back to Website
          </Link>
        </div>

        <Row className="g-0 shadow-lg rounded-4 overflow-hidden bg-white mx-auto" style={{ maxWidth: '960px', minHeight: '520px' }}>
          <Col lg={6} className="d-none d-lg-flex flex-column justify-content-between p-5 text-white" style={{ background: 'linear-gradient(135deg, #006b70 0%, #004246 100%)' }}>
            <div>
              <h2 className="fw-bold mb-1">thecollege<span style={{ color: '#f26822' }}>compass</span></h2>
              <p className="opacity-75 small">Central Admin CRM & Data Control Engine</p>
            </div>
            <div>
              <h3 className="fw-bold mb-3">Database Control Center</h3>
              <p className="opacity-90 small" style={{ lineHeight: '1.7' }}>
                Manage college listings, moderate student reviews, track admission leads in real time, and sync spreadsheets + campus images directly to cloud storage.
              </p>
            </div>
            <div className="small opacity-75">Protected by JWT & Role-Based Access Control</div>
          </Col>

          <Col lg={6} className="p-4 p-md-5 d-flex flex-column justify-content-center">
            <div className="text-center mb-4">
              <div className="d-inline-flex p-3 rounded-circle bg-primary bg-opacity-10 text-primary mb-3">
                <FaUserShield size={28} />
              </div>
              <h4 className="fw-bold text-dark mb-1">Admin CRM Sign In</h4>
              <p className="text-muted small">Authorized staff access only (Super Admin, Admin, Operator, Viewer)</p>
            </div>

            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold text-muted">Staff Email</Form.Label>
                <InputGroup>
                  <InputGroup.Text className="bg-light"><FaEnvelope className="text-muted" /></InputGroup.Text>
                  <Form.Control
                    type="email"
                    required
                    placeholder="admin@thecollegecompass.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </InputGroup>
              </Form.Group>

              <Form.Group className="mb-4">
                <Form.Label className="small fw-semibold text-muted">Password</Form.Label>
                <InputGroup>
                  <InputGroup.Text className="bg-light"><FaLock className="text-muted" /></InputGroup.Text>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <Button variant="outline-secondary" type="button" onClick={() => setShowPassword((v) => !v)}>
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </Button>
                </InputGroup>
              </Form.Group>

              <Button type="submit" variant="primary" className="btn-primary-custom w-100 py-2 fw-bold rounded-pill shadow-sm" disabled={submitting}>
                {submitting ? <><Spinner size="sm" className="me-2" /> Authenticating...</> : 'Sign In to Admin CRM'}
              </Button>
            </Form>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default Login;
