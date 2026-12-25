// What the observatory's founder cast and gilded: the dome's ribs, moulded, with a leaf at each foot, a boss wherever a
// ring crosses and little lamps like stars between; and the great comet that climbs the wall with the stair.
import { THREE, std, basic, canvasTex } from './kit.js';
import { TAU, SERIF, hash, swept, bar, slab } from './starry.js';
import { starry as rayed } from './starcharts-parts.js';
import { DRUM } from './observatory-plan.js';
import { RAD, lathe, aimed } from './observatory-parts.js';

const RIB = [[-0.09, 0], [-0.08, 0.026], [-0.052, 0.034], [-0.05, 0.07], [-0.066, 0.082], [-0.066, 0.096], [-0.056, 0.1], [0.056, 0.1], [0.066, 0.096], [0.066, 0.082], [0.05, 0.07], [0.052, 0.034], [0.08, 0.026], [0.09, 0]].reverse();
const FACE = 6, TILE = 0.36;                          // which side of it faces the room, and how much of its length one leaf and flower take
// What is cast on that side: a plait of two bands, a flower in each eye of it, a leaf either side of every crossing.
function plaited(pen, w, h) {
  pen.fillStyle = '#5A3410'; pen.fillRect(0, 0, w, h);
  const line = (wide, tone, off) => { pen.strokeStyle = tone; pen.lineWidth = wide; for (const s of [-1, 1]) { pen.beginPath(); for (let y = -8; y <= h + 8; y += 4) { const x = w / 2 + s * Math.sin((y / h) * TAU) * w * 0.3 + off; if (y < 0) pen.moveTo(x, y); else pen.lineTo(x, y); } pen.stroke(); } };
  for (const [y, s] of [[0, 1], [0, -1], [h / 2, 1], [h / 2, -1], [h, 1], [h, -1]]) for (const [tone, k] of [['#8A5A22', 1], ['#D8A450', 0.62]]) { pen.fillStyle = tone; pen.beginPath(); pen.ellipse(w / 2 + s * w * 0.3, y, w * 0.13 * k, h * 0.085 * k, s * 0.5, 0, TAU); pen.fill(); }
  line(17, '#2E1806', 0); line(12, '#B47C34', 0); line(4, '#F0C878', -1.5);
  for (const y of [h / 4, (h * 3) / 4]) { for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; pen.fillStyle = '#C89446'; pen.beginPath(); pen.ellipse(w / 2 + Math.cos(a) * 11, y + Math.sin(a) * 11, 8, 5, a, 0, TAU); pen.fill(); } pen.fillStyle = '#F6D690'; pen.beginPath(); pen.arc(w / 2, y, 5, 0, TAU); pen.fill(); }
  for (const x of [5, w - 5]) { pen.fillStyle = '#C08A3E'; pen.fillRect(x - 5, 0, 10, h); for (let y = 6; y < h; y += 12) { pen.fillStyle = '#F2CE86'; pen.beginPath(); pen.arc(x, y, 4, 0, TAU); pen.fill(); } }
}
const RINGS = [0.8, 0.55, 0.31];
// The ribs, in the dome's own frame: `station` a place on it by bearing and by how far down from the crown, `open` whether
// that is in the slit, `edge` how far down the dome goes. Returns the lamps' own light, to be drawn in and out.
export function ribs({ pile, f, light, plain, station, open, edge }) {
  const cast = light(std('#FFFFFF', { rough: 0.34, metal: 0.82, flat: false })), long = (j) => Math.hypot(RIB[j + 1][0] - RIB[j][0], RIB[j + 1][1] - RIB[j][1]);
  cast.map = cast.bumpMap = canvasTex(128, 384, plaited); cast.bumpScale = 3;
  cast.map.wrapS = cast.map.wrapT = THREE.RepeatWrapping;
  let before = 0; for (let j = 0; j < FACE; j += 1) before += long(j);
  const fitted = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) - before) / long(FACE), uv.getY(i) / TILE); return g; };
  const halo = basic('#FFC070', { transparent: true, depthWrite: false }); halo.blending = THREE.AdditiveBlending;
  halo.map = canvasTex(64, 64, (pen, w) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, w); const g = pen.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2); g.addColorStop(0, '#B08050'); g.addColorStop(0.25, '#4A3018'); g.addColorStop(1, '#000000'); pen.fillStyle = g; pen.fillRect(0, 0, w, w); });
  const lit = basic('#FFFFFF'); lit.vertexColors = true;
  const boss = lathe([[0.1, 0], [0.104, 0.018], [0.074, 0.03], [0.05, 0.052], [0, 0.066]], 12, { fine: true });
  const petals = rayed(8, 0.19, 0.1, 0.04).rotateX(-Math.PI / 2), cup = lathe([[0.03, 0], [0.056, 0.024], [0.05, 0.034]], 9, { fine: true }), spark = rayed(6, 0.074, 0.03, 0.05).rotateX(-Math.PI / 2), leaf = new THREE.OctahedronGeometry(1, 0);
  const proud = (st, by) => st.at.map((v, i) => v + st.out[i] * by), face = (st) => aimed(st.out, [0, 0.3, 1]);
  for (let k = 0; k < 16; k += 1) {
    const az = ((k + 0.5) / 16) * TAU, stations = [];
    for (let j = 0; j <= 60; j += 1) {
      const st = station(az, edge * (1 - j / 60));
      if (open(st) || j > 57) break;
      if (j % 8 === 0 || open(station(az, edge * (1 - (j + 1) / 60))) || j === 57) stations.push(st);
    }
    if (stations.length > 1) pile.put(cast, fitted(swept(stations, RIB, false)));
    RINGS.forEach((psi) => { const st = station(az, edge * psi); if (open(st)) return; pile.put(f.worn, petals, proud(st, 0.092), face(st)); pile.put(f.brass, boss, proud(st, 0.1), face(st)); });
    [0.905, 0.735, 0.615, 0.43].forEach((psi, j) => { const st = station(az, edge * psi); if (open(st) || open(station(az, edge * (psi - 0.03)))) return; pile.put(f.brass, cup, proud(st, 0.098), face(st)); pile.put(halo, new THREE.PlaneGeometry(0.52, 0.52).rotateX(-Math.PI / 2), proud(st, 0.2), face(st)); pile.put(lit, spark, proud(st, 0.126), face(st), 1, ['#FFE2A6', '#FFD088', '#FFF0CC', '#FFDA98'][(k + j) % 4]); });
    // The leaf it springs from, five blades and a bud.
    if (plain) continue;
    const st = station(az, edge * 0.965), q = pile.on(proud(st, 0.1), face(st));
    for (let j = -2; j <= 2; j += 1) { const a = j * 0.52, long = 0.13 - 0.018 * Math.abs(j); q.put(j % 2 ? f.brass : f.worn, leaf, [Math.sin(a) * long * 0.8, 0.012, -Math.cos(a) * long * 0.8], [0, -a, 0], [0.026, 0.02, long * 0.62]); }
    q.put(f.brass, lathe([[0.034, 0], [0.036, 0.016], [0.02, 0.034], [0, 0.04]], 10, { fine: true }), [0, 0, 0.012]);
  }
  return lit;
}

