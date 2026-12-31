// What looks back: whoever walks the ship, as its mirrors, its water, its dark glass and its waxed floors
// have them. It stands where they stand, looks where they look, a little late, and wears what they have
// tried on in the wardrobe. It is on a layer of its own that no eye in the ship draws, and is only
// shown while a reflection is being drawn (seen, for a glass that draws the room again; glimpse, for
// a surface that only needs what looks back), so with none in view it costs nothing.
import { THREE } from '../../../storyboard/rig.js';
import { PLAN } from './plan.js';
import { plain as LOW } from './worn.js';

export const SELF = 1;                              // the layer reflections alone draw (sonics.js and eggs.js know it too)
const TAU = Math.PI * 2;
const EYE = PLAN.eye;                               // its eye is as high as the visitor's own
const BEHIND = 0.44;                                // and as far forward: the rest of it stands this far behind that
const Q = LOW ? 0.55 : 1;                           // how finely it is turned
const few = (n, least = 3) => Math.max(least, Math.round(n * Q));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

///////////////
// Shapes
///////////////

// What the shader makes of each part (KIND in SHADER).
const KIND = { metal: 0, rubber: 1, mesh: 2, lamp: 3, eye: 4, wool: 5, leather: 6, pinstripe: 7, tweed: 8, glass: 9, stripes: 10, linen: 11 };
const BRONZE = { c: '#C2925A', r: 0.46, m: 0.74, k: KIND.metal };
const GOLD = { c: '#E0B672', r: 0.45, m: 0.82, k: KIND.metal };
const DARK = { c: '#7C6242', r: 0.48, m: 0.85, k: KIND.metal };
const STEEL = { c: '#B4B0A6', r: 0.3, m: 0.95, k: KIND.metal };
const RUBBER = { c: '#12110F', r: 0.82, m: 0.0, k: KIND.rubber };

// A surface laid out by at(u, v), u to its right as it faces -z and v up it, so that it faces out. Each
// corner knows how far it stands out of its neighbours (rubbed there) or lies in among them (grimed).
function grid(cols, rows, at, { closed = false, us = null, vs = null, uv = (u, v) => [u, v] } = {}) {
  const U = us ?? Array.from({ length: cols + 1 }, (_, i) => i / cols);
  const W = vs ?? Array.from({ length: rows + 1 }, (_, j) => j / rows);
  const [w, h] = [U.length, W.length];
  const [p, t, idx] = [[], [], []];
  for (const v of W) for (const u of U) { p.push(...at(u, v)); t.push(...uv(u, v)); }
  for (let j = 0; j < h - 1; j += 1) for (let i = 0; i < w - 1; i += 1) {
    const a = j * w + i;
    idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const [a, b, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3];
    const [x1, y1, z1, x2, y2, z2] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const [nx, ny, nz] = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
    for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; }
  }
  if (closed) for (let j = 0; j < h; j += 1) for (let q = 0; q < 3; q += 1) {
    const [a, b] = [(j * w) * 3 + q, (j * w + w - 1) * 3 + q];
    n[a] = n[b] = n[a] + n[b];
  }
  const e = new Float32Array(p.length / 3);
  for (let k = 0; k < e.length; k += 1) {
    const l = Math.hypot(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]) || 1;
    for (let q = 0; q < 3; q += 1) n[k * 3 + q] /= l;
  }
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const k = j * w + i;
    let [out, far] = [0, 1e-9];
    for (const [a, b] of [[closed ? j * w + ((i - 1 + w - 1) % (w - 1)) : i ? k - 1 : -1, closed ? j * w + ((i + 1) % (w - 1)) : i < w - 1 ? k + 1 : -1], [j ? k - w : -1, j < h - 1 ? k + w : -1]]) {
      if (a < 0 || b < 0) continue;
      let o = 0;
      const [da, db] = [a, b].map((q) => { const d = [0, 1, 2].map((s) => p[k * 3 + s] - p[q * 3 + s]); const l = Math.hypot(...d) || 1e-9; o += (d[0] * n[k * 3] + d[1] * n[k * 3 + 1] + d[2] * n[k * 3 + 2]) / l; return l; });
      if (Math.min(da, db) > 1e-6) { out += o; far += 1; }
    }
    e[k] = out / 2;
  }
  return { p, n, t, e, idx };
}

// One of three.js's own shapes, as those above are.
function from(geometry) {
  const g = geometry.index ? geometry : geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  return { p: Array.from(g.attributes.position.array), n: g.attributes.normal.array, t: Array.from(g.attributes.uv.array), e: new Float32Array(g.attributes.position.count), idx: Array.from(g.index.array) };
}

// Where a thing sits on a surface: at o, standing out along n.
function seat(o, n, up = [0, 1, 0]) {
  const N = new THREE.Vector3(...n).normalize();
  const U = new THREE.Vector3(...up).addScaledVector(N, -new THREE.Vector3(...up).dot(N)).normalize();
  return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(N, U), U, N).setPosition(...o);
}

// Turned about its own axis z, the profile's rows [radius, height] from its foot out.
const turned = (rows, sides) => grid(sides, rows.length - 1, (u, v) => {
  const [r, y] = rows[Math.round(v * (rows.length - 1))];
  return [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, y];
}, { closed: true, uv: (u, v) => [u * TAU * rows[0][0], v] });
// Turned about the upright, bearing 0 toward -z and on toward +x.
const upright = (rows, sides, wide = () => 1) => grid(sides, rows.length - 1, (u, v) => {
  const [r, y] = rows[Math.round(v * (rows.length - 1))];
  const k = r * wide(u * TAU);
  return [Math.sin(u * TAU) * k, y, -Math.cos(u * TAU) * k];
}, { closed: true, uv: (u, v) => [u * TAU * rows[0][0], rows[Math.round(v * (rows.length - 1))][1]] });
// A frame round a rounded oblong a by b (halves) in the plane of its seat: rows [how far in, height].
const framed = (a, b, corner, rows, sides = 32) => grid(sides, rows.length - 1, (u, v) => {
  const [inset, y] = rows[Math.round(v * (rows.length - 1))];
  const th = u * TAU;
  const [A, B, C] = [Math.max(a - inset, 0), Math.max(b - inset, 0), Math.max(Math.min(corner, a - inset, b - inset), 0)];
  const [c, s] = [Math.cos(th), Math.sin(th)];
  const soft = (q) => Math.sign(q) * Math.min(1, Math.abs(q) * 1.6);
  return [soft(c) * (A - C) + c * C, soft(s) * (B - C) + s * C, y];
}, { closed: true });
const pipe = (points, r, segs, sides) => from(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), few(segs), r, few(sides, 4), false));

// Many shapes in one mesh. look: c its colour, r how rough, m how much a metal, k its KIND; dark(x, y, z)
// how much light reaches a point of it.
function pile() {
  const [P, N, C, L, A, I] = [[], [], [], [], [], []];
  const ink = new THREE.Color();
  const [q, d] = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    put(shape, look, at = null, { dark = null, mirrored = false } = {}) {
      const base = P.length / 3;
      ink.set(look.c);
      const turn = at && new THREE.Matrix3().getNormalMatrix(at);
      for (let k = 0; k < shape.p.length / 3; k += 1) {
        q.fromArray(shape.p, k * 3);
        d.fromArray(shape.n, k * 3);
        if (at) { q.applyMatrix4(at); d.applyMatrix3(turn).normalize(); }
        P.push(q.x, q.y, q.z);
        N.push(d.x, d.y, d.z);
        C.push(ink.r, ink.g, ink.b);
        const e = shape.e[k];
        L.push(look.r, look.m, look.k, clamp(1 + Math.min(0, e + 0.1) * 0.9, 0.25, 1) * (dark ? dark(q.x, q.y, q.z) : 1));
        A.push(shape.t[k * 2], shape.t[k * 2 + 1], clamp((e - 0.16) * 2.2));
      }
      for (let k = 0; k < shape.idx.length; k += 3) I.push(base + shape.idx[k], base + shape.idx[k + (mirrored ? 2 : 1)], base + shape.idx[k + (mirrored ? 1 : 2)]);
      return this;
    },
    done(material, name) {
      const g = new THREE.BufferGeometry();
      for (const [key, list, size] of [['position', P, 3], ['normal', N, 3], ['tint', C, 3], ['look', L, 4], ['laid', A, 3]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
      g.setIndex(I);
      const mesh = new THREE.Mesh(g, material);
      mesh.name = name;
      mesh.frustumCulled = false;                   // seen() has looked already
      mesh.raycast = () => {};
      return mesh;
    },
  };
}

///////////////
// Its body
///////////////

const FOOT = 0.15;                                  // the heights it changes at: the fender's top, the skirt's,
const WAIST = 0.94;                                 // the shoulders'
const NECK = 1.343;                                 // and the neck's
const CROWN = 1.6;
const PANELS = 12;
// The skirt's corners at a height: a round at the waist, longer than wide and further out in front at the foot.
const cornerAt = (k, y) => {
  const a = ((k + 0.5) / PANELS) * TAU;
  const t = clamp((WAIST - y) / (WAIST - FOOT));
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return [mix(0.392, 0.5, t) * s, -mix(0.392, c > 0 ? 0.625 : 0.555, t) * c];
};
// How far out the body reaches at bearing a and height y, without its hemispheres and slats.
function reachAt(a, y) {
  if (y >= WAIST) return y < 0.99 ? 0.42 : mix(0.394, 0.322, clamp((y - 0.99) / (NECK - 0.99)));
  const [s, c] = [Math.sin(a), -Math.cos(a)];
  for (let k = 0; k < PANELS; k += 1) {
    const [p, q] = [cornerAt(k, y), cornerAt(k + 1, y)];
    const [ex, ez] = [q[0] - p[0], q[1] - p[1]];
    const det = s * ez - c * ex;
    if (Math.abs(det) < 1e-9) continue;
    const r = (p[0] * ez - p[1] * ex) / det;
    const u = Math.abs(ex) > Math.abs(ez) ? (s * r - p[0]) / ex : (c * r - p[1]) / ez;
    if (r > 0 && u >= -1e-6 && u <= 1 + 1e-6) return r;
  }
  return 0.5;
}
const outAt = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];

const rivet = turned([[0.0078, 0], [0.0066, 0.004], [0.0004, 0.006]], few(8, 5));
const SOCKET = [0.155, 1.06, -0.405];               // where the arm and the gun are hung, either side

