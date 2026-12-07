import React, { createContext, useState, useEffect, useCallback, useRef } from 'react';

export const StudentAuthContext = createContext();

export const StudentAuthProvider = ({ children }) => {
  const [student, setStudent] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [studentLoading, setStudentLoading] = useState(true);
  const [studentToken, setStudentToken] = useState(null);
  const lastTrackRef = useRef({});

  const studentFetchOpts = useCallback(
    (extra = {}) => ({
      credentials: 'include',
      ...extra,
      headers: {
        ...(studentToken ? { Authorization: `Bearer ${studentToken}` } : {}),
        ...(extra.headers || {}),
      },
    }),
    [studentToken]
  );

  const refreshStudentSession = useCallback(async () => {
    setStudentLoading(true);
    try {
      const res = await fetch('/api/students?action=me', studentFetchOpts());
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.student) {
          setStudent(data.student);
          setSavedIds(Array.isArray(data.savedIds) ? data.savedIds : []);
        } else {
          setStudent(null);
          setSavedIds([]);
        }
      } else {
        setStudent(null);
        setSavedIds([]);
      }
    } catch {
      setStudent(null);
      setSavedIds([]);
    } finally {
      setStudentLoading(false);
    }
  }, [studentFetchOpts]);

  useEffect(() => {
    refreshStudentSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const trackActivity = useCallback(
    async (activityType, payload = {}, useBeacon = false) => {
      if (!student) return;
      const key = `${activityType}:${payload.pagePath || ''}:${payload.collegeId || ''}:${JSON.stringify(payload.metadata || {})}`;
      const now = Date.now();
      if (activityType !== 'TIME_SPENT' && lastTrackRef.current[key] && now - lastTrackRef.current[key] < 1500) {
        return;
      }
      lastTrackRef.current[key] = now;

      const bodyObj = {
        activityType,
        pagePath: payload.pagePath || window.location.pathname,
        collegeId: payload.collegeId || null,
        collegeName: payload.collegeName || '',
        metadata: payload.metadata || {},
      };

      try {
        if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify(bodyObj)], { type: 'application/json' });
          navigator.sendBeacon('/api/students?action=track', blob);
          return;
        }
        await fetch(
          '/api/students?action=track',
          studentFetchOpts({
            method: 'POST',
            keepalive: Boolean(useBeacon),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyObj),
          })
        );
      } catch {
        // non-blocking telemetry
      }
    },
    [student, studentFetchOpts]
  );

  const registerStudent = async (formPayload) => {
    try {
      const res = await fetch('/api/students?action=register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formPayload),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, message: data.error || 'Registration failed' };
      setStudentToken(data.token || null);
      setStudent(data.student);
      setSavedIds(data.savedIds || []);
      return { success: true, student: data.student };
    } catch (err) {
      return { success: false, message: err.message || 'Network error' };
    }
  };

  const loginStudent = async (identifier, password) => {
    try {
      const res = await fetch('/api/students?action=login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          status: res.status,
          message: data.error || 'Invalid credentials',
          retryAfterSec: data.retryAfterSec,
        };
      }
      setStudentToken(data.token || null);
      setStudent(data.student);
      setSavedIds(data.savedIds || []);
      return { success: true, student: data.student };
    } catch (err) {
      return { success: false, message: err.message || 'Login request failed' };
    }
  };

  const logoutStudent = async () => {
    try {
      await fetch(
        '/api/students?action=logout',
        studentFetchOpts({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pagePath: window.location.pathname }),
        })
      );
    } catch {
      // ignore network error
    }
    setStudentToken(null);
    setStudent(null);
    setSavedIds([]);
  };

  const toggleSaveCollege = async (college) => {
    if (!student) {
      return { requiresAuth: true };
    }
    const collegeId = Number(college?.id || college);
    const isAlreadySaved = savedIds.includes(collegeId);
    const action = isAlreadySaved ? 'unsave' : 'save';

    const res = await fetch(
      `/api/students?action=${action}`,
      studentFetchOpts({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collegeId,
          collegeName: college?.name || '',
          pagePath: window.location.pathname,
        }),
      })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not update saved colleges');
    setSavedIds(data.savedIds || []);
    return { saved: !isAlreadySaved, savedIds: data.savedIds || [] };
  };

  const fetchStudentDashboard = useCallback(async () => {
    const res = await fetch('/api/students?action=dashboard', studentFetchOpts());
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load student dashboard');
    return data;
  }, [studentFetchOpts]);

  const updateStudentProfile = async (payload) => {
    const res = await fetch(
      '/api/students?action=profile',
      studentFetchOpts({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Update failed');
    setStudent(data.student);
    return data.student;
  };

  return (
    <StudentAuthContext.Provider
      value={{
        student,
        savedIds,
        studentLoading,
        studentFetchOpts,
        registerStudent,
        loginStudent,
        logoutStudent,
        toggleSaveCollege,
        trackActivity,
        fetchStudentDashboard,
        updateStudentProfile,
        refreshStudentSession,
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
};
