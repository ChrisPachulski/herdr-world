// The bedroom's door (zero.js): two leaves of walnut under a round head that slide apart into the wall. A great
// seal lies across the pair, its rings of script broken where they part, a lilac glass at its heart and a crescent
// of brass to each leaf for a hand; ribs fan from it to the frame with a lit port between each two. Round
// it on the bedroom's side a carved casing set with small lights; through the wall a moulded lining and a sill
// with the leaves' two tracks; and over it in the corridor a sign, its other side for whoever is going out.
import { THREE } from '../../../../storyboard/rig.js';
import { LOW } from './glowing.js';
import { LEVEL, ZERO, ARCH } from '../plan.js';
import { hash, block, bar, crew, turned } from '../props/bedroom-kit.js';
import { strips, ringOf, border, dome, gadroons, making, pick } from './zero-walls.js';
import { archLine, lining } from './doorlining.js';
import { standing } from './corridors.js';

const [CX, CZ] = ZERO.at;
const R = ZERO.r;
const W = ZERO.door / 2;                             // half the opening
const T = ARCH.tall;                                 // its crown
const SPRING = T - W;                                // where its round head starts
const FACE = R - 0.27;                               // the flat wall it is let into, from the room's middle
const HUNG = R - 0.145;                              // the leaves' middle
const SLOT = 0.1;                                    // half the slot they run in
const EYE = 1.35;                                    // the seal's middle
const SEAL = 0.66;
const DEG = Math.PI / 180;

// Half of the round-headed opening, on the side "h": in from the arch by "o", from the middle by "m", from the floor by "b".
function halfArch(h, o, m, b) {
  const r = W - o;
  const n = pick(8, 15, 26);
  const end = Math.acos(Math.min(1, m / r));
  const points = [[m, b], [r, b]];
  for (let k = 0; k <= n; k += 1) { const a = (end * k) / n; points.push([Math.cos(a) * r, SPRING + Math.sin(a) * r]); }
  const list = points.map(([x, y]) => new THREE.Vector2(x * h, y));
  return h < 0 ? list.reverse() : list;
}
const cut = (outer, inner, depth, bevel) => {
  const shape = new THREE.Shape(outer);
  if (inner) shape.holes.push(new THREE.Path(inner));
  return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: pick(1, 1, 2), curveSegments: 1 });
};
// How far from the seal's middle the leaf's inner border is, "a" round from straight up.
function reach(a) {
  let r = SEAL;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  for (; r < 2.2; r += 0.01) { const [x, y] = [s * r, EYE + c * r]; if (y < 0.19 || (y < SPRING ? x > W - 0.15 : Math.hypot(x, y - SPRING) > W - 0.15)) break; }
  return r;
}