const ball2 = (r) => grid(few(20, 10), few(6, 4), (u, v) => { const f = v * Math.PI * 0.5; return [Math.cos(u * TAU) * Math.cos(f) * r, Math.sin(u * TAU) * Math.cos(f) * r, Math.sin(f) * r]; }, { closed: true });
function trunk() {
  const b = pile();
  // The fender: a heavy black apron with a bronze tread round its top, clear of the floor by a finger.
  const around = few(84);
  const wide = Array.from({ length: around + 1 }, (_, i) => { let r = 0; for (const d of [-0.12, -0.06, 0, 0.06, 0.12]) r += reachAt((i / around) * TAU + d, FOOT) / 5; return r; });
  const loop = (rows) => grid(around, rows.length - 1, (u, v) => { const [o, y] = rows[Math.round(v * (rows.length - 1))]; return outAt(u * TAU, wide[Math.round(u * around)] + o, y); }, { closed: true, uv: (u, v) => [u * 3.6, rows[Math.round(v * (rows.length - 1))][1]] });
  // Under it, for what lies flat to see: a plate, a ring of bronze and what it glides on.
  b.put(grid(around, 1, (u, v) => outAt(u * TAU, (wide[Math.round(u * around)] - 0.05) * (1 - v), 0.03), { closed: true }), DARK, null, { dark: () => 0.55 });
  b.put(upright([[0.3, 0.03], [0.302, 0.018], [0.32, 0.014], [0.338, 0.018], [0.34, 0.03]], few(48, 20)), BRONZE);
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * TAU; b.put(ball2(0.06), GOLD, seat(outAt(a, 0.17, 0.034), [0, -1, 0], [0, 0, 1]).scale(new THREE.Vector3(1, 1, 0.4))); }
  b.put(loop([[-0.1, 0.014], [0.05, 0.014], [0.062, 0.02], [0.068, 0.034], [0.07, 0.084], [0.066, 0.092]]), RUBBER, null, { dark: (x, y) => mix(0.3, 1, smooth(0.0, 0.06, y)) });
  b.put(loop([[0.06, 0.09], [0.076, 0.093], [0.079, 0.099], [0.076, 0.106], [0.05, 0.128], [0.044, 0.136], [0.014, 0.14], [0.008, 0.146], [-0.02, 0.15]]), DARK);
  for (let i = 0; i < 36; i += 1) { const a = ((i + 0.5) / 36) * TAU; const r = reachAt(a, FOOT); b.put(rivet, BRONZE, seat(outAt(a, r + 0.062, 0.1165), [Math.sin(a) * 0.62, 0.78, -Math.cos(a) * 0.62])); }
  // The skirt: twelve panels sunk in raised borders, four hemispheres to each, seated in rings.
  const ball = grid(few(20, 10), few(6, 4), (u, v) => { const f = v * Math.PI * 0.5; return [Math.cos(u * TAU) * Math.cos(f) * 0.056, Math.sin(u * TAU) * Math.cos(f) * 0.056, Math.sin(f) * 0.056]; }, { closed: true, uv: (u, v) => [u * 0.35, v * 0.09] });
  const washer = turned([[0.071, 0], [0.0695, 0.0055], [0.063, 0.0078], [0.0565, 0.004]], few(22, 11));
  for (let k = 0; k < PANELS; k += 1) {
    const [a0, a1, b0, b1] = [cornerAt(k - 1, FOOT), cornerAt(k, FOOT), cornerAt(k - 1, WAIST), cornerAt(k, WAIST)];
    const on = (u, v) => [mix(mix(a0[0], a1[0], u), mix(b0[0], b1[0], u), v), mix(FOOT, WAIST, v), mix(mix(a0[1], a1[1], u), mix(b0[1], b1[1], u), v)];
    const [m, l, up] = [on(0.5, 0.5), on(0.49, 0.5), on(0.5, 0.51)];
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...up), new THREE.Vector3(...m)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...m), new THREE.Vector3(...l))).normalize();
    const high = Math.hypot(...[0, 1, 2].map((q) => on(0.5, 1)[q] - on(0.5, 0)[q]));
    const spans = (v) => mix(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), v);
    const spots = [0.13, 0.375, 0.62, 0.865].map((v) => on(0.5, v));
    // Its border in metres, whatever the panel's width there.
    const inner = Array.from({ length: few(7, 4) }, (_, i) => i);
    const us = [0, 1, 2, 3, ...inner.map((i) => 4 + i), 4 + inner.length, 5 + inner.length, 6 + inner.length, 7 + inner.length];
    const edgeOf = [0, 0.018, 0.024, 0.03];
    const last = us.length - 1;
    const across = (i, v) => { const w = spans(v); if (i < 4) return edgeOf[i] / w; if (i > last - 4) return 1 - edgeOf[last - i] / w; return mix(0.034 / w, 1 - 0.034 / w, (i - 4) / (last - 8)); };
    const vs = [0, 0.018, 0.024, 0.03].map((x) => x / high);
    const tall = [...vs, ...Array.from({ length: few(26, 12) }, (_, j) => mix(0.034 / high, 1 - 0.034 / high, j / (few(26, 12) - 1))), ...vs.map((x) => 1 - x).reverse()];
    const sunk = (u, v) => { const w = spans(v); const d = Math.min(Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * high); return -0.011 * smooth(0.0185, 0.0255, d); };
    b.put(grid(0, 0, (i, v) => { const u = across(Math.round(i), v); const q = on(u, v); const h = sunk(u, v); return [q[0] + n.x * h, q[1] + n.y * h, q[2] + n.z * h]; }, { us, vs: tall, uv: (i, v) => [across(Math.round(i), v) * spans(v) + k * 0.7, v * high] }), BRONZE, null, {
      dark: (x, y, z) => { let s = 1; for (const [sx, sy, sz] of spots) { const d = Math.hypot(x - sx, (y - sy) * (y < sy ? 0.72 : 1.1), z - sz); s *= mix(0.42, 1, smooth(0.06, 0.125, d)); } return s * mix(0.5, 1, smooth(WAIST, WAIST - 0.13, y)) * mix(0.6, 1, smooth(FOOT, FOOT + 0.07, y)); },
    });
    // The seam between it and the next, a rounded strip, and the rivets down its border.
    const [e0, e1] = [cornerAt(k, FOOT), cornerAt(k, WAIST)];
    b.put(pipe([[e0[0], FOOT - 0.01, e0[1]], [mix(e0[0], e1[0], 0.5), (FOOT + WAIST) / 2, mix(e0[1], e1[1], 0.5)], [e1[0], WAIST, e1[1]]], 0.0065, 4, 8), GOLD);
    for (let j = 0; j < 5; j += 1) for (const side of [0, 1]) { const v = 0.012 + j * 0.244; const u = side ? 1 - 0.0092 / spans(v) : 0.0092 / spans(v); b.put(rivet, GOLD, seat(on(u, v), [n.x, n.y, n.z]).scale(new THREE.Vector3(0.6, 0.6, 0.6))); }
    for (const at of spots) {
      const s = [at[0] - n.x * 0.011, at[1] - n.y * 0.011, at[2] - n.z * 0.011];
      const sit = seat(s, [n.x, n.y, n.z]);
      const lift = (x, y, z) => (x - s[0]) * n.x + (y - s[1]) * n.y + (z - s[2]) * n.z;
      b.put(washer, DARK, sit);
      b.put(ball, GOLD, sit, { dark: (x, y, z) => mix(0.35, 1, smooth(0.002, 0.03, lift(x, y, z))) });
    }
  }
  // The collar under the shoulders, a heavy rolled band.
  b.put(upright([[0.38, 0.915], [0.408, 0.918], [0.418, 0.926], [0.421, 0.938], [0.421, 0.978], [0.417, 0.988], [0.408, 0.994], [0.39, 0.997]], few(72)), BRONZE);
  for (let i = 0; i < 28; i += 1) { const a = ((i + 0.5) / 28) * TAU; b.put(rivet, GOLD, seat(outAt(a, 0.42, 0.958), [Math.sin(a), 0, -Math.cos(a)])); }
  // The shoulders, dark behind their slats, with a band about their middle.
  const under = (x, y) => mix(0.36, 0.7, smooth(1.0, 1.32, y));
  b.put(upright([[0.393, 0.99], [0.37, 1.115], [0.366, 1.128], [0.376, 1.134], [0.379, 1.142], [0.374, 1.176], [0.366, 1.182], [0.357, 1.186], [0.324, 1.334]], few(72)), DARK, null, { dark: under });
  b.put(upright([[0.31, 1.325], [0.34, 1.327], [0.347, 1.333], [0.349, 1.342], [0.345, 1.352], [0.335, 1.357], [0.29, 1.36]], few(72)), BRONZE);
  // The slats: bronze plaques with round feet, each on two rivets, short ones over the boxes in front.
  const slats = 28;
  for (let i = 0; i < slats; i += 1) {
    const a = ((i + 0.5) / slats) * TAU;
    const front = Math.min(a, TAU - a) < 0.66;
    const [y0, y1, w, thick] = [front ? 1.176 : 1.012, 1.322, 0.0245, 0.0125];
    const at = (y, x, h) => { const r = mix(0.394, 0.322, (y - 0.99) / (NECK - 0.99)) + 0.006 + h; return [Math.sin(a) * r + Math.cos(a) * x, y, -Math.cos(a) * r + Math.sin(a) * x]; };
    const [us2, side] = [[-1, -1, -0.82, -0.6, 0, 0.6, 0.82, 1, 1], [0, 0.6, 0.93, 1, 1.02, 1, 0.93, 0.6, 0]];
    const ends = [0, 0.004, 0.009, 0.016, 0.025];
    const vs2 = [...ends, 0.06, (y1 - y0) / 2, y1 - y0 - 0.02, y1 - y0 - 0.008, y1 - y0 - 0.002, y1 - y0];
    b.put(grid(0, 0, (u, y) => { const foot = y < 0.0245 ? Math.sqrt(clamp(1 - ((0.0245 - y) / 0.0245) ** 2, 0.03)) : 1; const tip = smooth(-0.001, 0.007, y) * smooth(-0.001, 0.007, y1 - y0 - y); return at(y0 + y, us2[u] * w * foot, side[u] * thick * mix(0.3, 1, tip)); }, { us: us2.map((_, u) => u), vs: vs2, uv: (u, y) => [us2[u] * w + i * 0.31, y] }), GOLD);
    for (const y of front ? [y0 + 0.024, 1.3] : [y0 + 0.024, 1.158, 1.3]) b.put(rivet, BRONZE, seat(at(y, 0, thick), [Math.sin(a), 0.2, -Math.cos(a)]).scale(new THREE.Vector3(0.85, 0.85, 0.85)));
  }
  // The two boxes the arm and the gun come out of, joined across the middle.
  for (const s of [-1, 1]) {
    const sit = seat([s * SOCKET[0], SOCKET[1], -0.3], [0, 0, -1]);
    b.put(framed(0.112, 0.094, 0.02, [[0, -0.02], [0, 0.126], [0.004, 0.133], [0.011, 0.136], [0.021, 0.136], [0.026, 0.133], [0.029, 0.127], [0.031, 0.088], [0.2, 0.086]], few(48, 20)), BRONZE, sit, { dark: (x, y, z) => (z < -0.425 ? 1 : Math.hypot(x - s * SOCKET[0], y - SOCKET[1]) < 0.085 ? 0.35 : 0.8) });
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.put(rivet, GOLD, seat([s * SOCKET[0] + x * 0.093, SOCKET[1] + y * 0.075, -0.435], [0, 0, -1]).scale(new THREE.Vector3(0.7, 0.7, 0.7)));
    b.put(turned([[0.072, 0], [0.072, 0.008], [0.068, 0.013], [0.062, 0.013], [0.056, 0.006]], few(28, 14)), GOLD, seat([s * SOCKET[0], SOCKET[1], -0.388], [0, 0, -1]));
  }
  b.put(framed(0.05, 0.05, 0.01, [[0, 0], [0, 0.118], [0.006, 0.123], [0.05, 0.123]], 16), DARK, seat([0, SOCKET[1], -0.3], [0, 0, -1]));
  // The neck: a drum of black mesh between three rings, its struts leaning in as they climb.
  b.put(upright([[0.262, 1.35], [0.24, CROWN + 0.01]], few(56)), { c: '#6E5A3C', r: 0.45, m: 0.9, k: KIND.mesh }, null, { dark: (x, y) => 0.45 + 0.35 * Math.abs(Math.sin(((y - 1.35) / 0.25) * Math.PI * 3)) });
  [[0.338, 1.402], [0.323, 1.474], [0.309, 1.546]].forEach(([r, y]) => b.put(upright([[0.236, y - 0.004], [r - 0.014, y - 0.012], [r - 0.004, y - 0.01], [r, y - 0.003], [r, y + 0.004], [r - 0.004, y + 0.01], [r - 0.02, y + 0.014], [0.236, y + 0.024]], few(72)), BRONZE, null, { dark: (x, q, z) => smooth(0.22, 0.31, Math.hypot(x, z)) * 0.65 + 0.35 }));
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    const [t, o] = [[Math.cos(a), 0, Math.sin(a)], (r, y, x) => [Math.sin(a) * r + Math.cos(a) * x, y, -Math.cos(a) * r + Math.sin(a) * x]];
    const rows = [1.352, 1.36, 1.45, 1.54, CROWN - 0.004];
    b.put(grid(5, rows.length - 1, (u, v) => { const y = rows[Math.round(v * (rows.length - 1))]; const k = Math.round(u * 5); return o(mix(0.318, 0.282, (y - 1.35) / 0.25) - [0.05, 0.004, 0, 0, 0.004, 0.05][k], y, [-0.008, -0.008, -0.005, 0.005, 0.008, 0.008][k]); }, { uv: (u, v) => [u * 0.03 + i, v * 0.25] }), DARK, null, { dark: () => 0.75 });
    void t;
  }
  return b;
}

const PIVOT = [0, EYE, -0.232];                     // what the eyestalk turns on
function dome() {
  const b = pile();
  const rows = [[0.27, CROWN - 0.012], [0.292, CROWN - 0.01], [0.298, CROWN - 0.003], [0.298, CROWN + 0.04], [0.294, CROWN + 0.047], [0.283, CROWN + 0.05], [0.279, CROWN + 0.056]];
  const n = few(20, 9);
  for (let i = 0; i <= n; i += 1) { const f = (i / n) * Math.PI * 0.5; rows.push([Math.max(0.0005, 0.277 * Math.cos(f)), CROWN + 0.06 + 0.207 * Math.sin(f)]); }
  b.put(upright(rows, few(80)), BRONZE, null, { dark: (x, y, z) => mix(0.45, 1, smooth(0.04, 0.12, Math.hypot(x * 1.2, (y - PIVOT[1]) * 0.8, Math.min(0, z + 0.27) * 0.4))) });
  for (let i = 0; i < 24; i += 1) { const a = ((i + 0.5) / 24) * TAU; b.put(rivet, GOLD, seat(outAt(a, 0.298, CROWN + 0.019), [Math.sin(a), 0, -Math.cos(a)]).scale(new THREE.Vector3(0.72, 0.72, 0.72))); }
  // Two seams over it, from the band to the crown behind the eye.
  for (const a of [Math.PI * 0.5, -Math.PI * 0.5, Math.PI]) b.put(pipe(Array.from({ length: 9 }, (_, i) => { const f = 0.05 + (i / 8) * 1.45; const r = 0.2775 * Math.cos(f); return outAt(a, r, CROWN + 0.06 + 0.2075 * Math.sin(f)); }), 0.0032, 14, 5), DARK);
  b.put(turned([[0.034, 0], [0.034, 0.005], [0.03, 0.009], [0.012, 0.011], [0.0004, 0.0115]], few(24, 12)), DARK, seat([0, CROWN + 0.265, 0], [0, 1, 0], [0, 0, 1]));
  // The two lamps, each in a cage on a collar.
  for (const s of [-1, 1]) {
    const [a, f] = [s * 0.98, 0.72];
    const o = [Math.sin(a) * 0.277 * Math.cos(f), CROWN + 0.06 + 0.207 * Math.sin(f), -Math.cos(a) * 0.277 * Math.cos(f)];
    const sit = seat(o, [Math.sin(a) * 0.66, 0.72, -Math.cos(a) * 0.66]);
    b.put(turned([[0.062, -0.03], [0.062, 0.002], [0.059, 0.008], [0.052, 0.011], [0.049, 0.018], [0.049, 0.026], [0.045, 0.03], [0.034, 0.03]], few(32, 14)), GOLD, sit);
    b.put(turned([[0.0355, 0.028], [0.037, 0.034], [0.037, 0.082], [0.034, 0.094], [0.024, 0.103], [0.0005, 0.107]], few(28, 12)), { c: '#FFE2B0', r: 0.3, m: 0, k: KIND.lamp }, sit);
    for (let i = 0; i < 6; i += 1) { const g = (i / 6) * TAU; const at = (r, y) => [Math.cos(g) * r, Math.sin(g) * r, y]; b.put(pipe([at(0.043, 0.026), at(0.0435, 0.06), at(0.042, 0.09), at(0.03, 0.109), at(0.006, 0.114)], 0.0026, 10, 5), DARK, sit); }
    b.put(from(new THREE.TorusGeometry(0.0435, 0.0026, few(6, 4), few(28, 14))), DARK, sit.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.062)));
  }
  // The slot the eye looks out of, hooded, its barrel lying across it.
  const slot = seat([0, PIVOT[1] + 0.008, -0.205], [0, 0.05, -1]);
  b.put(framed(0.058, 0.088, 0.02, [[0, -0.05], [0, 0.066], [0.003, 0.072], [0.009, 0.074], [0.013, 0.071], [0.015, 0.064], [0.016, 0.0], [0.07, -0.004]], few(40, 18)), DARK, slot, { dark: (x, y, z) => (z < -0.262 ? 1 : 0.3) });
  b.put(turned([[0.0005, -0.046], [0.03, -0.046], [0.034, -0.042], [0.036, -0.03], [0.036, 0.03], [0.034, 0.042], [0.03, 0.046], [0.0005, 0.046]], few(24, 12)), GOLD, seat(PIVOT, [1, 0, 0]));
  return b;
}
function stalk() {
  const b = pile();
  const ahead = seat([0, 0, 0], [0, 0, -1]);
  b.put(turned([[0.03, 0.02], [0.03, 0.046], [0.026, 0.052], [0.021, 0.056], [0.0165, 0.066], [0.0145, 0.25]], few(24, 12)), STEEL, ahead, { dark: (x, y, z) => mix(0.35, 1, smooth(0.03, 0.09, -z)) });
  // Five discs of smoked glass, each less than the last.
  [0.066, 0.061, 0.056, 0.051, 0.046].forEach((r, i) => { const z = 0.088 + i * 0.029; b.put(turned([[0.014, z], [r - 0.002, z], [r, z + 0.002], [r, z + 0.005], [r - 0.002, z + 0.007], [0.014, z + 0.007]], few(36, 16)), { c: '#5C7486', r: 0.12, m: 0.1, k: KIND.glass }, ahead); });
  b.put(turned([[0.0145, 0.232], [0.024, 0.236], [0.029, 0.243], [0.031, 0.252], [0.045, 0.27], [0.055, 0.29], [0.0585, 0.312], [0.0585, 0.328], [0.0565, 0.333], [0.0535, 0.334], [0.0525, 0.342], [0.0495, 0.347], [0.045, 0.347], [0.0425, 0.342], [0.041, 0.333]], few(40, 18)), BRONZE, ahead);
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; b.put(rivet, DARK, seat([Math.cos(a) * 0.0585, Math.sin(a) * 0.0585, -0.32], [Math.cos(a), Math.sin(a), 0], [0, 0, 1]).scale(new THREE.Vector3(0.45, 0.45, 0.45))); }
  b.put(grid(few(32, 16), few(6, 3), (u, v) => { const r = 0.0425 * (1 - v); return [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, 0.334 + 0.007 * (1 - (1 - v) ** 2)]; }, { closed: true, uv: (u, v) => [Math.cos(u * TAU) * (1 - v), Math.sin(u * TAU) * (1 - v)] }), { c: '#2A7CFF', r: 0.08, m: 0, k: KIND.eye }, ahead);
  return b;
}
// The arm in three lengths that slide one in another, a black plunger at the end of the last; and the gun.
const ARM = { least: 0.3, more: 0.3, cup: 0.066 };
function arm() {
  const ahead = seat([0, 0, 0], [0, 0, -1]);
  const tube = (r, from0, to, lip) => turned([[r * 0.98, from0], [r, from0 + 0.003], [r, to - 0.02], [r + lip, to - 0.018], [r + lip, to - 0.002], [r + lip - 0.0015, to], [r * 0.6, to]], few(24, 12));
  const first = pile();
  first.put(from(new THREE.SphereGeometry(0.057, few(28, 14), few(18, 9))), STEEL, null, { dark: (x, y, z) => mix(0.3, 1, smooth(0.01, -0.03, z)) });
  first.put(turned([[0.031, 0.044], [0.031, 0.062], [0.028, 0.066], [0.022, 0.068]], few(24, 12)), DARK, ahead);
  first.put(tube(0.0215, 0.05, 0.215, 0.0035), STEEL, ahead);
  const second = pile().put(tube(0.0168, -0.12, 0.055, 0.003), STEEL, ahead);
  const last = pile();
  last.put(tube(0.0122, -0.2, 0.0, 0.0), STEEL, ahead);
  last.put(turned([[0.0125, -0.016], [0.019, -0.014], [0.021, -0.008], [0.021, 0.0], [0.024, 0.004]], few(24, 12)), DARK, ahead);
  last.put(turned([[0.012, 0], [0.026, 0.002], [0.033, 0.007], [0.042, 0.018], [0.057, 0.036], [0.067, 0.052], [0.071, 0.062], [0.0712, 0.066], [0.0685, 0.0665], [0.063, 0.057], [0.05, 0.036], [0.032, 0.018], [0.0005, 0.011]], few(40, 18)), RUBBER, ahead, { dark: (x, y, z) => (z < -0.012 && Math.hypot(x, y) < 0.03 - z * 0.0 ? 0.4 : 1) });
  return [first, second, last];
}
function gun() {
  const b = pile();
  const ahead = seat([0, 0, 0], [0, 0, -1]);
  b.put(from(new THREE.SphereGeometry(0.057, few(28, 14), few(18, 9))), STEEL, null, { dark: (x, y, z) => mix(0.3, 1, smooth(0.01, -0.03, z)) });
  b.put(turned([[0.03, 0.046], [0.03, 0.064], [0.026, 0.068], [0.013, 0.07], [0.0115, 0.075], [0.0115, 0.335], [0.0135, 0.336], [0.0135, 0.352], [0.011, 0.354], [0.0085, 0.352], [0.0085, 0.33]], few(22, 11)), STEEL, ahead);
  for (const z of [0.082, 0.292]) b.put(turned([[0.012, z - 0.003], [0.03, z - 0.003], [0.0315, z], [0.03, z + 0.003], [0.012, z + 0.003]], few(28, 14)), DARK, ahead);
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; const at = (z, r) => [Math.cos(a) * r, Math.sin(a) * r, -z]; b.put(pipe([at(0.078, 0.027), at(0.13, 0.0275), at(0.24, 0.0275), at(0.296, 0.027)], 0.0032, 6, 6), STEEL); }
  return b;
}

