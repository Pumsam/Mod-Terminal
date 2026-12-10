import React from 'react';
import Icon from './Icons';
import ModIcon from './ModIcon';
import { formatCount } from '../lib/format';

export default function ModCard({ mod, index = 0, installed, isNew, queue, description, update, onSelect, onInstall, subscribed = false, onToggleModioSubscription, t = (k) => k }) {
  const busy = queue && !['done', 'error', 'canceled'].includes(queue.phase);
  let label = t('card.install');
  let cls = '';
  if (busy) {
    const phaseKey = { queued: 'card.queued', resolving: 'card.resolving', downloading: 'card.downloading', extracting: 'card.extracting' }[queue.phase];
    label = queue.percent >= 0 && queue.phase === 'downloading'
      ? `${t(phaseKey || 'card.working')} ${queue.percent}%`
      : t(phaseKey || 'card.working');
    cls = 'busy';
  } else if (update) {
    label = t('card.update');
    cls = 'update';
  } else if (installed) {
    label = installed.disabled ? t('card.disabled') : t('card.installed');
    cls = 'done';
  }

  return (
    <article
      className="mod-card"
      style={{ '--i': Math.min(index, 15) }}
      onClick={() => onSelect(mod)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}
    >
      <div className="card-spotlight" />
      <div className="card-cover">
        <ModIcon mod={mod} />
        <div className="cover-shade" />
        <span className={`cover-badge ${mod.source === 'modio' ? 'blue' : ''}`}>{mod.source === 'modio' ? 'mod.io' : 'Thunderstore'}</span>
        {isNew && <span className="cover-badge fresh">{t('card.new')}</span>}
        <span className="cover-count"><Icon name="download" size={12} />{formatCount(mod.downloads)}</span>
      </div>

      <div className="card-body">
        <h3 className="card-title">{mod.name}</h3>
        <p className="card-by">{t('card.by', { owner: mod.owner })}</p>
        <p className="card-desc">{description || mod.description || t('card.noDescription')}</p>
        {!!mod.tags && mod.tags.length > 0 && (
          <div className="card-tags">{mod.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
        )}
      </div>

      {mod.source === 'modio' && (
        <button
          type="button"
          className={`card-modio-subscribe ${subscribed ? 'on' : ''}`}
          aria-pressed={subscribed}
          title={subscribed ? t('modio.unsubscribe') : t('modio.subscribe')}
          onClick={(e) => { e.stopPropagation(); if (onToggleModioSubscription) onToggleModioSubscription(mod); }}
        >
          <Icon name={subscribed ? 'check' : 'plus'} size={15} />
          <span>{subscribed ? t('modio.unsubscribe') : t('modio.subscribe')}</span>
        </button>
      )}

      <button
        className={`card-install ${cls}`}
        disabled={busy || (!!installed && !update)}
        onClick={(e) => { e.stopPropagation(); onInstall(mod); }}
      >
        <span>{label}</span>
        {!busy && (!installed || update) && <Icon name="plus" size={15} />}
      </button>
    </article>
  );
}
