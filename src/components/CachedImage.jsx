import React, { useEffect, useState } from 'react';
import Icon from './Icons';
import { displayAssetUrl } from '../lib/assetUrl';

const cache = new Map();
const CACHE_LIMIT = 32;

export function clearCachedImageCache() { cache.clear(); }

function remember(url, local) {
  if (!local) { cache.delete(url); return; }
  if (cache.has(url)) cache.delete(url);
  else if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(url, local);
}

export default function CachedImage({ url, className = '', onClick, label, t = (k) => k }) {
  const [src, setSrc] = useState(() => (url && cache.get(url)) || '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (!url) { setSrc(''); return () => { alive = false; }; }
    if (cache.has(url)) {
      const local = cache.get(url) || '';
      if (local) {
        cache.delete(url); cache.set(url, local);
        void displayAssetUrl(window.terminal, local).then((shown) => { if (alive) setSrc(shown); });
        return () => { alive = false; };
      }
      cache.delete(url);
    }
    setSrc('');
    const bridge = window.terminal;
    if (!bridge) { setFailed(true); return () => { alive = false; }; }
    bridge.assets([{ url }]).then(async (res) => {
      const local = (res && res[0]) || '';
      if (local) remember(url, local); else cache.delete(url);
      const shown = await displayAssetUrl(bridge, local);
      if (alive) { setSrc(shown); setFailed(!shown); }
    }).catch(() => {
      cache.delete(url);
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
