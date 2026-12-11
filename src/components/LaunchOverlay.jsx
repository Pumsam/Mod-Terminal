import React from 'react';
import Icon from './Icons';

export default function LaunchOverlay({ game, onClose, t = (k) => k }) {
  if (!game) return null;
  return (
    <div className="launch-overlay" onClick={onClose} role="status" aria-live="polite">
      <div className="launch-stage">
        <div className="launch-glyph"><Icon name="launch" size={56} /></div>
        <div className="launch-rings"><i /><i /><i /></div>
        <div className="launch-copy">
          <span>{t('toast.launching')}</span>
          <h2>{game}</h2>
          <div className="launch-bar"><i /></div>
          <small>{t('header.launch')}</small>
        </div>
      </div>
    </div>
  );
}
