import React, { useEffect, useState } from 'react';
import Icon from './Icons';

const cache = new Map();

export default function CachedImage({ url, className = '', onClick, label, t = (k) => k }) {
  const [src, setSrc] = useState(() => (url && cache.get(url)) || '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (!url) { setSrc(''); return () => { alive = false; }; }
    if (cache.has(url)) { setSrc(cache.get(url) || ''); return () => { alive = false; }; }
    setSrc('');
    const bridge = window.terminal;
    if (!bridge) { setFailed(true); return () => { alive = false; }; }
    bridge.assets([{ url }]).then((res) => {
      const local = (res && res[0]) || '';
      cache.set(url, local);
      if (alive) { setSrc(local); setFailed(!local); }
    }).catch(() => {
      cache.set(url, '');
      if (alive) setFailed(true);
    });
    return () => { alive = false; };
  }, [url]);

  if (failed) {
    return <div className={`img-fallback ${className}`} onClick={onClick}><Icon name="info" size={18} /><span>{t('image.unavailable', { label: label || t('image.label') })}</span></div>;
  }
  if (!src) return <div className={`img-loading ${className}`} />;
  return <img className={className} src={src} alt="" onClick={onClick} />;
}
