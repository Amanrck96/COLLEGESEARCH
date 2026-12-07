import React, { createContext, useState, useContext, useCallback } from 'react';

const translationsEn = {
  // Navigation & Global
  home: 'Home',
  allColleges: 'All Colleges',
  exploreColleges: 'Explore Colleges in India',
  searchPlaceholderHeader: 'Search Colleges, Courses, Exams, QnA, & Articles',
  searchBtn: 'Search',
  studentLogin: 'Student Login',
  studentRegister: 'Register',
  myDashboard: 'My Dashboard',
  logout: 'Logout',
  adminCrm: 'Admin CRM',
  adminCrmLogin: 'Admin CRM Login',

  // Home Page
  heroHeadline: 'Find Colleges, Courses & Exams that are Best for You',
  heroSubtitleText: 'Explore verified college rankings, authentic student reviews, structured courses, and fee data controlled directly from our live database.',
  heroSearchPlaceholder: 'Search Colleges, Courses, Exams, City or State...',
  collegesLabel: 'Colleges',
  coursesLabel: 'Courses',
  reviewsLabel: 'Reviews',
  examsLabel: 'Exams',
  popularCollegesTitle: 'Popular Colleges in India',
  popularCollegesSub: 'Explore top-ranked institutions synced live from our central database.',
  viewAllColleges: 'View All Colleges',
  trendingCoursesTitle: 'Trending Courses',
  trendingCoursesSub: 'Programs extracted dynamically from active colleges in the database.',
  upcomingExamsTitle: 'Upcoming Exams',
  needGuidanceTitle: 'Need Admission Guidance?',
  compareColleges: 'Compare Colleges',
  requestCallback: 'Request Callback',
  viewRankings: 'View 2026 Rankings',
  viewDetails: 'View Details',
  viewInfo: 'View Info',
  applyNow: 'Apply Now',

  // Colleges Filters
  advancedFilters: 'Advanced Filters',
  keywordSearch: 'Keyword Search',
  countryLabel: 'Country',
  stateLabel: 'State / Province',
  cityLabel: 'City',
  courseStreamLabel: 'Course / Stream',
  annualFeesLabel: 'Annual Fees',
  avgPackageLabel: 'Average Package',
  hostelLabel: 'Hostel',
  ownershipTypeLabel: 'Ownership Type',
  minRatingLabel: 'Minimum Rating',
  clearAllFilters: 'Clear All Filters',
  sortByLabel: 'Sort By:',
  collegesFoundLabel: 'Colleges Found',
  saveCollege: 'Save',
  savedCollege: 'Saved',

  // CollegeDetail tabs (8 tabs)
  collegeNotFound: 'College Not Found',
  applyAdmission: 'Apply / Enquire Now',
  overview: 'Overview',
  coursesFees: 'Courses & Fees',
  admissions: 'Admissions',
  placements: 'Placements',
  reviews: 'Reviews',
  facilities: 'Facilities',
  gallery: 'Gallery',
  scholarshipsCutoffs: 'Scholarships & Cutoffs',
  highestPackage: 'Highest Package',
  averagePackage: 'Average Package',
  needAdmissionHelp: 'Need Admission Help?',
  contactInstitute: 'Contact Institute',
};

