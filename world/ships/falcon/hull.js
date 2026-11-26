// The Millennium Falcon's hull: YT-1300 light freighter, modelled on the Millennium Falcon (Star
// Wars). Nose toward +z, landing gear on y = 0. The real ship is about 34.8 m from the back of its
// saucer to the tips of its mandibles and 25.6 m across the saucer; it is built here at three
// quarters of that, so the saucer is 19.2 m across and the whole ship 26 m long. Its rooms are
// built at true size in the ship's room (plan.js says how the two line up).
// Facing the nose, the ship's right hand (starboard) is -x: the cockpit pod, its tube and the
// boarding ramp are all on that side, so the cockpit shows on the left of the picture when the
// ship is seen from the front, as it does on screen.
// The boarding ramp comes down out of the belly aft of the cockpit tube; ramp.js beside this file
// lowers it as the owner walks up to it. Its measurements are exported for the files that build
// the inside to the same lines.
//
// What the frames of the reference board show, part by part (design.md section 2): a flat saucer
// whose rim is a deep upright trench of machinery behind an upper and a lower plate lip (05, 08,
// 13); radial plating on both faces, weathered, with the rust-red patches (01, 07); five short
// boxy legs, the ship crouched low (09, 12, 14); the cockpit pod and its tube of one girth, a
// banded collar and the cone of framed panes (02, 03, 39); the dish on its yoke (01, 07, 08); a
// docking ring in each beam (05, 13); the mandibles with the trench along their outer sides (01,
// 11); the turrets sunk in the humps; the vents on the rear deck; a dark grille along the stern
// that flight.js lights (44). The small parts are gathered into a few meshes, one a material.
import { THREE, std, basic, sign, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { hash, bin, quad, block, rod, mesh, unit, weathering } from './kit.js';
import {
  MID, ZC, RIM, NOTCH, SLOT, AX, AY, POD_R, POD_BACK, CONE, TIP, NOSE, CANOPY_CHIN, coneTaper, YAW, DIR, ACROSS, TUBE, DISH, DRIVE, LEGS, SIDEWALL,
  RAMP_LONG, RAMP_HEADING, STOW, HINGE, HOLE, JAW, LOW, halfAt, pol, along, bellyAt, inHole,
} from './plan.js';

// The hull's measurements are plan.js's; they are given here as well for the files that read
// them from the hull.
export {
  MID, ZC, RIM, SECTION, NOTCH, AX, AY, POD_R, POD_BACK, CONE, TIP, NOSE, YAW, DIR, ACROSS, TUBE, DISH, DRIVE, LEGS, SIDEWALL,
  RING_IN, RING_OUT, RING_MID, FLOOR, ROOF, DECK, ARC, RAMP_AT, RAMP_R, RAMP_LONG, RAMP_HEADING, STOW, DOWN, LIFT, OUT, SIDE, HALF,
  SEAT, HINGE, HOLE, halfAt, pol, along, rampPoint, overRamp, rampCross, bellyAt, inHole,
} from './plan.js';

const TAU = Math.PI * 2;
const LIP = RIM - SIDEWALL.recess;                     // the machinery band's face, set in behind the plate lips
const BAND = halfAt(RIM) - SIDEWALL.plate;             // the band's half height, between the lips
const CLEAR = 1.82;                                    // what hangs under the belly keeps this over the deck outside LOW (plan.js PORCH)
const EDGE = { root: 6.0, tip: 3.4 };                  // a mandible's outer edge across the ship, where it leaves the saucer and at its tip
const WARM = '#FFF5E3';                                // the lamps under the rim
const VENTS = [-0.86, -0.52, -0.18, 0.18, 0.52, 0.86]; // the vents on the rear deck, bearings off dead astern
const RINGS = [Math.PI / 2, -Math.PI / 2];             // the docking rings, one in each beam
const BOXES = [-1.2, 0.86];                            // the box fairings: aft of the tube's root, and to port by the mandible
const DOCK_CUT = 0.125;                                // half the sector occupied by each docking fairing
const DOCK_FLOOR = RIM - 0.27;                         // bottom of the docking recess, along its axis
const DOCK_MOUTH = RIM + 0.29;                         // outer edge of the docking collar
const DECK_RUNS = [0.65, 1.98, 3.86, 4.42, TAU - 0.65];            // bearings of the recessed radial service runs
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

///////////////
// Geometry
///////////////

// One triangle, turned to face `facing`.
function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const flip = dot(n, facing) < 0;
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(flip ? mul(n, -1) : n));
    into.uv.push(...uvs[k]);
  }
}

// A solid lofted from a convex outline of [u, v] points at w0 along W (`rear`) to another at w1
// (`front`), in the frame [U, V, W] about c: the front cap and the sides between; the back is
// left off, buried in the hull. uv in metres over `tile`.
function loft(into, c, axes, front, rear, w0, w1, { tile = 2, opening = [] } = {}) {
  const [U, V, W] = axes;
  const at = (u, v, w) => [0, 1, 2].map((d) => c[d] + u * U[d] + v * V[d] + w * W[d]);
  const mid = front.reduce((s, [u, v]) => [s[0] + u / front.length, s[1] + v / front.length], [0, 0]);
  const pf = front.map(([u, v]) => at(u, v, w1));
  const pr = rear.map(([u, v]) => at(u, v, w0));
  const planar = ([u, v]) => [u / tile, v / tile];
  if (opening.length) {
    const [outline, hole] = [front, opening].map((ring) => ring.map(([x, y]) => new THREE.Vector2(x, y)));
    const points = [...front, ...opening];
    for (const keys of THREE.ShapeUtils.triangulateShape(outline, [hole])) {
      const face = keys.map((i) => points[i]);
      tri(into, face.map(([u, v]) => at(u, v, w1)), W, face.map(planar));
    }
  } else {
    for (let i = 1; i < front.length - 1; i += 1) tri(into, [pf[0], pf[i], pf[i + 1]], W, [front[0], front[i], front[i + 1]].map(planar));
  }
  for (let i = 0; i < front.length; i += 1) {
    const j = (i + 1) % front.length;
    const out = [front[i][0] + front[j][0] - 2 * mid[0], front[i][1] + front[j][1] - 2 * mid[1]];
    const facing = add(mul(U, out[0]), mul(V, out[1]));
    const long = Math.hypot(front[j][0] - front[i][0], front[j][1] - front[i][1]) / tile;
    quad(into, [pr[i], pr[j], pf[j], pf[i]], facing, [[0, 0], [long, 0], [long, (w1 - w0) / tile], [0, (w1 - w0) / tile]]);
  }
}

// A slab over a convex outline of [x, z] points, with optional bores in its exposed face.
function prism(into, outline, y0, y1, { tile = 4, top = true, bottom = true, holes = [], drill = 0, openEdge = false } = {}) {
  const mid = outline.reduce((s, [x, z]) => [s[0] + x / outline.length, s[1] + z / outline.length], [0, 0]);
  const flat = ([x, z]) => [x / tile, z / tile];
  for (const [surface, y, side] of [[top, y1, 1], [bottom, y0, -1]]) {
    if (!surface) continue;
    const face = (three) => tri(into, three.map(([x, z]) => [x, y, z]), [0, side, 0], three.map(flat));
    if (side === drill) {
      const vector = (loop) => loop.map(([x, z]) => new THREE.Vector2(x, z));
      const points = outline.concat(...holes);
      for (const keys of THREE.ShapeUtils.triangulateShape(vector(outline), holes.map(vector))) face(keys.map((key) => points[key]));
    } else {
      for (let i = 1; i < outline.length - 1; i += 1) face([outline[0], outline[i], outline[i + 1]]);
    }
  }
  for (let i = 0; i < outline.length - Number(openEdge); i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const out = [a[0] + b[0] - 2 * mid[0], 0, a[1] + b[1] - 2 * mid[1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) / tile;
    quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], out, [[0, y0 / tile], [long, y0 / tile], [long, y1 / tile], [0, y1 / tile]]);
  }
}

// The frame round an axis: along it (A), and the two ways square to it a point turns through,
// from E1 toward E2.
function axisFrame(axis) {
  const A = unit(axis);
  const E1 = unit(Math.abs(A[1]) > 0.9 ? cross([1, 0, 0], A) : cross(A, [0, 1, 0]));
  return { A, E1, E2: cross(A, E1) };
}

// A surface turned round an axis through c: `profile` is [[r, w], ...], r out from the axis and w
// along it; th0 to th1 round it in `cols` steps. `face(radial, A)` is the way each piece faces;
// `smooth` gives normals that curve on round the axis. uv: u round, v along the profile.
function turned(into, c, axis, profile, cols, face, { th0 = 0, th1 = TAU, smooth = true, v = null, frame = null } = {}) {
  const { A, E1, E2 } = frame ?? axisFrame(axis);
  const radial = (th) => add(mul(E1, Math.cos(th)), mul(E2, Math.sin(th)));
  const corner = (rad, [r, w]) => add(c, add(mul(rad, r), mul(A, w)));
  for (let j = 0; j < cols; j += 1) {
    const [ra, rb] = [radial(th0 + ((th1 - th0) * j) / cols), radial(th0 + ((th1 - th0) * (j + 1)) / cols)];
    for (let i = 0; i < profile.length - 1; i += 1) {
      const [p, q] = [profile[i], profile[i + 1]];
      const corners = [corner(ra, p), corner(rb, p), corner(rb, q), corner(ra, q)];
      const vs = v ? [v(i), v(i + 1)] : [i / (profile.length - 1), (i + 1) / (profile.length - 1)];
      const uvs = [[j / cols, vs[0]], [(j + 1) / cols, vs[0]], [(j + 1) / cols, vs[1]], [j / cols, vs[1]]];
      const normals = smooth ? [ra, rb, rb, ra].map((rad) => unit(face(rad, A))) : null;
      const facing = face(mul(add(ra, rb), 0.5), A);
      if (p[0] === 0 || q[0] === 0) {
        const keys = p[0] === 0 ? [0, 2, 3] : [0, 1, 2];
        tri(into, keys.map((k) => corners[k]), facing, keys.map((k) => uvs[k]));
      } else {
        quad(into, corners, facing, uvs, normals);
      }
    }
  }
}
const outward = (rad) => rad;
const forward = (rad, A) => A;
const backward = (rad, A) => mul(A, -1);
const outAndOn = (rad, A) => add(rad, A);

// A mesh from a bin, casting and taking shadows when asked.
function put(parent, into, material, shadow = false) {
  const made = mesh(parent, into, material);
  if (made) {
    made.castShadow = shadow;
    made.receiveShadow = shadow;
  }
  return made;
}

// The nearest point on the edge of HOLE.
function toHoleEdge(x, z) {
  let best = null;
  for (const [i, [ax, az]] of HOLE.entries()) {
    const [bx, bz] = HOLE[(i + 1) % HOLE.length];
    const k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const p = [ax + k * (bx - ax), az + k * (bz - az)];
    if (!best || Math.hypot(p[0] - x, p[1] - z) < Math.hypot(best[0] - x, best[1] - z)) best = p;
  }
  return best;
}

// Split the skin along the edges of each gear aperture, retaining its interpolated height.
function cutAperture(polygon, { p, t, d, wide, long }) {
  const cuts = [[t, wide], [mul(t, -1), wide], [d, long], [mul(d, -1), long]];
  const offsets = cuts.map(([axis, limit]) => (v) => (v[0] - p[0]) * axis[0] + (v[2] - p[2]) * axis[2] - limit);
  if (offsets.some((offset) => polygon.every((v) => offset(v) >= 0))) return [polygon];
  const kept = [];
  let inside = polygon;
  for (const offset of offsets) {
    if (inside.length === 0) break;
    const outside = [];
    const next = [];
    for (let i = 0; i < inside.length; i += 1) {
      const a = inside[i];
      const b = inside[(i + 1) % inside.length];
      const da = offset(a);
      const db = offset(b);
      (da > 0 ? outside : next).push(a);
      if ((da > 0) === (db > 0)) continue;
      const at = add(a, mul(sub(b, a), da / (da - db)));
      outside.push(at);
      next.push(at);
    }
    if (outside.length >= 3) kept.push(outside);
    inside = next;
  }
  return kept;
}

const diskUV = ([x, , z]) => [0.5 + x / (2 * RIM), 0.5 - (z - ZC) / (2 * RIM)];

