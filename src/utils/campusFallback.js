export const CAMPUS_BUILDING_FALLBACKS = [
  '/images/campuses/campus_architecture_1.jpg',
  '/images/campuses/campus_architecture_2.jpg',
  '/images/campuses/campus_architecture_3.jpg',
  '/images/campuses/campus_architecture_4.jpg',
  '/images/campuses/campus_architecture_5.jpg',
  '/images/campuses/campus_architecture_6.jpg',
  '/images/campuses/campus_architecture_7.jpg',
  '/images/campuses/campus_architecture_8.jpg',
  '/images/campuses/campus_architecture_9.jpg',
];

export const getCampusFallback = (name = '', offset = 0) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const poolIndex = (Math.abs(hash) + (offset || 0)) % CAMPUS_BUILDING_FALLBACKS.length;
  return CAMPUS_BUILDING_FALLBACKS[poolIndex];
};
