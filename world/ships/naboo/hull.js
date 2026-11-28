
// The Royal Starship's chrome skin and folding exterior fittings. +z is forward, +x is port and
// the feet land at y = 0. The ramp and the porch use the same tread and hinge dimensions.
import { THREE, basic, cyl, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { mirror, liveSurroundings, HULL, TONE, GLOWS, bin, quad, rod, mesh, roundel, nozzleFace, cube, soften } from './kit.js';
import { KEEL, SPINE, CHINE, HALF, DOME, POD, FEET, SERVICE_LIFT } from './lines.js';

export const HOLE = [1.0, 6.6];                     // the ramp's opening in the belly, aft and fore
export const RAMP = HOLE[1] - HOLE[0];              // the ramp's length
export const RAMP_HALF = 0.95;                      // half the ramp's width, its slab
export const TREAD_HALF = 0.75;                     // half the width of its dark tread, between the lit side bands
const HOLE_HALF = 0.96;                             // half the opening's width in the belly
const HOUSING = 1.12;                                // half the width of the shallow housing the ramp hangs in

///////////////
// The lines
///////////////

// A smooth curve through stations [z, value] that never overshoots them.
function curve(stations) {
  const sorted = stations.slice().sort((a, b) => a[0] - b[0]);
  const xs = sorted.map((s) => s[0]);
  const ys = sorted.map((s) => s[1]);
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((x, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    return (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x) => {
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const h = xs[k + 1] - xs[k];
    const t = Math.min(1, Math.max(0, (x - xs[k]) / h));
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}


const keel = curve(KEEL);
const chine = curve(CHINE);
const spine = curve([
  ...SPINE.filter(([z]) => z <= 6.3),
  [13.9, 2.28], [13.65, 2.36], [12.0, 2.53], [9.0, 2.83],
]);
const span = curve([
  ...HALF.filter(([z]) => z <= 10 && z >= 0),
  [13.9, 0], [13.86, 0.09], [13.72, 0.24], [13.42, 0.43], [12.65, 0.74], [11.5, 1.13],
  [-1.35, 3.08], [-2.45, 3.58], [-3.44, 4.48], [-4.19, 5.02], [-5.02, 5.13],
  [-5.73, 5.02], [-6.23, 4.7], [-6.58, 4.15], [-6.94, 3.14],
  [-7.33, 2.22], [-7.82, 1.33], [-8.24, 0.54], [-8.4, 0],
]);
const BULGES = [
  { x: 0.64, z: -1.55, across: 0.88, along: 1.53, depth: 0.24 },
  { x: -0.57, z: -3.42, across: 0.76, along: 1.32, depth: 0.21 },
];
const NOSE = KEEL[0][0];
const TAIL = KEEL.at(-1)[0];
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

export const belly = (z) => keel(z);
export const roof = (z) => spine(z);
export const width = (z) => Math.max(0, span(z));

function domeAt(x, z) {
  const run = z > DOME.crest ? DOME.from - DOME.crest : DOME.crest - DOME.to;
  const axial = Math.cos(Math.PI / 2 * clamp(Math.abs(z - DOME.crest) / run));
  const cross = Math.max(0, 1 - (x / DOME.half) ** 2);
  return DOME.rise * axial ** 1.75 * cross ** 1.45;
}

// A smooth transverse section carries the full width from the chine to the pod. The central
// thickness falls away before the wing's outboard fillet rises into the nacelle.
function section(x, z, face) {
  const w = width(z);
  const across = Math.abs(x);
  const u = clamp(across / Math.max(w, 1e-6));
  const wing = smooth((w - 2.95) / 1.5);
  const neck = wing * smooth((across - 3.55) / 1.4);
  const inner = (1 - u ** 2) ** (face > 0 ? 0.87 : 0.68);
  const faired = (1 - smooth(across / 4.15)) ** 0.78;
  const height = face > 0 ? spine(z) : keel(z) - 0.22 * smooth((1 - z) / 3) * smooth((z + 8.4) / 2.4);
  const edge = chine(z);
  return edge + (height - edge) * (inner * (1 - wing) + faired * wing)
    + neck * (POD.y - edge) + face * wing * Math.sin(Math.PI * u) * 0.06;
}

export function over(x, z) {
  return section(x, z, 1) + domeAt(x, z);
}
export function under(x, z) {
  const fairings = BULGES.reduce((sum, b) => {
    const d = Math.hypot((x - b.x) / b.across, (z - b.z) / b.along);
    return sum + b.depth * Math.cos(Math.PI * clamp(d) / 2) ** 2;
  }, 0);
  return section(x, z, -1) - fairings;
}

// The ramp: its hinge at the opening's aft edge, its tread's plane 0.1 m inside the belly there; the
// turn that sets its foot on the deck, where that foot lands, and the height of its tread along z
// once it is down.
export const HINGE_Y = belly(HOLE[0]) + 0.1;
export const DOWN = Math.asin((HINGE_Y - 0.1) / RAMP);
export const FOOT = HOLE[0] + RAMP * Math.cos(DOWN);
export const tread = (z) => HINGE_Y - (z - HOLE[0]) * Math.tan(DOWN);
// The turn of the ramp's hinge with the doors `ajar` open, 0 shut to 1 down.
export const rampTurn = (ajar) => DOWN * Math.min(1, Math.max(0, ajar));
const SLAB = 0.12;                                  // the slab's thickness under its tread
export const FLUSH = HINGE_Y - SLAB;                // the housing's flat underside, flush with the shut slab
export const HOUSING_HALF = HOUSING;

// Where the pilot sits in the hull, the view before anyone is aboard: under the bridge dome, behind
// its five panes. plan.js places the helm in the room on its own.
export const SEAT = {
  eye: [0.45, 3.02, -0.1],
  look: [0.45, 2.9, 20.0],
  light: { color: '#FFE6C4', intensity: 1 },
};

///////////////
// The ramp's face
///////////////

// Round white lamps along both lit side bands of the ramp, metres from its head (frames 15, 16).
export const RAMP_LAMPS = { across: 0.85, along: [0.55, 1.65, 2.75, 3.85, 4.95], r: 0.055 };
const PEAK = 1.9;                                   // how far from the head the stripes end in their points
const SPREAD = 2.7;                                 // where the chevrons' edges reach the side bands

// The ramp's tread seen from above, its head at the top of the canvas and its foot at the bottom,
// across the slab's full width (frames 16, 17): pale grey side bands where the lamps sit, the dark
// tread between them; near the head the side bands step in on a slanting edge to a narrow dark run,
// and the two pale stripes that run up the tread from its foot end in points against those edges,
// the chevron that makes an A of them. Seams across it every metre or so. hull.js paints the slab
// with it and ramp.js the room's tread, so the two read as one ramp through the doorway.
export function rampPaint(pen, w, h) {
  const X = (x) => ((x + RAMP_HALF) / (2 * RAMP_HALF)) * w;
  const Y = (d) => (d / RAMP) * h;
  const shape = (points, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, d], i) => (i ? pen.lineTo(X(x), Y(d)) : pen.moveTo(X(x), Y(d))));
    pen.closePath();
    pen.fill();
  };
  const line = (from, to, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(X(from[0]), Y(from[1]));
    pen.lineTo(X(to[0]), Y(to[1]));
    pen.stroke();
  };
  pen.fillStyle = '#62666C';
  pen.fillRect(0, 0, w, h);
  const N = 0.3;
  const C = TREAD_HALF;
  shape([[-N, 0], [N, 0], [N, PEAK], [C, SPREAD], [C, RAMP], [-C, RAMP], [-C, SPREAD], [-N, PEAK]], '#36393E');
  // The panels of the tread and the bands, seamed across.
  for (let d = 0.95; d < RAMP; d += 0.95) line([-RAMP_HALF, d], [RAMP_HALF, d], 'rgba(20, 22, 26, 0.55)', 2);
  for (const s of [-1, 1]) {
    line([s * C, SPREAD], [s * C, RAMP], 'rgba(20, 22, 26, 0.7)', 3);
    line([s * (RAMP_HALF - 0.02), 0], [s * (RAMP_HALF - 0.02), RAMP], 'rgba(20, 22, 26, 0.6)', 3);
    // The slanting edge where the side band steps in, caught pale, and the stripe up to it.
    line([s * N, PEAK], [s * C, SPREAD], '#B9BBBA', 3);
    line([s * N, 0], [s * N, PEAK], 'rgba(20, 22, 26, 0.7)', 3);
    shape([[0, PEAK - 0.32], [s * 0.11, PEAK + 0.12], [s * 0.33, RAMP - 0.18], [s * 0.23, RAMP - 0.18], [0, PEAK + 0.02]], TONE.stripe);
    // The narrow dark run up to the head, two fine lines down it.
    line([s * 0.1, 0], [s * 0.1, PEAK + 0.2], 'rgba(150, 154, 160, 0.45)', 2);
  }
  // The rolled lip across the foot.
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, Y(RAMP - 0.1), w, Y(0.1));
}

