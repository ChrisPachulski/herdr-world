// The laundry's washing: cloth that is let hang. Each piece is cut flat from its pattern, pegged by its
// points and left to fall under its own weight until it settles, so its folds come from where it is
// held and how heavy it is; a garment is then given its front, its back and the thickness between.
import { THREE, scatter } from './kit.js';
import { TAU, speck, blotch } from './laundry-shapes.js';

///////////////
// Pictures
///////////////

// Every cloth on one picture 2048 by 1280: along its top four garments (each its body, front half then
// back, over a strip for its sleeves), then sixteen plain and patterned cloths in two rows.
export const CLOTH = [2048, 1280];
const cell = (x, y, w, h) => (u, v) => [(x + 3 + u * (w - 6)) / CLOTH[0], 1 - (y + 3 + v * (h - 6)) / CLOTH[1]];
const GARMENT = ['pullover', 'shirt', 'jacket', 'cricket'];
const PLAIN = ['white', 'ticking', 'gingham', 'sage', 'butter', 'indigo', 'pinstripe', 'rose', 'camel', 'moss', 'paisley', 'tartan', 'fairisle', 'wine', 'damask', 'red'];
export const cloth = (name) => { const k = PLAIN.indexOf(name); return cell((k % 8) * 256, 512 + Math.floor(k / 8) * 384, 256, 384); };
const bodyOf = (name) => (GARMENT.includes(name) ? cell(GARMENT.indexOf(name) * 512, 0, 512, 384) : (u, v) => cloth(name)((u * 2) % 1.0001, v * 0.8));
const sleeveOf = (name) => (GARMENT.includes(name) ? (round, along) => cell(GARMENT.indexOf(name) * 512, 384, 512, 128)(along, round) : (round, along) => cloth(name)(round, along * 0.7));

