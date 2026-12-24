// The art gallery's sculpture (art.js). Each figure is given as how far a point stands from its skin,
// smooth where cloth, flesh or bronze runs together, and carved out of a block by sculpt(): a mesh
// whose shade lies in its own hollows (its corners' tint). Fingers, feathers and wires, too fine for
// the chisel, are added as shapes of their own. Metres; each stands on y = 0 and faces +z.
import { THREE } from './kit.js';
import { TAU, hash } from '../../kit.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Read off a run of [at, value] pairs, eased between them.
const along = (run) => (v) => {
  if (v <= run[0][0]) return run[0][1];
  for (let i = 1; i < run.length; i += 1) if (v <= run[i][0]) return mix(run[i - 1][1], run[i][1], smooth(run[i - 1][0], run[i][0], v));
  return run[run.length - 1][1];
};

///////////////
// The chisel
///////////////

const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const cut = (a, b, k) => -join(-a, b, k);             // a with b taken out of it
const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const [a, b, c] = [x - cx, y - cy, z - cz];
  const k0 = hypot(a / rx, b / ry, c / rz);
  const k1 = hypot(a / (rx * rx), b / (ry * ry), c / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
// A limb from a to b, r0 thick at one end and r1 at the other.
const limb = (x, y, z, a, b, r0, r1) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r0, r1, t);
};
const block = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const [a, b, c] = [abs(x - cx) - hx + r, abs(y - cy) - hy + r, abs(z - cz) - hz + r];
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
};

// The skin where f is nought, inside the box from low to high, in cells of the size given: one
// corner to a cell the skin passes through, its normal the way f climbs, its tint how open it lies.
export function sculpt(f, low, high, cell, shade = 0.075) {
  const n = [0, 1, 2].map((k) => Math.ceil((high[k] - low[k]) / cell[k] / 4) * 4 + 1);
  const at = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const field = new Float32Array(n[0] * n[1] * n[2]).fill(NaN);
  const near = [];
  const reach = hypot(...cell) * 2 * 1.5 + 0.01;
  for (let k = 0; k < n[2] - 1; k += 4) for (let j = 0; j < n[1] - 1; j += 4) for (let i = 0; i < n[0] - 1; i += 4) {
    if (abs(f(low[0] + (i + 2) * cell[0], low[1] + (j + 2) * cell[1], low[2] + (k + 2) * cell[2])) > reach) continue;
    near.push([i, j, k]);
    for (let c = k; c <= k + 4; c += 1) for (let b = j; b <= j + 4; b += 1) for (let a = i; a <= i + 4; a += 1) {
      const q = at(a, b, c);
      if (Number.isNaN(field[q])) field[q] = f(low[0] + a * cell[0], low[1] + b * cell[1], low[2] + c * cell[2]);
    }
  }
  const id = new Int32Array(field.length).fill(-1);
  const [position, normal, color, uv, index] = [[], [], [], [], []];
  const h = min(...cell) * 0.35;
  for (const [i, j, k] of near) for (let c = k; c < k + 4; c += 1) for (let b = j; b < j + 4; b += 1) for (let a = i; a < i + 4; a += 1) {
    let [x, y, z, many] = [0, 0, 0, 0];
    const v = (p, q, r) => field[at(a + p, b + q, c + r)];
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const [x0, x1, y0, y1, z0, z1] = [v(0, p, q), v(1, p, q), v(p, 0, q), v(p, 1, q), v(p, q, 0), v(p, q, 1)];
      if (x0 < 0 !== x1 < 0) { x += x0 / (x0 - x1); y += p; z += q; many += 1; }
      if (y0 < 0 !== y1 < 0) { x += p; y += y0 / (y0 - y1); z += q; many += 1; }
      if (z0 < 0 !== z1 < 0) { x += p; y += q; z += z0 / (z0 - z1); many += 1; }
    }
    if (!many) continue;
    [x, y, z] = [low[0] + (a + x / many) * cell[0], low[1] + (b + y / many) * cell[1], low[2] + (c + z / many) * cell[2]];
    let [nx, ny, nz] = [f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)];
    const l = hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / l, ny / l, nz / l];
    // How open it lies: how much nearer the skin is a little way out than it would be over a flat.
    let shut = 0;
    for (const [d, w] of [[0.18, 0.45], [0.5, 0.35], [1, 0.3]]) shut += w * clamp(1 - f(x + nx * d * shade, y + ny * d * shade, z + nz * d * shade) / (d * shade));
    const open = clamp(1.05 - 0.95 * shut, 0.16, 1);
    id[at(a, b, c)] = position.length / 3;
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    color.push(open ** 1.35, open ** 1.35, open ** 1.35);
    uv.push((x + z * 0.7) * 3.2, y * 3.2);
  }
  const quad = (p, q, r, s, turned) => { if (min(p, q, r, s) >= 0) index.push(...(turned ? [p, r, q, p, s, r] : [p, q, r, p, r, s])); };
  for (const [i, j, k] of near) for (let c = max(1, k); c < k + 4; c += 1) for (let b = max(1, j); b < j + 4; b += 1) for (let a = max(1, i); a < i + 4; a += 1) {
    const o = field[at(a, b, c)] < 0;
    if (o !== field[at(a + 1, b, c)] < 0) quad(id[at(a, b - 1, c - 1)], id[at(a, b, c - 1)], id[at(a, b, c)], id[at(a, b - 1, c)], !o);
    if (o !== field[at(a, b + 1, c)] < 0) quad(id[at(a - 1, b, c - 1)], id[at(a - 1, b, c)], id[at(a, b, c)], id[at(a, b, c - 1)], !o);
    if (o !== field[at(a, b, c + 1)] < 0) quad(id[at(a - 1, b - 1, c)], id[at(a, b - 1, c)], id[at(a, b, c)], id[at(a - 1, b, c)], !o);
  }
  return made(position, normal, uv, color, index);
}
function made(position, normal, uv, color, index) {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  out.setIndex(index);
  if (!normal) out.computeVertexNormals();
  return out;
}
// A shape made elsewhere, given a tint (a number, or tint(x, y, z)) and the carving's own uv.
export function tinted(geometry, tint = 1) {
  const p = geometry.attributes.position;
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    color.fill(typeof tint === 'number' ? tint : tint(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3);
    geometry.attributes.uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.7) * 3.2, p.getY(i) * 3.2);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}