// The ramp's tread, painted as rampPaint and faintly lit by its own picture, so its stripes and
// side bands still read in the shade under the belly, as the bay's light shows them (frames 16, 17).
export function treadMaterial() {
  const picture = canvasTex(256, 768, rampPaint);
  picture.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: picture, emissive: '#FFFFFF', emissiveMap: picture, emissiveIntensity: 0.32, roughness: 0.6, metalness: 0.2 });
}

///////////////
// Surfaces
///////////////

// A surface from a grid of points, rows along the hull and columns across it, its faces turned
// toward `out` (a direction, at the grid's middle). `skip(i, j)` leaves out the patch after row i,
// column j.

// The columns go from -x to +x, the rows from the nose aft. Omit the cells over a real opening.
function sheet(parent, name, rows, material, face, skip = () => false) {
  const n = rows[0].length;
  const order = [];
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      if (skip(i, j)) continue;
      const a = i * n + j;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if (rows[i][j][0] !== rows[i][j + 1][0]) order.push(...(face > 0 ? [a, b, c] : [a, c, b]));
      if (rows[i + 1][j][0] !== rows[i + 1][j + 1][0]) order.push(...(face > 0 ? [b, d, c] : [b, c, d]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  made.castShadow = true;
  made.receiveShadow = true;
  parent.add(made);
  return made;
}

// A flush oval following the skin. face is 1 on the crown and -1 on the belly.
function decal(into, skin, x, z, hx, hz, lift, face, n = 14) {
  const at = (px, pz) => [px, skin(px, pz) + face * lift, pz];
  const c = at(x, z);
  const rim = Array.from({ length: n }, (_, k) => {
    const a = k * Math.PI * 2 / n;
    return at(x + hx * Math.cos(a), z + hz * Math.sin(a));
  });
  for (let k = 0; k < rim.length; k += 1) {
    const [p, q] = [rim[k], rim[(k + 1) % rim.length]];
    const corners = [c, p, q];
    const e = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const f = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
    const ny = e[2] * f[0] - e[0] * f[2];
    for (const at3 of ny * face >= 0 ? corners : [c, q, p]) {
      into.position.push(...at3);
      const [px, , pz] = at3;
      const dx = (skin(px - 0.005, pz) - skin(px + 0.005, pz)) / 0.01;
      const dz = (skin(px, pz - 0.005) - skin(px, pz + 0.005)) / 0.01;
      const length = Math.hypot(dx, 1, dz);
      into.normal.push(face * dx / length, face / length, face * dz / length);
      into.uv.push(0, 0);
    }
  }
}

// A thin line laid on the skin, a strip `wide` across, from [x, z] to [x, z].
function seam(into, skin, from, to, wide, lift, face = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.6));
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const l = Math.hypot(dx, dz) || 1;
  const [nx, nz] = [(-dz / l) * (wide / 2), (dx / l) * (wide / 2)];
  for (let i = 0; i < steps; i += 1) {
    const [x0, z0] = [from[0] + (dx * i) / steps, from[1] + (dz * i) / steps];
    const [x1, z1] = [from[0] + (dx * (i + 1)) / steps, from[1] + (dz * (i + 1)) / steps];
    const p = (x, z) => [x, skin(x, z) + face * lift, z];
    quad(into, [p(x0 - nx, z0 - nz), p(x0 + nx, z0 + nz), p(x1 + nx, z1 + nz), p(x1 - nx, z1 - nz)], [0, face, 0]);
  }
}

