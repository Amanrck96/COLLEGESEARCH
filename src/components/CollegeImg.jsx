import React, { useState } from 'react';
import { getCampusFallback } from '../utils/campusFallback';

const CollegeImgInner = ({ college, index = 0, className, style, alt, ...props }) => {
  const initialSrc = college?.img || college?.image || getCampusFallback(college?.name || String(college?.id || ''), index);
  const [currentSrc, setCurrentSrc] = useState(initialSrc);
  const [retryStage, setRetryStage] = useState(0);

  const handleError = () => {
    setRetryStage(2);
    setCurrentSrc(getCampusFallback(college?.name || String(college?.id || ''), index));
  };

  const isGeneric = currentSrc && (currentSrc.includes('campus_architecture_') || retryStage === 2);
  const { height: requestedHeight, ...restImgStyle } = style || {};

  return (
    <div
      className={`position-relative overflow-hidden w-100 d-flex align-items-center justify-content-center bg-light ${requestedHeight ? '' : 'h-100'}`}
      style={requestedHeight ? { height: requestedHeight, minHeight: requestedHeight, maxHeight: requestedHeight, width: '100%', flexShrink: 0 } : { width: '100%', height: '100%' }}
    >
      <img
        src={currentSrc || getCampusFallback(college?.name || String(college?.id || ''), index)}
        className={className}
        referrerPolicy="no-referrer"
        loading="lazy"
        style={{
          ...restImgStyle,
          objectFit: 'cover',
          objectPosition: 'center',
          width: '100%',
          height: '100%',
          display: 'block',
          transition: 'all 0.3s ease',
        }}
        alt={alt || (isGeneric ? `${college?.name || 'College'} (Representative Campus View)` : (college?.name || 'College Campus Building'))}
        onError={handleError}
        {...props}
      />
      {isGeneric && (
        <span
          className="position-absolute bottom-0 start-0 m-2 px-2 py-0.5 rounded text-white bg-dark bg-opacity-75"
          style={{ fontSize: '10px', letterSpacing: '0.3px', zIndex: 1, pointerEvents: 'none', userSelect: 'none' }}
          title="Illustrative campus view"
        >
          Representative Image
        </span>
      )}
    </div>
  );
};

// Re-keying automatically resets fallback stage cleanly when college image changes without cascading setState
const CollegeImg = (props) => {
  const key = `${props.college?.id || ''}-${props.college?.img || props.college?.image || ''}-${props.index || 0}`;
  return <CollegeImgInner key={key} {...props} />;
};

export default CollegeImg;
