// The observatory's lower walls and its porch: a wainscot of stiles, bolection mouldings and fielded panels with
// the moon let in to each in silver, one night older than the last all round the drum; and on the porch's
// long wall the ship's lamps made into a sun and its worlds, carried round on brass arms.
import { THREE, std, canvasTex } from './kit.js';
import { roundel } from '../../kit.js';
import { TAU, SERIF, hash, slab, bar, hoop, dial, star, stack, around } from './starry.js';
import { moulded, starry, run } from './starcharts-parts.js';
import { PORCH } from './observatory-plan.js';
import { lathe } from './observatory-parts.js';

const face = (w, h, cuts) => { const g = new THREE.PlaneGeometry(w, h, cuts, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; };
// The lit part of the moon, r across its half, at `age` from new (0) through full (0.5) to new again: a low dome.
function lune(age, r) {
  const k = Math.cos(age * TAU), s = age < 0.5 ? 1 : -1, N = 8, M = 4, position = [], normal = [], uv = [], index = [];
  for (let i = 0; i <= N; i += 1) for (let j = 0; j <= M; j += 1) {
    const a = (i / N - 0.5) * Math.PI * 0.998, x = s * Math.cos(a) * (k + (1 - k) * (j / M)), y = Math.sin(a), z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    position.push(x * r, y * r, 0.001 + z * r * 0.24); const l = Math.hypot(x * 0.5, y * 0.5, 1); normal.push((x * 0.5) / l, (y * 0.5) / l, 1 / l); uv.push(0.5 + x * 0.49, 0.5 + y * 0.49);
    if (i && j) { const d = i * (M + 1) + j, c = d - 1, b = d - M - 1, e = b - 1; if (s > 0) index.push(e, b, d, e, d, c); else index.push(e, d, b, e, c, d); }
  }
  const made = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  made.setIndex(index);
  return made;
}
// One tooth of the run under the rail: its face, its two cheeks and its foot.
const TOOTH = (() => { const g = new THREE.BufferGeometry(), p = [], n = [], u = [], [a, b, d] = [0.02, 0.018, 0.02]; for (const [q, m] of [[[[-a, -b, d], [a, -b, d], [a, b, d], [-a, b, d]], [0, 0, 1]], [[[-a, -b, 0], [-a, -b, d], [-a, b, d], [-a, b, 0]], [-1, 0, 0]], [[[a, -b, d], [a, -b, 0], [a, b, 0], [a, b, d]], [1, 0, 0]], [[[-a, -b, 0], [a, -b, 0], [a, -b, d], [-a, -b, d]], [0, -1, 0]]]) for (const j of [0, 1, 2, 0, 2, 3]) { p.push(...q[j]); n.push(...m); u.push(q[j][0], q[j][1]); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; })();
const TONES = ['#FFFFFF', '#E6D4C6', '#F6E6DA', '#D8C6B8'];
export const NIGHTS = 22;
// The wainscot: `wide` of it about the place's x = 0 in `many` panels, the first the moon's `night`th.
export function wainscot(p, { f, own, plain }, wide, many, night) {
  const one = wide / many, bend = Math.ceil(many * 1.5);
  p.put(f.dark, face(wide, 1.02, many * 2), [0, 0.51, 0.014]);
  for (let j = 0; j < bend; j += 1) {
    const x = ((j + 0.5) / bend - 0.5) * wide, long = wide / bend + 0.002;
    p.put(f.dark, run([[0.014, 0.225], [0.03, 0.215], [0.036, 0.195], [0.046, 0.185], [0.048, 0.02], [0.056, 0.012], [0.056, 0]], long), [x, 0, 0]);
    p.put(f.walnut, run([[0.02, 1.075], [0.07, 1.075], [0.082, 1.066], [0.084, 1.05], [0.074, 1.036], [0.056, 1.028], [0.05, 1.012], [0.036, 1.002], [0.036, 0.952], [0.03, 0.944], [0.014, 0.94]], long), [x, 0, 0]);
    p.put(f.brass, run([[0.066, 1.075], [0.066, 1.083], [0.076, 1.083], [0.079, 1.075]], long), [x, 0, 0]);
  }
  if (!plain) for (let j = 0, n = Math.round(wide / 0.078); j < n; j += 1) p.put(f.walnut, TOOTH, [((j + 0.5) / n - 0.5) * wide, 0.978, 0.034], [0, 0, 0], 1, TONES[j % 4]);
  for (let k = 0; k <= many; k += 1) p.put(f.walnut, slab(0.1, 0.74, 0.03, 0.007), [(k / many - 0.5) * wide, 0.58, 0.008], [0, 0, 0], 1, TONES[(k * 3) % 4]);
  for (let k = 0; k < many; k += 1) {
    const q = p.on([((k + 0.5) / many - 0.5) * wide, 0.585, 0]), w = one - 0.16, h = 0.62, age = (night + k) / NIGHTS;
    q.put(f.walnut, moulded(w, h, [[-0.004, 0.014], [0, 0.03], [0.008, 0.046], [0.02, 0.05], [0.03, 0.044], [0.034, 0.038]]), [0, 0, 0], [0, 0, 0], 1, '#FFF0E2');
    q.put(f.walnut, slab(w - 0.05, h - 0.05, 0.03, 0.03, 2), [0, 0, 0.012], [0, 0, 0], 1, TONES[Math.floor(hash(night * 3 + k * 7) * 4)]);
    // That night's moon, in silver on black, ringed in brass and pinned at the four quarters.
    const m = q.on([0, 0.06, 0.042]), r = Math.min(0.075, w * 0.2);
    m.put(f.brass, lathe([[r + 0.015, 0], [r + 0.007, 0.01], [r - 0.002, 0.001]], 20, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    m.put(own.plain, new THREE.CircleGeometry(r, 26), [0, 0, 0.0012], [0, 0, 0], 1, '#0A0E22');
    if (age > 0.02 && age < 0.98) m.put(own.moon, lune(age, r - 0.003), [0, 0, 0.0014]);
    for (let j = 0; j < 4; j += 1) m.put(f.brass, starry(4, 0.026, 0.008, 0.005), [Math.sin((j / 4) * TAU) * (r + 0.036), Math.cos((j / 4) * TAU) * (r + 0.036), 0], [0, 0, 0]);
  }
}

///////////////
// The porch's long wall
///////////////

// Night, for the worlds to go round in: blue enamel, a sun's rays let in in gold, stars, each round with its mark.
function night(pen, w) {
  const c = w / 2, g = pen.createRadialGradient(c, c, 0, c, c, c);
  for (const [t, ink] of [[0, '#7A4A1C'], [0.18, '#3A3458'], [0.42, '#1B2F72'], [1, '#0A1236']]) g.addColorStop(t, ink);
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 200; k += 1) { const x = hash(k * 3.1) * w, y = hash(k * 5.7) * w, r = 8 + hash(k) * 70, b = pen.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, k % 2 ? 'rgba(3,6,26,0.3)' : 'rgba(90,130,210,0.13)'); b.addColorStop(1, 'rgba(3,6,26,0)'); pen.fillStyle = b; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  pen.fillStyle = pen.strokeStyle = '#D9A548';
  for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU, q = c * (k % 2 ? 0.4 : 0.56); pen.beginPath(); pen.moveTo(c + Math.sin(a - 0.022) * c * 0.24, c - Math.cos(a - 0.022) * c * 0.24); pen.lineTo(c + Math.sin(a) * q, c - Math.cos(a) * q); pen.lineTo(c + Math.sin(a + 0.022) * c * 0.24, c - Math.cos(a + 0.022) * c * 0.24); pen.fill(); }
  for (let k = 0; k < 240; k += 1) { const a = hash(k * 1.7) * TAU, q = c * (0.3 + 0.68 * Math.sqrt(hash(k * 4.1))); pen.globalAlpha = 0.5 + 0.5 * hash(k); star(pen, c + Math.sin(a) * q, c - Math.cos(a) * q, 1.6 + 7 * hash(k * 9) ** 5, 6, k); }
  pen.globalAlpha = 1;
  pen.strokeStyle = 'rgba(217,165,72,0.5)'; pen.lineWidth = 1.4; for (const r of [0.36, 0.49, 0.64, 0.78, 0.94]) { pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); }
}
// The worlds' faces, five across: pocked, clouded, blue with its land, red with its ice, banded.
function worlds(pen, w, h) {
  const s = w / 5;
  ['#8E8478', '#D8A040', '#1E5C9E', '#B0421E', '#C89A64'].forEach((tone, k) => {
    pen.save(); pen.beginPath(); pen.rect(k * s, 0, s, h); pen.clip();
    pen.fillStyle = tone; pen.fillRect(k * s, 0, s, h);
    for (let j = 0; j < 90; j += 1) {
      const x = k * s + hash(j * 3 + k) * s, y = hash(j * 5 + k * 7) * h, r = 2 + hash(j * 7 + k) * 13;
      pen.fillStyle = [j % 2 ? 'rgba(40,34,30,0.4)' : 'rgba(220,210,190,0.3)', j % 2 ? 'rgba(255,236,170,0.3)' : 'rgba(150,80,20,0.25)', j % 3 ? 'rgba(70,130,60,0.5)' : 'rgba(250,250,255,0.6)', j % 2 ? 'rgba(90,26,10,0.4)' : 'rgba(240,150,90,0.3)', j % 2 ? 'rgba(110,56,24,0.35)' : 'rgba(255,236,200,0.35)'][k];
      pen.beginPath(); pen.ellipse(x, y, k === 0 ? r * 0.5 : r * (k === 4 ? 4 : 1.7), k === 4 ? r * 0.24 : r * 0.55, 0, 0, TAU); pen.fill();
    }
    if (k === 3) { pen.fillStyle = '#F4EEE4'; pen.fillRect(k * s, 0, s, h * 0.1); pen.fillRect(k * s, h * 0.93, s, h * 0.07); }
    pen.restore();
  });
}
// Two dials for whoever is going in to look: what the air is doing, and what the seeing is.
function weather(pen, w, h) {
  for (const [k, words, title] of [[0, ['STORMY', 'RAIN', 'CHANGE', 'FAIR', 'SET FAIR'], 'TIME WINDS'], [1, ['SOUP', 'POOR', 'FAIR', 'GOOD', 'PERFECT'], 'SEEING']]) {
    const c = h / 2, x = k * h + c;
    pen.fillStyle = k ? '#EEE4C8' : '#E2D8BC'; pen.fillRect(k * h, 0, h, h);
    pen.strokeStyle = pen.fillStyle = '#20140C';
    for (const [r, l] of [[0.93, 3], [0.8, 1.2], [0.5, 1]]) { pen.lineWidth = l; pen.beginPath(); pen.arc(x, c, c * r, 0, TAU); pen.stroke(); }
    for (let j = 0; j <= 60; j += 1) { const a = (j / 60 - 0.5) * 4.6, q = j % 5 ? 0.86 : 0.81; pen.lineWidth = j % 5 ? 1.2 : 2.6; pen.beginPath(); pen.moveTo(x + Math.sin(a) * c * q, c - Math.cos(a) * c * q); pen.lineTo(x + Math.sin(a) * c * 0.92, c - Math.cos(a) * c * 0.92); pen.stroke(); }
    words.forEach((t, j) => around(pen, t, x, c, c * 0.64, (j / 4 - 0.5) * 3.9, '700 ' + (k ? 21 : 20) + 'px ' + SERIF, j === (k ? 0 : 0) ? '#8A1E12' : '#20140C'));
    pen.textAlign = 'center'; pen.font = 'italic 700 25px ' + SERIF; pen.fillText(title, x, c * 1.62);
  }
}

// The wall itself: `dado` is a place on it, x running in from the door; `at` the middle of it in the room.
export function worldsWall(kit, dado, deep) {
  const { room, ctx, f, own, light, scale, porch } = kit, y = 2.68, x0 = 0.1, R = 1.4;
  const c = dado.on([x0, y, 0]);
  const sky = light(std('#FFFFFF', { rough: 0.3, metal: 0.1, flat: false }));
  sky.map = canvasTex(768, 768, night);
  c.put(sky, new THREE.CircleGeometry(R - 0.05, 72), [0, 0, 0.022]);
  // Its rim: a deep turned moulding, a silvered ring of the year, a rope of beads.
  c.put(f.walnut, lathe([[R + 0.16, 0], [R + 0.155, 0.045], [R + 0.13, 0.07], [R + 0.105, 0.062], [R + 0.095, 0.05], [R - 0.01, 0.05], [R - 0.025, 0.066], [R - 0.045, 0.06], [R - 0.055, 0.02]], 84, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  c.put(scale(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'], 28), dial(R + 0.005, R + 0.088, 84), [0, 0, 0.0525]);
  for (const r of [R - 0.002, R + 0.094]) c.put(f.brass, hoop(r, 0.006, 60, 3), [0, 0, 0.052]);
  if (!kit.plain) for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; c.put(f.brass, lathe([[0.011, 0], [0.008, 0.008], [0, 0.011]], 6, { fine: true }), [Math.sin(a) * (R + 0.137), Math.cos(a) * (R + 0.137), 0.068], [Math.PI / 2, 0, 0]); }
  // The sun: a lens of the ship's own light in a collar of beaten rays.
  const hot = ctx.mats.lens.clone();
  c.put(f.brass, starry(16, 0.4, 0.235, 0.05, 0), [0, 0, 0.03]);
  c.put(f.worn, starry(16, 0.33, 0.22, 0.062, TAU / 32), [0, 0, 0.032]);
  c.put(f.brass, lathe([[0.25, 0.05], [0.25, 0.1], [0.235, 0.125], [0.21, 0.13], [0.196, 0.118], [0.196, 0.1]], 48, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  c.put(hot, new THREE.CircleGeometry(0.2, 40), [0, 0, 0.108]);
  for (const s of [0, 1, 2]) c.put(f.brass, hoop(0.05 + s * 0.05, 0.003, 28, 3), [0, 0, 0.11]);
  // Each round a rail on posts, its world on an arm that goes about it at a pace of its own.
  const skins = light(std('#FFFFFF', { rough: 0.32, flat: false, emissive: '#1A130C' }));
  skins.map = canvasTex(640, 128, worlds);
  const turns = [];
  [[0.49, 0.045, 0.021, 1.1], [0.66, 0.062, 0.0145, 4.0], [0.86, 0.078, 0.0105, 2.35], [1.06, 0.06, 0.0078, 5.6], [1.24, 0.105, 0.0049, 0.4]].forEach(([r, q, pace, start], k) => {
    c.put(f.brass, hoop(r, 0.0065, 52, 3), [0, 0, 0.056]);
    for (let j = 0; j < 6; j += 1) { const a = ((j + k * 0.4) / 6) * TAU; c.put(f.worn, lathe([[0.011, 0.022], [0.006, 0.05], [0, 0.064]], 6, { fine: true }), [Math.sin(a) * r, Math.cos(a) * r, 0], [Math.PI / 2, 0, 0]); }
    const g = new THREE.Group();
    g.position.set(PORCH.left, y, -(PORCH.front + deep / 2) - x0);
    g.rotation.y = Math.PI / 2;
    room.add(g);
    const spin = new THREE.Group();
    g.add(spin);
    const s = stack(spin), z = 0.082 + q * 0.35;
    s.put(f.worn, bar([0, 0.24, 0.072], [0, r, 0.072], 0.0055, 7, 0.0035));
    s.put(f.brass, lathe([[q * 1.12, 0], [q * 1.16, 0.008], [q * 1.05, 0.02], [q * 0.98, 0.016]], 30, { fine: true }), [0, r, z - 0.012], [Math.PI / 2, 0, 0]);
    const ball = new THREE.SphereGeometry(q, 18, 14, 0, Math.PI), uv = ball.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, (k + 0.02 + uv.getX(i) * 0.96) / 5);
    s.put(skins, ball, [0, r, z]);
    if (k === 4) s.put(f.brass, dial(q * 1.3, q * 1.95, 48), [0, r, z + 0.03], [-1.12, 0.3, 0]);
    if (k === 2) { s.put(f.worn, hoop(0.13, 0.0025, 28, 3), [0, r, z]); s.put(own.silver, new THREE.SphereGeometry(0.019, 14, 9), [0.13, r, z], [0, 0, 0], 1, '#E8E8EC'); }
    s.done();
    turns.push([spin, pace, start]);
  });
  // The ship's own lamps in the four corners, and between them on either side a dial.
  const big = roundel(0.46, 0.04), amber = ctx.mats.lens.clone(), rim = light(std('#FFFFFF', { rough: 0.42, metal: 0.5, flat: false, emissive: '#3A2410' }));
  rim.map = rim.bumpMap = rim.emissiveMap = ctx.mats.fins.map; rim.bumpScale = 3;
  const lit = lathe([[0.275, 0.042], [0.27, 0.058], [0.252, 0.066], [0.24, 0.05]], 28, { fine: true });
  for (const x of [-1.8, 1.86]) for (const up of [1.46, 3.86]) { const p = dado.on([x, up, 0.004]); p.put(rim, big.frame); p.put(f.brass, lit, [0, 0, 0], [Math.PI / 2, 0, 0]); p.put(amber, new THREE.CircleGeometry(0.242, 36), [0, 0, 0.026]); for (const s of [0.09, 0.165]) p.put(f.worn, hoop(s, 0.0035, 24, 3), [0, 0, 0.028]); }
  const faces = light(std('#FFFFFF', { rough: 0.4, flat: false }));
  faces.map = canvasTex(640, 320, (pen) => { pen.save(); pen.scale(0.625, 0.625); weather(pen, 1024, 512); pen.restore(); });
  const needles = [];
  for (const [k, x] of [[0, -1.8], [1, 1.86]]) {
    const p = dado.on([x, 2.66, 0]), disc = new THREE.CircleGeometry(0.165, 40), uv = disc.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, (k + uv.getX(i)) / 2);
    p.put(f.walnut, lathe([[0.235, 0], [0.235, 0.025], [0.215, 0.045], [0.19, 0.04]], 32, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    p.put(f.brass, lathe([[0.2, 0.038], [0.196, 0.062], [0.178, 0.07], [0.165, 0.052], [0.163, 0.04]], 32, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    p.put(faces, disc, [0, 0, 0.044]);
    p.put(f.brass, bar([0, 0.235, 0.02], [0, 0.3, 0.02], 0.006, 8)); p.put(f.brass, starry(6, 0.034, 0.014, 0.01), [0, 0.31, 0.018]);
    // Below it a slender glass of spirit in its case.
    p.put(f.walnut, slab(0.07, 0.42, 0.026, 0.01), [0, -0.5, 0]); p.put(own.silver, slab(0.042, 0.36, 0.003, 0.001), [0, -0.5, 0.026], [0, 0, 0], 1, '#E8E2CC');
    p.put(own.plain, bar([0, -0.66, 0.034], [0, -0.66 + [0.24, 0.17][k], 0.034], 0.0035, 7), [0, 0, 0], [0, 0, 0], 1, ['#C02A1C', '#2A5AC0'][k]); p.put(own.plain, new THREE.SphereGeometry(0.01, 12, 8), [0, -0.665, 0.034], [0, 0, 0], 1, ['#C02A1C', '#2A5AC0'][k]);
    for (let j = 0; j < 15; j += 1) p.put(own.plain, slab(j % 5 ? 0.008 : 0.015, 0.0016, 0.0006, 0.0003), [0.013, -0.64 + j * 0.02, 0.0288], [0, 0, 0], 1, '#20140C');
    const g = new THREE.Group(); g.position.set(PORCH.left + 0.054, 2.66, -(PORCH.front + deep / 2) - x); g.rotation.y = Math.PI / 2; room.add(g);
    const hand = new THREE.Group(); g.add(hand); const h = stack(hand); h.put(f.iron, slab(0.007, 0.15, 0.003, 0.001), [0, 0.05, 0]); h.put(f.brass, lathe([[0.013, 0], [0.01, 0.007], [0, 0.009]], 14, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]); h.done(); needles.push(hand);
  }
  return (t) => {
    for (const [spin, pace, start] of turns) spin.rotation.z = -(start + t * pace * 2);
    needles[0].rotation.z = 0.9 + 0.12 * Math.sin(t * 0.31) + 0.05 * Math.sin(t * 1.7);
    needles[1].rotation.z = -1.35 + 0.09 * Math.sin(t * 0.23);
  };
}
