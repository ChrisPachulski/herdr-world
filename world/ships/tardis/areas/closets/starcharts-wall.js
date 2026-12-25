// The star chart room's wall of charts: four bays of pigeonholes, no two bays divided alike, over plan
// chests, under a cornice; a shaded lamp to each bay above and below, and a ladder on a rail. The light
// is worked out hole by hole: it falls in past the edges of each, and what lies deep lies dark.
import { THREE, std, basic, canvasTex } from './kit.js';
import { TAU, SERIF, hash, turned, slab, bar, bent, hoop, engrave, star } from './starry.js';
import { gallifreyan } from '../../kit.js';
import { KIND, chart, settle } from './starcharts-scrolls.js';
import { PALE, fine, flat, touch, moulded, starry, run, upright, bayed, tagged, slipped, held, chest, ladder, ream, track } from './starcharts-parts.js';

const X0 = -2, FROM = 2.46, W = 1.87, D = 0.4, BAYS = 4, PIL = 0.06, LONG = BAYS * W;
// Each bay's rows of holes from the lowest up: from, to, how many across.
const ROWS = [
  [[0.95, 1.4, 3], [1.4, 1.74, 4], [1.74, 2.06, 5], [2.06, 2.43, 4], [2.43, 2.8, 4], [2.99, 3.43, 4], [3.43, 3.8, 5], [3.8, 4.33, 3], [4.33, 4.87, 4]],
  [[0.95, 1.33, 4], [1.33, 1.63, 6], [1.63, 2.05, 4], [2.05, 2.4, 4], [2.4, 2.8, 3], [2.99, 3.36, 4], [3.36, 3.82, 4], [3.82, 4.3, 3], [4.3, 4.87, 4]],
  [[0.95, 1.38, 4], [1.38, 1.78, 4], [1.78, 2.06, 7], [2.06, 2.46, 3], [2.46, 2.8, 4], [2.99, 3.46, 3], [3.46, 3.86, 4], [3.86, 4.36, 4], [4.36, 4.87, 3]],
  [[0.95, 1.31, 4], [1.31, 1.75, 3], [1.75, 2.11, 4], [2.11, 2.43, 5], [2.43, 2.8, 4], [2.99, 3.4, 4], [3.4, 3.88, 3], [3.88, 4.28, 5], [4.28, 4.87, 4]],
];
const LADDER = 5.02, RAIL = [4.66, 0.62];
// The lamps' middles, in the room: over the lower holes from the middle moulding, over the upper from the cornice.
const spread = (b) => FROM + (b + 0.5) * W;
export const LAMPS = [0, 1, 2, 3].flatMap((b) => [[X0 + 0.7, 2.82, -(spread(b) + (b === 1 ? 0.3 : 0))], [X0 + 0.76, 4.83, -(spread(b) + (b === 1 ? 0.42 : 0))]]);
// The few things here that give light of their own: bay, row, hole, colour, strength.
const GLOWS = [[0, 3, 1, '#35C8FF', 1.0], [2, 1, 2, '#5CFFB0', 0.8], [3, 2, 1, '#B070FF', 1.0], [1, 6, 2, '#FFA040', 0.75], [2, 6, 3, '#4A8CFF', 0.8]];
const holeOf = (b, j, i) => { const [y0, y1, n] = ROWS[b][j], wide = (W - 2 * PIL) / n; return { x: -W / 2 + PIL + (i + 0.5) * wide, y: y0 + 0.012, w: wide - 0.018, h: y1 - y0 - 0.024 }; };

const g3 = (v) => v.toFixed(3);
const vec = (list) => 'vec3(' + list.map(g3).join(', ') + ')';
export const WALL = `
const vec3 wallRow[36] = vec3[36](${ROWS.flat().map(vec).join(', ')});
const vec3 wallLamp[8] = vec3[8](${LAMPS.map(vec).join(', ')});       // below, above, bay by bay
const vec3 wallGlow[${GLOWS.length}] = vec3[${GLOWS.length}](${GLOWS.map(([b, j, i]) => { const h = holeOf(b, j, i); return vec([X0 + D - 0.12, h.y + h.h * 0.45, -(spread(b) + h.x)]); }).join(', ')});
const vec3 wallHue[${GLOWS.length}] = vec3[${GLOWS.length}](${GLOWS.map(([, , , tone, k]) => { const c = new THREE.Color(tone).multiplyScalar(k); return vec([c.r, c.g, c.b]); }).join(', ')});
vec4 wallCell = vec4(0.0); vec2 wallAt = vec2(0.0); float wallIn = -1.0;
// Which hole a point is in, and how far behind its front.
void wallFind(vec3 p, vec3 n) {
  vec3 q = p + n * 0.006;
  float u = -q.z - ${g3(FROM)}, z = q.x - ${g3(X0)};
  if (z > ${g3(D - 0.004)} || u < 0.0 || u > ${g3(LONG)} || q.y < 0.95 || q.y > 4.87) return;
  float b = min(floor(u / ${g3(W)}), 3.0);
  for (int k = 0; k < 9; k++) {
    vec3 r = wallRow[int(b) * 9 + k];
    if (q.y < r.x || q.y > r.y) continue;
    float wide = ${g3(W - 2 * PIL)} / r.z, a = b * ${g3(W)} + ${g3(PIL)}, c = a + wide * clamp(floor((u - a) / wide), 0.0, r.z - 1.0);
    wallCell = vec4(c + 0.009, c + wide - 0.009, r.x + 0.012, r.y - 0.012); wallAt = vec2(u, q.y); wallIn = ${g3(D)} - z;
    return;
  }
}
// How much of a lamp is seen from there, past the hole's four edges.
float wallOpen(vec3 l) {
  if (wallIn < 0.0) return 1.0;
  float out_ = l.x - ${g3(X0 + D)};
  if (out_ <= 0.01) return 0.0;
  vec2 c = mix(wallAt, vec2(-l.z - ${g3(FROM)}, l.y), wallIn / (wallIn + out_));
  float s = 0.004 + 0.13 * wallIn;
  return smoothstep(-s, s, c.x - wallCell.x) * smoothstep(-s, s, wallCell.y - c.x) * smoothstep(-s, s, c.y - wallCell.z) * smoothstep(-s, s, wallCell.w - c.y);
}
// What is left of the light from all about, back in there and close in the corners.
float wallDeep() {
  if (wallIn < 0.0) return 1.0;
  float side = min(min(wallAt.x - wallCell.x, wallCell.y - wallAt.x), min(wallAt.y - wallCell.z, wallCell.w - wallAt.y) * 1.3);
  return mix(0.85, 0.19, smoothstep(0.0, ${g3(D * 0.85)}, wallIn)) * (0.6 + 0.4 * smoothstep(0.0, 0.05, side));
}
vec3 wallLit(vec3 p, vec3 n, vec3 eye, vec3 body, vec3 gloss, float power, float sharp) {
  vec3 s = vec3(0.0);
  if (p.x > ${g3(X0 + 3)} || p.z > ${g3(-FROM + 1.2)}) return s;
  // The two nearest of its own storey: the rest are too far, or past the moulding, to be seen in it.
  float along = (-p.z - ${g3(FROM)}) / ${g3(W)} - 0.5; int bay = int(clamp(floor(along), 0.0, 2.0)), storey = p.y > 2.9 ? 1 : 0;
  for (int i = 0; i < 2; i++) {
    vec3 at = wallLamp[(bay + i) * 2 + storey];
    at.z = clamp(p.z, at.z - 0.19, at.z + 0.19);
    vec3 way = at - p; float d = length(way);
    if (d > 2.9) continue;
    way /= max(d, 1e-3);
    // Its shade lets the light down and in, and keeps it from the room and the ceiling.
    float open = smoothstep(-0.02, 0.45, way.y * 0.9 + clamp(way.x, -0.3, 1.0) * 0.4) * (1.0 - smoothstep(1.5, 2.9, d)) * wallOpen(at);
    if (open <= 0.0) continue;
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.1 + 1.6 * sharp * sharp) * step(0.0, dot(n, way));
    s += open * 5.2 / (1.0 + 6.0 * d * d) * (body * max((dot(n, way) + 0.22) / 1.22, 0.0) + gloss * glint);
  }
  s *= vec3(1.0, 0.62, 0.3);
  if (p.x > ${g3(X0 + 1.4)}) return s;
  for (int i = 0; i < ${GLOWS.length}; i++) {
    vec3 at = wallGlow[i], way = at - p; float d = length(way);
    if (d > 0.9) continue;
    vec2 o = vec2(-at.z - ${g3(FROM)}, at.y);
    bool same = wallIn > 0.0 && o.x > wallCell.x && o.x < wallCell.y && o.y > wallCell.z && o.y < wallCell.w;
    if (wallIn > 0.0 && !same) continue;
    way /= max(d, 1e-3);
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.1 + 1.6 * sharp * sharp);
    s += wallHue[i] * (same ? 1.0 : 0.45) * (1.0 - smoothstep(0.45, 0.9, d)) / (1.4 + 20.0 * d * d) * (body * max((dot(n, way) + 0.4) / 1.4, 0.0) + gloss * glint);
  }
  return s;
}
`;