///////////////
// The body
///////////////


// TARGET_FITTINGS.astromech places the lane at x = -5.82 / 1.5, with the round shaft
// centered at z = -8.83 / 1.5. Coordinates here are hull metres.
const SLOT = { outer: -4.39, inner: -3.25, fore: -3.76, aft: -6.45 };
const RIM = 0.055;

function stations(marked) {
  const list = [];
  for (let z = NOSE; z > TAIL;) {
    list.push(z);
    z -= z > 13.3 ? 0.12 : z > 11 ? 0.32 : z > 2.7 ? 0.7 : z > -2.9 ? 0.29 : z > -6.45 ? 0.38 : 0.33;
  }
  return [...marked, ...list.filter((z) => marked.every((at) => Math.abs(z - at) > 0.045))].sort((a, b) => b - a);
}

const between = (a, b, count) => Array.from({ length: count }, (_, i) => a + (b - a) * (i / count));

function crownColumns(w) {
  const outer = Math.max(SLOT.outer, -0.95 * w);
  const inner = Math.max(SLOT.inner, -0.78 * w);
  return [...between(-w, outer, 2), outer, inner, ...between(inner, w, 20).slice(1), w];
}

function bellyColumns(w) {
  const ramp = Math.min(HOLE_HALF, w * 0.65);
  const right = [0, ramp / 2, ...between(ramp, w, 8), w];
  return [...right.slice(1).reverse().map((x) => -x), ...right];
}

function skin(g, chrome) {
  const zs = stations([TAIL, ...HOLE, SLOT.fore, SLOT.aft]);
  const rows = (columns, y) => zs.map((z) => columns(width(z)).map((x) => [x, y(x, z), z]));
  const inSpan = (i, fore, aft) => zs[i] <= fore && zs[i + 1] >= aft;
  const top = sheet(g, 'naboo-upper-skin', rows(crownColumns, over), chrome, 1,
    (i, j) => j === 2 && inSpan(i, SLOT.fore, SLOT.aft));
  const centre = Math.floor(bellyColumns(1).length / 2);
  const opening = (i, j) => j >= centre - 2 && j < centre + 2 && inSpan(i, HOLE[1], HOLE[0]);
  const underside = rows(bellyColumns, under);
  sheet(g, 'naboo-lower-skin', underside, chrome, -1, opening);
  const closed = sheet(g, 'naboo-closed-ramp-skin', underside, chrome, -1, (i, j) => !opening(i, j));
  return { top, closed, slotRows: zs.filter((z) => z <= SLOT.fore && z >= SLOT.aft) };
}

function trough(g, mats, zs) {
  const rim = bin();
  const wall = bin();
  const floor = bin();
  const hardware = bin();
  const bevel = bin();
  const lift = bin();
  const lamps = bin();
  const { x, z: liftZ, radius, deck: low } = SERVICE_LIFT;
  const border = (px, pz) => [px, over(px, pz), pz];
  for (const side of [-1, 1]) {
    const edge = side < 0 ? SLOT.outer : SLOT.inner;
    const upper = (z) => border(edge, z);
    const insideZ = (z) => Math.min(SLOT.fore - RIM, Math.max(SLOT.aft + RIM, z));
    const sill = (z) => [edge - side * RIM, Math.max(low + 0.055, over(edge, z) - 0.07), insideZ(z)];
    const foot = (z) => [edge - side * RIM, low, insideZ(z)];
    for (let i = 0; i < zs.length - 1; i += 1) {
      const [a, b] = [zs[i], zs[i + 1]];
      quad(rim, [upper(a), upper(b), sill(b), sill(a)], [-side, 1, 0]);
      quad(wall, [sill(a), sill(b), foot(b), foot(a)], [-side, 0, 0]);
    }
    rod(hardware, [edge - side * 0.073, low + 0.095, SLOT.aft + 0.14],
      [edge - side * 0.073, low + 0.095, SLOT.fore - 0.12], 0.018, 8);
  }
  for (const side of [-1, 1]) {
    const z = side < 0 ? SLOT.aft : SLOT.fore;
    const a = border(SLOT.outer, z);
    const b = border(SLOT.inner, z);
    const c = [SLOT.inner - RIM, b[1] - 0.07, z - side * RIM];
    const d = [SLOT.outer + RIM, a[1] - 0.07, z - side * RIM];
    quad(rim, [a, b, c, d], [0, 1, -side]);
    quad(wall, [d, c, [c[0], low, c[2]], [d[0], low, d[2]]], [0, 0, -side]);
  }
  const [a, b] = [SLOT.outer + RIM, SLOT.inner - RIM];
  const outline = [[a, SLOT.fore - RIM], [a, SLOT.aft + RIM], [b, SLOT.aft + RIM], [b, SLOT.fore - RIM]];
  const ring = Array.from({ length: 24 }, (_, i) => {
    const t = i * Math.PI / 12;
    return [x + Math.cos(t) * radius, liftZ + Math.sin(t) * radius];
  });
  const vectors = (points) => points.map(([px, pz]) => new THREE.Vector2(px, pz));
  const points = [...outline, ...ring];
  for (const triangle of THREE.ShapeUtils.triangulateShape(vectors(outline), [vectors(ring)])) {
    for (const index of triangle.reverse()) {
      const [px, pz] = points[index];
      floor.position.push(px, low, pz);
      floor.normal.push(0, 1, 0);
      floor.uv.push(0, 0);
    }
  }
  for (const [i, p] of ring.entries()) {
    const q = ring[(i + 1) % ring.length];
    quad(wall, [[p[0], low, p[1]], [q[0], low, q[1]], [q[0], HINGE_Y, q[1]], [p[0], HINGE_Y, p[1]]],
      [x - (p[0] + q[0]) / 2, 0, liftZ - (p[1] + q[1]) / 2]);
  }
  roundel(lift, [0, 0.002, 0], [0, 1, 0], radius - 0.012, 24);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) cube(bevel, 0.15, 0.025, 0.045, x + side * 0.24, low + 0.014, -4.47 - i * 0.21);
  }
  cube(hardware, 0.54, 0.19, 0.14, x, low + 0.105, SLOT.fore - 0.12);
  for (let i = 0; i < 6; i += 1) {
    const cx = x - 0.185 + i * 0.074;
    cube(bevel, 0.051, 0.092, 0.024, cx, low + 0.117, SLOT.fore - 0.202);
    if (i % 2 === 0) roundel(lamps, [cx, low + 0.139, SLOT.fore - 0.216], [0, 0, -1], 0.011, 8);
  }
  cube(bevel, 0.38, 0.019, 0.025, x, low + 0.21, SLOT.fore - 0.155);
  for (const side of [-1, 1]) {
    const rail = x + side * 0.33;
    rod(bevel, [rail, low + 0.136, SLOT.aft + 0.17], [rail, low + 0.136, SLOT.fore - 0.16], 0.011, 8);
    for (const z of [-4.7, -5.34, -5.58]) {
      cube(hardware, 0.055, 0.085, 0.083, rail, low + 0.116, z, ['-v']);
    }
  }
  for (const v of [0, 1, 2]) {
    const z = SLOT.fore - 0.48 - v * 0.28;
    cube(hardware, 0.52, 0.035, 0.15, x, low + 0.016, z);
    rod(bevel, [x - 0.19, low + 0.045, z - 0.02], [x + 0.19, low + 0.045, z - 0.02], 0.019, 6);
    roundel(lamps, [x - 0.18, low + 0.040, z + 0.033], [0, 1, 0], 0.015, 8);
  }
  mesh(g, rim, mats.chrome, 'naboo-trench-rim');
  mesh(g, wall, mats.fitting, 'naboo-trench-reveal');
  mesh(g, floor, mats.recess, 'naboo-trench-bed');
  mesh(g, hardware, mats.edge, 'naboo-trench-hardware');
  mesh(g, bevel, mats.fitting, 'naboo-trench-treads');
  const platform = mesh(g, lift, mats.fitting, 'naboo-trench-platform');
  platform.position.set(x, HINGE_Y, liftZ);
  mesh(g, lamps, mats.serviceLamp, 'naboo-trench-indicators');
  return platform;
}

