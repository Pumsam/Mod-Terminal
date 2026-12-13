'use strict';

// Pure window geometry helpers. No Electron import here so they can be unit
// tested. The main process supplies the display work area.

const DEFAULT_WIDTH = 1440;
const DEFAULT_HEIGHT = 900;

// [allowed min, allowed max, fallback] for each configurable limit.
const LIMIT_RULES = {
  minWidth: [900, 1600, 960],
  minHeight: [560, 1000, 600],
  maxWidth: [1200, 3840, 2560],
  maxHeight: [800, 2160, 1440],
};

function intOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function readLimits(storeLike) {
  const get = (key) => (storeLike && typeof storeLike.get === 'function' ? storeLike.get(key) : undefined);
  const limits = {};
  for (const [key, [min, max, fallback]] of Object.entries(LIMIT_RULES)) {
    limits[key] = clamp(intOr(get(key), fallback), min, max);
  }
  // Keep a usable gap even if someone saved contradictory limits.
  if (limits.maxWidth < limits.minWidth + 240) limits.maxWidth = Math.min(LIMIT_RULES.maxWidth[1], limits.minWidth + 240);
  if (limits.maxHeight < limits.minHeight + 160) limits.maxHeight = Math.min(LIMIT_RULES.maxHeight[1], limits.minHeight + 160);
  return limits;
}

function workAreaOr(area) {
  const fallback = { x: 0, y: 0, width: 1920, height: 1080 };
  if (!area || !Number.isFinite(Number(area.width)) || !Number.isFinite(Number(area.height))) return fallback;
  return {
    x: intOr(area.x, 0),
    y: intOr(area.y, 0),
    width: Math.max(320, intOr(area.width, fallback.width)),
    height: Math.max(240, intOr(area.height, fallback.height)),
  };
}

function fitLimits(limits, area) {
  const a = workAreaOr(area);
  const minWidth = Math.min(limits.minWidth, Math.max(320, a.width));
  const minHeight = Math.min(limits.minHeight, Math.max(240, a.height));
  return {
    minWidth,
    minHeight,
    maxWidth: Math.max(minWidth, Math.min(limits.maxWidth, a.width)),
    maxHeight: Math.max(minHeight, Math.min(limits.maxHeight, a.height)),
  };
}

function clampSize(width, height, limits) {
  return {
    width: clamp(intOr(width, DEFAULT_WIDTH), limits.minWidth, limits.maxWidth),
    height: clamp(intOr(height, DEFAULT_HEIGHT), limits.minHeight, limits.maxHeight),
  };
}

function keepOnScreen(value, size, start, span) {
  if (size >= span) return start;
  return clamp(value, start, start + span - size);
}

// Resolve a drag/preset result into safe, screen-visible bounds.
// input: { width, height, origin: { x, y, width, height }, anchor: 'left|right|top|bottom' }
function resolveBounds(input, limits, area) {
  const a = workAreaOr(area);
  const fit = fitLimits(limits, a);
  const src = (input && typeof input === 'object' && !Array.isArray(input)) ? input : {};
  const origin = (src.origin && typeof src.origin === 'object' && !Array.isArray(src.origin))
    ? src.origin
    : (Number.isFinite(Number(src.x)) ? { x: src.x, y: src.y, width: src.width, height: src.height } : {});
  const ow = intOr(origin.width, DEFAULT_WIDTH);
  const oh = intOr(origin.height, DEFAULT_HEIGHT);
  const size = clampSize(
    intOr(src.width, ow),
    intOr(src.height, oh),
    fit,
  );
  const anchor = typeof src.anchor === 'string' ? src.anchor : '';
  let x = intOr(origin.x, a.x);
  let y = intOr(origin.y, a.y);
  if (anchor.includes('left')) x = intOr(origin.x, a.x) + ow - size.width;
  if (anchor.includes('top')) y = intOr(origin.y, a.y) + oh - size.height;
  return {
    x: keepOnScreen(x, size.width, a.x, a.width),
    y: keepOnScreen(y, size.height, a.y, a.height),
    width: size.width,
    height: size.height,
  };
}

function centered(width, height, limits, area) {
  const a = workAreaOr(area);
  const size = clampSize(width, height, fitLimits(limits, a));
  return {
    x: keepOnScreen(Math.round(a.x + (a.width - size.width) / 2), size.width, a.x, a.width),
    y: keepOnScreen(Math.round(a.y + (a.height - size.height) / 2), size.height, a.y, a.height),
    width: size.width,
    height: size.height,
  };
}

const PRESETS = {
  compact: { width: 1280, height: 800 },
  standard: { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT },
  wide: { width: 1728, height: 1080 },
  reset: { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT },
};

function preset(id, limits, area) {
  const a = workAreaOr(area);
  if (id === 'fill') {
    return centered(a.width, a.height, limits, a);
  }
  const chosen = PRESETS[id] || PRESETS.standard;
  return centered(chosen.width, chosen.height, limits, a);
}

module.exports = {
  DEFAULT_WIDTH,
  DEFAULT_HEIGHT,
  LIMIT_RULES,
  readLimits,
  workAreaOr,
  fitLimits,
  clampSize,
  resolveBounds,
  centered,
  preset,
};