// An indexed sweep round the saucer. Trim its outer edge at the docking ports and cut the ramp
// hole where requested. The upper paint follows bearing and radius, and the belly maps in plan.
function sweep(parent, material, profile, a0, a1, cols, facing, { cut = false, disk = false, docks = false, shadow = true, grooves = [], apertures = [] } = {}) {
  const n = profile.length;
  const points = [];
  const uvs = [];
  const angles = Array.from({ length: cols + 1 }, (_, j) => ({ a: a0 + ((a1 - a0) * j) / cols, floor: false }))
    .filter(({ a }) => grooves.every((centre) => Math.abs(a - centre) > 0.04));
  for (const centre of grooves) {
    angles.push({ a: centre - 0.038, floor: false }, { a: centre - 0.025, floor: true },
      { a: centre + 0.025, floor: true }, { a: centre + 0.038, floor: false });
  }
  angles.sort((first, second) => first.a - second.a);
  for (const [j, { a, floor }] of angles.entries()) {
    const u = j === angles.length - 1 && Math.abs(a1 - TAU) < 1e-9 ? 1 : (((a % TAU) + TAU) % TAU) / TAU;
    for (const [r, y] of profile) {
      const [x, z] = pol(a, r);
      const limit = docks && Math.abs(z - ZC) < 1.18 ? DOCK_FLOOR - 0.035 : RIM;
      const depth = floor && r > 3.2 ? (r < RIM ? 0.43 : 0.23) : 0;
      const point = [Math.max(-limit, Math.min(x, limit)), MID + y - depth, z];
      points.push(point);
      uvs.push(disk ? diskUV(point) : [u, 1 - r / RIM]);
    }
  }
  const index = (i, j) => j * n + i;
  const kept = [];
  for (let j = 0; j < angles.length - 1; j += 1) {
    for (let i = 0; i < n - 1; i += 1) {
      const corners = [index(i, j), index(i + 1, j), index(i + 1, j + 1), index(i, j + 1)];
      const cx = corners.reduce((s, k) => s + points[k][0], 0) / 4;
      const cz = corners.reduce((s, k) => s + points[k][2], 0) / 4;
      if (!cut || !inHole(cx, cz)) kept.push(corners);
    }
  }
  if (cut) {
    for (const k of new Set(kept.flat())) {
      const [x, , z] = points[k];
      if (!inHole(x, z)) continue;
      const [ex, ez] = toHoleEdge(x, z);
      points[k] = [ex, bellyAt(ex, ez), ez];
      if (disk) uvs[k] = diskUV(points[k]);
    }
  }
  const order = [];
  for (const [p0, p1, p2, p3] of kept) {
    const [a, b, c, d] = [p0, p1, p2, p3].map((k) => points[k]);
    const normal = cross(sub(c, a), sub(d, b));
    const middle = mul(add(add(a, b), add(c, d)), 0.25);
    order.push(...(dot(normal, facing(middle)) >= 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]));
  }
  if (apertures.length) {
    const into = bin();
    for (let i = 0; i < order.length; i += 3) {
      const face = order.slice(i, i + 3).map((j) => points[j]);
      const pieces = apertures.reduce((polygons, aperture) => polygons.flatMap((p) => cutAperture(p, aperture)), [face]);
      for (const piece of pieces) {
        for (let j = 1; j < piece.length - 1; j += 1) {
          const corners = [piece[0], piece[j], piece[j + 1]];
          tri(into, corners, facing(corners[0]), corners.map(diskUV));
        }
      }
    }
    return put(parent, into, material, shadow);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = shadow;
  made.receiveShadow = shadow;
  parent.add(made);
  return made;
}

// The frame on the saucer's upper (side 1) or lower (side -1) face at bearing a and radius r:
// the point on the face, round the saucer (t), out of the face (n) and out along it (d).
function faceFrame(a, r, side) {
  const [x, z] = pol(a, r);
  const k = (halfAt(r + 0.05) - halfAt(r - 0.05)) / 0.1;
  const t = [Math.cos(a), 0, -Math.sin(a)];
  const d = unit([Math.sin(a), side * k, Math.cos(a)]);
  return { p: [x, MID + side * halfAt(r), z], t, n: mul(unit(cross(d, t)), side), d };
}

// A box lying on a face of the saucer, w round it, h out of it and l out along it, its foot sunk
// a little into the face.
function onFace(into, a, r, side, w, h, l) {
  const { p, t, n, d } = faceFrame(a, r, side);
  block(into, add(p, mul(n, h / 2 - 0.02)), [t, n, d], [w / 2, h / 2, l / 2], ['-v']);
}

// The frame in the rim at bearing a: round the saucer (t), up, and out (o); and a point there.
function rimFrame(a) {
  return { t: [Math.cos(a), 0, -Math.sin(a)], up: [0, 1, 0], o: [Math.sin(a), 0, Math.cos(a)] };
}
function rimPoint(a, r, y) {
  const [x, z] = pol(a, r);
  return [x, MID + y, z];
}

///////////////
// Paint
///////////////

// The canvases the hull is painted with, made once and shared by every Falcon built.
const PAINT = {};

// The upper face unrolled by bearing and radius, with chipped paint and scorch around the vents.
function paintDeck(pen, w, h) {
  const X = (a) => ((((a % TAU) + TAU) % TAU) / TAU) * w;
  const Y = (r) => (r / RIM) * h;
  pen.fillStyle = '#E6E4DE';
  pen.fillRect(0, 0, w, h);
  const rings = [0, 2.2, 3.2, 4.5, 5.8, 7.1, 8.4, 9.6];
  for (let i = 1; i < rings.length - 1; i += 1) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    const count = Math.round((TAU * (r0 + r1)) / 2 / 1.9);
    const start = hash(i * 7.3);
    for (let k = 0; k < count; k += 1) {
      const a = ((k + start) / count) * TAU;
      const aft = Math.abs(wrap(a - Math.PI)) < DRIVE.half + 0.15 && r0 >= 7.1;
      pen.save();
      pen.translate(X(a), Y(r0));
      weathering(pen, w / count, Y(r1) - Y(r0), { cols: 2 + (k % 2), rows: 2, seed: i * 59 + k, scorch: aft ? 0.42 : 0 });
      pen.restore();
      pen.fillStyle = 'rgba(48,45,40,0.32)';
      pen.fillRect(X(a) - 0.5, Y(r0), 1, Y(r1) - Y(r0));
    }
    pen.fillRect(0, Y(r0) - 0.5, w, 1);
  }
  // Dark seams running out from the middle: the trenches the films show across the top (01).
  for (const [i, a] of DECK_RUNS.entries()) {
    pen.fillStyle = 'rgba(52,46,38,0.25)';
    pen.fillRect(X(a - 0.048), Y(3.8), X(a + 0.048) - X(a - 0.048), Y(5));
    pen.fillStyle = '#46423C';
    pen.fillRect(X(a - 0.025), Y(3.8), X(a + 0.025) - X(a - 0.025), Y(5));
    for (let j = 0; j < 12; j += 1) {
      const r = 4.1 + j * 0.37 + hash(i * 25 + j) * 0.14;
      pen.fillStyle = j % 3 ? '#7C7970' : '#4A4640';
      pen.fillRect(X(a - 0.021), Y(r), X(a + 0.021) - X(a - 0.021), Y(0.065));
    }
  }
  // A few plates a shade off.
  for (let i = 0; i < 70; i += 1) {
    const a = hash(i * 3.1) * TAU;
    const r = 3.4 + hash(i * 5.7) * 5.8;
    const span = (0.4 + hash(i * 2.3) * 0.9) / r;
    pen.fillStyle = hash(i * 4.9) < 0.5 ? 'rgba(255,253,245,0.16)' : 'rgba(60,56,50,0.13)';
    pen.fillRect(X(a), Y(r), (span / TAU) * w, Y(0.4 + hash(i * 6.1) * 0.8));
  }
  // The purple-red stripe by the turret and the two smaller patches (07).
  for (const [a, r, wide, long, seed] of [[0.95, 3.7, 0.32, 1.7, 2], [-0.48, 5.6, 0.8, 1.2, 1], [-2.25, 4.8, 0.55, 0.7, 4]]) {
    const [x0, x1] = [X(a - wide / 2 / r), X(a + wide / 2 / r)];
    const [y0, y1] = [Y(r - long / 2), Y(r + long / 2)];
    pen.fillStyle = 'rgba(132,86,92,0.5)';
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    pen.fillStyle = 'rgba(96,64,70,0.18)';
    pen.fillRect(x0, y0 + (y1 - y0) * 0.55, x1 - x0, (y1 - y0) * 0.45);
    for (let i = 0; i < 46; i += 1) {
      const k = seed * 97 + i;
      const edge = hash(k) < 0.7;
      const across = hash(k + 3) < 0.5;
      const cx = edge && across ? (hash(k + 5) < 0.5 ? x0 : x1) : x0 + hash(k + 7) * (x1 - x0);
      const cy = edge && !across ? (hash(k + 5) < 0.5 ? y0 : y1) : y0 + hash(k + 9) * (y1 - y0);
      pen.fillStyle = hash(k + 11) < 0.7 ? '#E6E3DB' : '#B9B5AC';
      pen.fillRect(cx - 2, cy - 2, 2 + hash(k + 13) * 7, 2 + hash(k + 17) * 7);
    }
  }
  for (const k of VENTS) scorch(pen, X(Math.PI + k), Y(6.3), (1.9 / (6.3 * TAU)) * w, Y(1.8), 0.68);
  for (const [i, a] of DECK_RUNS.entries()) {
    for (let j = 0; j < 7; j += 1) {
      const seed = i * 19 + j;
      const r = 4.0 + j * 0.67;
      const sign = j % 2 ? -1 : 1;
      scorch(pen, X(a + sign * (0.03 + hash(seed) * 0.019)), Y(r), w * 0.012, Y(0.57 + 0.27 * hash(seed + 6)), 0.35);
    }
  }
}

const GEAR_WELLS = LEGS.map(([x, z]) => {
  const a = Math.atan2(x, z - ZC);
  const r = Math.hypot(x, z - ZC);
  return { ...faceFrame(a, r, -1), wide: 0.61, long: 0.52 };
});

const BELLY_BAYS = [
  ...LEGS.map(([x, z]) => [Math.atan2(x, z - ZC), Math.hypot(x, z - ZC), 1.75, 1.5]),
  [0.35, 4.3, 1.22, 0.82], [-0.35, 4.3, 1.16, 0.83], [1.3, 4.6, 1.6, 0.84],
  [-1.25, 3.9, 1.2, 0.7], [2.7, 4.2, 1.38, 0.8], [-2.7, 4.2, 1.3, 0.88],
  [1.95, 8.2, 1.14, 0.67], [-2.25, 7.25, 1.45, 0.84],
];

// Planar paint keeps the seams, fasteners and soot the same size all the way to the turret.
function paintBelly(pen, w, h) {
  pen.fillStyle = '#C5C2B8';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 13, rows: 15, seed: 79 });
  pen.save();
  pen.translate(w / 2, h / 2);
  pen.scale(w / (2 * RIM), h / (2 * RIM));
  const radii = [1.46, 2.2, 2.85, 3.85, 4.9, 6.0, 7.3, 8.45, 9.3, RIM + 0.1];
  for (let row = 0; row < radii.length - 1; row += 1) {
    const [r0, r1] = radii.slice(row, row + 2);
    const count = 9 + row * 2;
    for (let i = 0; i < count; i += 1) {
      const seed = row * 29 + i;
      const a = (i + (row % 3) * 0.18) * TAU / count;
      const b = a + TAU / count - 0.006;
      pen.beginPath();
      pen.arc(0, 0, r1 - 0.019, a, b);
      pen.arc(0, 0, r0 + 0.019, b, a, true);
      pen.closePath();
      pen.fillStyle = seed % 7 === 0 ? 'rgba(79,74,68,0.18)' : 'rgba(236,233,222,0.18)';
      pen.fill();
      pen.strokeStyle = 'rgba(59,56,50,0.16)';
      pen.lineWidth = 0.016;
      pen.stroke();
      const angle = (a + b) / 2;
      pen.save();
      pen.rotate(angle);
      const stain = hash(seed + 42);
      if (seed % 4 === 0) scorch(pen, r0 + 0.18, (stain - 0.5) * 0.45, 0.32 + stain * 0.26, 0.20, 0.25);
      pen.fillStyle = '#77736A';
      for (const offset of [-0.16, 0.16]) pen.fillRect(r0 + 0.13, offset - 0.016, 0.045, 0.032);
      pen.restore();
    }
  }
  for (const [a, r, wide, long] of BELLY_BAYS) {
    pen.save();
    pen.rotate(-a);
    pen.translate(0, r);
    pen.scale(wide / 96, long / 76);
    bay(pen, -48, -38, 96, 76);
    pen.restore();
  }
  for (const a of [0.05, 1.09, 2.3, 3.2, 4.0, 5.5]) {
    pen.save();
    pen.rotate(-a);
    pen.fillStyle = 'rgba(80,73,63,0.15)';
    pen.fillRect(-0.16, 2.2, 0.32, 6.7);
    pen.fillStyle = 'rgba(217,209,194,0.42)';
    pen.fillRect(-0.12, 2.2, 0.04, 6.7);
    pen.restore();
  }
  pen.restore();
}

// A soft dark ring of scorch about (x, y), rx by ry pixels.
function scorch(pen, x, y, rx, ry, strength) {
  pen.save();
  pen.translate(x, y);
  pen.scale(rx, ry);
  const burn = pen.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  burn.addColorStop(0, `rgba(24,22,20,${strength})`);
  burn.addColorStop(1, 'rgba(24,22,20,0)');
  pen.fillStyle = burn;
  pen.beginPath();
  pen.arc(0, 0, 1, 0, TAU);
  pen.fill();
  pen.restore();
}

// A recessed bay: a lighter frame, the dark well inside it and the ribs across its floor.
function bay(pen, x, y, w, h) {
  pen.fillStyle = '#8C8880';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = '#56524C';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#77736B';
  for (let k = 1; k < 7; k += 1) pen.fillRect(x + (w * k) / 7 - 1, y + 4, 3, h - 8);
  pen.fillStyle = '#4A4640';
  pen.fillRect(x, y, w, h * 0.13);
  pen.fillStyle = '#AAA49A';
  pen.fillRect(x + w * 0.08, y + h * 0.73, w * 0.84, 2);
}