///////////////
// Its own finishes
///////////////

// Two charts opened out, side by side: gold on night blue, and a sea chart of the sky on old vellum.
function opened(pen, w, h) {
  const s = w / 2;
  for (const n of [0, 1]) {
    pen.save(); pen.beginPath(); pen.rect(n * s, 0, s, h); pen.clip(); pen.translate(n * s, 0);
    const ink = n ? '#3A2210' : '#F0C468';
    const g = pen.createLinearGradient(0, 0, s, h);
    for (const [q, tone] of n ? [[0, '#EAD6A4'], [0.5, '#E2C88C'], [1, '#D2B070']] : [[0, '#102A5C'], [0.5, '#1A3E80'], [1, '#0C2048']]) g.addColorStop(q, tone);
    pen.fillStyle = g; pen.fillRect(0, 0, s, h);
    for (let k = 0; k < 40; k += 1) { const x = hash(k * 3 + n) * s, y = hash(k * 7 + n) * h, r = 20 + hash(k) * 60, q = pen.createRadialGradient(x, y, 0, x, y, r), c = n ? (k % 3 ? '120,70,20' : '60,110,160') : (k % 3 ? '60,120,200' : '120,60,160'); q.addColorStop(0, 'rgba(' + c + ',0.16)'); q.addColorStop(1, 'rgba(' + c + ',0)'); pen.fillStyle = q; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
    pen.strokeStyle = pen.fillStyle = ink;
    pen.lineWidth = 4; pen.strokeRect(10, 10, s - 20, h - 20); pen.lineWidth = 1.2; pen.strokeRect(18, 18, s - 36, h - 36);
    for (let k = 0; k < 44; k += 1) if (k % 2) { pen.fillRect(18, 18 + (k / 44) * (h - 36), 6, (h - 36) / 44); pen.fillRect(s - 24, 18 + (k / 44) * (h - 36), 6, (h - 36) / 44); }
    const cx = s * (n ? 0.42 : 0.56), cy = h * (n ? 0.4 : 0.36);
    for (const [r, wide] of [[150, 2.6], [142, 0.9], [104, 1.2], [58, 1.2]]) { pen.lineWidth = wide; pen.beginPath(); pen.arc(cx, cy, r, 0, TAU); pen.stroke(); }
    pen.lineWidth = 0.9; pen.globalAlpha = 0.6;
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(cx + Math.sin(a) * 58, cy + Math.cos(a) * 58); pen.lineTo(cx + Math.sin(a) * (k % 2 ? 142 : 320), cy + Math.cos(a) * (k % 2 ? 142 : 320)); pen.stroke(); }
    pen.globalAlpha = 1;
    (n ? [['ship', 0.42, 0.4, 88], ['whale', 0.7, 0.75, 66], ['serpent', 0.26, 0.78, 50]] : [['lion', 0.56, 0.36, 90], ['swan', 0.28, 0.76, 62], ['scorpion', 0.74, 0.76, 56]]).forEach(([name, x, y, size]) => engrave(pen, name, x * s, y * h, size, { ink, gold: n ? '#8A1E10' : '#FFF0C0', wash: n ? 'rgba(40,90,150,0.42)' : 'rgba(240,196,104,0.24)', hatch: 0.4, join: true, fine: 1.4 }));
    pen.fillStyle = n ? '#8A1E10' : '#FFEDBC';
    for (let k = 0; k < 130; k += 1) star(pen, 28 + hash(k * 3 + n * 9) * (s - 56), 28 + hash(k * 7 + n * 5) * (h - 56), 1.6 + 5 * hash(k * 5) ** 4, 5);
    // A course laid off across it, dashed, with its pricks.
    pen.strokeStyle = n ? '#A02A18' : '#7AD0FF'; pen.lineWidth = 2.2; pen.setLineDash([9, 6]); pen.beginPath(); pen.moveTo(40, h * 0.62); pen.bezierCurveTo(s * 0.3, h * 0.5, s * 0.6, h * 0.72, s - 44, h * 0.54); pen.stroke(); pen.setLineDash([]);
    gallifreyan(pen, s * (n ? 0.82 : 0.16), h * 0.12, 26, ink, 4 + n);
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.font = '700 25px ' + SERIF; pen.fillText(n ? 'MARE STELLARVM' : 'NOX PROFVNDA', s / 2, h - 38);
    pen.restore();
  }
}
// A map nobody here drew: threads and nodes of light, for the glasses that shine.
function foreign(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, '#6A6A6A'); g.addColorStop(0.6, '#343434'); g.addColorStop(1, '#161616');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) { const x = hash(k * 2.3) * w, y = hash(k * 4.9) * h, r = 10 + 40 * hash(k), q = pen.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, k % 2 ? 'rgba(200,200,200,0.16)' : 'rgba(0,0,0,0.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = q; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  pen.strokeStyle = pen.fillStyle = '#FFFFFF'; pen.shadowColor = '#FFFFFF'; pen.shadowBlur = 6;
  const at = Array.from({ length: 34 }, (_, k) => [w * (0.08 + 0.84 * (((k * 0.618) % 1) * 0.8 + 0.2 * hash(k * 3.1))), h * (0.08 + 0.84 * ((k + 0.5) / 34 * 0.8 + 0.2 * hash(k * 5.7)))]);
  at.forEach(([x, y], k) => {
    const near = at.map(([a, b], j) => [Math.hypot(a - x, b - y), j]).sort((p, q) => p[0] - q[0]).slice(1, 3);
    pen.lineWidth = 1.4; for (const [, j] of near) { pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x, at[j][1], ...at[j]); pen.stroke(); }
    pen.beginPath(); pen.arc(x, y, 2 + 4 * hash(k), 0, TAU); pen.fill();
    if (k % 4 === 0) { pen.lineWidth = 1; for (const r of [10, 15, 24]) { pen.beginPath(); pen.arc(x, y, r, hash(k) * 6, hash(k) * 6 + 4); pen.stroke(); } }
  });
  pen.lineWidth = 2.5; pen.strokeRect(6, 6, w - 12, h - 12);
  for (let k = 0; k < 16; k += 1) pen.fillRect(14 + k * 14, h - 18, 3 + 8 * hash(k), 5);
}
function webbed(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(230,220,205,0.55)'; pen.lineWidth = 0.8;
  const spoke = Array.from({ length: 8 }, (_, k) => (k / 7) * (Math.PI / 2)), long = spoke.map((_, k) => w * (0.7 + 0.28 * hash(k * 3)));
  spoke.forEach((a, k) => { pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(Math.cos(a) * long[k], Math.sin(a) * long[k]); pen.stroke(); });
  pen.strokeStyle = 'rgba(230,220,205,0.32)';
  for (let r = 0.12; r < 0.95; r += 0.075) { pen.beginPath(); spoke.forEach((a, k) => { const q = Math.min(long[k], w * r * (0.9 + 0.2 * hash(k + r * 40))); if (!k) pen.moveTo(q, 0); else { const p = (a + spoke[k - 1]) / 2; pen.quadraticCurveTo(Math.cos(p) * q * 0.86, Math.sin(p) * q * 0.86, Math.cos(a) * q, Math.sin(a) * q); } }); pen.stroke(); }
}
// What else the wall is made of, set among the room's finishes.
export function finished(light, f, plain) {
  const tinted = (o) => Object.assign(std('#FFFFFF', { flat: false, ...o }), { vertexColors: true });
  const drawn = std('#FFFFFF', { rough: 0.62, flat: false, emissive: '#0A0806', side: THREE.DoubleSide });
  drawn.map = canvasTex(768, 512, opened);
  const leaf = tinted({ rough: 0.88, emissive: '#0A0805' });
  leaf.map = canvasTex(64, 64, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 32; k += 1) { pen.fillStyle = 'rgba(60,34,12,' + (0.1 + 0.4 * hash(k * 3)) + ')'; pen.fillRect(0, k * 2, w, 1); } });
  leaf.map.wrapS = leaf.map.wrapT = THREE.RepeatWrapping; leaf.map.repeat.set(9, 26);
  const alien = basic('#FFFFFF', { side: THREE.DoubleSide });
  alien.vertexColors = true;
  alien.map = canvasTex(256, 256, foreign);
  const web = basic('#8A7A68', { opacity: 1, depthWrite: false, side: THREE.DoubleSide });
  web.map = canvasTex(128, 128, webbed);
  return { drawn: light(drawn), leaf: light(leaf), alien, web, cover: light(tinted({ rough: 0.55, emissive: '#080403' })) };
}