// One face of one leaf, drawn as whoever stands before it sees it: "h" which side of the middle it is on.
function face(put, m, h) {
  const turn = h > 0 ? -Math.PI / 2 : Math.PI / 2;   // where a half ring on this side starts
  const half = (section, sides = 26) => ringOf(section, pick(Math.ceil(sides / 3), Math.ceil(sides * 0.55), sides), turn, Math.PI);
  const FLAT = 0.025;
  // The border, a bead of bronze inside it, and a kick plate.
  put(m.wood, cut(halfArch(h, 0.004, 0.045, 0.012), halfArch(h, 0.12, 0.1, 0.165), 0.02, 0.005), 0, 0, FLAT);
  put(m.bronze, cut(halfArch(h, 0.12, 0.1, 0.165), halfArch(h, 0.142, 0.122, 0.187), 0.028, 0.007), 0, 0, FLAT);
  put(m.bronze, block(W - 0.11, 0.115, 0.006, 0.002), h * (W / 2 + 0.018), 0.082, FLAT + 0.021);
  for (const y of [0.034, 0.13]) put(m.brass, block(W - 0.15, 0.004, 0.004, 0.001), h * (W / 2 + 0.018), y, FLAT + 0.025);
  for (const x of [0.12, 0.4, 0.75, 1.1]) for (const y of [0.047, 0.117]) put(m.brass, new THREE.SphereGeometry(0.0065, pick(8, 5, 8), pick(5, 3, 5)), h * x, y, FLAT + 0.024);
  const SET = FLAT + 0.026;                          // the seal stands on the border, so nothing of that runs through it
  // The seal: glass, its collar, a ring of flutes, the script on blue, a carved ring and a heavy outer one.
  const on = (r, a) => [h * Math.sin(a) * r, EYE + Math.cos(a) * r];
  const rim = (r, t, z = 0.014) => [[r - t, z], [r - t * 0.6, z + 0.009], [r + t * 0.6, z + 0.009], [r + t, z]];
  put(m.glass, dome(0.15, 0.024, pick(12, 16, 30), turn, Math.PI), 0, EYE, SET + 0.006, new THREE.Color(1.05, 0.6, 1));
  put(m.bronze, half([[0.146, 0.004], [0.15, 0.024], [0.162, 0.034], [0.178, 0.035], [0.19, 0.028], [0.198, 0.016]]), 0, EYE, SET);
  put(m.brass, gadroons(0.198, 0.256, 0.012, 0.02, 26, turn, Math.PI), 0, EYE, SET);
  put(m.bronze, half([[0.256, 0.012], [0.262, 0.026], [0.274, 0.028], [0.282, 0.014]]), 0, EYE, SET);
  put(m.enamel, half([[0.282, 0.014], [0.452, 0.014]]), 0, EYE, SET);
  put(m.bronze, half([[0.452, 0.014], [0.458, 0.032], [0.472, 0.036], [0.484, 0.026], [0.49, 0.018]], 32), 0, EYE, SET);
  put(m.wood, half([[0.49, 0.014], [0.498, 0.02], [0.598, 0.02], [0.606, 0.014]], 38), 0, EYE, SET);
  for (let k = 0; k < 9; k += 1) { const a = (10 + 20 * k) * DEG; const [x, y] = on(0.51, a); put(m.brass, new THREE.SphereGeometry(0.0062, pick(8, 5, 8), pick(5, 3, 5)), x, y, SET + 0.021); if (k && k < 8) continue; const [u, v] = on(0.56, a); put(m.gilt, ringOf(rim(0.022, 0.0035, 0.019), pick(12, 10, 18)), u, v, SET); }
  put(m.bronze, half([[0.606, 0.014], [0.614, 0.034], [0.63, 0.036], [0.646, 0.032], [0.654, 0.022], [SEAL, 0], [SEAL + 0.002, -0.026]], 38), 0, EYE, SET);
  [16, 48, 78, 108, 136, 164].forEach((deg, k) => {
    const a = deg * DEG;
    const r = 0.036 + 0.026 * hash(k * 3.7 + h);
    const [x, y] = on(0.367 + 0.02 * (hash(k * 5 + h) - 0.5), a);
    put(m.gilt, ringOf(rim(r, 0.0045), pick(10, 10, 18)), x, y, SET);
    const b = hash(k * 9.1 + h) * 6.28;
    put(m.gilt, ringOf(rim(r * 0.44, 0.0035), pick(8, 8, 12)), x + Math.cos(b) * r * 0.62, y + Math.sin(b) * r * 0.62, SET);
    if (k % 2) put(m.gilt, new THREE.SphereGeometry(0.007, 8, 5), x - Math.cos(b) * r * 0.4, y - Math.sin(b) * r * 0.4, SET + 0.018);
  });
  put(m.gilt, half(rim(0.305, 0.0025), 26), 0, EYE, SET);
  put(m.gilt, half(rim(0.43, 0.0025), 30), 0, EYE, SET);
  // The crescent to pull it by, on three posts.
  const grip = Array.from({ length: 11 }, (_, k) => { const [x, y] = on(0.548, (52 + 7.6 * k) * DEG); return [x, y, SET + 0.03 + 0.003 * Math.sin((k / 10) * Math.PI)]; });
  put(m.brass, bar(grip, (t) => 0.0065 + 0.0045 * Math.sin(t * Math.PI), pick(12, 12, 26), pick(6, 5, 9)));
  for (const deg of [54, 126]) { const [x, y] = on(0.548, deg * DEG); put(m.brass, turned([[0.026, 0], [0.026, 0.005], [0.02, 0.009], [0.0125, 0.012], [0.012, 0.022]], 20).rotateX(Math.PI / 2), x, y, SET + 0.017); put(m.brass, new THREE.SphereGeometry(0.0135, 16, 10), x, y, SET + 0.0295); }
  // The fan: ribs from the seal to the border; above it lit ports between them, below it roses turned in the wood.
  const ribs = [20, 44, 68, 112, 138, 162];
  // Between each two a raised field, cut to the seal below and the border above.
  [0, ...ribs].forEach((from, k) => {
    const to = [...ribs, 180][k];
    const [lo, hi] = [from * DEG, to * DEG];
    const side = (r, a0, first) => { const d = (first ? 0.034 : 0.034) / r; return a0 === lo ? lo + (from ? d : 0.075 / r) : hi - (to === 180 ? 0.075 / r : d); };
    const near = SEAL + 0.022;
    const inner = Array.from({ length: 5 }, (_, i) => { const [p, q] = [side(near, lo), side(near, hi)]; const [x, y] = on(near, p + ((q - p) * i) / 4); return new THREE.Vector2(x, y); });
    const outer = Array.from({ length: pick(4, 6, 9) }, (_, i, all) => { const n = pick(4, 6, 9) - 1; const mid = lo + ((hi - lo) * i) / n; const r = Math.max(near + 0.03, reach(mid) - 0.024); const a = Math.min(side(r, hi), Math.max(side(r, lo), mid)); const [x, y] = on(Math.max(near + 0.03, reach(a) - 0.024), a); return new THREE.Vector2(x, y); });
    const line = [...inner, ...outer.reverse()];
    if (THREE.ShapeUtils.isClockWise(line)) line.reverse();
    put(m.wood, cut(line, null, 0.016, 0.011), 0, 0, FLAT);
  });
  for (const deg of ribs) {
    const a = deg * DEG;
    const [r0, r1] = [SEAL - 0.004, reach(a) + 0.012];
    const [x, y] = on((r0 + r1) / 2, a);
    const spin = Math.PI / 2 - h * a;
    put(m.wood, block(r1 - r0, 0.044, 0.03, 0.008, deg), x, y, FLAT + 0.012, null, spin);
    put(m.bronze, block(r1 - r0, 0.009, 0.008, 0.003, deg), x, y, FLAT + 0.029, null, spin);
  }
  for (const [deg, k] of [[33, 0], [56, 0], [78, 0], [124, 1], [148, 1], [100, 1]]) {
    const a = deg * DEG;
    const far = reach(a);
    const mid = (SEAL + far) / 2;
    const size = Math.min((far - SEAL) / 2 - 0.02, mid * Math.sin(11.5 * DEG) - 0.026, 0.15);
    if (size < 0.045) continue;
    const [x, y] = on(mid, a);
    const up = 0.013;                               // on the raised field
    const s = (list) => ringOf(list.map(([r, z]) => [r * size, z + up]), pick(12, 20, 40));
    if (k) { put(m.wood, s([[0, 0.03], [0.12, 0.029], [0.2, 0.02], [0.28, 0.008], [0.62, 0.006], [0.7, 0.018], [0.82, 0.026], [0.92, 0.022], [1, 0]]), x, y, FLAT); put(m.wood, s([[0.36, 0.008], [0.42, 0.016], [0.5, 0.016], [0.56, 0.007]]), x, y, FLAT); put(m.brass, new THREE.SphereGeometry(size * 0.12, 12, 7), x, y, FLAT + 0.028 + up); continue; }
    put(m.bronze, s([[0.7, 0.006], [0.72, 0.022], [0.78, 0.034], [0.88, 0.036], [0.96, 0.026], [1, 0]]), x, y, FLAT);
    put(m.glass, dome(size * 0.72, 0.018, pick(12, 20, 40)), x, y, FLAT + 0.012 + up, new THREE.Color(0.95, 0.5, 0));
  }
}