// The back of the rim's trench, as uv maps it: across, round the saucer from the nose; up, the
// band between the lips. Machinery in grey: boxes, ribs, pipes and conduits, grimy, and scorched
// astern by the drive.
function paintTrench(pen, w, h, bays = 30, seed = 41) {
  pen.fillStyle = '#615D56';
  pen.fillRect(0, 0, w, h);
  const edge = (i) => w * (i + (i === 0 || i === bays ? 0 : (hash(i * 7.3 + seed) - 0.5) * 0.88)) / bays;
  for (let i = 0; i < bays; i += 1) {
    const x = edge(i);
    const panel = edge(i + 1) - x;
    const n = i * 43 + seed;
    const rail = h * (0.21 + hash(n) * 0.24);
    pen.fillStyle = ['#47453F', '#5A5751', '#666057', '#514D48'][i % 4];
    const inset = 0.022 + hash(n + 61) * 0.10;
    const top = h * (0.045 + hash(n + 89) * 0.16);
    pen.fillRect(x + panel * inset, top, panel * (0.97 - inset), h * 0.89 - top);
    for (let j = 0; j < 2 + (i % 4); j += 1) {
      const y = rail + j * h * 0.037;
      const bent = x + panel * (0.46 + j * 0.025);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(bent, y);
      pen.lineTo(bent + panel * 0.14, y + h * 0.16);
      pen.lineTo(x + panel * (0.77 + hash(n + j) * 0.19), y + h * 0.16);
      pen.lineWidth = h * 0.035;
      pen.strokeStyle = '#3D3933';
      pen.stroke();
      pen.lineWidth = h * 0.012;
      pen.strokeStyle = j % 2 ? '#B5AC9D' : '#91887A';
      pen.stroke();
    }
    for (const [dx, dy, size] of [[0.22 + hash(n + 7) * 0.31, 0.17 + hash(n + 9) * 0.13, 0.087],
      [0.60 + hash(n + 2) * 0.23, 0.63 + hash(n + 4) * 0.18, 0.05 + hash(n + 5) * 0.05]].slice(0, i % 3 ? 1 : 2)) {
      const radius = size * Math.min(h, panel * 1.6);
      const cx = x + dx * panel;
      const cy = dy * h;
      pen.beginPath();
      pen.arc(cx, cy, radius, 0, TAU);
      pen.fillStyle = '#494541';
      pen.fill();
      pen.strokeStyle = '#A19A8B';
      pen.lineWidth = Math.max(1, h * 0.016);
      pen.stroke();
      pen.fillStyle = '#B2AB9F';
      pen.fillRect(cx - radius * 0.27, cy - radius * 0.2, radius * 0.54, radius * 0.4);
    }
    pen.fillStyle = '#B0AB9E';
    pen.fillRect(x + panel * 0.43, h * 0.08, panel * 0.29, h * 0.072);
    pen.fillStyle = '#7A6D58';
    pen.fillRect(x + panel * 0.49, h * 0.83, panel * 0.36, h * 0.08);
  }
  scorch(pen, w * 0.51, h * 0.5, w * 0.2, h, 0.3);
}

// Radial hardware on the flat back of the docking recess, behind the structural arms.
function paintDock(pen, w, h) {
  pen.fillStyle = '#777068';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) {
    pen.save();
    pen.translate(w / 2, h / 2);
    pen.rotate(i * TAU / 8);
    const across = w * 0.17;
    const tall = h * (0.23 + hash(i + 53) * 0.08);
    pen.translate(-across / 2, -h * 0.46);
    bay(pen, 0, 0, across, tall);
    pen.fillStyle = '#B5ADA0';
    pen.fillRect(across * 0.11, tall * 0.78, across * 0.72, tall * 0.08);
    pen.fillStyle = '#786257';
    pen.fillRect(across * 0.36, tall * 0.24, across * 0.23, tall * 0.25);
    pen.restore();
  }
  scorch(pen, w / 2, h / 2, w * 0.53, h * 0.53, 0.38);
}

// Plates for the flat tops of the mandibles and the fairings: 4 m of plating to the canvas.
function paintPlates(pen, w, h) {
  pen.fillStyle = '#F0EEE8';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 5, rows: 7, seed: 17 });
  pen.fillStyle = 'rgba(46,44,40,0.55)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = hash(i * 2.2) < 0.5 ? 'rgba(70,66,60,0.25)' : 'rgba(255,255,250,0.2)';
    pen.fillRect(hash(i * 3.3) * w, hash(i * 4.4) * h, 20 + hash(i * 5.5) * 60, 14 + hash(i * 6.6) * 50);
  }
}

// The pod's and the tube's skin: panels round and along, weathered.
function paintSkin(pen, w, h) {
  pen.fillStyle = '#D7D7D0';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 8, rows: 3, seed: 23 });
  for (const [x, y, rx, ry] of [[0.22, 0.47, 0.17, 0.31], [0.57, 0.18, 0.11, 0.32], [0.83, 0.76, 0.17, 0.26]]) {
    scorch(pen, w * x, h * y, w * rx, h * ry, 0.25);
  }
  pen.fillStyle = 'rgba(46,44,40,0.5)';
  pen.fillRect(0, 0, w, 2);
}

// The banded collar where the tube meets the pod: fine dark grooves round it (03, 04, 05).
function paintCollar(pen, w, h) {
  pen.fillStyle = '#A9A69E';
  pen.fillRect(0, 0, w, h);
  for (let y = 2; y < h; y += 6) {
    pen.fillStyle = '#5E5C57';
    pen.fillRect(0, y, w, 2);
    pen.fillStyle = '#C8C5BD';
    pen.fillRect(0, y + 2, w, 1);
  }
  weathering(pen, w, h, { cols: 12, rows: 1, seed: 7 });
}

// The lit cockpit seen through the canopy from outside: dark consoles crowded with small red and
// white lamps and a few amber, a dim warm wash over them (39).
function paintLit(pen, w, h) {
  pen.fillStyle = '#16191D';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i += 1) {
    const x = w * i / 10 + 2;
    const y = h * (0.19 + 0.13 * hash(i + 55));
    pen.fillStyle = i % 3 ? '#2F2C2C' : '#33373B';
    pen.fillRect(x, y, w * 0.095, h * 0.55);
    pen.fillStyle = '#444247';
    pen.fillRect(x, y + 2, w * 0.095, 2);
    for (let row = 0; row < 4; row += 1) {
      for (let key = 0; key < 6; key += 1) {
        const pick = hash(i * 47 + row * 13 + key);
        pen.fillStyle = pick < 0.33 ? '#B84336' : pick < 0.46 ? '#E8DBCB' : pick < 0.52 ? '#53679D' : '#555052';
        pen.fillRect(x + 4 + key * w * 0.013, y + 12 + row * h * 0.13, 2 + 1.7 * pick, 2.4);
      }
    }
  }
}

// A rust-red patch, faded, its edges chipped back to the grey under it.
function paintRed(pen, w, h) {
  pen.fillStyle = '#C4C0B6';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8A6660';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.fillStyle = 'rgba(214,170,150,0.18)';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.88, h * 0.4);
  for (let i = 0; i < 80; i += 1) {
    const edge = i % 3 !== 0;
    const side = Math.floor(hash(i * 1.3) * 4);
    const run = hash(i * 2.7);
    const x = edge ? (side === 0 ? w * 0.06 : side === 1 ? w * 0.94 : run * w) : hash(i * 3.9) * w;
    const y = edge ? (side === 2 ? h * 0.06 : side === 3 ? h * 0.94 : run * h) : hash(i * 4.1) * h;
    pen.fillStyle = hash(i * 5.3) < 0.6 ? '#C9C5BB' : '#8E8A82';
    pen.fillRect(x - 3, y - 3, 3 + hash(i * 6.1) * 10, 3 + hash(i * 7.7) * 10);
  }
  weathering(pen, w, h, { cols: 2, rows: 2, seed: 31 });
}

function paintDish(pen, w, h) {
  pen.fillStyle = '#B5B2A9';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w / 2, h / 2);
  for (let i = 0; i < 22; i += 1) {
    pen.rotate(TAU / 22);
    const tone = i % 3;
    pen.fillStyle = ['#98948B', '#A7A39A', '#AFAAA0'][tone];
    pen.fillRect(w * 0.09, -w * 0.009, w * 0.39, w * 0.018);
    pen.fillStyle = '#CBC6B9';
    pen.fillRect(w * 0.15, -w * 0.012, w * 0.31, w * 0.005);
  }
  for (const [r, tone, width] of [[0.103, '#817B70', 2], [0.455, '#8A867C', 2], [0.479, '#C8C2B5', 3]]) {
    pen.beginPath();
    pen.arc(0, 0, w * r, 0, TAU);
    pen.strokeStyle = tone;
    pen.lineWidth = width;
    pen.stroke();
  }
  pen.restore();
}

function texture(key, w, h, draw, repeat = false) {
  if (!PAINT[key]) {
    PAINT[key] = canvasTex(w, h, draw);
    if (repeat) PAINT[key].wrapS = PAINT[key].wrapT = THREE.RepeatWrapping;
  }
  return PAINT[key];
}

// The hull's own materials, from the ship's paint (m) and the canvases above.
function materials(m) {
  const painted = (base, map, emissive = null) => {
    const made = base.clone();
    made.map = map;
    made.flatShading = false;
    if (emissive) {
      made.emissive.set(emissive);
      made.emissiveMap = map;
      made.emissiveIntensity = 1;
    }
    return made;
  };
  const round = m.hull.clone();
  round.flatShading = false;
  const bowl = painted(round, texture('dish', 512, 512, paintDish));
  bowl.side = THREE.DoubleSide;
  return {
    deck: painted(m.hull, texture('deck', 2048, 1024, paintDeck)),
    belly: painted(m.hull, texture('belly', 2048, 2048, paintBelly), '#62605B'),
    trench: painted(std('#FFFFFF', { rough: 0.85 }), texture('trench', 2048, 128, paintTrench), '#56524B'),
    services: painted(std('#C4C0B7', { rough: 0.84 }), texture('services', 384, 192, (pen, w, h) => paintTrench(pen, w, h, 3, 107), true), '#635D54'),
    dock: painted(std('#C2BBAE', { rough: 0.88 }), texture('dock', 384, 384, paintDock), '#655D53'),
    plates: painted(m.hull, texture('plates', 512, 512, paintPlates, true)),
    skin: painted(m.hull, texture('skin', 1024, 256, paintSkin, true), '#76746E'),
    under: painted(m.plate, texture('plates', 512, 512, paintPlates, true), '#5A5853'),
    collar: painted(std('#FFFFFF', { rough: 0.7, metal: 0.2 }), texture('collar', 512, 64, paintCollar, true)),
    red: painted(m.hull, texture('red', 256, 256, paintRed)),
    round,
    bowl,
    machine: std('#888479', { rough: 0.75, metal: 0.14, emissive: '#2D2B26' }),
    grime: std('#59554F', { rough: 0.83, emissive: '#302D29' }),
    grille: std('#383632', { rough: 0.83, emissive: '#282723' }),
    steel: std('#A29E90', { rough: 0.47, metal: 0.32, flat: false, emissive: '#3B3730' }),
    brass: std('#8D7454', { rough: 0.52, metal: 0.26, flat: false, emissive: '#31291E' }),
    glass: std('#1C2834', { rough: 0.08, metal: 0.55, flat: false }),
    canopy: Object.assign(std('#456074', { rough: 0.16, metal: 0.14, opacity: 0.19, flat: false }), { depthWrite: false }),
    lit: Object.assign(basic('#FFFFFF', { fog: false }), { map: texture('lit', 512, 256, paintLit, true) }),
    lamp: basic(WARM, { fog: false }),
    serviceLamp: std('#8D3B29', { rough: 0.66, emissive: '#A82211', ei: 0.83 }),
    redLamp: basic('#FF3A2E', { fog: false }),
  };
}

///////////////
// The saucer
///////////////

