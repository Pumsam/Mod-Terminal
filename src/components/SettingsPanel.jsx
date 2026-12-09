import React, { useState } from 'react';
import Icon from './Icons';
import { LANGS } from '../lib/i18n';

function Field({ label, hint, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  );
}

function resultError(result, fallback) {
  return (result && result.error) || fallback;
}

export default function SettingsPanel({ config, onClose, onChange, onBrowse, onDetect, onDetectAsset, onOpenExternal, onModioDeviceLogin, onModioLogout, onResetSeen, onForceRefresh, onCheckUpdate, t = (k) => k }) {
  const [reveal, setReveal] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [modioBusy, setModioBusy] = useState(false);
  const [modioStatus, setModioStatus] = useState('');
  const [modioError, setModioError] = useState('');
  const c = config || {};
  const active = (c.games || []).find((g) => g.id === c.activeGame) || null;
  const suffix = active ? ` · ${active.name}` : '';
  const modioLoggedIn = !!c.modioConnected;
  const apiKeyConfigured = !!c.apiKeySet;

  function saveApiKey() {
    const value = apiKeyDraft.trim();
    if (!value) return;
    onChange({ apiKey: value });
    setApiKeyDraft('');
  }

  async function quickModioLogin() {
    if (modioBusy) return;
    if (!onModioDeviceLogin) {
      setModioError(t('settings.modioConnectFailed'));
      return;
    }

    setModioBusy(true); setModioError(''); setModioStatus('');
    try {
      const result = await onModioDeviceLogin((payload) => {
        const code = String((payload && payload.code) || '').trim();
        if (code) setModioStatus(t('settings.modioDeviceCode', { code }));
      });
      if (!result || !result.ok) throw new Error(resultError(result, t('settings.modioConnectFailed')));
      setModioStatus(t('settings.modioConnected'));
    } catch (e) { setModioError(e.message || String(e)); }
    finally { setModioBusy(false); }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section className="sheet settings-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div><span className="head-kicker">{t('settings.kicker')}</span><b>{t('settings.title')}</b></div>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><Icon name="close" size={19} /></button>
        </div>

        <div className="sheet-body settings-body">
          <div className="settings-intro">
            <div className="intro-icon"><Icon name="settings" size={24} /></div>
            <div><h2>{t('settings.introTitle')}</h2><p>{t('settings.introText')}</p></div>
          </div>

          <div className="setting-section">
            <h4>{t('settings.folders')}</h4>
            <Field label={t('settings.gameFolder') + suffix} hint={t('settings.gameFolderHint')}>
              <div className="input-row">
                <input value={c.gameFolder || ''} onChange={(e) => onChange({ gameFolder: e.target.value })} placeholder="C:\...\steamapps\common\Game" />
                <button className="btn-ghost compact" onClick={() => onBrowse('gameFolder')}><Icon name="folder" size={15} />{t('settings.select')}</button>
                <button className="btn-ghost compact" onClick={onDetect}><Icon name="spark" size={15} />{t('settings.detect')}</button>
              </div>
            </Field>
            <Field label={t('settings.assetFolder') + suffix} hint={t('settings.assetFolderHint')}>
              <div className="input-row">
                <input value={c.assetModsFolder || ''} onChange={(e) => onChange({ assetModsFolder: e.target.value })} placeholder="...\LocalLow\Company\Game\Mods" />
                <button className="btn-ghost compact" onClick={() => onBrowse('assetModsFolder')}><Icon name="folder" size={15} />{t('settings.select')}</button>
                <button className="btn-ghost compact" onClick={onDetectAsset}><Icon name="spark" size={15} />{t('settings.detect')}</button>
              </div>
            </Field>
          </div>

          <div className="setting-section">
            <h4>mod.io</h4>
            <Field label={t('settings.apiKey')} hint={t('settings.apiKeyHint')}>
              <div className="input-row">
                <input
                  type={reveal ? 'text' : 'password'}
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveApiKey(); } }}
                  placeholder={apiKeyConfigured ? '••••••••' : t('settings.apiKeyPlaceholder')}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button className="btn-ghost compact" onClick={() => setReveal(!reveal)}>{reveal ? t('common.hide') : t('common.show')}</button>
                {apiKeyDraft.trim() && <button className="btn-ghost compact accent" type="button" onClick={saveApiKey}>{t('common.save')}</button>}
                {apiKeyConfigured && <button className="btn-ghost compact" type="button" onClick={() => { setApiKeyDraft(''); onChange({ apiKey: '' }); }}>{t('common.reset')}</button>}
                <button className="btn-ghost compact accent" onClick={() => onOpenExternal('https://mod.io/me/access')}><Icon name="link" size={14} />{t('settings.whereKey')}</button>
              </div>
            </Field>

            <div className="modio-account">
              {modioLoggedIn ? (
                <div className="notice-card modio-login-state">
                  <Icon name="check" size={18} />
                  <p>{c.modioUser ? t('settings.modioLoggedInAs', { user: c.modioUser }) : t('settings.modioConnected')}</p>
                  <button className="btn-ghost compact" onClick={onModioLogout}>{t('settings.modioLogout')}</button>
                </div>
              ) : (
                <div className="modio-quick-login">
                  <button className="btn-primary wide" type="button" onClick={quickModioLogin} disabled={modioBusy}>
                    <Icon name="check" size={16} />
                    {modioBusy ? t('card.working') : t('settings.modioQuickLogin')}
                  </button>
                  <small>{t('settings.modioQuickLoginHint')}</small>
                </div>
              )}

              <p className="hint-text">
                {t('settings.modioTermsPrefix')}{' '}
                <button className="link-btn" onClick={() => onOpenExternal('https://mod.io/terms')}>{t('settings.modioTerms')}</button>{' '}
                {t('settings.modioAnd')}{' '}
                <button className="link-btn" onClick={() => onOpenExternal('https://mod.io/privacy')}>{t('settings.modioPrivacy')}</button>.
              </p>
              {modioStatus && <p className="notice">{modioStatus}</p>}
              {modioError && <p className="notice bad">{modioError}</p>}
            </div>
          </div>

          <div className="setting-section">
            <h4>{t('settings.language')}</h4>
            <Field label={t('settings.language')} hint={t('settings.languageHint')}>
              <select className="plain-input" value={c.language || 'en'} onChange={(e) => onChange({ language: e.target.value })}>
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
          </div>

          <div className="setting-section">
            <h4>{t('settings.updates')}</h4>
            <div className="two-cols">
              <Field label={t('settings.refreshEvery')}>
                <input className="plain-input" type="number" min="30" max="3600" value={c.refreshSeconds || 120} onChange={(e) => onChange({ refreshSeconds: Number(e.target.value) || 120 })} />
              </Field>
              <Field label={t('settings.notifications')} hint={t('settings.notificationsHint')}>
                <button className={`switch ${c.notifyNew ? 'on' : ''}`} onClick={() => onChange({ notifyNew: !c.notifyNew })}>
                  <span className="switch-track"><i /></span>
                  <b>{c.notifyNew ? t('settings.notificationsOn') : t('settings.notificationsOff')}</b>
                </button>
              </Field>
            </div>
          </div>

          <div className="setting-section">
            <h4>{t('settings.appUpdate')}</h4>
            <div className="update-row">
              <div>
                <b>{t('settings.appUpdateTitle')}</b>
                <small>{t('settings.appUpdateHint', { version: c.version || '1.0.0' })}</small>
              </div>
              <button className="btn-primary" onClick={onCheckUpdate}><Icon name="pulse" size={16} />{t('settings.checkUpdate')}</button>
            </div>
          </div>

          <div className="notice-card">
            <Icon name="info" size={18} />
            <p>{t('settings.note')}</p>
          </div>

          <div className="settings-actions">
            <button className="btn-ghost" onClick={onResetSeen}><Icon name="refresh" size={15} />{t('settings.resetSeen')}</button>
            <button className="btn-primary" onClick={onForceRefresh}><Icon name="spark" size={16} />{t('settings.refreshNow')}</button>
          </div>
        </div>

        <div className="sheet-foot muted-foot">{t('settings.footer', { version: c.version || '1.0.0' })}</div>
      </section>
    </div>
  );
}
