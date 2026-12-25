// The observatory's carpets, knotted with a pile one could lose a pin in (areas/carpets.js): a long one bent to the
// drum before the desk, its field the twelve beasts of a sky, and a runner in from the door by the light of
// a moon that fills and wanes along it.
import { THREE, std, canvasTex, FLOOR_UP } from './kit.js';
import { TAU, hash, star, engrave } from './starry.js';
import { woolly, flatPile, cord, cordWool, squarePath, endFringe } from '../carpets.js';
import { RAD, sector } from './observatory-parts.js';

const TALL = 0.014;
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
  for (const [k, u] of [0.23, 0.5, 0.77].entries()) {
    const x = u * w, y = h / 2, r = k === 1 ? h * 0.27 : h * 0.225;
    for (const [q, tone] of [[1, '#C79A4A'], [0.96, '#7A1E18'], [0.76, '#D8C08A'], [0.73, '#0F1A40']]) { pen.fillStyle = tone; pen.beginPath(); pen.arc(x, y, r * q, 0, TAU); pen.fill(); }
    for (let j = 0; j < 24; j += 1) { const a = (j / 24) * TAU; pen.fillStyle = j % 2 ? '#D8C08A' : '#E2BE72'; star(pen, x + Math.sin(a) * r * 0.86, y - Math.cos(a) * r * 0.86, r * 0.062, j % 2 ? 4 : 6, a); }
    pen.fillStyle = '#C79A4A'; star(pen, x, y, r * 0.7, 16, 0); pen.fillStyle = '#7A1E18'; star(pen, x, y, r * 0.56, 8, 0.2); pen.fillStyle = '#E2BE72'; pen.beginPath(); pen.arc(x, y, r * 0.17, 0, TAU); pen.fill(); pen.fillStyle = '#0F1A40'; star(pen, x, y, r * 0.13, 6, 0);
  }
  ['lion', 'swan', 'bull', 'hare'].forEach((name, k) => engrave(pen, name, w * [0.098, 0.36, 0.64, 0.902][k], h / 2, h * (k % 3 ? 0.105 : 0.115), { ink: '#E2C486', gold: '#F4E4B4', wash: 'rgba(200,150,80,0.3)', hatch: 0, fine: 3.4, weld: true }));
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

export function carpets({ drum, room, light }) {
  // Two dots of the picture to a knot, so that each is tied in one colour; `size` in metres, across and up it.
  const wool = (size, dots, draw, by) => { const m = std('#E8DED2', { rough: 0.96, flat: false }); m.map = canvasTex(...dots, draw); m.map.anisotropy = 8; return light(woolly(m, { size, tall: TALL, cell: (size[0] * 2) / dots[0], bald: 0.45, by })); };
  const lay = (parent, shape, material, name) => { const rug = new THREE.Mesh(shape, material); rug.name = name; parent.add(rug); };
  const tones = { band: '#A8926A', warp: '#C8AE80', tip: '#B09468' };
  // Before the desk, from the shelves on one side of it to the shelves on the other.
  const [r0, r1, a0, a1] = [3.42, 4.78, 53, 103], segs = 30, long = ((r0 + r1) / 2) * (a1 - a0) * RAD;
  const bowed = sector(r0, r1, a0, a1, { segs, y: TALL }), uv = bowed.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 1 - (i % (segs + 1)) / segs, i > segs ? 1 : 0);
  const desk = new THREE.Group();
  desk.position.y = FLOOR_UP + 0.002;
  drum.add(desk);
  lay(desk, bowed, wool([long, r1 - r0], [1536, 584], beasts, 'observatory'), 'observatory-carpet');
  // Its edge: out along the far side, across the end, back along the near one.
  const edge = [];
  const turn = (r, a, b) => { for (let k = 0; k <= 30; k += 1) { const q = (a + ((b - a) * k) / 30) * RAD, s = r === r1 ? 1 : -1; edge.push({ at: [Math.sin(q) * r, Math.cos(q) * r], out: [s * Math.sin(q), s * Math.cos(q)] }); } };
  const across = (a, s) => { const q = a * RAD; for (const r of s > 0 ? [r1, r0] : [r0, r1]) edge.push({ at: [Math.sin(q) * r, Math.cos(q) * r], out: [s * Math.cos(q), -s * Math.sin(q)] }); };
  turn(r1, a0, a1); across(a1, 1); turn(r0, a1, a0); across(a0, -1);
  lay(desk, cord([...edge, edge[0]], TALL), light(cordWool(['#4A1412', '#A87A38'])), 'observatory-cord');
  const one = new THREE.Group();
  endFringe(one, 0, (r1 - r0) / 2, TALL, { ends: [1], seed: 91, finish: light, tones });
  for (const [a, s] of [[a0, -1], [a1, 1]]) { const q = a * RAD, r = (r0 + r1) / 2, end = s < 0 ? one : one.clone(); end.position.set(Math.sin(q) * r, 0, Math.cos(q) * r); end.rotation.y = q + (s < 0 ? Math.PI : 0); desk.add(end); }
  // In from the door, stopping short of the arch.
  const [x, d0, d1] = [0.43, 1.32, 3.72], run = new THREE.Group();
  run.position.set(0, 0.004, -(d0 + d1) / 2);
  room.add(run);
  lay(run, flatPile(2 * x, d1 - d0, TALL), wool([2 * x, d1 - d0], [360, 1004], moons, 'observatory'), 'observatory-runner');
  lay(run, cord(squarePath(x, (d1 - d0) / 2), TALL), light(cordWool(['#0B1230', '#A87A38'])), 'observatory-cord');
  const ends = new THREE.Group();
  ends.rotation.y = Math.PI / 2;
  run.add(ends);
  endFringe(ends, (d1 - d0) / 2, x, TALL, { seed: 101, finish: light, tones });
}