// The two faces, the rim's lips and the trench between them. Between the mandibles the saucer
// stops at NOTCH; the underside over the ramp is made finer and cut open where the ramp lies.
function saucer(g, m, k) {
  const face = (side, from, to, step) => {
    const out = [];
    for (let r = from; r < to - 1e-6; r += step) out.push(r);
    return out.concat([to]).map((r) => [r, side * halfAt(r)]);
  };
  const up = () => [0, 1, 0];
  const down = () => [0, -1, 0];
  const outOf = (p) => [p[0], 0, p[2] - ZC];
  // The middle of each face, raised a step into the hump the turret sits in.
  for (const side of [1, -1]) {
    const hump = side * (halfAt(0) + 0.08);
    sweep(g, side > 0 ? k.deck : k.belly, [[0, hump], [2.2, side * (halfAt(2.2) + 0.08)]], 0, TAU, 20, side > 0 ? up : down, { disk: side < 0 });
    sweep(g, m.plate, [[2.2, side * (halfAt(2.2) + 0.08)], [2.2, side * halfAt(2.2)]], 0, TAU, 20, outOf, { shadow: false });
  }
  // The upper face out to the rim.
  const upper = [2.2, 3.2, 5.8, 8.4, RIM].map((r) => [r, halfAt(r)]);
  sweep(g, k.deck, upper, SLOT, TAU - SLOT, 30, up, { docks: true, grooves: DECK_RUNS });
  // The lower face, in three: round to the ramp, over it (finer, cut open), and on round.
  const lower = upper.map(([r, y]) => [r, -y]);
  const hole = HOLE.map(([x, z]) => Math.atan2(x, z - ZC) + TAU);
  const [h0, h1] = [Math.min(...hole) - 0.07, Math.max(...hole) + 0.07];
  sweep(g, k.belly, lower, SLOT, h0, 26, down, { disk: true, docks: true, apertures: GEAR_WELLS });
  sweep(g, k.belly, face(-1, 2.2, 4.0, 1.8).concat(face(-1, 4.3, 9.25, 0.33), [[RIM, -halfAt(RIM)]]), h0, h1, 9, down, { cut: true, disk: true, docks: true, apertures: GEAR_WELLS });
  sweep(g, k.belly, lower, h1, TAU - SLOT, 10, down, { disk: true, docks: true, apertures: GEAR_WELLS });
  // Between the mandibles: the faces run to the back of the notch, square across, in two halves
  // so the uv does not wrap; and the sliver between the notch's back and each mandible's face.
  const back = ZC + NOTCH * Math.cos(SLOT);
  const u = (x, z, s) => Math.atan2(x, z - ZC) / TAU + (s < 0 ? 1 : 0);
  for (const side of [1, -1]) {
    const into = bin();
    const at = (x, z) => [x, MID + side * halfAt(Math.hypot(x, z - ZC)), z];
    for (const s of [-1, 1]) {
      const row = [ZC + 2.0, ZC + 4.5, back - 2.0, back];
      for (let i = 0; i < row.length - 1; i += 1) {
        const corners = [at(0, row[i]), at(s * JAW.inner, row[i]), at(s * JAW.inner, row[i + 1]), at(0, row[i + 1])];
        quad(into, corners, [0, side, 0], side < 0 ? corners.map(diskUV) : corners.map(([x, , z]) => [x === 0 ? (s < 0 ? 1 : 0) : u(x, z, s), 1 - Math.hypot(x, z - ZC) / RIM]));
      }
      const sliver = [at(s * NOTCH * Math.sin(SLOT), back), at(s * JAW.inner, back), at(s * JAW.inner, ZC + Math.sqrt(RIM * RIM - JAW.inner ** 2))];
      tri(into, sliver, [0, side, 0], side < 0 ? sliver.map(diskUV) : sliver.map(([x, , z]) => [u(x, z, s), 1 - Math.hypot(x, z - ZC) / RIM]));
    }
    put(g, into, side > 0 ? k.deck : k.belly, true);
  }
  // The back of the notch: the docking gear recessed in it.
  const gear = bin();
  block(gear, [0, MID, back - 0.05], AXES, [JAW.inner, halfAt(NOTCH), 0.05]);
  put(g, gear, k.grime);
  const fittings = bin();
  for (const x of [-0.5, 0, 0.5]) block(fittings, [x, MID, back + 0.05], AXES, [0.14, 0.38, 0.09], ['-w']);
  block(fittings, [0, MID + 0.55, back + 0.03], AXES, [0.9, 0.08, 0.06], ['-w']);
  put(g, fittings, k.machine);
  // The rim: the upper lip's edge, its underside, the trench's back, the lower lip; the front of
  // it is inside the mandibles.
  const edges = bin();
  const ledges = bin();
  const trench = bin();
  const ends = [0.68, Math.PI / 2 - DOCK_CUT, Math.PI / 2 + DOCK_CUT, TAU - Math.PI / 2 - DOCK_CUT, TAU - Math.PI / 2 + DOCK_CUT, TAU - 0.68];
  for (let i = 0; i < ends.length; i += 2) {
    const [from, to] = ends.slice(i, i + 2);
    const cols = Math.ceil((to - from) * 8);
    for (let j = 0; j < cols; j += 1) {
      const a = from + (to - from) * j / cols;
      const b = from + (to - from) * (j + 1) / cols;
      const face = ({ into, inner, outer, y0, y1, toward }) => {
        const uv = [[a / TAU, 1], [b / TAU, 1], [b / TAU, 0], [a / TAU, 0]];
        quad(into, [rimPoint(a, inner, y0), rimPoint(b, inner, y0), rimPoint(b, outer, y1), rimPoint(a, outer, y1)], toward, uv);
      };
      const { o } = rimFrame((a + b) / 2);
      for (const side of [1, -1]) {
        face({ into: edges, inner: RIM, outer: RIM, y0: side * halfAt(RIM), y1: side * BAND, toward: o });
        face({ into: ledges, inner: RIM, outer: LIP, y0: side * BAND, y1: side * BAND, toward: [0, -side, 0] });
      }
      face({ into: trench, inner: LIP, outer: LIP, y0: BAND, y1: -BAND, toward: o });
    }
  }
  for (let i = 0; i < edges.uv.length; i += 2) {
    edges.uv[i] *= TAU * RIM / 4;
    edges.uv[i + 1] = 0.35 + edges.uv[i + 1] * 0.045;
  }
  put(g, edges, k.plates);
  put(g, ledges, m.plate);
  put(g, trench, k.trench);
}

// Where a plate or greeble on a face of the saucer would sit on something more important.
function crowded(a, r, side) {
  const turn = wrap(a);
  const [x, z] = pol(turn, r);
  if (r < 2.7) return true;                                                                        // the turret's hump
  if (Math.abs(turn) < 0.74 && r > 6.4) return true;                                               // the mandibles' roots and the notch
  if (side > 0 && turn < -0.42 && turn > -1.3 && r > 5.4) return true;                             // the cockpit tube
  if (side > 0 && Math.abs(Math.abs(turn) - Math.PI) < 1.12 && r > 5.1 && r < 7.5) return true;    // the vents on the rear deck
  if (side > 0 && Math.abs(turn - DISH.a) < 0.34 && Math.abs(r - DISH.r) < 1.4) return true;       // the dish
  if (RINGS.some((b) => Math.abs(wrap(turn - b)) < 0.16) && r > 8.0) return true;                  // the docking rings' fairings
  if (BOXES.some((b) => Math.abs(wrap(turn - b)) < 0.14) && r > 8.0) return true;                  // the box fairings
  if (side < 0 && inHole(x, z)) return true;                                                       // the way in
  if (side < 0 && LEGS.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 1.3)) return true;          // the gear wells
  return false;
}