export function clothes(pen) {
  const wool = (x, y, w, h, ink, step = 7) => {                                // knitted: rows of small vees
    pen.fillStyle = ink;
    pen.fillRect(x, y, w, h);
    pen.lineWidth = 1.3;
    for (let j = 0; j < h; j += step) for (const [off, tone] of [[0, 'rgba(0,0,0,0.16)'], [2, 'rgba(255,255,255,0.13)']]) {
      pen.strokeStyle = tone;
      pen.beginPath();
      for (let i = 0; i <= w; i += step / 2) pen.lineTo(x + i, y + j + off + (Math.round(i / (step / 2)) % 2 ? step * 0.45 : 0));
      pen.stroke();
    }
  };
  const inside = (k, draw) => {
    pen.save();
    pen.translate(k * 512, 0);
    pen.beginPath();
    pen.rect(0, 0, 512, 512);
    pen.clip();
    draw();
    pen.restore();
  };
  // The pullover: fawn, with zigzags in red and teal and question marks between them.
  inside(0, () => {
    wool(0, 0, 512, 512, '#D2B27C');
    const zig = (y, ink, wide, end = 384) => {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let x = 0; x <= 512; x += 16) pen.lineTo(x, y + ((x / 16) % 2 ? 9 : -9));
      if (y < end) pen.stroke();
    };
    for (let y = 84; y < 350; y += 78) {
      zig(y, '#9A2A20', 6);
      zig(y + 13, '#2F6E6A', 5);
      pen.fillStyle = '#A03024';
      pen.font = '700 46px Georgia, serif';
      pen.textAlign = 'center';
      for (let x = 22; x < 512; x += 43) pen.fillText('?', x + ((y / 78) % 2) * 6, y + 58);
    }
    pen.fillStyle = '#7A2A20';
    pen.fillRect(0, 356, 512, 28);
    for (let x = 0; x < 512; x += 6) { pen.fillStyle = 'rgba(0,0,0,0.25)'; pen.fillRect(x, 356, 2, 28); }
    pen.strokeStyle = '#7A2A20';                                               // the vee of its neck
    pen.lineWidth = 13;
    pen.beginPath();
    pen.moveTo(86, 0);
    pen.lineTo(128, 118);
    pen.lineTo(170, 0);
    pen.stroke();
    pen.fillStyle = '#7A2A20';
    pen.fillRect(478, 384, 34, 128);
    for (const x of [110, 250, 390]) for (let y = 384; y < 512; y += 32) { pen.fillStyle = '#A03024'; pen.fillText('?', x, y + 34); }
  });
  // The frilled shirt: white lawn, tucked down its front, a deep frill either side of the buttons.
  inside(1, () => {
    pen.fillStyle = '#F2ECE0';
    pen.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 11; k += 1) for (const s of [-1, 1]) {
      const x = 128 + s * (12 + k * 5.5);
      pen.strokeStyle = k % 2 ? 'rgba(130,110,90,0.5)' : 'rgba(255,255,255,0.9)';
      pen.lineWidth = 3;
      pen.beginPath();
      for (let y = 18; y < 300; y += 7) pen.lineTo(x + s * (4 + k * 0.7) * Math.sin(y * 0.22 + k), y);
      pen.stroke();
    }
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(121, 10, 14, 374);
    pen.fillStyle = '#8A7A66';
    for (let y = 40; y < 380; y += 46) { pen.beginPath(); pen.arc(128, y, 4, 0, TAU); pen.fill(); }
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(452, 384, 60, 128);
    pen.strokeStyle = 'rgba(140,120,100,0.6)';
    pen.lineWidth = 3;
    for (let y = 384; y < 512; y += 8) { pen.beginPath(); pen.moveTo(452, y); pen.lineTo(512, y + 5); pen.stroke(); }
  });
  // The jacket: brown with a blue pinstripe, its lapels, buttons and pockets.
  inside(2, () => {
    pen.fillStyle = '#4C3324';
    pen.fillRect(0, 0, 512, 512);
    for (let x = 4; x < 512; x += 13) { pen.fillStyle = 'rgba(128,158,196,0.75)'; pen.fillRect(x, 0, 2, 384); }
    for (let y = 390; y < 512; y += 13) { pen.fillStyle = 'rgba(128,158,196,0.75)'; pen.fillRect(0, y, 512, 2); }
    pen.fillStyle = '#C9D4DE';                                                 // the shirt left inside it
    pen.beginPath(); pen.moveTo(92, 0); pen.lineTo(128, 190); pen.lineTo(164, 0); pen.fill();
    pen.fillStyle = '#7A2A34';
    pen.beginPath(); pen.moveTo(120, 14); pen.lineTo(136, 14); pen.lineTo(141, 140); pen.lineTo(128, 160); pen.lineTo(115, 140); pen.fill();
    for (const s of [-1, 1]) {
      pen.fillStyle = '#553A28';
      pen.strokeStyle = '#22150C';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(128 + s * 30, 0);
      pen.lineTo(128 + s * 62, 60);
      pen.lineTo(128 + s * 44, 74);
      pen.lineTo(128 + s * 56, 88);
      pen.lineTo(128, 196);
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.fillRect(128 + s * 72 - 30, 284, 60, 16);
      pen.strokeRect(128 + s * 72 - 30, 284, 60, 16);
    }
    pen.beginPath(); pen.moveTo(128, 196); pen.lineTo(134, 384); pen.stroke();
    pen.fillStyle = '#1C110A';
    for (const y of [206, 246, 286, 326]) { pen.beginPath(); pen.arc(122, y, 6, 0, TAU); pen.fill(); }
    pen.beginPath(); pen.moveTo(384, 200); pen.lineTo(384, 384); pen.stroke();
  });
  // The cricket jumper: cream cable knit, its neck and hem banded red and black.
  inside(3, () => {
    wool(0, 0, 512, 512, '#EADFC2', 6);
    for (let x = 20; x < 512; x += 43) for (const [ink, wide] of [['rgba(120,100,64,0.75)', 11], ['#F6ECD2', 7]]) for (const p of [0, Math.PI]) {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath();
      for (let y = 0; y <= 384; y += 4) pen.lineTo(x + Math.sin(y * 0.12 + p) * 7, y);
      pen.stroke();
    }
    for (const [ink, wide, drop] of [['#EADFC2', 40, 0], ['#8E1C1C', 11, 4], ['#1E1A1A', 7, 14]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.beginPath(); pen.moveTo(80 - drop, 0); pen.lineTo(128, 146 + drop * 1.4); pen.lineTo(176 + drop, 0); pen.stroke();
    }
    for (const [y, ink, d] of [[326, '#8E1C1C', 14], [344, '#1E1A1A', 9]]) { pen.fillStyle = ink; pen.fillRect(0, y, 512, d); }
    for (const [x, ink, d] of [[450, '#8E1C1C', 14], [468, '#1E1A1A', 9]]) { pen.fillStyle = ink; pen.fillRect(x, 384, d, 128); }
  });

  // The plain cloths.
  const plain = (name, draw) => {
    const k = PLAIN.indexOf(name);
    pen.save();
    pen.translate((k % 8) * 256, 512 + Math.floor(k / 8) * 384);
    pen.beginPath();
    pen.rect(0, 0, 256, 384);
    pen.clip();
    draw();
    pen.restore();
  };
  const fill = (ink) => { pen.fillStyle = ink; pen.fillRect(0, 0, 256, 512); };
  const dot = (x, y, r, ink) => { pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
  const hem = (ink) => { pen.fillStyle = ink; for (const y of [10, 372]) pen.fillRect(0, y, 256, 2); };
  plain('white', () => { fill('#EFE7D8'); hem('rgba(150,130,100,0.6)'); pen.strokeStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 24; k += 1) { pen.beginPath(); pen.arc(5 + k * 11, 362, 4, 0, TAU); pen.stroke(); } });
  plain('ticking', () => { fill('#E9DFC8'); for (let x = 6; x < 256; x += 32) { pen.fillStyle = '#35547A'; pen.fillRect(x, 0, 9, 512); pen.fillRect(x + 14, 0, 2, 512); pen.fillRect(x + 19, 0, 2, 512); } });
  plain('gingham', () => { fill('#F0E6D2'); pen.fillStyle = 'rgba(168,34,30,0.55)'; for (let x = 0; x < 256; x += 32) pen.fillRect(x, 0, 16, 512); for (let y = 0; y < 512; y += 32) pen.fillRect(0, y, 256, 16); });
  plain('sage', () => { fill('#7F9674'); hem('rgba(40,60,36,0.6)'); });
  plain('butter', () => { fill('#DDB868'); pen.fillStyle = 'rgba(255,244,206,0.6)'; for (let y = 12; y < 512; y += 44) pen.fillRect(0, y, 256, 8); });
  plain('indigo', () => { fill('#263C60'); for (let y = 14; y < 512; y += 30) for (let x = (y / 30) % 2 < 1 ? 10 : 25; x < 256; x += 30) { dot(x, y, 4.2, '#CCD6DE'); dot(x, y, 1.8, '#263C60'); } });
  plain('pinstripe', () => { fill('#46301F'); pen.fillStyle = 'rgba(128,158,196,0.8)'; for (let x = 8; x < 256; x += 20) pen.fillRect(x, 0, 2.4, 512); });
  plain('rose', () => { fill('#A95646'); for (const y of [30, 46, 60, 314, 330, 346]) { pen.fillStyle = '#EAD2B4'; pen.fillRect(0, y, 256, 8); } });
  plain('camel', () => { fill('#7E5C40'); pen.fillStyle = 'rgba(40,22,10,0.3)'; for (let y = 0; y < 512; y += 6) pen.fillRect((y % 12) * 2, y, 256, 2); });
  plain('moss', () => { fill('#525E3A'); pen.fillStyle = 'rgba(170,170,110,0.2)'; for (let k = 0; k < 900; k += 1) pen.fillRect(scatter(k) * 256, scatter(k + 99) * 512, 5, 2); });
  plain('paisley', () => {
    fill('#5A1E2C');
    for (let k = 0; k < 40; k += 1) {
      const [x, y] = [(k % 5) * 54 + (Math.floor(k / 5) % 2) * 27, Math.floor(k / 5) * 66 + 20];
      pen.save(); pen.translate(x, y); pen.rotate((k % 2) * 2.6 + 0.4);
      for (const [s, ink] of [[1, '#C89A4A'], [0.72, '#254A52'], [0.42, '#D8B878'], [0.18, '#7A2A2A']]) { pen.fillStyle = ink; pen.beginPath(); pen.moveTo(0, -26 * s); pen.bezierCurveTo(24 * s, -14 * s, 20 * s, 18 * s, 0, 18 * s); pen.bezierCurveTo(-20 * s, 18 * s, -18 * s, -8 * s, 0, -26 * s); pen.fill(); }
      pen.restore();
    }
  });
  plain('tartan', () => { fill('#7A2420'); for (const [ink, at, t] of [['rgba(20,52,44,0.62)', 0, 34], ['rgba(20,30,60,0.6)', 48, 20], ['rgba(232,196,90,0.75)', 78, 3], ['rgba(240,230,210,0.6)', 24, 2.5]]) { pen.fillStyle = ink; for (let x = at; x < 256; x += 85.33) pen.fillRect(x, 0, t, 512); for (let y = at; y < 512; y += 85.33) pen.fillRect(0, y, 256, t); } });
  plain('fairisle', () => {
    wool(0, 0, 256, 512, '#B99A6C', 7);
    ['#5A2A26', '#2E4A4A', '#D8C8A0', '#8A5A2A', '#3A3E5E'].forEach((ink, b) => { for (let r = 0; r < 2; r += 1) for (let x = 0; x < 256; x += 16) { const y = b * 52 + r * 260 + 16; pen.fillStyle = ink; for (const [dx, dy] of [[0, 0], [8, 6], [0, 12], [8, 18], [4, 9]]) pen.fillRect(x + dx, y + dy, 6, 5); } });
  });
  plain('wine', () => { fill('#4E1826'); const g = pen.createLinearGradient(0, 0, 256, 0); for (let k = 0; k <= 8; k += 1) g.addColorStop(k / 8, k % 2 ? 'rgba(150,60,80,0.35)' : 'rgba(20,4,10,0.3)'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 512); });
  plain('damask', () => {
    fill('#2C5A5C');
    pen.strokeStyle = '#C4A25A'; pen.lineWidth = 3;
    for (let k = 0; k < 18; k += 1) { const [x, y] = [(k % 3) * 86 + (Math.floor(k / 3) % 2) * 43 + 20, Math.floor(k / 3) * 88 + 30]; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(x, y + 34); pen.bezierCurveTo(x + s * 40, y + 14, x + s * 24, y - 26, x, y - 34); pen.stroke(); pen.beginPath(); pen.arc(x + s * 14, y + 4, 8, 0, TAU); pen.stroke(); } dot(x, y - 6, 5, '#C4A25A'); }
  });
  plain('red', () => { wool(0, 0, 256, 512, '#A02A20', 6); pen.fillStyle = '#D8CDB4'; });
  // Creases, shade and wear over them all.
  blotch(pen, ...CLOTH, 40, 'rgba(60,40,20,0.05)', 60, 220, 21);
  speck(pen, ...CLOTH, 5000, ['rgba(40,26,14,0.08)', 'rgba(255,250,236,0.1)'], 1.4, 21);
}

