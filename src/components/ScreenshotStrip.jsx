import React from 'react';
import CachedImage from './CachedImage';

export default function ScreenshotStrip({ images, onOpen, t = (k) => k }) {
  if (!images || !images.length) return null;
  const first = images.slice(0, 2);
  return (
    <div className="card-shots" onClick={(e) => e.stopPropagation()}>
      {first.map((url, i) => (
        <button key={i} className="shot" onClick={() => onOpen(images, i)} title={t('lightbox.shotN', { n: i + 1 })}>
          <CachedImage url={url} label={t('lightbox.image')} t={t} />
        </button>
      ))}
      {images.length > 2 && (
        <button className="shot shot-more" onClick={() => onOpen(images, 2)} title={t('lightbox.title')}>
          +{images.length - 2}
        </button>
      )}
    </div>
  );
}
