import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import { AuthContext } from './AuthContext';

export const CollegeContext = createContext();

export const CollegeProvider = ({ children }) => {
  const { authHeaders } = useContext(AuthContext);

  const [featuredColleges, setFeaturedColleges] = useState([]);
  const [exams, setExams] = useState([]);
  const [systemStats, setSystemStats] = useState({
    totalColleges: 0,
    totalCourses: 0,
    totalReviewsCount: 0,
    totalExams: 0,
    reviewsPending: 0,
    totalLeads: 0,
    newLeadsToday: 0,
    leadsByStatus: { New: 0, Contacted: 0, Interested: 0, Closed: 0 },
    lastSyncTime: null,
    lastSyncStatus: null,
  });
  const [loading, setLoading] = useState(true);

  const buildFetchOpts = useCallback(
    (extra = {}) => ({
      credentials: 'include',
      ...extra,
      headers: {
        ...authHeaders(),
        ...(extra.headers || {}),
      },
    }),
    [authHeaders]
  );

  const refreshStats = useCallback(async () => {
    try {
      const res = await fetch('/api/stats', buildFetchOpts());
      if (res.ok) {
        const data = await res.json();
        setSystemStats(data);
        return data;
      }
    } catch (err) {
      console.warn('Failed to fetch live DB stats:', err);
    }
    return null;
  }, [buildFetchOpts]);

  const fetchExams = useCallback(async () => {
    try {
      const res = await fetch('/api/exams', buildFetchOpts());
      if (res.ok) {
        const data = await res.json();
        setExams(data.exams || []);
        return data.exams || [];
      }
    } catch (err) {
      console.warn('Failed to fetch exams:', err);
    }
    return [];
  }, [buildFetchOpts]);

  const fetchColleges = useCallback(
    async (params = {}) => {
      const sp = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          sp.set(k, String(v));
        }
      });
      const res = await fetch(`/api/colleges?${sp.toString()}`, buildFetchOpts());
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to query colleges (${res.status})`);
      }
      return res.json();
    },
    [buildFetchOpts]
  );

  const fetchCollegeById = useCallback(
    async (id, isAdmin = false) => {
      const res = await fetch(`/api/colleges/${id}${isAdmin ? '?admin=true' : ''}`, buildFetchOpts());
      if (!res.ok) throw new Error('College not found');
      return res.json();
    },
    [buildFetchOpts]
  );

  const fetchFilters = useCallback(async () => {
    const res = await fetch('/api/colleges?mode=filters', buildFetchOpts());
    if (!res.ok) throw new Error('Failed to load filter metadata');
    return res.json();
  }, [buildFetchOpts]);

  const fetchCoursesCatalog = useCallback(async () => {
    const res = await fetch('/api/colleges?mode=courses', buildFetchOpts());
    if (!res.ok) throw new Error('Failed to load courses catalog');
    return res.json();
  }, [buildFetchOpts]);

  const loadInitialPublicData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsData, examsData, featuredRes] = await Promise.all([
        refreshStats(),
        fetchExams(),
        fetch('/api/colleges?featured=true&limit=4&sortBy=ranking')
          .then((r) => (r.ok ? r.json() : { colleges: [] }))
          .catch(() => ({ colleges: [] })),
      ]);

      let homeList = featuredRes?.colleges || [];
      if (homeList.length === 0) {
        const topRes = await fetch('/api/colleges?limit=4&sortBy=rating')
          .then((r) => (r.ok ? r.json() : { colleges: [] }))
          .catch(() => ({ colleges: [] }));
        homeList = topRes?.colleges || [];
      }
      setFeaturedColleges(homeList);
      return { statsData, examsData, homeList };
    } finally {
      setLoading(false);
    }
  }, [refreshStats, fetchExams]);

  useEffect(() => {
    loadInitialPublicData();
  }, [loadInitialPublicData]);

  const addCollege = async (collegePayload) => {
    const res = await fetch(
      '/api/colleges',
      buildFetchOpts({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collegePayload),
      })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to add college');
    await Promise.all([refreshStats(), loadInitialPublicData()]);
    return data;
  };

  const updateCollege = async (id, updatedPayload) => {
    const res = await fetch(
      `/api/colleges/${id}`,
      buildFetchOpts({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPayload),
      })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update college');
    await Promise.all([refreshStats(), loadInitialPublicData()]);
    return data;
  };

  const deleteCollege = async (id) => {
    const res = await fetch(
      `/api/colleges/${id}`,
      buildFetchOpts({ method: 'DELETE' })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete college');
    await Promise.all([refreshStats(), loadInitialPublicData()]);
    return data;
  };

  const uploadImage = async ({ dataUrl, imageUrl, filename }) => {
    const res = await fetch(
      '/api/upload',
      buildFetchOpts({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, imageUrl, filename }),
      })
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image upload failed');
    return data;
  };

  const submitLead = async (leadPayload) => {
    const res = await fetch('/api/leads', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leadPayload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not submit inquiry');
    refreshStats();
    return data;
  };

  const submitReview = async (reviewPayload) => {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reviewPayload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not submit review');
    refreshStats();
    return data;
  };

  return (
    <CollegeContext.Provider
      value={{
        featuredColleges,
        exams,
        systemStats,
        totalCollegesCount: systemStats.totalColleges,
        loading,
        refreshStats,
        fetchExams,
        fetchColleges,
        fetchCollegeById,
        fetchFilters,
        fetchCoursesCatalog,
        loadInitialPublicData,
        addCollege,
        updateCollege,
        deleteCollege,
        uploadImage,
        submitLead,
        submitReview,
        buildFetchOpts,
      }}
    >
      {children}
    </CollegeContext.Provider>
  );
};
