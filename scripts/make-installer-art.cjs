'use strict';

// Генератор фирменной графики установщика NSIS.
// Сайдбар 164x314, шапка 150x57, иконка .ico. Рисуем в 4x и уменьшаем.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BUILD = path.join(__dirname, '..', 'build');

const LIME = [201, 255, 71];
const ORANGE = [255, 118, 74];
const WHITE = [241, 240, 235];
const INK = [9, 11, 15];

// Компактный 5x7 шрифт: без внешних зависимостей и шрифтовых файлов.
const F = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 10000 11110 00001 00001 11110',
  6: '01110 10000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
};

class Canvas {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.px = new Float64Array(w * h * 4);
  }
  blend(x, y, color, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const i = (y * this.w + x) * 4;
    const al = Math.min(1, a);
    this.px[i] = this.px[i] * (1 - al) + color[0] * al;
    this.px[i + 1] = this.px[i + 1] * (1 - al) + color[1] * al;
    this.px[i + 2] = this.px[i + 2] * (1 - al) + color[2] * al;
    this.px[i + 3] = this.px[i + 3] * (1 - al) + 255 * al;
  }
  insidePoly(x, y, pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }
  fillPoly(pts, color, alpha = 1) {
    const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(this.h - 1, Math.ceil(Math.max(...ys))); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(this.w - 1, Math.ceil(Math.max(...xs))); x++) {
        if (this.insidePoly(x + 0.5, y + 0.5, pts)) this.blend(x, y, color, alpha);
      }
    }
  }
  strokePoly(pts, color, width, alpha = 1) {
    const r = width / 2;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]; const b = pts[(i + 1) % pts.length];
      const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (let s = 0; s <= steps; s++) {
        const t = steps ? s / steps : 0;
        const cx = a[0] + (b[0] - a[0]) * t; const cy = a[1] + (b[1] - a[1]) * t;
        for (let dy = -r; dy <= r; dy += 0.5) for (let dx = -r; dx <= r; dx += 0.5) {
          if (dx * dx + dy * dy <= r * r) this.blend(Math.round(cx + dx), Math.round(cy + dy), color, alpha);
        }
      }
    }
  }
  disc(cx, cy, radius, color, alpha = 1) {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= radius) this.blend(x, y, color, alpha * Math.min(1, radius - d + 0.5));
      }
    }
  }
  down(scale) {
    const nw = Math.round(this.w / scale); const nh = Math.round(this.h / scale);
    const out = Buffer.alloc(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) sum += this.px[((y * scale + dy) * this.w + (x * scale + dx)) * 4 + c];
        out[(y * nw + x) * 4 + c] = Math.round(sum / (scale * scale));
      }
    }
    return { w: nw, h: nh, data: out };
  }
}

function text(c, str, x, y, scale, color, alpha = 1) {
  const value = String(str).toUpperCase();
  for (let i = 0; i < value.length; i++) {
    const glyph = (F[value[i]] || F[' ']).split(' ');
    for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
      if (glyph[row][col] !== '1') continue;
      const x0 = Math.round(x + (i * 6 + col) * scale);
      const x1 = Math.round(x + (i * 6 + col + 1) * scale);
      const y0 = Math.round(y + row * scale);
      const y1 = Math.round(y + (row + 1) * scale);
      for (let yy = y0; yy < Math.max(y0 + 1, y1); yy++) {
        for (let xx = x0; xx < Math.max(x0 + 1, x1); xx++) c.blend(xx, yy, color, alpha);
      }
    }
  }
}

function textWidth(str, scale) { return String(str).length * 6 * scale; }

function hexPoints(cx, cy, r) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

function capsule(c, x0, y0, x1, y1, r, color) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(len * 1.5);
  for (let s = 0; s <= steps; s++) {
    const t = steps ? s / steps : 0;
    c.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, color);
  }
}