function leaf(m, k) {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.userData.base = standing([CX, LEVEL, CZ + HUNG], [0, -1]);
  group.userData.k = k;
  group.matrix.copy(group.userData.base);
  // Each made twice: as it is close to, and lighter for across the room (zero-walls.js recast).
  group.userData.casts = (LOW ? [false] : [false, true]).map((lite) => { const own = new THREE.Group(); own.visible = !lite; group.add(own); making.lite = lite; carve(own, m, k); making.lite = false; return own; });
  return group;
}
function carve(group, m, k) {
  const pile = crew(group);
  const back = new THREE.Matrix4().makeRotationY(Math.PI);
  pile.put(m.wood, cut(halfArch(k, 0.004, 0.02, 0.012), null, 0.05, 0.003), [0, 0, -0.025]);
  for (const side of [1, -1]) {
    const put = (material, geometry, x = 0, y = 0, z = 0, tone = null, spin = 0) => {
      const own = new THREE.Matrix4().makeRotationZ(spin).setPosition(x, y, z);
      pile.lay(material, geometry, side > 0 ? own : back.clone().multiply(own), tone);
    };
    face(put, m, k * side);
  }
  // The edge it meets the other by, which is what shows in the wall when it stands open: a stile the whole
  // slot deep, brass fillets down it, tablets and studs between them, and the cut edge of the glass alight.
  const line = [0, SPRING, T - 0.012].map((y) => ({ p: [k * 0.013, y, 0], e: [0, 0, 1], f: [-k, 0, 0], s: y }));
  const s = SLOT - 0.006;
  const line2 = (section) => strips(section, line);
  pile.put(m.wood, line2([[-s, -0.03], [-s, 0.002], [-s + 0.004, 0.006], [s - 0.004, 0.006], [s, 0.002], [s, -0.03]]));
  for (const z of [-0.074, 0.074]) pile.put(m.brass, line2([[z - 0.0065, 0.005], [z - 0.004, 0.0105], [z + 0.004, 0.0105], [z + 0.0065, 0.005]]));
  // Tablets of walnut down it, a stud between each two.
  for (let y = 0.02; y < 3.05; y += 0.262) {
    if (Math.abs(y + 0.115 - EYE) > 0.28) pile.put(m.wood, block(0.012, 0.2, 0.108, 0.004, y * 7), [k * 0.007, y + 0.115, 0]);
    if (Math.abs(y - 0.016 - EYE) > 0.2 && y > 0.1) for (const z of [-0.03, 0.03]) pile.put(m.brass, new THREE.SphereGeometry(0.008, 10, 6), [k * 0.008, y - 0.016, z]);
  }
  pile.put(m.lilac, new THREE.SphereGeometry(1, 10, 14).scale(0.006, 0.148, 0.02), [k * 0.007, EYE, 0]);
  for (const y of [EYE - 0.17, EYE + 0.17]) pile.put(m.brass, block(0.006, 0.02, 0.09, 0.002), [k * 0.004, y, 0]);
  pile.done();
}