///////////////
// The engine pods
///////////////


const CONE = -1.54;
const STERN = -8.54;
const SPIKE_TIP = POD.spike[1];
const ROUND = 24;
const POD_PROFILE = [
  [-0.16, 0], [-0.21, 0.21], [-0.43, 0.46], [-0.82, 0.72], [CONE, 0.94], [-2.28, 1.035], [-3.18, 1.075],
  [-4.15, 0.98], [-5.18, 0.86], [-6.15, 0.68], [-7.26, 0.47], [-8.06, 0.33], [STERN, 0.29],
];
const pod = curve(POD_PROFILE);

// The centre cone, deep bulb and narrowing rear fairing share one cut profile.
function lathe(parent, name, x, y, zs, radius, material) {
  const outline = zs.map((z) => new THREE.Vector2(Math.max(0, radius(z)), z));
  const geometry = new THREE.LatheGeometry(outline, ROUND);
  geometry.rotateX(Math.PI / 2);
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  made.position.set(x, y, 0);
  made.castShadow = true;
  made.receiveShadow = true;
  parent.add(made);
  return made;
}

const IDLE = new THREE.Color('#FFD3E6');            // the stern points' pink-white glow, landed (frame 03)
const CORE = new THREE.Color('#5C86FF');            // the blue of the burning disc over the stern, in flight (frame 12)
const HOT = new THREE.Color('#3165FF');             // the two blue rings in flight (frames 14, 15)
const WASH = '#A77BFF';                             // the repulsors' violet wash, lifting and landing (frame 01)


function pods(g, mats) {
  const burns = [];
  const bulb = [...POD_PROFILE.map(([z]) => z), ...between(CONE, STERN, 7).slice(1)]
    .sort((a, b) => a - b).filter((z, i, zs) => i === 0 || z - zs[i - 1] > 0.035);
  for (const side of [-1, 1]) {
    const [x, y] = [side * POD.x, POD.y];
    lathe(g, 'naboo-nacelle', x, y, bulb, pod, mats.chrome);
    for (const z of [CONE, -7.35]) {
      lathe(g, 'naboo-nacelle-seam', x, y, [z - 0.012, z + 0.012], (p) => pod(p) + 0.006, mats.seam);
    }
    const collar = (z) => z < STERN - 0.09 ? 0.26 : 0.299;
    lathe(g, 'naboo-nozzle-rim', x, y, [STERN - 0.12, STERN - 0.075, STERN + 0.035], collar, mats.fitting);
    const nozzle = new THREE.MeshBasicMaterial({ color: IDLE.clone(), toneMapped: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.252, ROUND), nozzle);
    disc.name = 'naboo-nozzle';
    disc.position.set(x, y, STERN - 0.112);
    disc.rotation.y = Math.PI;
    g.add(disc);
    const spike = cyl(g, 0.11, 0.004, STERN - SPIKE_TIP, mats.chrome, x, y, (STERN + SPIKE_TIP) / 2, 12, false);
    spike.name = 'naboo-drive-spike';
    spike.rotation.x = Math.PI / 2;
    const face = new THREE.MeshBasicMaterial({ color: IDLE.clone(), toneMapped: false });
    const tip = new THREE.Mesh(new THREE.RingGeometry(0.106, 0.141, 18), face);
    tip.name = 'naboo-igniter';
    tip.position.set(x, y, STERN - 0.14);
    tip.rotation.y = Math.PI;
    g.add(tip);
    const halo = glow(g, '#FFFFFF', 1, x, y, STERN - 0.27, 0);
    const core = glow(g, '#FFFFFF', 1, x, y, STERN - 0.12, 0);
    const flare = glow(g, '#FFFFFF', 1, x, y, STERN - 0.22, 0);
    halo.material.color.copy(IDLE);
    core.material.color.copy(CORE);
    const astern = new THREE.Vector3();
    const axis = new THREE.Vector3();
    flare.onBeforeRender = (renderer, scene, camera) => {
      flare.getWorldPosition(astern);
      astern.subVectors(camera.position, astern).normalize();
      axis.set(0, 0, -1).transformDirection(g.matrixWorld);
      flare.material.opacity = (flare.userData.burning ?? 0) * smooth((astern.dot(axis) - 0.88) / 0.11);
    };
    burns.push({ face, tip, halo, core, flare, nozzle });
  }
  return burns;
}