// The scarf: knitted bands of uneven widths in seven muddy colours, no two the same side by side.
export function scarf(pen, w, h) {
  const inks = ['#7A2230', '#C08A2E', '#6E6A5A', '#B0522A', '#5E6432', '#D0B07A', '#4E3048'];
  let y = 0;
  let last = -1;
  for (let k = 0; y < h; k += 1) {
    let ink = Math.floor(scatter(k * 3.3 + 2) * 7);
    if (ink === last) ink = (ink + 3) % 7;
    last = ink;
    const tall = 14 + Math.floor(scatter(k * 5.9 + 1) * 6) * 9;
    pen.fillStyle = inks[ink];
    pen.fillRect(0, y, w, tall);
    y += tall;
  }
  for (let j = 0; j < h; j += 5) for (let i = 0; i < w; i += 6) {
    pen.fillStyle = 'rgba(0,0,0,0.22)';
    pen.fillRect(i, j + ((i / 6) % 2) * 2, 1.6, 4);
    pen.fillStyle = 'rgba(255,240,210,0.13)';
    pen.fillRect(i + 3, j + ((i / 6) % 2) * 2, 1.4, 3);
  }
}

///////////////
// Letting it hang
///////////////

// A cloth of points [x, y] on its flat pattern, tied by links [i, j, how stiffly], held at `pins`
// (a point's index to where it is held). It starts lying in `start` and falls for `steps` thirtieths
// of a second, its links pulled true `rounds` times in each. Returns where each point comes to rest.
function settle(points, links, pins, { start, steps = 34, rounds = 5, damp = 0.93, blow = 0, seed = 1, aside = null }) {
  const n = points.length;
  const at = new Float32Array(n * 3);
  start.forEach((p, i) => at.set(p, i * 3));
  const was = at.slice();
  const m = links.length;
  const [from, to, rest, stiff] = [new Uint16Array(m), new Uint16Array(m), new Float32Array(m), new Float32Array(m)];
  links.forEach(([i, j, k], l) => { from[l] = i * 1; to[l] = j; rest[l] = Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]); stiff[l] = k * 0.5; });
  const held = new Uint8Array(n);
  pins.forEach((p, i) => { held[i] = 1; });
  const fall = 9.8 / 900;
  for (let s = 0; s < steps; s += 1) {
    for (let i = 0; i < n; i += 1) {
      if (held[i]) continue;
      const k = i * 3;
      const [x, y, z] = [at[k], at[k + 1], at[k + 2]];
      at[k] = x + (x - was[k]) * damp;
      at[k + 1] = y + (y - was[k + 1]) * damp - fall;
      at[k + 2] = z + (z - was[k + 2]) * damp + blow * Math.sin(points[i][0] * 9 + seed * 3 + s * 0.15) * (1 - s / steps);
      was[k] = x; was[k + 1] = y; was[k + 2] = z;
    }
    pins.forEach((p, i) => { const k = i * 3; const e = Math.min(1, (s + 1) / 8); for (let c = 0; c < 3; c += 1) at[k + c] = start[i][c] + (p[c] - start[i][c]) * e; });
    for (let r = 0; r < rounds; r += 1) for (let l = 0; l < m; l += 1) {
      const a = from[l] * 3;
      const b = to[l] * 3;
      const dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const ha = held[from[l]], hb = held[to[l]];
      if (ha && hb) continue;
      const k = ((d - rest[l]) / d) * stiff[l] * (ha || hb ? 2 : 1);
      if (!ha) { at[a] += dx * k; at[a + 1] += dy * k; at[a + 2] += dz * k; }
      if (!hb) { at[b] -= dx * k; at[b + 1] -= dy * k; at[b + 2] -= dz * k; }
    }
    if (aside) aside(at);
  }
  return at;
}
// The links of a grid of points numbered by id(i, j): along its threads, across them, and stiffly over two.
function woven(id, nu, nv, links, { shear = 0.45, bend = 0.12 } = {}) {
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
    if (i < nu) links.push([id(i, j), id(i + 1, j), 1]);
    if (j < nv) links.push([id(i, j), id(i, j + 1), 1]);
    if (i < nu && j < nv) links.push([id(i, j), id(i + 1, j + 1), shear], [id(i + 1, j), id(i, j + 1), shear]);
    if (i + 2 <= nu) links.push([id(i, j), id(i + 2, j), bend]);
    if (j + 2 <= nv) links.push([id(i, j), id(i, j + 2), bend]);
  }
}
const quads = (id, nu, nv, faces) => { for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) { const [a, b, c, d] = [id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)]; faces.push([a, c, b], [b, c, d]); } };

