import React from 'react';
import Icon from './Icons';

export default function UpdatePanel({ info, percent, busy, onClose, onInstall, t = (k) => k }) {
  if (!info) return null;
  return (
    <div className="overlay">
      <section className="update-card">
        <div className="update-glow" />
        <div className="update-mark"><Icon name="spark" size={34} /></div>
        <span className="head-kicker">{t('update.kicker')}</span>
        <h1>{t('update.title')}</h1>
        <div className="update-versions">
          <div><span>{t('update.current')}</span><b>{info.current}</b></div>
          <Icon name="chevron" size={18} />
          <div><span>{t('update.latest')}</span><b>{info.latest}</b></div>
        </div>
        {info.notes && <p className="update-notes">{info.notes}</p>}

        {busy && (
          <>
            <div className="update-bar"><i style={{ width: percent >= 0 ? `${percent}%` : '100%' }} className={percent < 0 ? 'indet' : ''} /></div>
            <p className="hint-text">{percent >= 0 ? t('update.downloading', { percent }) : t('update.downloadingNoPct')}</p>
          </>
        )}

        <div className="update-actions">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>{t('common.later')}</button>
          <button className="btn-primary" onClick={onInstall} disabled={busy}>
            <Icon name="download" size={17} />{t('update.install')}
          </button>
        </div>
        <small>{t('update.note')}</small>
      </section>
    </div>
  );
}