///////////////
// The belly, and what is set in the skin
///////////////


function skinWork(g, mats) {
  const lamp = bin();
  const bezel = bin();
  const seams = bin();
  const glass = bin();
  for (const [x, z] of [[0.9, -0.45], [-0.9, -0.45], [1.27, -2.6], [-1.27, -2.6], [1.52, -4.64], [-1.52, -4.64]]) {
    decal(bezel, under, x, z, 0.118, 0.118, 0.017, -1);
    decal(lamp, under, x, z, 0.105, 0.105, 0.022, -1);
    glow(g, '#E2E7FF', 0.31, x, under(x, z) - 0.044, z, 0.34);
  }
  for (const side of [-1, 1]) {
    const x = side * 1.48;
    decal(bezel, over, x, 6.25, 0.095, 0.255, 0.016, 1, 18);
    decal(glass, over, x, 6.25, 0.067, 0.209, 0.022, 1, 18);
  }
  const perimeter = [
    [-0.37, 11.76], [-0.46, 11.62], [-0.81, 8.12], [-0.81, 7.82], [-0.71, 7.66],
    [0.71, 7.66], [0.81, 7.82], [0.81, 8.12], [0.46, 11.62], [0.37, 11.76],
  ];
  for (let i = 0; i < perimeter.length; i += 1) {
    seam(seams, over, perimeter[i], perimeter[(i + 1) % perimeter.length], 0.018, 0.01);
  }
  for (const side of [-1, 1]) {
    const run = [[0.34, 0.66], [0.56, -0.45], [1.14, -2.12], [1.64, -3.57], [1.71, -4.6], [1.52, -5.46], [0.96, -6.32]];
    for (let i = 0; i < run.length - 1; i += 1) {
      const [ax, az] = run[i];
      const [bx, bz] = run[i + 1];
      seam(seams, under, [side * ax, az], [side * bx, bz], 0.013, 0.019, -1);
    }
  }
  mesh(g, lamp, mats.lamp, 'naboo-belly-lamps');
  mesh(g, bezel, mats.fitting, 'naboo-flush-rims');
  mesh(g, seams, mats.seam, 'naboo-hull-panel-seams');
  mesh(g, glass, mats.port, 'naboo-flank-ports');
}

// Place five smoked trapezoids over the curved forward dome. Their lower and upper edges follow
// the crown's falloff towards the wings, with the hull chrome visible between them.
function panes(g, glass) {
  const zAt = (x, h) => {
    let lo = DOME.crest;
    let hi = DOME.from + 0.15;
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      if (over(x, mid) > h) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  for (let i = -2; i <= 2; i += 1) {
    const c = i * 0.62;
    const rows = [];
    for (let v = 0; v <= 8; v += 1) {
      const t = v / 8;
      const row = [];
      for (let u = 0; u <= 6; u += 1) {
        const x = c - i * 0.038 * t + (u / 6 - 0.5) * (0.5 - 0.105 * t);
        const h = over(x, DOME.crest) - 0.125 - 0.365 * (1 - t);
        const z = zAt(x, h);
        row.push([x, over(x, z) + 0.017, z + 0.02]);
      }
      rows.push(row);
    }
    sheet(g, 'naboo-dome-pane', rows, glass, 1);
  }
}

///////////////
// The landing gear
///////////////

// A flat, tapering blade from a to b: `w0` wide at a and `w1` at b across the leg's own plane (the
// plane through it and `side`), `t` thick along `side`.
function blade(into, a, b, w0, w1, t, side = [1, 0, 0]) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const across = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
  const l = Math.hypot(...across) || 1;
  const u = across.map((v) => v / l);
  const at = (p, w, k, j) => [0, 1, 2].map((i) => p[i] + u[i] * (w / 2) * k + side[i] * (t / 2) * j);
  const c = [[a, w0], [b, w1]].flatMap(([p, w]) => [at(p, w, -1, -1), at(p, w, 1, -1), at(p, w, 1, 1), at(p, w, -1, 1)]);
  const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 3, 2, 1], [4, 5, 6, 7]];
  const mid = [0, 1, 2].map((i) => (a[i] + b[i]) / 2);
  for (const f of faces) {
    const corners = f.map((k) => c[k]);
    const centre = [0, 1, 2].map((i) => corners.reduce((sum, q) => sum + q[i], 0) / 4);
    quad(into, corners, [centre[0] - mid[0], centre[1] - mid[1], centre[2] - mid[2]]);
  }
}


const along = (a, b, t) => a.map((v, i) => THREE.MathUtils.lerp(v, b[i], t));
const axle = (into, c, half, r, segments = 12) => {
  const a = [c[0] - half, c[1], c[2]];
  const b = [c[0] + half, c[1], c[2]];
  rod(into, a, b, r, segments);
  roundel(into, a, [-1, 0, 0], r, segments);
  roundel(into, b, [1, 0, 0], r, segments);
};

function receiver(g, mats, hip, mountedOnPod) {
  const rim = bin();
  const panels = bin();
  const joint = bin();
  const [x, y, z] = hip;
  const h = (px, pz) => mountedOnPod
    ? POD.y - Math.sqrt(Math.max(0, pod(pz) ** 2 - (px - x) ** 2))
    : under(px, pz);
  decal(rim, h, x, z, 0.33, 0.52, 0.017, -1, 18);
  decal(panels, h, x, z, 0.278, 0.445, 0.022, -1, 18);
  for (const s of [-1, 1]) {
    rod(joint, [x + s * 0.19, y - 0.052, z - 0.22], [x + s * 0.19, y - 0.028, z + 0.22], 0.026, 8);
  }
  rod(joint, [x, y + 0.07, z], [x, y - 0.058, z], 0.145, 14);
  roundel(joint, [x, y - 0.059, z], [0, -1, 0], 0.145, 14);
  if (!mountedOnPod) {
    const lamp = bin();
    rod(rim, [x, y - 0.016, z + 0.29], [x, y - 0.091, z + 0.29], 0.115, 14);
    roundel(lamp, [x, y - 0.092, z + 0.29], [0, -1, 0], 0.084, 14);
    mesh(g, lamp, mats.lamp, 'naboo-strut-lamp');
  }
  mesh(g, rim, mats.fitting, 'naboo-strut-bay-rim');
  mesh(g, panels, mats.recess, 'naboo-strut-bay');
  mesh(g, joint, mats.satin, 'naboo-strut-mount');
}