// The settled points as a shape: with `thick` (each point's half thickness) a front and a back joined
// where it is nothing, else one sheet seen from both sides. `hung` tells the shader how far below its
// line each point is, for its sway.
function shaped(at, faces, uvFront, { uvBack = null, thick = null, top = null }) {
  const n = at.length / 3;
  const sides = thick ? [1, -1] : [1];
  const lean = new Float32Array(n * 3);
  const face = (a, b, c, p, out, weld) => {
    const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) { const w = weld ? weld(i) : i; out[w * 3] += x; out[w * 3 + 1] += y; out[w * 3 + 2] += z; }
  };
  for (const [a, b, c] of faces) face(a, b, c, at, lean);
  for (let i = 0; i < n; i += 1) { const d = Math.hypot(lean[i * 3], lean[i * 3 + 1], lean[i * 3 + 2]) || 1; for (let c = 0; c < 3; c += 1) lean[i * 3 + c] /= d; }
  const all = new Float32Array(n * 3 * sides.length);
  sides.forEach((s, k) => { for (let i = 0; i < n * 3; i += 1) all[k * n * 3 + i] = at[i] + (thick ? s * thick[Math.floor(i / 3)] * lean[i] : 0); });
  const weld = thick ? (i) => (i >= n && thick[i - n] < 1e-4 ? i - n : i) : null;
  const out = new Float32Array(all.length);
  const tris = [];
  sides.forEach((s, k) => { for (const [a, b, c] of faces) { const t = s > 0 ? [a, b, c] : [a + k * n, c + k * n, b + k * n]; tris.push(t); face(...t, all, out, weld); } });
  const made = new THREE.BufferGeometry();
  const [position, normal, uv, hung] = [new Float32Array(tris.length * 9), new Float32Array(tris.length * 9), new Float32Array(tris.length * 6), new Float32Array(tris.length * 6)];
  let high = top;
  if (high === null) { high = -1e9; for (let i = 0; i < n; i += 1) high = Math.max(high, at[i * 3 + 1]); }
  tris.flat().forEach((i, k) => {
    const w = weld ? weld(i) : i;
    const d = Math.hypot(out[w * 3], out[w * 3 + 1], out[w * 3 + 2]) || 1;
    for (let c = 0; c < 3; c += 1) { position[k * 3 + c] = all[i * 3 + c]; normal[k * 3 + c] = out[w * 3 + c] / d; }
    uv.set((i >= n ? uvBack ?? uvFront : uvFront)(i % n), k * 2);
    hung[k * 2] = Math.max(0, high - all[i * 3 + 1]);
  });
  made.setAttribute('position', new THREE.BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  made.setAttribute('hung', new THREE.BufferAttribute(hung, 2));
  return made;
}
const dyed = (map, points) => (i) => map(...points[i]);

