'use strict';

// Dependency-free PNG icon generator. Renders at 2x and downsamples for clean edges.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 512;
const OUT = path.join(__dirname, '..', 'build', 'icon.png');

const px = new Uint8Array(S * S * 4);

function blend(x, y, color, alpha = 1) {
  if (x < 0 || y < 0 || x >= S || y >= S || alpha <= 0) return;
  const i = (y * S + x) * 4;
  const a = Math.max(0, Math.min(1, alpha));
  px[i] = Math.round(px[i] * (1 - a) + color[0] * a);
  px[i + 1] = Math.round(px[i + 1] * (1 - a) + color[1] * a);
  px[i + 2] = Math.round(px[i + 2] * (1 - a) + color[2] * a);
  px[i + 3] = Math.round(px[i + 3] * (1 - a) + 255 * a);
}

const INK = [10, 13, 11];
const LIME = [201, 255, 71];
const ORANGE = [255, 112, 67];

function insidePoly(x, y, pts) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function fillPoly(pts, color) {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(S - 1, Math.ceil(Math.max(...ys)));
  const xs = pts.map((p) => p[0]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)));
  const x1 = Math.min(S - 1, Math.ceil(Math.max(...xs)));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (insidePoly(x + 0.5, y + 0.5, pts)) blend(x, y, color);
    }
  }
}

function strokePoly(pts, color, width) {
  const r = width / 2;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let s = 0; s <= steps; s++) {
      const t = steps ? s / steps : 0;
      const cx = a[0] + (b[0] - a[0]) * t;
      const cy = a[1] + (b[1] - a[1]) * t;
      for (let dy = -r; dy <= r; dy += 0.7) {
        for (let dx = -r; dx <= r; dx += 0.7) {
          if (dx * dx + dy * dy <= r * r) blend(Math.round(cx + dx), Math.round(cy + dy), color);
        }
      }
    }
  }
}

function disc(cx, cy, radius, color) {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius * radius) blend(x, y, color);
    }
  }
}

// Hexagonal casing
const hex = [
  [256, 28], [452, 142], [452, 370], [256, 484], [60, 370], [60, 142],
];
fillPoly(hex, INK);
strokePoly(hex, LIME, 14);

// Inner hairline frame
const inner = hex.map(([x, y]) => [256 + (x - 256) * 0.86, 256 + (y - 256) * 0.86]);
strokePoly(inner, [46, 58, 47], 5);

// Bone: capsule + four knuckles
function capsule(x0, y0, x1, y1, r, color) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(len * 1.5);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, color);
  }
}
capsule(150, 256, 362, 256, 30, LIME);
disc(148, 230, 31, LIME);
disc(148, 282, 31, LIME);
disc(364, 230, 31, LIME);
disc(364, 282, 31, LIME);

// Hazard bolt cutting across the bone
const bolt = [[306, 96], [198, 258], [258, 258], [226, 416], [352, 226], [288, 226]];
fillPoly(bolt, ORANGE);
strokePoly(bolt, INK, 8);

// Downsample 512 -> 256 with 2x2 box filter
const N = 256;
const out = Buffer.alloc(N * N * 4);
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          sum += px[((y * 2 + dy) * S + (x * 2 + dx)) * 4 + c];
        }
      }
      out[(y * N + x) * 4 + c] = Math.round(sum / 4);
    }
  }
}

// --- PNG encode ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(N, 0);
ihdr.writeUInt32BE(N, 4);
ihdr[8] = 8;   // bit depth
ihdr[9] = 6;   // RGBA
const raw = Buffer.alloc((N * 4 + 1) * N);
for (let y = 0; y < N; y++) {
  raw[y * (N * 4 + 1)] = 0;
  out.copy(raw, y * (N * 4 + 1) + 1, y * N * 4, (y + 1) * N * 4);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, png);
console.log('Icon written:', OUT, png.length, 'bytes');
