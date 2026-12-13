import React, { useState } from 'react';
import Icon from './Icons';
import { LANGS } from '../lib/i18n';
import { FONT_PRESETS, fontPresetStyle, normalizeFontPreset } from '../lib/fonts';

const api = typeof window !== 'undefined' ? window.terminal : null;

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

export default function SettingsPanel({ config, onClose, onChange, windowInfo, onWindowAction, onBrowse, onDetect, onDetectAsset, onOpenExternal, onModioDeviceLogin, onModioConnectToken, onModioEmailRequest, onModioEmailExchange, onModioCheckKey, onModioRevealApiKey, onModioLogout, onResetSeen, onForceRefresh, onCheckUpdate, t = (k) => k }) {
  const [reveal, setReveal] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [modioBusy, setModioBusy] = useState(false);
  const [modioStatus, setModioStatus] = useState('');
  const [modioError, setModioError] = useState('');
  const [deviceCode, setDeviceCode] = useState('');
  const [deviceUrl, setDeviceUrl] = useState('https://mod.io/connect');
  const [tokenDraft, setTokenDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [emailCodeDraft, setEmailCodeDraft] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [fallbackBusy, setFallbackBusy] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyStatus, setKeyStatus] = useState('');
  const c = config || {};
  const active = (c.games || []).find((g) => g.id === c.activeGame) || null;
  const suffix = active ? ` · ${active.name}` : '';
  const modioLoggedIn = !!c.modioConnected;
  const apiKeyConfigured = !!c.apiKeySet;

  async function toggleRevealApiKey() {
    if (reveal) { setReveal(false); return; }
    if (!apiKeyDraft.trim() && apiKeyConfigured && onModioRevealApiKey) {
      try {
        const savedKey = String(await onModioRevealApiKey() || '').trim();
        if (savedKey) setApiKeyDraft(savedKey);
      } catch (_) { /* keep field hidden on failure */ }
    }
    setReveal(true);
  }

  async function saveApiKey() {
    const value = apiKeyDraft.trim();
    if (!value) return;
    setKeyStatus(''); setModioError('');
    try {
      await onChange({ apiKey: value });
    } catch (e) {
      setModioError(t('settings.keyBad', { error: e.message || String(e) }));
      return;
    }
    setApiKeyDraft('');
    setReveal(false);
    if (onModioCheckKey) {
      setKeyBusy(true);
      try {
        const result = await onModioCheckKey();
        if (result && result.ok) setKeyStatus(t('settings.keyOk', { game: result.game || '' }));
        else setModioError(t('settings.keyBad', { error: resultError(result, t('settings.keyCheckFailed')) }));
      } catch (e) {
        setModioError(t('settings.keyBad', { error: e.message || String(e) }));
      } finally { setKeyBusy(false); }
    }
  }

  async function quickModioLogin() {
    if (modioBusy) return;
    if (!onModioDeviceLogin) {
      setModioError(t('settings.modioConnectFailed'));
      return;
    }

    setModioBusy(true); setModioError(''); setModioStatus(''); setDeviceCode('');
    try {
      const result = await onModioDeviceLogin((payload) => {
        const code = String((payload && payload.code) || '').trim();
        if (code) {
          setDeviceCode(code);
          setDeviceUrl(String((payload && payload.loginUrl) || 'https://mod.io/connect'));
        }
      });
      if (!result || !result.ok) throw new Error(resultError(result, t('settings.modioConnectFailed')));
      setDeviceCode('');
      setModioStatus(t('settings.modioConnected'));
    } catch (e) {
      setModioError(e.message || String(e));
      if (/NO_MODIO|key missing/i.test(e.message || '')) setModioError(t('settings.modioNoGame'));
    } finally { setModioBusy(false); }
  }

  function finishModioLogin(result) {
    if (!result || !result.ok) throw new Error(resultError(result, t('settings.modioConnectFailed')));
    setDeviceCode('');
    setTokenDraft('');
    setEmailDraft('');
    setEmailCodeDraft('');
    setEmailSent(false);
    setModioError('');
    setModioStatus(t('settings.modioConnected'));
  }

  async function connectWithToken() {
    if (fallbackBusy || !onModioConnectToken) return;
    const token = tokenDraft.trim();
    if (!token) return;
    setFallbackBusy(true); setModioError(''); setModioStatus('');
    try { finishModioLogin(await onModioConnectToken(token)); }
    catch (e) { setModioError(e.message || String(e)); }
    finally { setFallbackBusy(false); }
  }

  async function requestEmailCode() {
    if (fallbackBusy || !onModioEmailRequest) return;
    const email = emailDraft.trim();
    if (!email) return;
    setFallbackBusy(true); setModioError(''); setModioStatus('');
    try {
      const result = await onModioEmailRequest(email);
      if (!result || !result.ok) throw new Error(resultError(result, t('settings.modioEmailFailed')));
      setEmailSent(true);
      setModioStatus(t('settings.modioCodeSent'));
    } catch (e) { setModioError(e.message || String(e)); }
    finally { setFallbackBusy(false); }
  }

  async function exchangeEmailCode() {
    if (fallbackBusy || !onModioEmailExchange) return;
    const code = emailCodeDraft.trim();
    if (!code) return;
    setFallbackBusy(true); setModioError(''); setModioStatus('');
    try { finishModioLogin(await onModioEmailExchange(code)); }
    catch (e) { setModioError(e.message || String(e)); }
    finally { setFallbackBusy(false); }
  }

  async function copyCode() {
    const value = String(deviceCode || '').trim();
    if (!value) return;
    setModioError('');
    setModioStatus('');
    try {
      if (api && typeof api.copyText === 'function') {
        const copied = await api.copyText(value);
        if (copied === false) throw new Error('CLIPBOARD_COPY_FAILED');
      } else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
      } else {
        // Fallback for older embedders and browser contexts without the
        // asynchronous Clipboard API. The click itself supplies user gesture.
        const field = document.createElement('textarea');
        field.value = value;
        field.readOnly = true;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        let copied = false;
        try {
          field.select();
          copied = document.execCommand('copy');
        } finally { field.remove(); }
        if (!copied) throw new Error('CLIPBOARD_COPY_FAILED');
      }
      setModioStatus(t('settings.modioDeviceCopied'));
    } catch (e) {
      setModioError(e.message || String(e));
    }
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
                <button className="btn-ghost compact" type="button" onClick={toggleRevealApiKey}>{reveal ? t('common.hide') : t('common.show')}</button>
                {apiKeyDraft.trim() && <button className="btn-ghost compact accent" type="button" disabled={keyBusy} onClick={saveApiKey}>{t('common.save')}</button>}
                {apiKeyConfigured && <button className="btn-ghost compact" type="button" disabled={keyBusy} onClick={async () => {
                  setKeyStatus(''); setModioError(''); setApiKeyDraft(''); setReveal(false);
                  try { await onChange({ apiKey: '' }); }
                  catch (e) { setModioError(t('settings.keyBad', { error: e.message || String(e) })); }
                }}>{t('common.reset')}</button>}
                {apiKeyConfigured && <button className="btn-ghost compact" type="button" disabled={keyBusy} onClick={async () => {
                  setKeyBusy(true); setModioError(''); setKeyStatus('');
                  try {
                    const result = await onModioCheckKey();
                    if (result && result.ok) setKeyStatus(t('settings.keyOk', { game: result.game || '' }));
                    else setModioError(t('settings.keyBad', { error: resultError(result, t('settings.keyCheckFailed')) }));
                  } catch (e) { setModioError(t('settings.keyBad', { error: e.message || String(e) })); }
                  finally { setKeyBusy(false); }
                }}><Icon name="pulse" size={14} />{t('settings.keyCheck')}</button>}
                <button className="btn-ghost compact accent" onClick={() => onOpenExternal('https://mod.io/me/access')}><Icon name="link" size={14} />{t('settings.whereKey')}</button>
              </div>
              {keyStatus && <p className="notice good">{keyStatus}</p>}
              <small className="hint-text">{t('settings.keyCheckHint')}</small>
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
                  <small>{t('settings.modioDeviceHintShort')}</small>
                  {deviceCode && (
                    <div className="device-code">
                      <span className="device-code-label">{t('settings.modioDeviceTitle')}</span>
                      <div className="device-code-row">
                        <code>{deviceCode}</code>
                        <button className="btn-ghost compact accent" type="button" onClick={copyCode}><Icon name="copy" size={14} />{t('settings.modioDeviceCopy')}</button>
                      </div>
                      <p>{t('settings.modioDeviceHint', { url: deviceUrl })}</p>
                      <button className="link-btn" type="button" onClick={() => onOpenExternal(deviceUrl)}>{t('settings.modioDeviceOpen')}</button>
                    </div>
                  )}

                  <div className="modio-fallback">
                    <Field label={t('settings.modioOauthToken')} hint={t('settings.modioOauthTokenHint')}>
                      <div className="input-row">
                        <input
                          type="password"
                          value={tokenDraft}
                          onChange={(e) => setTokenDraft(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); connectWithToken(); } }}
                          placeholder={t('settings.modioOauthTokenPlaceholder')}
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <button className="btn-ghost compact" type="button" disabled={fallbackBusy || !tokenDraft.trim()} onClick={connectWithToken}>{t('settings.modioConnectToken')}</button>
                        <button className="btn-ghost compact" type="button" onClick={() => onOpenExternal('https://mod.io/me/access')}><Icon name="link" size={14} />{t('settings.whereKey')}</button>
                      </div>
                    </Field>

                    <Field label={t('settings.modioEmailLogin')} hint={t('settings.modioEmailHint')}>
                      <div className="input-row">
                        <input
                          type="email"
                          value={emailDraft}
                          onChange={(e) => { setEmailDraft(e.target.value); setEmailSent(false); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); requestEmailCode(); } }}
                          placeholder={t('settings.modioEmailPlaceholder')}
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <button className="btn-ghost compact" type="button" disabled={fallbackBusy || !emailDraft.trim()} onClick={requestEmailCode}>{t('settings.modioSendCode')}</button>
                      </div>
                      {emailSent && (
                        <div className="input-row">
                          <input
                            value={emailCodeDraft}
                            onChange={(e) => setEmailCodeDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); exchangeEmailCode(); } }}
                            placeholder={t('settings.modioCodePlaceholder')}
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <button className="btn-ghost compact accent" type="button" disabled={fallbackBusy || !emailCodeDraft.trim()} onClick={exchangeEmailCode}>{t('settings.modioVerifyCode')}</button>
                        </div>
                      )}
                      <small>{t('settings.modioApiKeyReadOnly')}</small>
                    </Field>
                  </div>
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
            <h4>{t('settings.font')}</h4>
            <Field label={t('settings.font')} hint={t('settings.fontHint')}>
              <div className="font-grid">
                {FONT_PRESETS.map((preset) => {
                  const active = normalizeFontPreset(c.fontPreset).id === preset.id;
                  const style = fontPresetStyle(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`font-card ${active ? 'on' : ''}`}
                      onClick={() => onChange({ fontPreset: preset.id })}
                      aria-pressed={active}
                    >
                      <span className="font-card-sample" style={{ fontFamily: style['--font'] }}>Aa Bb 123</span>
                      <span className="font-card-name">{t('fontPreset.' + preset.id)}</span>
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>

          <div className="setting-section">
            <h4>{t('settings.motion')}</h4>
            <Field label={t('settings.motion')} hint={t('settings.motionHint')}>
              <div className="segmented">
                {['full', 'calm', 'off'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`segmented-btn ${(c.motion || 'full') === mode ? 'on' : ''}`}
                    onClick={() => onChange({ motion: mode })}
                    aria-pressed={(c.motion || 'full') === mode}
                  >
                    {t('settings.motion' + mode[0].toUpperCase() + mode.slice(1))}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="setting-section">
            <h4>{t('settings.window')}</h4>
            <Field label={t('settings.windowPreset')} hint={t('settings.windowHint')}>
              <div className="window-presets">
                {['compact', 'standard', 'wide', 'fill'].map((id) => (
                  <button key={id} type="button" className="preset-btn" onClick={() => onWindowAction && onWindowAction('preset', id)}>
                    <span className="preset-glyph" aria-hidden="true" />
                    {t('settings.window' + id[0].toUpperCase() + id.slice(1))}
                  </button>
                ))}
              </div>
            </Field>
            <div className="window-current">
              <span><Icon name="grid" size={14} />{t('settings.windowCurrent', {
                width: Math.round((windowInfo && windowInfo.width) || c.winWidth || 1440),
                height: Math.round((windowInfo && windowInfo.height) || c.winHeight || 900),
              })}</span>
              <button className="btn-ghost" onClick={() => onWindowAction && onWindowAction('preset', 'reset')}>
                <Icon name="refresh" size={15} />{t('common.reset')}
              </button>
            </div>
            <div className="two-cols">
              <Field label={t('settings.windowMinWidth')}>
                <input className="plain-input" type="number" min="900" max="1600" value={c.winMinWidth || 960} onChange={(e) => onChange({ winMinWidth: Number(e.target.value) || 960 })} />
              </Field>
              <Field label={t('settings.windowMaxWidth')}>
                <input className="plain-input" type="number" min="1200" max="3840" value={c.winMaxWidth || 2560} onChange={(e) => onChange({ winMaxWidth: Number(e.target.value) || 2560 })} />
              </Field>
            </div>
            <div className="two-cols">
              <Field label={t('settings.windowMinHeight')}>
                <input className="plain-input" type="number" min="560" max="1000" value={c.winMinHeight || 600} onChange={(e) => onChange({ winMinHeight: Number(e.target.value) || 600 })} />
              </Field>
              <Field label={t('settings.windowMaxHeight')}>
                <input className="plain-input" type="number" min="800" max="2160" value={c.winMaxHeight || 1440} onChange={(e) => onChange({ winMaxHeight: Number(e.target.value) || 1440 })} />
              </Field>
            </div>
            <Field label={t('settings.handleEdges')} hint={t('settings.handleEdgesHint')}>
              <button className={`switch ${c.showResizeHandles !== false ? 'on' : ''}`} onClick={() => onChange({ showResizeHandles: c.showResizeHandles === false })} aria-pressed={c.showResizeHandles !== false}>
                <span className="switch-track"><i /></span>
                <b>{c.showResizeHandles !== false ? t('common.show') : t('common.hide')}</b>
              </button>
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