// A sheet `wide` by `long` pegged along its top at `pegs` places, nearer together than its cloth is wide
// (`slack` of its width), so it swags between them and falls in folds. Its line is at y = 0.
export function sheet(wide, long, { pegs = 5, slack = 0.84, nu = 26, nv = 14, seed = 1, sag = 0.03 } = {}) {
  const id = (i, j) => j * (nu + 1) + i;
  const [points, uv, start, links, faces, pins] = [[], [], [], [], [], new Map()];
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
    const [u, v] = [i / nu, j / nv];
    points.push([(u - 0.5) * wide, -v * long]);
    uv.push([u, v]);
    start.push([(u - 0.5) * wide * slack, -v * long * 0.98, 0.05 * Math.sin(u * TAU * (pegs - 1) + seed) + 0.03 * Math.sin(u * 17 + v * 2 + seed * 2)]);
  }
  for (let k = 0; k < pegs; k += 1) {
    const i = Math.round((k / (pegs - 1)) * nu);
    const u = i / nu;
    pins.set(id(i, 0), [(u - 0.5) * wide * slack + (k && k < pegs - 1 ? (scatter(seed + k) - 0.5) * 0.05 : 0), -sag * 4 * u * (1 - u), 0]);
  }
  woven(id, nu, nv, links);
  quads(id, nu, nv, faces);
  const at = settle(points, links, pins, { start, seed, blow: 0.0016 });
  return { geometry: (name) => shaped(at, faces, dyed(cloth(name), uv), { top: 0 }), pegs: [...pins.values()] };
}

