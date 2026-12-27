import React, { useCallback, useEffect, useState } from 'react';
import Icon from './Icons';
import ModIcon from './ModIcon';
import CachedImage from './CachedImage';
import { formatCount, formatBytes } from '../lib/format';

function dateText(ts, lang) {
  if (!ts) return null;
  return new Date(ts).toLocaleDateString(lang === 'ru' ? 'ru-RU' : lang, { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function DetailPanel({ mod, installed, inCatalog = true, isNew, update, onClose, onInstall, onUninstall, onToggle, onOpenUrl, onOpenFolder, onTranslate, onLoadDetail, onOpenGallery, subscribed = false, onToggleModioSubscription, gameName = '', gameFolder = '', assetFolder = '', t = (k) => k, lang = 'en' }) {
  const [translated, setTranslated] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fullDescription, setFullDescription] = useState('');
  const [detail, setDetail] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setTranslated(''); setShowOriginal(false); setFullDescription(''); setDetail(null); setLoading(false); setFailed(false);
    if (mod && mod.source === 'modio' && onLoadDetail) {
      onLoadDetail(mod.id).then((d) => {
        if (!alive || !d) return;
        setDetail(d);
        if (d.description) setFullDescription(d.description);
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [mod && mod.key, onLoadDetail]);

  const sourceText = fullDescription || (mod && mod.description) || '';
  const translateNow = useCallback(() => {
    // Translation is opt-in. Only an explicit button press sends this mod's
    // description to the configured third-party translation services.
    if (!sourceText || !onTranslate) return;
    setLoading(true);
    setFailed(false);
    onTranslate([sourceText]).then((result) => {
      const out = ((result && result[0]) || '').trim();
      if (out && out !== sourceText.trim()) { setTranslated(out); setFailed(false); }
      else { setTranslated(''); setFailed(!out); }
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [sourceText, onTranslate]);

  if (!mod) return null;

  const game = String(gameName || t('games.title'));
  const target = mod.source === 'modio'
    ? t('detail.targetModio', { game, folder: assetFolder || '—' })
    : t('detail.targetTs', { game, folder: gameFolder || '—' });
  const text = translated && !showOriginal ? translated : (sourceText || t('detail.noDescription') || '');
  const canToggle = !!translated && translated !== sourceText;
  const images = (detail && detail.images) || [];
  const tags = mod.tags || [];
  const added = dateText(mod.created, lang);

  return (
    <div className="overlay" onClick={onClose}>
      <section className="sheet detail-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div><span className="head-kicker">{t('detail.kicker')}</span><b>{t('detail.head')}</b></div>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><Icon name="close" size={19} /></button>
        </div>

        <div className="sheet-body">
          <div className="detail-hero">
            <ModIcon mod={mod} large />
            <div className="hero-gradient" />
            <div className="detail-hero-badges">
              <span className={`media-badge ${mod.source === 'modio' ? 'blue' : 'mint'}`}>
                {mod.source === 'thunderstore' ? 'Thunderstore' : 'mod.io'}
              </span>
              {isNew && <span className="media-badge fresh">{t('detail.new')}</span>}
              {installed && <span className="media-badge dark">{t('detail.installed')}</span>}
            </div>
          </div>

          <div className="detail-intro">
            <h2 className="detail-name">{mod.name}</h2>
            <p className="detail-by">{t('detail.author', { owner: mod.owner || t('detail.unknown') })}</p>
            {tags.length > 0 && (
              <div className="detail-tags">{tags.slice(0, 6).map((tag, i) => <span key={i}>{tag}</span>)}</div>
            )}
            {mod.source === 'modio' && (
              <div className="modio-subscribe-prominent">
                <button
                  type="button"
                  className={`modio-subscribe-btn ${subscribed ? 'accent' : ''}`}
                  aria-pressed={subscribed}
                  onClick={() => onToggleModioSubscription && onToggleModioSubscription(mod)}
                >
                  <Icon name={subscribed ? 'check' : 'plus'} size={17} />
                  {subscribed ? t('modio.unsubscribe') : t('modio.subscribe')}
                </button>
              </div>
            )}
          </div>

          <div className="section">
            <div className="section-head">
              <h4>{t('detail.description')}</h4>
              {canToggle ? (
                <button className="link-btn" onClick={() => setShowOriginal(!showOriginal)}>
                  <Icon name="globe" size={14} />{showOriginal ? t('detail.showTranslation') : t('detail.original')}
                </button>
              ) : (!loading && !translated) ? (
                <button className="link-btn" onClick={translateNow}>
                  <Icon name="globe" size={14} />{t('detail.translate')}
                </button>
              ) : null}
            </div>
            <p className="description">{loading && !translated ? t('detail.translating') : text}</p>
            {failed && !loading && <p className="hint-text">{t('detail.translateFailed')}</p>}
          </div>

          {images.length > 0 && (
            <div className="section">
              <div className="section-head"><h4>{t('detail.screenshots')}</h4><span className="section-count">{images.length}</span></div>
              <div className="gallery-grid">
                {images.map((url, i) => (
                  <button key={i} className="gallery-thumb" onClick={() => onOpenGallery && onOpenGallery(images, i)}>
                    <CachedImage url={url} label={t('detail.screenshot')} t={t} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {detail && detail.changelog && (
            <div className="section">
              <h4>{t('detail.changelog')}</h4>
              <p className="description muted-box">{detail.changelog}</p>
            </div>
          )}

          <div className="section">
            <h4>{t('detail.info')}</h4>
            <div className="info-grid">
              <div><span>{t('detail.version')}</span><b>{mod.version || '—'}</b></div>
              <div><span>{t('detail.downloads')}</span><b>{formatCount(mod.downloads)}</b></div>
              <div><span>{t('detail.size')}</span><b>{formatBytes(mod.fileSize, t)}</b></div>
              <div><span>{t('detail.added')}</span><b>{added || t('detail.unknownDate')}</b></div>
            </div>
          </div>

          <div className="section">
            <h4>{t('detail.target')}</h4>
            <div className="path-card"><Icon name="folder" size={18} /><span>{target}</span></div>
          </div>

          {(mod.dependencies || []).length > 0 && (
            <div className="section">
              <h4>{t('detail.dependencies')}</h4>
              <p className="hint-text">{t('detail.depsHint')}</p>
              <div className="deps">
                {mod.dependencies.map((d) => <span key={d}><Icon name="bolt" size={13} />{d}</span>)}
              </div>
            </div>
          )}

          {installed && (
            <div className="installed-flag">
              <Icon name={installed.disabled ? 'off' : 'check'} size={16} />
              {installed.disabled ? t('detail.disabled') : t('detail.active')}{installed.version ? t('detail.versionSuffix', { version: installed.version }) : ''}
            </div>
          )}
        </div>

        <div className="sheet-foot">
          {(inCatalog || !installed) && (
            <button className="btn-primary wide" onClick={() => onInstall(mod)}>
              <Icon name={installed ? 'refresh' : 'download'} size={18} />
              {update ? t('detail.updateTo', { version: update }) : installed ? t('common.reinstall') : t('detail.install')}
            </button>
          )}
          {mod.url && <button className="btn-ghost" onClick={() => onOpenUrl(mod.url)}><Icon name="link" size={15} />{t('detail.openPage')}</button>}
          {installed && (
            <div className="action-row">
              <button className="btn-ghost" onClick={() => onToggle(installed.key)}><Icon name="off" size={15} />{installed.disabled ? t('common.enable') : t('common.disable')}</button>
              <button className="btn-ghost" onClick={() => onOpenFolder(installed)}><Icon name="folder" size={15} />{t('common.folder')}</button>
              <button className="btn-ghost danger" onClick={() => onUninstall(installed.key)}><Icon name="trash" size={15} />{t('common.delete')}</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
