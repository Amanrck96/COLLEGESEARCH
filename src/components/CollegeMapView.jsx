import React, { useState } from 'react';
import { getCollegeCoordinates } from '../utils/geoCoords';
import { FaMapMarkerAlt, FaExpand } from 'react-icons/fa';

export default function CollegeMapView({ college, height = '240px' }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [useOsmFallback, setUseOsmFallback] = useState(false);
  if (!college) return null;

  const coords = getCollegeCoordinates(college);
  const lat = coords.lat;
  const lon = coords.lon;
  const delta = 0.025;

  const searchQueryText = [college.name, college.address || college.location || college.city, college.state, 'India']
    .filter(Boolean)
    .join(', ');

  const googleEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(searchQueryText)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  const bbox = `${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}`;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchQueryText)}`;

  const handleOpenMap = (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.open(googleMapsUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="position-relative overflow-hidden rounded-3 border shadow-sm college-map-container"
      style={{ height, width: '100%', cursor: 'pointer', backgroundColor: '#f1f5f9' }}
      onClick={handleOpenMap}
      title="Click to open directions in Google Maps"
    >
      <iframe
        title={`${college.name} Google Maps Location`}
        src={useOsmFallback ? osmUrl : googleEmbedUrl}
        width="100%"
        height="100%"
        style={{ border: 0, pointerEvents: 'none', filter: isLoaded ? 'none' : 'blur(1px)', transition: 'filter 0.3s' }}
        onLoad={() => setIsLoaded(true)}
        onError={() => setUseOsmFallback(true)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />

      <div
        className="position-absolute shadow-sm d-flex align-items-center justify-content-center"
        style={{
          top: '12px',
          right: '12px',
          width: '32px',
          height: '32px',
          backgroundColor: '#0f172a',
          color: '#ffffff',
          borderRadius: '50%',
          zIndex: 3,
          cursor: 'pointer',
        }}
        onClick={handleOpenMap}
        title="Open Fullscreen in Google Maps"
      >
        <FaExpand size={13} />
      </div>

      <div
        className="position-absolute d-flex align-items-center gap-1 shadow-sm px-2 py-1 rounded-pill"
        style={{
          top: '12px',
          left: '12px',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          fontSize: '11px',
          fontWeight: 600,
          color: '#334155',
          zIndex: 3,
        }}
      >
        <FaMapMarkerAlt className="text-danger" size={11} />
        <span className="text-truncate" style={{ maxWidth: '150px' }}>
          {college.location || college.city || college.state || 'India'}
        </span>
      </div>

      <div
        className="position-absolute px-2 py-0.5"
        style={{
          bottom: '4px',
          right: '6px',
          fontSize: '10px',
          color: '#0f172a',
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          borderRadius: '4px',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      >
        {useOsmFallback ? 'OpenStreetMap • Open Google Maps ↗' : 'Google Maps • Click to open directions ↗'}
      </div>
    </div>
  );
}