// Raised plates and greebles on both faces, in radial strips, denser toward the rim (01, 07, 08),
// a ring of them round the turret's hump, and the plating under the belly kept above CLEAR.
function plating(g, m, k) {
  const light = bin();
  const dark = bin();
  const steps = [3.3, 4.3, 5.1, 5.8, 6.4, 6.9, 7.4, 7.85, 8.25, 8.65, 9.0];
  for (let s = 0; s < 18; s += 1) {
    const a = (s / 18) * TAU + 0.05 + hash(s * 1.9) * 0.06;
    for (const [i, r] of steps.entries()) {
      const n = s * 13 + i;
      if (hash(n * 2.7) > 0.045 + i * 0.009 || crowded(a, r, 1) || DECK_RUNS.some((run) => Math.abs(wrap(a - run)) < 0.065)) continue;
      const pick = hash(n * 3.1);
      if (pick < 0.5) onFace(light, a + (hash(n * 4.3) - 0.5) * 0.03, r, 1, 0.35 + hash(n * 5.3) * 0.6, 0.06, 0.4 + hash(n * 7.7) * 0.5);
      else if (pick < 0.8) onFace(dark, a, r, 1, 0.16 + hash(n * 2.9) * 0.3, 0.1 + hash(n * 4.1) * 0.14, 0.22 + hash(n * 6.3) * 0.36);
      else onFace(light, a, r, 1, 0.1, 0.07, 0.9 + hash(n * 8.1) * 0.9);
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.1;
    if (Math.abs(wrap(a - DISH.a)) < 0.3) continue;
    onFace(i % 3 ? light : dark, a, 2.85, 1, 0.5, 0.12 + (i % 2) * 0.06, 0.3);
  }
  for (const a of DECK_RUNS) {
    onFace(light, a + 0.075, 5.35, 1, 0.33, 0.095, 1.8);
    onFace(light, a + 0.075, 7.6, 1, 0.38, 0.084, 1.95);
  }
  // Broad, chamfered ventral ribs radiate from the turret between the gear bays.
  const ribs = bin();
  const grille = bin();
  const red = bin();
  for (const [a, r, w, long] of [[0, 4.02, 1.12, 2.9], [0.94, 4.6, 1.42, 2.65], [1.8, 4.35, 1.05, 2.8], [2.8, 4.95, 1.49, 3.2], [-2.8, 4.95, 1.46, 3.1], [-0.93, 4.45, 0.98, 2.2]]) {
    const { p, t, d, n } = faceFrame(a, r, -1);
    const shell = bevel(w * 0.5, long * 0.5, 0.16);
    const step = shell.map(([x, z]) => [x * 0.87, z * 0.88]);
    loft(ribs, p, [t, d, n], step, shell, -0.045, 0.14 + 0.055 * hash(a), { tile: 2.4 });
  }
  for (const [i, [a, r, w, long]] of BELLY_BAYS.entries()) {
    const { p, t, d, n } = faceFrame(a, r, -1);
    if (r > LOW && p[1] < CLEAR + 0.08) continue;
    const axes = [t, d, n];
    const boxRim = bevel(w * 0.51, long * 0.5, 0.13);
    if (i < LEGS.length) {
      const { wide, long: length } = GEAR_WELLS[i];
      const opening = bevel(wide + 0.02, length + 0.02, 0.11);
      const pocket = bevel(wide - 0.052, length - 0.055, 0.09);
      const cap = bevel(wide + 0.16, length + 0.14, 0.15);
      loft(ribs, p, axes, cap, boxRim, -0.06, 0.095, { opening, tile: 2 });
      const at = ([u, v], h) => add(p, add(mul(t, u), add(mul(d, v), mul(n, h))));
      for (let j = 0; j < opening.length; j += 1) {
        const k = (j + 1) % opening.length;
        const [a, b] = [opening[j], opening[k]];
        quad(grille, [at(pocket[j], -0.29), at(pocket[k], -0.29), at(b, 0.095), at(a, 0.095)],
          add(mul(t, -a[0] - b[0]), mul(d, -a[1] - b[1])));
      }
      block(grille, add(p, mul(n, -0.294)), [t, n, d], [wide - 0.042, 0.013, length - 0.042], ['-v', '+u', '-u', '+w', '-w']);
      rod(grille, add(p, mul(n, -0.28)), add(p, mul(n, 0.24)), 0.16, 6);
    }
    if (i >= LEGS.length) {
      const service = i === 8 || i === 10 || i === 12;
      const inset = add(p, mul(n, service ? 0.081 : 0.048));
      block(grille, inset, [t, n, d], [w * 0.44, 0.042, long * 0.4], ['-v']);
      if (service) {
        const opening = bevel(w * 0.42, long * 0.33, 0.09);
        loft(ribs, p, axes, bevel(w * 0.47, long * 0.46, 0.13), boxRim, -0.035, 0.142, { opening, tile: 1.6 });
        for (let j = -2; j <= 2; j += 1) {
          block(red, add(inset, add(mul(n, 0.057), mul(d, j * long * 0.128))), [t, n, d],
            [w * 0.38, 0.011, 0.023], ['-v', '+u', '-u']);
          block(grille, add(inset, add(mul(n, 0.077), mul(d, (j + 0.5) * long * 0.128))), [t, n, d],
            [w * 0.42, 0.018, 0.020], ['-v']);
        }
      }
    }
  }
  // The short service loops hang between the ventral ribs, inside the low part of the belly.
  for (const [a, r, span, sag] of [[0.42, 3.4, 0.42, 0.22], [-1.35, 3.2, 0.32, 0.17]]) {
    const { p, t, d, n } = faceFrame(a, r, -1);
    const points = [[-1, 0.01], [-0.60, sag * 0.86], [0.52, sag], [1, 0.016]];
    const at = ([u, drop]) => add(add(add(p, mul(t, u * span)), mul(n, drop)), mul(d, u * 0.12));
    for (let i = 1; i < points.length; i += 1) rod(grille, at(points[i - 1]), at(points[i]), 0.029, 3);
  }
  put(g, light, m.plate, true);
  put(g, dark, k.grime);
  put(g, ribs, k.under);
  put(g, grille, k.services);
  put(g, red, k.serviceLamp);
}

function bevel(half, end, cut) {
  return [[-half + cut, -end], [half - cut, -end], [half, -end + cut], [half, end - cut],
    [half - cut, end], [-half + cut, end], [-half, end - cut], [-half, -end + cut]];
}

///////////////
// The rim
///////////////

// One fairing standing out of the rim at bearing a: a faceted box, its face square to the rim and
// its top sloping up into the deck (02, 04, 05).
function fairing(into, a, wide, opening = []) {
  const { t, up, o } = rimFrame(a);
  const front = bevel(wide, opening.length ? 1.02 : halfAt(RIM) + 0.05, 0.22);
  const rear = front.map(([u, v]) => [u * 1.24, Math.sign(v) * Math.max(Math.abs(v), halfAt(8.3) + 0.02)]);
  loft(into, [0, MID, ZC], [t, up, o], front, rear, 8.3, RIM + 0.06, { opening });
}

// The rim trench, angular fairings, dark drive grille and shielded floodlights.
function rim(g, m, k) {
  const light = bin();
  const mid = bin();
  const dark = bin();
  const pipes = bin();
  const skip = (a) => RINGS.some((b) => Math.abs(wrap(a - b)) < DOCK_CUT + 0.02) || BOXES.some((b) => Math.abs(wrap(a - b)) < 0.12) || (a < -0.6 && a > -1.12);
  for (const side of [1, -1]) {
    let a = 0.76;
    for (let n = 0; a < Math.PI - DRIVE.half - 0.10; n += 1) {
      const seed = n * 7 + (side > 0 ? 1 : 2);
      const span = 0.083 + 0.16 * hash(seed * 4.7);
      const at = side * (a + span * (0.24 + 0.25 * hash(seed + 5)));
      a += span;
      if (skip(at)) continue;
      const { t, up, o } = rimFrame(at);
      const axes = [t, up, o];
      const loc = (u, y, depth) => add(rimPoint(at, LIP + depth, y), mul(t, u));
      const wide = span * LIP * 0.44;
      const high = 0.12 + 0.23 * hash(seed * 2.1);
      const low = -0.12 - 0.21 * hash(seed * 3.7);
      const depth = 0.09 + 0.27 * hash(seed * 6.1);
      block(dark, loc(0, low * 0.22, 0.015 + depth * 0.24), axes, [wide * 0.94, BAND * (0.35 + 0.4 * hash(seed)), 0.038], ['-w', '+v', '-v']);
      block(n % 3 ? mid : light, loc(-wide * 0.22, high, depth * 0.63), axes, [wide * (0.50 + hash(seed + 4) * 0.27), 0.06 + depth * 0.25, depth * 0.57], ['-w']);
      if (n % 4 !== 1) block(mid, loc(wide * 0.27, low, depth * 0.75), axes, [wide * 0.39, 0.105, depth * 0.66], ['-w']);
      if (n % 3 !== 2) {
        rod(pipes, loc(-wide, low, depth * 0.71), loc(-wide * 0.18, low, depth * 0.71), 0.052, 4);
        rod(pipes, loc(-wide * 0.18, low, depth * 0.71), loc(wide * 0.74, high * 0.44, depth + 0.09), 0.052, 4);
      }
      if (n % 4 === 1) rod(light, loc(wide * 0.48, -0.35, 0.15), loc(wide * 0.48, 0.22, depth), 0.11, 6);
    }
  }
  // Astern, above and below the drive's grille: pipes and a few boxes.
  for (const y of [0.42, -0.42]) {
    let prev = null;
    for (let a = Math.PI - DRIVE.half - 0.04; a <= Math.PI + DRIVE.half + 0.05; a += 0.2) {
      const p = rimPoint(a, LIP + 0.08, y);
      if (prev && y > 0) rod(pipes, prev, p, 0.045, 4);
      prev = p;
    }
    for (let i = 0; i < 5; i += 1) {
      const a = Math.PI - DRIVE.half + 0.15 + i * 0.31;
      const { t, up, o } = rimFrame(a);
      block(i % 2 ? dark : mid, rimPoint(a, LIP + 0.07, y * 1.02), [t, up, o], [0.12 + hash(i * 3.3) * 0.1, 0.07, 0.07], ['-w']);
    }
  }
  put(g, light, k.steel);
  put(g, mid, k.machine);
  put(g, dark, k.services);
  put(g, pipes, k.machine);
  // The fairings, plated, with louvres and boxes on the faces of those without a ring.
  const shells = bin();
  const fronts = bin();
  for (const a of BOXES) {
    fairing(shells, a, 0.9);
    const { t, up, o } = rimFrame(a);
    for (let i = 0; i < 4; i += 1) block(fronts, rimPoint(a, RIM + 0.1, -0.5 + i * 0.22), [t, up, o], [0.6, 0.035, 0.04], ['-w', '-v']);
    block(fronts, add(rimPoint(a, RIM + 0.1, 0.48), mul(t, 0.35)), [t, up, o], [0.2, 0.12, 0.05], ['-w']);
  }
  put(g, shells, k.plates, true);
  put(g, fronts, k.services);
  // The sublight drive, landed: a dark grille all along the stern between the DRIVE bearings, its
  // upright mullions and its louvres. flight.js lights it in flight (44).
  const [d0, d1] = [Math.PI - DRIVE.half, Math.PI + DRIVE.half];
  const half = DRIVE.high / 2;
  sweep(g, k.grille, [[LIP + 0.04, half + 0.04], [LIP + 0.04, -half - 0.04]], d0, d1, 24, outOfRim, { shadow: false });
  const slats = bin();
  const round = { A: [0, 1, 0], E1: [0, 0, 1], E2: [1, 0, 0] };
  for (const y of [half * 0.55, 0, -half * 0.55]) turned(slats, [0, MID + y, ZC], [0, 1, 0], [[LIP + 0.06, 0.035], [RIM - 0.06, -0.035]], 9, outAndOn, { th0: d0, th1: d1, smooth: false, frame: round });
  put(g, slats, k.grille);
  const mullions = bin();
  for (let i = 0; i <= 7; i += 1) {
    const a = d0 + (i / 7) * (d1 - d0);
    const { t, up, o } = rimFrame(a);
    block(mullions, rimPoint(a, (LIP + RIM) / 2, 0), [t, up, o], [0.022, half + 0.04, (RIM - LIP) / 2 - 0.065], ['-w']);
  }
  for (const a of [d0, d1]) {
    const { t, up, o } = rimFrame(a);
    block(mullions, rimPoint(a, RIM - 0.08, 0), [t, up, o], [0.09, half + 0.1, 0.1], ['-w']);
  }
  put(g, mullions, k.grille);
  // Round floodlamps along the lower lip (04, 10).
  const lamps = bin();
  const bezels = bin();
  for (const side of [1, -1]) {
    for (let a = 0.84; a < Math.PI - DRIVE.half + 0.10; a += 0.27) {
      const at = side * a;
      if (RINGS.some((b) => Math.abs(wrap(at - b)) < DOCK_CUT * 1.05)) continue;
      const { o, t } = rimFrame(at);
      const c = rimPoint(at, RIM - 0.03, -halfAt(RIM) - 0.05);
      const down = [o[0] * 0.75, -0.66, o[2] * 0.75];
      const frame = { A: down, E1: t, E2: unit(cross(down, t)) };
      turned(bezels, c, down, [[0.148, -0.025], [0.106, 0.052]], 6, outAndOn, { frame });
      turned(lamps, c, down, [[0.106, 0.052], [0, 0.052]], 6, forward, { frame });
    }
  }
  put(g, bezels, k.machine);
  put(g, lamps, k.lamp);
}
const outOfRim = (p) => [p[0], 0, p[2] - ZC];

// Each docking port opens through its fairing into a ribbed throat around a closed coupling plate.
function dockingRings(g, m, k) {
  const shells = bin();
  const collar = bin();
  const inset = bin();
  const back = bin();
  const works = bin();
  const pipes = bin();
  const detail = bin();
  const segs = 16;
  const angle = (i) => i * TAU / segs;
  const circle = Array.from({ length: segs }, (_, i) => [Math.cos(angle(i)) * 0.885, Math.sin(angle(i)) * 0.885]);
  for (const a of RINGS) {
    fairing(shells, a, 1.25, circle);
    const { t, up, o } = rimFrame(a);
    const frame = { A: o, E1: t, E2: up };
    const c = rimPoint(a, DOCK_FLOOR, 0);
    const reach = DOCK_MOUTH - DOCK_FLOOR;
    const at = (u, v, depth) => add(c, add(mul(t, u), add(mul(up, v), mul(o, depth))));
    turned(collar, c, o, [[0.966, 0.23], [0.924, reach - 0.11], [0.905, reach], [0.874, reach]], segs, outAndOn, { frame });
    turned(inset, c, o, [[0.874, reach], [0.842, 0.44], [0.804, 0.14]], segs, (rad, A) => add(mul(rad, -1), mul(A, 0.25)), { frame });
    const uv = (u, v) => [0.5 + u / 1.48, 0.5 + v / 1.48];
    for (let i = 0; i < segs; i += 1) {
      const [a0, a1] = [angle(i), angle(i + 1)];
      const pts = [[0, 0], [0.74 * Math.cos(a0), 0.74 * Math.sin(a0)], [0.74 * Math.cos(a1), 0.74 * Math.sin(a1)]];
      tri(back, pts.map(([u, v]) => at(u * 1.10, v * 1.10, 0.225)), o, pts.map(([u, v]) => uv(u, v)));
      const radial = add(mul(t, Math.cos(a0)), mul(up, Math.sin(a0)));
      const tangent = add(mul(t, -Math.sin(a0)), mul(up, Math.cos(a0)));
      const on = (r, side, depth) => add(c, add(mul(radial, r), add(mul(tangent, side), mul(o, depth))));
      if (i % 2) continue;
      const corners = [on(0.75, -0.014, 0.11), on(0.808, -0.014, 0.51), on(0.808, 0.014, 0.51), on(0.75, 0.014, 0.11)];
      quad(works, corners, mul(radial, -1));
      quad(works, [corners[0], corners[1], on(0.83, -0.014, 0.51), on(0.78, -0.014, 0.11)], mul(tangent, -1));
    }
    // A hexagonal frame, ribbed lock plate, crossover rail and feed pipes.
    const hex = [[-0.34, -0.57], [0.28, -0.59], [0.46, -0.18], [0.31, 0.50], [-0.29, 0.59], [-0.49, 0.18]];
    for (const [i, [u, v]] of hex.entries()) {
      const [u1, v1] = hex[(i + 1) % hex.length];
      rod(works, at(u, v, 0.28), at(u1, v1, 0.28), 0.022, 4);
    }
    loft(detail, c, [t, up, o], bevel(0.24, 0.41, 0.10), bevel(0.28, 0.45, 0.11), 0.224, 0.35, { tile: 0.7 });
    block(detail, at(0, -0.04, 0.335), [t, up, o], [0.26, 0.09, 0.06], ['-w']);
    rod(pipes, at(-0.67, -0.23, 0.31), at(-0.44, 0.22, 0.39), 0.038, 5);
    for (const sign of [-1, 1]) {
      const y = sign * 0.24;
      block(detail, at(sign * 0.49, y, 0.33), [t, up, o], [0.067, 0.17, 0.082], ['-w']);
      rod(pipes, at(sign * 0.18, y * 2.5, 0.14), at(sign * 0.5, y * 1.55, 0.14), 0.035, 5);
      rod(pipes, at(sign * 0.5, y * 1.55, 0.14), at(sign * 0.56, y * 0.55, 0.14), 0.035, 5);
      block(works, at(0, y * 2.52, 0.213), [t, up, o], [0.24, 0.034, 0.04], ['-w']);
      turned(works, at(sign * 0.34, -y * 1.5, 0.30), o, [[0.105, 0], [0.10, 0.11], [0.068, 0.11]], 7, outAndOn, { frame });
      block(pipes, at(-sign * 0.48, -y * 0.64, 0.13), [t, up, o], [0.083, 0.105, 0.068], ['-w']);
    }
  }
  put(g, shells, k.plates, true);
  put(g, collar, k.grime);
  put(g, inset, k.machine);
  put(g, back, k.dock);
  put(g, works, k.steel);
  put(g, pipes, k.brass);
  put(g, detail, k.services);
}

///////////////
// The mandibles
///////////////

// The mandible's outer edge across the ship at z: square where it leaves the saucer, closing in
// toward the tip.
const jawEdge = (z) => (z < JAW.root ? EDGE.root : EDGE.tip + ((EDGE.root - EDGE.tip) * (JAW.tip - z)) / (JAW.tip - JAW.root));
const SKEW = Math.atan((EDGE.root - EDGE.tip) / (JAW.tip - JAW.root));

// The two forked arms: full rim depth, a top and a bottom plate standing out over the machinery
// trench along the outer side, as the rim's lips do (01, 02, 11); plated tops; the slot between.
function mandibles(g, m, k) {
  const slabs = bin();
  const under = bin();
  const rims = bin();
  const core = bin();
  const light = bin();
  const mid = bin();
  const dark = bin();
  const lamps = bin();
  const bezels = bin();
  const cups = bin();
  const top = JAW.half + 0.02;
  const lip = top - SIDEWALL.plate;
  const start = 4.0;
  const inset = SIDEWALL.recess / Math.cos(SKEW);
  const turnZ = JAW.root + ((SIDEWALL.recess - inset) * (JAW.tip - JAW.root)) / (EDGE.root - EDGE.tip);
  for (const side of [1, -1]) {
    const X = (x) => side * x;
    const end = JAW.tip - 0.53;
    const outline = [[JAW.inner, start], [EDGE.root, start], [EDGE.root, JAW.root],
      [jawEdge(end - 1.22), end - 1.22], [2.94, end - 0.66], [2.68, end - 0.15], [2.42, end],
      [1.73, end], [1.43, end - 0.28], [JAW.inner, end - 1.02]].map(([x, z]) => [X(x), z]);
    const inner = [[JAW.inner, start], [EDGE.root - SIDEWALL.recess, start], [EDGE.root - SIDEWALL.recess, turnZ],
      [2.83, end - 0.66], [2.51, end - 0.05], [1.65, end - 0.05], [JAW.inner, end - 1.02]].map(([x, z]) => [X(x), z]);
    const upper = [[2.32, 8.4, 0.47, 10], [2.15, 12.24, 0.34, 10]];
    const lower = Array.from({ length: 4 }, (_, i) => {
      const z = JAW.root + 0.95 + i * 1.37;
      return [jawEdge(z) - 0.48 - (i % 2) * 0.025, z, 0.14 + (i % 3) * 0.022, 6];
    });
    lower.push([jawEdge(11) - 0.94, 11, 0.12, 6]);
    const drill = (features, dir) => features.map(([x, z, radius, cols]) => {
      const facing = [0, dir, 0];
      const frame = { A: facing, E1: AXES[0], E2: AXES[2] };
      const at = [X(x), MID + dir * top, z];
      turned(bezels, at, facing, [[radius + 0.024, 0.008], [radius * 0.79, -0.072]], cols, (rad, A) => add(A, mul(rad, -0.38)), { frame });
      turned(cups, at, facing, [[radius * 0.79, -0.072], [0, -0.072]], cols, forward, { frame, smooth: false });
      if (dir > 0) {
        const axes = [AXES[0], AXES[2], facing];
        block(mid, add(at, [0, -0.063, 0]), axes, [radius * 0.65, radius * 0.12, 0.015], ['-w']);
        block(bezels, add(at, [0, -0.064, 0]), axes, [radius * 0.12, radius * 0.6, 0.016], ['-w']);
      }
      return Array.from({ length: cols }, (_, i) => [X(x) + radius * Math.cos(i * TAU / cols), z + radius * Math.sin(i * TAU / cols)]);
    });
    prism(slabs, outline, MID + lip, MID + top, { bottom: false, holes: drill(upper, 1), drill: 1 });
    prism(under, outline, MID - top, MID - lip, { top: false, holes: drill(lower, -1), drill: -1 });
    // The inboard face is punched through to paired round service wells.
    prism(core, inner, MID - lip, MID + lip, { tile: 2, top: false, bottom: false, openEdge: true });
    const z0 = inner[0][1], z1 = inner.at(-1)[1];
    const ports = [[8.22, -0.04, 0.31], [9.14, 0, 0.29]];
    const bore = ports.map(([z, y, r]) => Array.from({ length: 8 }, (_, i) => {
      const a = TAU * i / 8;
      return [z + r * Math.cos(a), y + r * Math.sin(a)];
    }));
    const face = [[z0, -lip], [z1, -lip], [z1, lip], [z0, lip]];
    const vector = (loop) => loop.map(([z, y]) => new THREE.Vector2(z, y));
    const points = face.concat(...bore);
    const intoSlot = [-side, 0, 0];
    const portX = X(JAW.inner);
    for (const keys of THREE.ShapeUtils.triangulateShape(vector(face), bore.map(vector))) {
      const corners = keys.map((key) => points[key]);
      tri(core, corners.map(([z, y]) => [portX, MID + y, z]), intoSlot, corners.map(([z, y]) => [z / 2, y + 0.5]));
    }
    const portFrame = { A: intoSlot, E1: AXES[2], E2: AXES[1] };
    for (const [z, y, r] of ports) {
      const c = [portX, MID + y, z];
      turned(bezels, c, intoSlot, [[r + 0.036, 0.008], [r * 0.86, -0.038]], 8, forward, { frame: portFrame });
      turned(cups, c, intoSlot, [[r * 0.86, -0.038], [r * 0.71, -0.105], [0, -0.105]], 8,
        (rad, axis) => add(axis, mul(rad, -0.5)), { frame: portFrame, smooth: false });
    }
    // The trench along the outer side: ribs, boxes and cans.
    const run = [-Math.sin(SKEW) * side, 0, Math.cos(SKEW)];
    const out = [Math.cos(SKEW) * side, 0, Math.sin(SKEW)];
    for (let i = 0; i < 9; i += 1) {
      const z = JAW.root + 0.29 + i * 0.76 + (hash(i * 2.3) - 0.5) * 0.26;
      const base = [X(jawEdge(z) - inset), MID, z];
      const seed = i * 5 + (side > 0 ? 3 : 4);
      const tall = 0.12 + hash(seed) * 0.4;
      const y = (hash(seed * 2.3) - 0.5) * (2 * lip - tall);
      const deep = 0.075 + hash(seed * 3.1) * 0.24;
      if (i % 3 === 0) block(dark, add(base, mul(out, 0.045)), [run, [0, 1, 0], out], [0.31, 0.48, 0.05], ['-w']);
      const pick = hash(seed * 5.9);
      if (hash(seed * 4.7) < 0.75) block(pick < 0.4 ? light : pick < 0.7 ? mid : dark, add(base, add(mul(out, deep / 2), [0, y, 0])), [run, [0, 1, 0], out], [0.12 + hash(seed * 6.1) * 0.09, tall / 2, deep / 2], ['-w']);
      else rod(light, add(base, add(mul(out, 0.14), [0, y, 0])), add(base, add(mul(out, 0.14), add([0, y, 0], mul(run, 0.34)))), 0.093, 6);
    }
    // The lines leave the rim together and end at separate housings.
    for (const [y, r, start, end] of [[-0.32, 0.052, 5.1, 9.4], [0.38, 0.048, 6.9, 10.68], [-0.12, 0.048, 10.2, 12.7]]) {
      const at = (z, dy = 0) => [X(jawEdge(z) - inset + 0.16), MID + y + dy, z];
      rod(mid, at(start), at(end - 0.6), r, 5);
      rod(mid, at(end - 0.6), at(end, 0.15), r, 5);
    }
    // The slot's walls: greebles along the inner face, toward the tip.
    for (const i of [2, 4, 6]) {
      const seed = 300 + i * 3 + side;
      block(i % 3 ? mid : dark, [X(JAW.inner - 0.05), MID + (hash(seed) - 0.5) * 0.8, 7.0 + i * 0.8], [[0, 0, 1], [0, 1, 0], [-side, 0, 0]], [0.18 + hash(seed * 2) * 0.12, 0.08 + hash(seed * 3) * 0.12, 0.06], ['-w']);
    }
    // A narrow end cap steps out between the receding armor skins.
    const head = [X(2.08), MID, JAW.tip];
    loft(dark, head, AXES, bevel(0.63, 0.41, 0.17), bevel(0.91, lip * 0.85, 0.18), -0.84, -0.35);
    loft(mid, head, AXES, bevel(0.48, 0.26, 0.11), bevel(0.63, 0.41, 0.17), -0.35, -0.065,
      { opening: bevel(0.42, 0.14, 0.065) });
    block(dark, [X(2.13), MID, JAW.tip - 0.11], AXES, [0.44, 0.149, 0.008], ['-w']);
    for (const [x, y, w] of [[1.76, 0.07, 0.086], [2.29, -0.05, 0.18]]) {
      block(mid, [X(x), MID + y, JAW.tip - 0.07], AXES, [w, 0.065, 0.07], ['-w']);
    }
    // Two raised armor steps flank the channel where the jaw breaks away from the crown.
    const axis = [AXES[0], AXES[2], AXES[1]];
    for (const [x, z, wide, long, rise] of [[4.04, 6.15, 0.49, 1.55, 0.46], [5.51, 6.13, 0.58, 1.11, 0.63]]) {
      const shoulder = [X(x), MID, z];
      const cover = bevel(wide, long, 0.19);
      loft(dark, shoulder, axis, cover, cover, top - 0.13, top + 0.15, { tile: 1.2 });
      loft(slabs, shoulder, axis, bevel(wide - 0.12, long - 0.21, 0.14), cover, top + 0.14, top + rise, { tile: 2.4 });
    }
    for (const [z, w] of [[5.86, 0.23], [6.71, 0.27], [7.27, 0.22]]) {
      block(mid, [X(4.75), MID + top + 0.017, z], AXES, [w, 0.035, 0.087], ['-v']);
    }
    // On top: long raised plates and a few greebles.
    for (const [x, z, w, l] of [[3.55, 8.1, 0.77, 2.4], [1.42, 8.6, 0.45, 1.6], [2.3, 10.55, 0.9, 2.0], [1.62, 12.65, 0.34, 0.96]]) block(light, [X(x), MID + top + 0.03, z], AXES, [w / 2, 0.03, l / 2], ['-v']);
    // Layered covers, conduit and the flush floodlights below each jaw.
    for (const [x, z, w, l] of [[1.96, 6.15, 0.7, 1.5], [2.35, 9.3, 0.9, 2.0], [1.7, 12.2, 0.5, 1.2], [3.72, 5.75, 0.8, 0.9]]) block(rims, [X(x), MID - top - 0.026, z], AXES, [w / 2, 0.03, l / 2], ['+v']);
    rod(mid, [X(1.35), MID - top - 0.06, 5.2], [X(1.35), MID - top - 0.06, 12.9], 0.05, 6);
    for (const [x, z] of [[3.05, 8.75], [2.54, 11.86]]) {
      const down = [0, -1, 0];
      const c = [X(x), MID - top - 0.012, z];
      turned(bezels, c, down, [[0.22, -0.015], [0.16, 0.048]], 10, outAndOn);
      turned(lamps, c, down, [[0.16, 0.048], [0, 0.048]], 10, forward, { smooth: false });
    }
  }
  // The fork narrows in section from the shoulders to the tips. The skins, the drilled recesses
  // and all their hardware share the same taper so the lamps stay seated in their bezels.
  const slope = -0.62 / (JAW.tip - JAW.root);
  for (const into of [slabs, under, rims, core, light, mid, dark, lamps, bezels, cups]) {
    for (let i = 0; i < into.position.length; i += 3) {
      const z = into.position[i + 2];
      const y = into.position[i + 1] - MID;
      const scale = 1 + Math.max(0, Math.min(JAW.tip, z) - JAW.root) * slope;
      into.position[i + 1] = MID + y * scale;
      const ny = into.normal[i + 1] / scale;
      const dz = z > JAW.root && z < JAW.tip ? y * slope : 0;
      const normal = unit([into.normal[i], ny, into.normal[i + 2] - ny * dz]);
      for (let axis = 0; axis < 3; axis += 1) into.normal[i + axis] = normal[axis];
    }
  }
  put(g, slabs, k.plates, true);
  put(g, under, k.under, true);
  put(g, rims, k.under);
  put(g, core, k.services);
  put(g, light, m.plate);
  put(g, mid, k.machine);
  put(g, dark, k.grime);
  put(g, bezels, k.steel);
  put(g, cups, k.services);
  put(g, lamps, k.lamp);
}

///////////////
// The cockpit
///////////////

// The cockpit pod on the starboard edge and the tube that joins it to the saucer: one cylinder of
// one girth, POD_R, ribbed and with conduits along its back; a banded collar where the tube meets
// the pod; the cone of framed panes and the round pane at the tip (02, 03, 04, 05, 39).
function cockpitPod(g, m, k) {
  const skin = bin();
  const plate = bin();
  const dark = bin();
  const collar = bin();
  const glass = bin();
  const red = bin();
  const lamps = bin();
  const frames = bin();
  // The access tube swings onto the nose axis before it reaches the pod's curved shoulder.
  const back = POD_BACK - 0.83;
  const bend = [
    { at: along(TUBE.from), r: POD_R, yaw: YAW },
    { at: along(2.96), r: POD_R, yaw: YAW },
    { at: along(1.96), r: POD_R - 0.016, yaw: -0.32 },
    { at: [AX + 0.32, AY, back - 0.91], r: POD_R - 0.078, yaw: -0.34 },
    { at: [AX + 0.09, AY, back - 0.42], r: POD_R - 0.16, yaw: -0.21 },
    { at: [AX, AY, back], r: POD_R - 0.19, yaw: 0 },
  ];
  const radial = (a, yaw) => [Math.cos(a) * Math.cos(yaw), Math.sin(a), -Math.cos(a) * Math.sin(yaw)];
  const point = (ring, a) => add(ring.at, mul(radial(a, ring.yaw), ring.r));
  const angles = [0.37, 0.71, 1.23, Math.PI / 2, Math.PI - 1.23, Math.PI - 0.71,
    ...Array.from({ length: 19 }, (_, i) => Math.PI - 0.37 + i * (Math.PI + 0.74) / 18)];
  for (let i = 0; i < bend.length - 1; i += 1) {
    const [a, b] = bend.slice(i, i + 2);
    for (let k = 1; k < angles.length; k += 1) {
      const [lo, hi] = angles.slice(k - 1, k + 1);
      const corners = [point(a, lo), point(a, hi), point(b, hi), point(b, lo)];
      const normals = [radial(lo, a.yaw), radial(hi, a.yaw), radial(hi, b.yaw), radial(lo, b.yaw)];
      quad(skin, corners, radial((lo + hi) / 2, b.yaw),
        [[lo / TAU, (a.at[2] - back) / 4.5], [hi / TAU, (a.at[2] - back) / 4.5],
          [hi / TAU, (b.at[2] - back) / 4.5], [lo / TAU, (b.at[2] - back) / 4.5]], normals);
    }
  }
  // Conduits along its back, and their brackets.
  for (const [off, lift, r] of [[-0.42, 1.38, 0.07], [0.0, 1.47, 0.09], [0.45, 1.36, 0.06]]) rod(dark, along(TUBE.to + 0.4, AY + lift, off), along(TUBE.from - 0.6, AY + lift, off), r, 6);
  for (let s = TUBE.to + 0.9; s < TUBE.from - 0.6; s += 1.9) block(plate, along(s, AY + 1.47), [[DIR[0], 0, DIR[1]], [0, 1, 0], [ACROSS[0], 0, ACROSS[1]]], [0.06, 0.08, 0.6]);
  // Two red lamps on the tube's outer flank, one over the other (10).
  const away = [-ACROSS[0], 0, -ACROSS[1]];
  for (const th of [-0.12, -0.45]) {
    const dir = add(mul(away, Math.cos(th)), [0, Math.sin(th), 0]);
    const base = add(along(2.0), mul(dir, POD_R - 0.01));
    turned(plate, base, dir, [[0.132, 0], [0.102, 0.049]], 8, outAndOn);
    turned(lamps, base, dir, [[0.087, 0.053], [0, 0.057]], 8, forward);
  }
  // A solid lower shell and crown, with separate rows of cut-in glass on each upper flank.
  const pod = { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] };
  const POD = [AX, AY, 0];
  const shoulder = POD_BACK + 0.75;
  const collarFrom = POD_BACK - 0.073;
  const podRadius = (z) => POD_R + (z <= shoulder
    ? 0.14 - 0.33 * ((shoulder - z) / (shoulder - back)) ** 2
    : 0.14 - 0.125 * ((z - shoulder) / (CONE - shoulder)) ** 2);
  const podNormal = (a, z) => {
    const slope = z <= shoulder ? 0.66 * (shoulder - z) / (shoulder - back) ** 2 : -0.25 * (z - shoulder) / (CONE - shoulder) ** 2;
    return unit([Math.cos(a), Math.sin(a), -slope]);
  };
  const onPod = (a, z, r = podRadius(z)) => [AX + r * Math.cos(a), AY + r * Math.sin(a), z];
  const podUV = (a, z) => [a / TAU, (z - back) / 4.5];
  const skinPatch = (corners, facing) => quad(skin, corners.map(([a, z]) => onPod(a, z)),
    facing, corners.map(([a, z]) => podUV(a, z)), corners.map(([a, z]) => podNormal(a, z)));
  const shell = (a0, a1, z0, z1) => {
    const facing = [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0];
    const corners = [[a0, z0(a0)], [a1, z0(a1)], [a1, z1], [a0, z1]];
    skinPatch(corners, facing);
  };
  const strip = (a0, a1, cols) => {
    for (let i = 0; i < cols; i += 1) {
      const lo = a0 + i * (a1 - a0) / cols;
      const hi = a0 + (i + 1) * (a1 - a0) / cols;
      shell(lo, hi, () => back, POD_BACK - 0.2);
      shell(lo, hi, () => POD_BACK - 0.2, shoulder);
      shell(lo, hi, () => shoulder, CONE);
    }
  };
  const bank = [0.37, 0.71, 1.23];
  strip(bank.at(-1), Math.PI - bank.at(-1), 2);
  strip(Math.PI - bank[0], TAU + bank[0], 18);
  const aft = [CONE - 1.23, CONE - 1.54, CONE - 1.89];
  for (const side of [1, -1]) {
    const angle = (a) => side > 0 ? a : Math.PI - a;
    for (let row = 0; row < bank.length - 1; row += 1) {
      const lo = angle(bank[row]);
      const hi = angle(bank[row + 1]);
      const from = [aft[row], aft[row + 1]];
      const to = [CONE - 0.09 - 0.09 * row, CONE - 0.18 - 0.09 * row];
      const face = [Math.cos((lo + hi) / 2), Math.sin((lo + hi) / 2), 0];
      const at = (u, v, radius) => {
        const blend = (a, b, t) => a + (b - a) * t;
        const za = blend(from[0], to[0], u);
        const zb = blend(from[1], to[1], u);
        const a = onPod(lo, za, podRadius(za) + radius);
        const b = onPod(hi, zb, podRadius(zb) + radius);
        return add(mul(a, 1 - v), mul(b, v));
      };
      shell(lo, hi, () => back, POD_BACK - 0.2);
      shell(lo, hi, () => POD_BACK - 0.2, shoulder);
      const rear = [[lo, shoulder], [hi, shoulder], [hi, from[1]], [lo, from[0]]];
      skinPatch(rear, face);
      shell(lo, hi, (a) => a === lo ? to[0] : to[1], CONE);
      const surface = (into, x0, x1, y0, y1, r) => quad(into, [at(x0, y0, r), at(x1, y0, r), at(x1, y1, r), at(x0, y1, r)], face);
      for (const v of [[0, 0.066], [0.92, 1]]) {
        for (const [a, b] of [[0, 0.35], [0.35, 0.69], [0.69, 1]]) surface(frames, a, b, v[0], v[1], 0.022);
      }
      for (const u of [[0, 0.035], [0.34, 0.371], [0.67, 0.701], [0.964, 1]]) surface(frames, u[0], u[1], 0.066, 0.92, 0.022);
      for (const u of [[0.025, 0.352], [0.36, 0.682], [0.69, 0.972]]) surface(glass, u[0], u[1], 0.049, 0.945, -0.019);
      // Reveal at the back and top of each aperture, from the painted shell to the recessed glass.
      quad(plate, [at(0, 0, 0.022), at(0, 1, 0.022), at(0, 1, -0.065), at(0, 0, -0.065)], pod.A);
      quad(plate, [at(0, 1, 0.022), at(1, 1, 0.022), at(1, 1, -0.065), at(0, 1, -0.065)], [0, -1, 0]);
    }
  }
  // The banded collar over the join, its rings at each end.
  turned(collar, [AX, AY, collarFrom], pod.A, [[podRadius(collarFrom) + 0.018, 0], [podRadius(POD_BACK) + 0.018, POD_BACK - collarFrom]], 24, outward, { frame: pod, v: (i) => i * 0.65 });
  const seam = (collarFrom + POD_BACK) / 2;
  turned(plate, [AX, AY, seam], pod.A, [[podRadius(seam - 0.03), -0.03], [podRadius(seam) + 0.023, 0],
    [podRadius(seam + 0.03), 0.03]], 20, outward, { frame: pod });
  // Service panels on the opaque lower flanks.
  for (const [f, z, l] of [[-1.0, 6.9, 1.18], [-2.1, 7.3, 0.8], [-0.37, 6.35, 0.6]]) {
    const dir = [Math.cos(f), Math.sin(f), 0];
    block(dark, add(POD, add(mul(dir, POD_R + 0.04), [0, 0, z])), [cross([0, 0, 1], dir), dir, [0, 0, 1]], [0.15, 0.06, l / 2], ['-v']);
  }
  turned(red, [AX, AY, POD_BACK + 0.16], pod.A, [[POD_R + 0.019, 0], [POD_R + 0.019, 0.74]], 3, outward, { frame: pod, th0: 1.43, th1: 1.70 });
  // The lit cockpit behind the panes: a lining of consoles and lamps inside the cylinder and the
  // cone, and a back wall, all facing in, seen through the glass from outside (39).
  const inner = bin();
  const fin = POD_R - 0.16;
  turned(inner, [AX, AY, POD_BACK + 0.1], pod.A, [[fin, 0], [fin, CONE - POD_BACK - 0.1]], 16, (rad) => mul(rad, -1), { frame: pod });
  turned(inner, [AX, AY, CONE], pod.A, [[fin, 0], [NOSE - 0.11, TIP - CONE - 0.11]], 16, (rad, A) => add(mul(rad, -1), mul(A, -0.4)), { frame: pod });
  turned(inner, [AX, AY, POD_BACK + 0.1], pod.A, [[0, 0], [fin, 0]], 16, forward, { frame: pod, smooth: false });
  // The cone of panes: glass from CONE to the round pane at the tip; a thick frame ring at CONE, a
  // ring near the tip with smaller panes inside it, and eight staggered mullions per course.
  const coneRoot = podRadius(CONE);
  const rAt = (z) => coneRoot + (NOSE - coneRoot) * coneTaper((z - CONE) / (TIP - CONE));
  const INNER = CONE + (TIP - CONE) * 0.62;
  const [chinFrom, chinTo] = CANOPY_CHIN;
  for (const [z0, z1] of [[CONE, INNER], [INNER, TIP]]) {
    const profile = [[rAt(z0), z0 - CONE], [rAt(z1), z1 - CONE]];
    const face = (rad, A) => add(rad, mul(A, (rAt(z0) - rAt(z1)) / (z1 - z0)));
    turned(glass, [AX, AY, CONE], pod.A, profile, 16, face, { frame: pod, th0: chinTo - TAU, th1: chinFrom });
  }
  const chin = [CONE, CONE + 0.25, INNER, TIP - 0.18, TIP];
  const chinProfile = chin.map((z) => [rAt(z), z - CONE]);
  turned(skin, [AX, AY, CONE], pod.A, chinProfile, 12, outAndOn, { frame: pod, th0: chinFrom, th1: chinTo });
  turned(glass, [AX, AY, TIP], pod.A, [[NOSE, 0], [0, 0]], 24, forward, { frame: pod, smooth: false });
  const frameRing = (z, thick, width, cols) => {
    const r = rAt(z);
    turned(plate, [AX, AY, z], pod.A, [[r + thick, -width], [r + thick, width]], cols, outward, { frame: pod });
    turned(plate, [AX, AY, z], pod.A, [[r + thick, width], [rAt(z + width) - 0.01, width]], cols, forward, { frame: pod, smooth: false });
    turned(plate, [AX, AY, z], pod.A, [[rAt(z - width) - 0.014, -width], [r + thick, -width]], cols, backward, { frame: pod, smooth: false });
  };
  frameRing(CONE + 0.032, 0.024, 0.031, 24);
  frameRing(INNER, 0.031, 0.032, 16);
  frameRing(TIP - 0.03, 0.039, 0.038, 20);
  const mullion = (th, za, zb) => {
    const dir = [Math.cos(th), Math.sin(th), 0];
    const a = add(POD, add(mul(dir, rAt(za) + 0.03), [0, 0, za]));
    const b = add(POD, add(mul(dir, rAt(zb) + 0.03), [0, 0, zb]));
    const ahead = unit(sub(b, a));
    const across = unit(cross(ahead, dir));
    block(frames, mul(add(a, b), 0.5), [across, cross(across, ahead), ahead], [0.05, 0.035, Math.hypot(...sub(b, a)) / 2], ['-v', '+w', '-w']);
  };
  for (let i = 0; i < 5; i += 1) {
    mullion(-Math.PI / 8 + (i * Math.PI) / 4, CONE + 0.08, INNER);
    mullion((i * Math.PI) / 4, INNER, TIP - 0.04);
  }
  put(g, skin, k.skin, true);
  put(g, plate, m.plate);
  put(g, frames, k.under);
  put(g, dark, k.services);
  put(g, collar, k.collar);
  put(g, inner, k.lit);
  put(g, glass, k.canopy);
  put(g, red, k.red);
  put(g, lamps, k.redLamp);
}