// A cloth thrown over the line, `front` of it hanging before and the rest behind.
export function thrown(wide, long, { front = 0.55, nu = 16, nv = 18, seed = 1, gather = 0.9 } = {}) {
  const id = (i, j) => j * (nu + 1) + i;
  const [points, uv, start, links, faces, pins] = [[], [], [], [], [], new Map()];
  const over = Math.round(nv * front);
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
    const [u, v] = [i / nu, j / nv];
    points.push([(u - 0.5) * wide, -v * long]);
    uv.push([u, v]);
    const down = (Math.abs(j - over) / nv) * long;
    start.push([(u - 0.5) * wide * gather, -down, (j < over ? 1 : j > over ? -1 : 0) * (0.03 + down * 0.05) + 0.02 * Math.sin(u * 19 + seed)]);
    if (j === over) pins.set(id(i, j), [(u - 0.5) * wide * gather, 0.006 + 0.008 * Math.sin(u * 23 + seed), 0]);
  }
  woven(id, nu, nv, links);
  quads(id, nu, nv, faces);
  const aside = (at) => { for (let j = 0; j <= nv; j += 1) { if (j === over) continue; for (let i = 0; i <= nu; i += 1) { const k = id(i, j) * 3 + 2; at[k] = j < over ? Math.max(at[k], 0.014) : Math.min(at[k], -0.014); } } };
  const at = settle(points, links, pins, { start, seed, blow: 0.001, aside });
  return { geometry: (name) => shaped(at, faces, dyed(cloth(name), uv), { top: 0 }) };
}