// The sign over it: brass-edged enamel, hung from the corridor's ceiling on two chains.
export function drawSign(pen, w, h) {
  for (const k of [0, 1]) {
    const y0 = (k * h) / 2;
    const t = h / 2;
    const g = pen.createLinearGradient(0, y0, 0, y0 + t);
    g.addColorStop(0, '#22406A'); g.addColorStop(1, '#15294A');
    pen.fillStyle = g; pen.fillRect(0, y0, w, t);
    pen.strokeStyle = '#D8A850'; pen.lineWidth = t * 0.022; pen.strokeRect(t * 0.07, y0 + t * 0.07, w - t * 0.14, t * 0.86);
    pen.lineWidth = t * 0.01; pen.strokeRect(t * 0.115, y0 + t * 0.115, w - t * 0.23, t * 0.77);
    pen.fillStyle = '#F4E4BC'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.font = '600 ' + Math.round(t * 0.46) + 'px "Gill Sans", "Trebuchet MS", sans-serif';
    pen.fillText(k ? 'CORRIDORS' : 'BEDROOM', w / 2, y0 + t * 0.42, w * 0.8);
    pen.font = 'italic ' + Math.round(t * 0.17) + 'px Georgia, serif';
    pen.fillText(k ? 'library left, wardrobe right, tea wherever you find it' : 'and zero room. Please knock. Not four times.', w / 2, y0 + t * 0.76, w * 0.84);
    for (const x of [t * 0.24, w - t * 0.24]) { pen.strokeStyle = '#D8A850'; pen.lineWidth = t * 0.012; pen.beginPath(); pen.arc(x, y0 + t * 0.44, t * 0.075, 0, 6.3); pen.stroke(); pen.beginPath(); pen.arc(x + t * 0.03, y0 + t * 0.46, t * 0.03, 0, 6.3); pen.stroke(); }
    // Chipped where a ladder once caught it.
    for (let i = 0; i < 16; i += 1) { pen.fillStyle = 'rgba(20,14,10,0.7)'; pen.beginPath(); pen.ellipse(hash(i * 3 + k) < 0.5 ? hash(i * 7) * t * 0.1 : w - hash(i * 7) * t * 0.1, y0 + hash(i * 5 + k) * t, t * 0.02 * hash(i), t * 0.03 * hash(i * 2), i, 0, 6.3); pen.fill(); }
  }
}
function sign(pile, m) {
  const [w, h] = [1.06, 0.265];
  const y = LEVEL + 2.83;
  const z = CZ + R + 0.42;
  for (const [way, row] of [[1, 0], [-1, 1]]) {
    const place = new THREE.Matrix4().makeRotationY(way > 0 ? 0 : Math.PI).setPosition(CX, y, z);
    const g = new THREE.PlaneGeometry(w, h);
    for (let i = 0, uv = g.attributes.uv; i < uv.count; i += 1) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / 2);
    pile.lay(m.sign, g, place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)));
    for (const side of border(w, h, [[-0.008, 0.012], [-0.004, 0.02], [0.008, 0.022], [0.014, 0.014], [0.016, 0]])) pile.lay(m.brass, side, place);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) pile.put(m.brass, new THREE.TorusGeometry(0.014, 0.0036, 6, 14).scale(0.75, 1.15, 1), [CX + s * 0.42, y + h / 2 + 0.022 + k * 0.024, z], [0, k % 2 ? Math.PI / 2 : 0, 0]);
}