///////////////
// What it has on
///////////////

// Every outfit of the wardrobe (areas/wardrobe.js OUTFITS) and how it sits on this body: coats [colour,
// cloth, how low the hem hangs, what it is trimmed with], the outer one last; tie, bow, scarf, hat, celery.
export const WORN = {
  pinstripe: { coats: [{ c: '#4A3222', k: 'pinstripe', hem: 0.9, close: true }, { c: '#8A6238', k: 'wool', hem: 0.24, buttons: '#2A1A0E' }], tie: '#7A1C22' },
  blue: { coats: [{ c: '#1E3070', k: 'pinstripe', hem: 0.8, buttons: '#10142A' }], tie: '#8A2A30' },
  leather: { coats: [{ c: '#1F1813', k: 'leather', hem: 0.74, buttons: '#8A8478' }] },
  cricket: { coats: [{ c: '#E6DCC2', k: 'linen', hem: 0.46, trim: '#A8262A', buttons: '#C8A868' }], celery: true },
  scarf: { coats: [{ c: '#6A3224', k: 'wool', hem: 0.36, buttons: '#3A2414' }], scarf: true, hat: true },
  eleventh: { coats: [{ c: '#7A634A', k: 'tweed', hem: 0.76, patches: '#4A2C18', buttons: '#3A2414' }], bow: '#7A1424' },
};
const coatAt = (a, y, hem, more = 0) => {
  const swing = Math.min(a, TAU - a);
  const low = (1 - clamp((y - hem) / (1.3 - hem))) * mix(0.55, 1, clamp((1.3 - hem) / 0.95));
  const body = y > 1.3 ? mix(0.372, 0.35, smooth(1.3, 1.375, y)) : reachAt(a, y) + mix(0.026, 0.066, smooth(0.99, 0.88, y));
  const over = Math.max(body, y < 0.99 ? 0.447 : 0);
  const fold = 0.5 + 0.5 * Math.sin(a * 13 + 1.7 * Math.sin(a * 3 + 0.6) + y * 1.5) + 0.35 * Math.sin(a * 29 + y * 3.1);
  return over + more + low * (0.012 + 0.034 * fold) + 0.004 * Math.sin(y * 31 + a * 5) * smooth(1.32, 1.1, y) + 0.01 * smooth(1.1, 1.5, swing) * smooth(1.32, 1.2, y);
};
const openAt = (y, close) => (close ? 0.86 : 1) * (y > 1.2 ? mix(0.6, 0.44, smooth(1.2, 1.375, y)) : mix(0.52, 0.6, smooth(0.5, 1.2, y)));

function coat(b, { c, k, hem, trim, buttons, patches, close = false }, layer) {
  const cloth = { c, r: k === 'leather' ? 0.34 : 0.9, m: 0, k: KIND[k] };
  const more = layer * 0.018;
  const [cols, rows] = [few(120, 60), few(34, 18)];
  const yAt = (v) => (v > 0.88 ? mix(1.3, 1.378, (v - 0.88) / 0.12) : mix(hem, 1.3, v / 0.88));
  const at = (u, y, off = 0) => { const o = openAt(y, close); const a = mix(o, TAU - o, u); return outAt(a, coatAt(a, y, hem, more + off), y); };
  const shade = (x, y, z) => { const a = Math.atan2(x, -z); const r = Math.hypot(x, z); const fold = coatAt(a < 0 ? a + TAU : a, y, hem, more); return clamp(mix(0.62, 1, smooth(-0.03, 0.0, r - fold)) * mix(0.72, 1, smooth(hem - 0.1, 1.2, y)), 0.3, 1); };
  b.put(grid(cols, rows, (u, v) => at(u, yAt(v)), { uv: (u, v) => [u * 2.4, yAt(v)] }), cloth, null, { dark: shade });
  // Its hem and front edges turned under, so it has a thickness.
  b.put(grid(cols, 2, (u, v) => at(u, hem + [0.0, -0.004, 0.012][Math.round(v * 2)], [-0.012, -0.004, 0.001][Math.round(v * 2)]), { uv: (u, v) => [u * 2.4, hem + v * 0.01] }), cloth, null, { dark: () => 0.7 });
  for (const s of [0, 1]) {
    const sign = s ? -1 : 1;
    const edge = (y, out, off) => { const a = openAt(y, close) - out / 0.4; const th = s ? TAU - a : a; return outAt(th, coatAt(th, y, hem, more + off), y); };
    b.put(grid(3, rows, (u, v) => edge(yAt(v), [-0.004, 0.004, 0.003, -0.008][s ? 3 - Math.round(u * 3) : Math.round(u * 3)], [0.003, 0.001, -0.008, -0.014][s ? 3 - Math.round(u * 3) : Math.round(u * 3)])), trim ? { ...cloth, c: trim } : cloth, null, { dark: () => 0.85 });
    if (close) continue;
    // The lapel, folded back flat on the shoulder, notched where the collar meets it.
    const top = 1.372;
    const foot = Math.max(hem + 0.2, 1.02);
    const wide = (t) => (t > 0.8 ? mix(0.095, 0.06, (t - 0.8) / 0.2) : mix(0.012, 0.105, smooth(0, 0.8, t)));
    b.put(grid(6, few(16, 8), (u, v) => { const y = mix(foot, top, v); const x = (s ? 1 - u : u) * wide(v); const a = openAt(y) + (x - 0.004) / 0.4; const th = s ? TAU - a : a; const roll = Math.sin(Math.min(1, (s ? 1 - u : u) * 2.5) * Math.PI * 0.5); return outAt(th, coatAt(th, y, hem, more) + [0.003, 0.016, 0.019, 0.02, 0.019, 0.015, 0.001][Math.round((s ? 1 - u : u) * 6)] + 0.004 * roll, y); }, { uv: (u, v) => [u * 0.1 + 3, v * 0.35] }), { ...cloth, r: cloth.r * 0.92 }, null, { dark: (x, y) => mix(0.85, 1, smooth(foot, top, y)) });
    // Its shadow on the coat, all down its edge.
    b.put(grid(2, few(16, 8), (u, v) => { const y = mix(foot, top, v); const a = openAt(y) + (wide(v) - 0.006 + 0.016 * (s ? 1 - u : u)) / 0.4; const th = s ? TAU - a : a; return outAt(th, coatAt(th, y, hem, more) + 0.0022, y); }), { ...cloth }, null, { dark: () => 0.34 });
    if (buttons && s) for (let i = 0; i < (hem < 0.5 ? 5 : 3); i += 1) { const y = foot - 0.02 - i * 0.115; if (y < hem + 0.05) break; const a = openAt(y) + 0.075; const th = TAU - a; b.put(turned([[0.0135, 0], [0.0135, 0.004], [0.011, 0.006], [0.008, 0.0045], [0.0004, 0.004]], few(14, 8)), { c: buttons, r: 0.35, m: 0.1, k: KIND.metal }, seat(outAt(th, coatAt(th, y, hem, more) + 0.002, y), [Math.sin(th), 0, -Math.cos(th)])); }
    // A flapped pocket at the hip.
    if (hem < 0.85) { const [y, a0] = [Math.max(hem + 0.16, 0.86), 1.05]; b.put(grid(10, 5, (u, v) => { const a = a0 + (u - 0.5) * 0.36; const th = s ? TAU - a : a; const h = Math.min(1, Math.min(u, 1 - u) * 14, (1 - v) * 9, v * 9 + 0.35); return outAt(th, coatAt(th, y, hem, more) + 0.002 + 0.01 * h, y - 0.035 + 0.062 * v); }, { uv: (u, v) => [u * 0.17 + 5, v * 0.07] }), cloth, null, { mirrored: s === 1 }); }
    // The sleeve hangs empty from the shoulder, down over the coat.
    const [a0, long] = [1.38, 0.6];
    const line = (t) => { const y = 1.275 - long * t; const a = a0 - 0.1 * t; const th = s ? TAU - a : a; return { th, y, r: coatAt(th, y, hem, more) + mix(-0.02, 0.03, smooth(0, 0.16, t)) }; };
    const [round, down] = [few(20, 12), few(24, 12)];
    b.put(grid(round, down, (u, v) => {
      const t = 1 - v; const { th, y, r } = line(t); const g = u * TAU * sign;
      const [wide2, deep] = [mix(0.1, 0.076, smooth(0, 1, t)) + 0.006 * smooth(0.86, 0.875, t), mix(0.05, 0.044, t) + 0.005 * smooth(0.86, 0.875, t)];
      const crease = 1 + 0.035 * Math.sin(y * 58 + Math.cos(g) * 2.8 + 2 * Math.sin(y * 11)) * smooth(0.25, 0.45, t) * smooth(0.95, 0.75, t) + 0.03 * Math.sin(y * 17 + g * 2);
      const [x, o] = [Math.sin(g) * wide2 * crease, -Math.cos(g) * deep * crease * -1];
      const R = r + o;
      return [Math.sin(th) * R + Math.cos(th) * x, y - 0.03 * (1 - Math.min(1, t * 6)) * 0, -Math.cos(th) * R + Math.sin(th) * x];
    }, { closed: true, uv: (u, v) => [u * 0.36, v * long] }), cloth, null, { mirrored: s === 1, dark: (x, y, z) => { const { r, th } = line(clamp((1.275 - y) / long)); const o = x * Math.sin(th) - z * Math.cos(th); return clamp(mix(0.45, 1, smooth(-0.03, 0.03, o - r)), 0.4, 1); } });
    { const { th, y, r } = line(1); const sit = seat(outAt(th, r, y), [0, -1, 0], [Math.sin(th), 0, -Math.cos(th)]); b.put(turned([[0.05, 0.0], [0.047, -0.025], [0.001, -0.05]], 24), { ...cloth, c: '#120C08' }, sit.scale(new THREE.Vector3(1.62, 0.95, 1))); }
    if (patches) { const { th, y, r } = line(0.52); b.put(grid(few(18, 10), 4, (u, v) => { const q = u * TAU; const k2 = v; const [x, h] = [Math.cos(q) * 0.047 * k2, Math.sin(q) * 0.068 * k2]; const o = Math.sqrt(Math.max(0, 1 - (x / 0.083) ** 2)) * 0.045 + 0.004 * (1 - k2 ** 6); return [Math.sin(th) * (r + o) + Math.cos(th) * x, y + h, -Math.cos(th) * (r + o) + Math.sin(th) * x]; }), { c: patches, r: 0.6, m: 0, k: KIND.leather }); }
  }
  // The collar, up round the foot of the neck and turned down.
  if (!close) b.put(grid(few(64, 32), 6, (u, v) => { const a = mix(0.43, TAU - 0.43, u); const q = Math.round(v * 6); const back = smooth(0.4, 1.4, Math.min(a, TAU - a)); return outAt(a, [0.352, 0.36, 0.368, 0.378, 0.388, 0.402, 0.416][6 - q] + more + 0.004, [1.366, 1.392, 1.404, 1.404, 1.392, 1.366, 1.338][6 - q] + 0.018 * back * (q > 1 && q < 6 ? 1 : 0)); }, { uv: (u, v) => [u * 2.2, v * 0.1 + 7] }), { ...cloth, r: cloth.r * 0.92 });
}

