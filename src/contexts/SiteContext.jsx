import React, { createContext, useState, useEffect, useCallback } from 'react';

export const SiteContext = createContext();

const HEADER_MENU_CONFIG = {
  mbaTabs: ['Top Ranked Colleges', 'Popular Courses', 'Popular Specializations', 'Exams', 'Colleges By Location', 'Compare Colleges', 'College Reviews', 'CAT Percentile Predictor', 'College Predictors', 'Ask Current MBA Students', 'Resources'],
  engTabs: ['Top Ranked Colleges', 'Popular Courses', 'Popular Specializations', 'Exams', 'Colleges By Location', 'Compare Colleges', 'Rank Predictors', 'College Predictors', 'College Reviews', 'Resources'],
  medTabs: ['Top Ranked Colleges', 'Popular Courses', 'Popular Specializations', 'Exams', 'Colleges By Location', 'College Predictors', 'Resources'],
  desTabs: ['Top Ranked Colleges', 'Popular Specializations', 'Popular Courses', 'Exams', 'College Predictors', 'Colleges By Location', 'Resources'],
  moreTabs: ['Sarkari Exams', 'Law', 'Hospitality & Travel', 'Animation', 'Mass Communication & Media', 'Business & Management Studies', 'IT & Software', 'Humanities & Social Sciences', 'Arts (Fine/Visual/Performing)', 'Science', 'Architecture & Planning', 'Accounting & Commerce'],
  studyTabs: ['Countries', 'Exams', 'Popular Programs', 'Popular Specialization', 'Student Visas', 'SOP/LOR', 'Scholarships', 'Education Loan', 'Services'],
  counselingTabs: ['Get Expert Guidance', 'Careers After 12th', 'Courses After 12th', 'Free Prep Material', 'National Boards', 'State Boards', 'Abroad Counseling Service', 'My Recommendations', 'Get Free Counselling'],
  onlineTabs: ['Technology', 'Data Science', 'Management', 'Finance', 'Creativity & Design', 'Emerging Technologies', 'Engineering-Non CS', 'Healthcare', 'Energy And Environment', 'Social Sciences', 'Personal Development', 'Degree Programs'],
};

const FOOTER_MENU_CONFIG = {
  description: 'Your ultimate student-friendly platform for exploring top colleges, trending courses, exams info, and verified reviews directly synced with our live catalog.',
  social: { facebook: '#!', twitter: '#!', instagram: '#!', linkedin: '#!' },
  quickLinks: [
    { id: 1, title: 'About Us', url: '/about' },
    { id: 2, title: 'All Colleges', url: '/colleges' },
    { id: 3, title: 'Latest Exams', url: '/exams' },
    { id: 4, title: 'Rankings 2026', url: '/rankings' },
    { id: 5, title: 'Compare Colleges', url: '/compare' },
    { id: 6, title: 'Contact Us', url: '/contact' },
  ],
  popularCategories: [
    { id: 1, title: 'Engineering (B.Tech)', url: '/colleges?course=Engineering' },
    { id: 2, title: 'Medical (MBBS)', url: '/colleges?course=Medical' },
    { id: 3, title: 'Management (MBA)', url: '/colleges?course=Management' },
    { id: 4, title: 'Law (LLB)', url: '/colleges?course=Law' },
    { id: 5, title: 'Design & Architecture', url: '/colleges?course=Design' },
    { id: 6, title: 'Computer Applications', url: '/colleges?course=Computer' },
  ],
  contactInfo: {
    address: '123 Knowledge Tower, Edu City, Bengaluru 560001',
    phone: '+91 1800-456-7890',
    email: 'support@thecollegecompass.com',
  },
};

export const SiteProvider = ({ children }) => {
  const [siteConfig, setSiteConfig] = useState({
    heroTitle: 'Find Colleges, Courses & Exams that are Best for You',
    heroSubtitle: 'Explore verified college rankings, authentic student reviews, structured courses, and reliable fee data.',
    footerDescription: FOOTER_MENU_CONFIG.description,
    contactEmail: FOOTER_MENU_CONFIG.contactInfo.email,
    contactPhone: FOOTER_MENU_CONFIG.contactInfo.phone,
    contactAddress: FOOTER_MENU_CONFIG.contactInfo.address,
  });

  const loadSiteConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const data = await res.json();
        if (data?.siteConfig) {
          setSiteConfig((prev) => ({ ...prev, ...data.siteConfig }));
        }
      }
    } catch {
      // keep defaults on transient offline load
    }
  }, []);

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.siteConfig) {
          setSiteConfig((prev) => ({ ...prev, ...data.siteConfig }));
        }
      })
      .catch(() => {});
  }, []);

  const siteData = {
    header: HEADER_MENU_CONFIG,
    hero: {
      title: siteConfig.heroTitle,
      subtitle: siteConfig.heroSubtitle,
    },
    footer: {
      ...FOOTER_MENU_CONFIG,
      description: siteConfig.footerDescription || FOOTER_MENU_CONFIG.description,
      contactInfo: {
        address: siteConfig.contactAddress || FOOTER_MENU_CONFIG.contactInfo.address,
        phone: siteConfig.contactPhone || FOOTER_MENU_CONFIG.contactInfo.phone,
        email: siteConfig.contactEmail || FOOTER_MENU_CONFIG.contactInfo.email,
      },
    },
  };

  return (
    <SiteContext.Provider value={{ siteData, siteConfig, refreshSiteConfig: loadSiteConfig }}>
      {children}
    </SiteContext.Provider>
  );
};
