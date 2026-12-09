import React from 'react';
import Icon from './Icons';
import { clock } from '../lib/format';

const PHASES = {
  queued: 'tray.queued', resolving: 'tray.resolving', downloading: 'tray.downloading',
  extracting: 'tray.extracting', done: 'tray.done', error: 'tray.error',
};

export default function InstallTray({ queue, log, open, setOpen, t = (k) => k }) {
  const items = Object.entries(queue || {});
  const active = items.filter(([, v]) => !['done', 'error'].includes(v.phase)).length;
  if (!open) return null;

  return (
    <div className="transfer">
      <div className="transfer-head">
        <div><Icon name="download" size={18} /><b>{t('tray.title')}</b><span>{active ? t('tray.busy', { count: active }) : t('tray.allDone')}</span></div>
        <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t('tray.collapse')}><Icon name="close" size={16} /></button>
      </div>
      <div className="transfer-body">
        <div className="transfer-jobs">
          {items.length === 0 && <p className="hint-text">{t('tray.empty')}</p>}
          {items.map(([key, v]) => (
            <div className="transfer-job" key={key}>
              <div className="job-top">
                <b>{v.name || key.replace(/^[^:]+:/, '')}</b>
                <span className={`job-phase p-${v.phase}`}>{t(PHASES[v.phase] || v.phase)}{v.percent >= 0 && v.phase === 'downloading' ? ` · ${v.percent}%` : ''}</span>
              </div>
              <div className="job-bar"><i className={v.percent < 0 ? 'indet' : ''} style={{ width: v.percent >= 0 ? `${v.percent}%` : '100%' }} /></div>
              {v.detail && <small>{v.detail}</small>}
            </div>
          ))}
        </div>
        <div className="transfer-log mono">
          {(log || []).slice(-25).map((l, i) => (
            <div key={i} className={`log-${l.tone}`}><span>{clock(l.at)}</span>{l.text}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