// An upper link, knee, lower link and separate hinged ski. The short rear brace and
// telescoping piston use the same knee pose as the structural blades.
function gearLeg(g, mats, { hip, knee, ankle, footZ, toPod }) {
  const unit = leg(g, hip);
  unit.name = 'naboo-landing-gear';
  unit.position.set(...hip);
  const upper = hinge(unit, 0, 0, 0);
  const shin = hinge(upper, ...knee);
  const shoe = hinge(shin, ...ankle);
  receiver(g, mats, hip, toPod);

  const main = bin();
  const caps = bin();
  const hardware = bin();
  const inner = bin();
  const start = [0, 0.015, 0.03];
  const curve = [start, along(start, knee, 0.32), along(start, knee, 0.68), knee];
  curve[1][2] -= 0.14;
  curve[2][2] -= 0.16;
  for (let i = 1; i < curve.length; i += 1) {
    blade(main, curve[i - 1], curve[i], 0.31 - 0.024 * i, 0.286 - 0.024 * i, 0.17);
  }
  for (const s of [-1, 1]) {
    const upperStart = [s * 0.079, -0.06, -0.205];
    const upperEnd = [s * 0.079, knee[1] + 0.008, knee[2] - 0.064];
    blade(caps, upperStart, upperEnd, 0.095, 0.18, 0.044);
  }
  axle(hardware, start, 0.128, 0.104);
  axle(hardware, knee, 0.114, 0.133, 16);
  axle(caps, knee, 0.131, 0.106, 16);
  axle(inner, knee, 0.143, 0.055, 12);
  soften(mesh(upper, main, mats.satin, 'naboo-gear-upper-link').geometry, 48);
  mesh(upper, caps, mats.satin, 'naboo-gear-cheeks');
  mesh(upper, hardware, mats.edge, 'naboo-gear-bushings');
  mesh(upper, inner, mats.fitting, 'naboo-gear-knee-cap');

  const lower = bin();
  const lowers = bin();
  const bend = along([0, 0, 0], ankle, 0.46);
  bend[2] -= 0.13;
  blade(lower, [0, 0, 0], bend, 0.255, 0.177, 0.134);
  blade(lower, bend, ankle, 0.177, 0.109, 0.134);
  const attachment = along([0, 0, 0], ankle, 0.57);
  for (const s of [-1, 1]) {
    rod(lowers, [s * 0.07, -0.1, -0.07], [s * 0.052, ankle[1] + 0.11, ankle[2] - 0.04], 0.025, 8);
  }
  axle(lowers, ankle, 0.087, 0.081);
  axle(lowers, attachment, 0.106, 0.059);
  soften(mesh(shin, lower, mats.satin, 'naboo-gear-lower-link').geometry, 48);
  mesh(shin, lowers, mats.fitting, 'naboo-gear-lower-fittings');

  const ski = bin();
  const sole = bin();
  const ankleY = hip[1] + knee[1] + ankle[1];
  const flat = -ankleY;
  const heel = [0, flat + 0.055, footZ + 0.29];
  const mid = [0, flat + 0.067, footZ - 0.05];
  const nose = [0, flat + 0.033, footZ - 1.06];
  blade(ski, heel, mid, 0.18, 0.37, 0.076, [0, 1, 0]);
  blade(ski, mid, nose, 0.37, 0.022, 0.057, [0, 1, 0]);
  blade(ski, [0, -0.007, 0], mid, 0.125, 0.148, 0.084);
  const prow = [0, flat + 0.074, footZ - 0.7];
  const crown = [0, flat + 0.122, footZ - 0.14];
  blade(ski, [0, flat + 0.087, footZ + 0.21], crown, 0.095, 0.21, 0.061, [0, 1, 0]);
  blade(ski, crown, prow, 0.21, 0.035, 0.045, [0, 1, 0]);
  for (const s of [-1, 1]) {
    blade(sole, [s * 0.11, flat + 0.016, footZ + 0.11], [s * 0.075, flat + 0.016, footZ - 0.4], 0.064, 0.045, 0.032, [0, 1, 0]);
  }
  soften(mesh(shoe, ski, mats.chrome, 'naboo-landing-ski').geometry, 48);
  mesh(shoe, sole, mats.edge, 'naboo-landing-treads');

  const anchor = new THREE.Vector3(0.135, -0.1, -0.40);
  const end = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const vertical = new THREE.Vector3(0, 1, 0);
  const sleeve = cyl(unit, 0.049, 0.058, 1, mats.fitting, 0, 0, 0, 12, false);
  const piston = cyl(unit, 0.027, 0.027, 1, mats.chrome, 0, 0, 0, 10, false);
  const adjust = (part, from, to) => {
    part.position.copy(from).lerp(to, 0.5);
    axis.subVectors(to, from);
    part.scale.y = axis.length();
    part.quaternion.setFromUnitVectors(vertical, axis.normalize());
  };
  const extension = new THREE.Vector3();
  const side = Math.sign(knee[2] - ankle[2]);
  unit.userData.gear.fold = (up) => {
    upper.rotation.x = -side * 0.97 * smooth((up - 0.12) / 0.88);
    shin.rotation.x = side * (0.65 * up + 1.28 * smooth(up / 0.88));
    shoe.rotation.x = -(upper.rotation.x + shin.rotation.x) + side * 0.23 * smooth((up - 0.45) / 0.55);
    end.set(0.107, attachment[1], attachment[2]).applyEuler(shin.rotation).add(shin.position).applyEuler(upper.rotation);
    extension.copy(anchor).lerp(end, 0.62);
    adjust(sleeve, anchor, extension);
    extension.copy(anchor).lerp(end, 0.56);
    adjust(piston, extension, end);
    unit.scale.setScalar(1 - 0.96 * smooth((up - 0.63) / 0.37));
    unit.visible = up < 0.99;
  };
  unit.userData.gear.fold(0);
}

