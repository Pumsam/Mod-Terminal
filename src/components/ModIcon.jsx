import React, { useEffect, useState } from 'react';
import { displayAssetUrl } from '../lib/assetUrl';

const cache = new Map();
const CACHE_LIMIT = 32;

export function clearModIconCache() { cache.clear(); }

function remember(url, local) {
  if (!local) { cache.delete(url); return; }
  if (cache.has(url)) cache.delete(url);
  else if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(url, local);
}

function initials(name) {
  const parts = String(name || '?').trim().split(/[\s_\-.]+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

/** Загружает картинку через главный процесс и показывает локальный файл. */
export default function ModIcon({ mod, large = false }) {
  const url = (large && (mod.iconLarge || mod.icon)) || mod.icon || '';
  const [src, setSrc] = useState(() => (url && cache.get(url)) || '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setSrc((url && cache.get(url)) || '');
    if (!url) { setSrc(''); return undefined; }
    if (cache.has(url)) {
      const local = cache.get(url);
      if (local) {
        cache.delete(url); cache.set(url, local);
        void displayAssetUrl(window.terminal, local).then((shown) => { if (alive) setSrc(shown); });
        return () => { alive = false; };
      }
      cache.delete(url);
    }
    const bridge = window.terminal;
    if (!bridge) { setFailed(true); return undefined; }
    bridge.assets([{ url, key: mod.key }]).then(async (res) => {
      const local = (res && res[0]) || '';
      if (local) remember(url, local); else cache.delete(url);
      const shown = await displayAssetUrl(bridge, local);
      if (alive) { setSrc(shown); setFailed(!shown); }
    }).catch(() => {
      cache.delete(url);
      if (alive) setFailed(true);
    });
    return () => { alive = false; };
  }, [url, mod.key]);

  if (src) return <img src={src} alt="" onError={() => { cache.delete(url); setSrc(''); setFailed(true); }} />;
  const hue = [...String(mod.name || '?')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
  return (
    <div
      className={`icon-fallback ${failed ? 'failed' : ''}`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 58% 30%), hsl(${(hue + 46) % 360} 48% 14%))` }}
    >
      <b>{initials(mod.name)}</b>
    </div>
  );
}