///////////////
// The joinery
///////////////

const NOSE = [[-0.016, 1], [-0.005, 0.8], [0, 0.28], [0, -0.28], [-0.005, -0.8], [-0.016, -1]];
// A shelf or an upright `thick`, `long` of it: its two faces in the wood's own dark, its rounded front
// edge rubbed pale by sleeves.
export function edged(place, f, long, thick, at, stand, k, deep = D) {
  const t = thick / 2, make = stand ? upright : run, tone = new THREE.Color(PALE[k % 4]);
  place.put(f.walnut, make([[0, t], [deep - 0.016, t]], long), at, [0, 0, 0], 1, tone);
  place.put(f.walnut, make([[deep - 0.016, -t], [0, -t]], long), at, [0, 0, 0], 1, tone);
  place.put(f.walnut, make(NOSE.map(([z, y]) => [deep + z, y * t]), long, 0.5), at, [0, 0, 0], 1, new THREE.Color('#FFE6C8').multiplyScalar(1.12 + 0.5 * hash(k * 3.7)));
}
// A pilaster, fluted, on a base and under a capital with two gilt volutes; from y0 to y1.
function pilaster(wall, { f, own }, x, y0, y1, b) {
  const groove = (c) => { const pts = flute(c); [[0, 3, '#8A6A54'], [2, 5, '#C8A488']].forEach(([a, e, dark]) => wall.put(f.walnut, upright(pts.slice(a, e), y1 - y0), [x, (y0 + y1) / 2, 0], [0, 0, 0], 1, dark)); };
  const flute = (c) => [0, 1, 2, 3, 4].map((q) => [0.468 - 0.0085 * Math.sin((q / 4) * Math.PI), c + 0.0125 * Math.cos((q / 4) * Math.PI)]);
  const tone = new THREE.Color('#F2DCC6');
  for (const s of [[[0, PIL], [0.45, PIL], [0.459, 0.055]], [[0.459, 0.049], [0.468, 0.044], [0.468, 0.041]], [[0.468, 0.016], [0.468, 0.0125]], [[0.468, -0.0125], [0.468, -0.016]], [[0.468, -0.041], [0.468, -0.044], [0.459, -0.049]], [[0.459, -0.055], [0.45, -PIL], [0, -PIL]]]) wall.put(f.walnut, upright(s, y1 - y0), [x, (y0 + y1) / 2, 0], [0, 0, 0], 1, tone);
  for (const e of [1, -1]) wall.put(f.walnut, upright([[0.459, e > 0 ? 0.055 : -0.049], [0.459, e > 0 ? 0.049 : -0.055]], y1 - y0), [x, (y0 + y1) / 2, 0], [0, 0, 0], 1, '#7A5C48');
  for (const c of [0.0285, 0, -0.0285]) groove(c);
  wall.put(f.walnut, slab(0.142, 0.09, 0.074, 0.008), [x, y0 + 0.045, 0.41], [0, 0, 0], 1, tone);
  for (const [y, t] of [[y0 + 0.1, 0.03], [y1 - 0.092, 0.024], [y1 - 0.05, 0.07]]) wall.put(f.walnut, run([[0.44, t / 2], [0.469, t / 2], [0.472, t / 2 - 0.003], [0.472, 0.003 - t / 2], [0.469, -t / 2], [0.44, -t / 2]], 0.126), [x, y, 0], [0, 0, 0], 1, tone);
  wall.put(own.gilt, slab(0.136, 0.022, 0.026, 0.007), [x, y0 + 0.104, 0.455]);
  wall.put(f.walnut, slab(0.15, 0.024, 0.09, 0.006), [x, y1 - 0.012, 0.41], [0, 0, 0], 1, tone);
  wall.put(own.gilt, slab(0.13, 0.013, 0.022, 0.004), [x, y1 - 0.094, 0.455]);
  for (const s of [-1, 1]) wall.put(own.gilt, fine([[0.031, 0], [0.031, 0.01], [0.025, 0.014], [0.02, 0.007], [0.011, 0.01], [0, 0.018]], y0 < 2 ? 22 : 14), [x + s * 0.043, y1 - 0.053, 0.468], [Math.PI / 2, 0, 0]);
  wall.put(own.gilt, starry(5, 0.034, 0.013, 0.012, b), [x, y1 - 0.053, 0.471]);
}
function joinery(at) {
  const { pile, f, own, wall } = at, mid = FROM + LONG / 2;
  wall.put(f.dark, flat(LONG, 4.1), [mid, 2.98, 0.004], [0, 0, 0], 1, '#8E7A6C');
  for (let b = 0; b < BAYS; b += 1) {
    const bay = wall.on([spread(b), 0, 0]);
    ROWS[b].forEach(([y0, y1, n], j) => {
      const wide = (W - 2 * PIL) / n;
      for (let i = 1; i < n; i += 1) edged(bay, f, y1 - y0, 0.018, [-W / 2 + PIL + i * wide, (y0 + y1) / 2, 0], true, b * 5 + i + j * 3);
      edged(bay, f, W - 2 * PIL, 0.024, [0, y0, 0], false, b * 3 + j);
      if (j === 4 || j === 8) edged(bay, f, W - 2 * PIL, 0.024, [0, y1, 0], false, b * 3 + j + 7);
    });
  }
  for (let b = 0; b <= BAYS; b += 1) { const x = FROM + b * W + (b ? (b === BAYS ? -PIL : 0) : PIL); pilaster(wall, at, x, 0.9, 2.8, b); pilaster(wall, at, x, 2.985, 4.875, b + 5); }
  // Under the lowest shelf a hollow; between the storeys an architrave, its plates and beads; over all the cornice.
  const oak = '#F2DEC8';
  wall.put(f.walnut, run([[0.4, 0.944], [0.408, 0.94], [0.412, 0.93], [0.42, 0.915], [0.434, 0.9]], LONG), [mid, 0, 0], [0, 0, 0], 1, oak);
  wall.put(f.walnut, run([[0, 2.988], [0.5, 2.988], [0.522, 2.984], [0.53, 2.974], [0.522, 2.963], [0.505, 2.956], [0.5, 2.946], [0.488, 2.93], [0.478, 2.922], [0.478, 2.836], [0.487, 2.829], [0.487, 2.817], [0.47, 2.808], [0.4, 2.804]], LONG + 0.03), [mid, 0, 0], [0, 0, 0], 1, oak);
  wall.put(f.walnut, run([[0, 5.038], [0.56, 5.038], [0.568, 5.03], [0.568, 5.02], [0.552, 5.006], [0.536, 4.992], [0.53, 4.978], [0.53, 4.962], [0.492, 4.958], [0.492, 4.93], [0.478, 4.926], [0.478, 4.888], [0.468, 4.878], [0.4, 4.874]], LONG + 0.05), [mid, 0, 0], [0, 0, 0], 1, oak);
  for (let k = 0; k < 124; k += 1) wall.put(f.walnut, ream(0.034, 0.026, 0.03), [FROM + 0.03 + k * ((LONG - 0.06) / 123), 4.957, 0.52], [0, 0, Math.PI], 1, k % 7 === 3 ? '#D8BCA0' : '#FFE8D0');
  wall.put(own.gilt, run([[0.478, 4.922], [0.486, 4.915], [0.478, 4.908]], LONG), [mid, 0, 0]);
  wall.put(own.gilt, run([[0.5, 2.955], [0.509, 2.949], [0.5, 2.942]], LONG), [mid, 0, 0]);
  for (let b = 0; b < BAYS; b += 1) {
    const p = wall.on([spread(b) - 0.6, 2.879, 0.478]);
    p.put(own.engraved, bayed(0.5, 0.0625, b), [0, 0, 0.0022]);
    p.put(f.brass, moulded(0.5, 0.0625, [[-0.002, 0.002], [0.002, 0.007], [0.007, 0.006], [0.01, 0]]));
    for (let q = 0; q < 7; q += 1) p.put(own.gilt, starry(q % 2 ? 4 : 8, q % 2 ? 0.019 : 0.03, q % 2 ? 0.007 : 0.012, 0.012), [0.36 + q * 0.17, 0, 0]);
  }
  // Its near end, panelled, for whoever comes in at the door.
  for (const [y0, y1] of [[0.95, 2.8], [2.99, 4.87]]) for (let q = 0; q < 2; q += 1) {
    const h = (y1 - y0) / 2, end = wall.on([FROM, y0 + (q + 0.5) * h, 0.225], [0, -Math.PI / 2, 0]);
    end.put(f.walnut, slab(0.3, h - 0.12, 0.012, 0.011), [0, 0, 0], [0, 0, 0], 1, PALE[q]);
    end.put(own.gilt, moulded(0.3, h - 0.12, [[0, 0], [0.003, 0.007], [0.008, 0.007], [0.012, 0]]));
  }
}
// A lamp: a long shade of beaten brass, open below, on two arms from the moulding behind it.
function shaded(place, { f, own }, y, z, from) {
  const half = 0.22;
  const hood = turned([[0, -half - 0.004], [0.034, -half], [0.041, -half + 0.012], [0.041, half - 0.012], [0.034, half], [0, half + 0.004]], 11, -0.35, Math.PI + 0.5);
  place.put(f.brass, hood, [0, y + 0.012, z], [0, 0, Math.PI / 2]);
  place.put(own.lining, turned([[0.033, half - 0.004], [0.033, -half + 0.004]], 12, -0.35, Math.PI + 0.5), [0, y + 0.012, z], [0, 0, Math.PI / 2]);
  place.put(own.bulb, bar([-half + 0.03, y + 0.008, z], [half - 0.03, y + 0.008, z], 0.0105, 8));
  for (const s of [-1, 1]) {
    place.put(f.brass, bent([[s * 0.13, y + 0.062, from], [s * 0.13, y + 0.1, from + (z - from) * 0.4], [s * 0.13, y + 0.095, z - 0.02], [s * 0.13, y + 0.052, z]], 0.0068, 8, 6));
    place.put(f.brass, turned([[0.024, 0], [0.009, 0.012]], 12), [s * 0.13, y + 0.062, from], [Math.PI / 2, 0, 0]);
  }
}

