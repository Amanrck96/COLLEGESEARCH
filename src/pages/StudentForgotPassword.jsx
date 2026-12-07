import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FaKey, FaCheckCircle } from 'react-icons/fa';
import { useToast } from '../contexts/ToastContext';

const StudentForgotPassword = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState('');
  const [recoveryProof, setRecoveryProof] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/students?action=forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, recoveryProof }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setResetToken(data.resetToken);
      setStudentCode(data.studentCode || '');
      setStep(2);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/students?action=reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, resetToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed');
      setDoneMsg(data.message);
      showToast('Password updated! Please sign in with your new password.', 'success');
      setTimeout(() => navigate('/student/login'), 1200);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-5 bg-light min-vh-100">
      <Container>
        <Row className="justify-content-center">
          <Col md={7} lg={5}>
            <Card className="border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="bg-primary text-white p-4 text-center">
                <FaKey size={30} className="mb-2 text-warning" />
                <h4 className="fw-bold mb-1">Reset Student Password</h4>
                <p className="small opacity-75 mb-0">Two-factor self-service account recovery</p>
              </div>

              <Card.Body className="p-4 p-md-5">
                {errorMsg && <Alert variant="danger" className="small">{errorMsg}</Alert>}
                {doneMsg && (
                  <Alert variant="success" className="small">
                    <FaCheckCircle className="me-1" /> {doneMsg}
                  </Alert>
                )}

                {step === 1 ? (
                  <Form onSubmit={handleVerify}>
                    <Form.Group className="mb-3">
                      <Form.Label className="small fw-semibold">Registered Email, Phone, or Student ID *</Form.Label>
                      <Form.Control
                        required
                        placeholder="email@example.com or STU-000001"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                      />
                    </Form.Group>
                    <Form.Group className="mb-4">
                      <Form.Label className="small fw-semibold">Verification Proof (Registered Phone OR Recovery Word/PIN) *</Form.Label>
                      <Form.Control
                        required
                        placeholder="Enter phone number or security recovery word"
                        value={recoveryProof}
                        onChange={(e) => setRecoveryProof(e.target.value)}
                      />
                    </Form.Group>
                    <Button type="submit" variant="primary" className="btn-primary-custom w-100 rounded-pill py-2 fw-bold" disabled={loading}>
                      {loading ? 'Verifying...' : 'Verify Account'}
                    </Button>
                  </Form>
                ) : (
                  <Form onSubmit={handleReset}>
                    {studentCode && (
                      <Alert variant="info" className="small py-2">
                        Verified account: <strong>{studentCode}</strong>
                      </Alert>
                    )}
                    <Form.Group className="mb-3">
                      <Form.Label className="small fw-semibold">New Password (min 6 chars) *</Form.Label>
                      <Form.Control
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </Form.Group>
                    <Form.Group className="mb-4">
                      <Form.Label className="small fw-semibold">Confirm New Password *</Form.Label>
                      <Form.Control
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </Form.Group>
                    <Button type="submit" variant="success" className="w-100 rounded-pill py-2 fw-bold" disabled={loading}>
                      {loading ? 'Updating Password...' : 'Save New Password'}
                    </Button>
                  </Form>
                )}

                <div className="text-center mt-4 small">
                  <Link to="/student/login" className="text-muted text-decoration-none">← Back to Student Login</Link>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default StudentForgotPassword;
