// The sick bay, behind its sonic door (kit.js has the room's coordinates): a ward from no one time. An
// iron bed under a window onto the moon with the Earth over it, a scanner that travels the bed on
// rails, a cabinet of coloured bottles, a screen that follows two hearts, a drug counter, a trolley.
import { THREE, std, basic, canvasTex, lighting, shadows, vista, heap, FLOOR_UP, FRONT } from './kit.js';
import { coral, gallifreyan, ring, disc } from '../../kit.js';
import { sheet, moulding, plump, crew, cover, drawWalnut, hash } from '../../props/bedroom-kit.js';
import { TAU, LOW, PAGE, skin, grey, gloss, tiles, plaster, walls, run, arch, swept, mirrored, daylight, clear, glowing, coralSkin, limbs, cloth, turned, bead, bar, ball, hoop, post, rosette, front as fascia, block } from './glazed.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const WINDOW = { w: 2.3, h: 1.66, sill: 1.36 };
const DADO = 1.28;
const BAND = 0.12;
const BED = { half: 0.47, long: 1.95, top: 0.62, head: 0.2 };   // head: how far its head stands from the back wall

///////////////
// Drawings
///////////////

// The Earth's face, point by point over its round: seas, land by its height and its latitude, ice at
// the poles, and weather drawn out along the winds.
function drawWorld(pen, ex, ey, r) {
  const n = 200;
  const own = document.createElement('canvas');
  own.width = own.height = n;
  const ink = own.getContext('2d');
  const image = ink.createImageData(n, n);
  const lattice = Float32Array.from({ length: 4096 }, (_, k) => hash(k * 1.37 + 5));
  const noise = (x, y, z) => { const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]; const [a, b, c] = [smooth(x - i), smooth(y - j), smooth(z - k)]; const at = (p, q, s) => lattice[(p & 15) | ((q & 15) << 4) | ((s & 15) << 8)]; return mix(mix(mix(at(i, j, k), at(i + 1, j, k), a), mix(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), a), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c); };
  const many = (x, y, z, o) => { let [sum, k] = [0, 0.5]; for (let q = 0; q < o; q += 1) { sum += k * noise(x, y, z); x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; z = z * 2.03 + 2.3; k *= 0.5; } return sum; };
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const [x, y] = [(i + 0.5) / (n / 2) - 1, 1 - (j + 0.5) / (n / 2)];
    const q = 1 - x * x - y * y;
    if (q < 0) continue;
    const z = Math.sqrt(q);
    const lat = Math.abs(y * 0.94 + z * 0.3);
    const land = many(x * 1.7 + 6.2, y * 1.7 + 4.4, z * 1.7 + 8.1, 5) - 0.485;
    const veer = many(x * 2.2 + 3, y * 2.2, z * 2.2, 2) * 3;
    const cloud = clamp((many(x * 2.6 + veer + 9, y * 5.6 + veer * 0.6, z * 2.6 + 2, 5) - 0.47) * 5.5);
    let c = land > 0 ? (lat > 0.62 ? [96, 104, 84] : lat > 0.3 ? [mix(66, 120, clamp(land * 7)), mix(98, 104, clamp(land * 7)), 52] : [mix(158, 122, clamp(land * 5)), mix(128, 92, clamp(land * 5)), 74]) : [mix(34, 12, clamp(-land * 9)), mix(104, 44, clamp(-land * 9)), mix(150, 108, clamp(-land * 9))];
    if (lat > 0.83 + 0.1 * (land + 0.1)) c = [236, 242, 246];
    const edge = 1 - 0.42 * (1 - z) ** 2;
    const at = (j * n + i) * 4;
    for (let k = 0; k < 3; k += 1) image.data[at + k] = mix(mix(c[k], 250, cloud * 0.94), [120, 176, 240][k], 0.5 * (1 - z) ** 2.2) * edge;
    image.data[at + 3] = 255 * clamp(q * 40);
  }
  ink.putImageData(image, 0, 0);
  pen.drawImage(own, ex - r, ey - r, 2 * r, 2 * r);
}

// The view: the moon's plain in hard sunlight, far hills, stars, and the Earth.
const HORIZON = 0.36;
function drawMoon(pen, w, h) {
  pen.fillStyle = '#020308';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) { const s = 0.5 + 1.5 * hash(k * 7.1) ** 5; pen.fillStyle = `hsla(${hash(k) > 0.5 ? 214 : 36},70%,${80 + 18 * hash(k * 3)}%,${0.3 + 0.7 * hash(k * 5.3)})`; pen.fillRect(hash(k * 1.7) * w, hash(k * 2.9) * h * 0.66, s, s); }
  // The Earth: seas, brown and green land, white weather, lit from the left.
  const [ex, ey, r] = [w * 0.47, h * 0.265, h * 0.21];
  const air = pen.createRadialGradient(ex, ey, r * 0.94, ex, ey, r * 1.3);
  air.addColorStop(0, 'rgba(120,190,255,0.75)');
  air.addColorStop(0.25, 'rgba(80,150,255,0.25)');
  air.addColorStop(1, 'rgba(60,120,255,0)');
  pen.fillStyle = air;
  disc(pen, ex, ey, r * 1.3);
  pen.save();
  pen.beginPath();
  pen.arc(ex, ey, r, 0, TAU);
  pen.clip();
  const sea = pen.createRadialGradient(ex - r * 0.4, ey - r * 0.3, 0, ex, ey, r * 1.1);
  sea.addColorStop(0, '#3C8AD8'); sea.addColorStop(0.6, '#1A55A8'); sea.addColorStop(1, '#0A2A68');
  pen.fillStyle = sea;
  pen.fillRect(ex - r, ey - r, 2 * r, 2 * r);
  if (!PAGE) for (const [cx, cy, s, k0] of [[-0.15, -0.35, 0.42, 1], [0.05, 0.25, 0.36, 2], [-0.62, 0.1, 0.24, 3], [0.55, -0.45, 0.4, 4], [0.5, 0.3, 0.2, 5]]) for (let k = 0; k < 46; k += 1) {
    const [a, d] = [hash(k * 3.1 + k0) * TAU, Math.sqrt(hash(k * 5.3 + k0)) * s];
    pen.fillStyle = `hsla(${[92, 74, 38, 30][k % 4]},${38}%,${28 + 18 * hash(k * 7 + k0)}%,0.55)`;
    pen.beginPath(); pen.ellipse(ex + (cx + Math.cos(a) * d * 0.8) * r, ey + (cy + Math.sin(a) * d) * r, r * (0.04 + 0.1 * hash(k * 9 + k0)), r * (0.03 + 0.06 * hash(k * 11 + k0)), hash(k) * 3, 0, TAU); pen.fill();
  }
  if (PAGE) drawWorld(pen, ex, ey, r);
  pen.lineCap = 'round';
  if (!PAGE) for (let k = 0; k < 90; k += 1) { const [x, y] = [ex + (hash(k * 2.3) * 2 - 1) * r, ey + (hash(k * 4.7) * 2 - 1) * r]; pen.strokeStyle = `rgba(255,255,255,${0.12 + 0.4 * hash(k * 6.1) ** 2})`; pen.lineWidth = r * (0.012 + 0.06 * hash(k * 8.9) ** 2); pen.beginPath(); pen.moveTo(x, y); pen.bezierCurveTo(x + r * 0.12, y - r * 0.09 * Math.sin(k), x + r * 0.22, y + r * 0.1 * Math.cos(k), x + r * (0.25 + 0.25 * hash(k)), y + r * 0.05 * Math.sin(k * 2)); pen.stroke(); }
  const night = pen.createRadialGradient(ex - r * 0.62, ey - r * 0.4, r * 0.5, ex - r * 0.62, ey - r * 0.4, r * 1.85);
  night.addColorStop(0, 'rgba(0,0,10,0)'); night.addColorStop(0.55, 'rgba(0,0,12,0.35)'); night.addColorStop(0.85, 'rgba(0,0,8,0.93)'); night.addColorStop(1, 'rgba(0,0,6,0.98)');
  pen.fillStyle = night;
  pen.fillRect(ex - r, ey - r, 2 * r, 2 * r);
  pen.restore();
  // The ground, from the horizon down: far hills, then the plain with its craters, larger as they come near.
  const hy = h * (1 - HORIZON);
  for (const [base, high, seed, dark, pale] of [[0, 0.075, 2, '#3A3C44', '#A6A8AE'], [0.008, 0.045, 7, '#2E3038', '#BEBDBC']]) for (let i = 0; i < w; i += 2) {
    const x = i / w;
    const y = (q) => high * h * Math.max(0, 0.45 * Math.sin(q * 9 + seed) + 0.3 * Math.sin(q * 21 + seed * 2) + 0.12 * Math.sin(q * 57 + seed) + 0.1);
    const slope = (y(x + 0.004) - y(x - 0.004)) / (h * 0.012);
    pen.fillStyle = slope > 0.06 ? pale : slope < -0.1 ? dark : '#74767E';
    pen.fillRect(i, hy + base * h - y(x), 2, y(x) + 4);
  }
  const ground = pen.createLinearGradient(0, hy, 0, h);
  ground.addColorStop(0, '#9A9A9E'); ground.addColorStop(0.2, '#77767A'); ground.addColorStop(1, '#403F44');
  pen.fillStyle = ground;
  pen.fillRect(0, hy + 0.006 * h, w, h);
  for (let k = 0; k < 520; k += 1) {
    const d = hash(k * 3.7) ** 2.1;
    const y = hy + 0.012 * h + d * (h - hy);
    const s = (0.8 + 34 * d * hash(k * 5.9) ** 2.2) * (w / 1024);
    const x = hash(k * 1.3) * w;
    pen.fillStyle = 'rgba(26,26,32,0.6)';
    pen.beginPath(); pen.ellipse(x, y, s, s * (0.16 + 0.16 * d), 0, 0, TAU); pen.fill();
    pen.strokeStyle = 'rgba(232,230,226,0.75)';
    pen.lineWidth = Math.max(0.6, s * 0.12);
    pen.beginPath(); pen.ellipse(x + s * 0.06, y + s * 0.05, s, s * (0.16 + 0.16 * d), 0, -0.9, 1.7); pen.stroke();
  }
  // The sky's edge is bare, as the window shows more of it than is drawn here.
  pen.fillStyle = '#020308';
  pen.fillRect(0, 0, w, 4);
  for (const x of [0, w - 4]) pen.fillRect(x, 0, 4, hy - 0.08 * h);
}

// What the window lets in: its lights between the glazing bars, black elsewhere.
function drawLights(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  const m = w / WINDOW.w;
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8FB8F0'); g.addColorStop(0.6, '#B8CCE8'); g.addColorStop(1, '#D8DAD8');
  pen.fillStyle = g;
  pen.beginPath();
  arch(WINDOW.w - 0.06, WINDOW.h - 0.03, 24).forEach(([x, y]) => pen.lineTo(w / 2 + x * m, h - y * m));
  pen.fill();
  pen.fillStyle = '#000000';
  for (const x of BARS) pen.fillRect(w / 2 + x * m - 0.03 * m, 0, 0.06 * m, h);
  pen.fillRect(0, h - SPRING * m - 0.03 * m, w, 0.06 * m);
}
const BARS = [-0.42, 0.42];
const SPRING = 0.52;

