import React, { useState, useContext, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, InputGroup } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FaUserGraduate, FaEnvelope, FaLock, FaEye, FaEyeSlash } from 'react-icons/fa';
import { StudentAuthContext } from '../contexts/StudentAuthContext';
import { useToast } from '../contexts/ToastContext';

const StudentLogin = () => {
  const { student, loginStudent } = useContext(StudentAuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (student) navigate('/student/dashboard');
  }, [student, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginStudent(identifier, password);
    setSubmitting(false);

    if (res.success) {
      showToast(`Signed in as ${res.student.name} (${res.student.studentCode})`, 'success');
      navigate('/student/dashboard');
    } else {
      setErrorMsg(res.message || 'Invalid credentials');
    }
  };

  return (
    <div className="py-5 bg-light min-vh-100">
      <Container>
        <Row className="justify-content-center">
          <Col md={7} lg={5}>
            <Card className="border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="bg-primary text-white p-4 text-center">
                <FaUserGraduate size={34} className="mb-2 text-warning" />
                <h3 className="fw-bold mb-1">Student Portal Login</h3>
                <p className="small opacity-75 mb-0">
                  Access saved colleges, search history & counselor inquiry statuses
                </p>
              </div>

              <Card.Body className="p-4 p-md-5">
                {errorMsg && <Alert variant={errorMsg.includes('rate-limited') || errorMsg.includes('Too many') ? 'warning' : 'danger'} className="small">{errorMsg}</Alert>}

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Email, Phone, or Student ID *</Form.Label>
                    <InputGroup>
                      <InputGroup.Text className="bg-light"><FaEnvelope className="text-muted" /></InputGroup.Text>
                      <Form.Control
                        required
                        placeholder="email@example.com, 9876543210, or STU-000001"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                      />
                    </InputGroup>
                  </Form.Group>

                  <Form.Group className="mb-2">
                    <Form.Label className="small fw-semibold">Password *</Form.Label>
                    <InputGroup>
                      <InputGroup.Text className="bg-light"><FaLock className="text-muted" /></InputGroup.Text>
                      <Form.Control
                        type={showPass ? 'text' : 'password'}
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <Button variant="outline-secondary" type="button" onClick={() => setShowPass((v) => !v)}>
                        {showPass ? <FaEyeSlash /> : <FaEye />}
                      </Button>
                    </InputGroup>
                  </Form.Group>

                  <div className="text-end mb-4">
                    <Link to="/student/forgot-password" className="small text-primary text-decoration-none fw-semibold">
                      Forgot Password?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    className="btn-primary-custom w-100 rounded-pill py-2 fw-bold"
                    disabled={submitting}
                  >
                    {submitting ? 'Signing In...' : 'Sign In'}
                  </Button>
                </Form>

                <hr className="my-4" />
                <div className="text-center small">
                  New to thecollegecompass?{' '}
                  <Link to="/student/register" className="fw-bold text-primary text-decoration-none">
                    Register Free Student Account
                  </Link>
                </div>
                <div className="text-center mt-2">
                  <Link to="/admin" className="text-muted" style={{ fontSize: '12px' }}>
                    Staff / Admin CRM Portal →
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

export default StudentLogin;