///////////////
// The turrets, the dish, the vents
///////////////

// The quad laser turret, low in its housing in the hump: a short round housing, a flattened dome
// with the gunner's window, and the twin cannon either side pointing forward. side 1 is the
// dorsal turret, -1 the ventral, whose dome keeps its lowest point at 0.45 or more (01, 07, 09).
function turret(g, m, k, side) {
  const shell = bin();
  const dark = bin();
  const glass = bin();
  const y = MID + side * (halfAt(0) + 0.08);
  const c = [0, y, ZC];
  const s = [0, side, 0];
  const lift = side > 0 ? 0.18 : 0.12;
  const dome = 0.95;
  const flat = side > 0 ? 0.5 : 0.42;
  turned(shell, c, s, [[1.45, -0.02], [1.45, lift]], 18, outward);
  turned(shell, c, s, [[1.45, lift], [1.0, lift]], 18, forward, { smooth: false });
  turned(shell, c, s, [0, 0.48, 0.95, Math.PI / 2].map((f) => [dome * Math.cos(f), lift + dome * flat * Math.sin(f)]), 12, (rad, A) => add(rad, mul(A, 0.6)));
  turned(glass, add(c, mul(s, lift + dome * flat + 0.005)), s, [[0.3, 0], [0, 0]], 12, forward, { smooth: false });
  const gun = y + side * (lift + 0.22);
  for (const x of [-0.82, 0.82]) {
    block(shell, [x, gun, ZC + 0.15], AXES, [0.15, 0.16, 0.48]);
    for (const dy of [-0.08, 0.08]) {
      rod(dark, [x, gun + dy, ZC + 0.6], [x, gun + dy, ZC + 2.0], 0.045, 6);
      block(dark, [x, gun + dy, ZC + 2.0], AXES, [0.07, 0.05, 0.1], ['-w', '-v']);
    }
  }
  block(dark, [0, gun, ZC + 0.15], AXES, [0.7, 0.06, 0.2]);
  put(g, shell, k.round, true);
  put(g, dark, m.dark);
  put(g, glass, k.glass);
}