const translationsHi = {
  home: 'होम',
  allColleges: 'सभी कॉलेज',
  exploreColleges: 'भारत के शीर्ष कॉलेज खोजें',
  searchPlaceholderHeader: 'कॉलेज, कोर्स, परीक्षा, प्रश्नोत्तर और लेख खोजें',
  searchBtn: 'खोजें',
  studentLogin: 'छात्र लॉगिन',
  studentRegister: 'पंजीकरण',
  myDashboard: 'मेरा डैशबोर्ड',
  logout: 'लॉगआउट',
  adminCrm: 'एडमिन CRM',
  adminCrmLogin: 'एडमिन CRM लॉगिन',

  heroHeadline: 'अपने लिए सर्वश्रेष्ठ कॉलेज, कोर्स और परीक्षाएँ खोजें',
  heroSubtitleText: 'हमारे लाइव डेटाबेस से सत्यापित कॉलेज रैंकिंग, छात्र समीक्षाएँ, कोर्स और शुल्क जानकारी देखें।',
  heroSearchPlaceholder: 'कॉलेज, कोर्स, परीक्षा, शहर या राज्य खोजें...',
  collegesLabel: 'कॉलेज',
  coursesLabel: 'कोर्स',
  reviewsLabel: 'समीक्षाएँ',
  examsLabel: 'परीक्षाएँ',
  popularCollegesTitle: 'भारत के प्रमुख कॉलेज',
  popularCollegesSub: 'हमारे लाइव डेटाबेस से सिंक किए गए शीर्ष संस्थानों को देखें।',
  viewAllColleges: 'सभी कॉलेज देखें',
  trendingCoursesTitle: 'प्रमुख कोर्स',
  trendingCoursesSub: 'हमारे लाइव डेटाबेस में सक्रिय कॉलेजों के लोकप्रिय कार्यक्रम।',
  upcomingExamsTitle: 'आगामी प्रवेश परीक्षाएँ',
  needGuidanceTitle: 'प्रवेश मार्गदर्शन चाहिए?',
  compareColleges: 'कॉलेज तुलना करें',
  requestCallback: 'कॉल बैक का अनुरोध करें',
  viewRankings: '2026 रैंकिंग देखें',
  viewDetails: 'विवरण देखें',
  viewInfo: 'जानकारी देखें',
  applyNow: 'आवेदन करें',

  advancedFilters: 'फ़िल्टर विकल्प',
  keywordSearch: 'कीवर्ड खोज',
  countryLabel: 'देश',
  stateLabel: 'राज्य',
  cityLabel: 'शहर',
  courseStreamLabel: 'कोर्स / स्ट्रीम',
  annualFeesLabel: 'वार्षिक शुल्क',
  avgPackageLabel: 'औसत पैकेज',
  hostelLabel: 'हॉस्टल सुविधा',
  ownershipTypeLabel: 'संस्थान प्रकार',
  minRatingLabel: 'न्यूनतम रेटिंग',
  clearAllFilters: 'सभी फ़िल्टर साफ़ करें',
  sortByLabel: 'क्रमबद्ध करें:',
  collegesFoundLabel: 'कॉलेज मिले',
  saveCollege: 'सहेजें',
  savedCollege: 'सहेजा गया',

  collegeNotFound: 'कॉलेज नहीं मिला',
  applyAdmission: 'प्रवेश के लिए पूछताछ करें',
  overview: 'अवलोकन',
  coursesFees: 'कोर्स और शुल्क',
  admissions: 'प्रवेश प्रक्रिया',
  placements: 'प्लेसमेंट',
  reviews: 'छात्र समीक्षाएँ',
  facilities: 'सुविधाएँ',
  gallery: 'गैलरी',
  scholarshipsCutoffs: 'छात्रवृत्ति व कटऑफ',
  highestPackage: 'उच्चतम पैकेज',
  averagePackage: 'औसत पैकेज',
  needAdmissionHelp: 'प्रवेश सहायता चाहिए?',
  contactInstitute: 'संस्थान संपर्क',
};

const LanguageContext = createContext({
  lang: 'en',
  toggleLang: () => {},
  setLang: () => {},
});

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState('en');
  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'hi' : 'en'));
  }, []);

  return React.createElement(
    LanguageContext.Provider,
    { value: { lang, toggleLang, setLang } },
    children
  );
};

export const useTranslation = () => {
  const { lang, toggleLang, setLang } = useContext(LanguageContext);

  const t = useCallback(
    (key, defaultValueOrOptions, options) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return typeof defaultValueOrOptions === 'string' ? defaultValueOrOptions : key;
      }

      const dict = lang === 'hi' ? translationsHi : translationsEn;
      let text = Reflect.get(dict, key) ?? Reflect.get(translationsEn, key);
      const defaultValue = typeof defaultValueOrOptions === 'string' ? defaultValueOrOptions : undefined;
      const vars = typeof defaultValueOrOptions === 'object' ? defaultValueOrOptions : options;

      if (text === undefined) {
        text = defaultValue !== undefined ? defaultValue : key;
      }

      if (vars && typeof text === 'string') {
        Object.keys(vars).forEach((k) => {
          text = text.replace(new RegExp(`{${k}}`, 'g'), vars[k]);
        });
      }

      return text;
    },
    [lang]
  );

  return { t, lang, toggleLang, setLang };
};
