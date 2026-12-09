import React, { useEffect } from 'react';
import Icon from './Icons';
import CachedImage from './CachedImage';

export default function Lightbox({ images, index, onClose, onChange, t = (k) => k }) {
  const count = images.length;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChange((index + 1) % count);
      if (e.key === 'ArrowLeft') onChange((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, onClose, onChange]);
  if (!count) return null;

  return (
    <div className="lightbox" onClick={onClose}>
      <div className="lightbox-head" onClick={(e) => e.stopPropagation()}>
        <b>{t('lightbox.title')}</b>
        <span className="lightbox-count">{index + 1} / {count}</span>
        <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><Icon name="close" size={18} /></button>
      </div>

      {count > 1 && (
        <button className="lightbox-nav prev" onClick={(e) => { e.stopPropagation(); onChange((index - 1 + count) % count); }} aria-label={t('lightbox.prev')}>
          <Icon name="chevron" size={26} />
        </button>
      )}
      <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
        <CachedImage className="lightbox-img" url={images[index]} label={t('lightbox.image')} t={t} />
      </div>
      {count > 1 && (
        <button className="lightbox-nav next" onClick={(e) => { e.stopPropagation(); onChange((index + 1) % count); }} aria-label={t('lightbox.next')}>
          <Icon name="chevron" size={26} />
        </button>
      )}

      <div className="lightbox-dots" onClick={(e) => e.stopPropagation()}>
        {images.map((_, i) => <button key={i} className={`dot ${i === index ? 'on' : ''}`} onClick={() => onChange(i)} aria-label={t('lightbox.shotN', { n: i + 1 })} />)}
      </div>
    </div>
  );
}
