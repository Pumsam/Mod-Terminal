import { useEffect, useState } from 'react';

// Известные игры получают фирменный оттенок. Остальные — по названию.
const KNOWN = {
  bonelab: [82, 70, 56],
  'blade-and-sorcery': [4, 62, 52],
  'blade-and-sorcery-nomod': [4, 62, 52],
  'gorilla-tag': [26, 88, 58],
  brotato: [174, 62, 52],
  boneworks: [214, 70, 60],
  'half-life-alyx': [16, 78, 55],
  'no-mans-sky': [208, 72, 60],
  satisfactory: [42, 82, 56],
  valheim: [96, 42, 50],
  palworld: [196, 78, 58],
};

function nameHue(game) {
  const key = game && (game.id || game.name);
  if (key && KNOWN[key]) return KNOWN[key];
  let h = 0;
  const text = String((game && game.name) || (game && game.id) || 'mod terminal');
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 360;
  // уводим от «синего по умолчанию»
  return [(h + 18) % 360, 58, 55];
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function styleFromHsl(h, s, l, art) {
  const accent = `hsl(${h} ${clamp(s, 42, 78)}% ${clamp(l, 48, 64)}%)`;
  return {
    '--accent': accent,
    '--accent-h': String(Math.round(h)),
    '--accent-line': `hsla(${h} ${clamp(s, 42, 78)}% ${clamp(l, 48, 64)}% / .34)`,
    '--accent-glow': `hsla(${h} ${clamp(s, 42, 78)}% ${clamp(l, 48, 64)}% / .13)`,
    '--accent-wash': `hsl(${h} ${clamp(s - 12, 30, 60)}% 16%)`,
    '--accent-ink': `hsl(${h} ${clamp(s, 42, 78)}% ${clamp(l + 14, 66, 82)}%)`,
    '--accent-soft': `hsl(${h} ${clamp(s, 40, 75)}% 70%)`,
    '--tint': `hsl(${h} 28% 11%)`,
    '--game-art': art ? `url("${String(art).replace(/"/g, '%22')}")` : 'none',
  };
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}

// Достаём доминирующий насыщенный цвет из реальной иконки/обложки игры.
async function sampleIcon(url) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  if (img.complete === false) {
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
  }
  const size = 40;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  const picks = [];
  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3];
    if (a < 180) continue;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 22 || l < 16 || l > 86) continue;
    // цвет должен быть заметным, но не «выжженным»
    const score = s * (1 - Math.abs(l - 52) / 90);
    picks.push({ h, s, l, score });
  }
  if (!picks.length) return null;
  picks.sort((a, b) => b.score - a.score);
  const top = picks.slice(0, Math.max(6, Math.floor(picks.length * 0.18)));
  let x = 0, y = 0, s = 0, l = 0;
  for (const p of top) {
    const rad = (p.h * Math.PI) / 180;
    x += Math.cos(rad) * p.score;
    y += Math.sin(rad) * p.score;
    s += p.s * p.score;
    l += p.l * p.score;
  }
  const total = top.reduce((sum, p) => sum + p.score, 0) || 1;
  let h = (Math.atan2(y, x) * 180) / Math.PI;
  if (h < 0) h += 360;
  return [h, s / total, l / total];
}

/** Тема игры: цвет извлекается из её иконки, если её удаётся прочитать. */
export function useGameTheme(iconUrl, game, gameId) {
  const fallback = nameHue(game);
  const [style, setStyle] = useState(() => styleFromHsl(...fallback, ''));

  useEffect(() => {
    let alive = true;
    setStyle(styleFromHsl(...fallback, ''));
    if (iconUrl) {
      (async () => {
        const bridge = window.terminal;
        let art = '';
        let source = '';
        // Shared app cache returns a local file/data URL; renderer CSP blocks remote artwork.
        if (bridge && bridge.assets) {
          try {
            const res = await bridge.assets([{ url: iconUrl }]);
            const local = res && res[0];
            if (local) {
              art = local;
              source = local;
              if (bridge.assetData && local.startsWith('file:')) {
                source = (await bridge.assetData(local)) || local;
              }
            }
          } catch (_) { /* keep generated artwork */ }
        }
        if (!alive) return;
        if (!art) { setStyle(styleFromHsl(...fallback, '')); return; }
        setStyle(styleFromHsl(...fallback, art));
        const color = await sampleIcon(source || art);
        if (alive && color) setStyle(styleFromHsl(...color, art));
      })().catch(() => {});
    }
    return () => { alive = false; };
  }, [iconUrl, gameId]);

  return style;
}