///////////////
// The comet
///////////////

function named(pen, w, h) {
  pen.fillStyle = '#C89A4C'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 120; k += 1) { pen.fillStyle = k % 2 ? 'rgba(80,46,14,0.16)' : 'rgba(255,240,200,0.18)'; pen.fillRect(hash(k * 3.1) * w, hash(k * 5.3) * h, 10 + hash(k) * 60, 1); }
  pen.strokeStyle = pen.fillStyle = '#241406'; pen.lineWidth = 2.4; pen.strokeRect(7, 7, w - 14, h - 14);
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  pen.font = '700 34px ' + SERIF; pen.fillText('THE GREAT COMET', w / 2, h * 0.36); pen.font = 'italic 600 22px ' + SERIF; pen.fillText('drawn from the life. It drew back', w / 2, h * 0.72);
}
// Its head over the stair's foot, its tail streaming up the wall as the treads do, in brass, bronze and silver, and stars about it.
export function comet({ wall, f, own, light, glow }) {
  const X = (a) => (180 - a) * RAD * DRUM.r, at = (s, off, z) => [X(-127 - 42 * s), 2.86 + 1.2 * s ** 0.86 + off, z];
  const head = wall.on(at(0, 0, 0), [0, 0, 0], 1.25);
  head.put(f.worn, rayed(24, 0.36, 0.17, 0.05), [0, 0, 0.012]);
  head.put(own.silver, rayed(16, 0.25, 0.13, 0.075), [0, 0, 0.02], [0, 0, 0.1], 1, '#D8DCE6');
  head.put(f.brass, lathe([[0.13, 0.05], [0.134, 0.075], [0.12, 0.094], [0.098, 0.096], [0.09, 0.08]], 40, { fine: true }), [0, 0, 0], [Math.PI / 2, 0, 0]);
  head.put(glow, new THREE.SphereGeometry(0.088, 24, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), [0, 0, 0.076]);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; head.put(f.brass, bar([Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.09], [0, 0, 0.13], 0.004, 6)); }
  // The tail: long leaves beaten to a ridge, that leave together and part as they go, the lesser ones laid over the greater.
  const leaf = (points, wide, high) => {
    const position = [], n = points.length - 1, row = points.map((p, k) => {
      const a = points[Math.max(0, k - 1)], b = points[Math.min(n, k + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]), w = wide * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * (k / n) ** 0.8)) ** 0.8 + 0.002, [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      return [[p[0] - nx * w, p[1] - ny * w, p[2]], [p[0], p[1], p[2] + high * (0.25 + 0.75 * w / wide)], [p[0] + nx * w, p[1] + ny * w, p[2]]];
    });
    for (let k = 0; k < n; k += 1) for (const j of [0, 1]) { const [a, b, c, d] = [row[k][j], row[k][j + 1], row[k + 1][j], row[k + 1][j + 1]]; for (const v of [a, c, b, b, c, d]) position.push(...v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(position.flatMap((_, i) => (i % 3 === 2 ? [] : [position[i]])), 2)); g.computeVertexNormals(); return g;
  };
  for (const [many, from, wide, z] of [[8, 0.62, 0.05, 0.012], [7, 0.4, 0.034, 0.03], [6, 0.2, 0.026, 0.044]]) for (let i = 0; i < many; i += 1) {
    const e = i - (many - 1) / 2, share = e / (many / 2), long = from + 0.34 * hash(i * 7 + many) * (from > 0.3 ? 1 : 0.5), N = 11;
    const points = Array.from({ length: N + 1 }, (_, k) => { const s = 0.03 + (long * k) / N; return at(s, share * (0.12 + 0.5 * s ** 1.05) + 0.03 * Math.sin(s * 8 + i * 1.3) * Math.min(1, s * 3), z); });
    wall.put(many === 7 ? own.silver : i % 2 ? f.brass : f.worn, leaf(points, wide * (1.15 - 0.4 * Math.abs(share)), 0.022), [0, 0, 0], [0, 0, 0], 1, '#D8D8DC');
    if (many === 8) wall.put(own.silver, rayed(8, 0.05, 0.018, 0.016), at(0.03 + long + 0.02, share * (0.12 + 0.5 * (long + 0.05) ** 1.05) + 0.03 * Math.sin((long + 0.03) * 8 + i * 1.3), 0.008), [0, 0, i]);
  }
  for (let k = 0; k < 34; k += 1) {
    const s = -0.13 + 1.1 * hash(k * 2.3), off = (hash(k * 5.9) - 0.5) * 1.5, [x, y, z] = at(Math.max(0, s), off, 0.004), low = Math.max(0, 42 * Math.max(0, s) + 4.5) * 0.0585 + 1.25;
    if (y > 4.12 || y < low || Math.abs(off) < 0.08 + 0.42 * Math.max(0.3, s)) continue;
    wall.put(k % 3 ? f.brass : own.silver, rayed([8, 6, 5][k % 3], 0.024 + 0.04 * hash(k * 9) ** 2, 0.01 + 0.012 * hash(k * 9) ** 2, 0.014), [x + (s < 0 ? s * -4.1 * -1 : 0), y, z], [0, 0, k], 1, '#ECE8DC');
  }
  const words = light(std('#FFFFFF', { rough: 0.3, metal: 0.7, flat: false })); words.map = canvasTex(512, 96, named);
  const plate = wall.on([X(-127), 2.27, 0]);
  plate.put(f.walnut, slab(0.44, 0.105, 0.016, 0.008)); plate.put(words, new THREE.PlaneGeometry(0.4, 0.075), [0, 0, 0.0172]);
  for (const s of [-1, 1]) plate.put(f.brass, lathe([[0.006, 0], [0.005, 0.004], [0, 0.005]], 9, { fine: true }), [s * 0.209, 0, 0.016], [Math.PI / 2, 0, 0]);
}