// Enamelled panels in a honeycomb, the ship's own figure, a round boss pressed in each.
function drawComb(pen, w, h, what) {
  const colour = what === 'colour';
  pen.fillStyle = colour ? '#CFC6AE' : grey(0.35);
  pen.fillRect(0, 0, w, h);
  const r = w / Math.sqrt(3) / 2;
  for (let row = -1; row < 5; row += 1) for (let col = -1; col < 4; col += 1) {
    const [x, y] = [(col + (row % 2 ? 0.5 : 0)) * (w / 2), row * r * 1.5 * (h / (r * 6))];
    const k = ((col + 2) % 2) + (((row + 4) % 4) * 2);
    const hex = (s) => { pen.beginPath(); for (let c = 0; c < 6; c += 1) { const a = Math.PI / 6 + (c * Math.PI) / 3; pen.lineTo(x + Math.cos(a) * r * s, y + Math.sin(a) * r * s * (h / (r * 6))); } pen.closePath(); pen.fill(); };
    if (colour) { pen.fillStyle = '#6A5E48'; hex(0.99); pen.fillStyle = `hsl(${42 + 8 * hash(k)},${24}%,${74 + 5 * hash(k * 3)}%)`; hex(0.95); const g = pen.createRadialGradient(x, y, 0, x, y, r * 0.5); g.addColorStop(0, 'rgba(255,250,230,0.5)'); g.addColorStop(0.8, 'rgba(255,250,230,0.1)'); g.addColorStop(0.9, 'rgba(90,76,50,0.45)'); g.addColorStop(1, 'rgba(90,76,50,0)'); pen.fillStyle = g; disc(pen, x, y, r * 0.5); }
    else { for (let s = 0; s < 6; s += 1) { pen.fillStyle = grey(0.4 + 0.08 * s); hex(0.98 - 0.02 * s); } const g = pen.createRadialGradient(x, y, 0, x, y, r * 0.52); g.addColorStop(0, grey(0.75)); g.addColorStop(0.72, grey(0.62)); g.addColorStop(0.84, grey(0.35)); g.addColorStop(0.94, grey(0.95)); g.addColorStop(1, grey(0.8)); pen.fillStyle = g; disc(pen, x, y, r * 0.52); }
  }
}

// The floor: squares of polished stone, sage and cream by turns, each veined its own way.
function drawSlabs(pen, w, h, what) {
  const n = 4;
  const s = w / n;
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const k = i + j * n;
    const dark = (i + j) % 2;
    if (what === 'height') { pen.fillStyle = grey(0.1); pen.fillRect(i * s, j * s, s, s); pen.fillStyle = grey(0.5 + 0.04 * hash(k)); pen.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); continue; }
    if (what === 'gloss') { pen.fillStyle = gloss(0.1 + 0.08 * hash(k * 3)); pen.fillRect(i * s, j * s, s, s); continue; }
    pen.save();
    pen.beginPath(); pen.rect(i * s, j * s, s, s); pen.clip();
    pen.fillStyle = dark ? `hsl(${150 + 12 * hash(k)},22%,${20 + 5 * hash(k * 3)}%)` : `hsl(${44 + 8 * hash(k)},26%,${70 + 7 * hash(k * 3)}%)`;
    pen.fillRect(i * s, j * s, s, s);
    for (let v = 0; v < 26; v += 1) {
      let [x, y, a] = [(i + hash(k * 7 + v)) * s, (j + hash(k * 11 + v * 3)) * s, hash(k * 5) * TAU + (hash(v * 3 + k) - 0.5)];
      pen.strokeStyle = dark ? `rgba(${v % 3 ? '150,190,165' : '14,30,24'},${0.06 + 0.24 * hash(v + k * 2)})` : `rgba(${v % 3 ? '120,116,96' : '255,252,240'},${0.06 + 0.24 * hash(v + k * 2)})`;
      pen.lineWidth = (0.5 + 5 * hash(v * 5 + k) ** 4) * (w / 1024);
      pen.beginPath();
      for (let q = 0; q < 12; q += 1) { pen.lineTo(x, y); a += (hash(v * 13 + q + k) - 0.5) * 0.9; x += Math.cos(a) * s * 0.08; y += Math.sin(a) * s * 0.08; }
      pen.stroke();
    }
    pen.restore();
    pen.strokeStyle = '#8A6A34';
    pen.lineWidth = 3 * (w / 1024);
    pen.strokeRect(i * s, j * s, s, s);
  }
  if (what === 'colour') for (let k = 0; k < 2600; k += 1) { pen.fillStyle = k % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,240,0.12)'; pen.fillRect(hash(k * 1.9) * w, hash(k * 2.9) * h, 2, 2); }
}

// The chart on the counter's wall: a chest opened on old linen, its ribs, its two hearts and the
// vessels between, with notes in the round hand.
function drawAnatomy(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, h * 0.62);
  g.addColorStop(0, '#EFE3C6'); g.addColorStop(0.75, '#DCC79C'); g.addColorStop(1, '#A88A58');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  const [x, y] = [w / 2, h * 0.42];
  const line = (ink, wide, path) => { pen.strokeStyle = ink; pen.lineWidth = wide * (w / 384); pen.lineCap = 'round'; pen.beginPath(); path(); pen.stroke(); };
  // The figure: head, neck, shoulders and the trunk down to the hips.
  const half = (s) => { pen.moveTo(x, h * 0.06); pen.bezierCurveTo(x + s * w * 0.12, h * 0.06, x + s * w * 0.11, h * 0.19, x + s * w * 0.055, h * 0.205); pen.lineTo(x + s * w * 0.06, h * 0.245); pen.bezierCurveTo(x + s * w * 0.2, h * 0.265, x + s * w * 0.3, h * 0.27, x + s * w * 0.33, h * 0.36); pen.lineTo(x + s * w * 0.37, h * 0.6); pen.moveTo(x + s * w * 0.255, h * 0.4); pen.bezierCurveTo(x + s * w * 0.25, h * 0.52, x + s * w * 0.18, h * 0.6, x + s * w * 0.23, h * 0.74); };
  for (const s of [-1, 1]) { line('rgba(70,40,24,0.9)', 3, () => half(s)); line('rgba(190,120,80,0.25)', 11, () => half(s)); }
  // The collar bones, the breastbone and nine pairs of ribs.
  for (const s of [-1, 1]) line('rgba(110,80,50,0.8)', 4, () => { pen.moveTo(x + s * w * 0.02, h * 0.285); pen.quadraticCurveTo(x + s * w * 0.12, h * 0.265, x + s * w * 0.23, h * 0.29); });
  line('rgba(120,92,60,0.7)', 7, () => { pen.moveTo(x, h * 0.29); pen.lineTo(x, h * 0.5); });
  for (let k = 0; k < 9; k += 1) for (const s of [-1, 1]) line(`rgba(120,92,60,${0.62 - k * 0.03})`, 3.4, () => { const t = h * (0.3 + k * 0.03); const wide = w * (0.13 + 0.09 * Math.sin((k / 9) * 2.4)); pen.moveTo(x + s * w * 0.015, t + h * 0.012); pen.bezierCurveTo(x + s * wide * 0.8, t - h * 0.02, x + s * wide * 1.25, t + h * 0.02, x + s * wide, t + h * 0.052); });
  // The vessels, a red and a blue, from each heart up to the neck, across, and down.
  const hearts = [[-0.105, 0.4], [0.105, 0.4]];
  for (const [i, ink] of [[0, '#A81E1A'], [1, '#2A4A8A']]) for (const [hx, hy] of hearts) {
    const [px, py] = [x + hx * w + (i ? 7 : -5), h * hy];
    line(ink, 5, () => { pen.moveTo(px, py - h * 0.03); pen.bezierCurveTo(px, h * 0.31, x + (i ? 6 : -6), h * 0.35, x + (i ? 6 : -6), h * 0.21); });
    line(ink, 3.4, () => { pen.moveTo(px, py - h * 0.035); pen.bezierCurveTo(px, h * 0.29, px + Math.sign(hx) * w * 0.1, h * 0.29, x + Math.sign(hx) * w * 0.32, h * 0.42); pen.lineTo(x + Math.sign(hx) * w * 0.35, h * 0.58); });
    line(ink, 4, () => { pen.moveTo(px, py + h * 0.03); pen.bezierCurveTo(px, h * 0.52, x + (i ? 5 : -5), h * 0.5, x + (i ? 5 : -5), h * 0.62); pen.lineTo(x + Math.sign(hx) * w * 0.1 + i * 5, h * 0.75); });
  }
  for (const [hx, hy] of hearts) {
    const [px, py, s] = [x + hx * w, h * hy, h * 0.052];
    const m = Math.sign(hx);
    pen.save();
    pen.translate(px, py);
    pen.rotate(-m * 0.3);
    const red = pen.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s * 1.3);
    red.addColorStop(0, '#EA6A50'); red.addColorStop(0.5, '#B8241C'); red.addColorStop(1, '#5A0E10');
    pen.fillStyle = red;
    pen.beginPath(); pen.moveTo(0, s * 1.1); pen.bezierCurveTo(-s * 1.4, s * 0.1, -s * 0.9, -s * 1.1, 0, -s * 0.5); pen.bezierCurveTo(s * 0.9, -s * 1.1, s * 1.4, s * 0.1, 0, s * 1.1); pen.fill();
    pen.strokeStyle = 'rgba(60,8,8,0.9)'; pen.lineWidth = 1.5; pen.stroke();
    pen.strokeStyle = 'rgba(255,190,160,0.6)'; pen.beginPath(); pen.moveTo(-s * 0.1, -s * 0.4); pen.quadraticCurveTo(-s * 0.4, s * 0.2, 0, s * 0.8); pen.stroke();
    pen.restore();
    line('rgba(60,34,20,0.7)', 1.2, () => { pen.moveTo(px + m * s * 0.8, py + s * 0.2); pen.lineTo(x + m * w * 0.4, py + h * 0.02); });
    gallifreyan(pen, x + m * w * 0.42, py + h * 0.02, w * 0.045, 'rgba(120,34,20,0.9)', m > 0 ? 3 : 6);
  }
  for (const [px, py, r, k] of [[0.12, 0.12, 0.075, 2], [0.88, 0.13, 0.06, 5], [0.5, 0.875, 0.1, 7], [0.15, 0.85, 0.055, 9], [0.85, 0.85, 0.055, 4]]) gallifreyan(pen, w * px, h * py, w * r, 'rgba(70,40,24,0.85)', k);
  pen.strokeStyle = 'rgba(70,40,24,0.75)';
  pen.lineWidth = 2.4;
  pen.strokeRect(w * 0.03, h * 0.02, w * 0.94, h * 0.96);
}

