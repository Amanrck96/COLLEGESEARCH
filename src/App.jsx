import React, { lazy, Suspense, useEffect, useContext, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';

import Layout from './components/Layout';
import Home from './pages/Home';
import Colleges from './pages/Colleges';
import CollegeDetail from './pages/CollegeDetail';
import NotFound from './pages/NotFound';
import Login from './pages/Login';

const Courses = lazy(() => import('./pages/Courses'));
const Exams = lazy(() => import('./pages/Exams'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Rankings = lazy(() => import('./pages/Rankings'));
const Admissions = lazy(() => import('./pages/Admissions'));
const Scholarships = lazy(() => import('./pages/Scholarships'));
const CareerGuidance = lazy(() => import('./pages/CareerGuidance'));
const News = lazy(() => import('./pages/News'));
const CompareColleges = lazy(() => import('./pages/CompareColleges'));
const Contact = lazy(() => import('./pages/Contact'));
const About = lazy(() => import('./pages/About'));
const Admin = lazy(() => import('./pages/Admin'));
const StudentRegister = lazy(() => import('./pages/StudentRegister'));
const StudentLogin = lazy(() => import('./pages/StudentLogin'));
const StudentForgotPassword = lazy(() => import('./pages/StudentForgotPassword'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const StudyAbroad = lazy(() => import('./pages/StudyAbroad'));

import { CollegeProvider } from './contexts/CollegeContext';
import { SiteProvider } from './contexts/SiteContext';
import { AuthProvider } from './contexts/AuthContext';
import { StudentAuthProvider, StudentAuthContext } from './contexts/StudentAuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { LanguageProvider } from './utils/i18n';

const RouteTimeTracker = () => {
  const location = useLocation();
  const { student, trackActivity } = useContext(StudentAuthContext);
  const startTimeRef = useRef(0);
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    const now = Date.now();
    if (!startTimeRef.current) startTimeRef.current = now;
    if (!student) return;

    const prevPath = prevPathRef.current;
    const elapsedSec = Math.round((now - startTimeRef.current) / 1000);

    if (prevPath !== location.pathname && elapsedSec >= 2) {
      trackActivity('TIME_SPENT', { pagePath: prevPath, metadata: { durationSeconds: elapsedSec } }, true);
    }

    startTimeRef.current = now;
    prevPathRef.current = location.pathname;
    trackActivity('PAGE_VIEW', {
      pagePath: `${location.pathname}${location.search}`,
      metadata: { title: document.title },
    });
  }, [location.pathname, location.search, student, trackActivity]);

  useEffect(() => {
    if (!student) return undefined;
    if (!startTimeRef.current) startTimeRef.current = Date.now();
    const flushTime = () => {
      const elapsedSec = Math.round((Date.now() - startTimeRef.current) / 1000);
      if (elapsedSec >= 2) {
        trackActivity(
          'TIME_SPENT',
          { pagePath: prevPathRef.current, metadata: { durationSeconds: elapsedSec } },
          true
        );
        startTimeRef.current = Date.now();
      }
    };
    window.addEventListener('pagehide', flushTime);
    return () => window.removeEventListener('pagehide', flushTime);
  }, [student, trackActivity]);

  return null;
};

function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <StudentAuthProvider>
            <SiteProvider>
              <CollegeProvider>
                <Router>
                  <RouteTimeTracker />
                  <Layout>
                    <Suspense
                      fallback={
                        <div className="d-flex align-items-center justify-content-center min-vh-100 bg-light">
                          <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Loading page...</span>
                          </div>
                        </div>
                      }
                    >
                      <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/colleges" element={<Colleges />} />
                        <Route path="/colleges/:id" element={<CollegeDetail />} />
                        <Route path="/college/:id" element={<CollegeDetail />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/student/register" element={<StudentRegister />} />
                        <Route path="/register" element={<StudentRegister />} />
                        <Route path="/student/login" element={<StudentLogin />} />
                        <Route path="/student/forgot-password" element={<StudentForgotPassword />} />
                        <Route path="/student/dashboard" element={<StudentDashboard />} />
                        <Route path="/student-dashboard" element={<StudentDashboard />} />
                        <Route path="/courses" element={<Courses />} />
                        <Route path="/exams" element={<Exams />} />
                        <Route path="/reviews" element={<Reviews />} />
                        <Route path="/rankings" element={<Rankings />} />
                        <Route path="/admissions" element={<Admissions />} />
                        <Route path="/scholarships" element={<Scholarships />} />
                        <Route path="/career" element={<CareerGuidance />} />
                        <Route path="/career-guidance" element={<CareerGuidance />} />
                        <Route path="/news" element={<News />} />
                        <Route path="/compare" element={<CompareColleges />} />
                        <Route path="/contact" element={<Contact />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/study-abroad" element={<StudyAbroad />} />
                        <Route path="/tools/*" element={<Navigate to="/exams?q=CAT" replace />} />
                        <Route path="/admin/*" element={<Admin />} />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </Suspense>
                  </Layout>
                </Router>
              </CollegeProvider>
            </SiteProvider>
          </StudentAuthProvider>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