function necktie(b, c) {
  const silk = { c, r: 0.5, m: 0, k: KIND.linen };
  b.put(upright([[0.33, 1.361], [0.3535, 1.362], [0.355, 1.372], [0.349, 1.38], [0.33, 1.381]], few(56)), { c: '#E8E2D4', r: 0.85, m: 0, k: KIND.linen });
  const z = (y) => -Math.max(reachAt(0, y) + 0.028, y < 1.17 ? mix(0.456, 0.39, smooth(1.12, 1.17, y)) : 0);
  b.put(grid(6, 24, (u, v) => { const y = mix(0.955, 1.335, v); const w = y < 1.0 ? 0.044 * clamp((y - 0.955) / 0.045) : mix(0.044, 0.02, (y - 1.0) / 0.335); const x = (u - 0.5) * 2; return [x * w, y, z(Math.max(y, 0.995)) - 0.008 * (1 - x * x) - 0.003 * Math.sin(y * 40)]; }, { uv: (u, v) => [u * 0.09, v * 0.38] }), silk, null, { dark: (x, y) => mix(1, 0.75, smooth(1.28, 1.33, y)) });
  b.put(grid(12, 5, (u, v) => { const g = u * TAU; const w = mix(0.018, 0.029, v); return [Math.sin(g) * w, mix(1.325, 1.372, v), -0.372 - Math.cos(g) * 0.015 - 0.004 * v]; }, { closed: true }), silk);
}
function bowtie(b, c) {
  const silk = { c, r: 0.42, m: 0, k: KIND.linen };
  const [y, z] = [CROWN - 0.026, -0.338];
  b.put(upright([[0.285, y - 0.012], [0.3015, y - 0.011], [0.303, y], [0.3015, y + 0.011], [0.285, y + 0.012]], few(56)), silk);
  for (const s of [-1, 1]) b.put(grid(10, 8, (u, v) => { const t = s > 0 ? u : 1 - u; const h = mix(0.012, 0.042, smooth(0, 0.85, t)) * (1 - 0.12 * smooth(0.85, 1, t)); const q = (v - 0.5) * 2; const puff = 0.017 * Math.sin(Math.PI * clamp(t * 0.86 + 0.1)) * (1 - q * q * 0.6); return [s * mix(0.006, 0.092, t), y + q * h, z - 0.006 - puff - 0.005 * Math.cos(q * 5) * (1 - t) + 0.02 * t]; }, { uv: (u, v) => [u * 0.09, v * 0.08] }), silk, null, { dark: (x) => mix(0.55, 1, smooth(0.012, 0.045, Math.abs(x))) });
  b.put(turned([[0.0005, -0.018], [0.014, -0.018], [0.0165, -0.01], [0.0165, 0.01], [0.014, 0.018], [0.0005, 0.018]], 16), silk, seat([0, y, z - 0.012], [0, 1, 0], [0, 0, 1]).scale(new THREE.Vector3(1, 0.85, 1)));
}
// The scarf: wound twice and a half about the neck, one end down the front, the other over the back and
// trailing after it on the floor.
function scarf(b) {
  const path = [];
  const add = (p, n) => path.push({ p, n });
  const fall = (a, y) => coatAt(a < 0 ? a + TAU : a, y, 0.36) + 0.022;
  for (let y = 0.42; y < 1.33; y += 0.03) { const a = -0.72 - 0.05 * Math.sin(y * 5); add(outAt(a, fall(a, y) + 0.004, y), [Math.sin(a), 0, -Math.cos(a)]); }
  for (let i = 0; i <= 7; i += 1) { const k = i / 7; const a = mix(-0.72, -0.35, k); const r = mix(0.392, 0.348, k); add(outAt(a, r + 0.026 * Math.sin(k * 3.1), mix(1.36, 1.432, smooth(0, 1, k))), [Math.sin(a) * mix(0.75, 1, k), mix(0.65, 0.05, k), -Math.cos(a) * mix(0.75, 1, k)]); }
  const turns = 2.42 * TAU;
  for (let i = 1; i <= 90; i += 1) { const k = i / 90; const a = -0.35 + turns * k; add(outAt(a, 0.351 - 0.014 * k + 0.008 * Math.sin(a * 2.3) + 0.012 * Math.sin(k * Math.PI), 1.432 + 0.098 * k + 0.008 * Math.sin(a * 1.7)), [Math.sin(a), 0.12 * Math.sin(a * 3), -Math.cos(a)]); }
  const end = -0.35 + turns;
  for (let i = 1; i <= 8; i += 1) { const k = i / 8; const a = end + 0.5 * k; add(outAt(a, mix(0.345, 0.432, k), mix(1.525, 1.31, smooth(0, 1, k))), [Math.sin(a) * mix(1, 0.8, k), mix(0, 0.6, k * (1 - k) * 4), -Math.cos(a) * mix(1, 0.8, k)]); }
  const a1 = end + 0.5;
  for (let y = 1.27; y > 0.12; y -= 0.035) { const a = a1 + 0.12 * (1.27 - y); add(outAt(a, fall(((a % TAU) + TAU) % TAU, y) + (y < 0.36 ? 0.03 : 0), y), [Math.sin(a), 0, -Math.cos(a)]); }
  const [lx, , lz] = path.at(-1).p;
  for (let i = 1; i <= 26; i += 1) { const k = i / 26; add([lx + 0.05 * i * 0.12 + 0.13 * Math.sin(k * 5.2), mix(0.1, 0.017, smooth(0, 0.12, k)) + 0.012 * Math.max(0, Math.sin(k * 19)), lz + 0.06 + 1.15 * k], [0, smooth(0, 0.14, k), 1 - smooth(0, 0.14, k)]); }
  let far = 0;
  const pts = path.map((q, i) => { if (i) far += Math.hypot(...q.p.map((x, s) => x - path[i - 1].p[s])); return { P: new THREE.Vector3(...q.p), N: new THREE.Vector3(...q.n).normalize(), far }; });
  const wool = { c: '#FFFFFF', r: 0.95, m: 0, k: KIND.stripes };
  const [T, S] = [new THREE.Vector3(), new THREE.Vector3()];
  const across = [[-1, 0], [-0.94, 0.8], [-0.5, 1.15], [0, 1], [0.5, 1.15], [0.94, 0.8], [1, 0], [0.6, -0.4], [-0.6, -0.4], [-1, 0]];
  const n = pts.length - 1;
  b.put(grid(across.length - 1, n, (u, v) => {
    const i = Math.round(v * n); const { P, N, far: f } = pts[i];
    T.subVectors(pts[Math.min(n, i + 1)].P, pts[Math.max(0, i - 1)].P).normalize();
    S.crossVectors(N, T).normalize();
    const [x, h] = across[Math.round(u * (across.length - 1))];
    const w = 0.058 * (1 + 0.12 * Math.sin(f * 9)) * (f > 1.05 && f < 6.2 ? 0.74 : 1);
    return [P.x + S.x * x * w + N.x * h * 0.011, P.y + S.y * x * w + N.y * h * 0.011, P.z + S.z * x * w + N.z * h * 0.011];
  }, { closed: true, uv: (u, v) => [u * 0.2, pts[Math.round(v * n)].far] }), wool);
  for (const [i, way] of [[0, -1], [n, 1]]) for (let k = -4; k <= 4; k += 1) {
    const { P, N, far: f } = pts[i];
    T.subVectors(pts[Math.min(n, i + 1)].P, pts[Math.max(0, i - 1)].P).normalize().multiplyScalar(way);
    S.crossVectors(N, T).normalize();
    const at = (d, h) => P.clone().addScaledVector(S, k * 0.0125 + 0.004 * Math.sin(k * 7 + d * 40)).addScaledVector(T, d).addScaledVector(N, h).toArray();
    const g = pipe([at(-0.005, 0.004), at(0.03, 0.006), at(0.07 + 0.012 * Math.sin(k * 3), 0.004)], 0.0036, 5, 5);
    for (let q = 0; q < g.t.length; q += 2) { g.t[q] = 0.05; g.t[q + 1] = f; }
    b.put(g, wool);
  }
}
function celery(b) {
  const a = TAU - 0.86;
  const sit = seat(outAt(a, coatAt(a, 1.26, 0.46) + 0.03, 1.19), [Math.sin(a), 0.25, -Math.cos(a)]);
  for (const k of [-1, 0, 1]) b.put(pipe([[k * 0.006, -0.055, 0], [k * 0.01, 0.02, 0.008], [k * 0.024, 0.085 + 0.01 * (k === 0), 0.004]], 0.0075 - 0.001 * Math.abs(k), 8, 8), { c: k ? '#9CC060' : '#B4D080', r: 0.5, m: 0, k: KIND.rubber }, sit);
  for (let i = 0; i < 9; i += 1) { const [x, y] = [(hash(i * 3.3) - 0.5) * 0.085, 0.092 + hash(i * 5.1) * 0.05]; b.put(grid(6, 4, (u, v) => { const g = u * TAU; const r = v * (0.018 + 0.006 * Math.sin(g * 3 + i)); return [x + Math.cos(g) * r, y + Math.sin(g) * r, 0.006 + 0.012 * hash(i) + 0.005 * Math.sin(g * 2 + i) * v]; }, { closed: true }), { c: i % 3 ? '#5C9A34' : '#7AB244', r: 0.6, m: 0, k: KIND.rubber }, sit); }
}
// On the dome, in its own coordinates.
function fedora(b) {
  const felt = { c: '#5C3A22', r: 0.94, m: 0, k: KIND.wool };
  const sit = new THREE.Matrix4().makeTranslation(0.012, CROWN + 0.236, 0.006).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.07, 0.25, 0.12))).multiply(new THREE.Matrix4().makeScale(1.25, 1.25, 1.25));
  const rows = [[0.099, 0.004], [0.14, 0.0], [0.185, 0.004], [0.2, 0.013], [0.201, 0.0165], [0.198, 0.018], [0.183, 0.009], [0.14, 0.006], [0.112, 0.0085], [0.1085, 0.014], [0.106, 0.05], [0.1, 0.098], [0.092, 0.118], [0.075, 0.127], [0.04, 0.122], [0.0005, 0.116]];
  const n = rows.length - 1;
  b.put(grid(few(56, 28), n, (u, v) => { const [r, y] = rows[Math.round(v * n)]; const a = u * TAU; const [x, z] = [Math.sin(a) * r * 0.93, -Math.cos(a) * r * 1.06]; const top = smooth(0.06, 0.12, y); const pinch = top * 0.017 * Math.exp(-(((x) / 0.024) ** 2)) + top * 0.012 * Math.exp(-(((Math.abs(x) - 0.05) / 0.02) ** 2)) * smooth(0.0, -0.09, z); const brim = r > 0.12 ? 0.016 * ((r - 0.12) / 0.08) * (Math.abs(Math.sin(a)) * 1.7 - 0.9) : 0; return [x, y - pinch + brim, z]; }, { closed: true, uv: (u, v) => [u * 0.7, v * 0.4] }), felt, sit);
  b.put(upright([[0.107, 0.011], [0.1105, 0.012], [0.109, 0.04], [0.1055, 0.041]], few(48, 24), (a) => Math.hypot(Math.sin(a) * 0.94, Math.cos(a) * 1.06)), { c: '#2A1810', r: 0.6, m: 0, k: KIND.linen }, sit);
}
function fez(b) {
  const felt = { c: '#84101C', r: 0.95, m: 0, k: KIND.wool };
  const sit = new THREE.Matrix4().makeTranslation(-0.006, CROWN + 0.243, 0.0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, 0, -0.08))).multiply(new THREE.Matrix4().makeScale(1.3, 1.3, 1.3));
  b.put(upright([[0.08, 0.0], [0.0868, 0], [0.0876, 0.003], [0.087, 0.008], [0.0795, 0.05], [0.0715, 0.092], [0.069, 0.1065], [0.0672, 0.1115], [0.0635, 0.1142], [0.056, 0.115], [0.0005, 0.1136]], few(48, 24)), felt, sit);
  const silk = { c: '#17131A', r: 0.4, m: 0, k: KIND.linen };
  b.put(pipe([[0, 0.114, 0], [0.012, 0.119, -0.01], [0.04, 0.119, -0.03], [0.06, 0.115, -0.042], [0.066, 0.1, -0.047], [0.071, 0.064, -0.05]], 0.0019, 18, 6), silk, sit);
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; const at = (r, y) => [0.072 + Math.cos(a) * r + (0.064 - y) * 0.16, y, -0.0505 + Math.sin(a) * r - (0.064 - y) * 0.1]; b.put(pipe([at(0.002, 0.066), at(0.0055, 0.056), at(0.0055, 0.04), at(0.009, 0.004 + 0.004 * Math.sin(k * 5))], 0.0014, 5, 4), silk, sit); }
}

///////////////
// Its light
///////////////

const NOISE = `
  float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float nz(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fb(vec3 p) { return nz(p) * 0.52 + nz(p * 2.03 + 7.1) * 0.27 + nz(p * 4.1 + 3.7) * 0.14 + nz(p * 8.3 + 1.3) * 0.07; }`;