// The round dish to port forward of the turret: a shallow bowl on a yoke standing up off the deck,
// leaning back by DISH.tilt, ribbed behind, with its feed horn held out on struts (01, 03, 07, 08).
function sensorDish(g, m, k) {
  const [x, z] = pol(DISH.a, DISH.r);
  const deck = MID + halfAt(DISH.r);
  const R = DISH.radius;
  const centre = deck + R * Math.cos(DISH.tilt) + 0.3;
  const yaw = -1.34;
  const base = [x, centre, z - 0.25];
  const stand = hinge(g, ...base);
  stand.rotation.y = yaw;
  const yoke = bin();
  const post = bin();
  // The yoke: a pedestal on the deck, a post, a cross bar and the fork up to the pivots.
  block(yoke, [0, deck - centre + 0.12, 0.25], AXES, [0.45, 0.14, 0.45], ['-v']);
  rod(post, [0, deck - centre + 0.2, 0.25], [0, -1.05, 0], 0.14, 8);
  block(yoke, [0, -1.05, 0], AXES, [R + 0.12, 0.08, 0.12]);
  for (const sx of [-1, 1]) {
    block(yoke, [sx * (R + 0.08), -0.52, 0], AXES, [0.06, 0.55, 0.1]);
    rod(post, [sx * (R + 0.15), 0, 0], [sx * (R - 0.05), 0, 0], 0.1, 8);
  }
  put(stand, yoke, k.plates, true);
  put(stand, post, k.machine);
  // The yoke faces forward-starboard and the bowl tilts back on its pivots.
  const mount = hinge(stand, 0, 0, 0);
  mount.rotation.x = -DISH.tilt;
  const bowl = bin();
  const ribs = bin();
  const horn = bin();
  const deep = 0.48;
  const surface = (f) => deep * f * f - 0.2;
  turned(bowl, [0, 0, 0], [0, 0, 1], [0, 0.37, 0.71, 1].map((f) => [R * f, surface(f)]), 20, (rad, A) => add(A, mul(rad, -0.4)), { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] } });
  turned(bowl, [0, 0, 0], [0, 0, 1], [[R, surface(1)], [R + 0.03, surface(1) - 0.13]], 20, outward, { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] } });
  for (let i = 0, j = 0; i < bowl.position.length; i += 3, j += 2) {
    bowl.uv[j] = 0.5 + bowl.position[i] / (2.11 * R);
    bowl.uv[j + 1] = 0.5 + bowl.position[i + 1] / (2.11 * R);
  }
  // Ten ribs and two concentric rings stand off the bowl (02, 03).
  for (let i = 0; i < 8; i += 1) {
    const th = (i / 8) * TAU;
    const dir = [Math.cos(th), Math.sin(th), 0];
    const point = (f) => add(mul(dir, R * f), [0, 0, surface(f) + 0.03]);
    rod(ribs, point(0.12), point(0.55), 0.028, 3);
    rod(ribs, point(0.55), point(0.97), 0.028, 3);
  }
  const rimRib = R * 0.86;
  turned(ribs, [0, 0, surface(0.86) + 0.03], [0, 0, 1], [[rimRib - 0.035, 0], [rimRib, 0.04], [rimRib + 0.035, 0]],
    10, forward, { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] }, smooth: false });
  turned(ribs, [0, 0, -0.32], [0, 0, 1], [[0, 0], [0.24, 0], [0.24, 0.12]], 10, (rad, A) => add(rad, mul(A, -1)), { smooth: false });
  // The feed horn on the axis and its three struts from the rim.
  turned(ribs, [0, 0, -0.20], [0, 0, 1], [[0.43, 0.01], [0.36, 0.095], [0.33, 0.19], [0.24, 0.205]], 10, outAndOn);
  const tip = [0, 0, deep + 0.75];
  turned(horn, [0, 0, -0.2], [0, 0, 1], [[0.23, 0], [0.22, 0.08], [0.13, 0.15], [0.06, 0.15], [0.06, deep + 0.6], [0.13, deep + 0.75], [0, deep + 0.78]], 8, (rad, A) => add(rad, mul(A, 0.3)), { smooth: false });
  for (let i = 0; i < 3; i += 1) {
    const th = Math.PI / 2 + (i / 3) * TAU;
    rod(horn, [R * 0.92 * Math.cos(th), R * 0.92 * Math.sin(th), surface(0.92)], tip, 0.025, 4);
  }
  put(mount, bowl, k.bowl, true);
  put(mount, ribs, k.machine);
  put(mount, horn, m.dark);
  return mount;
}