function gear(g, mats) {
  const fittings = new THREE.Group();
  fittings.name = 'naboo-landing-fittings';
  g.add(fittings);
  for (const [x, z] of FEET) {
    const toPod = z < 0;
    const mountZ = toPod ? -2.62 : z + 0.49;
    const hip = [x, (toPod ? POD.y - pod(mountZ) : under(x, mountZ)) + 0.06, mountZ];
    const kneeY = toPod ? 0.84 : 0.96;
    const knee = [0, kneeY - hip[1], toPod ? 0.26 : 0.47];
    const ankle = [0, 0.18 - kneeY, z - hip[2] - knee[2] + 0.13];
    gearLeg(fittings, mats, { hip, knee, ankle, footZ: -0.13, toPod });
  }
}

///////////////
// The ramp and its housing
///////////////

// The ramp, laid out from its hinge toward its foot: the slab, its tread painted as the film's (dark
// with the two pale stripes ending in their chevron, pale lit side bands), its outer face chrome and
// flush with the housing when shut, a rolled lip across its foot, and the round lamps along both
// side bands, lit only while the ramp is down.
function rampSlab(parent, mats) {
  const into = { face: bin(), under: bin(), side: bin() };
  const [w, l] = [RAMP_HALF, RAMP];
  const lipStart = l - 0.088;
  quad(into.face, [[-w, 0, 0], [w, 0, 0], [w, 0, lipStart], [-w, 0, lipStart]], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  quad(into.under, [[-w, -SLAB, 0], [w, -SLAB, 0], [w, -SLAB, lipStart], [-w, -SLAB, lipStart]], [0, -1, 0]);
  for (const s of [-1, 1]) quad(into.side, [[s * w, -SLAB, 0], [s * w, 0, 0], [s * w, 0, l - 0.055], [s * w, -SLAB, l - 0.055]], [s, 0, 0]);
  quad(into.side, [[-w, -SLAB, 0], [w, -SLAB, 0], [w, 0, 0], [-w, 0, 0]], [0, 0, -1]);
  mesh(parent, into.face, mats.tread, 'naboo-ramp-tread');
  mesh(parent, into.under, mats.edge, 'naboo-ramp-skin');
  mesh(parent, into.side, mats.edge, 'naboo-ramp-edges');
  const lip = cyl(parent, 0.088, 0.088, 2 * w, mats.edge, 0, -0.047, l - 0.088, 16, false);
  lip.rotation.z = Math.PI / 2;
  const lamps = new THREE.Group();
  lamps.visible = false;
  parent.add(lamps);
  const glowing = bin();
  for (const s of [-1, 1]) for (const d of RAMP_LAMPS.along) roundel(glowing, [s * RAMP_LAMPS.across, 0.006, d], [0, 1, 0], RAMP_LAMPS.r, 10);
  mesh(lamps, glowing, mats.lamp, 'naboo-ramp-lamps');
  return lamps;
}


// Small mirrored lips around the ramp cut. Their outside edge follows the belly, and the
// inside stays at the ramp's closed height where the two grille plates meet it.
function housing(g, mats) {
  const into = bin();
  const bearing = bin();
  const fore = HOLE[1];
  const aft = HOLE[0];
  const zs = stations(HOLE).filter((z) => z >= aft && z <= fore);
  for (const side of [-1, 1]) {
    const pivotX = side * HOUSING;
    const lipX = side * (HOUSING + 0.16);
    const innerX = side * (RAMP_HALF + 0.005);
    const at = (x, z) => [x, under(x, z) + 0.003, z];
    for (let i = 0; i < zs.length - 1; i += 1) {
      const [a, b] = [zs[i], zs[i + 1]];
      const blend = (x, z) => [x, under(x, z) + 0.009, z];
      const p = blend(pivotX, a);
      const q = blend(pivotX, b);
      quad(into, [at(innerX, a), at(innerX, b), q, p], [0, -1, 0]);
      quad(into, [p, q, at(lipX, b), at(lipX, a)], [0, -1, 0]);
      quad(bearing, [[innerX, FLUSH, a], [innerX, FLUSH, b], at(innerX, b), at(innerX, a)], [-side, 0, 0]);
    }
  }
  for (const [z, s] of [[aft, -1], [fore, 1]]) {
    const w = HOUSING + 0.05;
    for (const x of between(-w, w, 10)) {
      const b = x + w / 5;
      const end = z + s * (s > 0 ? 0.53 : 0.34);
      quad(into, [[x, under(x, z) + 0.008, z], [b, under(b, z) + 0.008, z], [b, under(b, end) + 0.006, end], [x, under(x, end) + 0.006, end]], [0, -1, 0]);
    }
  }
  soften(mesh(g, into, mats.chrome, 'naboo-ramp-housing').geometry, 58);
  mesh(g, bearing, mats.recess, 'naboo-recessed-hinge-walls');
}

///////////////
// Build
///////////////

const BURN_REST = 0.3;                              // how bright the engines show at rest on the berth

// A broad neutral reflection keeps the chrome's curvature legible under a dark sky.
function addChromeFill(chrome) {
  chrome.onBeforeCompile = (shader) => {
    const reflection = THREE.ShaderChunk.lights_fragment_maps.replace('radiance += iblRadiance;', `
      vec3 hullFloorRay = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float silverLuma = dot(iblRadiance, vec3(0.2126, 0.7152, 0.0722));
      float floorSight = smoothstep(0.13, 0.66, -hullFloorRay.y);
      float floorBands = 0.5 + 0.5 * cos(17.0 * (hullFloorRay.x + 0.26 * hullFloorRay.z));
      radiance += mix(iblRadiance, vec3(silverLuma), 0.58) * mix(1.0, 0.42 + 0.30 * floorBands, floorSight);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', reflection).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec3 hullReflect = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float hullCanopy = smoothstep(-0.14, 0.68, hullReflect.y);
      float hullCeiling = pow(max(dot(hullReflect, vec3(-0.39, 0.82, -0.42)), 0.0), 9.0);
      float hullStrip = exp(-160.0 * pow(hullReflect.y + 0.36 * hullReflect.z + 0.55, 2.0));
      float hullWall = pow(max(dot(hullReflect, vec3(0.56, 0.45, 0.69)), 0.0), 6.0);
      float hullDeck = pow(max(dot(hullReflect, vec3(-0.60, -0.55, -0.58)), 0.0), 4.0);
      totalEmissiveRadiance += vec3(0.94, 0.99, 1.07) *
        (0.008 + 0.020 * hullCanopy + 0.090 * hullWall + 0.055 * hullDeck + 0.115 * hullCeiling + 0.14 * hullStrip);
    `);
  };
}

export function build(g) {
  const chrome = mirror(HULL.chrome, 0.095, 1, { shine: 1.08 });
  addChromeFill(chrome);
  const mats = {
    chrome,
    satin: mirror('#D6D9DF', 0.23, 0.72, { shine: 0.89 }),
    fitting: mirror('#A9B0BA', 0.24, 0.72, { shine: 0.8 }),
    seam: mirror('#636A72', 0.24, 0.66, { shine: 0.72 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#131E28', roughness: 0.36, metalness: 0.25, emissive: '#111922', emissiveIntensity: 0.28,
    }),
    port: mirror(HULL.visor, 0.3, 0.4, { shine: 0.6 }),
    lamp: basic(GLOWS.white, { fog: false }),
    serviceLamp: basic('#9CB5D8', { fog: false }),
    tread: treadMaterial(),
    recess: mirror('#454C56', 0.43, 0.39, { shine: 0.59 }),
    edge: mirror('#626970', 0.34, 0.55, { shine: 0.77 }),
  };

  const { top, closed, slotRows } = skin(g, chrome);
  const serviceLift = trough(g, mats, slotRows);
  const burns = pods(g, mats);
  skinWork(g, mats);
  panes(g, mats.glass);
  gear(g, mats);
  housing(g, mats);
  const mirrors = [chrome, mats.satin, mats.fitting, mats.seam, mats.port, mats.edge, mats.recess];
  top.onBeforeRender = liveSurroundings(g, mirrors, chrome, [0, 2.65, -0.5]);

  // The repulsors' wash on the deck under the belly and round the hull, lifting and landing: unseen
  // and shrunk away on the berth and in flight.
  const haze = basic(WASH, { additive: true, opacity: 0, fog: false });
  haze.map = canvasTex(128, 128, (pen, w, h) => {                       // soft all the way out: a haze on the ground, no rim
    const fade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, '#FFFFFF');
    fade.addColorStop(0.45, '#8C8C8C');
    fade.addColorStop(1, '#000000');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), haze);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, 0.5);
  pool.scale.set(0.01, 0.01, 1);
  pool.visible = false;
  g.add(pool);
  const auras = [[0, 2.3, 0.5], [POD.x, 0.7, -3.0], [-POD.x, 0.7, -3.0]].map(([x, y, z]) => {
    const made = glow(g, WASH, 1, x, y, z, 0);
    made.scale.setScalar(0.01);
    return made;
  });

  // The boarding ramp lies flush in its housing and swings down from its aft edge.
  const ramp = hinge(g, 0, HINGE_Y, HOLE[0]);
  const strip = rampSlab(ramp, mats);
  ramp.visible = false;
  const parts = { ramp, strip, closed, burns, serviceLift, wash: { pool, auras } };
  burn(parts, BURN_REST, 0);
  return parts;
}