const SHADER = {
  vertexShader: `
  attribute vec3 tint; attribute vec4 look; attribute vec3 laid;
  varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vLook; varying vec3 vLaid;
  void main() {
    vP = position; vC = tint; vLook = look; vLaid = laid;
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`,
  fragmentShader: `
  #define PI 3.14159265
  uniform samplerCube around; uniform float aroundOn; uniform float coded; uniform vec3 sky; uniform vec3 side; uniform vec3 ground;
  uniform vec3 lampAt[4]; uniform vec3 lampTint[4]; uniform float now; uniform float speech; uniform float awake;
  varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vLook; varying vec3 vLaid;
  ${NOISE}
  vec3 plainly(vec3 c) { return coded > 0.5 ? pow(max(c, 0.0), vec3(2.2)) * (1.0 + 0.9 * dot(c, vec3(0.33))) : c; }
  // The room about it: as it was taken from where it stands, or worked out.
  vec3 room(vec3 d, float rough) {
    float up = smoothstep(-0.35, 0.25, d.y);
    float a = atan(d.x, -d.z);
    vec3 made = mix(ground, side, up); made = mix(made, sky, smoothstep(0.25, 0.9, d.y));
    float sharp = 1.0 - rough;
    made *= 1.0 + sharp * (0.55 * smoothstep(0.55, 0.95, sin(a * 7.0 + 0.7)) * smoothstep(-0.1, 0.1, d.y) * smoothstep(0.7, 0.4, d.y) - 0.35 * smoothstep(0.06, 0.0, abs(d.y + 0.05)));
    if (aroundOn < 0.01) return made;
    return mix(made, plainly(textureLod(around, d, rough * 6.0).rgb) * 1.5 + made * 0.4, aroundOn);
  }
  float scratch(vec2 q, float many, float seed) {
    float c = cos(seed), s = sin(seed); q = mat2(c, -s, s, c) * q;
    vec2 g = q * vec2(many, many * 0.055); vec2 i = floor(g); vec2 f = fract(g);
    float k = h31(vec3(i, seed));
    float w = fwidth(g.x);
    return step(0.915, k) * smoothstep(0.10 + w, 0.0, abs(f.x - 0.3 - 0.4 * fract(k * 17.0))) * smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.6, f.y) * clamp(0.35 / max(w, 0.02), 0.0, 1.0);
  }
  float bumps(vec3 p, float kind) {
    if (kind < 0.5) return fb(p * 11.0) * 0.0016 + nz(p * 95.0) * 0.00022;
    if (kind < 1.5) return nz(p * 120.0) * 0.0003 + fb(p * 14.0) * 0.0006;
    if (kind > 5.5 && kind < 6.5) return abs(fb(p * vec3(16.0, 11.0, 16.0)) - 0.5) * 0.007 + nz(p * 170.0) * 0.0004;
    return fb(p * 19.0) * 0.0028 + nz(p * 260.0) * 0.0007;
  }
  void main() {
    float kind = floor(vLook.z + 0.5);
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 E = normalize(cameraPosition - vW);
    float far = length(cameraPosition - vW);
    float shade = clamp(vLook.w, 0.0, 1.0);
    vec3 C = vC; float ro = vLook.x; float me = vLook.y; vec3 glowing = vec3(0.0); float sheen = 0.0;
    #ifdef FINE
      if (kind != 2.0 && kind != 3.0 && kind != 4.0 && kind != 9.0) {
        vec3 dx = dFdx(vW), dy = dFdy(vW);
        float h = bumps(vP, kind); float hx = bumps(vP + dFdx(vP), kind) - h; float hy = bumps(vP + dFdy(vP), kind) - h;
        vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
        N = normalize(abs(det) * N - sign(det) * (hx * r1 + hy * r2) * smoothstep(7.0, 2.0, far));
      }
    #endif
    if (kind < 0.5) {
      // Cast metal, long used: grime settled where nothing rubs, its edges worn bright, scored and dulled.
      float cloud = fb(vP * 4.3 + 2.0); float fine = fb(vP * 27.0);
      float run = nz(vec3(vP.x * 46.0, vP.y * 2.6, vP.z * 46.0));
      float grime = smoothstep(0.58, 1.15, (1.0 - shade) * 1.15 + cloud * 0.72 + (run - 0.5) * 0.34 + (fine - 0.5) * 0.35);
      float bare = smoothstep(0.28, 0.78, vLaid.z * 1.25 + (fine - 0.5) * 0.9 - grime * 0.25);
      float cut = 0.0;
      #ifdef FINE
        vec2 q = abs(N.y) > 0.8 ? vP.xz : abs(N.x) > abs(N.z) ? vP.zy : vP.xy;
        cut = max(scratch(q, 60.0, 0.5), max(scratch(q + 3.0, 95.0, 2.1), scratch(q + 7.0, 40.0, 1.2))) * smoothstep(0.35, 0.6, cloud + 0.1);
      #endif
      C *= mix(vec3(0.66, 0.56, 0.47), vec3(1.24, 1.18, 1.06), smoothstep(0.22, 0.78, cloud * 0.7 + fine * 0.3));
      C = mix(C, C * vec3(0.22, 0.18, 0.14), grime * 0.8);
      C = mix(C, mix(C, vec3(0.92, 0.74, 0.46), 0.62), max(bare, cut * 0.62));
      // Pocked where the casting was poor, and stained in runs under every ledge.
      float pit = smoothstep(0.72, 0.88, nz(vP * 130.0)) * smoothstep(0.42, 0.62, cloud) * smoothstep(4.0, 1.2, far);
      float stain = smoothstep(0.56, 0.86, run * 0.62 + cloud * 0.55) * (1.0 - bare);
      C *= (1.0 - 0.4 * pit) * (1.0 - 0.36 * stain);
      ro = clamp(ro + (fine - 0.5) * 0.34 + (cloud - 0.5) * 0.2 + grime * 0.34 + stain * 0.12 + pit * 0.3 - bare * 0.14 - cut * 0.1, 0.12, 0.95);
      me = mix(me, 0.25, grime * 0.7);
    } else if (kind < 1.5) {
      float dust = smoothstep(0.45, 0.8, fb(vP * 8.0)) * smoothstep(0.1, 0.8, N.y + 0.4);
      C = mix(C, vec3(0.10, 0.085, 0.065), dust * 0.6 * step(max(vC.r, vC.g), 0.05)); C = mix(C, C * 2.6 + 0.01, vLaid.z * 0.5); ro += dust * 0.25;
    } else if (kind < 2.5) {
      // Punched mesh, its holes in rows set between one another.
      vec2 g = vLaid.xy * 118.0; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float w = fwidth(g.x) + fwidth(g.y);
      float hole = smoothstep(0.36 + w * 0.5, 0.36 - w * 0.5, length(f)); hole = mix(hole, 0.42, smoothstep(0.5, 1.4, w));
      C *= mix(1.0, 0.03, hole); me *= 1.0 - hole; ro = mix(ro, 1.0, hole); shade *= 1.0 - 0.75 * hole;
    } else if (kind < 3.5) {
      // Frosted glass, ribbed; its lamp warm at rest and white when it speaks.
      float rib = 0.75 + 0.25 * sin(atan(vN.z, vN.x) * 26.0); float face = max(dot(N, E), 0.0);
      glowing = mix(vec3(1.0, 0.62, 0.26) * 0.34, vec3(1.0, 0.86, 0.62) * 3.4, speech) * rib * mix(0.45, 1.0, face * face); C *= 0.35; ro = 0.22;
    } else if (kind < 4.5) {
      // The eye: an iris of blue light in blades round a bright heart, behind a clear lens.
      float r = length(vLaid.xy); float a = atan(vLaid.y, vLaid.x);
      float blades = 0.72 + 0.28 * smoothstep(-0.2, 0.5, sin(a * 12.0 + r * 5.0)); float iris = smoothstep(0.96, 0.86, r) * smoothstep(0.30, 0.42, r);
      float heart = smoothstep(0.34, 0.20, r); float beat = 0.93 + 0.07 * sin(now * 2.1) ;
      glowing = (vec3(0.05, 0.28, 1.0) * iris * blades * 1.9 + vec3(0.16, 0.5, 1.0) * smoothstep(0.62, 0.4, r) * iris * 1.3 + vec3(0.62, 0.86, 1.0) * heart * 3.4 + vec3(0.02, 0.10, 0.4) * exp(-abs(r - 0.36) * 20.0)) * awake * beat;
      C = vec3(0.01, 0.02, 0.05); ro = 0.05;
    } else if (kind > 8.5 && kind < 9.5) {
      float rim = pow(1.0 - abs(dot(N, E)), 2.0); C *= 0.25; glowing = vec3(0.05, 0.13, 0.24) * (0.25 + rim) * awake; ro = 0.1; me = 0.0;
    } else {
      // Cloth and hide.
      vec2 q = vLaid.xy; float w = fwidth(q.x) + fwidth(q.y); float close = clamp(0.0016 / max(w, 1e-5), 0.0, 1.0);
      float weave = 1.0 + close * 0.32 * (sin(q.x * 2100.0) * sin(q.y * 2100.0));
      float wear = fb(vP * 6.0);
      sheen = 0.35;
      if (kind > 5.5 && kind < 6.5) { float rub = smoothstep(0.35, 0.8, fb(vP * 15.0) + vLaid.z * 0.4); C = mix(C, C * 2.0 + vec3(0.010, 0.006, 0.004), rub * 0.45); ro = mix(0.26, 0.46, wear); sheen = 0.0; weave = 1.0; }
      else if (kind > 6.5 && kind < 7.5) { float s = abs(fract(q.x * 46.0) - 0.5) / 46.0; float line = smoothstep(0.0007 + w * 0.8, 0.0002, s) * clamp(0.0016 / max(w, 1e-5), 0.35, 1.0); C = mix(C, C * 1.7 + vec3(0.09, 0.08, 0.07), line * 0.6); }
      else if (kind > 7.5 && kind < 8.5) { float z = abs(fract(q.x * 24.0) - 0.5) * 2.0; float t = sin((q.y * 130.0 + z * 3.4) * 6.2832); C *= 1.0 + 0.30 * t * clamp(0.0045 / max(w, 1e-5), 0.0, 1.0); C = mix(C, vec3(0.30, 0.19, 0.09), step(0.9, h31(floor(vec3(q * 420.0, 1.0)))) * 0.35 * close); C *= 1.0 - 0.18 * smoothstep(0.0009, 0.0, abs(fract(q.x * 9.0) - 0.5) / 9.0 - w * 0.3); }
      else if (kind > 9.5 && kind < 10.5) {
        float band = floor(q.y / 0.085); float pick = floor(h31(vec3(band, 3.0, 9.0)) * 6.999); float next = floor(h31(vec3(band - 1.0, 3.0, 9.0)) * 6.999); if (pick == next) pick = mod(pick + 3.0, 7.0);
        C = pick < 0.5 ? vec3(0.36, 0.07, 0.025) : pick < 1.5 ? vec3(0.56, 0.35, 0.05) : pick < 2.5 ? vec3(0.14, 0.18, 0.05) : pick < 3.5 ? vec3(0.23, 0.09, 0.17) : pick < 4.5 ? vec3(0.60, 0.48, 0.30) : pick < 5.5 ? vec3(0.045, 0.09, 0.17) : vec3(0.42, 0.17, 0.04);
        float knit = abs(fract(q.x * 90.0) - 0.5); weave = 1.0 + 0.55 * (knit - 0.3) * clamp(0.006 / max(w, 1e-5), 0.0, 1.0) + 0.25 * sin(q.y * 700.0 + knit * 6.0) * close;
      }
      C *= weave * mix(0.8, 1.1, wear);
    }
    float nv = max(dot(N, E), 0.03);
    vec3 F0 = mix(vec3(0.04), C, me); vec3 kd = C * (1.0 - me);
    vec3 F = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - nv, 5.0);
    vec3 back = reflect(-E, N);
    float open = shade * shade;
    vec3 light = kd * room(N, 0.92) * shade * 1.15 + F * room(back, ro) * mix(open, 1.0, 0.25 * (1.0 - ro)) * smoothstep(-0.9, 0.1, back.y + shade);
    light += C * sheen * pow(1.0 - nv, 3.0) * room(N, 0.9) * shade;
    for (int i = 0; i < 4; i++) {
      vec3 way = lampAt[i] - vW; float d2 = dot(way, way); way *= inversesqrt(d2);
      float nl = dot(N, way); float wrap = sheen > 0.0 ? 0.25 : 0.0; float lit = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
      if (lit <= 0.0) continue;
      vec3 H = normalize(way + E); float nh = max(dot(N, H), 0.0); float a2 = max(ro * ro, 0.0036); a2 *= a2; float t = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (PI * t * t); float k = (ro + 1.0) * (ro + 1.0) * 0.125; float G = 1.0 / ((nv * (1.0 - k) + k) * (max(nl, 0.0) * (1.0 - k) + k) * 4.0);
      light += lampTint[i] / (0.6 + d2) * lit * shade * (kd + F * min(D * G, 14.0));
    }
    gl_FragColor = vec4(light + glowing, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};

///////////////
// Standing where the visitor stands
///////////////

// How a thing on a spring goes after what it follows: quick is how fast, ring how little it overshoots.
function follow(s, to, quick, ring, dt) {
  for (let left = dt; left > 1e-6; left -= 0.008) {
    const step = Math.min(left, 0.008);
    s.v += ((to - s.x) * quick * quick - 2 * ring * quick * s.v) * step;
    s.x += s.v * step;
  }
  return s.x;
}
const turnTo = (from0, to) => Math.atan2(Math.sin(to - from0), Math.cos(to - from0));

// The one in a ship's room, made when first asked for.
export function selfIn(scene) {
  return scene.userData.self ??= create(scene);
}

function create(scene) {
  const uniforms = {
    around: { value: null }, aroundOn: { value: 0 }, coded: { value: 0 }, now: { value: 0 }, speech: { value: 0 }, awake: { value: 1 },
    sky: { value: new THREE.Color() }, side: { value: new THREE.Color() }, ground: { value: new THREE.Color() },
    lampAt: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, -99, 0)) }, lampTint: { value: Array.from({ length: 4 }, () => new THREE.Color(0, 0, 0)) },
  };
  const material = new THREE.ShaderMaterial({ ...SHADER, uniforms, defines: LOW ? {} : { FINE: 1 }, side: THREE.DoubleSide });
  const body = new THREE.Group();
  body.name = 'self';
  body.visible = false;
  const stood = new THREE.Group();
  stood.position.z = BEHIND;
  body.add(stood);
  const head = new THREE.Group();
  const eye = new THREE.Group();
  eye.position.set(...PIVOT);
  const reach = new THREE.Group();
  reach.position.set(SOCKET[0], SOCKET[1], SOCKET[2]);
  const muzzle = new THREE.Group();
  muzzle.position.set(-SOCKET[0], SOCKET[1], SOCKET[2]);
  const [first, second, last] = arm().map((part, k) => part.done(material, 'self-arm-' + k));
  stood.add(trunk().done(material, 'self-body'), head, reach, muzzle);
  head.add(dome().done(material, 'self-dome'), eye);
  eye.add(stalk().done(material, 'self-eye'));
  reach.add(first, second, last);
  muzzle.add(gun().done(material, 'self-gun'));
  const grip = new THREE.Group();                   // what the plunger holds, its foot in the cup
  grip.matrixAutoUpdate = false;
  [stood.name, head.name, eye.name, grip.name] = ['self-stood', 'self-head', 'self-stalk', 'self-grip'];   // for the others of its make (sat)
  { const along = new THREE.Vector3(-0.1, 0.86, -0.5).normalize(); const up = new THREE.Vector3(0, 0.5, 1).addScaledVector(along, -new THREE.Vector3(0, 0.5, 1).dot(along)).normalize(); grip.matrix.makeBasis(new THREE.Vector3().crossVectors(up, along), up, along).setPosition(0, -0.012, -0.05); }
  last.add(grip);
  const own = (object) => object.traverse((each) => { each.layers.set(SELF); each.castShadow = each.receiveShadow = false; });
  own(body);
  scene.add(body);

  const s = { yaw: { x: 0, v: 0 }, head: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, lean: { x: 0, v: 0 }, out: { x: 0.5, v: 0 }, lift: { x: 0, v: 0 }, tip: { x: 0, v: 0 } };
  const me = { body, stood, head, eye, reach, grip, uniforms, material, outfit: null, clothes: {}, held: null, busy: false, stirring: true, at: new THREE.Vector3(0, -999, 0), taken: null };
  let [last0, was, pressed, said, words, speaking] = [0, null, -9, '', [], -9];
  let ahead = 9;

  // What there is to put on, each thing cut when it is first wanted and kept, out of sight until it is worn.
  const cut = (key, on, build) => {
    if (!me.clothes[key]) {
      const b = pile();
      build(b);
      const mesh = b.done(material, 'self-' + key);
      own(mesh);
      mesh.visible = false;
      on.add(mesh);
      me.clothes[key] = mesh;
    }
    return me.clothes[key];
  };
  const suit = (name, it = WORN[name]) => cut('worn-' + name, stood, (b) => {
    it.coats.forEach((one, k) => coat(b, one, k));
    if (it.tie) necktie(b, it.tie);
    if (it.bow) bowtie(b, it.bow);
    if (it.scarf) scarf(b);
    if (it.celery) celery(b);
  });
  // Dressed in one of the wardrobe's outfits (its id in WORN), or in nothing at all.
  me.wear = (id, { fez: capped = false } = {}) => {
    const name = WORN[id] ? id : null;
    me.outfit = name;
    const wanted = [];
    if (name) {
      wanted.push(suit(name));
      if (WORN[name].hat && !capped) wanted.push(cut('hat', head, fedora));
    }
    if (capped) wanted.push(cut('fez', head, fez));
    for (const mesh of Object.values(me.clothes)) mesh.visible = wanted.includes(mesh);
    me.stirring = true;
  };

  // Every frame: where the visitor is and which way they look; what they hold (sonics.js) and whether it works.
  const [stand, inverse] = [new THREE.Matrix4(), new THREE.Matrix4()];
  me.tick = (t, feet, tool = null) => {
    const dt = clamp(t - last0, 0, 0.1);
    last0 = t;
    uniforms.now.value = t;
    me.share();
    if (!feet) return;
    const jumped = !was || Math.hypot(feet.x - was.x, feet.z - was.z) > 2.5 || Math.abs(feet.y - was.y) > 2.5;
    const pace = was && dt ? Math.hypot(feet.x - was.x, feet.z - was.z) / dt : 0;
    const toward = was && dt ? (-(feet.x - was.x) * Math.sin(feet.yaw) - (feet.z - was.z) * Math.cos(feet.yaw)) / dt : 0;
    was = { x: feet.x, y: feet.y, z: feet.z };
    body.position.set(feet.x, feet.y, feet.z);
    const pitch = clamp(feet.pitch ?? 0, -0.85, 0.6);
    if (jumped) {
      s.yaw = { x: feet.yaw ?? 0, v: 0 };
      s.head = { x: feet.yaw ?? 0, v: 0 };
      s.pitch = { x: pitch, v: 0 };
    }
    // The dome goes first and settles with a tick; the rest of it comes round after.
    follow(s.head, s.head.x + turnTo(s.head.x, feet.yaw ?? 0), 15, 0.58, dt);
    follow(s.yaw, s.yaw.x + turnTo(s.yaw.x, feet.yaw ?? 0), 8, 0.72, dt);
    follow(s.pitch, pitch, 13, 0.55, dt);
    follow(s.lean, 1.2 * smooth(-0.25, -0.75, feet.pitch ?? 0), 7, 0.62, dt);
    follow(s.tip, clamp(toward * -0.006, -0.02, 0.02), 9, 0.4, dt);
    body.rotation.set(s.tip.x, s.yaw.x, 0, 'YXZ');
    head.rotation.y = clamp(turnTo(s.yaw.x, s.head.x), -2.4, 2.4);
    eye.rotation.x = s.pitch.x;
    // The arm: at rest half out; thrust out at a click; up and holding, and straight at it while the thing works.
    const held = tool?.held ?? null;
    if (globalThis.document?.addEventListener && !me.listening) {
      me.listening = true;
      const press = (event) => { if (event.type !== 'keydown' || event.code === 'KeyF') pressed = last0; };
      for (const kind of ['mousedown', 'keydown']) globalThis.document.addEventListener(kind, press, { capture: true, passive: true });
    }
    const working = held ? tool.buzz ?? 0 : 0;
    const click = t - pressed;
    const thrust = click >= 0 && click < 0.3 ? 1 : 0;
    const most = clamp((ahead - 0.05 - 0.32) / ARM.more, 0, 1);
    follow(s.out, Math.min(most, thrust ? 0.98 : held ? 0.42 + 0.4 * working : 0.5), 17, 0.6, dt);
    follow(s.lift, clamp(pitch * 0.55, -0.4, 0.35) + (held ? 0.12 : -0.05), 10, 0.6, dt);
    const out = Math.min(s.out.x, most);
    reach.rotation.set(s.lift.x, -0.05, 0);
    second.position.z = -(0.215 + out * ARM.more * 0.5 - 0.045);
    last.position.z = -(ARM.least + out * ARM.more);
    muzzle.rotation.set(clamp(pitch * 0.3, -0.2, 0.2), 0.03, 0);
    if (me.held !== held) hold(held);
    if (held) {
      body.updateMatrixWorld(true);
      stand.makeRotationY(feet.yaw ?? 0).setPosition(feet.x, feet.y, feet.z);
      (held.hip ??= new THREE.Matrix4()).multiplyMatrices(inverse.copy(stand).invert(), grip.matrixWorld);
    }
    // Something said on the screen is said by the lamps, a flash to each beat of it.
    hear(t);
    const since = t - speaking;
    let lit = 0;
    for (const [a, b] of words) if (since >= a && since < b) lit = 1;
    const v = uniforms.speech.value;
    uniforms.speech.value = lit ? Math.min(1, v + dt * 22) : v * Math.exp(-dt * 13);
    me.stirring = pace > 0.01 || (me.taken && me.taken.face < 6) || since < (words.at(-1)?.[1] ?? 0) + 0.4 || click < 0.8 || working > 0 || Object.values(s).some((q) => Math.abs(q.v) > 0.004);
  };

  const heard = ['control-tip', 'toast'];
  function hear(t) {
    if (!globalThis.document?.getElementById) return;
    const now = heard.map((id) => { const el = document.getElementById(id); return el && !el.hidden ? el.textContent : ''; }).filter(Boolean).join('. ');
    if (now === said) return;
    said = now;
    if (now) me.say(now, t);
  }
  me.say = (text, t = last0) => {
    speaking = t;
    words = [];
    let at = 0.12;
    for (const word of text.split(/\s+/).slice(0, 14)) {
      for (const beat of word.toLowerCase().match(/[aeiouy]+/g) ?? ['a']) { words.push([at, at + 0.075 + 0.03 * beat.length]); at += 0.17 + 0.03 * beat.length; }
      at += /[.,:;!?]$/.test(word) ? 0.24 : 0.07;
    }
  };

  // A sonic in the plunger: the same metal and light as the one in the hand.
  function hold(item) {
    me.held = item;
    grip.clear();
    if (!item) return;
    for (const part of item.made.parts) if (part.isMesh) {
      const twin = new THREE.Mesh(part.geometry, part.material);
      twin.position.copy(part.position);
      twin.quaternion.copy(part.quaternion);
      twin.scale.copy(part.scale);
      twin.frustumCulled = false;
      twin.raycast = () => {};
      grip.add(twin);
    }
    own(grip);
  }

  ///////////////
  // Being seen
  ///////////////

  const middle = new THREE.Vector3();
  // Out over water that lies before them, facing them as a looking glass has them: a true mirror lying flat has
  // one's picture straight under one's own feet, and those stand on the shore. `metres` ahead the way they look,
  // bowed toward them by `bow`, and `size` times as large as they are; null puts it back where they are.
  let [front, bowed] = [1, 0];                      // -1 while it stands so
  const kept = new THREE.Vector3();
  me.before = (metres, bow = 0, size = 1) => {
    if (metres === null) {
      if (front < 0) { body.position.copy(kept); front = 1; body.scale.setScalar(1); body.rotation.x = s.tip.x; bowed = 0; }
      return;
    }
    kept.copy(body.position);
    body.position.x -= Math.sin(s.yaw.x) * metres;
    body.position.z -= Math.cos(s.yaw.x) * metres;
    body.position.y += 0.27 * size * Math.sin(bow);        // on the front of its fender, which goes no lower for it
    front = -1;
    body.scale.set(size, size, -size);
    bowed = bow;
    body.rotation.x = s.tip.x + bow;
  };
  me.way = () => [-Math.sin(s.yaw.x), -Math.cos(s.yaw.x)];
  // Whether any of it would be in this eye's view (its projection may be cut at the glass, so not by its planes).
  me.within = (camera) => {
    middle.set(0, 0.95, 0.35 * front).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.yaw.x).add(body.position).applyMatrix4(camera.matrixWorldInverse);
    const e = camera.projectionMatrix.elements;
    const r = me.outfit === 'scarf' || s.lean.x > 0.05 ? 2.3 : front < 0 ? 2 : 1.35;
    if (middle.z > r) return false;
    const w = Math.max(-middle.z, 0);
    return Math.abs(middle.x * e[0]) <= w + r * Math.hypot(1, e[0]) && Math.abs(middle.y * e[5]) <= w + r * Math.hypot(1, e[5]);
  };
  // What light it stands in: sky, side and ground are colours from over, about and under it; lamps up to four
  // { at: [x, y, z] in the ship, color, power }.
  me.light = ({ sky = '#8A7458', side = '#4A3A2A', ground = '#1E1610', lamps = null, strong = 1 } = {}) => {
    uniforms.sky.value.set(sky).multiplyScalar(strong);
    uniforms.side.value.set(side).multiplyScalar(strong);
    uniforms.ground.value.set(ground).multiplyScalar(strong);
    const low = clamp(bowed * 1.2);                 // bowed over water, it is lit off what it looks into
    const own1 = lamps ?? [{ at: outWorld(-0.9, mix(2.9, 0.3, low), -1.7 - 0.7 * low), color: '#FFDDB0', power: 5 }, { at: outWorld(1.6, mix(2.3, 0.9, low), -0.4 - 1.4 * low), color: '#FFB070', power: 2.4 }];
    for (let k = 0; k < 4; k += 1) {
      const lamp = own1[k];
      if (lamp) { uniforms.lampAt.value[k].set(...lamp.at); uniforms.lampTint.value[k].set(lamp.color).multiplyScalar((lamp.power ?? 1) * strong); } else uniforms.lampTint.value[k].setRGB(0, 0, 0);
    }
  };
  const outWorld = (x, y, z0, z = z0 * front) => [body.position.x + x * Math.cos(s.yaw.x) + z * Math.sin(s.yaw.x), body.position.y + y, body.position.z - x * Math.sin(s.yaw.x) + z * Math.cos(s.yaw.x)];

  // The room about it, for its metal: six small pictures from where it stands, one a frame, taken again once
  // it has gone on a little; taken as the glass that shows it takes its own, so nothing is made anew for them.
  function survey(renderer, mask, coded) {
    let cube = me.taken;
    if (!cube || cube.coded !== coded) {
      cube?.target.dispose();
      const target = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, ...(coded ? {} : { type: THREE.HalfFloatType }) });
      if (coded) { target.isXRRenderTarget = true; target.texture.colorSpace = THREE.SRGBColorSpace; }
      cube = me.taken = { coded, target, eye: new THREE.CubeCamera(0.1, 60, target), face: 0, at: new THREE.Vector3(0, -999, 0) };
      cube.eye.coordinateSystem = renderer.coordinateSystem;
      cube.eye.updateCoordinateSystem();
      uniforms.aroundOn.value = 0;
    }
    if (cube.face === 6 && cube.at.distanceTo(body.position) > 1.1) cube.face = 0;
    if (cube.face < 6) {
      if (cube.face === 0) {
        if (cube.at.distanceTo(body.position) > 5) uniforms.aroundOn.value = 0;
        cube.at.copy(body.position);
        cube.eye.position.copy(body.position);
        cube.eye.position.y += 1.25;
        cube.eye.updateMatrixWorld(true);
      }
      const [before, face, level, clear] = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel(), renderer.autoClear];
      const eye1 = cube.eye.children[cube.face];
      eye1.layers.mask = mask;
      cube.target.texture.generateMipmaps = cube.face === 5;
      renderer.autoClear = true;
      renderer.setRenderTarget(cube.target, cube.face);
      renderer.render(scene, eye1);
      renderer.autoClear = clear;
      renderer.setRenderTarget(before, face, level);
      cube.face += 1;
      if (cube.face === 6) uniforms.around.value = cube.target.texture;
    }
    if (cube.face === 6) uniforms.aroundOn.value = Math.min(1, uniforms.aroundOn.value + 0.12);
    uniforms.coded.value = coded ? 1 : 0;
  }

  // For a glass that draws the room again: draw() drawn with whoever looks in it. at and normal are the
  // glass's own; coded is whether its picture is toned as the page is; light as me.light has it.
  me.seen = (renderer, camera, { at = null, normal = null, coded = false, light = null, survey: round = true } = {}, draw) => {
    if (me.busy || !me.within(camera)) { draw(); return false; }
    me.busy = true;
    me.looked();
    const mask = camera.layers.mask;
    if (!LOW && round) survey(renderer, mask & ~(1 << SELF), coded); else uniforms.aroundOn.value = 0;
    // Before a glass it draws its arm in, so as not to put it through.
    ahead = 9;
    if (at && normal) { const [fx, fz] = [-Math.sin(s.yaw.x), -Math.cos(s.yaw.x)]; const into = -(fx * normal.x + fz * normal.z); if (into > 0.25) ahead = ((body.position.x - at.x) * normal.x + (body.position.y + 1.06 - at.y) * normal.y + (body.position.z - at.z) * normal.z) / into; }
    me.light(light ?? {});
    // (A mirror that draws everything has the sonic itself, where the plunger is: sonics.js carry.)
    grip.visible = !(mask & 1);
    camera.layers.enable(SELF);
    me.over(normal);
    body.visible = true;
    draw();
    body.visible = false;
    me.over(null);
    camera.layers.mask = mask;
    me.busy = false;
    return true;
  };
  me.lean = () => s.lean.x;
  // At most two surfaces that only glimpse them are drawn in a frame (one, while a real mirror shows them): the
  // nearest of those that asked for it the frame before; one that has it keeps it until another is plainly nearer.
  let [asked, chosen, given, most1, glass] = [new Map(), new Set(), 0, 2, false];
  me.counted = 0;
  me.share = () => {
    most1 = glass ? 1 : 2;
    glass = false;
    chosen = new Set([...asked].sort((a, b) => a[1] - b[1]).slice(0, most1).map(([one]) => one));
    asked = new Map();
    given = 0;
  };
  me.ask = (one, off) => {
    const first = !asked.has(one);
    asked.set(one, off - (chosen.has(one) ? 0.3 : 0));
    if (!chosen.has(one) && chosen.size + given >= most1) return false;
    if (first && !chosen.has(one)) given += 1;
    return true;
  };
  me.looked = () => { glass = true; };
  const swap = new THREE.Color();
  me.near = () => { ahead = 9; };
  // Over what lies flat (water, a floor) one leans to see oneself. It has nothing to lean with: it tips, all of
  // a piece, on the front of its fender, its eye down to whoever looks up.
  me.over = (normal) => {
    const flat = Boolean(normal && Math.abs(normal.y) > 0.8 && front > 0);
    const tip = flat ? s.lean.x : 0;
    const [foot, arm1] = [-0.22, BEHIND + 0.22];
    stood.rotation.x = -tip;
    stood.position.set(0, arm1 * Math.sin(tip), foot + arm1 * Math.cos(tip));
    eye.rotation.x = flat ? mix(s.pitch.x, -0.92, clamp(tip / 1.2)) : s.pitch.x;
    // Face down, it is lit off what it looks into.
    if (tip > 0.05) {
      const k = clamp(tip * 1.4);
      swap.copy(uniforms.sky.value);
      uniforms.sky.value.lerp(uniforms.ground.value, k);
      uniforms.ground.value.lerp(swap, k).multiplyScalar(1 + 0.8 * k);
      uniforms.side.value.multiplyScalar(1 + 0.6 * k);
      for (const at of uniforms.lampAt.value) at.y = mix(at.y, 2 * body.position.y - at.y, k);
    }
  };

  ///////////////
  // Sat for
  ///////////////

  // Others of its make, for a picture with company in it: each shares its shapes and its stuffs, wears the
  // wardrobe's outfits one after another, and is on the layer no eye in the ship draws.
  const company = new Map();
  const other = (wears) => {
    const key = wears ?? 'bare';
    if (company.has(key)) return company.get(key);
    const on = wears ? [suit(wears).name, WORN[wears].hat ? cut('hat', head, fedora).name : null] : [];
    const one = body.clone(true);
    one.name = 'self-other-' + key;
    one.userData.wears = wears;
    one.getObjectByName('self-grip')?.clear();
    one.traverse((part) => { if (/^self-(worn-|hat$|fez$)/.test(part.name)) part.visible = on.includes(part.name); });
    one.visible = false;
    scene.add(one);
    company.set(key, one);
    return one;
  };
  // One more of the others made ahead of being wanted: true while there are more to make.
  me.rehearse = () => {
    const next = [...Object.keys(WORN), null].find((wears) => !company.has(wears ?? 'bare'));
    if (next === undefined) return false;
    other(next);
    return true;
  };
  // What the others wear, in the order they come: every outfit but the one worn here, then, where one is worn
  // here, nothing at all. So no two in a picture are dressed alike.
  me.others = () => [...Object.keys(WORN).filter((name) => name !== me.outfit), ...(me.outfit ? [null] : [])];
  const posed = (one, { at, yaw = 0, turn = 0, nod = 0 }) => {
    one.position.set(...at);
    one.rotation.set(0, yaw, 0, 'YXZ');
    one.getObjectByName('self-head').rotation.y = turn;
    one.getObjectByName('self-stalk').rotation.x = nod;
  };
  // For a picture painted of the room with whoever walks it in it (areas/closets/art-itself.js): draw() drawn
  // with it stood where it is not, at `at` [x, y, z] of the ship turned `yaw`, its dome turned `turn` more and
  // its eye raised `nod`, and `others` like it stood about it, each given the same way. light as me.light has
  // it; coded as me.seen has it. Then it is back where it was, as it was, and the others are gone.
  me.sat = (renderer, camera, { at = null, yaw = 0, turn = 0, nod = 0, others = [], light = null, coded = false } = {}, draw) => {
    if (me.busy || !at) { draw(); return false; }
    me.busy = true;
    me.over(null);
    const real = (me.held?.made.parts ?? []).map((part) => [part, part.visible]);
    const kept = { at: body.position.clone(), way: body.rotation.clone(), turn: head.rotation.y, nod: eye.rotation.x, mask: camera.layers.mask, grip: grip.visible, coded: uniforms.coded.value };
    uniforms.coded.value = coded ? 1 : 0;
    const lit = [uniforms.sky.value, uniforms.side.value, uniforms.ground.value, ...uniforms.lampTint.value, ...uniforms.lampAt.value].map((each) => [each, each.clone()]);
    posed(body, { at, yaw, turn, nod });
    me.light(light ?? {});
    for (const [part] of real) part.visible = false;    // the sonic itself is where they are now: the one in the plunger is drawn
    grip.visible = true;
    camera.layers.enable(SELF);
    const wardrobe = me.others();
    const stood1 = others.slice(0, wardrobe.length).map((spot, k) => { const one = other(wardrobe[k]); posed(one, spot); one.visible = true; return one; });
    body.visible = true;
    draw();
    body.visible = false;
    for (const one of stood1) one.visible = false;
    camera.layers.mask = kept.mask;
    uniforms.coded.value = kept.coded;
    grip.visible = kept.grip;
    for (const [part, shown] of real) part.visible = shown;
    body.position.copy(kept.at);
    body.rotation.copy(kept.way);
    head.rotation.y = kept.turn;
    eye.rotation.x = kept.nod;
    for (const [each, was1] of lit) each.copy(was1);
    me.busy = false;
    return true;
  };
  return me;
}

///////////////
// Seen by itself, for whatever has no picture of the room of its own
///////////////

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
// The eye's own reflection in the plane through where with this normal, cut at the plane. False from behind it.
const [SPOT, MIDDLE] = [new THREE.Vector3(), new THREE.Vector3()];
const [EYE1, VIEW, LOOK, AIM, TURN, PLANE, CLIP, CORNER] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4()];
export function reflected(virtual, camera, where, normal) {
  EYE1.setFromMatrixPosition(camera.matrixWorld);
  VIEW.subVectors(where, EYE1);
  if (VIEW.dot(normal) > 0) return false;
  VIEW.reflect(normal).negate().add(where);
  TURN.extractRotation(camera.matrixWorld);
  LOOK.set(0, 0, -1).applyMatrix4(TURN).add(EYE1);
  AIM.subVectors(where, LOOK).reflect(normal).negate().add(where);
  virtual.position.copy(VIEW);
  virtual.up.set(0, 1, 0).applyMatrix4(TURN).reflect(normal);
  virtual.lookAt(AIM);
  virtual.near = camera.near;
  virtual.far = camera.far;
  virtual.updateMatrixWorld();
  virtual.projectionMatrix.copy(camera.projectionMatrix);
  return true;
}
function cutAt(virtual, where, normal) {
  PLANE.setFromNormalAndCoplanarPoint(normal, where).applyMatrix4(virtual.matrixWorldInverse);
  CLIP.set(PLANE.normal.x, PLANE.normal.y, PLANE.normal.z, PLANE.constant);
  const e = virtual.projectionMatrix.elements;
  CORNER.set((Math.sign(CLIP.x) + e[8]) / e[0], (Math.sign(CLIP.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  CLIP.multiplyScalar(2 / CLIP.dot(CORNER));
  [e[2], e[6], e[10], e[14]] = [CLIP.x, CLIP.y, CLIP.z + 1, CLIP.w];
}

// Whoever looks at a flat surface that shines a little, as it shows them: only they are drawn, small, and
// only while they would be in it. mesh.onBeforeRender keeps what it did. In its material:
//   const own = glimpse(mesh, { normal: [0, 1, 0] });       // the way it faces in the ship; left out, the mesh's own +z
//   Object.assign(shader.uniforms, own.uniforms);
//   shader.fragmentShader = GLIMPSE + shader.fragmentShader // and in it glimpsed(where, shake, soft)
// at: a point of the plane in the ship, or at(put) that sets it (the mesh's own place when left out); reach: how far off, in metres, the
// eye may be; px: how fine; light: as in selfIn(scene).light, or light(eye) that gives it. ahead, for water: ahead(eye, way)
// gives [metres, bow, much, wades, size], how far before them it stands that way ([x, z]), how it bows, how much of it there
// is, whether it stands in the water and how many times their own size it is, or null for none; then met(from, bounced, soft) has it in the shader, and it is there from under the water too.
export function glimpse(mesh, { normal = null, at = null, reach = 12, px = 384, light = null, ahead = null, every = LOW ? 3 : 1 } = {}) {
  const uniforms = { selfStood: { value: new THREE.Vector4(0, 0, 0, -1) }, selfLies: { value: new THREE.Vector4(0, 0, 1, 0) }, selfFoot: { value: 0 }, selfMuch: { value: 1 }, selfWade: { value: 0 }, selfMap: { value: null }, selfPlace: { value: new THREE.Matrix4() }, selfOn: { value: 0 }, selfMetre: { value: new THREE.Vector2(0.1, 0.1) }, selfPlane: { value: new THREE.Vector4(0, 1, 0, 0) } };
  const n = new THREE.Vector3(...(normal ?? [0, 0, 1])).normalize();
  const where = new THREE.Vector3();
  const virtual = new THREE.PerspectiveCamera();
  virtual.layers.set(SELF);
  const crop = new THREE.Matrix4();
  const whole = new THREE.Matrix4();
  const q = new THREE.Vector4();
  const ink = new THREE.Color();
  let target = null;
  let since = 99;
  const was = mesh.onBeforeRender;
  mesh.onBeforeRender = function shown(renderer, scene, camera, ...rest) {
    was.call(this, renderer, scene, camera, ...rest);
    const me = scene.userData?.self;
    uniforms.selfOn.value = 0;
    if (!me || me.busy) return;
    if (typeof at === 'function') at(where); else if (at) where.set(...at); else where.setFromMatrixPosition(mesh.matrixWorld);
    if (normal) n.set(...normal).normalize(); else n.setFromMatrixColumn(mesh.matrixWorld, 2).normalize();
    EYE1.setFromMatrixPosition(camera.matrixWorld);
    if (EYE1.distanceTo(me.body.position) > 3.2 || Math.abs(EYE1.clone().sub(where).dot(n)) > reach) return;
    if (!ahead) { look(renderer, camera, me); return; }
    const way = me.way();
    const [metres, bow, much, wades = 0, size = 1] = ahead(EYE1, way) ?? [0, 0, 0];
    if (much < 0.01) return;
    if (EYE1.sub(where).dot(n) < 0) n.negate();     // seen from under it
    uniforms.selfMuch.value = much;
    uniforms.selfWade.value = wades;
    me.before(metres, bow, size);
    // Where the middle of its foot is, and how the line up through it to its dome lies.
    const [lean, stands] = [Math.sin(bow), Math.cos(bow)];
    uniforms.selfStood.value.set(me.body.position.x + way[0] * BEHIND * size * stands, me.body.position.z + way[1] * BEHIND * size * stands, ...way);
    uniforms.selfLies.value.set(me.body.position.y + BEHIND * size * lean, lean, stands, me.uniforms.now.value);
    uniforms.selfFoot.value = n.y > 0 ? 1 / size : 0;    // (one who wades has it under the water)
    look(renderer, camera, me);
    me.before(null);
  };
  function look(renderer, camera, me) {
    uniforms.selfPlane.value.set(n.x, n.y, n.z, -where.dot(n));
    if (!reflected(virtual, camera, where, n) || !me.within(virtual)) return;
    EYE1.setFromMatrixPosition(camera.matrixWorld);
    // Where in the plane they would be: past the surface's own edge there is nothing to draw them on.
    const ball = mesh.geometry?.boundingSphere;
    const off0 = EYE1.sub(where).dot(n);
    if (ball && !ahead) {
      SPOT.copy(me.body.position).setY(me.body.position.y + 1);
      SPOT.addScaledVector(n, where.dot(n) - SPOT.dot(n));
      MIDDLE.copy(ball.center).applyMatrix4(mesh.matrixWorld);
      if (SPOT.distanceTo(MIDDLE) > ball.radius * mesh.matrixWorld.getMaxScaleOnAxis() + 1.6) return;
    }
    if (!me.ask(uniforms, off0)) return;
    // Its picture is only of where it is in the view: the corners of the box it stands in.
    whole.multiplyMatrices(virtual.projectionMatrix, virtual.matrixWorldInverse);
    let [x0, x1, y0, y1, near] = [1, -1, 1, -1, false];
    const wide = me.outfit === 'scarf' || me.lean() > 0.05 ? 1.9 : ahead ? 1.7 : 1.05;
    for (const x of [-wide, wide]) for (const y of [-0.05, ahead ? 2.4 : 2.05]) for (const z of [-wide, wide]) {
      q.set(me.body.position.x + x, me.body.position.y + y, me.body.position.z + z, 1).applyMatrix4(whole);
      if (q.w < 0.05) { near = true; continue; }
      x0 = Math.min(x0, q.x / q.w); x1 = Math.max(x1, q.x / q.w); y0 = Math.min(y0, q.y / q.w); y1 = Math.max(y1, q.y / q.w);
    }
    if (near) [x0, x1, y0, y1] = [-1.1, 1.1, -1.1, 1.1];
    else [x0, x1, y0, y1] = [clamp(x0, -1.15, 1), clamp(x1, -1, 1.15), clamp(y0, -1.15, 1), clamp(y1, -1, 1.15)];
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
    uniforms.selfOn.value = 1;
    since += 1;
    if (since < every && uniforms.selfMap.value) return;
    since = 0;
    crop.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1);
    const e = virtual.projectionMatrix.elements;
    const off = Math.max(0.6, virtual.position.distanceTo(me.body.position));
    uniforms.selfMetre.value.set(e[0] / off / (x1 - x0), e[5] / off / (y1 - y0));
    cutAt(virtual, where, n);
    virtual.projectionMatrix.premultiply(crop);
    uniforms.selfPlace.value.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    target ??= new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType, samples: LOW ? 0 : 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    uniforms.selfMap.value = target.texture;
    const [before, face, level, clear, alpha, xr, shadows] = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel(), renderer.autoClear, renderer.getClearAlpha(), renderer.xr.enabled, renderer.shadowMap.autoUpdate];
    renderer.getClearColor(ink);
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    me.busy = true;
    me.counted += 1;
    me.near();
    me.uniforms.aroundOn.value = 0;
    me.light((typeof light === 'function' ? light(EYE1.setFromMatrixPosition(camera.matrixWorld)) : light) ?? {});
    me.grip.visible = true;
    me.over(n);
    me.body.visible = true;
    renderer.setRenderTarget(target);
    renderer.render(me.body, virtual);
    me.body.visible = false;
    me.over(null);
    me.busy = false;
    renderer.setClearColor(ink, alpha);
    renderer.autoClear = clear;
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before, face, level);
    if (before === null && camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
  }
  return { uniforms };
}
const [HERE, GOES, INTO] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
const climb = (a, b, x) => smooth(a, b, x);
const HALF = 0.6;                                   // metres: half their width in the water, and what the ripples add
// Where whoever is by a flat piece of water stands in it (glimpse's ahead): bowed over it, and so far before them that
// their face lies in it some 35 degrees down, in view of one who looks out over it with the head hardly bent; nearer in small
// water, and gone once the edge is a few strides off. How the head is tilted has no part in it, so it does not swim about. under: from under it as well, as far before them as the surface is a mirror.
export const onWater = (mesh, { under = false } = {}) => (eye, [dx, dz]) => {
  const { geometry } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const over = eye.y - HERE.copy(min).add(max).multiplyScalar(0.5).applyMatrix4(mesh.matrixWorld).y;
  INTO.copy(mesh.matrixWorld).invert();
  HERE.copy(eye).applyMatrix4(INTO);
  GOES.set(dx, 0, dz).transformDirection(INTO);
  let [near, far] = [-99, 99];
  for (const q of ['x', 'y', 'z']) {
    if (max[q] - min[q] < 0.02) continue;           // across its face
    // Wider by half of them all round: a look just past its end or along its edge still has part of them on it.
    const [a, b] = [min[q] - HALF, max[q] + HALF].map((side) => (side - HERE[q]) / (GOES[q] || 1e-6));
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  if (far <= Math.max(near, 0)) return null;
  near = Math.max(0, near + HALF);
  far = Math.max(near, far - HALF);
  if (over <= 0) return !under || near > 0 ? null : [Math.max(1.2, Math.min(1.6 - 2.2 * over, far - 0.5, 7)), 0, climb(0.04, 0.25, -over)];
  const face = Math.max(Math.min(1.42 * over, near + 0.36 * (far - near)), near + 0.45);      // how far off the water shows it
  const bow = 0.95 * climb(0.5, 1.6, over);
  // So far off it would be small: it is given a little over their size, as if the water had it nearer.
  const size = 1 + 0.22 * climb(0.5, 1.6, over);
  const [lean, stands] = [Math.sin(bow) * size, Math.cos(bow) * size];
  const high = Math.max(0.1, over - EYE + 0.71 * lean + 1.45 * stands);                       // its height over the water
  const wading = (0.3 + 1.55 * over) * (1 - climb(1.2, 1.5, over));                           // but never on top of one who stands in it
  return [Math.max(1.3, wading, (face * (over + high)) / over - BEHIND * stands + 1.45 * lean), bow, climb(0.08, 0.3, over) * (1 - climb(2, 2.6, near)), 1 - climb(1.4, 1.7, over), size];
};
// glimpsed(where, shake, soft): what the surface shows of them at the point where (in the ship): the light in rgb,
// already as much of it as there is of them there, and in a how much of what is behind they hide. shake moves it, in metres, as
// ripples or old glass do; soft blurs it, in metres, as wax or frost does. Weigh it by how strongly the
// surface mirrors there: got = got * (1.0 - k * me.a) + me.rgb * k. Seen straight down true water gives back
// a twentieth, which nobody would see: let k be 0.4 or so there. A point off the plane shows nothing.
export const GLIMPSE = `
uniform sampler2D selfMap; uniform mat4 selfPlace; uniform float selfOn; uniform vec2 selfMetre; uniform vec4 selfPlane; uniform vec4 selfStood; uniform float selfMuch; uniform float selfWade; uniform vec4 selfLies; uniform float selfFoot;
float metHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float metNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(metHash(i), metHash(i + vec2(1.0, 0.0)), f.x), mix(metHash(i + vec2(0.0, 1.0)), metHash(i + vec2(1.0, 1.0)), f.x), f.y); }
// For what stands ahead: from a point of the water, the way the look goes on once it is thrown back there, to where
// they stand. Ripples break them as they break whatever else is in it.
vec4 met(vec3 from, vec3 bounced, float soft) {
  if (selfOn < 0.5) return vec4(0.0);
  // (far and high: from here to their foot; the look meets the upright board they are painted on, which bows as they do)
  float far = dot(selfStood.xy - from.xz, selfStood.zw), high = selfLies.x - from.y, on = dot(bounced.xz, selfStood.zw);
  float off = far * selfLies.z + high * selfLies.y, by = on * selfLies.z + bounced.y * selfLies.y;
  if (on < 0.02 || off * by <= 0.0) return vec4(0.0);
  float t = off / by;
  vec3 to = from + bounced * t;
  float whole = 1.0;
  if (selfFoot > 0.0) {
    // The last third of it, down to the foot, lies furthest off and at the flattest slant: there it comes apart into bands across
    // the way one looks, each thinner and more to one side than the last, until only the water's shimmer is left.
    float up = (((on * t - far) * -selfLies.y + (bounced.y * t - high) * selfLies.z) * min(selfFoot, 1.0) + 0.20) / 0.95;
    vec2 aside = vec2(-selfStood.w, selfStood.z);
    vec2 lies = vec2(dot(from.xz, aside), dot(from.xz, selfStood.zw));
    float band = 0.62 * metNoise(vec2(lies.x * 1.5 + selfLies.w * 0.21, lies.y * 8.0 - selfLies.w * 0.9)) + 0.38 * metNoise(vec2(lies.x * 4.0 - selfLies.w * 0.4, lies.y * 19.0 + selfLies.w * 1.3));
    band = clamp((band - 0.5) * 2.1 + 0.5, 0.04, 0.96);
    whole = mix(1.0, smoothstep(band - 0.10, band + 0.10, up) * smoothstep(0.0, 0.55, up), min(1.0, selfFoot * 1.22));
    to.xz += aside * (band - 0.5) * 0.26 * clamp(1.0 - up, 0.0, 1.0) * min(1.0, selfFoot * 1.22);
  }
  vec4 at = selfPlace * vec4(to, 1.0); if (at.w <= 0.0) return vec4(0.0);
  vec2 uv = at.xy / at.w;
  // Cut at the waterline one would look up into it there: it goes into the ripples instead.
  float cut = mix(1.0, smoothstep(0.0, 0.03 + 0.42 * abs(bounced.y / on), abs(dot(selfPlane.xyz, to) + selfPlane.w)), selfWade);
  return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? vec4(0.0) : textureLod(selfMap, uv, soft) * (selfMuch * cut * whole);
}
// How plainly water with this normal shows them to a look going way: at a slant plainly, straight down the bed instead.
float metMuch(vec3 way, vec3 n) { return mix(0.2, 0.9, smoothstep(0.02, 0.24, 1.0 - max(-dot(way, n), 0.0))); }
// The same for water worked out in its room's own measure (into is toRoom): p, way and n the room's, calm how much of
// its ripples they feel. In rgb what is there, in a how much of it: seen = mix(seen, me.rgb, me.a).
vec4 metIn(mat4 into, vec3 p, vec3 way, vec3 n, float calm) {
  n = normalize(vec3(n.x * calm, n.y, n.z * calm));
  vec4 me = met((vec4(p - into[3].xyz, 0.0) * into).xyz, (vec4(reflect(way, n), 0.0) * into).xyz, 0.4);
  return vec4(me.rgb / max(me.a, 1e-3), me.a * metMuch(way, n));
}
vec4 glimpsed(vec3 where, vec2 shake, float soft) {
  if (selfOn < 0.5 || abs(dot(selfPlane.xyz, where) + selfPlane.w) > 0.06) return vec4(0.0);
  vec4 at = selfPlace * vec4(where, 1.0); if (at.w <= 0.0) return vec4(0.0);
  vec2 uv = at.xy / at.w + shake * selfMetre;
  if (soft <= 0.0) return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? vec4(0.0) : textureLod(selfMap, uv, 0.0);
  vec4 sum = vec4(0.0); vec2 r = soft * selfMetre; float lod = log2(max(1.0, max(r.x, r.y) * float(textureSize(selfMap, 0).x) * 0.55));
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0; float a = float(i) * 2.39996; vec2 q = uv + vec2(cos(a), sin(a)) * sqrt(k) * r;
    if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) sum += textureLod(selfMap, q, lod);
  }
  return sum / 12.0;
}
`;

// Where a surface's wax or wet is dull: worn in patches, and in fine streaks along its grain.
const BROKEN = `
float selfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float selfNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(selfHash(i), selfHash(i + vec2(1.0, 0.0)), f.x), mix(selfHash(i + vec2(0.0, 1.0)), selfHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float selfDull(vec3 p) {
  if (selfBroken.x <= 0.0) return 1.0;
  vec2 along = normalize(selfBroken.zw); vec2 q = vec2(dot(p.xz, along), dot(p.xz, vec2(-along.y, along.x)));
  float patches = selfNoise(q * vec2(3.1, 4.7)) * 0.65 + selfNoise(q * vec2(9.0, 15.0)) * 0.35;
  float fine = selfNoise(q * vec2(14.0, 170.0)); fine = mix(fine, 0.5, clamp(fwidth(q.y) * 120.0, 0.0, 1.0));
  return mix(1.0, smoothstep(0.22, 0.72, patches) * (0.45 + 0.9 * fine), selfBroken.x);
}
`;

// The same in one call, for a surface whose material is one of three.js's own: laid over its light just before
// it is drawn, whatever else has been done to it; or a shader that tones what it draws. strong: how much of them
// it gives back seen straight on, and edge at a glancing look; soft and ripple in metres (a ripple of two lengths,
// moving if it is water). What is waxed or wet breaks them up: broken is how much of them is lost in its dull
// places, run the way its boards or slabs lie ([x, z] in the ship, longer the longer their grain), and grain how far,
// in metres, its own relief throws them; by a factor of its own shader's. stands: it is water, and they stand before
// it as onWater has them.
export function shine(mesh, { stands = false, strong = 0.12, edge = 0.6, soft = 0.03, ripple = 0, flow = false, broken = 0, run = [1, 0], grain = 0, by = '1.0', every = LOW ? 3 : 2, own = null, ...how } = {}) {
  own ??= glimpse(mesh, { every, ...how, ...(stands ? { ahead: onWater(mesh) } : {}) });
  const { material } = mesh;
  const more = { selfWeigh: { value: new THREE.Vector4(strong, edge, soft, ripple) }, selfTime: { value: 0 }, selfBroken: { value: new THREE.Vector4(broken, grain, ...run) } };
  if (flow) { const was = mesh.onBeforeRender; mesh.onBeforeRender = function flowing(renderer, scene, ...rest) { more.selfTime.value = scene.userData?.self?.uniforms.now.value ?? 0; was.call(this, renderer, scene, ...rest); }; }
  const head = 'varying vec3 vSelfAt; uniform vec4 selfWeigh; uniform vec4 selfBroken; uniform float selfTime;\n' + GLIMPSE + BROKEN;
  // How much of them is there (selfK), and what of them (me).
  const got = (thrown) => `
  vec3 selfLook = normalize(cameraPosition - vSelfAt);
  float selfK = mix(selfWeigh.x, selfWeigh.y, pow(1.0 - abs(dot(selfPlane.xyz, selfLook)), 3.0)) * selfDull(vSelfAt) * float(${by});
  vec3 q = vSelfAt * 9.0; float w = selfTime * 1.3;
  vec2 shake = selfWeigh.w * (vec2(sin(q.x + q.z * 0.7 + q.y + w), cos(q.z * 1.2 - q.x * 0.4 + q.y * 1.3 - w * 0.8)) + 0.5 * vec2(sin(q.z * 2.9 - w * 1.9), cos(q.x * 2.6 + q.y * 2.2 + w * 1.6)));
  ${thrown}
  ${stands ? `vec3 lies = normalize(vec3(shake.x, 1.0, shake.y));
  vec4 me = met(vSelfAt, reflect(-selfLook, lies), 0.4);
  selfK = metMuch(-selfLook, lies);` : 'vec4 me = glimpsed(vSelfAt, shake, selfWeigh.z);'}`;
  if (material.isShaderMaterial) {
    Object.assign(material.uniforms, own.uniforms, more);
    material.vertexShader = 'varying vec3 vSelfAt;\n' + material.vertexShader.replace('void main() {', 'void main() { vSelfAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    const last = material.fragmentShader.includes('#include <tonemapping_fragment>') ? '#include <tonemapping_fragment>' : '#include <colorspace_fragment>';
    material.fragmentShader = head + material.fragmentShader.replace(last, () => `{${got('')}
  gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - selfK * me.a) + me.rgb * selfK;
}
${last}`);
    material.needsUpdate = true;
    return own;
  }
  const [compile, key] = [material.onBeforeCompile, material.customProgramCacheKey];
  const before = key.call(material);
  material.onBeforeCompile = function shown(shader, renderer) {
    compile?.call(this, shader, renderer);
    Object.assign(shader.uniforms, own.uniforms, more);
    shader.vertexShader = 'varying vec3 vSelfAt;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vSelfAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = head + shader.fragmentShader.replace('#include <opaque_fragment>', `{${got('shake += selfBroken.y * (inverseTransformDirection(normal, viewMatrix) - inverseTransformDirection(nonPerturbedNormal, viewMatrix)).xz;')}
  outgoingLight = outgoingLight * (1.0 - selfK * me.a) + me.rgb * selfK;
  if (diffuseColor.a < 0.999) diffuseColor.a = max(diffuseColor.a, selfK * me.a);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => before + ' self ' + by + (stands ? ' stands' : '');
  material.needsUpdate = true;
  return own;
}
// The same for a floor that a room has joined into one mesh by its material, `level` high in the room's own measure;
// a floor of several finishes gives them all, the widest first, and one picture serves them.
export function shineOn(room, material, { level = 0, ...how } = {}) {
  let own;
  for (const each of [material].flat()) {
    let floor = null;
    room.traverse((one) => { if (one.isMesh && one.material === each) floor ??= one; });
    if (floor) own = shine(floor, { normal: [0, 1, 0], at: (put) => put.set(0, level, 0).applyMatrix4(room.matrixWorld), ...how, own });
  }
  return own ?? null;
}