function drawLogo(c, cx, cy, scale) {
  const hex = hexPoints(cx, cy, 50 * scale);
  c.fillPoly(hex, INK);
  c.strokePoly(hex, LIME, 5 * scale);
  const inner = hex.map(([x, y]) => [cx + (x - cx) * 0.86, cy + (y - cy) * 0.86]);
  c.strokePoly(inner, [48, 58, 44], 1.6 * scale);
  capsule(c, cx - 21 * scale, cy, cx + 21 * scale, cy, 6.5 * scale, LIME);
  c.disc(cx - 21 * scale, cy - 5 * scale, 8 * scale, LIME);
  c.disc(cx - 21 * scale, cy + 5 * scale, 8 * scale, LIME);
  c.disc(cx + 21 * scale, cy - 5 * scale, 8 * scale, LIME);
  c.disc(cx + 21 * scale, cy + 5 * scale, 8 * scale, LIME);
  const bolt = [[cx + 10 * scale, cy - 32 * scale], [cx - 12 * scale, cy + 2 * scale], [cx + 2 * scale, cy + 2 * scale], [cx - 5 * scale, cy + 34 * scale], [cx + 18 * scale, cy - 6 * scale], [cx + 4 * scale, cy - 6 * scale]];
  c.fillPoly(bolt, ORANGE);
  c.strokePoly(bolt, INK, 2 * scale);
}

function glow(c, cx, cy, radius, color, strength) {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
      const d = Math.hypot(x - cx, y - cy) / radius;
      if (d < 1) c.blend(x, y, color, strength * (1 - d) * (1 - d));
    }
  }
}

function bmpEncode(canvas) {
  const { w, h, data } = canvas;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const pixelBytes = rowSize * h;
  const buf = Buffer.alloc(54 + pixelBytes);
  buf.write('BM', 0);
  buf.writeUInt32LE(54 + pixelBytes, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(w, 18);
  buf.writeInt32LE(h, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelBytes, 34);
  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;
    for (let x = 0; x < w; x++) {
      const i = (srcY * w + x) * 4;
      const o = 54 + y * rowSize + x * 3;
      buf[o] = data[i + 2]; buf[o + 1] = data[i + 1]; buf[o + 2] = data[i];
    }
  }
  return buf;
}