///////////////
// What lies in it
///////////////

const DYES = ['#7A1E18', '#1E3E66', '#2A5238', '#6A4420', '#4A2450', '#8A6A34', '#1C5058', '#3A2A20'];
// Rolls thrown in until the hole will take no more, or not quite so many.
function heaped(place, at, h, k, { full = 0.86, fine = null, lone = -1 } = {}) {
  const { own } = at, size = fine ?? [0.032, 0.041, 0.049, 0.037][Math.floor(hash(k * 2.7) * 4)], radii = [];
  const tall = h.h * full, area = h.w * tall * 0.8;
  for (let q = 0, sum = 0; q < 22 && sum < area; q += 1) { const r = Math.min(h.w * 0.32, h.h * 0.42, size * (0.62 + 0.95 * hash(k * 3.3 + q * 1.7) ** 1.6 * (q % 5 === 0 ? 1.45 : 1))); radii.push(r); sum += 4 * r * r; }
  const cases = hash(k * 6.1) < 0.12;
  settle(h.w, tall + 0.02, radii.sort((a, b) => (b - a) * 0.6 + (hash(a * 997) - 0.5) * 0.02), k).forEach(([x, y, r], q) => {
    if (q === lone) return;
    const n = k * 31 + q * 7, sag = hash(n * 1.1) > 0.9 && y < h.h * 0.7, out = sag ? 0.05 + 0.045 * hash(n) : 0.012 - 0.085 * hash(n * 1.9) ** 1.4, long = 0.27 + 0.06 * hash(n * 2.3);
    const kind = cases ? (hash(n * 5) < 0.6 ? KIND.leather : KIND.lacquer) : null, over = kind === null ? 1 : 0.88;
    const pitch = sag ? 0.09 : (hash(n + 3) - 0.5) * 0.03;
    chart(place, own, r * over, long, n, [h.x + x, h.y + y - (sag ? 0.004 : 0), D + out - (kind || hash(n * 1.93 + 0.7) > 0.72 ? 0.02 : 0)], [pitch, (hash(n * 2.9) - 0.5) * 0.09, 0], { kind });
    // From one here and there a tag hangs on its string.
    if (hash(n * 7.7) > 0.8 && out > -0.004 && y > 0.05 && Math.abs(x) > 0.09) {
      const z = D + Math.max(out, 0.004) + 0.002, ty = h.y + y - r - 0.03, string = r * 0.7 + 0.02;
      place.put(own.plain, new THREE.PlaneGeometry(0.0016, string), [h.x + x, ty + 0.011 + string / 2, z], [0, 0, 0], 1, '#D8C8A0');
      place.put(own.card, tagged(0.054, 0.027, at.tags = (at.tags ?? 0) + 1), [h.x + x + 0.002, ty, z + 0.002], [-0.06, (hash(n) - 0.5) * 0.5, (hash(n * 3) - 0.5) * 0.3], 1, '#F4E8D0');
    }
  });
}
// Folded sheets and thin portfolios in a pile, tied across with tape.
function piled(place, { own }, h, k) {
  let y = h.y;
  const w = h.w * (0.72 + 0.16 * hash(k)), top = h.y + h.h * (0.45 + 0.4 * hash(k * 3.1)), turn = (hash(k * 5) - 0.5) * 0.08;
  for (let q = 0; y < top && q < 10; q += 1) {
    const thick = 0.01 + 0.026 * hash(k * 3 + q) ** 2, stiff = hash(k * 7 + q * 3) > 0.62, wide = w * (0.82 + 0.18 * hash(k + q * 5)), z = D - 0.02 - 0.05 * hash(k * 9 + q);
    const turned0 = turn + (hash(k * 11 + q) - 0.5) * 0.09, cx = h.x + (hash(k * 13 + q) - 0.5) * (h.w - wide) * 0.5;
    if (stiff) for (const e of [0, 1]) place.put(own.cover, ream(wide, 0.0028, 0.3), [cx, y + e * (thick + 0.0028), z], [0, turned0, 0], 1, DYES[Math.floor(hash(k + q * 7) * 8)]);
    place.put(own.leaf, ream(wide - (stiff ? 0.012 : 0), thick, 0.29), [cx, y + (stiff ? 0.0028 : 0), z - (stiff ? 0.006 : 0)], [0, turned0, 0], 1, ['#C8B48A', '#A88C5C', '#B89C6C', '#7E8884', '#8E6C40'][Math.floor(hash(k * 5 + q * 3) * 5)]);
    y += thick + (stiff ? 0.0056 : 0.0008);
    if (stiff && thick > 0.012) place.put(own.plain, bent([[cx, y - thick - 0.003, z + 0.004], [cx + 0.006, y - thick / 2, z + 0.012], [cx, y, z + 0.004]], 0.0022, 4, 4), [0, 0, 0], [0, 0, 0], 1, DYES[(k + q) % 8]);
  }
  if (hash(k * 17) > 0.4 && y - h.y > 0.05) for (const s of [-1, 1]) place.put(own.plain, run([[D - 0.3, y - h.y + 0.001], [D - 0.012, y - h.y + 0.001], [D - 0.006, y - h.y - 0.004], [D - 0.006, 0.002]], 0.011), [h.x + s * w * 0.26, h.y, 0], [0, turn, 0], 1, DYES[k % 8]);
  return y;
}
// Portfolios of old calf and vellum on end, their sheets standing out past the boards, each tied with
// tape and with a slip of its own pasted on.
function pressed(place, at, h, k) {
  const { own } = at;
  for (let x = h.x - h.w / 2 + 0.006, q = 0; q < 12; q += 1) {
    const t = 0.03 + 0.036 * hash(k * 3 + q), tall = h.h * (0.66 + 0.26 * hash(k * 5 + q * 3)), z = D - 0.02 - 0.05 * hash(k * 7 + q), hide = new THREE.Color(['#6A4426', '#C8AC7C', '#4A2C1A', '#8A5E34', '#D8C49A', '#5A1E16', '#3E3226', '#24384A'][Math.floor(hash(k + q * 11) * 8)]).multiplyScalar(0.6 + 0.4 * hash(q + k));
    if (x + t > h.x + h.w / 2 - 0.02) break;
    const p = place.on([x + t / 2, h.y, z], [0, 0, (hash(k * 9 + q) - 0.62) * 0.05]);
    for (const e of [-1, 1]) p.put(own.cover, ream(0.0032, tall, 0.3), [e * (t / 2 - 0.0026), 0, 0], [0, 0, 0], 1, hide);
    p.put(own.leaf, ream(tall - 0.02, t - 0.0084, 0.28).rotateZ(Math.PI / 2), [t / 2 - 0.0042, tall / 2 - 0.002, -0.004 - 0.012 * hash(q + k * 3)], [0, 0, 0], 1, ['#9A8660', '#84693E', '#6E5230', '#94804E'][(q + k) % 4]);
    // Its tape, tied before the leaves, and the ends let hang.
    for (const u of [0.3, 0.72]) { p.put(own.plain, new THREE.PlaneGeometry(t, 0.006), [0, tall * u, 0.0012], [0, 0, 0], 1, DYES[(k + q) % 8]); p.put(own.plain, new THREE.PlaneGeometry(0.0045, 0.04), [0.004, tall * u - 0.018, 0.0024], [0, 0, 0.2 * (hash(q * 3 + k) - 0.5)], 1, DYES[(k + q) % 8]); }
    if (hash(k * 13 + q) > 0.45) p.put(own.card, tagged(Math.min(t * 0.92, 0.05), 0.024, at.tags = (at.tags ?? 0) + 1), [0, tall * 0.52, 0.0018], [0, 0, (hash(q) - 0.5) * 0.12], 1, '#E8D4AC');
    x += t + 0.003;
  }
}
// A chart let hang half unrolled from a hole's edge, its drawn face out, the rest still wound at its foot.
export function unrolled(place, at, x, y, w, drop, k, sheet) {
  const { own } = at, [face, part] = typeof sheet === 'number' ? [at.tools.sheets(at), [(sheet % 3) / 3, sheet < 3 ? 0.5 : 0, (sheet % 3 + 1) / 3, sheet < 3 ? 1 : 0.5]] : [own.drawn, sheet];
  const line = [[D - 0.14, y + 0.05], [D - 0.05, y + 0.035], [D + 0.004, y + 0.016], [D + 0.022, y - 0.02], [D + 0.02, y - drop * 0.4], [D + 0.03, y - drop * 0.75], [D + 0.05, y - drop]];
  const curve = new THREE.CatmullRomCurve3(line.map(([z, q]) => new THREE.Vector3(0, q, z))), N = 18, position = [], uv = [], index = [];
  for (let i = 0; i <= N; i += 1) { const p = curve.getPointAt(i / N); for (const s of [0, 1]) { position.push((s - 0.5) * w, p.y, p.z + 0.004 * Math.sin(i * 0.9 + s * 2 + k)); uv.push(part[0] + s * (part[2] - part[0]), part[3] + (i / N) * (part[1] - part[3])); } if (i) { const a = i * 2 - 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); made.setIndex(index); made.computeVertexNormals();
  const hang = place.on([x, 0, 0], [0, 0, (hash(k) - 0.5) * 0.05]);
  hang.put(face, made);
  chart(hang, own, 0.021, w + 0.012, k * 3 + 1, [w / 2 + 0.006, y - drop - 0.012, D + 0.062], [0, Math.PI / 2, 0], { kind: KIND.roller, tied: 0, sheet: part[0] < 0.4 ? 4 : 0 });
}
// The things that shine: a slab of glass with a chart of light in it on a brass foot, or a ball of the same.
function shining(place, at, h, k, tone, round) {
  const { f, own, tools, room } = at, y = h.y, s = Math.min(h.w * 0.62, h.h * 0.62), c = place.on([h.x, y, D - 0.15], [0, 0.18 - 0.36 * hash(k), 0]);
  touch(place, own, h.x, y, D - 0.15, s * 1.3, 0.24);
  c.put(f.brass, turned([[s * 0.41, 0], [s * 0.4, 0.01], [s * 0.2, 0.022], [0.012, 0.034], [0.012, 0.05]], 22));
  if (round) {
    c.put(own.alien, new THREE.SphereGeometry(s * 0.42, 22, 14), [0, 0.05 + s * 0.42, 0], [0, 0, 0.3], 1, tone);
    for (const a of [0, 1, 2]) c.put(f.brass, bent([[Math.sin(a * 2.1) * s * 0.2, 0.03, Math.cos(a * 2.1) * s * 0.2], [Math.sin(a * 2.1) * s * 0.42, 0.05 + s * 0.12, Math.cos(a * 2.1) * s * 0.42], [Math.sin(a * 2.1) * s * 0.44, 0.05 + s * 0.42, Math.cos(a * 2.1) * s * 0.44]], 0.005, 8, 6));
  } else {
    const g = c.on([0, 0.045 + s * 0.45, 0], [-0.16, 0, 0]);
    g.put(own.alien, new THREE.PlaneGeometry(s, s * 0.86), [0, 0, 0.0065], [0, 0, 0], 1, tone);
    g.put(own.crystal, slab(s + 0.012, s * 0.86 + 0.012, 0.011, 0.004), [0, 0, -0.006], [0, 0, 0], 1, '#5A7A8A');
    g.put(f.brass, moulded(s, s * 0.86, [[0, 0.007], [0.004, 0.011], [0.01, 0.009], [0.013, -0.008]]));
  }
  const q = new THREE.Color(tone).multiplyScalar(0.3), spot = new THREE.Vector3(X0 + D - 0.1, y + 0.05 + s * 0.4, 0);
  at.lights.push([spot.x, spot.y, -(at.along + h.x), q.r * 0.3, q.g * 0.3, q.b * 0.3, s * 1.9]);
}
// An armillary sphere, small: three hoops, the band of the sky, and a world on its pin.
export function armillary(place, { f, own }, r) {
  place.put(f.brass, turned([[r * 0.62, 0], [r * 0.64, 0.01], [r * 0.4, 0.02], [0.014, 0.034], [0.01, 0.05], [0.018, 0.062], [0.009, 0.075]], 24));
  const c = place.on([0, 0.08 + r, 0], [0, 0.5, 0.41]);
  for (const turn of [[0, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, 0]]) c.put(f.brass, hoop(r, 0.0045, 32, 5), [0, 0, 0], turn);
  c.put(own.gilt, turned([[r * 0.93, -0.012], [r * 0.95, -0.012], [r * 0.95, 0.012], [r * 0.93, 0.012]], 36), [0, 0, 0], [0.41, 0, 0]);
  c.put(f.brass, bar([0, -r, 0], [0, r, 0], 0.003, 6));
  c.put(own.worldly, new THREE.SphereGeometry(r * 0.3, 18, 12), [0, 0, 0], [0, 0, 0], 1, '#C8E0F4');
}
// A burning glass to read with, and a pair of dividers, flat on a shelf at y = 0.
export function loupe(place, { f, own }, turn) {
  const c = place.on([0, 0, 0], [0, turn, 0]);
  c.put(f.brass, hoop(0.038, 0.0042, 26, 8), [0, 0.006, 0], [Math.PI / 2, 0, 0]);
  c.put(own.pane, new THREE.CircleGeometry(0.036, 24).rotateX(-Math.PI / 2), [0, 0.006, 0]);
  c.put(own.plain, turned([[0.005, 0.04], [0.0085, 0.055], [0.007, 0.11], [0.0095, 0.135], [0, 0.14]], 12), [0, 0.0075, 0], [Math.PI / 2, 0, 0], 1, '#E8D8B4');
}
export function dividers(place, { f }, turn) {
  const c = place.on([0, 0, 0], [0, turn, 0]);
  for (const e of [-1, 1]) c.put(f.brass, bar([0, 0.008, 0], [e * 0.034, 0.004, 0.15], 0.0045, 8, 0.0011));
  c.put(f.brass, turned([[0.011, 0], [0.012, 0.01], [0.005, 0.016], [0, 0.017]], 14));
}

// What the wall holds, hole by hole.
function filled(at) {
  const { wall, own, f } = at;
  const SET = { '0,3,1': 'glow', '2,1,2': 'glow', '3,2,1': 'glow', '1,6,2': 'glow', '2,6,3': 'glow', '2,3,1': 'gap', '3,1,1': 'sphere', '0,0,0': 'pile', '1,4,2': 'press', '0,7,1': 'pile', '3,6,0': 'pile', '2,0,3': 'pile', '1,2,3': 'pile', '2,5,1': 'pile', '3,8,2': 'press', '0,4,2': 'heap', '3,4,3': 'press', '0,1,1': 'heap', '3,0,2': 'heap' };
  for (let b = 0; b < BAYS; b += 1) {
    const bay = wall.on([spread(b), 0, 0]);
    bay.lies = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(X0, 0, -spread(b));
    at.along = spread(b);
    ROWS[b].forEach(([y0, , n], j) => {
      for (let i = 0; i < n; i += 1) {
        const h = holeOf(b, j, i), k = b * 97 + j * 31 + i * 13 + 5, chance = hash(k * 1.3), what = SET[[b, j, i]] ?? (chance < 0.09 && n < 6 ? 'pile' : chance < 0.105 && n < 5 ? 'press' : 'heap');
        const glow = GLOWS.findIndex(([p, q, r]) => p === b && q === j && r === i);
        if (glow >= 0) shining(bay, at, h, k, GLOWS[glow][3], glow === 1 || glow === 3);
        else if (what === 'gap') {
          // One lately taken: the hollow it left among the rest, and a slip stood in it.
          const left = { ...h, x: h.x - h.w * 0.31, w: h.w * 0.38 }, right = { ...h, x: h.x + h.w * 0.31, w: h.w * 0.38 };
          heaped(bay, at, left, k, { full: 0.8, fine: 0.036 }); heaped(bay, at, right, k + 1, { full: 0.66, fine: 0.04 });
          bay.put(own.card, slipped(0.128, 0.064), [h.x + 0.004, h.y + 0.036, D - 0.045], [-0.2, 0.1, 0.03]);
          touch(bay, own, h.x, h.y, D - 0.08, 0.14, 0.05);
        } else if (what === 'sphere') { touch(bay, own, h.x - 0.12, h.y, D - 0.14, 0.24, 0.24); armillary(bay.on([h.x - 0.12, h.y, D - 0.14]), at, 0.115); heaped(bay, at, { ...h, x: h.x + h.w * 0.27, w: h.w * 0.42 }, k, { full: 0.7, fine: 0.03 }); }
        else if (what === 'pile') { const top = piled(bay, at, h, k), room0 = h.y + h.h - top; if (room0 > 0.09) heaped(bay, at, { ...h, y: top, h: room0 - 0.01, w: h.w * 0.6 }, k, { full: 0.75, fine: 0.024 }); }
        else if (what === 'press') pressed(bay, at, h, k);
        else heaped(bay, at, h, k, { full: 0.52 + 0.42 * hash(k * 4.9), fine: n > 5 ? 0.032 : null });
        // Its label, on the shelf's edge: a hand's breadth of brass with a card in it.
        const w = Math.min(0.118, h.w * 0.62); held(bay, at, w, w * 0.25, (at.card = (at.card ?? 0) + 1) * 17, [h.x, y0 - 0.004, D - 0.0005], { near: j < 5 || (b === 1 && j < 8) });
        if (hash(k * 8.3) > 0.9) bay.put(own.web, flat01(0.12), [h.x - h.w / 2 + 0.001, h.y + h.h, D - 0.03], [Math.PI, 0, 0]);
      }
    });
  }
}
const flat01 = (s) => new THREE.PlaneGeometry(s, s).translate(s / 2, s / 2, 0);

export function chartWall(at) {
  const { pile, f, own, soft, idles } = at;
  at.wall = pile.on([X0, 0, 0], [0, Math.PI / 2, 0]);
  at.lights = [];
  own.lining = basic('#FFC67E', { side: THREE.DoubleSide });
  const { wall } = at;
  joinery(at);
  const drawn = [[[4, 0.2]], [[2, 0.12]], [[3, 0.26]], [[5, 0.12], [1, 0.05]]];
  for (let b = 0; b < BAYS; b += 1) {
    chest(wall.on([spread(b), 0, 0]), at, W - 0.02, 0.86, 0.56, 6, b + 1, { open: drawn[b] });
    soft.put(X0 + 0.42, -spread(b), 1.15, W + 0.4);
  }
  filled(at);
  for (const [x, y, z] of LAMPS) shaded(wall.on([-z, 0, 0]), at, y, x - X0, y < 3 ? 0.48 : 0.5);
  // Let down here and there, half open.
  const bays = [0, 1, 2, 3].map((b) => wall.on([spread(b), 0, 0]));
  const drop = (b, j, i, w, long, k, part) => { const h = holeOf(b, j, i); unrolled(bays[b], at, h.x, h.y, w, long, k, part); };
  drop(0, 2, 3, 0.24, 0.42, 5, [0.0, 0.0, 0.5, 1.0]); drop(1, 3, 2, 0.27, 0.46, 9, [0.5, 0.0, 1.0, 1.0]); drop(3, 7, 1, 0.24, 0.4, 33, 2); drop(3, 3, 3, 0.25, 0.5, 14, [0.0, 0.0, 0.5, 1.0]); drop(2, 7, 0, 0.33, 0.5, 21, 1); drop(0, 8, 2, 0.3, 0.6, 27, [0.0, 0.0, 0.5, 1.0]);
  // What has been left on the ledge.
  const ledge = wall.on([0, 0.901, 0.515]);
  const long = (x, z, r, l, k, turn, o) => { touch(ledge, own, x + l / 2, 0, z, l * 1.1, r * 4); chart(ledge, own, r, l, k, [x, r, z], [0, -Math.PI / 2 + turn, 0], o); };
  long(2.62, 0.02, 0.036, 0.62, 11, 0.03, { kind: 0, tied: 2 }); long(3.55, 0.0, 0.03, 0.46, 24, -0.05, { kind: KIND.leather }); long(5.5, 0.01, 0.03, 0.6, 23, -0.04, { kind: KIND.roller, tied: 4 }); long(7.5, 0.0, 0.034, 0.56, 31, 0.04, { kind: 0, tied: 3, sheet: 4 }); long(9.0, 0.02, 0.026, 0.52, 37, 0.0, { kind: KIND.lacquer });
  loupe(ledge.on([4.3, 0, 0.03]), at, 1.2); dividers(ledge.on([6.45, 0, 0.02]), at, 1.35);
  { const sheet = new THREE.PlaneGeometry(0.44, 0.15, 12, 1).rotateX(-Math.PI / 2), p = sheet.attributes.position; for (let i = 0; i < p.count; i += 1) p.setY(i, 0.004 + 0.02 * Math.max(0, Math.abs(p.getX(i)) / 0.22 - 0.72) ** 1.5 * 6); sheet.computeVertexNormals(); const uv = sheet.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.52 + 0.46 * uv.getX(i), 0.45 + 0.3 * uv.getY(i)); ledge.put(own.drawn, sheet, [6.72, 0, 0.0], [0, 0.03, 0]); }
  ledge.put(f.bronze, turned([[0.02, 0], [0.022, 0.006], [0.016, 0.014], [0.006, 0.018], [0.009, 0.028], [0, 0.034]], 18), [6.86, 0.004, 0.02]);
  // On top of all, under the frieze, what nobody has had down in a century.
  for (let k = 0; k < 11; k += 1) { const r = 0.03 + 0.025 * hash(k * 3), x = FROM + 0.4 + k * 0.62 + 0.2 * hash(k); chart(wall, own, r, 0.4 + 0.4 * hash(k * 5), k * 13 + 400, [x, 5.04 + r, 0.4 - 0.12 * hash(k * 7)], [0, -Math.PI / 2 + (hash(k * 9) - 0.5) * 0.2, 0], { tint: '#B8A890' }); }
  // The rail and the ladder.
  track(wall, f, FROM + 0.02, FROM + LONG - 0.02, RAIL, 0.468, [0, 1, 2, 3, 4].map((b) => FROM + b * W + (b ? (b === BAYS ? -PIL : 0) : PIL)));
  ladder(wall.on([LADDER, 0, 0]), at, [0.05, 1.24], [RAIL[0] - 0.02, RAIL[1] + 0.045], 15, RAIL);
  soft.put(X0 + 1.2, -LADDER, 0.5, 0.75);
  // The glasses' own halos, and their light drawn slowly in and out.
  at.room.add(at.tools.sparks(at.lights.flatMap(([x, y, z]) => [x, y, z]), at.lights.flatMap(([, , , r, g, b]) => [r, g, b]), at.lights.map((l) => l[6]), true));
  idles.push((t) => { own.alien.color.setScalar(1.05 + 0.14 * Math.sin(t * 0.8) + 0.05 * Math.sin(t * 2.7)); });
}