// A round thing drawn along points, r thick at each: a finger, a tentacle, a claw.
export function drawn(points, radii, sides = 6, segs = points.length * 2, squash = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const [position, uv, color, index] = [[], [], [], []];
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const c = curve.getPoint(t);
    const s = t * (radii.length - 1);
    const r = mix(radii[floor(s)], radii[min(radii.length - 1, floor(s) + 1)], s - floor(s));
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const [u, v] = [cos(a) * r, sin(a) * r * squash];
      const [N, B] = [frames.normals[i], frames.binormals[i]];
      position.push(c.x + N.x * u + B.x * v, c.y + N.y * u + B.y * v, c.z + N.z * u + B.z * v);
      uv.push(j / sides, t);
      color.push(1, 1, 1);
    }
  }
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j; const b = a + sides + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  return made(position, null, uv, color, index);
}

///////////////
// The angel
///////////////

const RX = along([[0, 0.300], [0.14, 0.262], [0.36, 0.226], [0.62, 0.206], [0.84, 0.196], [0.98, 0.158], [1.08, 0.136]]);
const RZ = along([[0, 0.262], [0.14, 0.222], [0.36, 0.188], [0.62, 0.168], [0.84, 0.160], [0.98, 0.128], [1.08, 0.112]]);
// How far the cloth stands out at bearing a and height y: round flutes with sharp valleys between.
const flutes = (a, y, many, deep) => {
  const p = a * many * 0.5 + 0.55 * sin(y * 3.4 + a * 2) + 0.35 * sin(a * 3 + 1);
  return deep * (abs(cos(p)) ** 0.62 - 0.62) * (0.75 + 0.35 * sin(a * 2 + y * 2.2 + 0.6));
};
function gown(x, y, z) {
  const a = atan2(x, z);
  const back = max(0, -cos(a));
  const [rx, rz] = [RX(y), RZ(y) + 0.13 * back * back * clamp(1 - y / 0.55) ** 2];
  const low = clamp(1 - y / 1.02);
  const ring = (more) => (hypot(x / (rx + more), z / (rz + more)) - 1) * min(rx + more, rz + more);
  let d = max(ring(0) - flutes(a, y, 17, 0.010 + 0.040 * low ** 0.8), y - 1.07, -y);
  // The knee it stands easy on, and the shin under it, drawing the cloth tight.
  d = join(d, min(limb(x, y, z, [0.078, 0.94, 0.03], [0.092, 0.54, 0.142], 0.070, 0.060), limb(x, y, z, [0.092, 0.54, 0.142], [0.095, 0.06, 0.10], 0.058, 0.045)), 0.055);
  d = join(d, limb(x, y, z, [0.092, 0.02, 0.20], [0.10, 0.018, 0.335], 0.036, 0.022), 0.015);
  d = join(d, limb(x, y, z, [-0.10, 0.02, 0.16], [-0.12, 0.018, 0.285], 0.034, 0.022), 0.015);
  // The overfall from the belt, its hem dipping and lifting.
  const hem = 0.775 + 0.030 * sin(a * 3 + 0.8) + 0.014 * sin(a * 11 + 0.5) + 0.05 * back;
  const fall = clamp((1.08 - y) / 0.3);
  d = min(d, max(ring(0.010 + 0.026 * fall) - flutes(a + 0.1, y, 21, 0.006 + 0.020 * fall), hem - y, y - 1.075));
  return d;
}
function torso(x, y, z) {
  const m = abs(x);
  let d = egg(x, y, z, 0, 1.275, -0.008, 0.150, 0.205, 0.103);
  d = join(d, egg(x, y, z, 0, 1.09, 0, 0.130, 0.12, 0.100), 0.07);
  d = join(d, egg(m, y, z, 0.066, 1.300, 0.070, 0.062, 0.060, 0.054), 0.035);
  d = join(d, limb(m, y, z, [0, 1.425, -0.018], [0.158, 1.412, -0.012], 0.058, 0.052), 0.05);
  // The bodice hangs in swags from the shoulders and gathers to the belt.
  const front = smooth(-0.02, 0.05, z);
  const swag = smooth(1.17, 1.24, y) * smooth(1.46, 1.38, y);
  d -= 0.010 * front * swag * (abs(sin((y + 3.4 * x * x + 0.25 * x) * 44)) ** 0.7 - 0.6) + 0.007 * smooth(1.25, 1.14, y) * (abs(cos(atan2(x, z) * 9)) ** 0.7 - 0.6) + 0.004 * (1 - front) * sin(x * 70) * smooth(1.44, 1.35, y);
  d = join(d, limb(x, y, z, [0, 1.42, -0.012], [0, 1.585, 0.012], 0.058, 0.045), 0.045);
  return d;
}
const belt = (x, y, z) => hypot((hypot(x / 0.146, z / 0.120) - 1) * 0.125, y - 1.076 + 0.006 * sin(atan2(x, z) * 2)) - 0.015;
const body = (x, y, z) => {
  let d = y < 1.2 ? gown(x, y, z) : 9;
  if (y > 0.9) d = min(join(d, torso(x, y, z), 0.025), belt(x, y, z));
  return d * 0.8;
};
// The head, in its own frame: its middle at the origin, the face along +z. crying opens the mouth.
function head(x, y, z, crying) {
  const m = abs(x);
  let d = egg(x, y, z, 0, 0.018, -0.012, 0.074, 0.098, 0.094);
  d = join(d, egg(x, y, z, 0, -0.036, 0.024, 0.058, 0.084, 0.068), 0.04);
  d = join(d, egg(m, y, z, 0.032, -0.030, 0.062, 0.021, 0.018, 0.020), 0.03);
  d = join(d, egg(x, y, z, 0, -0.100, 0.066, 0.019, 0.017, 0.018), 0.028);
  d = cut(d, egg(m, y, z, 0.031, 0.002, 0.104, 0.021, 0.013, 0.020), 0.018);
  d = join(d, egg(m, y, z, 0.030, 0.000, 0.074, 0.0150, 0.0125, 0.0145), 0.004);
  d = join(d, limb(m, y, z, [0.008, 0.017, 0.090], [0.046, 0.021, 0.074], 0.0065, 0.0055), 0.014);
  d = join(d, limb(x, y, z, [0, 0.022, 0.086], [0, -0.030, 0.104], 0.0070, 0.0098), 0.014);
  d = join(d, egg(m, y, z, 0.0092, -0.034, 0.094, 0.0075, 0.0062, 0.0085), 0.007);
  const parted = crying ? 0.013 : 0;
  d = join(d, limb(m, y, z, [0, -0.059 + parted * 0.2, 0.091], [0.021, -0.065, 0.080], 0.0055, 0.0035), 0.008);
  d = join(d, limb(m, y, z, [0, -0.073 - parted, 0.087], [0.018, -0.068 - parted * 0.5, 0.080], 0.0065, 0.0035), 0.009);
  if (crying) d = cut(d, egg(x, y, z, 0, -0.069, 0.092, 0.019, 0.0135, 0.034), 0.006);
  else d = cut(d, limb(m, y, z, [0, -0.0655, 0.098], [0.022, -0.0665, 0.086], 0.0022, 0.0015), 0.004);
  // The hair, waved back off a parting to a knot, clear of the face.
  const comb = 0.0135 * (abs(sin(m * 46 + y * 26 - z * 34 + 0.9 * sin(z * 40 + y * 20))) ** 0.7 - 0.5);
  let hair = egg(x, y - 0.18 * (z + 0.02), z, 0, 0.036, -0.026, 0.086, 0.092, 0.100) - comb;
  hair = cut(hair, egg(x, y, z, 0, -0.040, 0.092, 0.064, 0.106, 0.076), 0.012);
  hair = join(hair, egg(x, y, z, 0, 0.030, -0.128, 0.042, 0.040, 0.034) - 0.004 * sin(atan2(x, y - 0.03) * 3 + hypot(x, y - 0.03) * 190), 0.018);
  return min(d, hair);
}
// A pose: the head nodded by nod about the neck, and an arm either side from shoulder to wrist.
function pose(nod, aside, arms, crying) {
  const [c, s] = [cos(nod), sin(nod)];
  const [ca, sa] = [cos(aside), sin(aside)];
  const inHead = (x, y, z) => {
    const [a, b, d] = [x, y - 1.575, z - 0.004];
    const [q, r] = [b * c + d * s, -b * s + d * c];
    return [a * ca - r * sa, q - 0.105, a * sa + r * ca - 0.016];
  };
  const skull = (x, y, z) => join(head(...inHead(x, y, z), crying), limb(x, y, z, [0, 1.46, -0.006], [0, 1.60, 0.010 + nod * 0.03], 0.050, 0.044), 0.018) * 0.85;
  const arm = (x, y, z) => {
    let d = 9;
    for (const [shoulder, elbow, wrist, palm] of arms) {
      d = min(d, join(join(limb(x, y, z, shoulder, elbow, 0.053, 0.038), limb(x, y, z, elbow, wrist, 0.040, 0.0225), 0.02), limb(x, y, z, wrist, palm, 0.021, 0.026), 0.018));
      // A short sleeve, caught along the upper arm.
      const t = clamp(((x - shoulder[0]) * (elbow[0] - shoulder[0]) + (y - shoulder[1]) * (elbow[1] - shoulder[1]) + (z - shoulder[2]) * (elbow[2] - shoulder[2])) / ((elbow[0] - shoulder[0]) ** 2 + (elbow[1] - shoulder[1]) ** 2 + (elbow[2] - shoulder[2]) ** 2));
      const sleeve = limb(x, y, z, shoulder, [0, 1, 2].map((k) => mix(shoulder[k], elbow[k], 0.62)), 0.060, 0.062) - 0.005 * sin(t * 40 + x * 60) - 0.006 * sin(atan2(z - 0.05, y - 1.3) * 7);
      d = min(d, max(sleeve, t - 0.60));
    }
    return d * 0.8;
  };
  return { skull, arm };
}
// A point of the head's own frame, where it stands on the neck.
const onHead = (nod, [x, y, z]) => [x, 1.575 + (y + 0.105) * cos(nod) - (z + 0.016) * sin(nod), 0.004 + (y + 0.105) * sin(nod) + (z + 0.016) * cos(nod)];
// Its blind eyes, wide, under lids cut sharp.
const eyes = (nod) => [-1, 1].flatMap((s) => [
  tinted(new THREE.SphereGeometry(0.0138, 9, 6).scale(1.1, 0.86, 1).translate(...onHead(nod, [s * 0.0305, 0.0005, 0.0745])), 1),
  tinted(drawn([[0.0125, -0.003, 0.0835], [0.0215, 0.0095, 0.0890], [0.0335, 0.0115, 0.0865], [0.0475, 0.0015, 0.0730]].map(([x, y, z]) => onHead(nod, [s * x, y, z])), [0.0020, 0.0040, 0.0040, 0.0018], 4, 5), 0.8),
  tinted(drawn([[0.0125, -0.004, 0.0835], [0.0235, -0.0115, 0.0870], [0.0355, -0.0105, 0.0835], [0.0475, 0.0005, 0.0730]].map(([x, y, z]) => onHead(nod, [s * x, y, z])), [0.0016, 0.0030, 0.0030, 0.0014], 4, 5), 0.55),
]);
// The hair as the chisel cannot give it: waved locks drawn back from a parting to the knot, for a head nodded by nod.
function locks(nod) {
  const out = [];
  for (const side of [-1, 1]) for (let k = 0; k < 6; k += 1) {
    const a = 0.10 + k * 0.30;
    const wave = (t) => 0.10 * sin(t * 9 + k * 1.9);
    const points = [[0.050, 0.30], [0.018, 0.62], [-0.030, 0.92], [-0.080, 0.86], [-0.122, 0.40]].map(([z, r], i) => {
      const b = a + wave(i) * (i ? 1 : 0.3);
      const w = i ? r : 0.70;
      const [x, y] = [side * sin(b) * 0.089 * w, 0.036 + 0.18 * (z + 0.02) + cos(b) * 0.095 * w];
      return onHead(nod, [x, y, z - (i ? 0 : 0.010 * k)]);
    });
    out.push(tinted(drawn(points, [0.0050, 0.0150, 0.0165, 0.0140, 0.0080], 4, 5), 0.62 + 0.30 * (k % 2)));
  }
  return out;
}
// A hand's fingers from its palm: each bends at two joints. way runs along the hand, over is out of its back.
function fingers(palm, way, over, side, curl, spread) {
  const W = new THREE.Vector3(...way).normalize();
  const O = new THREE.Vector3(...over);
  O.addScaledVector(W, -O.dot(W)).normalize();
  const A = new THREE.Vector3().crossVectors(W, O).multiplyScalar(side);
  const at = new THREE.Vector3(...palm);
  const out = [];
  [[-0.0245, 0.070], [-0.0085, 0.081], [0.0075, 0.077], [0.0230, 0.062]].forEach(([o, l], k) => {
    const fan = (k - 1.5) * spread;
    const dir = W.clone().addScaledVector(A, fan);
    const p = at.clone().addScaledVector(A, o).addScaledVector(W, 0.018);
    const points = [p.toArray()];
    for (const [f, bend] of [[0.42, 0.25], [0.32, 0.8], [0.26, 1.3]]) points.push(p.addScaledVector(dir, l * f).addScaledVector(O, -l * f * curl * bend).toArray());
    out.push(tinted(drawn(points, [0.0098, 0.0092, 0.0084, 0.0040], 5, 5), 0.78));
  });
  out.push(tinted(new THREE.SphereGeometry(1, 9, 6).applyMatrix4(new THREE.Matrix4().makeBasis(A.clone().multiplyScalar(0.0370), W.clone().multiplyScalar(0.0440), O.clone().multiplyScalar(side * 0.0140)).setPosition(at)), 0.74));
  const t = at.clone().addScaledVector(A, -0.027).addScaledVector(W, -0.012);
  const thumb = [t.toArray()];
  for (const f of [0.026, 0.022]) thumb.push(t.addScaledVector(W, f).addScaledVector(A, -f * 0.55).addScaledVector(O, -f * curl * 0.4).toArray());
  out.push(tinted(drawn(thumb, [0.0118, 0.0098, 0.0052], 5, 3), 0.72));
  return out;
}
// One wing: four rows of feathers hung off a bent arm of bone, folded high behind the shoulder.
function wing(s) {
  const out = [];
  const bend = new THREE.CatmullRomCurve3([[0.060, 1.36, -0.105], [0.115, 1.56, -0.205], [0.215, 1.82, -0.270], [0.315, 1.985, -0.265], [0.420, 1.935, -0.225], [0.480, 1.80, -0.200]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
  out.push(tinted(drawn(bend.getPoints(7).map((p) => p.toArray()), [0.034, 0.036, 0.032, 0.036, 0.030, 0.014], 8, 16, 0.75), 0.9));
  // A feather is a curved blade, its quill raised, its edges notched, its tip round.
  const feather = (at, lean, l, w, out1, k) => {
    const rows = l > 0.7 ? 6 : l > 0.2 ? 5 : 4;
    const [position, uv, color, index] = [[], [], [], []];
    for (let i = 0; i < rows; i += 1) {
      const t = i / (rows - 1);
      const wide = w * (t < 0.72 ? mix(0.62, 1, smooth(0, 0.35, t)) : sqrt(max(0.02, 1 - ((t - 0.72) / 0.285) ** 2)));
      for (let j = 0; j < 5; j += 1) {
        const e = j / 2 - 1;
        const y = -t * l - abs(e) * wide * 0.35 * (t > 0.1 ? 1 : 0);
        const x = e * wide + 0.10 * l * t * t * 0.5;
        const z = -e * e * wide * 0.30 + (j === 2 ? 0.0035 : 0) - 0.06 * l * sin(t * PI) + 0.05 * l * t * t;
        position.push(at.x + s * (x * cos(lean) - y * sin(lean)), at.y + x * sin(lean) + y * cos(lean), at.z + out1 + z);
        uv.push((s * x + l * k) * 9, y * 3.2);
        const v = mix(0.32, 0.90, smooth(0, 0.45, t)) * (j === 2 ? 1 : j === 0 || j === 4 ? 0.74 : 0.92);
        color.push(v, v, v);
      }
    }
    for (let i = 0; i < rows - 1; i += 1) for (let j = 0; j < 4; j += 1) { const a = i * 5 + j; const b = a + 5; index.push(...(s > 0 ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); }
    out.push(made(position, null, uv, color, index));
  };
  for (const [many, from, to, l0, l1, w, z] of [[12, 0.30, 1, 0.92, 1.12, 0.050, -0.030], [10, 0.16, 0.98, 0.56, 0.62, 0.052, -0.012], [10, 0.12, 0.97, 0.30, 0.33, 0.049, 0.006], [10, 0.08, 0.96, 0.155, 0.17, 0.042, 0.022]]) for (let k = 0; k < many; k += 1) {
    const t = mix(from, to, k / (many - 1));
    const p = bend.getPoint(t);
    p.y -= 0.012;
    feather(p, mix(-0.20, 0.075, t) + 0.02 * (hash(k * 3 + many) - 0.5), mix(l0, l1, sin(t * 2.4)) * (0.96 + 0.08 * hash(k * 7 + many)), w, z + 0.0035 * (k % 2), k);
  }
  return out;
}
const flip = ([x, y, z]) => [-x, y, z];
const both = (arm) => [arm, arm.map(flip)];
// The angel: what never moves, and its two poses: hands over its eyes, and not. Each is carved when
// asked for (still is a list of such pieces), so a page can do them one at a time.
export function angel(fine = 1) {
  const g = 0.0340 / fine;
  const still = [
    () => [sculpt(body, [-0.37, -0.01, -0.45], [0.37, 0.80, 0.40], [g, 0.066 / fine, g])],
    () => [sculpt(body, [-0.27, 0.70, -0.27], [0.27, 1.09, 0.25], [g, 0.026 / fine, g])],
    () => [sculpt(body, [-0.24, 1.055, -0.16], [0.24, 1.58, 0.18], [0.0265 / fine, 0.0265 / fine, 0.0265 / fine], 0.05)],
    () => [...wing(1), ...wing(-1)],
  ];
  const weep = [[0.170, 1.412, -0.008], [0.224, 1.222, 0.160], [0.070, 1.500, 0.200], [0.047, 1.560, 0.184]];
  const weeping = pose(0.44, 0, both(weep), false);
  const c = 0.0260 / fine;
  const hidden = () => [sculpt(weeping.skull, [-0.12, 1.50, -0.17], [0.12, 1.83, 0.20], [c, c, c], 0.04), sculpt(weeping.arm, [-0.31, 1.12, -0.09], [0.31, 1.60, 0.26], [c, c * 1.35, c], 0.05), ...locks(0.44), ...[1, -1].flatMap((s) => fingers([s * 0.042, 1.588, 0.172], [-s * 0.10, 0.92, -0.34], [s * 0.16, 0.30, 0.94], s, 0.26, 0.03))];
  const right = [[0.170, 1.412, -0.008], [0.262, 1.250, 0.150], [0.190, 1.395, 0.378], [0.180, 1.425, 0.425]];
  const left = [[-0.170, 1.412, -0.008], [-0.275, 1.215, 0.105], [-0.225, 1.215, 0.350], [-0.215, 1.225, 0.402]];
  const waking = pose(-0.02, 0.0, [right, left], true);
  const h = 0.0162 / fine;
  const shown = () => {
  const made1 = [sculpt(waking.skull, [-0.11, 1.50, -0.18], [0.11, 1.82, 0.14], [h, h, h], 0.035), sculpt(waking.arm, [-0.36, 1.11, -0.09], [0.36, 1.50, 0.47], [c * 1.05, c, c * 1.25], 0.05)];
  made1.push(...eyes(-0.02), ...locks(-0.02), ...fingers([0.178, 1.432, 0.436], [-0.10, 0.62, 0.62], [0.1, 0.72, -0.55], 1, 0.75, 0.15), ...fingers([-0.213, 1.230, 0.414], [0.12, 0.34, 0.86], [-0.05, 0.86, -0.36], -1, 0.75, 0.15));
  // Its teeth, and the dark behind them.
  made1.push(tinted(new THREE.SphereGeometry(1, 10, 6).scale(0.0175, 0.0125, 0.010).translate(0, 1.6085, 0.0855), 0.03));
  for (const [x, y, l, t] of [[0.0095, 1.6185, 0.0125, PI], [-0.0095, 1.6185, 0.0125, PI], [0.004, 1.6195, 0.007, PI], [-0.004, 1.6195, 0.007, PI], [0.0085, 1.5985, 0.010, 0], [-0.0085, 1.5985, 0.010, 0]]) made1.push(tinted(new THREE.ConeGeometry(0.0030, l, 4).rotateX(t).translate(x, y + (t ? -l / 2 + 0.002 : l / 2 - 0.002), 0.100), 1));
  return made1;
  };
  return { still, hidden, shown };
}

///////////////
// The busts
///////////////

// A head and shoulders ends in a clean cut and a turned socle.
const socle = (many = 28) => new THREE.LatheGeometry([[0, 0], [0.098, 0], [0.100, 0.012], [0.092, 0.022], [0.076, 0.030], [0.058, 0.050], [0.052, 0.068], [0.060, 0.080], [0.066, 0.092], [0.050, 0.100], [0, 0.102]].map(([r, y]) => new THREE.Vector2(r, y)), many);

// A bronze of a soldier who had everything taken out of him: a square plain face, handles at the ears.
export function soldier(fine = 1) {
  const f = (x, y, z) => {
    const m = abs(x);
    const jaw = 1 - 0.20 * smooth(0.40, 0.29, y);
    let d = join(block(x / jaw, y, z, 0, 0.405, 0.000, 0.082, 0.112, 0.094, 0.052), egg(x, y, z, 0, 0.455, -0.012, 0.086, 0.088, 0.100), 0.03);
    d = join(d, block(x, y, z, 0, 0.318, 0.062, 0.046, 0.026, 0.026, 0.014), 0.018);
    // The brow, the eyes sunk under it, the slot below.
    d = join(d, limb(m, y, z, [0, 0.447, 0.092], [0.066, 0.440, 0.074], 0.0085, 0.0075), 0.010);
    
    d = join(d, limb(m, y, z, [0.074, 0.408, -0.004], [0.098, 0.408, -0.004], 0.030, 0.026), 0.006);
    // The neck, ringed; the breast, plated, a round plate set in its middle.
    d = join(d, hypot(x, z + 0.012) - 0.054 + max(0, y - 0.30) * 6 + max(0, 0.18 - y) * 6, 0.006);
    let chest = block(x, y, z, 0, 0.165, -0.012, 0.205 - 0.25 * max(0, y - 0.17), 0.072, 0.086, 0.045);
    chest = join(chest, egg(m, y, z, 0.165, 0.190, -0.012, 0.062, 0.048, 0.062), 0.03);
    chest = max(chest, 0.095 + 0.7 * x * x - y);
    return min(d, chest) * 0.8;
  };
  const [c, b] = [0.0208 / fine, 0.0290 / fine];
  const out = [sculpt(f, [-0.12, 0.285, -0.13], [0.12, 0.57, 0.12], [c, c, c], 0.045), sculpt(f, [-0.25, 0.07, -0.13], [0.25, 0.31, 0.12], [b, b * 0.75, b], 0.045), tinted(socle(), 0.9)];
  for (const s of [-1, 1]) out.push(tinted(drawn([[s * 0.096, 0.408, -0.004], [s * 0.128, 0.409, -0.004], [s * 0.141, 0.424, -0.004], [s * 0.142, 0.47, -0.004], [s * 0.138, 0.528, -0.004], [s * 0.118, 0.547, -0.004], [s * 0.070, 0.553, -0.004], [s * 0.034, 0.548, -0.004], [s * 0.016, 0.530, -0.004]], [0.0125], 7, 15), 1));
  // What is too fine for the chisel: rings round the eyes, a tear under each, the lips of the slot, the seams, the plate on the breast, the rings of the neck.
  const ringed = (r, w, at, turn = 0) => tinted(new THREE.TorusGeometry(r, w, 4, 18).rotateX(turn).translate(...at), 1);
  for (const s of [-1, 1]) {
    out.push(ringed(0.0205, 0.0042, [s * 0.034, 0.415, 0.0915]), tinted(new THREE.TorusGeometry(0.0265, 0.0040, 4, 16).rotateY(PI / 2).translate(s * 0.102, 0.408, -0.004), 1));
    out.push(tinted(drawn([[s * 0.078, 0.452, 0.062], [s * 0.074, 0.40, 0.071], [s * 0.060, 0.352, 0.079], [s * 0.044, 0.318, 0.086]], [0.0030], 4, 8), 1));
    out.push(tinted(drawn([[s * 0.072, 0.236, 0.030], [s * 0.094, 0.200, 0.066], [s * 0.104, 0.160, 0.074], [s * 0.096, 0.116, 0.064]], [0.0034], 4, 8), 1));
  }
  for (const y of [0.350, 0.333]) out.push(tinted(drawn([[-0.044, y, 0.0855], [0, y, 0.0975], [0.044, y, 0.0855]], [0.0030], 5, 6), 1));
  out.push(ringed(0.040, 0.0042, [0, 0.162, 0.0745]), ringed(0.024, 0.0026, [0, 0.162, 0.0755]));
  for (let k = 0; k < 4; k += 1) out.push(tinted(new THREE.CylinderGeometry(0.0585, 0.0585, 0.008, 18, 1, true).translate(0, 0.250 + k * 0.015, -0.012), 1));
  const lamp = tinted(new THREE.CylinderGeometry(0.017, 0.021, 0.018, 18).rotateX(PI / 2).translate(0, 0.490, 0.083), 1);
  const pits = [...[-1, 1].flatMap((s) => [tinted(new THREE.SphereGeometry(0.0180, 16, 8).scale(1, 1, 0.45).translate(s * 0.034, 0.415, 0.0865), 1), tinted(new THREE.SphereGeometry(0.0062, 10, 6).scale(1, 1, 0.5).translate(s * 0.0555, 0.392, 0.0850), 1)]), tinted(drawn([[-0.043, 0.3415, 0.0850], [0, 0.3415, 0.0960], [0.043, 0.3415, 0.0850]], [0.0072], 6, 6), 1)];
  return { bronze: out, lamp, pits };
}

// A maker's model, a forearm high, of something with one eye that cannot climb stairs, or so they said.
export function model() {
  const [body1, gold, dark] = [[], [], []];
  const wedge = (y0, y1, r0, r1) => {                 // eleven flat faces, the front one broad
    const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false, PI / 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const t = p.getY(i) + 0.5; const r = mix(r0, r1, t); p.setXYZ(i, p.getX(i) * r * 0.86, mix(y0, y1, t), p.getZ(i) * r * 1.0 + (p.getZ(i) > 0 ? (1 - t) * 0.018 : 0)); }
    g.computeVertexNormals();
    return g.toNonIndexed();
  };
  const flat = (g) => { g.computeVertexNormals(); return g; };
  dark.push(flat(wedge(0, 0.022, 0.118, 0.116)));
  body1.push(flat(wedge(0.022, 0.205, 0.108, 0.070)));
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 12; k += 1) {
    const t = (r + 0.55) / 4;
    const a = (k / 12) * TAU + PI / 12 + PI / 12;
    const R = mix(0.108, 0.070, t) * 0.965;
    gold.push(new THREE.SphereGeometry(0.0125 - r * 0.0007, 7, 2, 0, TAU, 0, PI * 0.52).rotateX(PI / 2).rotateY(a).translate(sin(a) * R * 0.86, mix(0.022, 0.205, t), cos(a) * R + (cos(a) > 0 ? (1 - t) * 0.018 * cos(a) : 0)));
  }
  body1.push(new THREE.LatheGeometry([[0.071, 0.205], [0.074, 0.212], [0.071, 0.262], [0.064, 0.272], [0.050, 0.276]].map(([r, y]) => new THREE.Vector2(r, y)), 22));
  for (let k = 0; k < 20; k += 1) { const a = (k / 20) * TAU; gold.push(new THREE.CylinderGeometry(0.005, 0.005, 0.044, 4, 1, true).translate(0, 0.238, 0.0735).rotateY(a)); }
  gold.push(new THREE.TorusGeometry(0.073, 0.0035, 4, 22).rotateX(PI / 2).translate(0, 0.212, 0));
  dark.push(new THREE.CylinderGeometry(0.044, 0.048, 0.044, 24).translate(0, 0.296, 0));
  for (const y of [0.284, 0.298, 0.312]) gold.push(new THREE.CylinderGeometry(0.056, 0.058, 0.0045, 18).translate(0, y, 0));
  body1.push(new THREE.LatheGeometry([[0.055, 0.318], [0.056, 0.326], [0.052, 0.344], [0.040, 0.360], [0.022, 0.370], [0, 0.373]].map(([r, y]) => new THREE.Vector2(r, y)), 22));
  for (const s of [-1, 1]) gold.push(new THREE.CylinderGeometry(0.0065, 0.0075, 0.022, 10).rotateZ(-s * 0.8).translate(s * 0.043, 0.365, 0));
  const up = -0.16;
  gold.push(new THREE.CylinderGeometry(0.0035, 0.0035, 0.085, 8).rotateX(PI / 2 + up).translate(0, 0.350, 0.085));
  for (const [z, r] of [[0.085, 0.012], [0.094, 0.0105], [0.103, 0.009]]) gold.push(new THREE.CylinderGeometry(r, r, 0.002, 10).rotateX(PI / 2 + up).translate(0, 0.350 + (z - 0.085) * 0.16, z));
  dark.push(new THREE.SphereGeometry(0.0115, 14, 10).translate(0, 0.3565, 0.128));
  for (const s of [-1, 1]) {
    gold.push(new THREE.SphereGeometry(0.0125, 8, 6).translate(s * 0.026, 0.226, 0.070));
    gold.push(new THREE.CylinderGeometry(0.0034, 0.0034, 0.075, 8).rotateX(PI / 2 - 0.05).translate(s * 0.026, 0.224, 0.108));
  }
  dark.push(new THREE.SphereGeometry(0.0145, 12, 6, 0, TAU, 0, PI / 2).rotateX(-PI / 2).translate(0.026, 0.222, 0.146));
  for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; gold.push(new THREE.CylinderGeometry(0.0009, 0.0009, 0.045, 4).rotateX(PI / 2).translate(-0.026 + cos(a) * 0.0065, 0.2225 + sin(a) * 0.0065, 0.126)); }
  return { body: body1, gold, dark };
}