function pngEncode(canvas) {
  const { w, h, data } = canvas;
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC_TABLE[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const full = Buffer.concat([Buffer.from(type, 'ascii'), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(full));
    return Buffer.concat([len, full, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    data.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const VERSION = require('../package.json').version;

function verticalGradient(c, top, bottom) {
  for (let y = 0; y < c.h; y++) {
    const t = y / Math.max(1, c.h - 1);
    const col = [top[0] + (bottom[0] - top[0]) * t, top[1] + (bottom[1] - top[1]) * t, top[2] + (bottom[2] - top[2]) * t];
    for (let x = 0; x < c.w; x++) c.blend(x, y, col);
  }
}

function speedLines(c, S, color, count = 9) {
  for (let i = 0; i < count; i++) {
    const x0 = (4 + i * 21) * S;
    for (let t = 0; t < 340 * S; t++) {
      const xx = Math.round(x0 + t * 0.52);
      const yy = Math.round(t * 0.72);
      if (xx >= 0 && xx < c.w && yy >= 0 && yy < c.h) c.blend(xx, yy, color, 0.028);
    }
  }
}

function grid(c, S, step = 12, alpha = 0.022) {
  for (let gx = 0; gx < c.w; gx += step * S) for (let y = 0; y < c.h; y++) c.blend(gx, y, WHITE, alpha);
  for (let gy = 0; gy < c.h; gy += step * S) for (let x = 0; x < c.w; x++) c.blend(x, gy, WHITE, alpha);
}

function orbitRing(c, cx, cy, radius, every, alpha, dotR) {
  for (let i = 0; i < 160; i++) {
    if (i % every !== 0) continue;
    const a = (i / 160) * Math.PI * 2;
    c.disc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, dotR, LIME, alpha);
  }
}

function bannerBand(c, S, yStart, accent, alpha = 0.09) {
  for (let y = Math.floor(yStart); y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      c.blend(x, y, [8, 10, 14], 0.94);
      const band = ((x - y * 0.62) / (9 * S)) % 2 < 1;
      if (band) c.blend(x, y, accent, alpha);
    }
  }
  for (let x = 0; x < c.w; x++) for (let yy = 0; yy < 1.1 * S; yy++) c.blend(x, yStart + yy, accent, 0.6);
}

// ---------- большой сайдбар установщика 164x314 ----------
function makeSidebar() {
  const S = 4;
  const c = new Canvas(164 * S, 314 * S);
  verticalGradient(c, [9, 12, 19], [17, 15, 22]);
  glow(c, 20 * S, 30 * S, 100 * S, LIME, 0.22);
  glow(c, 152 * S, 266 * S, 110 * S, ORANGE, 0.17);
  speedLines(c, S, LIME, 10);
  grid(c, S);

  // эмблема в центре сверху
  glow(c, 82 * S, 76 * S, 92 * S, LIME, 0.24);
  orbitRing(c, 82 * S, 76 * S, 54 * S, 3, 0.5, 0.85 * S);
  orbitRing(c, 82 * S, 76 * S, 61 * S, 5, 0.25, 0.6 * S);
  drawLogo(c, 82 * S, 76 * S, 0.84 * S);

  // заголовок
  const sMod = 2.5 * S;
  text(c, 'MOD', Math.round((c.w - textWidth('MOD', sMod)) / 2), 134 * S, sMod, WHITE);
  const sTerm = 1.82 * S;
  const termX = Math.round((c.w - textWidth('TERMINAL', sTerm)) / 2);
  text(c, 'TERMINAL', termX, 158 * S, sTerm, LIME);

  // светящаяся линия под заголовком
  for (let x = 18 * S; x < 146 * S; x++) {
    const a = Math.sin(((x - 18 * S) / (128 * S)) * Math.PI);
    for (let yy = 0; yy < 2 * S; yy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const fall = Math.max(0, 1 - Math.abs(dx) / 5);
        c.blend(x + dx, 179 * S + yy, LIME, 0.10 * a * fall);
      }
    }
    for (let yy = 0; yy < 1 * S; yy++) c.blend(x, 180 * S + yy, LIME, 0.8 * a);
  }

  // подзаголовок
  const sTag = 0.9 * S;
  text(c, 'THUNDERSTORE + MOD.IO', Math.round((c.w - textWidth('THUNDERSTORE + MOD.IO', sTag)) / 2), 189 * S, sTag, WHITE, 0.62);

  // фичи
  const feats = ['ONE-CLICK MODS', 'PROFILES', 'SIGNED UPDATES', 'WIN + LINUX'];
  let fy = 207 * S;
  for (let i = 0; i < feats.length; i++) {
    const col = i % 2 ? ORANGE : LIME;
    c.disc(21 * S, fy + 3.4 * S, 3.3 * S, col, 0.95);
    glow(c, 21 * S, fy + 3.4 * S, 9 * S, col, 0.25);
    text(c, feats[i], 30 * S, Math.round(fy), 0.88 * S, WHITE, 0.82);
    fy += 12.5 * S;
  }

  // нижняя плашка
  bannerBand(c, S, 276 * S, LIME, 0.08);
  text(c, 'V' + VERSION, 14 * S, 289 * S, 1.0 * S, LIME, 0.95);
  const sNo = 0.72 * S;
  text(c, 'NO TELEMETRY', Math.round(c.w - 14 * S - textWidth('NO TELEMETRY', sNo)), 291 * S, sNo, WHITE, 0.52);
  return c.down(S);
}

// ---------- сайдбар удалёнщика 164x314 (тёплая прощальная тема) ----------
function makeUninstallerSidebar() {
  const S = 4;
  const c = new Canvas(164 * S, 314 * S);
  verticalGradient(c, [14, 10, 13], [26, 14, 14]);
  glow(c, 20 * S, 28 * S, 100 * S, ORANGE, 0.22);
  glow(c, 150 * S, 270 * S, 110 * S, [255, 190, 110], 0.14);
  speedLines(c, S, ORANGE, 10);
  grid(c, S);

  glow(c, 82 * S, 76 * S, 92 * S, ORANGE, 0.20);
  orbitRing(c, 82 * S, 76 * S, 54 * S, 3, 0.42, 0.85 * S);
  drawLogo(c, 82 * S, 76 * S, 0.84 * S);

  const sMod = 2.3 * S;
  text(c, 'MOD', Math.round((c.w - textWidth('MOD', sMod)) / 2), 134 * S, sMod, WHITE);
  const sTerm = 1.7 * S;
  text(c, 'TERMINAL', Math.round((c.w - textWidth('TERMINAL', sTerm)) / 2), 157 * S, sTerm, ORANGE);

  for (let x = 18 * S; x < 146 * S; x++) {
    const a = Math.sin(((x - 18 * S) / (128 * S)) * Math.PI);
    for (let yy = 0; yy < 1 * S; yy++) c.blend(x, 177 * S + yy, ORANGE, 0.75 * a);
  }

  const sBig = 1.42 * S;
  text(c, 'UNINSTALL', Math.round((c.w - textWidth('UNINSTALL', sBig)) / 2), 194 * S, sBig, WHITE, 0.95);

  const sLine = 0.86 * S;
  text(c, 'MODS AND SETTINGS', Math.round((c.w - textWidth('MODS AND SETTINGS', sLine)) / 2), 220 * S, sLine, WHITE, 0.62);
  text(c, 'STAY SAFE', Math.round((c.w - textWidth('STAY SAFE', sLine)) / 2), 231 * S, sLine, LIME, 0.85);
  text(c, 'SEE YOU SOON', Math.round((c.w - textWidth('SEE YOU SOON', sLine)) / 2), 248 * S, sLine, WHITE, 0.5);

  bannerBand(c, S, 276 * S, ORANGE, 0.08);
  text(c, 'MOD TERMINAL', 14 * S, 289 * S, 1.0 * S, ORANGE, 0.95);
  const sBye = 0.72 * S;
  text(c, 'BYE', Math.round(c.w - 14 * S - textWidth('BYE', sBye)), 291 * S, sBye, WHITE, 0.5);
  return c.down(S);
}

// ---------- шапка 150x57 ----------
function makeHeader() {
  const S = 4;
  const c = new Canvas(150 * S, 57 * S);
  verticalGradient(c, [12, 15, 22], [9, 11, 16]);
  speedLines(c, S, LIME, 5);
  glow(c, 26 * S, 28 * S, 46 * S, LIME, 0.24);
  drawLogo(c, 26 * S, 28 * S, 0.4 * S);
  const s = 1.16 * S;
  text(c, 'MOD TERMINAL', 53 * S, 12 * S, s, WHITE);
  const st = 0.8 * S;
  text(c, 'MOD MANAGER', 54 * S, 29 * S, st, LIME, 0.9);
  for (let x = 54 * S; x < 146 * S; x++) {
    const a = 1 - (x - 54 * S) / (92 * S);
    for (let y = 40 * S; y < 41.4 * S; y++) c.blend(x, y, LIME, 0.7 * a);
  }
  for (let i = 0; i < 5; i++) {
    c.disc((59 + i * 15) * S, 47 * S, 1.5 * S, i % 2 ? ORANGE : LIME, 0.85);
  }
  return c.down(S);
}

// ---------- иконка .ico ----------
function makeIco() {
  const S = 2; const N = 256;
  const c = new Canvas(N * S, N * S);
  drawLogo(c, (N / 2) * S, (N / 2) * S, 1.7 * S);
  const small = c.down(S);
  const png = pngEncode(small);
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, png]);
}

fs.mkdirSync(BUILD, { recursive: true });
const sidebarCanvas = makeSidebar();
const uninstallerCanvas = makeUninstallerSidebar();
const headerCanvas = makeHeader();
const toPng = (canvas) => pngEncode({ w: canvas.w, h: canvas.h, data: Buffer.from(canvas.data) });
fs.writeFileSync(path.join(BUILD, 'installer-sidebar.bmp'), bmpEncode(sidebarCanvas));
fs.writeFileSync(path.join(BUILD, 'uninstaller-sidebar.bmp'), bmpEncode(uninstallerCanvas));
fs.writeFileSync(path.join(BUILD, 'installer-header.bmp'), bmpEncode(headerCanvas));
fs.writeFileSync(path.join(BUILD, 'icon.ico'), makeIco());
fs.writeFileSync(path.join(BUILD, 'preview-sidebar.png'), toPng(sidebarCanvas));
fs.writeFileSync(path.join(BUILD, 'preview-uninstaller-sidebar.png'), toPng(uninstallerCanvas));
fs.writeFileSync(path.join(BUILD, 'preview-header.png'), toPng(headerCanvas));
console.log('Installer art written: sidebar, uninstaller sidebar, header, icon');
