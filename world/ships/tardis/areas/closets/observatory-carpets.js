// The observatory's carpets, knotted with a pile one could lose a pin in (areas/fireside.js): a long one bent to the
// drum before the desk, its field the twelve beasts of a sky, and a runner in from the door by the light of
// a moon that fills and wanes along it.
import { THREE, std, canvasTex, FLOOR_UP } from './kit.js';
import { TAU, hash, star, swept, engrave } from './starry.js';
import { tufted, drawFringe } from '../fireside.js';
import { RAD, sector } from './observatory-parts.js';

const TALL = 0.015, LAYERS = 6;
const join = (pieces) => { const made = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(pieces.flatMap((g) => [...g.toNonIndexed().attributes[name].array]), size)); return made; };
// The wool's own unevenness: dye lots, a worn way through it, every knot a little its own.
function worn(pen, w, h, seed) {
  for (let k = 0; k < h; k += 1) { pen.fillStyle = hash(k * 3 + seed) > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,240,210,0.035)'; pen.fillRect(0, k, w, 1); }
  for (let k = 0; k < 60; k += 1) { const x = hash(k * 3 + seed) * w, y = hash(k * 5 + seed) * h, r = 20 + hash(k) * 90, g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 2 ? 'rgba(20,10,8,0.13)' : 'rgba(220,196,150,0.09)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
}
const banded = (pen, w, h, list) => { for (const [inset, tone] of list) { pen.fillStyle = tone; pen.fillRect(inset, inset, w - 2 * inset, h - 2 * inset); } };
function beasts(pen, w, h) {
  banded(pen, w, h, [[0, '#4A1412'], [8, '#C79A4A'], [13, '#7A1E18'], [58, '#C79A4A'], [63, '#0F1A40'], [68, '#D8C08A'], [71, '#16245A']]);
  // Its border: stars and little moons by turns, all round.
  const edge = [];
  for (let k = 0; k < 26; k += 1) for (const y of [36, h - 36]) edge.push([((k + 0.5) / 26) * (w - 74) + 37, y]);
  for (let k = 1; k < 6; k += 1) for (const x of [36, w - 36]) edge.push([x, 36 + (k / 6) * (h - 72)]);
  edge.forEach(([x, y], k) => { pen.fillStyle = k % 4 < 2 ? '#E2BE72' : '#D8C8A4'; if (k % 4 < 2) star(pen, x, y, 17, 8, 0); else { pen.beginPath(); pen.arc(x, y, 11, 0, TAU); pen.fill(); pen.fillStyle = '#7A1E18'; pen.beginPath(); pen.arc(x + 5, y - 2, 9, 0, TAU); pen.fill(); } });
  for (let k = 0; k < 190; k += 1) { pen.fillStyle = ['#D8C08A', '#7E94C4', '#B8622E'][k % 3]; star(pen, 90 + hash(k * 3) * (w - 180), 86 + hash(k * 7) * (h - 172), 2.5 + 5 * hash(k) ** 3, 4 + (k % 3), k); }
  // Three great roses of the hours, and the beasts between them.
  for (const [k, u] of [0.18, 0.5, 0.82].entries()) {
    const x = u * w, y = h / 2, r = k === 1 ? h * 0.33 : h * 0.27;
    for (const [q, tone] of [[1, '#C79A4A'], [0.96, '#7A1E18'], [0.76, '#D8C08A'], [0.73, '#0F1A40']]) { pen.fillStyle = tone; pen.beginPath(); pen.arc(x, y, r * q, 0, TAU); pen.fill(); }
    for (let j = 0; j < 24; j += 1) { const a = (j / 24) * TAU; pen.fillStyle = j % 2 ? '#D8C08A' : '#E2BE72'; star(pen, x + Math.sin(a) * r * 0.86, y - Math.cos(a) * r * 0.86, r * 0.062, j % 2 ? 4 : 6, a); }
    pen.fillStyle = '#C79A4A'; star(pen, x, y, r * 0.7, 16, 0); pen.fillStyle = '#7A1E18'; star(pen, x, y, r * 0.56, 8, 0.2); pen.fillStyle = '#E2BE72'; pen.beginPath(); pen.arc(x, y, r * 0.17, 0, TAU); pen.fill(); pen.fillStyle = '#0F1A40'; star(pen, x, y, r * 0.13, 6, 0);
  }
  ['lion', 'swan', 'bull', 'hare'].forEach((name, k) => engrave(pen, name, w * [0.075, 0.34, 0.66, 0.925][k], h / 2, h * (k % 3 ? 0.235 : 0.15), { ink: '#E2C486', gold: '#F4E4B4', wash: 'rgba(200,150,80,0.3)', hatch: 0, fine: 4, weld: true }));
  worn(pen, w, h, 5);
}
function moons(pen, w, h) {
  banded(pen, w, h, [[0, '#0B1230'], [7, '#C79A4A'], [11, '#17265E'], [44, '#C79A4A'], [48, '#6E1A18'], [52, '#7A1E18']]);
  for (let k = 0; k < 30; k += 1) for (const x of [27, w - 27]) { pen.fillStyle = k % 2 ? '#D8C08A' : '#C79A4A'; star(pen, x, ((k + 0.5) / 30) * (h - 50) + 25, k % 2 ? 8 : 12, k % 2 ? 4 : 8, 0); }
  for (let k = 0; k < 7; k += 1) for (const y of [27, h - 27]) { pen.fillStyle = '#C79A4A'; star(pen, 60 + (k / 6) * (w - 120), y, 11, 8, 0); }
  for (let k = 0; k < 7; k += 1) {
    const x = w / 2, y = 116 + (k / 6) * (h - 232), r = 44 - Math.abs(k - 3) * 2, age = (k + 1) / 8, c = Math.cos(age * TAU), s = age < 0.5 ? 1 : -1;
    pen.fillStyle = '#C79A4A'; pen.beginPath(); pen.arc(x, y, r + 8, 0, TAU); pen.fill(); pen.fillStyle = '#0F1A40'; pen.beginPath(); pen.arc(x, y, r + 4, 0, TAU); pen.fill();
    pen.fillStyle = '#E8DCBC'; pen.beginPath(); for (let i = 0; i <= 40; i += 1) { const a = -Math.PI / 2 + (i / 40) * Math.PI; pen.lineTo(x + s * Math.cos(a) * r, y + Math.sin(a) * r); } for (let i = 40; i >= 0; i -= 1) { const a = -Math.PI / 2 + (i / 40) * Math.PI; pen.lineTo(x + s * c * Math.cos(a) * r, y + Math.sin(a) * r); } pen.fill();
    for (const e of [-1, 1]) { pen.fillStyle = '#D8C08A'; star(pen, x + e * w * 0.24, y + 4, 11, 6, 0); pen.fillStyle = '#C79A4A'; star(pen, x + e * w * 0.2, y + (h - 232) / 12, 7, 4, 0); }
  }
  worn(pen, w, h, 31);
}

export function carpets({ drum, room, light, plain }) {
  const wool = (map) => { map.anisotropy = 8; const m = std('#E8DED2', { rough: 0.96, flat: false }); m.map = map; return light(tufted(m, TALL)); };
  const lay = (parent, material, sheets, y, name) => { const rug = new THREE.Mesh(join(plain ? [sheets(TALL / 2)] : Array.from({ length: LAYERS }, (_, k) => sheets((TALL * (LAYERS - 1 - k)) / (LAYERS - 1)))), material); rug.name = name; rug.position.y = y; parent.add(rug); return rug; };
  const cord = (parent, stations, y, tone) => { const m = light(std(tone, { rough: 0.95, flat: false })); const rope = new THREE.Mesh(swept(stations, [[-0.008, 0], [-0.007, TALL], [0.003, TALL * 1.15], [0.009, TALL * 0.6], [0.01, 0]].reverse(), false), m); rope.position.y = y; parent.add(rope); };
  const fringe = (parent, wide, at, turn, seed) => {
    if (plain) return;
    for (const layer of [0, 1]) {
      const m = std(['#9A886A', '#D0BE98'][layer], { rough: 0.95, flat: false }); m.map = canvasTex(1024, 72, drawFringe(seed + layer)); m.alphaTest = 0.4; m.side = THREE.DoubleSide;
      const g = new THREE.PlaneGeometry(wide - 0.02, 0.085, 1, 2).translate(0, -0.0425, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setY(i, Math.max(0.002 + layer * 0.002, 0.011 + layer * 0.002 - Math.abs(p.getZ(i)) * 0.14));
      const one = new THREE.Mesh(g, light(m)); one.position.set(...at); one.rotation.y = turn; parent.add(one);
    }
  };
  // Before the desk, from the shelves on one side of it to the shelves on the other.
  const [r0, r1, a0, a1] = [3.42, 4.78, 53, 103], y = FLOOR_UP + 0.002, segs = 26;
  const bowed = (up) => { const g = sector(r0, r1, a0, a1, { segs, y: up }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 1 - (i % (segs + 1)) / segs, i > segs ? 1 : 0); return g; };
  lay(drum, wool(canvasTex(1536, 420, beasts)), bowed, y, 'observatory-carpet');
  for (const [r, s] of [[r0, -1], [r1, 1]]) cord(drum, Array.from({ length: 33 }, (_, k) => { const a = (a0 + ((a1 - a0) * k) / 32) * RAD; return { at: [r * Math.sin(a), 0, r * Math.cos(a)], side: [s * Math.sin(a), 0, s * Math.cos(a)], out: [0, 1, 0] }; }), y, '#4A1412');
  for (const [a, s, seed] of [[a0, -1, 91], [a1, 1, 97]]) { const q = a * RAD, r = (r0 + r1) / 2; fringe(drum, r1 - r0, [r * Math.sin(q), y, r * Math.cos(q)], q + (s * Math.PI) / 2, seed); }
  // In from the door, stopping short of the arch.
  const [x, d0, d1] = [0.43, 1.32, 3.72];
  const strip = (up) => { const g = new THREE.PlaneGeometry(2 * x, d1 - d0).rotateX(-Math.PI / 2).translate(0, up, -(d0 + d1) / 2); return g; };
  lay(room, wool(canvasTex(360, 1004, moons)), strip, 0.004, 'observatory-runner');
  for (const s of [-1, 1]) cord(room, [d0, d1].map((d) => ({ at: [s * x, 0, -d], side: [s, 0, 0], out: [0, 1, 0] })), 0.004, '#0B1230');
  fringe(room, 2 * x, [0, 0.004, -d0], 0, 101); fringe(room, 2 * x, [0, 0.004, -d1], Math.PI, 107);}
