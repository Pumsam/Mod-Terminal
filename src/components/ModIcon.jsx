import React, { useEffect, useState } from 'react';

const cache = new Map();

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
    setFailed(false);
    if (!url) { setSrc(''); return undefined; }
    if (cache.has(url)) {
      const local = cache.get(url);
      setSrc(local || '');
      setFailed(!local);
      return undefined;
    }
    let alive = true;
    const bridge = window.terminal;
    if (!bridge) { setFailed(true); return undefined; }
    bridge.assets([{ url, key: mod.key }]).then((res) => {
      const local = (res && res[0]) || '';
      cache.set(url, local);
      if (alive) { setSrc(local); setFailed(!local); }
    }).catch(() => {
      cache.set(url, '');
      if (alive) setFailed(true);
    });
    return () => { alive = false; };
  }, [url, mod.key]);

  if (src) return <img src={src} alt="" onError={() => setFailed(true)} />;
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
