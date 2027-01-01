// The Silents: who stands behind whoever looks at the gallery's picture of itself (areas/closets/art-itself.js).
// Nobody remembers one once they have looked away, so the picture is the only place one is ever seen. Drawn larger
// than life: a great bare skull drawn in to a face with no mouth, eyes sunk far back in it, hands twice too long,
// and the black suit of an undertaker. Each stands another way. Made with the shapes and the stuffs of self.js.
import { THREE } from '../../../storyboard/rig.js';

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const bell = (x, wide) => exp(-((x / wide) ** 2));
// A smooth line through the points [x, y].
const through = (points) => (x) => {
  let k = 0;
  while (k < points.length - 2 && x > points[k + 1][0]) k += 1;
  const at = (i) => points[clamp(i, 0, points.length - 1)];
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  const t = clamp((x - b[0]) / (c[0] - b[0]));
  const [m0, m1] = [(c[1] - a[1]) / (c[0] - a[0]), (d[1] - b[1]) / (d[0] - b[0])].map((m) => m * (c[0] - b[0]));
  return max(0, (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * m1);
};

export const CHIN = 1.63;                           // how high the head is set, and turns
const TALL = 0.56;                                  // from there to its crown
// How they stand: how tall beside the first, how the head leans, and each arm, the right one first: its elbow, its
// wrist, which way the hand goes from there and which way its palm faces; curl how far its fingers close, and one
// whether the first of them is held out alone.
const HANGS = (s, out = 0) => ({ elbow: [s * (0.275 + out * 0.5), 1.17, 0.03], wrist: [s * (0.29 + out), 0.89, -0.05], along: [s * 0.1, -1, -0.16], palm: [-s, 0, -0.25], curl: 0.03 });
const MEETS = (s) => ({ elbow: [s * 0.3, 1.18, 0.02], wrist: [s * 0.095, 1.0, -0.2], along: [-s * 0.72, -0.62, -0.1], palm: [0, 0.1, 1], curl: 0.02 });
export const POSES = [
  { tall: 1, lean: 0.07, arms: [HANGS(1, 0.05), HANGS(-1, 0.05)] },
  { tall: 1.03, lean: -0.05, arms: [{ elbow: [0.32, 1.25, -0.13], wrist: [-0.012, 1.5, -0.2], along: [-0.06, 1, 0.04], palm: [0, 0, 1], curl: 0.085, one: true }, HANGS(-1, 0.02)] },
  { tall: 0.97, lean: 0.24, arms: [MEETS(1), MEETS(-1)] },
  { tall: 1.05, lean: -0.1, arms: [{ elbow: [0.33, 1.27, -0.12], wrist: [0.25, 1.33, -0.42], along: [-0.08, 0.28, -1], palm: [-0.1, -1, -0.2], curl: 0.06 }, { elbow: [-0.33, 1.25, -0.1], wrist: [-0.25, 1.27, -0.4], along: [0.08, 0.2, -1], palm: [0.1, -1, -0.2], curl: 0.06 }] },
  { tall: 0.99, lean: -0.26, arms: [HANGS(1, 0.13), HANGS(-1, 0.13)] },
  { tall: 1.07, lean: 0.03, arms: [HANGS(1, 0), { elbow: [-0.35, 1.3, -0.1], wrist: [-0.37, 1.55, -0.28], along: [-0.1, 1, -0.16], palm: [0, 0.1, -1], curl: 0.03 }] },
];

// Half the head's width, and how far it comes forward of its middle and goes back, by how far up it is (0 to 1).
const DOME = (h) => (h < 0.66 ? 1 : sqrt(max(0, 1 - ((h - 0.66) / 0.34) ** 2)));   // and over the top it is round
const wide = through([[0, 0], [0.05, 0.05], [0.15, 0.074], [0.3, 0.086], [0.42, 0.112], [0.54, 0.147], [0.66, 0.172], [1, 0.172]]);
const fore = through([[0, 0], [0.05, 0.066], [0.15, 0.094], [0.3, 0.1], [0.42, 0.112], [0.54, 0.132], [0.66, 0.15], [1, 0.15]]);
const back = through([[0, 0], [0.05, 0.035], [0.15, 0.055], [0.3, 0.075], [0.42, 0.115], [0.54, 0.16], [0.66, 0.19], [1, 0.19]]);
const [WIDE, FORE, BACK] = [wide, fore, back].map((line) => (h) => line(h) * DOME(h));
const EYES = [0.45, 0.49];                          // how far round from the front, in radians, and how far up
// What the face has at a radians round from its front and h of the way up.
const face = (a, h) => {
  const m = abs(a);
  return {
    socket: clamp(1.35 * bell(m - EYES[0], 0.27) * bell(h - EYES[1] - 0.13 * (m - EYES[0]), 0.075)),
    brow: bell(m - 0.42, 0.36) * bell(h - 0.61 - 0.06 * m, 0.036),
    cheek: bell(m - 0.86, 0.26) * bell(h - 0.4, 0.06),
    nose: bell(m, 0.1) * bell(h - 0.43, 0.08),
    nostril: bell(m - 0.12, 0.055) * bell(h - 0.37, 0.026),
    folds: sin(m * 21 - h * 16) * smooth(0.42, 0.3, h) * smooth(1.5, 0.9, m) * smooth(0.02, 0.1, h),
    drawn: bell(m, 0.2) * bell(h - 0.2, 0.1),
    lines: sin(h * 95 + cos(a * 3) * 1.4) * bell(h - 0.69, 0.05) * smooth(1.1, 0.6, m),
  };
};

function skull({ grid, pile, few, KIND }) {
  const skin = { c: '#93867B', r: 0.62, m: 0, k: KIND.linen };
  const b = pile();
  // Closer together at the front, where the face is.
  const round = (u) => { const a = TAU * u - 0.62 * sin(TAU * u); return a > PI ? a - TAU : a; };
  const up = (v) => 0.5 - 0.5 * cos(PI * v);
  b.put(grid(few(72, 48), few(60, 40), (u, v) => {
    const [a, h] = [round(u), up(v)];
    const f = face(a, h);
    const out = -0.056 * f.socket + 0.02 * f.brow + 0.016 * f.cheek + 0.013 * f.nose - 0.012 * f.nostril + 0.0045 * f.folds - 0.016 * f.drawn + 0.0016 * f.lines;
    const [x, z] = [sin(a) * WIDE(h), -cos(a) * mix(BACK(h), FORE(h), 0.5 + 0.5 * cos(a))];
    const k = 1 + out / max(0.05, hypot(x, z));
    return [x * k, h * TALL - 0.03, z * k - 0.015];
  }, { closed: true, uv: (u, v) => [u * 0.9, v * 0.6] }), skin, null, { dark: (x, y, z) => {
    const f = face(atan2(x, -z - 0.015), clamp((y + 0.03) / TALL));
    return clamp(1 - 0.97 * f.socket ** 1.3 - 0.75 * f.nostril - 0.34 * f.drawn - 0.26 * max(0, -f.folds) - 0.12 * max(0, -f.lines), 0.05, 1);
  } });
  const wet = { c: '#1C1411', r: 0.14, m: 0, k: KIND.linen };
  for (const s of [-1, 1]) b.put(grid(few(14, 8), few(10, 6), (u, v) => [s * 0.044 + sin(u * TAU) * sin(v * PI) * 0.015, EYES[1] * TALL - 0.034 - cos(v * PI) * 0.013, -0.07 - cos(u * TAU) * sin(v * PI) * 0.015], { closed: true }), wet);
  return b;
}

// A limb through the points, as thick at each as its radius says.
function limb(grid, points, radii, sides, rows, crease = 0) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const [T, S, U, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(1, 0, 0.15)];
  return grid(sides, rows, (u, v) => {
    const P = line.getPoint(v);
    line.getTangent(v, T);
    U.crossVectors(T, side).normalize();
    S.crossVectors(U, T).normalize();
    const at = v * (radii.length - 1);
    const k = min(radii.length - 2, floor(at));
    const r = mix(radii[k], radii[k + 1], at - k) + crease * (sin(v * 31 + 2 * sin(u * TAU)) + 0.6 * sin(u * TAU * 5 + v * 9));
    return [0, 1, 2].map((q) => P.getComponent(q) + (S.getComponent(q) * cos(u * TAU) + U.getComponent(q) * sin(u * TAU)) * r);
  }, { closed: true, uv: (u, v) => [u * 0.3, v * 0.6] });
}