// Build it all. "m" the door's materials (zero.js). Returns the two leaves.
export function hangDoor(room, m) {
  const pile = crew(room);
  const place = new THREE.Matrix4().makeTranslation(CX, LEVEL, CZ);
  const put = (material, geometry) => pile.lay(material, geometry, place);
  // The casing on the bedroom's side, from the opening out: a bronze bead that turns into the reveal, a flat band
  // of walnut with rings and small lights let into it, an ogee.
  const cased = (section) => strips(section, archLine(ZERO.door, T, FACE, -1));
  put(m.bronze, cased([[0, 0.27 - 0.145 - SLOT - 0.05], [0, 0.014], [0.008, 0.026], [0.024, 0.032], [0.04, 0.027], [0.05, 0.014]]));
  put(m.wood, cased([[0.05, 0.012], [0.056, 0.022], [0.07, 0.025], [0.08, 0.018], [0.168, 0.018], [0.178, 0.025], [0.19, 0.028], [0.2, 0.038], [0.222, 0.056], [0.246, 0.06], [0.26, 0.052], [0.27, 0.024], [0.273, 0]]));
  put(m.gilt, cased([[0.196, 0.032], [0.198, 0.04], [0.204, 0.044], [0.21, 0.044]]));
  const line = archLine(ZERO.door, T, FACE, -1, 0.124, 120);
  const long = line.at(-1).s;
  const many = LOW ? 23 : 47;
  for (let k = 0; k <= many; k += 1) {
    const s = 0.34 + ((long - 0.68) * k) / many;
    let i = 1; while (i < line.length - 1 && line[i].s < s) i += 1;
    const [a, b] = [line[i - 1], line[i]];
    const q = (s - a.s) / (b.s - a.s);
    const spot = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(...a.p.map((v, c) => v + (b.p[c] - v) * q));
    const lay = (material, geometry, dx = 0, dy = 0, tone = null) => pile.lay(material, geometry, place.clone().multiply(spot).multiply(new THREE.Matrix4().makeTranslation(dx, dy, 0)), tone);
    if (k % 4 === 1) { lay(m.bronze, ringOf([[0.018, 0.018], [0.021, 0.028], [0.028, 0.029], [0.034, 0.018]], LOW ? 10 : 20)); lay(m.glass, dome(0.02, 0.008, LOW ? 8 : 16).translate(0, 0, 0.02), 0, 0, new THREE.Color(1.1, 0.7, 0)); continue; }
    const r = 0.02 + 0.017 * hash(k * 3.3);
    const c = hash(k * 7.7) * 6.28;
    lay(m.gilt, ringOf([[r - 0.0035, 0.018], [r - 0.002, 0.024], [r + 0.002, 0.024], [r + 0.0035, 0.018]], LOW ? 9 : 20));
    lay(m.gilt, ringOf([[0, 0.024], [0.005, 0.023], [0.009, 0.018]], 10), Math.cos(c) * r * 0.45, Math.sin(c) * r * 0.45);
  }
  for (const s of [-1, 1]) {
    pile.put(m.wood, block(0.262, 0.24, 0.07, 0.008, s), [CX + s * (W + 0.142), LEVEL + 0.12, CZ + FACE - 0.03]);
    pile.put(m.bronze, block(0.27, 0.03, 0.078, 0.008, s + 4), [CX + s * (W + 0.142), LEVEL + 0.245, CZ + FACE - 0.03]);
    pile.lay(m.wood, ringOf([[0, 0.02], [0.02, 0.018], [0.03, 0.008], [0.05, 0.006], [0.06, 0.014], [0.074, 0.012], [0.08, 0]], LOW ? 12 : 30), new THREE.Matrix4().makeRotationY(Math.PI).setPosition(CX + s * (W + 0.142), LEVEL + 0.12, CZ + FACE - 0.064));
  }
  // The keystone, a lamp in it.
  pile.put(m.wood, block(0.2, 0.31, 0.085, 0.014, 9), [CX, LEVEL + T + 0.14, CZ + FACE - 0.034]);
  const key = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(CX, LEVEL + T + 0.14, CZ + FACE - 0.076);
  pile.lay(m.bronze, ringOf([[0.05, 0.004], [0.054, 0.018], [0.064, 0.026], [0.076, 0.022], [0.084, 0]], LOW ? 12 : 32), key);
  pile.lay(m.glass, dome(0.052, 0.02, LOW ? 12 : 28).translate(0, 0, 0.006), key, new THREE.Color(1.1, 0.6, 0));
  // The lining on the corridor's side of the slot, the slot's own two walls, and the sill with its tracks.
  lining(pile, { wood: m.wood, metal: m.brass }, { w: ZERO.door, t: T, z0: HUNG + SLOT, z1: R + 0.056, place });
  for (const [z, way] of [[HUNG - SLOT, 1], [HUNG + SLOT, -1]]) { put(m.dark, strips([[0.012, 0], [0.7, 0]], archLine(ZERO.door, T, z, way))); put(m.brass, strips([[0, 0], [0.012, 0]], archLine(ZERO.door, T, z, way))); }
  const across = [-1.34, -0.6, 0, 0.6, 1.34].map((x) => ({ p: [x, 0, 0], e: [0, 0, 1], f: [0, 1, 0], s: x + 2 }));
  const [f, g] = [HUNG - SLOT, HUNG + SLOT];
  put(m.wood, strips([[f - 0.2, 0], [f - 0.185, 0.008], [f - 0.14, 0.012], [f - 0.02, 0.012], [f - 0.015, 0.007], [f, 0.007], [f + 0.005, 0.012], [HUNG - 0.02, 0.012], [HUNG - 0.014, 0.006], [HUNG + 0.014, 0.006], [HUNG + 0.02, 0.012], [g - 0.005, 0.012], [g, 0.007], [g + 0.015, 0.007], [g + 0.02, 0.012], [R + 0.1, 0.012], [R + 0.13, 0]], across));
  for (const z of [f - 0.115, f - 0.075, g + 0.05, g + 0.09]) put(m.brass, strips([[z - 0.007, 0.0118], [z - 0.004, 0.0145], [z + 0.004, 0.0145], [z + 0.007, 0.0118]], across));
  // Each leaf's own track down the middle, and studs where the sill is held down.
  put(m.bronze, strips([[HUNG - 0.022, 0.0118], [HUNG - 0.018, 0.0146], [HUNG - 0.012, 0.0146], [HUNG - 0.01, 0.007], [HUNG + 0.01, 0.007], [HUNG + 0.012, 0.0146], [HUNG + 0.018, 0.0146], [HUNG + 0.022, 0.0118]], across));
  for (let k = 0; k < 9; k += 1) for (const z of [f - 0.095, g + 0.07]) pile.put(m.brass, new THREE.SphereGeometry(0.009, 10, 5).scale(1, 0.5, 1), [CX + (k - 4) * 0.27, LEVEL + 0.012, CZ + z]);
  sign(pile, m);
  pile.done();
  return [-1, 1].map((k) => { const one = leaf(m, k); room.add(one); return one; });
}
