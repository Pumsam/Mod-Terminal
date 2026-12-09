export function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace('.0', '') + 'M';
  if (v >= 1000) return (v / 1000).toFixed(1).replace('.0', '') + 'K';
  return String(v);
}

const UNITS = [
  [1024 ** 4, 'format.tb', 'TB'],
  [1024 ** 3, 'format.gb', 'GB'],
  [1024 ** 2, 'format.mb', 'MB'],
  [1024, 'format.kb', 'KB'],
  [1, 'format.bytes', 'B'],
];

export function formatBytes(n, t) {
  const v = Number(n) || 0;
  if (!v) return '—';
  for (const [size, key, fallback] of UNITS) {
    if (v >= size) {
      const value = size === 1 ? String(v) : (v / size).toFixed(size >= 1024 ** 2 ? 1 : 0);
      if (t) return t(key, { n: value });
      return `${value} ${fallback}`;
    }
  }
  return String(v);
}

export function timeAgo(ts) {
  const t = Number(ts) || 0;
  if (!t) return '—';
  const diff = Date.now() - t;
  if (diff < 0) return 'just now';
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'now';
  if (min < 60) return min + 'm';
  const h = Math.floor(min / 60);
  if (h < 24) return h + 'h';
  const d = Math.floor(h / 24);
  if (d < 30) return d + 'd';
  const mo = Math.floor(d / 30);
  if (mo < 12) return mo + 'mo';
  return Math.floor(mo / 12) + 'y';
}

export function clock(ts) {
  if (!ts) return '--:--';
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
