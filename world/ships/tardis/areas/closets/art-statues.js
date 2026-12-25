// The art gallery's sculpture (art.js). Each figure is given as how far a point stands from its skin,
// smooth where cloth, flesh or bronze runs together, and carved out of a block by sculpt(): a mesh
// whose shade lies in its own hollows (its corners' tint). Fingers, feathers and wires, too fine for
// the chisel, are added as shapes of their own. Metres; each stands on y = 0 and faces +z.
import { THREE } from './kit.js';
import { TAU, hash } from '../../kit.js';

const { abs, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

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