function hand(b, { grid, few, KIND }, { wrist, along, palm, curl, one = false }, s) {
  const skin = { c: '#93867B', r: 0.62, m: 0, k: KIND.linen };
  const D = new THREE.Vector3(...along).normalize();
  const N = new THREE.Vector3(...palm).addScaledVector(D, -new THREE.Vector3(...palm).dot(D)).normalize();
  const A = new THREE.Vector3().crossVectors(D, N).multiplyScalar(s);
  const at = (d, a, n) => [0, 1, 2].map((q) => wrist[q] + D.getComponent(q) * d + A.getComponent(q) * a + N.getComponent(q) * n);
  b.put(limb(grid, [at(-0.012, 0, 0), at(0.02, 0, 0), at(0.07, 0, 0), at(0.115, 0, 0.004)], [0.026, 0.03, 0.041, 0.03], few(12, 8), few(8, 6)), skin);
  // Three long fingers and a thumb, knuckled.
  for (const [k, far] of [[-1, 0.2], [0, 0.225], [1, 0.205]]) {
    const shut = one && k !== 1 ? 1 : 0;
    const bend = one && !shut ? 0 : curl;
    const reach = shut ? far * 0.42 : far;
    b.put(limb(grid, [at(0.09, k * 0.024, 0), at(0.09 + reach * 0.4, k * 0.034, bend * 0.25), at(0.09 + reach * 0.75, k * 0.038, bend * 0.7), at(0.09 + reach * (shut ? 0.5 : 1), k * 0.036, bend * 1.3)], [0.0155, 0.0125, 0.0145, 0.011, 0.012, 0.004], few(8, 6), few(14, 9)), skin);
  }
  b.put(limb(grid, [at(0.02, 0.022, 0.006), at(0.07, 0.06, 0.02), at(0.13, 0.078, 0.03 + curl * 0.5)], [0.017, 0.014, 0.0125, 0.004], few(8, 6), few(8, 6)), skin);
}