// A garment with sleeves, cut flat: its body `wide` by `long`, its sleeves `arm` long, `deep` in the
// armhole and `cuff` at the wrist, set in at `angle` below level. `held`: 'pegs' by its two shoulders,
// 'hanger' along both, 'hem' upside down by its hem, as shirts are hung.
export function garment({ wide = 0.54, long = 0.68, arm = 0.56, deep = 0.21, cuff = 0.11, angle = 0.75, held = 'hanger', plump = 0.05, seed = 1, waist = 0.96, hem = 1.02 } = {}) {
  const [nu, nv, ns, nw] = [10, 9, 5, 3];
  const [points, uvF, uvB, thick, links, faces, sleeve] = [[], [], [], [], [], [], []];
  const id = (i, j) => j * (nu + 1) + i;
  const tall = (j) => (j <= nw ? (j / nw) * deep : deep + ((j - nw) / (nv - nw)) * (long - deep));
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
    const u = i / nu;
    const e = Math.abs(u * 2 - 1);
    const v = tall(j) / long;
    const w = wide * (v < 0.55 ? 1 + (waist - 1) * (v / 0.55) : waist + (hem - waist) * ((v - 0.55) / 0.45));
    const slope = (1 - v) ** 3 * (0.05 * e ** 1.3 + 0.05 * Math.max(0, 1 - e / 0.36) ** 1.2);     // shoulders fall away, the neck is cut out
    points.push([(u - 0.5) * w, -tall(j) - slope]);
    uvF.push([u * 0.5, v]);
    uvB.push([1 - u * 0.5, v]);
    thick.push(plump * Math.sin(Math.PI * u) ** 0.55 * (0.45 + 0.55 * Math.min(1, v * 3)) * (0.75 + 0.35 * v) + (i && i < nu ? 0.003 : 0));
  }
  woven(id, nu, nv, links, { bend: 0.2 });
  quads(id, nu, nv, faces);
  for (const s of [-1, 1]) {
    const root = Array.from({ length: nw + 1 }, (_, k) => id(s < 0 ? 0 : nu, k));
    const way = [s * Math.cos(angle), -Math.sin(angle)];
    const mid = points[root[Math.round(nw / 2)]];
    const wrist = [mid[0] + way[0] * arm, mid[1] + way[1] * arm];
    const base = points.length;
    const at = (i, k) => (i === 0 ? root[k] : base + (i - 1) * (nw + 1) + k);
    for (let i = 1; i <= ns; i += 1) for (let k = 0; k <= nw; k += 1) {
      const [a, w] = [i / ns, k / nw];
      const r = points[root[k]];
      const e = [wrist[0] + way[1] * s * (w - 0.5) * cuff, wrist[1] - way[0] * s * (w - 0.5) * cuff];
      points.push([r[0] + (e[0] - r[0]) * a, r[1] + (e[1] - r[1]) * a]);
      uvF.push([w * 0.5, a]);
      uvB.push([1 - w * 0.5, a]);
      thick.push(plump * 0.72 * (1 - 0.35 * a) * Math.sin(Math.PI * w) ** 0.6);
      sleeve[points.length - 1] = true;
    }
    woven((i, k) => at(i, k), ns, nw, links, { bend: 0.16 });
    const own = [];
    quads((i, k) => at(i, k), ns, nw, own);
    for (const [a, b, c] of own) faces.push(s > 0 ? [a, b, c] : [a, c, b]);
  }
  const turned = held === 'hem' ? -1 : 1;
  const start = points.map(([x, y], i) => [x * 0.98, (turned < 0 ? -long - y : y) * 0.99, 0.018 * Math.sin(x * 11 + seed * 2) * Math.cos(y * 5 + seed) + 0.004 * scatter(i + seed)]);
  const pins = new Map();
  const line = (i, j, y, z = 0) => pins.set(id(i, j), [points[id(i, j)][0] * 0.94, y, z]);
  if (held === 'hanger') for (let i = 1; i < nu; i += 1) { const e = Math.abs((i / nu) * 2 - 1); if (e > 0.2 && e < 0.92) line(i, 0, -0.07 - 0.075 * e, 0.004); }
  if (held === 'pegs') for (const i of [1, 2, nu - 2, nu - 1]) line(i, 0, -0.01);
  if (held === 'hem') for (const i of [1, Math.round(nu * 0.34), Math.round(nu * 0.67), nu - 1]) line(i, nv, -0.008);
  const at = settle(points, links, pins, { start, seed, blow: 0.0012, steps: 38 });
  const put = (body, sleeves, uv) => (i) => (sleeve[i] ? sleeves(...uv[i]) : body(...uv[i]));
  return {
    geometry: (name) => shaped(at, faces, put(bodyOf(name), sleeveOf(name), uvF), { uvBack: put(bodyOf(name), sleeveOf(name), uvB), thick, top: 0 }),
    pegs: [...pins.values()],
    held,
  };
}

// One leg, half a pair of trousers or one stocking's worth of tube: `wide` at its top, `foot` at its end.
export function legs({ wide = 0.27, foot = 0.2, long = 0.98, seed = 1, plump = 0.04 } = {}) {
  const [nu, nv] = [6, 10];
  const [points, uvF, uvB, thick, links, faces, start] = [[], [], [], [], [], [], []];
  const pins = new Map();
  for (const s of [-1, 1]) {
    const base = points.length;
    const id = (i, j) => base + j * (nu + 1) + i;
    for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) {
      const [u, v] = [i / nu, j / nv];
      const w = wide + (foot - wide) * Math.min(1, v * 1.2);
      const x = s * (wide * 0.47) + (u - 0.5) * w + s * v * 0.03;
      points.push([x, -v * long]);
      uvF.push([(s < 0 ? 0 : 0.25) + u * 0.25, v]);
      uvB.push([(s < 0 ? 1 : 0.75) - u * 0.25, v]);
      thick.push(plump * Math.sin(Math.PI * u) ** 0.6 * (0.5 + 0.5 * Math.min(1, v * 4)));
      start.push([x * 0.95, -v * long, 0.016 * Math.sin(u * 7 + v * 6 + seed + s) + s * 0.012]);
      if (j === 0 && (i === 0 || i === 3 || i === nu)) pins.set(id(i, 0), [x * 0.95, -0.008, s * 0.004]);
    }
    woven(id, nu, nv, links, { bend: 0.2 });
    quads(id, nu, nv, faces);
  }
  const at = settle(points, links, pins, { start, seed, blow: 0.0012 });
  return { geometry: (name) => shaped(at, faces, dyed((u, v) => bodyOf(name)(u, v), uvF), { uvBack: dyed((u, v) => bodyOf(name)(u, v), uvB), thick, top: 0 }), pegs: [...pins.values()] };
}