// Six round heat vents in an arc on the rear deck, three each side of the centre line: a raised
// rim, the dark well and its radial louvres (07).
function vents(g, m, k) {
  const rims = bin();
  const wells = bin();
  const louvres = bin();
  for (const off of VENTS) {
    const { p, t, n, d } = faceFrame(Math.PI + off, 6.3, 1);
    const frame = { A: n, E1: t, E2: d };
    turned(rims, p, n, [[0.92, -0.02], [0.88, 0.24], [0.75, 0.23]], 8, outAndOn, { frame, smooth: false });
    turned(wells, p, n, [[0.75, 0.23], [0.71, 0.043], [0, 0.043]], 8, (rad, axis) => add(axis, mul(rad, -0.7)), { frame, smooth: false });
    for (let i = 0; i < 8; i += 1) {
      const th = (i / 8) * TAU + off * 0.24;
      const dir = add(mul(t, Math.cos(th)), mul(d, Math.sin(th)));
      const across = mul(cross(dir, n), 0.058);
      const near = add(add(p, mul(n, 0.092)), mul(dir, 0.14));
      const far = add(add(p, mul(n, 0.058)), mul(dir, 0.747));
      const leading = add(across, mul(n, 0.085));
      quad(louvres, [sub(near, across), add(near, leading), add(far, leading), sub(far, across)], n);
    }
    turned(louvres, p, n, [[0.19, 0.055], [0.14, 0.19], [0, 0.19]], 5, outAndOn, { frame });
  }
  put(g, rims, m.plate, true);
  put(g, wells, k.grille);
  put(g, louvres, k.machine);
}

///////////////
// The landing gear
///////////////

// An articulated shoe and twin hydraulic cylinders, kept together while the leg folds away.
function landingLeg(gear, k, x, z) {
  const top = bellyAt(x, z);
  const a = Math.atan2(x, z - ZC);
  const t = [Math.cos(a), 0, -Math.sin(a)];
  const o = [Math.sin(a), 0, Math.cos(a)];
  const up = [0, 1, 0];
  const axes = [t, up, o];
  const face = [t, o, up];
  const at = (u, y, w = 0) => add([x, y, z], add(mul(t, u), mul(o, w)));
  const plate = bin();
  const dark = bin();
  const metal = bin();
  const rings = bin();
  loft(dark, at(0, 0), face, bevel(0.57, 0.43, 0.095), bevel(0.63, 0.46, 0.1), 0, 0.10, { tile: 1.6 });
  loft(plate, at(0, 0), face, bevel(0.36, 0.28, 0.075), bevel(0.51, 0.36, 0.09), 0.085, 0.23, { tile: 1.4 });
  block(plate, at(0, 0.42), axes, [0.41, 0.13, 0.24], ['-v']);
  block(dark, at(0, top - 0.36, -0.10), axes, [0.15, 0.22, 0.17], ['+v']);
  // Independent polish and dull collars keep both pistons readable beneath the belly.
  for (const s of [-1, 1]) {
    const u = s * 0.28;
    rod(metal, at(u, 0.40, 0.065), at(u, top - 0.18, 0.065), 0.113, 6);
    rod(dark, at(u, 0.73, 0.065), at(u, top - 0.22, 0.065), 0.147, 6);
    turned(metal, at(u, top - 0.33, 0.065), up, [[0.15, -0.12], [0.19, -0.07], [0.19, 0.05], [0.14, 0.11]], 5, outAndOn);
    rod(rings, at(u, 0.48, -0.07), at(u, 0.48, 0.24), 0.106, 6);
    turned(rings, at(u, 0.66, 0.065), up, [[0.113, -0.025], [0.185, 0.0], [0.185, 0.09]], 6, (rad, w) => add(rad, mul(w, -0.3)));
    rod(plate, at(s * 0.51, 0.13, -0.17), at(s * 0.27, 0.5, -0.17), 0.076, 3);
    const hose = [at(s * 0.33, top - 0.12, -0.18), at(s * 0.60, top - 0.36, -0.22),
      at(s * 0.63, 0.67, -0.18), at(s * 0.49, 0.52, -0.09), at(s * 0.37, 0.60, 0)];
    for (let i = 1; i < hose.length; i += 1) rod(dark, hose[i - 1], hose[i], 0.041, 3);
  }
  rod(rings, at(-0.48, top - 0.18, 0.065), at(0.48, top - 0.18, 0.065), 0.12, 6);
  put(gear, plate, k.under, true);
  put(gear, dark, k.grime);
  put(gear, metal, k.steel);
  put(gear, rings, k.brass);
}

///////////////
// The ramp
///////////////

// The ramp's tread, as the owner walks up it: worn deck plate between the rails, lit by its
// own paint so that it looks the same from outside and from within once the hull is hidden.
function tread(pen, w, h) {
  pen.fillStyle = '#5E5B55';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = hash(i * 3.7) < 0.5 ? '#57544E' : '#66625B';
    pen.fillRect(w * hash(i * 1.3), h * hash(i * 2.9), w * (0.04 + hash(i * 5.1) * 0.1), h * (0.1 + hash(i * 6.7) * 0.3));
  }
  pen.fillStyle = '#96815A';
  for (const y of [h * 0.015, h * 0.95]) {
    for (const x of [0.12, 0.72]) pen.fillRect(x * w, y, w * 0.16, h * 0.035);
  }
  pen.fillStyle = '#3A3834';
  pen.fillRect(0, h * 0.05, w, h * 0.03);
  pen.fillRect(0, h * 0.92, w, h * 0.03);
}

// The ramp itself, from its hinge, x down its length, z across it, its top face at y -0.09: the
// board, thicker, with skirts down its sides, treads across it, a step lip at its foot, the lamp
// boxes at its sides and the painted tread on top (15, 16). 1.3 wide, RAMP_LONG long.
function rampBoard(board, m, k) {
  const plate = bin();
  const dark = bin();
  const lamps = bin();
  const toe = RAMP_LONG - 0.48;
  block(plate, [toe / 2, -0.134, 0], AXES, [toe / 2, 0.044, 0.65]);
  loft(plate, [0, -0.088, 0], [AXES[2], AXES[1], AXES[0]],
    [[-0.64, -0.013], [0.64, -0.013], [0.64, 0], [-0.64, 0]],
    [[-0.65, -0.088], [0.65, -0.088], [0.65, 0], [-0.65, 0]], toe, RAMP_LONG);
  for (const side of [-1, 1]) {
    block(plate, [toe / 2, -0.105, side * 0.66], AXES, [toe / 2 - 0.05, 0.032, 0.027]);
    block(dark, [RAMP_LONG - 0.42, -0.14, side * 0.72], AXES, [0.19, 0.06, 0.048]);
    block(lamps, [RAMP_LONG - 0.42, -0.14, side * 0.755], AXES, [0.09, 0.035, 0.006], [side > 0 ? '-w' : '+w']);
  }
  for (let i = 1; i <= 8; i += 1) block(dark, [i * toe / 9, -0.078, 0], AXES, [0.025, 0.012, 0.58], ['-v']);
  block(plate, [0.05, -0.15, 0], AXES, [0.05, 0.06, 0.64]);
  put(board, plate, m.plate);
  put(board, dark, m.dark);
  put(board, lamps, k.lamp);
  sign(board, RAMP_LONG, 1.26, tread, { x: RAMP_LONG / 2, y: -0.088, z: 0, rx: -Math.PI / 2, ppm: 64 });
}

// The boarding ramp, under the starboard side aft of the cockpit tube. Its hinge is at its
// top end; shut, it lies flush with the belly over the way in, and a lit panel closes the
// way in above it. That panel is put away while the ramp is open.
function ramp(g, m, k) {
  const yaw = hinge(g, ...HINGE);
  yaw.rotation.y = Math.atan2(-Math.cos(RAMP_HEADING), Math.sin(RAMP_HEADING));
  const well = hinge(yaw, 0, 0, 0);
  well.rotation.z = STOW;
  sign(well, RAMP_LONG, 1.3, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, w, 0);
    light.addColorStop(0, '#FFF0D2');
    light.addColorStop(0.55, '#B8A47E');
    light.addColorStop(1, '#3C362C');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1C1A17';
    pen.fillRect(0, 0, w, h * 0.08);
    pen.fillRect(0, h * 0.92, w, h * 0.08);
  }, { x: RAMP_LONG / 2, y: -0.045, z: 0, rx: Math.PI / 2, ppm: 48 });
  const board = hinge(yaw, 0, 0, 0);
  rampBoard(board, m, k);
  board.rotation.z = STOW;
  return { ramp: board, well };
}

export function build(g, m) {
  const k = materials(m);
  saucer(g, m, k);
  plating(g, m, k);
  rim(g, m, k);
  dockingRings(g, m, k);
  mandibles(g, m, k);
  cockpitPod(g, m, k);
  turret(g, m, k, 1);
  turret(g, m, k, -1);
  sensorDish(g, m, k);
  vents(g, m, k);
  // Five landing legs in a ring round the middle of the belly (plan.js LEGS).
  for (const [x, z] of LEGS) landingLeg(leg(g, [x, bellyAt(x, z), z]), k, x, z);
  return ramp(g, m, k);
}
