import React, { createContext, useState, useEffect, useCallback } from 'react';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authToken, setAuthToken] = useState(null);

  const authHeaders = useCallback(() => {
    const headers = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  }, [authToken]);

  const checkSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth?action=me', {
        credentials: 'include',
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setCurrentUser(data.user);
        } else {
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    checkSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogin = async (email, password) => {
    try {
      const res = await fetch('/api/auth?action=login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Invalid credentials' };
      }
      setAuthToken(data.token || null);
      setCurrentUser(data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, message: err.message || 'Authentication service unavailable' };
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth?action=logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setCurrentUser(null);
  };

  const hasRole = (minRole = 'VIEWER') => {
    if (!currentUser) return false;
    const weights = { VIEWER: 1, OPERATOR: 2, ADMIN: 3, SUPERADMIN: 4 };
    const currentWeight = weights[String(currentUser.role || '').toUpperCase()] || 0;
    const needed = weights[String(minRole).toUpperCase()] || 1;
    return currentWeight >= needed;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authLoading,
        authHeaders,
        handleLogin,
        handleLogout,
        checkSession,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