// A stocking hung by its top: a leg, a heel and a foot turned out to one side, a little full.
export function sock(name, { long = 0.34, wide = 0.095, side = 1, seed = 1 } = {}) {
  const [nu, nv] = [2, 7];
  const [at, uv, thick, faces] = [[], [], [], []];
  const id = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j <= nv; j += 1) {
    const v = j / nv;
    const turn = Math.max(0, (v - 0.55) / 0.45);
    const a = Math.min(1, turn * 1.6) * 1.15;
    const mid = [side * (0.15 * turn ** 1.3) + 0.008 * Math.sin(v * 5 + seed), -long * Math.min(v, 0.62 + (v - 0.62) * 0.35), 0.012 * Math.sin(v * 7 + seed)];
    const w = wide * (1 + 0.24 * Math.exp(-(((v - 0.62) / 0.12) ** 2)) - 0.3 * Math.max(0, v - 0.86) * 5);
    for (let i = 0; i <= nu; i += 1) {
      const u = i / nu - 0.5;
      at.push(mid[0] + Math.cos(a) * u * w, mid[1] + side * Math.sin(a) * u * w, mid[2] + 0.006 * Math.sin(u * 9 + v * 11 + seed));
      uv.push([(u + 0.5) * 0.4 + 0.1, v * 0.35]);
      thick.push(j === nv ? 0 : 0.02 * Math.sin(Math.PI * (i / nu)) ** 0.6);
    }
  }
  quads(id, nu, nv, faces);
  return shaped(new Float32Array(at), faces, dyed(cloth(name), uv), { thick, top: 0 });
}

// The long scarf: `way` is where it is laid over things, [x, y, z] each, and it swags between by
// `slack` and hangs loose from the last. Its uv run along it in lengths of its own picture.
export function longScarf(way, { wide = 0.21, slack = 1.18, tail = 1.1, seed = 3 } = {}) {
  const nu = 3;
  const step = 0.11;
  const [points, start, uv, links, faces, pins, holds] = [[], [], [], [], [], new Map(), []];
  const line = [];
  let head = tail * 0.55;
  for (let s = head; s > 1e-6; s -= step) line.push([way[0][0], way[0][1] - s, way[0][2] + 0.03]);
  way.forEach((a, k) => {
    holds.push(line.length);
    line.push(a);
    const b = way[k + 1];
    if (!b) return;
    const far = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.round((far * slack) / step);
    for (let i = 1; i < n; i += 1) { const u = i / n; line.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.5 * (slack - 1) * far * Math.sin(Math.PI * u) * 2, a[2] + (b[2] - a[2]) * u]); }
  });
  const end = way[way.length - 1];
  for (let s = step; s < tail; s += step) line.push([end[0], end[1] - s, end[2] + 0.03]);
  const id = (i, j) => j * (nu + 1) + i;
  line.forEach((p, j) => {
    const next = line[Math.min(line.length - 1, j + 1)];
    const prev = line[Math.max(0, j - 1)];
    const upright = Math.abs(next[1] - prev[1]) / (Math.hypot(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]) || 1);
    for (let i = 0; i <= nu; i += 1) {
      const u = i / nu - 0.5;
      points.push([u * wide, -j * step]);
      uv.push([i / nu, (j * step) / 1.7]);
      start.push([p[0] + u * wide * upright, p[1] - u * wide * 0.6 * (1 - upright), p[2] + u * wide * 0.7 * (1 - upright)]);
    }
  });
  holds.forEach((j, k) => { for (let i = 0; i <= nu; i += 1) pins.set(id(i, j), [way[k][0] + (i / nu - 0.5) * 0.03, way[k][1] + 0.012 * Math.sin(i * 2), way[k][2] + (i / nu - 0.5) * 0.09]); });
  woven(id, nu, line.length - 1, links, { bend: 0.25 });
  quads(id, nu, line.length - 1, faces);
  const at = settle(points, links, pins, { start, seed, blow: 0.0004, steps: 36 });
  return shaped(at, faces, (i) => uv[i], { top: way[0][1] });
}