// Half the jacket's width and depth at the height y.
const BROAD = through([[0.78, 0.208], [0.92, 0.198], [1.1, 0.168], [1.25, 0.188], [1.4, 0.222], [1.5, 0.232], [1.56, 0.19], [1.6, 0.085], [1.625, 0.062]]);
const DEEP = through([[0.78, 0.142], [0.92, 0.134], [1.1, 0.114], [1.25, 0.128], [1.4, 0.138], [1.5, 0.126], [1.56, 0.1], [1.6, 0.072], [1.625, 0.06]]);

function suited(kit, { arms }) {
  const { grid, upright, pile, few, KIND } = kit;
  const cloth = { c: '#2C2A33', r: 0.84, m: 0, k: KIND.wool };
  const b = pile();
  // The jacket, creased all over like bark.
  b.put(grid(few(56, 32), few(40, 24), (u, v) => {
    const [a, y] = [u * TAU, mix(0.78, 1.6, v)];
    const crease = (0.0045 * sin(a * 15 + 2.2 * sin(y * 13)) + 0.0035 * sin(y * 46 + 3 * sin(a * 3))) * smooth(1.58, 1.5, y);
    return [sin(a) * (BROAD(y) + crease), y, -cos(a) * (DEEP(y) + crease)];
  }, { closed: true, uv: (u, v) => [u * 1.1, v * 0.82] }), cloth, null, { dark: (x, y) => mix(0.7, 1, smooth(0.75, 1.1, y)) });
  const front = (x, y, off) => [x, y, -DEEP(y) * sqrt(max(0, 1 - (x / BROAD(y)) ** 2)) - off];
  // The shirt in the opening, the tie down it, and a lapel turned back either side.
  const open = (y) => 0.066 * smooth(1.17, 1.56, y) + 0.002;
  b.put(grid(8, few(14, 8), (u, v) => { const y = mix(1.17, 1.6, v); return front((u - 0.5) * 2 * open(y), y, 0.008); }), { c: '#F1ECE2', r: 0.8, m: 0, k: KIND.linen });
  b.put(grid(4, few(14, 8), (u, v) => { const y = mix(1.17, 1.585, v); const w = y > 1.545 ? 0.021 : mix(0.023, 0.014, smooth(1.2, 1.54, y)); return front((u - 0.5) * 2 * w, y, 0.015 + 0.005 * (1 - ((u - 0.5) * 2) ** 2)); }), { c: '#0C0B0F', r: 0.4, m: 0, k: KIND.linen });
  for (const s of [-1, 1]) b.put(grid(4, few(14, 8), (u, v) => { const y = mix(1.15, 1.585, v); return front(s * (open(y) - 0.004 + (s > 0 ? u : 1 - u) * mix(0.012, 0.058, smooth(1.15, 1.45, y)) * (y > 1.5 ? 0.75 : 1)), y, 0.013); }), { ...cloth, c: '#413E4A', r: 0.7 });
  for (const y of [1.11, 1.0]) b.put(grid(8, 2, (u, v) => front(sin(u * TAU) * 0.011 * (1 - v), y + cos(u * TAU) * 0.011 * (1 - v), 0.01 + 0.004 * v), { closed: true }), { c: '#4A4650', r: 0.3, m: 0, k: KIND.linen });
  // The collar, and a neck in it that is all cords.
  b.put(upright([[0.07, 1.575], [0.074, 1.6], [0.07, 1.632], [0.062, 1.634]], few(28, 16)), { c: '#F1ECE2', r: 0.8, m: 0, k: KIND.linen });
  b.put(upright([[0.057, 1.57], [0.056, 1.63], [0.055, 1.66], [0.045, 1.68]], few(40, 24), (a) => 1 + 0.06 * sin(a * 11)), { c: '#85786C', r: 0.6, m: 0, k: KIND.linen }, null, { dark: () => 0.6 });
  // Legs, and long shoes.
  for (const s of [-1, 1]) {
    b.put(limb(grid, [[s * 0.088, 0.88, 0], [s * 0.1, 0.5, -0.012], [s * 0.112, 0.06, 0.012]], [0.098, 0.08, 0.07, 0.066, 0.064], few(18, 12), few(20, 12), 0.0022), { ...cloth, c: '#26242C' });
    b.put(grid(few(16, 10), few(8, 6), (u, v) => [s * 0.122 + sin(u * TAU) * sin(v * PI) * 0.052, max(0.004, 0.042 - cos(v * PI) * 0.04), -0.06 - cos(u * TAU) * sin(v * PI) * 0.145], { closed: true }), { c: '#121015', r: 0.28, m: 0, k: KIND.linen });
  }
  arms.forEach((arm, k) => {
    const s = k ? -1 : 1;
    b.put(limb(grid, [[s * 0.168, 1.515, 0.004], [s * 0.232, 1.455, 0.008], arm.elbow, arm.wrist], [0.045, 0.07, 0.064, 0.055, 0.054, 0.046, 0.043], few(18, 12), few(26, 16), 0.0026), cloth);
    const [from, to] = [new THREE.Vector3(...arm.elbow), new THREE.Vector3(...arm.wrist)];
    const cuff = (d) => to.clone().addScaledVector(to.clone().sub(from).normalize(), d).toArray();
    b.put(limb(grid, [cuff(-0.02), cuff(0), cuff(0.016)], [0.037, 0.037, 0.035], few(14, 10), 3), { c: '#F1ECE2', r: 0.8, m: 0, k: KIND.linen });
    hand(b, kit, arm, s);
  });
  return b;
}

