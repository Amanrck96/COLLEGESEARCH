import React, { createContext, useState, useEffect, useCallback } from 'react';
import {
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SCHOLARSHIPS,
  DEFAULT_ARTICLES,
} from '../../api/_lib/cmsDefaults';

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

export const SiteProvider = ({ children }) => {
  const [siteConfig, setSiteConfig] = useState({
    ...DEFAULT_SITE_SETTINGS,
    scholarships: DEFAULT_SCHOLARSHIPS,
    articles: DEFAULT_ARTICLES,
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
    brand: {
      primary: siteConfig.brandPrimary || DEFAULT_SITE_SETTINGS.brandPrimary,
      accent: siteConfig.brandAccent || DEFAULT_SITE_SETTINGS.brandAccent,
    },
    announcement: {
      show: Boolean(siteConfig.showAnnouncement),
      text: siteConfig.announcementText || '',
      link: siteConfig.announcementLink || '/admissions',
    },
    hero: {
      title: siteConfig.heroTitle,
      subtitle: siteConfig.heroSubtitle,
      bgImage: siteConfig.heroBgImage || DEFAULT_SITE_SETTINGS.heroBgImage,
    },
    cta: {
      title: siteConfig.ctaTitle || DEFAULT_SITE_SETTINGS.ctaTitle,
      subtitle: siteConfig.ctaSubtitle || DEFAULT_SITE_SETTINGS.ctaSubtitle,
      buttonText: siteConfig.ctaButtonText || DEFAULT_SITE_SETTINGS.ctaButtonText,
      buttonLink: siteConfig.ctaButtonLink || DEFAULT_SITE_SETTINGS.ctaButtonLink,
    },
    about: {
      title: siteConfig.aboutTitle || DEFAULT_SITE_SETTINGS.aboutTitle,
      description: siteConfig.aboutDescription || DEFAULT_SITE_SETTINGS.aboutDescription,
      ctaTitle: siteConfig.aboutCtaTitle || DEFAULT_SITE_SETTINGS.aboutCtaTitle,
      ctaSubtitle: siteConfig.aboutCtaSubtitle || DEFAULT_SITE_SETTINGS.aboutCtaSubtitle,
    },
    scholarships: Array.isArray(siteConfig.scholarships) ? siteConfig.scholarships : DEFAULT_SCHOLARSHIPS,
    articles: Array.isArray(siteConfig.articles) ? siteConfig.articles : DEFAULT_ARTICLES,
    footer: {
      description: siteConfig.footerDescription || DEFAULT_SITE_SETTINGS.footerDescription,
      social: siteConfig.socialLinks || DEFAULT_SITE_SETTINGS.socialLinks,
      quickLinks: Array.isArray(siteConfig.quickLinks) ? siteConfig.quickLinks : DEFAULT_SITE_SETTINGS.quickLinks,
      popularCategories: Array.isArray(siteConfig.popularCategories)
        ? siteConfig.popularCategories
        : DEFAULT_SITE_SETTINGS.popularCategories,
      contactInfo: {
        address: siteConfig.contactAddress || DEFAULT_SITE_SETTINGS.contactAddress,
        phone: siteConfig.contactPhone || DEFAULT_SITE_SETTINGS.contactPhone,
        email: siteConfig.contactEmail || DEFAULT_SITE_SETTINGS.contactEmail,
      },
    },
  };

  return (
    <SiteContext.Provider value={{ siteData, siteConfig, refreshSiteConfig: loadSiteConfig }}>
      {children}
    </SiteContext.Provider>
  );
};