///////////////
// Every frame
///////////////

// How bright the engines burn, 0 cold to 1 full, and how strong the repulsors' wash is, 0 to 1. At
// rest the stern points glow pink-white (dimmer with the ramp down); in flight they whiten to a blue
// burn with a halo and a flare seen from any side. The wash lights the deck violet under the hull.
export function burn(parts, level, wash = 0) {
  const k = Math.min(1, Math.max(0, level));
  const hot = Math.min(1, Math.max(0, (k - BURN_REST) / (1 - BURN_REST)));
  const idle = Math.min(1, k / BURN_REST);
  for (const { face, tip, halo, core, flare, nozzle } of parts?.burns ?? []) {
    face.color.copy(IDLE).lerp(HOT, hot).multiplyScalar(0.56 + 0.44 * Math.max(idle, hot));
    const running = hot > 0.15;
    if (running !== !!nozzle.map) {
      nozzle.map = running ? nozzleFace() : null;
      nozzle.needsUpdate = true;
    }
    tip.scale.setScalar(running ? 1.78 : 1);
    nozzle.color.set(running ? '#D4DFFF' : '#493441');
    halo.material.color.copy(IDLE).lerp(HOT, hot);
    halo.material.opacity = 0.20 + 0.40 * idle + 0.19 * hot;
    halo.scale.setScalar(0.99 + 0.80 * hot);
    core.material.color.copy(IDLE).lerp(CORE, hot);
    core.material.opacity = 0.11 * idle + 0.12 * hot;
    core.scale.setScalar(0.23 + 0.72 * hot);
    flare.material.color.copy(HOT);
    flare.userData.burning = 0.27 * hot;
    flare.material.opacity = flare.userData.burning;
    flare.scale.setScalar(0.01 + 2.5 * hot ** 1.5);
  }
  const w = Math.min(1, Math.max(0, wash));
  if (parts?.wash) {
    const { pool, auras } = parts.wash;
    pool.visible = w > 0.01;
    const lift = pool.parent?.parent?.userData.hull === pool.parent ? pool.parent.parent.position.y : 0;
    pool.position.y = 0.031 - lift;
    pool.material.opacity = 0.56 * w;
    pool.scale.set(0.01 + 5.2 * w, 0.01 + 11.5 * w, 1);
    auras[0].material.opacity = 0.32 * w;
    auras[0].scale.setScalar(0.01 + 15 * w);
    for (const aura of auras.slice(1)) {
      aura.material.opacity = 0.55 * w;
      aura.scale.setScalar(0.01 + 4.2 * w);
    }
  }
}
export const restBurn = BURN_REST;