// Its shade on the floor: nothing in the ship casts one for it. Multiplied in, so dark in the middle and none at the rim.
function shade() {
  const round = new THREE.CircleGeometry(0.62, 40, 0, TAU).rotateX(-PI / 2).scale(1, 1, 0.8);
  const tint = new Float32Array(round.attributes.position.count * 3).fill(1);
  tint.set([0.16, 0.14, 0.15]);
  round.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const mesh = new THREE.Mesh(round, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, premultipliedAlpha: true, blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false }));
  mesh.name = 'silent-shade';
  mesh.position.y = 0.012;
  mesh.raycast = () => {};
  return mesh;
}

// The k-th of them: a group that stands on its own feet facing -z, its head one of its own (named silent-head) to
// be turned. kit: self.js's own shapes; material its light; shared: what all of them have of one shape.
export function silent(kit, material, k, shared = {}) {
  const pose = POSES[k % POSES.length];
  const one = new THREE.Group();
  one.name = 'silent-' + k;
  const head = new THREE.Group();
  head.name = 'silent-head';
  head.position.y = CHIN;
  shared.skull ??= skull(kit).done(material, 'silent-skull');
  const bare = shared.skull.clone();
  bare.raycast = shared.skull.raycast;
  bare.rotation.z = pose.lean;
  bare.scale.setScalar(1.25);                       // (larger than life)
  head.add(bare);
  shared.shade ??= shade();
  const under = shared.shade.clone();
  under.raycast = shared.shade.raycast;
  one.add(suited(kit, pose).done(material, 'silent-suit'), head, under);
  one.scale.setScalar(pose.tall);
  return one;
}