// The sight chart: rounds of writing, smaller row by row.
function drawSight(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.6);
  g.addColorStop(0, '#FFFBEA'); g.addColorStop(1, '#E8D8A8');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  let y = h * 0.2;
  [1, 2, 3, 4, 5, 6].forEach((many, row) => { const r = w * [0.24, 0.135, 0.09, 0.062, 0.045, 0.033][row]; for (let i = 0; i < many; i += 1) for (const o of [0, 1, 2]) gallifreyan(pen, w * (0.5 + (i - (many - 1) / 2) * (0.76 / Math.max(3.1, many))) + (o % 2) * 1.2, y + (o > 1 ? 1.2 : 0), r, '#17120E', row * 3 + i + 1); y += r + w * [0, 0.2, 0.14, 0.105, 0.08, 0.06][Math.min(5, row + 1)] + w * 0.012; });
  pen.fillStyle = '#B02A1C';
  pen.fillRect(w * 0.12, h * 0.955, w * 0.76, h * 0.008);
}

// Ticking: cream drill with narrow blue lines in pairs.
function drawTicking(pen, w, h) {
  pen.fillStyle = '#E8DEC8';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 8; k += 1) { pen.fillStyle = '#3A5478'; pen.fillRect((k + 0.2) * (w / 8), 0, w / 70, h); pen.fillRect((k + 0.42) * (w / 8), 0, w / 140, h); }
}

// Red wool, felted, with two cream bands near an end.
function drawWool(pen, w, h, what) {
  pen.fillStyle = what === 'colour' ? '#74201A' : grey(0.45);
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') for (const [x, t] of [[0.72, 0.07], [0.84, 0.03]]) { pen.fillStyle = '#E8D8B4'; pen.fillRect(w * x, 0, w * t, h); }
  for (let k = 0; k < 1500; k += 1) { pen.strokeStyle = what === 'colour' ? (k % 2 ? 'rgba(255,200,170,0.09)' : 'rgba(30,0,0,0.13)') : k % 2 ? 'rgba(220,220,220,0.35)' : 'rgba(30,30,30,0.35)'; pen.lineWidth = 1; const [x, y, a] = [hash(k * 1.9) * w, hash(k * 2.9) * h, hash(k) * TAU]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); pen.stroke(); }
}

///////////////
// The screen
///////////////

