import React from 'react';
import Icon from './Icons';

export default function Welcome({ onDone, t = (k) => k }) {
  return (
    <div className="overlay" onClick={onDone}>
      <section className="welcome-card" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-mark"><Icon name="logo" size={48} /></div>
        <span className="head-kicker">{t('welcome.kicker')}</span>
        <h1>{t('welcome.title')}</h1>
        <p className="welcome-lead">{t('welcome.lead')}</p>

        <div className="welcome-steps">
          <div><b>01</b><span><strong>{t('welcome.step1Title')}</strong> {t('welcome.step1Text')}</span></div>
          <div><b>02</b><span><strong>{t('welcome.step2Title')}</strong> {t('welcome.step2Text')}</span></div>
          <div><b>03</b><span><strong>{t('welcome.step3Title')}</strong> {t('welcome.step3Text')}</span></div>
        </div>

        <button className="btn-primary wide" onClick={onDone}><Icon name="check" size={18} />{t('welcome.start')}</button>
        <small className="welcome-keys">{t('welcome.keys')}</small>
      </section>
    </div>
  );
}