// Two hearts, a beat apart, run across a green tube behind their own writing point.
const screenMaterial = () => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float time; varying vec2 vAt;
    float bump(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
    float beat(float t) { float p = fract(t); return 0.12 * bump(p, 0.2, 0.03) - 0.16 * bump(p, 0.285, 0.011) + 1.0 * bump(p, 0.31, 0.013) - 0.3 * bump(p, 0.34, 0.013) + 0.24 * bump(p, 0.52, 0.045); }
    float trace(vec2 q, float base, float shift, float high) {
      float t = q.x * 2.4 + shift;
      float y = base + high * beat(t);
      float s = high * (beat(t + 0.004) - beat(t - 0.004)) / 0.008 * 2.4;
      return abs(q.y - y) / sqrt(1.0 + s * s * 0.45);
    }
    void main() {
      vec2 c = (vAt - 0.5) * 2.0;
      c *= 1.0 + 0.05 * dot(c, c);
      vec2 q = c * 0.5 + 0.5;
      float head = fract(time * 0.22);
      float turn = floor(time * 0.22) - step(head, q.x);
      float age = fract(head - q.x);
      float seen = smoothstep(0.0, 0.05, 1.0 - age) * exp(-age * 1.5);
      vec3 got = vec3(0.004, 0.03, 0.026);
      vec2 g = abs(fract(q * vec2(16.0, 10.0)) - 0.5);
      got += vec3(0.01, 0.1, 0.075) * smoothstep(0.47, 0.5, max(g.x, g.y));
      float a = trace(q, 0.63, turn * 0.37, 0.24);
      float b = trace(q, 0.24, turn * 0.37 + 0.45, 0.2);
      got += vec3(0.25, 1.5, 0.75) * (smoothstep(0.012, 0.003, a) + 0.3 * exp(-a * 42.0)) * seen;
      got += vec3(1.6, 0.85, 0.2) * (smoothstep(0.012, 0.003, b) + 0.3 * exp(-b * 42.0)) * seen;
      got += vec3(0.5, 1.3, 0.9) * exp(-abs(q.x - head) * 160.0) * 0.4;
      vec2 r = (q - vec2(0.9, 0.88)) * vec2(1.6, 1.0);
      float p = 0.045 + 0.012 * beat(time * 1.1);
      got += vec3(1.5, 0.35, 0.2) * smoothstep(0.008, 0.0, abs(length(r) - p));
      got += vec3(1.5, 0.35, 0.2) * smoothstep(0.008, 0.0, abs(length(r - vec2(0.0, -0.13)) - 0.045 - 0.012 * beat(time * 1.1 + 0.45)));
      got *= 0.86 + 0.14 * sin(vAt.y * 520.0);
      got *= 1.0 - 0.5 * dot(c, c) * 0.5;
      got += vec3(0.05, 0.07, 0.07) * smoothstep(0.7, 0.0, length(c - vec2(-0.55, 0.6)));
      gl_FragColor = vec4(got * 1.5, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

///////////////
// Bottles
///////////////

// Eight shapes of bottle, each its outline [share of its width, share of its height] and how high it may be filled.
const SHAPES = [
  { r: 0.38, fill: 0.5, p: [[0.94, 0], [1, 0.05], [0.3, 0.62], [0.26, 0.9], [0.36, 0.95]] },                            // a cone
  { r: 0.42, fill: 0.5, p: [[0.45, 0], [0.92, 0.14], [0.98, 0.34], [0.26, 0.62], [0.24, 0.92], [0.34, 0.97]] },         // a round flask
  { r: 0.22, fill: 0.7, p: [[0.96, 0], [1, 0.74], [0.45, 0.86], [0.62, 0.9], [0.62, 0.98]] },                           // a tall jar
  { r: 0.36, fill: 0.5, p: [[0.96, 0], [1, 0.58], [0.38, 0.7], [0.34, 0.9], [0.5, 0.96]] },                             // a shouldered bottle
  { r: 0.36, fill: 0.36, p: [[0.7, 0], [1, 0.14], [0.42, 0.44], [0.66, 0.56], [0.24, 0.76], [0.22, 0.93], [0.34, 0.97]] }, // a gourd
  { r: 0.46, fill: 0.66, p: [[0.92, 0], [1, 0.74], [0.86, 0.82], [0.92, 0.9]] },                                        // a wide jar
  { r: 0.32, fill: 0.45, sides: 4, p: [[0.94, 0], [1, 0.52], [0.34, 0.66], [0.3, 0.9], [0.5, 0.97]] },                  // four-square
  { r: 0.34, fill: 0.5, p: [[0.6, 0], [0.18, 0.08], [0.8, 0.24], [1, 0.4], [0.24, 0.72], [0.22, 0.92], [0.4, 0.96]] },   // on a foot
];
const LIQUIDS = ['#0C8A6A', '#D85A08', '#A80E24', '#1C44C8', '#D8A408', '#6A1CA8', '#1E9A2C', '#C81E68', '#0A80B0', '#8A2E08'];

export function build(ctx) {
  const { room, half, deep, tall, mats } = ctx;
  room.userData.closet = true;
  const back = -deep;
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  const { w: dw, t: dt } = ctx.c;
  const headZ = back + BED.head;
  const footZ = headZ + BED.long;

  ///////////////
  // Light
  ///////////////
  const light = lighting(ctx, {
    sky: '#34393A', bounce: '#34301F',
    lamps: [
      { at: [0.62, 1.98, footZ - 0.85], color: '#FFE4BC', power: 1.75, reach: 1.4 },      // the lamp over the bed
      { at: [0, 2.2, back + 0.45], color: '#86ACF4', power: 1.15, reach: 1.7 },            // the window
      { at: [0, tall - 0.35, -2.0], color: '#FFD8A4', power: 0.8, reach: 1.7 },           // the great roundel overhead
      { at: [0, 0.95, footZ - 0.9], color: '#48E8D8', power: 0.9, reach: 0.42 },          // the scanner, wherever it is
    ],
  });
  const lights = canvasTex(LOW ? 64 : 256, LOW ? 48 : 184, drawLights);
  const day = daylight(ctx, { map: lights, low: [-WINDOW.w / 2, WINDOW.sill], size: [WINDOW.w, WINDOW.h], way: [0.3, 0.72, -1], sun: 2.6, shine: 0.9, soft: 1.6 });
  const seen = mirrored(ctx, (x, y, z) => {
    const k = 0.5 + 0.5 * y;
    const got = [mix(0.06, 0.24, k), mix(0.07, 0.24, k), mix(0.06, 0.2, k)];
    const add = (d, tint) => { for (let i = 0; i < 3; i += 1) got[i] += d * tint[i]; };
    if (z < 0) { const [u, v] = [x / -z, y / -z]; if (Math.abs(u) < 0.42 && v > -0.05 && v < 0.5 - 0.5 * u * u && Math.abs(Math.abs(u) - 0.16) > 0.012) add(1, [0.9, 1.3, 2.1]); }
    const d = (lx, ly, lz) => 1 - (x * lx + y * ly + z * lz) / Math.hypot(lx, ly, lz);
    add(7 * Math.exp(-Math.max(0, d(0.3, 0.9, 0.15)) / 0.03), [1, 0.8, 0.52]);
    add(6 * Math.exp(-Math.max(0, d(0.4, 0.45, -0.8)) / 0.015), [1, 0.86, 0.62]);
    if (Math.abs(y - 0.3) < 0.07 && Math.abs(x) > 0.4 && Math.sin(Math.atan2(x, z) * 13) > 0.4) add(1, [1.4, 0.85, 0.38]);
    return got;
  });
  const own = (material, shines = 0) => {
    if (shines && seen) { material.envMap = seen; material.envMapIntensity = shines; }
    return day(light(material));
  };
  const plain = (color, rough, metal = 0, shines = 0, side = THREE.FrontSide) => own(std(color, { rough, metal: LOW ? metal * 0.4 : metal, flat: false, side }), shines);
  const lit = (color, power = 1) => basic(new THREE.Color(color).multiplyScalar(power), { toneMapped: true });

  const m = {
    slabs: own(skin(drawSlabs, { size: [896, 896], relief: [256, 256], sheen: [64, 64], per: [1.6, 1.6], strength: 1.2, bump: 0.5 }), 0.45),
    tile: own(skin(tiles({ cols: 8, rows: 8, grout: '#5E6E62', craze: 5, bevel: 0.1, ink: (k) => [138 + 16 * hash(k * 1.7), 20 + 10 * hash(k * 2.9), 58 + 11 * hash(k * 4.3)] }), { size: [576, 576], relief: [384, 384], per: [1.04, 1.04], rough: 0.12, strength: 3, bump: 0.7 }), 0.45),
    dark: own(skin(tiles({ cols: 6, rows: 1, grout: '#0E1A14', craze: 5, bevel: 0.2, ink: (k) => [152 + 14 * hash(k * 1.7), 52, 15 + 6 * hash(k * 4.3)] }), { size: [512, 86], relief: [512, 86], per: [0.72, BAND], rough: 0.1, strength: 3 }), 0.6),
    cream: own(skin(plaster('#F1EFD8', '255,255,240', '120,116,84', 2200, 0.06), { size: [384, 384], relief: [256, 256], per: [1.7, 1.7], rough: 0.72, strength: 0.8 })),
    comb: own(skin(drawComb, { size: [320, 554], relief: [256, 443], per: [1.1, 1.905], rough: 0.32, strength: 3 }), 0.35),
    brass: plain('#D0A050', 0.22, 0.92, 1.1),
    old: plain('#8A6230', 0.38, 0.85, 0.9),
    steel: plain('#C8CED0', 0.18, 0.95, 1.1),
    iron: plain('#EDE6D4', 0.18, 0, 0.5),
    enamel: plain('#F0EBDD', 0.12, 0, 0.5, THREE.DoubleSide),
    green: plain('#3E6A54', 0.16, 0, 0.5),
    marble: plain('#E4DED0', 0.14, 0, 0.45),
    walnut: own(skin(drawWalnut, { size: [256, 256], per: [0.7, 0.7], rough: 0.3, strength: 1.2, bump: 0.5 }), 0.4),
    linen: own(skin(cloth('#F6F3EA'), { size: [192, 192], relief: [192, 192], per: [0.6, 0.6], rough: 0.9, strength: 1.6, side: THREE.DoubleSide })),
    pillow: own(skin(cloth('#F8F5EC', [['#7AA08C', 1, 0.012, 0.05], ['#7AA08C', 1, 0.012, 0.938]]), { size: [128, 128], per: [1, 1], rough: 0.9, strength: 1.6 })),
    spread: own(skin(cloth('#9CC0AC', [['#F2EDDC', 6, 0.02]]), { size: [192, 192], relief: [192, 192], per: [0.6, 0.6], rough: 0.88, strength: 1.4, side: THREE.DoubleSide })),
    curtain: own(skin(cloth('#EFEBDC', [['#86B09A', 5, 0.05], ['#86B09A', 5, 0.012, 0.4]]), { size: [192, 64], per: [0.6, 0.6], rough: 0.88, strength: 0, side: THREE.DoubleSide })),
    ticking: own(skin(drawTicking, { size: [128, 32], per: [0.4, 0.4], rough: 0.9, strength: 0 })),
    wool: own(skin(drawWool, { size: [192, 192], relief: [128, 128], per: [1, 1], rough: 0.97, strength: 2, side: THREE.DoubleSide })),
    glass: own(clear(std('#A4C4BE', { rough: 0.05, flat: false, opacity: 0.3 })), 0.9),
    pane: own(clear(std('#A8C0BC', { rough: 0.04, flat: false, opacity: 0.05 })), 0.6),
    liquid: own(glowing(Object.assign(std('#FFFFFF', { rough: 0.1, flat: false }), { vertexColors: true }), 0.4), 0.4),
    cork: plain('#A87C4C', 0.9),
    rubber: plain('#1C1A1A', 0.5, 0, 0.2),
    hose: plain('#7A2A1C', 0.5, 0, 0.2),
  };
  const pile = crew(room);
  const under = shadows(room);
  const flat = (w, h) => { const p = new THREE.PlaneGeometry(w, h); const uv = p.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return p; };

  ///////////////
  // The shell
  ///////////////
  pile.put(m.slabs, flat(half * 2, long), [0, FLOOR_UP, mid], [-Math.PI / 2, 0, 0]);
  pile.put(m.slabs, flat(dw, FRONT), [0, FLOOR_UP, -FRONT / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.comb, flat(half * 2, long), [0, tall, mid], [Math.PI / 2, 0, 0]);
  walls(ctx, pile, m.tile, 0, DADO);
  walls(ctx, pile, m.dark, DADO, DADO + BAND);
  walls(ctx, pile, m.cream, DADO + BAND, tall);
  for (const s of [-1, 1]) {
    pile.put(m.tile, flat(FRONT, DADO), [(s * dw) / 2, DADO / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
    pile.put(m.cream, flat(FRONT, dt - DADO), [(s * dw) / 2, (dt + DADO) / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
  }
  pile.put(m.cream, flat(dw, FRONT), [0, dt, -FRONT / 2], [Math.PI / 2, 0, 0]);
  run(ctx, pile, m.green, 0, [[0.03, 0], [0.03, 0.11], [0.022, 0.135], [0.008, 0.16], [0, 0.16]], moulding);
  run(ctx, pile, m.brass, DADO + BAND, [[0, -0.012], [0.016, -0.01], [0.026, 0], [0.016, 0.01], [0, 0.012]], moulding);
  run(ctx, pile, m.green, DADO, [[0, -0.02], [0.014, -0.016], [0.02, 0], [0.014, 0.012], [0, 0.016]], moulding);
  run(ctx, pile, m.brass, tall, [[0, -0.14], [0.02, -0.13], [0.03, -0.09], [0.07, -0.04], [0.12, -0.022], [0.13, 0]], moulding);
  pile.put(m.old, swept([[-dw / 2, 0], [-dw / 2, dt], [dw / 2, dt], [dw / 2, 0]], [[-0.005, 0], [-0.005, 0.03], [0.05, 0.035], [0.075, 0.02], [0.08, 0]]), [0, 0, -FRONT], [0, Math.PI, 0]);
  // A round of the ship's writing let into the floor in brass, where one stands on coming in.
  const inlay = own(std('#E0B060', { rough: 0.25, metal: LOW ? 0.3 : 0.9, flat: false, opacity: 1 }), 1);
  inlay.map = canvasTex(LOW ? 256 : 512, LOW ? 256 : 512, (pen, w, h) => { pen.clearRect(0, 0, w, h); gallifreyan(pen, w / 2, h / 2, w * 0.4, '#FFFFFF', 4); pen.lineWidth = w * 0.012; ring(pen, w / 2, h / 2, w * 0.48); for (let k = 0; k < 60; k += 1) { const a = (k / 60) * TAU; pen.lineWidth = k % 5 ? 1.5 : 4; pen.beginPath(); pen.moveTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * w * 0.44); pen.lineTo(w / 2 + Math.cos(a) * w * 0.475, h / 2 + Math.sin(a) * w * 0.475); pen.stroke(); } });
  inlay.depthWrite = false;
  const sealed = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2), inlay);
  sealed.position.set(0, FLOOR_UP + 0.002, -2.15);
  room.add(sealed);

  // The ship's roundels in the walls over the tiles, a honeycomb with some left out.
  const fins = light(mats.fins.clone());
  fins.emissiveIntensity = 0.7;
  const rounds = heap(room);
  const rose = rosette(0.27, 0.03);
  const place = (x, y, z, turn) => { rounds.put(fins, rose.frame, [x, y, z], [0, turn, 0]); rounds.put(mats.lens, rose.lens, [x, y, z], [0, turn, 0]); };
  for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) {
    const z = -FRONT - 0.45 - i * 0.72;
    place(s * (half - 0.002), i % 2 ? 2.52 : 2.86, z, (-s * Math.PI) / 2);
    if (i === 2) place(s * (half - 0.002), 2.18, z, (-s * Math.PI) / 2);
  }
  for (const [k, x] of [-1.95, -1.17, -0.39, 0.39, 1.17, 1.95].entries()) place(x, k % 2 ? 2.62 : 2.9, -FRONT - 0.002, Math.PI);
  for (const s of [-1, 1]) { place(s * 1.62, 2.86, back + 0.002, 0); }
  rounds.done();

  const bone = own(coralSkin(mats));
  for (const [sx, sz, seed] of [[-1, -1, 2], [1, -1, 5], [-1, 1, 8], [1, 1, 11]]) limbs(coral, room, bone, { half, tall, x: sx, z: sz < 0 ? back : -FRONT, sz, seed });

  // The great roundel overhead, a shallow glass bowl in a brass ring.
  const bowl = std('#E8C890', { rough: 0.25, flat: false, emissive: '#FFFFFF', ei: 1.3 });
  bowl.emissiveMap = canvasTex(256, 256, (pen, w) => { const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#FFF2D0'); g.addColorStop(0.4, '#FFD898'); g.addColorStop(0.85, '#D88A3C'); g.addColorStop(1, '#6A3A14'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); gallifreyan(pen, w / 2, w / 2, w * 0.42, 'rgba(150,80,30,0.55)', 6); });
  own(bowl, 0.3);
  const dish = sheet(LOW ? 16 : 24, 3, (u, v) => { const a = u * TAU; const r = 0.46 * v; return [Math.cos(a) * r, -0.13 * (1 - v * v), -Math.sin(a) * r]; }, (u, v) => [0.5 + 0.5 * v * Math.cos(u * TAU), 0.5 + 0.5 * v * Math.sin(u * TAU)], true);
  pile.put(bowl, dish, [0, tall - 0.045, -2.0]);
  pile.put(m.brass, turned([[0.6, 0], [0.6, -0.015], [0.56, -0.035], [0.52, -0.04], [0.5, -0.07], [0.46, -0.075], [0.445, -0.04]].reverse(), LOW ? 20 : 40), [0, tall, -2.0]);
  for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; pile.put(m.brass, ball(0.02), [Math.cos(a) * 0.55, tall - 0.036, -2.0 + Math.sin(a) * 0.55]); }

  ///////////////
  // The window
  ///////////////
  const outline = arch(WINDOW.w, WINDOW.h, LOW ? 14 : 20);
  // The head is a flat arch: its curve drawn down to the height there is.
  const headY = (x) => WINDOW.h - (WINDOW.w / 2 - Math.sqrt(Math.max(0, (WINDOW.w / 2) ** 2 - x * x)));
  const view = vista(1, 1, canvasTex(LOW ? 512 : 1024, LOW ? 256 : 512, drawMoon), { beyond: 30, size: [28, 14], at: [0, 1.7 - WINDOW.sill + (0.5 - HORIZON) * 14], tint: '#F4F8FF' });
  view.geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 1);
  view.position.set(0, WINDOW.sill, back + 0.012);
  room.add(view);
  const casing = [[-0.05, 0.012], [-0.05, 0.05], [-0.01, 0.074], [0.012, 0.1], [0.05, 0.115], [0.09, 0.095], [0.102, 0.056], [0.14, 0.045], [0.14, 0]];
  pile.put(m.brass, swept(outline, casing), [0, WINDOW.sill, back]);
  for (const x of BARS) pile.put(m.brass, bar([[x, 0, 0.03], [x, headY(x), 0.03]], 0.02, 1, 8), [0, WINDOW.sill, back]);
  pile.put(m.brass, bar([[-WINDOW.w / 2, SPRING, 0.03], [WINDOW.w / 2, SPRING, 0.03]], 0.016, 1, 8), [0, WINDOW.sill, back]);
  for (const x of BARS) pile.put(m.brass, ball(0.036), [x, WINDOW.sill + SPRING, back + 0.034]);
  pile.put(m.marble, block(WINDOW.w + 0.44, 0.045, 0.2, 0.012), [0, WINDOW.sill - 0.02, back + 0.1]);

  ///////////////
  // The bed
  ///////////////
  const at = (x, y, z) => [x, y, headZ + z];
  for (const [z, high, low] of [[0, 1.26, 0.72], [BED.long, 0.98, 0.7]]) {
    for (const s of [-1, 1]) {
      const x = s * (BED.half + 0.02);
      pile.put(m.iron, turned([[0.02, 0.07], [0.02, 0.24], ...bead(0.021, 0.25, 0.04, 0.012), ...bead(0.021, high - 0.13, 0.035, 0.012), [0.017, high]], 7), at(x, 0, z));
      pile.put(m.brass, ball(0.036), at(x, high + 0.03, z));
      pile.put(m.brass, post(0.024, 0.02, 0.018), at(x, high + 0.001, z));
      pile.put(m.rubber, post(0.034, 0.034, 0.022), at(x, 0.034, z), [0, 0.5, Math.PI / 2, 'YXZ']);
      pile.put(m.brass, bar([[0, 0.034, 0.012], [0.004, 0.06, 0.016], [0, 0.078, 0]], 0.007, 5, 5), at(x + 0.016, 0, z));
    }
    // The arched top rail, the lower rail and the spindles between, brass-collared.
    const crown = (x) => high - 0.09 + 0.16 * (1 - (x / BED.half) ** 2) * (z ? 0.6 : 1);
    pile.put(m.iron, bar(Array.from({ length: 9 }, (_, i) => { const x = mix(-BED.half - 0.02, BED.half + 0.02, i / 8); return [x, crown(clamp(x, -BED.half, BED.half)), 0]; }), 0.015, 18, 8), at(0, 0, z));
    pile.put(m.iron, bar([[-BED.half - 0.02, low, 0], [BED.half + 0.02, low, 0]], 0.012, 1, 7), at(0, 0, z));
    for (let k = 0; k < 7; k += 1) { const x = (k - 3) * 0.125; pile.put(m.iron, bar([[x, low, 0], [x, crown(x), 0]], 0.0075, 1, 6), at(0, 0, z)); pile.put(m.brass, ball(0.0155), at(x, mix(low, crown(x), 0.52), z)); }
    const cx = 0;
    pile.put(m.brass, hoop(0.075, 0.009), at(cx, crown(0) + 0.085, z));
    for (const s of [-1, 1]) pile.put(m.brass, hoop(0.03, 0.006), at(s * 0.022, crown(0) + 0.085, z));
  }
  for (const s of [-1, 1]) pile.put(m.iron, block(0.026, 0.05, BED.long, 0.006), at(s * (BED.half + 0.01), 0.36, BED.long / 2));
  pile.put(m.ticking, block(BED.half * 2 - 0.02, 0.2, BED.long - 0.08, 0.035), at(0, 0.49, BED.long / 2));
  // Its covers, made in their own frame, its head at 0 and its foot at -long, and turned about.
  const about = [0, Math.PI, 0];
  const made = { half: BED.half, long: BED.long - 0.05, top: BED.top - 0.015, dome: 0.03 };
  const [q, qr] = LOW ? [18, 8] : [24, 9];
  pile.put(m.linen, cover({ ...made, z0: -1.86, z1: -0.02, drop: 0.13, cols: 16, rows: 4, tile: 1, seed: 1 }), at(0, 0, 0), about);
  pile.put(m.spread, cover({ ...made, z0: -1.88, z1: -0.62, drop: 0.3, lift: 0.014, wave: 0.05, folds: 17, cols: q, rows: qr, tile: 1, seed: 3 }), at(0, 0, 0), about);
  pile.put(m.linen, cover({ ...made, z0: -0.84, z1: -0.5, drop: 0.24, lift: 0.03, wave: 0.05, folds: 17, cols: q, rows: 5, tile: 1, seed: 3 }), at(0, 0, 0), about);
  pile.put(m.wool, cover({ ...made, z0: -1.8, z1: -1.32, drop: 0.36, lift: 0.032, wave: 0.055, folds: 19, cols: q, rows: 6, band: true, seed: 6 }), at(0, 0, 0), about);
  pile.put(m.pillow, plump(0.7, 0.44, 0.2, LOW ? 6 : 8, 1), at(-0.02, 0.73, 0.2), [-1.02, 0.03, 0]);
  pile.put(m.pillow, plump(0.62, 0.4, 0.18, LOW ? 6 : 8, 4), at(0.05, 0.83, 0.27), [-0.86, -0.08, 0.05]);
  under.put(0, headZ + BED.long / 2, 1.5, 2.5);
  under.put(0, headZ + BED.long / 2, 1.1, 2.1);
  // Two bells on one stethoscope, hung over the foot rail.
  const ear = [0.22, 0.99, BED.long + 0.024];
  pile.put(m.rubber, bar([[-0.03, -0.06, -0.03], [-0.012, 0.0, -0.012], [0, -0.14, 0.012], [0.02, -0.26, 0.014], [0.05, -0.32, 0.016]], 0.0055, 18, 6), at(...ear));
  for (const s of [-1, 1]) { pile.put(m.rubber, bar([[0.05, -0.32, 0.016], [0.05 + s * 0.03, -0.37, 0.02], [0.05 + s * 0.05, -0.44 - s * 0.02, 0.022]], 0.005, 8, 6), at(...ear)); pile.put(m.steel, turned([[0.0, 0], [0.024, 0], [0.026, 0.006], [0.018, 0.014], [0.007, 0.02], [0, 0.022]], 16), at(ear[0] + 0.05 + s * 0.05, ear[1] - 0.455 - s * 0.02, ear[2] + 0.014), [Math.PI / 2, 0, 0]); }

  ///////////////
  // The scanner
  ///////////////
  const scanner = new THREE.Group();
  room.add(scanner);
  const scan = lit('#58FFE8', 1.7);
  {
    const on = crew(scanner);
    const R = 0.74;
    const path = [[-R, 0.1], [-R, 0.4], [-R, 0.8]];
    for (let i = 1; i <= 18; i += 1) { const a = Math.PI * (1 - i / 18); path.push([Math.cos(a) * R, 0.98 + Math.sin(a) * R]); }
    path.push([R, 0.8], [R, 0.4], [R, 0.1]);
    const ringed = [[0.0, -0.085], [-0.018, -0.07], [-0.018, -0.02], [-0.006, -0.012], [-0.006, 0.012], [-0.018, 0.02], [-0.018, 0.07], [0.0, 0.085], [0.07, 0.085], [0.105, 0.06], [0.118, 0], [0.105, -0.06], [0.07, -0.085], [0.0, -0.085]];
    on.put(m.enamel, swept(path, ringed));
    on.put(scan, swept(path, [[-0.0075, -0.009], [-0.011, 0], [-0.0075, 0.009]]));
    for (const z of [-0.086, 0.086]) on.put(m.brass, bar(path.map(([x, y]) => { const l = Math.hypot(x, Math.max(0, y - 0.98)); return y > 0.98 ? [(x / l) * (R + 0.082), 0.98 + ((y - 0.98) / l) * (R + 0.082), z] : [Math.sign(x) * (R + 0.082), y, z]; }), 0.007, LOW ? 24 : 44, 5));
    const little = rosette(0.062, 0.012, 9);
    for (let i = 0; i < 9; i += 1) { const a = Math.PI * (0.06 + (i / 8) * 0.88); for (const f of [1]) { const p = [Math.cos(a) * (R + 0.042), 0.98 + Math.sin(a) * (R + 0.042), f * 0.086]; on.put(m.old, little.frame, p, [0, f > 0 ? 0 : Math.PI, 0]); on.put(i % 4 === 2 ? scan : mats.lens, little.lens, p, [0, f > 0 ? 0 : Math.PI, 0]); } }
    for (const s of [-1, 1]) {
      on.put(m.green, block(0.17, 0.12, 0.3, 0.02), [s * (R + 0.05), 0.09, 0]);
      for (const z of [-0.1, 0.1]) on.put(m.brass, post(0.03, 0.03, 0.03), [s * (R + 0.05), 0.034, z], [0, 0, Math.PI / 2]);
    }
    // Its hand wheel and dial on the near side.
    on.put(m.brass, hoop(0.052, 0.007), [R + 0.15, 0.62, 0], [0, Math.PI / 2, 0]);
    on.put(m.brass, post(0.008, 0.012, 0.06), [R + 0.13, 0.62, 0], [0, 0, Math.PI / 2]);
    on.done();
  }
  for (const s of [-1, 1]) pile.put(m.brass, block(0.03, 0.012, 1.98, 0.004), [s * 0.79, 0.008, headZ + 0.99]);
  // The line it draws over whoever lies there, laid along the covers.
  const beam = new THREE.Mesh(sheet(24, 1, (u, v) => { const x = mix(-0.5, 0.5, u); const e = Math.max(0, Math.abs(x) - 0.4); return [x, BED.top + 0.045 + 0.03 * (1 - (x / 0.5) ** 2) - e * e * 9, (0.5 - v) * 0.05]; }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vAt; void main() { float d = abs(vAt.y - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.25, 1.0, 0.9) * (smoothstep(0.24, 0.05, d) + 0.35 * (1.0 - d)) * smoothstep(0.0, 0.08, vAt.x) * smoothstep(1.0, 0.92, vAt.x), 1.0); }' }));
  beam.renderOrder = 3;
  room.add(beam);

  ///////////////
  // Bottles
  ///////////////
  const tone = new THREE.Color();
  const bottle = (p, high, k, { shape = Math.floor(hash(k * 7.3) * 8), ink = Math.floor(hash(k * 3.9) * 10), full = 0.7 + 0.3 * hash(k * 5.1) } = {}) => {
    const s = SHAPES[shape % 8];
    const r = high * s.r * 0.5;
    const n = s.sides && Math.min(s.sides, 6) || 6;
    const turnIt = [0, hash(k) * 3, 0];
    pile.put(m.glass, turned(s.p.map(([a, b]) => [a * r, b * high]), n), p, turnIt);
    const fill = s.fill * full;
    const inside = [[0, 0.012 * high]];
    for (const [a, b] of s.p) { if (b < fill) inside.push([a * r * 0.9, Math.max(b, 0.014) * high]); else { const before = s.p[s.p.findIndex((e) => e[1] === b) - 1]; const e = mix(before[0], a, (fill - before[1]) / (b - before[1])) * r * 0.9; inside.push([e, fill * high], [0, fill * high]); break; } }
    pile.put(m.liquid, turned(inside, n), p, turnIt, [1, 1, 1], tone.set(LIQUIDS[ink]).clone());
    const top = s.p.at(-1);
    pile.put(k % 3 ? m.cork : m.brass, turned([[top[0] * r * 0.8, -0.02], [top[0] * r * 0.95, high * 0.075], [0, high * 0.085]], 6), [p[0], p[1] + top[1] * high, p[2]]);
  };

  ///////////////
  // The cabinet, on the right-hand wall
  ///////////////
  const cz = back + 1.42;
  const right = -Math.PI / 2;
  const on = (x, y, z) => [half - z, y, cz + x];
  const [cw, cd, foot, head] = [1.24, 0.36, 0.78, 2.06];
  pile.put(m.walnut, block(cw, foot - 0.1, cd, 0.01, 2), on(0, (foot + 0.1) / 2 - 0.02, cd / 2), [0, right, 0]);
  pile.put(m.walnut, block(cw + 0.05, 0.09, cd + 0.03, 0.012, 4), on(0, 0.045, cd / 2), [0, right, 0]);
  pile.put(m.marble, block(cw + 0.05, 0.03, cd + 0.03, 0.01), on(0, foot, cd / 2 + 0.005), [0, right, 0]);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) { const p = on((i - 1) * 0.4, 0.2 + j * 0.2, cd + 0.004); pile.put(m.walnut, fascia(0.38, 0.175, 0.014, 0.012), [p[0] + 0.004, p[1], p[2]], [0, right, 0]); pile.put(m.iron, turned([[0.006, 0], [0.017, 0.018], [0.011, 0.03], [0, 0.032]], 7), [p[0] - 0.01, p[1], p[2]], [0, 0, Math.PI / 2]); }
  // Its lit back, brass frame, glass shelves and doors standing shut.
  const glow = own(std('#5A3A1C', { rough: 0.6, flat: false, emissive: '#FFFFFF', ei: 0.75 }));
  glow.emissiveMap = canvasTex(64, 256, (pen, w, h) => { pen.fillStyle = '#1E1006'; pen.fillRect(0, 0, w, h); const Y = (y) => h * (1 - (y - foot) / (head - foot)); [head, 1.74, 1.44, 1.13].forEach((y, k) => { const next = [1.74, 1.44, 1.13, foot][k]; const g = pen.createLinearGradient(0, Y(y), 0, Y(next)); g.addColorStop(0, '#FFC878'); g.addColorStop(0.25, '#C07C34'); g.addColorStop(0.8, '#4A2A10'); g.addColorStop(1, '#2A1608'); pen.fillStyle = g; pen.fillRect(0, Y(y), w, Y(next) - Y(y)); }); const side = pen.createLinearGradient(0, 0, w, 0); side.addColorStop(0, 'rgba(10,4,0,0.7)'); side.addColorStop(0.2, 'rgba(10,4,0,0)'); side.addColorStop(0.8, 'rgba(10,4,0,0)'); side.addColorStop(1, 'rgba(10,4,0,0.7)'); pen.fillStyle = side; pen.fillRect(0, 0, w, h); });
  pile.put(glow, new THREE.PlaneGeometry(cw - 0.05, head - foot), on(0, (head + foot) / 2, 0.045), [0, right, 0]);
  for (const x of [-1, 0, 1]) for (const z of x ? [0.02, cd - 0.02] : [cd - 0.02]) pile.put(m.brass, block(x ? 0.028 : 0.02, head - foot, 0.028, 0.006), on(x * (cw / 2 - 0.014), (head + foot) / 2, z), [0, right, 0]);
  for (const y of [foot + 0.03, head - 0.01]) pile.put(m.brass, block(cw, 0.028, 0.028, 0.006), on(0, y, cd - 0.02), [0, right, 0]);
  pile.put(m.walnut, block(cw + 0.04, 0.05, cd + 0.02, 0.012, 7), on(0, head + 0.03, cd / 2), [0, right, 0]);
  for (const s of [-1, 1]) { pile.put(m.pane, flat(cw / 2 - 0.05, head - foot - 0.07), on(s * (cw / 4), (head + foot) / 2, cd - 0.014), [0, right, 0]); pile.put(m.brass, hoop(0.017, 0.004), on(s * 0.035, 1.35, cd + 0.004), [0, right, 0]); }
  const shelfY = [foot + 0.018, 1.13, 1.44, 1.74];
  shelfY.forEach((y, j) => { if (j) pile.put(m.glass, block(cw - 0.06, 0.008, cd - 0.07, 0.002), on(0, y - 0.004, cd / 2 - 0.005), [0, right, 0]); });
  let bn = 0;
  let ink = 4;
  shelfY.forEach((y, j) => {
    const room0 = (shelfY[j + 1] ?? head) - y - 0.05;
    let x = -cw / 2 + 0.09;
    while (x < cw / 2 - 0.07) {
      bn += 1;
      const high = room0 * (0.72 + 0.26 * hash(bn * 2.7 + j));
      const shape = (bn * 3 + j * 2) % 8;
      const r = high * SHAPES[shape].r * 0.5;
      bottle(on(x + r, y, 0.13 + 0.1 * hash(bn * 4.3)), high, bn, { shape, ink: (ink = (ink + 3 + Math.floor(hash(bn * 3.7 + j) * 5)) % 10) });
      x += r * 2 + 0.062 + 0.08 * hash(bn * 6.1);
    }
  });
  under.put(half - 0.2, cz, 0.75, 1.6);
  // On its top: a globe of the glass kind and a stack of dressings' tins.
  pile.put(m.enamel, turned([[0.07, 0], [0.07, 0.1], [0.072, 0.1], [0.072, 0.125], [0.02, 0.135], [0, 0.135]], 18), on(-0.36, head + 0.055, 0.2));
  pile.put(m.green, turned([[0.055, 0], [0.055, 0.15], [0.058, 0.15], [0.058, 0.175], [0, 0.182]], 16), on(-0.2, head + 0.055, 0.17));

  ///////////////
  // The drug counter, on the left-hand wall
  ///////////////
  const kz = back + 1.5;
  const left = Math.PI / 2;
  const by = (x, y, z) => [-half + z, y, kz - x];
  const [kw, kd, kh] = [1.5, 0.42, 0.88];
  pile.put(m.green, block(kw, kh - 0.12, kd, 0.01), by(0, kh / 2 + 0.04, kd / 2), [0, left, 0]);
  pile.put(m.rubber, block(kw - 0.04, 0.09, kd - 0.05, 0.005), by(0, 0.045, kd / 2 - 0.02), [0, left, 0]);
  pile.put(m.marble, block(kw + 0.05, 0.036, kd + 0.04, 0.012), by(0, kh, kd / 2 + 0.01), [0, left, 0]);
  const tags = own(std('#FFFFFF', { rough: 0.4, flat: false }), 0.2);
  tags.map = canvasTex(256, 128, (pen, w, h) => { pen.fillStyle = '#EFE6CC'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 8; k += 1) { pen.strokeStyle = '#3A2A18'; pen.lineWidth = 3; pen.strokeRect((k % 4) * 64 + 3, Math.floor(k / 4) * 64 + 3, 58, 58); gallifreyan(pen, (k % 4) * 64 + 32, Math.floor(k / 4) * 64 + 32, 22, k % 3 ? '#2A1C12' : '#8A2418', k + 2); } });
  for (let i = 0; i < 5; i += 1) for (let j = 0; j < 4; j += 1) {
    const p = [(i - 2) * 0.292, 0.195 + j * 0.182];
    pile.put(m.green, fascia(0.274, 0.164, 0.014, 0.009), by(p[0], p[1], kd + 0.001), [0, left, 0]);
    const tag = new THREE.PlaneGeometry(0.052, 0.052);
    const uv = tag.attributes.uv;
    const k = (i * 3 + j * 5) % 8;
    for (let e = 0; e < 4; e += 1) uv.setXY(e, (uv.getX(e) + (k % 4)) / 4, (uv.getY(e) + Math.floor(k / 4)) / 2);
    pile.put(tags, tag, by(p[0], p[1] + 0.034, kd + 0.0165), [0, left, 0]);
    pile.put(m.brass, bar([[-0.026, 0, 0], [-0.022, -0.004, 0.017], [0.022, -0.004, 0.017], [0.026, 0, 0]], 0.0038, 6, 5), by(p[0], p[1] - 0.034, kd + 0.014), [0, left, 0]);
  }
  under.put(-half + 0.22, kz, 0.8, 1.9);
  // A brass microscope.
  {
    const o = by(0.42, kh + 0.018, 0.2);
    pile.put(m.old, block(0.13, 0.018, 0.17, 0.007), [o[0], o[1] + 0.009, o[2]]);
    pile.put(m.brass, bar([[-0.045, 0.02, 0], [-0.062, 0.09, 0], [-0.055, 0.19, 0], [-0.015, 0.25, 0]], 0.012, 12, 8), o);
    pile.put(m.old, block(0.085, 0.007, 0.085, 0.002), [o[0] + 0.012, o[1] + 0.1, o[2]]);
    pile.put(m.brass, turned([[0.0, 0], [0.007, 0], [0.01, 0.03], [0.017, 0.036], [0.017, 0.05], [0.02, 0.055], [0.02, 0.19], [0.0235, 0.195], [0.0235, 0.21], [0.016, 0.215], [0.016, 0.25], [0.021, 0.255], [0.019, 0.27], [0, 0.27]], 14), [o[0] + 0.012, o[1] + 0.122, o[2]], [0, 0, 0.12]);
    for (const s of [-1, 1]) pile.put(m.brass, post(0.017, 0.017, 0.012), [o[0] - 0.035, o[1] + 0.225, o[2] + s * 0.022], [Math.PI / 2, 0, 0]);
    pile.put(m.steel, post(0.022, 0.022, 0.005), [o[0] + 0.014, o[1] + 0.048, o[2]], [0, 0, 0.7]);
  }
  // A pestle in its mortar, a bell of glass over a small gold capsule, and four more bottles.
  pile.put(m.enamel, turned([[0.04, 0], [0.043, 0.008], [0.032, 0.02], [0.05, 0.05], [0.062, 0.095], [0.067, 0.1], [0.06, 0.1], [0.045, 0.055], [0, 0.04]], 18), by(0.12, kh + 0.018, 0.22));
  pile.put(m.enamel, turned([[0, 0], [0.016, 0.006], [0.018, 0.02], [0.009, 0.04], [0.008, 0.12], [0.012, 0.135], [0, 0.145]], 12), by(0.125, kh + 0.062, 0.21), [0.5, 0, -0.35]);
  pile.put(m.walnut, turned([[0.085, 0], [0.088, 0.01], [0.075, 0.022], [0, 0.022]], 22), by(-0.18, kh + 0.018, 0.2));
  pile.put(m.glass, turned([[0.066, 0], [0.066, 0.1], [0.056, 0.135], [0.03, 0.156], [0.008, 0.16], [0.012, 0.172], [0, 0.182]], 20), by(-0.18, kh + 0.04, 0.2));
  pile.put(plain('#FFC848', 0.16, 0.9, 1.4), new THREE.CapsuleGeometry(0.014, 0.034, 3, 8), by(-0.18, kh + 0.08, 0.2), [0, 0.6, Math.PI / 2 - 0.35]);
  bottle(by(-0.36, kh + 0.018, 0.14), 0.24, 61, { shape: 1, ink: 0 });
  bottle(by(-0.47, kh + 0.018, 0.2), 0.17, 62, { shape: 0, ink: 5 });
  bottle(by(-0.58, kh + 0.018, 0.13), 0.29, 63, { shape: 2, ink: 1 });
  bottle(by(-0.66, kh + 0.018, 0.25), 0.15, 64, { shape: 3, ink: 8 });
  // The chart over it, hung from a rod.
  const chart = own(std('#FFFFFF', { rough: 0.85, flat: false, side: THREE.DoubleSide }));
  chart.map = canvasTex(LOW ? 256 : 512, LOW ? 384 : 768, drawAnatomy);
  pile.put(chart, sheet(4, 14, (u, v) => [(u - 0.5) * 0.62, 0.93 * (1 - v), 0.012 + 0.012 * Math.sin(v * 5) * v + (v > 0.9 ? (v - 0.9) * 0.16 : 0)], (u, v) => [u, 1 - v]), by(0.1, 1.43, 0), [0, left, 0]);
  for (const y of [1.43, 2.36]) { pile.put(m.walnut, bar([[-0.34, 0, 0.02], [0.34, 0, 0.02]], 0.012, 1, 8), by(0.1, y, 0), [0, left, 0]); for (const s of [-1, 1]) pile.put(m.brass, ball(0.018), by(0.1 + s * 0.345, y, 0.02)); }

  ///////////////
  // The screen, on its arm from the wall
  ///////////////
  const tube = new THREE.Group();
  tube.position.set(-1.1, 1.88, back + 0.62);
  tube.rotation.set(0.06, 0.34, 0, 'YXZ');
  tube.scale.setScalar(1.18);
  room.add(tube);
  const screen = screenMaterial();
  {
    const p = crew(tube);
    const round = (w, h, r, n = 5) => { const out = []; for (const [cx, cy, a0] of [[-w / 2 + r, -h / 2 + r, Math.PI * 1.5], [-w / 2 + r, h / 2 - r, Math.PI], [w / 2 - r, h / 2 - r, Math.PI / 2], [w / 2 - r, -h / 2 + r, 0]]) for (let i = 0; i <= n; i += 1) { const a = a0 - (i / n) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; };
    const rim = round(0.5, 0.36, 0.06);
    p.put(m.brass, swept(rim, [[-0.004, -0.004], [0.004, 0.012], [0.018, 0.02], [0.034, 0.014], [0.04, -0.004]], true));
    p.put(m.enamel, swept(rim, [[0.036, 0.002], [0.058, -0.01], [0.062, -0.05], [0.05, -0.12], [-0.01, -0.2]], true));
    p.put(m.enamel, new THREE.ShapeGeometry(new THREE.Shape(round(0.48, 0.34, 0.05).map(([x, y]) => new THREE.Vector2(x, y)))), [0, 0, -0.2], [0, Math.PI, 0]);
    const glass = new THREE.ShapeGeometry(new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y))));
    { const uv = glass.attributes.uv; const e = glass.attributes.position; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, e.getX(i) / 0.5 + 0.5, e.getY(i) / 0.36 + 0.5); }
    p.put(screen, glass);
    for (let k = 0; k < 4; k += 1) p.put(k === 3 ? m.hose : m.brass, turned([[0.014, 0], [0.015, 0.008], [0.011, 0.02], [0, 0.022]], 12), [0.14 + k * 0.036 - 0.16, -0.212, 0.002], [Math.PI / 2, 0, 0]);
    p.done();
  }
  pile.put(m.old, bar([[-1.17, 1.86, back + 0.42], [-1.22, 1.84, back + 0.3], [-1.28, 1.72, back + 0.2], [-1.28, 1.68, back]], 0.018, 16, 8));
  pile.put(m.brass, ball(0.034), [-1.17, 1.86, back + 0.43]);
  pile.put(m.rubber, bar([[-1.14, 1.72, back + 0.5], [-1.1, 1.36, back + 0.42], [-0.9, 1.02, back + 0.4], [-0.62, 0.86, back + 0.5], [-0.4, 0.74, back + 0.62]], 0.006, 26, 5));

  ///////////////
  // Coloured drips
  ///////////////
  const dx = 1.18;
  const dz = back + 0.62;
  pile.put(m.brass, turned([[0.016, 0.05], [0.014, 0.9], ...bead(0.014, 0.95, 0.04, 0.012), [0.011, 1.02], [0.011, 2.12], [0.02, 2.14], [0.012, 2.17], [0, 2.18]], 10), [dx, 0, dz]);
  for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; pile.put(m.brass, bar([[0, 0.1, 0], [Math.sin(a) * 0.1, 0.085, Math.cos(a) * 0.1], [Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2]], 0.009, 6, 6), [dx, 0, dz]); pile.put(m.rubber, ball(0.02), [dx + Math.sin(a) * 0.2, 0.022, dz + Math.cos(a) * 0.2]); }
  under.put(dx, dz, 0.55, 0.55);
  const drips = [];
  [[0.13, 0.05, 1, 1.0], [-0.13, 0.05, 4, 0.92], [0.02, 0.14, 5, 1.08], [0.02, -0.12, 6, 0.96]].forEach(([x, z, ink, s], k) => {
    const [px, pz] = [dx + x, dz + z];
    pile.put(m.brass, bar([[dx, 2.06, dz], [mix(dx, px, 0.6), 2.1, mix(dz, pz, 0.6)], [px, 2.06, pz], [px, 2.03, pz]], 0.005, 10, 5));
    const y = 2.02;
    pile.put(m.glass, turned([[0.006, -0.25 * s], [0.012, -0.22 * s], [0.046, -0.19 * s], [0.05, -0.04], [0.04, -0.015], [0.014, -0.004], [0.014, 0.004]], 12), [px, y, pz]);
    pile.put(m.liquid, turned([[0, -0.225 * s], [0.011, -0.218 * s], [0.0425, -0.187 * s], [0.046, -0.07 - 0.03 * hash(k * 5)], [0, -0.07 - 0.03 * hash(k * 5)]], 12), [px, y, pz], [0, 0, 0], [1, 1, 1], tone.set(LIQUIDS[ink]).clone());
    pile.put(m.liquid, bar([[px, y - 0.25 * s, pz], [px - 0.01, 1.5, pz + 0.02], [dx - 0.1 - 0.03 * k, 1.16 - 0.03 * k, dz + 0.06], [0.62, 0.92, dz + 0.02 + 0.03 * k], [0.36, 0.73, headZ + 0.62 + 0.03 * k]], 0.0032, 22, 4), [0, 0, 0], [0, 0, 0], [1, 1, 1], tone.set(LIQUIDS[ink]).clone());
    drips.push([px, y - 0.235 * s, pz]);
  });

  ///////////////
  // The curtain, on its bent rail
  ///////////////
  const rail = new THREE.CatmullRomCurve3([[-1.5, 2.42, back + 0.02], [-1.5, 2.42, back + 0.6], [-1.5, 2.42, back + 1.6], [-1.42, 2.42, back + 2.05], [-1.1, 2.42, back + 2.3], [-0.6, 2.42, back + 2.34]].map((p) => new THREE.Vector3(...p)));
  pile.put(m.brass, bar(rail.points.map((p) => p.toArray()), 0.012, LOW ? 20 : 34, 7));
  for (const t of [0.4, 0.98]) { const p = rail.getPointAt(t); pile.put(m.brass, post(0.006, 0.006, tall - 2.42), [p.x, (tall + 2.42) / 2, p.z]); pile.put(m.brass, ball(0.022), p.toArray()); }
  const span = [0.012, 0.215];
  const hung = sheet(LOW ? 40 : 56, 3, (u, v) => {
    const t = mix(...span, u);
    const p = rail.getPointAt(t);
    const n = rail.getTangentAt(t);
    const f = Math.sin(u * TAU * 9 + 0.8 * Math.sin(v * 2.2)) * mix(0.03, 0.062, v) + 0.014 * Math.sin(u * 41 + v * 3);
    return [p.x + n.z * f, mix(2.385, 0.3, v) + 0.012 * Math.sin(u * 27) * v, p.z - n.x * f + 0.05 * (u - 0.4) * v];
  }, (u, v) => [u * 1.9, 2.1 * (1 - v)]);
  pile.put(m.curtain, hung);
  for (let k = 0; k <= 8; k += 2) { const p = rail.getPointAt(mix(...span, k / 8)); pile.put(m.brass, hoop(0.019, 0.003), [p.x, 2.405, p.z]); }

  ///////////////
  // The lamp on its jointed arm
  ///////////////
  const joint = (p, r = 0.034) => { pile.put(m.brass, post(r, r, 0.05), p, [Math.PI / 2, 0, 0]); pile.put(m.old, post(r * 0.5, r * 0.5, 0.062), p, [Math.PI / 2, 0, 0]); };
  const lampAt = [0.98, 2.16, footZ - 0.72];
  const root = [1.72, tall, footZ - 0.72];
  const knees = [[1.72, 2.86, root[2]], [1.36, 2.62, root[2]], [1.06, 2.42, root[2]]];
  pile.put(m.brass, turned([[0.11, 0], [0.11, -0.015], [0.07, -0.03], [0.03, -0.05]].reverse(), 20), root);
  pile.put(m.iron, bar([root, knees[0]], 0.02, 1, 10));
  for (const [a, b] of [[knees[0], knees[1]], [knees[1], knees[2]]]) for (const o of [-0.022, 0.022]) pile.put(m.iron, bar([[a[0], a[1] + o, a[2]], [b[0], b[1] + o, b[2]]], 0.0085, 1, 7));
  for (const p of knees) joint(p);
  pile.put(m.brass, bar([knees[2], [1.0, 2.36, root[2]], lampAt], 0.013, 6, 8));
  const tilt = new THREE.Group();
  tilt.position.set(...lampAt);
  tilt.rotation.set(0, 0, -0.62);
  room.add(tilt);
  {
    const p = crew(tilt);
    p.put(m.green, turned([[0.21, -0.075], [0.222, -0.07], [0.22, -0.05], [0.19, -0.005], [0.12, 0.045], [0.05, 0.065], [0.03, 0.09], [0, 0.095]], LOW ? 18 : 30));
    p.put(m.brass, turned([[0.205, -0.078], ...bead(0.216, -0.082, 0.018, 0.008), [0.205, -0.064]], LOW ? 18 : 30));
    p.put(m.steel, turned([[0, -0.03], [0.1, -0.034], [0.18, -0.052], [0.208, -0.072]].reverse(), LOW ? 18 : 30));
    const bulb = lit('#FFE6B4', 2.2);
    for (let k = 0; k < 7; k += 1) { const a = (k / 6) * TAU; const r = k < 6 ? 0.12 : 0; p.put(bulb, new THREE.CircleGeometry(0.042, 10).rotateX(Math.PI / 2), [Math.cos(a) * r, -0.06, Math.sin(a) * r]); p.put(m.brass, new THREE.RingGeometry(0.04, 0.05, 10, 1).rotateX(Math.PI / 2), [Math.cos(a) * r, -0.061, Math.sin(a) * r]); }
    p.done();
  }

  ///////////////
  // The trolley
  ///////////////
  const tr = [-1.5, -2.62];
  const by3 = (x, y, z) => { const a = 0.22; return [tr[0] + x * Math.cos(a) + z * Math.sin(a), y, tr[1] - x * Math.sin(a) + z * Math.cos(a)]; };
  const turnT = [0, 0.22, 0];
  for (const y of [0.3, 0.84]) {
    pile.put(m.enamel, block(0.62, 0.014, 0.4, 0.005), by3(0, y, 0), turnT);
    const lip = [[-0.31, -0.2], [-0.31, 0.2], [0.31, 0.2], [0.31, -0.2]];
    pile.put(m.steel, bar(lip.map(([x, z]) => [x, 0.045, z]), 0.006, LOW ? 12 : 28, 5, { closed: true }), by3(0, y, 0), turnT);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { pile.put(m.steel, bar([[sx * 0.29, 0.08, sz * 0.18], [sx * 0.29, 0.9, sz * 0.18]], 0.0095, 1, 8), by3(0, 0, 0), turnT); pile.put(m.rubber, post(0.036, 0.036, 0.02), by3(sx * 0.29, 0.037, sz * 0.18), [0, 0.6 * sx + sz, Math.PI / 2, 'YXZ']); pile.put(m.brass, ball(0.014), by3(sx * 0.29, 0.905, sz * 0.18)); }
  pile.put(m.steel, bar([[0.29, 0.9, -0.18], [0.37, 0.94, -0.17], [0.38, 0.94, 0], [0.37, 0.94, 0.17], [0.29, 0.9, 0.18]], 0.009, 16, 7), by3(0, 0, 0), turnT);
  // A folded cloth, a kidney dish, instruments in a row, a paper bag of sweets, a drum of dressings below.
  pile.put(plain('#FFFFFF', 0.95), block(0.26, 0.05, 0.3, 0.018), by3(-0.15, 0.874, 0), [0, 0.22, 0]);
  const kidney = sheet(14, 5, (u, v) => { const a = u * TAU; const [s, y] = [[0.02, 0.004], [0.78, 0.004], [0.9, 0.03], [1.04, 0.034], [0.88, 0.022], [0.7, -0.001]][Math.round(v * 5)]; const r = 1 - 0.34 * Math.exp(-(((a - Math.PI / 2) / 0.6) ** 2)); return [Math.cos(a) * 0.095 * s * r, y, Math.sin(a) * 0.055 * s * r]; }, (u, v) => [u, v], true);
  pile.put(Object.assign(plain('#D8DEDE', 0.15, 0.95, 1.1, THREE.DoubleSide), {}), kidney, by3(0.17, 0.85, 0.09), [0, 0.5, 0]);
  for (let k = 0; k < 5; k += 1) { const x = -0.25 + k * 0.047; pile.put(m.steel, bar([[0, 0.004, -0.085], [0.002 * (k % 2), 0.005, 0], [0, 0.004, 0.06 + 0.02 * hash(k)]], (t) => 0.0042 - 0.0026 * t + (k % 2 ? 0.002 * Math.sin(t * 9) : 0), 7, 5), by3(x, 0.902, 0), [0, 0.22 + 0.06 * (hash(k * 3) - 0.5), 0]); if (k % 2) pile.put(m.steel, hoop(0.012, 0.0028).rotateX(Math.PI / 2), by3(x, 0.906, -0.096)); }
  pile.put(plain('#E8E0CC', 0.9, 0, 0, THREE.DoubleSide), sheet(12, 3, (u, v) => { const a = u * TAU; const s = 1 + 0.06 * Math.sin(a * 5 + v * 9); return [Math.cos(a) * 0.036 * s * (1 + 0.1 * v), v * 0.1 + 0.006 * Math.sin(a * 6) * v, Math.sin(a) * 0.024 * s * (1 + 0.25 * v)]; }, (u, v) => [u, v], true), by3(0.17, 0.848, -0.08), [0, 0.7, 0.05]);
  LIQUIDS.slice(0, 7).forEach((c, k) => { const p = k < 4 ? [0.165 + 0.016 * (k % 2) - 0.008, 0.936 + 0.006 * (k % 3), -0.09 + 0.012 * k] : [0.09 + 0.035 * (k - 4), 0.856, -0.12 + 0.03 * ((k * 2) % 3)]; pile.put(m.liquid, ball(0.0085), by3(...p), [0, k, 0], [0.9, 1.25, 0.8], tone.set(c).clone()); });
  pile.put(m.steel, turned([[0.1, 0], [0.105, 0.01], [0.105, 0.13], [0.112, 0.135], [0.112, 0.155], [0.05, 0.168], [0.014, 0.172], [0.02, 0.19], [0, 0.2]], 22), by3(-0.14, 0.308, 0));
  bottle(by3(0.1, 0.308, 0.05), 0.22, 71, { shape: 6, ink: 2 });
  bottle(by3(0.2, 0.308, -0.06), 0.18, 72, { shape: 5, ink: 6 });
  under.put(tr[0], tr[1], 1.0, 0.75, 0.22);

  ///////////////
  // Either side of the door
  ///////////////
  const front = -FRONT;
  // The sight chart in its lit box.
  const sight = std('#0A0806', { rough: 0.25, flat: false, emissive: '#FFFFFF', ei: 0.95 });
  sight.emissiveMap = canvasTex(LOW ? 192 : 384, LOW ? 288 : 576, drawSight);
  own(sight, 0.2);
  pile.put(sight, new THREE.PlaneGeometry(0.5, 0.75), [1.42, 1.86, front - 0.05], [0, Math.PI, 0]);
  pile.put(m.walnut, swept([[-0.25, -0.375], [-0.25, 0.375], [0.25, 0.375], [0.25, -0.375]], [[-0.006, 0.052], [0, 0.066], [0.022, 0.072], [0.04, 0.062], [0.046, 0]], true), [1.42, 1.86, front], [0, Math.PI, 0]);
  // The gas bottles behind the door's leaf, strapped to the wall, with their gauges, hoses and a mask.
  const inks = [['#2A5A48', '#E8E0CC'], ['#1E3A6A', '#C8A040'], ['#7A2418', '#E8E0CC']];
  inks.forEach(([body, cap], k) => {
    const [x, z, h] = [-1.9 + k * 0.29, front - 0.17 - 0.02 * (k % 2), 1.18 + 0.12 * ((k * 2) % 3)];
    pile.put(plain(body, 0.28, 0.1, 0.4), turned([[0.1, 0], [0.115, 0.015], [0.115, h * 0.8], [0.1, h * 0.88]], 18), [x, 0.012, z]);
    pile.put(plain(cap, 0.3, 0, 0.4), turned([[0.1, h * 0.88], [0.07, h * 0.95], [0.034, h * 0.98], [0.03, h]], 18), [x, 0.012, z]);
    pile.put(m.brass, turned([[0.022, 0], [0.026, 0.01], [0.018, 0.03], [0.018, 0.07], [0.028, 0.075], [0.028, 0.09], [0, 0.1]], 12), [x, h + 0.012, z]);
    pile.put(m.enamel, new THREE.CircleGeometry(0.032, 18), [x, h + 0.07, z - 0.054], [0, Math.PI, 0]);
    pile.put(m.brass, turned([[0.036, 0], [0.036, 0.014], [0.03, 0.02], [0.03, 0.014]], 18), [x, h + 0.07, z - 0.038], [-Math.PI / 2, 0, 0]);
    pile.put(m.hose, block(0.003, 0.024, 0.002, 0.0005), [x + 0.004, h + 0.078, z - 0.056], [0, 0, 0.5 - k * 0.6]);
    pile.put(m.rubber, bar([[x + 0.02, h + 0.05, z], [x + 0.09, h + 0.03, z - 0.03], [x + 0.14, h - 0.2 - 0.06 * k, z - 0.07], [-1.05 + 0.03 * k, 1.04, front - 0.1], [-1.03 + 0.02 * k, 1.36, front - 0.05]], 0.009, 24, 6));
  });
  pile.put(m.old, bar([[-2.06, 0.86, front], [-2.04, 0.86, front - 0.3], [-1.9, 0.86, front - 0.31], [-1.32, 0.86, front - 0.31], [-1.19, 0.86, front - 0.28], [-1.17, 0.86, front]], 0.008, 26, 5));
  under.put(-1.61, front - 0.17, 1.1, 0.5);
  // The mask on its hook: round eyes, a drum for a mouth.
  {
    const c = [-1.01, 1.62, front - 0.075];
    pile.put(m.walnut, turned([[0.1, 0], [0.1, 0.012], [0.088, 0.02], [0, 0.02]], 20), [c[0], c[1] + 0.08, front], [-Math.PI / 2, 0, 0]);
    const face = new THREE.SphereGeometry(1, 12, 8);
    { const e = face.attributes.position; for (let i = 0; i < e.count; i += 1) { const [x, y, z] = [e.getX(i), e.getY(i), e.getZ(i)]; e.setXYZ(i, x * 0.086 * (y < 0 ? 1 - 0.35 * y * y : 1), y * 0.125, z * 0.075 - (y < -0.2 && z < 0 ? 0.02 : 0)); } face.computeVertexNormals(); }
    pile.put(plain('#5A5240', 0.7, 0, 0.1), face, c);
    for (const s of [-1, 1]) { pile.put(m.steel, turned([[0.034, 0], [0.036, 0.014], [0.03, 0.02], [0.027, 0.014]], 18), [c[0] + s * 0.041, c[1] + 0.028, c[2] - 0.058], [-Math.PI / 2, 0, s * 0.3, 'YXZ']); pile.put(plain('#0C1210', 0.05, 0, 1.2), new THREE.CircleGeometry(0.03, 16), [c[0] + s * 0.043, c[1] + 0.028, c[2] - 0.073], [0, Math.PI - s * 0.3, 0]); }
    pile.put(m.green, turned([[0.036, 0], [0.04, 0.006], [0.04, 0.05], [0.034, 0.056], [0, 0.056]], 18), [c[0], c[1] - 0.062, c[2] - 0.05], [-1.9, 0, 0]);
    for (const s of [-1, 1]) pile.put(m.rubber, bar([[c[0] + s * 0.08, c[1] + 0.03, c[2]], [c[0] + s * 0.07, c[1] + 0.12, c[2] + 0.02], [c[0], c[1] + 0.17, c[2] + 0.03]], 0.006, 8, 4));
  }

  // A drop falling in each of the coloured bottles' tubes.
  const drops = new THREE.InstancedMesh(ball(0.005), lit('#FFFFFF', 1.1), drips.length);
  drops.frustumCulled = false;
  room.add(drops);

  pile.done();
  under.done();

  const spot = new THREE.Object3D();
  const [bedTint, scanTint] = [light.lamps[0].clone(), light.lamps[3].clone()];
  const idle = (t) => {
    screen.uniforms.time.value = t;
    // The scanner goes down the bed and back, resting at either end.
    const p = 0.5 - 0.5 * Math.cos(clamp(((t * 0.07) % 1) * 1.16 - 0.08) * TAU);
    const z = headZ + mix(0.52, 1.5, p);
    scanner.position.z = z;
    beam.position.z = z;
    beam.visible = p > 0.004;
    light.at?.[3]?.set(0, 0.95, z);
    light.lamps[3].copy(scanTint).multiplyScalar(0.85 + 0.15 * Math.sin(t * 5));
    light.lamps[0].copy(bedTint).multiplyScalar(0.985 + 0.015 * Math.sin(t * 13) * Math.sin(t * 7.1));
    drips.forEach(([x, y, z0], k) => {
      const f = (t * (0.5 + 0.13 * k) + k * 0.37) % 1;
      spot.position.set(x, y - 0.045 * clamp((f - 0.55) / 0.4) ** 2, z0);
      spot.scale.setScalar(0.4 + 0.6 * clamp(f / 0.55));
      spot.updateMatrix();
      drops.setMatrixAt(k, spot.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
  };
  idle(1);
  return { idle };
}
