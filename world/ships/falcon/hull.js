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
import { THREE, std, basic, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg } from '../stock.js';
import { hash, bin, quad, block, rod, mesh, unit, weathering } from './kit.js';
import {
  MID, ZC, RIM, SECTION, NOTCH, SLOT, AX, AY, POD_R, POD_BACK, CONE, TIP, NOSE, YAW, DIR, ACROSS, TUBE, DISH, DRIVE, LEGS, SIDEWALL,
  RING_IN, RING_OUT, RING_MID, FLOOR, ROOF, DECK, ARC, RAMP_AT, RAMP_R, RAMP_LONG, RAMP_HEADING, STOW, DOWN, LIFT, OUT, SIDE, HALF,
  SEAT, HINGE, HOLE, JAW, LOW, halfAt, pol, along, rampPoint, overRamp, rampCross, bellyAt, inHole,
} from './plan.js';

// The hull's measurements are plan.js's; they are given here as well for the files that read
// them from the hull.
export {
  MID, ZC, RIM, SECTION, NOTCH, AX, AY, POD_R, POD_BACK, CONE, TIP, NOSE, YAW, DIR, ACROSS, TUBE, DISH, DRIVE, LEGS, SIDEWALL,
  RING_IN, RING_OUT, RING_MID, FLOOR, ROOF, DECK, ARC, RAMP_AT, RAMP_R, RAMP_LONG, RAMP_HEADING, STOW, DOWN, LIFT, OUT, SIDE, HALF,
  SEAT, HINGE, HOLE, halfAt, pol, along, rampPoint, overRamp, rampCross, bellyAt, inHole,
} from './plan.js';

const TAU = Math.PI * 2;
const LIP = RIM - SIDEWALL.recess;                      // the machinery band's face, set in behind the plate lips
const BAND = halfAt(RIM) - SIDEWALL.plate;              // the band's half height, between the lips
const CLEAR = 1.82;                                     // what hangs under the belly keeps this over the deck outside LOW (plan.js PORCH)
const EDGE = { root: 6.0, tip: 3.4 };                   // a mandible's outer edge across the ship, where it leaves the saucer and at its tip
const WARM = '#FFE4B6';                                 // the lamps under the rim
const VENTS = [-0.86, -0.52, -0.18, 0.18, 0.52, 0.86];  // the vents on the rear deck, bearings off dead astern
const RINGS = [Math.PI / 2, -Math.PI / 2];              // the docking rings, one in each beam
const BOXES = [-1.2, 0.86];                             // the box fairings: aft of the tube's root, and to port by the mandible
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
function loft(into, c, axes, front, rear, w0, w1, tile = 2) {
  const [U, V, W] = axes;
  const at = (u, v, w) => [0, 1, 2].map((d) => c[d] + u * U[d] + v * V[d] + w * W[d]);
  const mid = front.reduce((s, [u, v]) => [s[0] + u / front.length, s[1] + v / front.length], [0, 0]);
  const pf = front.map(([u, v]) => at(u, v, w1));
  const pr = rear.map(([u, v]) => at(u, v, w0));
  const planar = ([u, v]) => [u / tile, v / tile];
  for (let i = 1; i < front.length - 1; i += 1) tri(into, [pf[0], pf[i], pf[i + 1]], W, [front[0], front[i], front[i + 1]].map(planar));
  for (let i = 0; i < front.length; i += 1) {
    const j = (i + 1) % front.length;
    const out = [front[i][0] + front[j][0] - 2 * mid[0], front[i][1] + front[j][1] - 2 * mid[1]];
    const facing = add(mul(U, out[0]), mul(V, out[1]));
    const long = Math.hypot(front[j][0] - front[i][0], front[j][1] - front[i][1]) / tile;
    quad(into, [pr[i], pr[j], pf[j], pf[i]], facing, [[0, 0], [long, 0], [long, (w1 - w0) / tile], [0, (w1 - w0) / tile]]);
  }
}

// A slab over a convex outline of [x, z] points, from y0 up to y1. uv in metres over `tile`.
function prism(into, outline, y0, y1, { tile = 4, bottom = true } = {}) {
  const mid = outline.reduce((s, [x, z]) => [s[0] + x / outline.length, s[1] + z / outline.length], [0, 0]);
  const flat = ([x, z]) => [x / tile, z / tile];
  for (let i = 1; i < outline.length - 1; i += 1) {
    const three = [outline[0], outline[i], outline[i + 1]];
    tri(into, three.map(([x, z]) => [x, y1, z]), [0, 1, 0], three.map(flat));
    if (bottom) tri(into, three.map(([x, z]) => [x, y0, z]), [0, -1, 0], three.map(flat));
  }
  for (let i = 0; i < outline.length; i += 1) {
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
      quad(into, corners, face(mul(add(ra, rb), 0.5), A), uvs, normals);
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

// A surface of revolution round the saucer's middle between bearings a0 and a1, through the
// profile [[r, y], ...] (y over MID), `cols` columns round, as one indexed mesh with smooth
// normals. Each piece faces `facing(point)`. With `cut`, the cells whose middle lies in HOLE are
// left out and the points inside it moved onto its edge, so the edge runs clean. uv: the bearing
// over TAU, and `v(r, y)`.
function sweep(parent, material, profile, a0, a1, cols, facing, { v = (r) => 1 - r / RIM, cut = false, shadow = true } = {}) {
  const n = profile.length;
  const points = [];
  const uvs = [];
  for (let j = 0; j <= cols; j += 1) {
    const a = a0 + ((a1 - a0) * j) / cols;
    const u = j === cols && Math.abs(a1 - TAU) < 1e-9 ? 1 : (((a % TAU) + TAU) % TAU) / TAU;
    for (const [r, y] of profile) {
      const [x, z] = pol(a, r);
      points.push([x, MID + y, z]);
      uvs.push([u, v(r, y)]);
    }
  }
  const index = (i, j) => j * n + i;
  const kept = [];
  for (let j = 0; j < cols; j += 1) {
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
    }
  }
  const order = [];
  for (const [p0, p1, p2, p3] of kept) {
    const [a, b, c, d] = [p0, p1, p2, p3].map((k) => points[k]);
    const normal = cross(sub(c, a), sub(d, b));
    const middle = mul(add(add(a, b), add(c, d)), 0.25);
    order.push(...(dot(normal, facing(middle)) >= 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]));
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

// A saucer face, as uv maps it: across the canvas the bearing round from the nose, down it the
// radius out to the rim. Plates in rings and radial strips, each weathered (kit.js weathering),
// dark radial seams, the rust-red patches faded and chipped, and scorch astern and round the vents.
function paintFace(pen, w, h, top) {
  const X = (a) => ((((a % TAU) + TAU) % TAU) / TAU) * w;
  const Y = (r) => (r / RIM) * h;
  pen.fillStyle = top ? '#F2F0EA' : '#DAD7CF';
  pen.fillRect(0, 0, w, h);
  const rings = top ? [0, 2.2, 3.2, 4.5, 5.8, 7.1, 8.4, 9.6] : [0, 2.5, 3.6, 4.8, 6.0, 7.2, 8.4, 9.6];
  for (let i = 1; i < rings.length - 1; i += 1) {
    const [r0, r1] = [rings[i], rings[i + 1]];
    const count = Math.round((TAU * (r0 + r1)) / 2 / 1.9);
    const start = hash(i * 7.3);
    for (let k = 0; k < count; k += 1) {
      const a = ((k + start) / count) * TAU;
      const aft = Math.abs(wrap(a - Math.PI)) < DRIVE.half + 0.15 && r0 >= 7.1;
      pen.save();
      pen.translate(X(a), Y(r0));
      weathering(pen, w / count, Y(r1) - Y(r0), { cols: 2 + (k % 2), rows: 2, seed: i * 59 + k + (top ? 0 : 900), scorch: aft ? 0.55 : 0 });
      pen.restore();
      pen.fillStyle = 'rgba(48,45,40,0.6)';
      pen.fillRect(X(a) - 1, Y(r0), 2, Y(r1) - Y(r0));
    }
    pen.fillRect(0, Y(r0) - 1, w, 2);
  }
  // Dark seams running out from the middle: the trenches the films show across the top (01).
  pen.fillStyle = top ? 'rgba(40,38,34,0.7)' : 'rgba(30,29,27,0.6)';
  for (let k = 0; k < 24; k += 1) pen.fillRect(X((k / 24) * TAU + 0.07) - 2, Y(3.2), 4, Y(9.45) - Y(3.2));
  // A few plates a shade off.
  for (let i = 0; i < 70; i += 1) {
    const a = hash(i * 3.1 + (top ? 0 : 50)) * TAU;
    const r = 3.4 + hash(i * 5.7) * 5.8;
    const span = (0.4 + hash(i * 2.3) * 0.9) / r;
    pen.fillStyle = hash(i * 4.9) < 0.5 ? 'rgba(255,253,245,0.16)' : 'rgba(60,56,50,0.13)';
    pen.fillRect(X(a), Y(r), (span / TAU) * w, Y(0.4 + hash(i * 6.1) * 0.8));
  }
  if (top) {
    // The faded red: a faint purple-red stripe by the turret and two small patches, greyed and
    // chipped back to the grey (07; the board marks the rest unverified).
    for (const [a, r, wide, long, seed] of [[0.95, 3.7, 0.28, 1.7, 2], [-0.48, 5.6, 0.8, 1.2, 1], [-2.25, 4.8, 0.55, 0.7, 4]]) {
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
    // Scorch round the vents on the rear deck.
    for (const k of VENTS) scorch(pen, X(Math.PI + k), Y(6.3), (1.6 / (6.3 * TAU)) * w, Y(1.6), 0.5);
  } else {
    // The recessed bays: the gear wells round each leg and a ring of service bays (09, 12).
    for (const [x, z] of LEGS) {
      const a = Math.atan2(x, z - ZC);
      const r = Math.hypot(x, z - ZC);
      bay(pen, X(a - 1.0 / r), Y(r - 0.85), (2.0 / r / TAU) * w, Y(1.7));
    }
    for (const [a, r, wide, long] of [[0.35, 4.3, 1.4, 1.0], [-0.35, 4.3, 1.4, 1.0], [1.3, 4.6, 1.6, 1.1], [-1.25, 3.9, 1.2, 0.9], [2.7, 4.2, 1.5, 1.0], [-2.7, 4.2, 1.5, 1.0], [1.95, 8.7, 1.3, 0.7], [-2.6, 8.7, 1.3, 0.7]]) {
      bay(pen, X(a - wide / 2 / r), Y(r - long / 2), (wide / r / TAU) * w, Y(long));
    }
    pen.fillStyle = 'rgba(40,38,35,0.8)';
    pen.fillRect(0, Y(2.35) - 2, w, 4);
    for (let k = 0; k < 8; k += 1) scorch(pen, X(Math.PI + (k - 3.5) * 0.26), Y(9.2), (1.4 / (9.2 * TAU)) * w, Y(0.9), 0.35);
  }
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
  pen.fillStyle = '#A9A59D';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = '#4A4844';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#5F5C57';
  for (let k = 1; k < 5; k += 1) pen.fillRect(x + (w * k) / 5 - 1, y + 2, 3, h - 4);
  pen.fillStyle = 'rgba(20,19,18,0.5)';
  pen.fillRect(x, y, w, h * 0.18);
}

// The back of the rim's trench, as uv maps it: across, round the saucer from the nose; up, the
// band between the lips. Machinery in grey: boxes, ribs, pipes and conduits, grimy, and scorched
// astern by the drive.
function paintTrench(pen, w, h) {
  pen.fillStyle = '#6A6965';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i += 1) {
    const tone = hash(i * 4.3);
    pen.fillStyle = tone < 0.35 ? '#45443F' : tone < 0.7 ? '#7E7C76' : '#94918A';
    pen.fillRect(hash(i * 1.7) * w, hash(i * 2.9) * h, 4 + hash(i * 5.1) * 26, 3 + hash(i * 6.7) * 30);
  }
  for (const y of [0.18, 0.4, 0.66, 0.84]) {
    pen.fillStyle = '#3B3A37';
    pen.fillRect(0, h * y, w, 3);
    pen.fillStyle = '#A3A097';
    pen.fillRect(0, h * y - 1, w, 1);
  }
  pen.fillStyle = '#4C4B47';
  for (let x = 0; x < w; x += 14 + (x % 9)) pen.fillRect(x, 0, 2, h);
  weathering(pen, w, h, { cols: 64, rows: 2, seed: 41 });
  const aft = (Math.PI / TAU) * w;
  const half = ((DRIVE.half + 0.25) / TAU) * w;
  const burn = pen.createLinearGradient(aft - half, 0, aft + half, 0);
  burn.addColorStop(0, 'rgba(22,20,18,0)');
  burn.addColorStop(0.2, 'rgba(22,20,18,0.55)');
  burn.addColorStop(0.8, 'rgba(22,20,18,0.55)');
  burn.addColorStop(1, 'rgba(22,20,18,0)');
  pen.fillStyle = burn;
  pen.fillRect(aft - half, 0, half * 2, h);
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
  pen.fillStyle = '#EFEDE6';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 10, rows: 3, seed: 23 });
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
  pen.fillStyle = '#120F10';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = hash(i * 2.9) < 0.5 ? '#2A2526' : '#1C1A1C';
    pen.fillRect(hash(i * 1.3) * w, hash(i * 3.7) * h, 20 + hash(i * 5.1) * 70, 12 + hash(i * 6.7) * 40);
  }
  for (let i = 0; i < 260; i += 1) {
    const pick = hash(i * 7.3);
    pen.fillStyle = pick < 0.55 ? '#FF3B30' : pick < 0.85 ? '#FFF2E0' : '#FFB347';
    const size = 2 + hash(i * 8.9) * 4;
    pen.fillRect(hash(i * 9.1) * w, h * 0.3 + hash(i * 4.3) * h * 0.65, size, size);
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
  const bowl = round.clone();
  bowl.side = THREE.DoubleSide;
  return {
    deck: painted(m.hull, texture('deck', 2048, 1024, (pen, w, h) => paintFace(pen, w, h, true))),
    belly: painted(m.plate, texture('belly', 2048, 1024, (pen, w, h) => paintFace(pen, w, h, false)), '#4A4844'),
    trench: painted(std('#FFFFFF', { rough: 0.85 }), texture('trench', 2048, 128, paintTrench)),
    plates: painted(m.hull, texture('plates', 512, 512, paintPlates, true)),
    skin: painted(m.hull, texture('skin', 1024, 256, paintSkin, true), '#76746E'),
    under: painted(m.plate, texture('plates', 512, 512, paintPlates, true), '#5A5853'),
    collar: painted(std('#FFFFFF', { rough: 0.7, metal: 0.2 }), texture('collar', 512, 64, paintCollar, true)),
    red: painted(m.hull, texture('red', 256, 256, paintRed)),
    round,
    bowl,
    machine: std('#77756F', { rough: 0.75, metal: 0.15 }),
    grime: std('#55544F', { rough: 0.8, metal: 0.1 }),
    grille: std('#17181A', { rough: 0.7, metal: 0.3 }),
    glass: std('#1C2834', { rough: 0.08, metal: 0.55, flat: false }),
    canopy: Object.assign(std('#2A3440', { rough: 0.05, metal: 0.3, flat: false }), { transparent: true, opacity: 0.22, depthWrite: false }),
    lit: Object.assign(basic('#FFFFFF', { fog: false }), { map: texture('lit', 512, 256, paintLit, true) }),
    lamp: basic(WARM, { fog: false }),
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
    sweep(g, side > 0 ? k.deck : k.belly, [[0, hump], [2.2, side * (halfAt(2.2) + 0.08)]], 0, TAU, 28, side > 0 ? up : down);
    sweep(g, m.plate, [[2.2, side * (halfAt(2.2) + 0.08)], [2.2, side * halfAt(2.2)]], 0, TAU, 28, outOf, { shadow: false });
  }
  // The upper face out to the rim.
  const upper = [2.2, 3.2, 4.5, 5.8, 7.1, 8.4, RIM].map((r) => [r, halfAt(r)]);
  sweep(g, k.deck, upper, SLOT, TAU - SLOT, 34, up);
  // The lower face, in three: round to the ramp, over it (finer, cut open), and on round.
  const lower = upper.map(([r, y]) => [r, -y]);
  const hole = HOLE.map(([x, z]) => Math.atan2(x, z - ZC) + TAU);
  const [h0, h1] = [Math.min(...hole) - 0.07, Math.max(...hole) + 0.07];
  sweep(g, k.belly, lower, SLOT, h0, 28, down);
  sweep(g, k.belly, face(-1, 2.2, 4.0, 1.8).concat(face(-1, 4.3, 9.25, 0.33), [[RIM, -halfAt(RIM)]]), h0, h1, 10, down, { cut: true });
  sweep(g, k.belly, lower, h1, TAU - SLOT, 12, down);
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
        quad(into, corners, [0, side, 0], corners.map(([x, , z]) => [x === 0 ? (s < 0 ? 1 : 0) : u(x, z, s), 1 - Math.hypot(x, z - ZC) / RIM]));
      }
      const sliver = [at(s * NOTCH * Math.sin(SLOT), back), at(s * JAW.inner, back), at(s * JAW.inner, ZC + Math.sqrt(RIM * RIM - JAW.inner ** 2))];
      tri(into, sliver, [0, side, 0], sliver.map(([x, , z]) => [u(x, z, s), 1 - Math.hypot(x, z - ZC) / RIM]));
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
  const [r0, r1] = [0.68, TAU - 0.68];
  sweep(g, m.hull, [[RIM, halfAt(RIM)], [RIM, BAND]], r0, r1, 48, outOf, { shadow: false });
  sweep(g, m.plate, [[RIM, BAND], [LIP, BAND]], r0, r1, 48, down, { shadow: false });
  sweep(g, k.trench, [[LIP, BAND], [LIP, -BAND]], r0, r1, 48, outOf, { v: (r, y) => (y + BAND) / (2 * BAND), shadow: false });
  sweep(g, m.plate, [[LIP, -BAND], [RIM, -BAND]], r0, r1, 48, up, { shadow: false });
  sweep(g, m.hull, [[RIM, -BAND], [RIM, -halfAt(RIM)]], r0, r1, 48, outOf, { shadow: false });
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
      if (hash(n * 2.7) > 0.16 + i * 0.045 || crowded(a, r, 1)) continue;
      const pick = hash(n * 3.1);
      if (pick < 0.5) onFace(light, a + (hash(n * 4.3) - 0.5) * 0.03, r, 1, 0.35 + hash(n * 5.3) * 0.6, 0.06, 0.4 + hash(n * 7.7) * 0.5);
      else if (pick < 0.8) onFace(dark, a, r, 1, 0.16 + hash(n * 2.9) * 0.3, 0.1 + hash(n * 4.1) * 0.14, 0.22 + hash(n * 6.3) * 0.36);
      else onFace(light, a, r, 1, 0.1, 0.07, 0.9 + hash(n * 8.1) * 0.9);
    }
  }
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU + 0.1;
    if (Math.abs(wrap(a - DISH.a)) < 0.3) continue;
    onFace(i % 3 ? light : dark, a, 2.85, 1, 0.5, 0.12 + (i % 2) * 0.06, 0.3);
  }
  // Underneath: strips of plates, kept thin toward the rim so nothing hangs low there.
  for (let s = 0; s < 12; s += 1) {
    const a = (s / 12) * TAU + 0.11;
    for (const [i, r] of steps.entries()) {
      const n = 500 + s * 13 + i;
      if (hash(n * 2.7) > 0.3 || crowded(a, r, -1)) continue;
      const h = r < LOW ? 0.12 : Math.min(0.12, MID - halfAt(r) - CLEAR - 0.01);
      if (h < 0.03) continue;
      onFace(hash(n * 3.1) < 0.5 ? light : dark, a, r, -1, 0.4 + hash(n * 5.3) * 0.6, h, 0.4 + hash(n * 7.7) * 0.6);
    }
  }
  // The frames round the gear wells.
  for (const [x, z] of LEGS) {
    const a = Math.atan2(x, z - ZC);
    const r = Math.hypot(x, z - ZC);
    for (const dr of [-0.92, 0.92]) if (r + dr < LOW) onFace(dark, a, r + dr, -1, 2.1, 0.05, 0.1);
    for (const da of [-1.05, 1.05]) onFace(dark, a + da / r, r - 0.2, -1, 0.1, 0.05, 1.5);
  }
  put(g, light, m.plate, true);
  put(g, dark, k.grime, true);
}

///////////////
// The rim
///////////////

// One fairing standing out of the rim at bearing a: a faceted box, its face square to the rim and
// its top sloping up into the deck (02, 04, 05).
function fairing(into, a, wide) {
  const { t, up, o } = rimFrame(a);
  const lo = -halfAt(RIM);
  const front = [[-wide + 0.18, lo], [wide - 0.18, lo], [wide, lo + 0.35], [wide, 0.42], [wide - 0.35, halfAt(RIM) + 0.06], [-wide + 0.35, halfAt(RIM) + 0.06], [-wide, 0.42], [-wide, lo + 0.35]];
  const rear = front.map(([u, v]) => [u * 1.15, v > 0.5 ? halfAt(8.3) + 0.12 : v]);
  loft(into, [0, MID, ZC], [t, up, o], front, rear, 8.3, RIM + 0.06);
}

// Everything in the rim: the trench's machinery, about seventy pieces a side (05, 08, 10, 13);
// the fairings and the docking rings; the drive's grille astern (44); the lamps under the lip.
function rim(g, m, k) {
  const light = bin();
  const mid = bin();
  const dark = bin();
  const pipes = bin();
  const skip = (a) => RINGS.some((b) => Math.abs(wrap(a - b)) < 0.15) || BOXES.some((b) => Math.abs(wrap(a - b)) < 0.12) || (a < -0.6 && a > -1.12);
  for (const side of [1, -1]) {
    // Ribs from lip to lip, every half metre or so.
    for (let a = 0.72; a < Math.PI - DRIVE.half - 0.05; a += 0.075) {
      const at = side * a;
      if (skip(at)) continue;
      const { t, up, o } = rimFrame(at);
      block(mid, rimPoint(at, LIP + 0.07, 0), [t, up, o], [0.03, BAND, 0.07], ['-w']);
    }
    // Boxes, tanks and cans crowded between the ribs.
    let n = 0;
    for (let a = 0.74; a < Math.PI - DRIVE.half - 0.06; a += 0.024) {
      n += 1;
      const at = side * a;
      const seed = n * 7 + (side > 0 ? 1 : 2);
      if (skip(at) || hash(seed) < 0.18) continue;
      const { t, up, o } = rimFrame(at);
      const kind = hash(seed * 1.3);
      const tall = 0.1 + hash(seed * 2.1) * 0.4;
      const y = (hash(seed * 3.7) - 0.5) * (2 * BAND - tall);
      if (kind < 0.62) {
        const deep = 0.08 + hash(seed * 4.9) * 0.16;
        block(kind < 0.25 ? light : kind < 0.45 ? mid : dark, rimPoint(at, LIP + deep / 2, y), [t, up, o], [0.05 + hash(seed * 5.3) * 0.16, tall / 2, deep / 2], ['-w']);
      } else if (kind < 0.82) {
        const r = 0.06 + hash(seed * 6.1) * 0.07;
        const half = 0.12 + hash(seed * 6.9) * 0.22;
        const c = rimPoint(at, LIP + r + 0.02, y);
        rod(hash(seed * 8.3) < 0.5 ? light : mid, add(c, mul(t, -half)), add(c, mul(t, half)), r, 6);
      } else {
        const r = 0.05 + hash(seed * 7.1) * 0.05;
        const c = rimPoint(at, LIP + r + 0.03, y);
        rod(dark, add(c, [0, -tall / 2, 0]), add(c, [0, tall / 2, 0]), r, 5);
      }
    }
    // Pipes running along the trench.
    for (const [y, r, from, step] of [[0.46, 0.04, 0.75, 0.16], [-0.38, 0.05, 0.8, 0.18], [0.05, 0.03, 1.7, 0.14]]) {
      let prev = null;
      for (let a = from; a < Math.PI - DRIVE.half - 0.02; a += step) {
        const at = side * a;
        const p = rimPoint(at, LIP + r + 0.12, y);
        if (prev && !skip(at) && !skip(at - side * step)) rod(pipes, prev, p, r, 5);
        prev = p;
      }
    }
  }
  // Astern, above and below the drive's grille: pipes and a few boxes.
  for (const y of [0.42, -0.42]) {
    let prev = null;
    for (let a = Math.PI - DRIVE.half - 0.04; a <= Math.PI + DRIVE.half + 0.05; a += 0.2) {
      const p = rimPoint(a, LIP + 0.08, y);
      if (prev && y > 0) rod(pipes, prev, p, 0.045, 5);
      prev = p;
    }
    for (let i = 0; i < 9; i += 1) {
      const a = Math.PI - DRIVE.half + 0.1 + i * 0.21;
      const { t, up, o } = rimFrame(a);
      block(i % 2 ? dark : mid, rimPoint(a, LIP + 0.07, y * 1.02), [t, up, o], [0.12 + hash(i * 3.3) * 0.1, 0.07, 0.07], ['-w']);
    }
  }
  put(g, light, m.plate);
  put(g, mid, k.machine);
  put(g, dark, k.grime);
  put(g, pipes, k.machine);
  // The fairings, plated, with louvres and boxes on the faces of those without a ring.
  const shells = bin();
  const fronts = bin();
  for (const a of RINGS) fairing(shells, a, 1.25);
  for (const a of BOXES) {
    fairing(shells, a, 0.9);
    const { t, up, o } = rimFrame(a);
    for (let i = 0; i < 5; i += 1) block(fronts, rimPoint(a, RIM + 0.1, -0.5 + i * 0.22), [t, up, o], [0.6, 0.035, 0.04], ['-w']);
    block(fronts, add(rimPoint(a, RIM + 0.1, 0.48), mul(t, 0.35)), [t, up, o], [0.2, 0.12, 0.05], ['-w']);
  }
  put(g, shells, k.plates, true);
  put(g, fronts, k.grime);
  // The docking rings: a big round port the rim's full height, its frame ribbed in rings, and a
  // deep recess behind it packed with machinery in no set rhythm: cans, boxes, pipes and pits
  // round a dark hatch (05, 13).
  const collar = bin();
  const hatch = bin();
  const works = bin();
  for (const [n, a] of RINGS.entries()) {
    const { t, up, o } = rimFrame(a);
    const frame = { A: o, E1: t, E2: up };
    const c = [0, MID, ZC];
    turned(collar, c, o, [[0.8, RIM + 0.06], [0.8, RIM + 0.24]], 16, outward, { frame });
    turned(collar, c, o, [[0.8, RIM + 0.24], [0.56, RIM + 0.24]], 16, forward, { frame, smooth: false });
    for (const [r, h] of [[0.68, 0.29]]) turned(collar, c, o, [[r + 0.03, RIM + 0.24], [r, RIM + h], [r - 0.03, RIM + 0.24]], 16, forward, { frame, smooth: false });
    turned(collar, c, o, [[0.56, RIM + 0.24], [0.56, RIM - 0.12]], 16, (rad) => mul(rad, -1), { frame });
    turned(hatch, c, o, [[0.56, RIM - 0.12], [0, RIM - 0.12]], 16, forward, { frame, smooth: false });
    const at = (r, th, out) => add(rimPoint(a, RIM - 0.12 + out, 0), add(mul(t, r * Math.cos(th)), mul(up, r * Math.sin(th))));
    for (let i = 0; i < 8; i += 1) {
      const seed = 700 + n * 40 + i;
      const r = 0.12 + hash(seed) * 0.38;
      const th = hash(seed * 1.7) * TAU;
      const deep = 0.06 + hash(seed * 2.3) * 0.2;
      const pick = hash(seed * 3.1);
      if (pick < 0.45) block(works, at(r, th, deep / 2), [t, up, o], [0.04 + hash(seed * 4.3) * 0.08, 0.03 + hash(seed * 5.7) * 0.07, deep / 2], ['-w']);
      else if (pick < 0.75) turned(works, at(r, th, 0), o, [[0.05 + hash(seed * 6.1) * 0.05, 0], [0.05 + hash(seed * 6.1) * 0.05, deep], [0, deep]], 6, outAndOn, { smooth: false });
      else rod(works, at(r, th, deep), at(Math.min(0.5, r + 0.2), th + 0.6, deep), 0.025, 5);
    }
  }
  put(g, collar, m.plate);
  put(g, hatch, k.grille);
  put(g, works, k.machine);
  // The sublight drive, landed: a dark grille all along the stern between the DRIVE bearings, its
  // upright mullions and its louvres. flight.js lights it in flight (44).
  const [d0, d1] = [Math.PI - DRIVE.half, Math.PI + DRIVE.half];
  const half = DRIVE.high / 2;
  sweep(g, k.grille, [[LIP + 0.04, half + 0.04], [LIP + 0.04, -half - 0.04]], d0, d1, 24, outOfRim, { shadow: false });
  const slats = bin();
  const round = { A: [0, 1, 0], E1: [0, 0, 1], E2: [1, 0, 0] };
  for (const y of [half * 0.55, 0, -half * 0.55]) turned(slats, [0, MID + y, ZC], [0, 1, 0], [[LIP + 0.06, 0.035], [RIM - 0.06, -0.035]], 16, outAndOn, { th0: d0, th1: d1, smooth: false, frame: round });
  put(g, slats, k.grille);
  const mullions = bin();
  for (let i = 0; i <= 18; i += 1) {
    const a = d0 + (i / 18) * (d1 - d0);
    const { t, up, o } = rimFrame(a);
    block(mullions, rimPoint(a, (LIP + RIM) / 2, 0), [t, up, o], [0.025, half + 0.04, (RIM - LIP) / 2 - 0.02], ['-w']);
  }
  for (const a of [d0, d1]) {
    const { t, up, o } = rimFrame(a);
    block(mullions, rimPoint(a, RIM - 0.08, 0), [t, up, o], [0.09, half + 0.1, 0.1], ['-w']);
  }
  put(g, mullions, m.dark);
  // Warm lamps under the lower lip, a row down each side (10).
  const lamps = bin();
  for (const side of [1, -1]) {
    for (let a = 0.8; a < Math.PI - DRIVE.half; a += 0.15) {
      const at = side * a;
      if (skip(at)) continue;
      const { t, up, o } = rimFrame(at);
      const c = rimPoint(at, RIM - 0.2, -halfAt(RIM) - 0.03);
      quad(lamps, [add(c, add(mul(t, -0.1), mul(o, -0.06))), add(c, add(mul(t, 0.1), mul(o, -0.06))), add(c, add(mul(t, 0.1), mul(o, 0.06))), add(c, add(mul(t, -0.1), mul(o, 0.06)))], [0, -1, 0]);
    }
  }
  put(g, lamps, k.lamp);
}
const outOfRim = (p) => [p[0], 0, p[2] - ZC];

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
  const top = JAW.half + 0.02;
  const lip = top - SIDEWALL.plate;
  const start = 4.0;
  const inset = SIDEWALL.recess / Math.cos(SKEW);
  const turnZ = JAW.root + ((SIDEWALL.recess - inset) * (JAW.tip - JAW.root)) / (EDGE.root - EDGE.tip);
  for (const side of [1, -1]) {
    const X = (x) => side * x;
    const outline = [[JAW.inner, start], [EDGE.root, start], [EDGE.root, JAW.root], [EDGE.tip, JAW.tip], [JAW.inner, JAW.tip]].map(([x, z]) => [X(x), z]);
    const inner = [[JAW.inner, start], [EDGE.root - SIDEWALL.recess, start], [EDGE.root - SIDEWALL.recess, turnZ], [EDGE.tip - inset, JAW.tip], [JAW.inner, JAW.tip]].map(([x, z]) => [X(x), z]);
    prism(slabs, outline, MID + lip, MID + top);
    prism(under, outline, MID - top, MID - lip);
    prism(core, inner, MID - lip, MID + lip, { bottom: false });
    // The trench along the outer side: ribs, boxes and cans.
    const run = [-Math.sin(SKEW) * side, 0, Math.cos(SKEW)];
    const out = [Math.cos(SKEW) * side, 0, Math.sin(SKEW)];
    for (let i = 0; i < 22; i += 1) {
      const z = JAW.root + 0.15 + i * 0.39;
      const base = [X(jawEdge(z) - inset), MID, z];
      const seed = i * 5 + (side > 0 ? 3 : 4);
      if (i % 4 === 0) {
        block(mid, add(base, mul(out, 0.07)), [run, [0, 1, 0], out], [0.03, lip, 0.07], ['-w']);
        continue;
      }
      const tall = 0.12 + hash(seed) * 0.4;
      const y = (hash(seed * 2.3) - 0.5) * (2 * lip - tall);
      const deep = 0.08 + hash(seed * 3.1) * 0.15;
      const pick = hash(seed * 5.9);
      if (hash(seed * 4.7) < 0.75) block(pick < 0.4 ? light : pick < 0.7 ? mid : dark, add(base, add(mul(out, deep / 2), [0, y, 0])), [run, [0, 1, 0], out], [0.06 + hash(seed * 6.1) * 0.06, tall / 2, deep / 2], ['-w']);
      else rod(light, add(base, add(mul(out, 0.1), [0, y, 0])), add(base, add(mul(out, 0.1), add([0, y, 0], mul(run, 0.22)))), 0.07, 6);
    }
    // Two pipes down the trench.
    for (const [y, r] of [[-0.3, 0.04], [0.38, 0.035]]) rod(mid, [X(jawEdge(5.0) - inset + 0.12), MID + y, 5.0], [X(jawEdge(13.6) - inset + 0.12), MID + y, 13.6], r, 5);
    // The slot's walls: greebles along the inner face, toward the tip.
    for (let i = 0; i < 8; i += 1) {
      const seed = 300 + i * 3 + side;
      block(i % 3 ? mid : dark, [X(JAW.inner - 0.05), MID + (hash(seed) - 0.5) * 0.8, 7.0 + i * 0.8], [[0, 0, 1], [0, 1, 0], [-side, 0, 0]], [0.18 + hash(seed * 2) * 0.12, 0.08 + hash(seed * 3) * 0.12, 0.06], ['-w']);
    }
    // The front: the open end of the mandible with plates across it.
    block(dark, [X((JAW.inner + EDGE.tip - inset) / 2), MID, JAW.tip + 0.01], AXES, [(EDGE.tip - inset - JAW.inner) / 2 - 0.05, lip - 0.06, 0.02], ['-w']);
    for (const x of [1.5, 2.2, 2.9]) block(light, [X(x), MID, JAW.tip + 0.04], AXES, [0.22, 0.18, 0.04], ['-w']);
    // On top: long raised plates and a few greebles.
    for (const [x, z, w, l] of [[3.4, 7.4, 1.2, 3.4], [1.8, 8.6, 0.6, 1.6], [2.3, 11.2, 1.2, 2.2], [4.6, 5.6, 0.9, 1.2], [1.6, 12.8, 0.6, 1.4]]) block(light, [X(x), MID + top + 0.03, z], AXES, [w / 2, 0.03, l / 2], ['-v']);
    for (let i = 0; i < 4; i += 1) block(dark, [X(1.5 + hash(i * 2 + side) * 2.2), MID + top + 0.06, 5.6 + i * 1.9], AXES, [0.15 + hash(i * 3) * 0.15, 0.06, 0.18 + hash(i * 5) * 0.2], ['-v']);
    // Underneath: rows of round recesses along the outer edge, plates, a pipe run and two
    // floodlamps (11).
    for (let i = 0; i < 9; i += 1) {
      const z = JAW.root + 0.6 + i * 0.95;
      for (const [inset, r] of [[0.45, 0.17], [0.95, 0.12]]) {
        const p = [X(jawEdge(z) - inset), MID - top - 0.01, z];
        turned(dark, add(p, [0, 0.005, 0]), [0, -1, 0], [[r, 0], [0, 0]], 5, forward, { smooth: false });
      }
    }
    for (const [x, z, w, l] of [[1.9, 6.4, 0.7, 1.6], [2.6, 9.6, 0.9, 2.0], [1.7, 12.2, 0.5, 1.2], [4.3, 5.4, 0.8, 0.9]]) block(rims, [X(x), MID - top - 0.03, z], AXES, [w / 2, 0.03, l / 2], ['+v']);
    rod(mid, [X(1.35), MID - top - 0.06, 5.2], [X(1.35), MID - top - 0.06, 12.9], 0.05, 6);
    for (const z of [9.0, 12.4]) turned(lamps, [X(3.2), MID - top - 0.012, z], [0, -1, 0], [[0.2, 0], [0, 0]], 10, forward, { smooth: false });
  }
  put(g, slabs, k.plates, true);
  put(g, under, k.under, true);
  put(g, rims, k.under);
  put(g, core, k.grime, true);
  put(g, light, m.plate);
  put(g, mid, k.machine);
  put(g, dark, k.grime);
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
  // The tube, from inside the saucer to just behind the pod; its inner end capped.
  const from = along(TUBE.from);
  const axis = sub(along(TUBE.to), from);
  const long = Math.hypot(...axis);
  const tube = axisFrame(axis);
  turned(skin, from, axis, [[POD_R, 0], [POD_R, long]], 28, outward, { frame: tube, v: (i) => (i * long) / 3.5 });
  turned(skin, from, axis, [[POD_R, 0], [0, 0]], 20, backward, { frame: tube, smooth: false });
  for (let s = TUBE.to + 0.9; s < TUBE.from - 0.4; s += 1.25) turned(plate, along(s), axis, [[POD_R, -0.07], [POD_R + 0.045, 0], [POD_R, 0.07]], 16, outward, { frame: tube, smooth: false });
  // Conduits along its back, and their brackets.
  for (const [off, lift, r] of [[-0.42, 1.38, 0.07], [0.0, 1.47, 0.09], [0.45, 1.36, 0.06]]) rod(dark, along(TUBE.to + 0.4, AY + lift, off), along(TUBE.from - 0.6, AY + lift, off), r, 6);
  for (let s = TUBE.to + 0.9; s < TUBE.from - 0.6; s += 1.9) block(plate, along(s, AY + 1.47), [[DIR[0], 0, DIR[1]], [0, 1, 0], [ACROSS[0], 0, ACROSS[1]]], [0.06, 0.08, 0.6]);
  // Two red lamps on the tube's outer flank, one over the other (10).
  const away = [-ACROSS[0], 0, -ACROSS[1]];
  for (const th of [-0.12, -0.45]) {
    const dir = add(mul(away, Math.cos(th)), [0, Math.sin(th), 0]);
    turned(lamps, add(along(2.0), mul(dir, POD_R + 0.01)), dir, [[0.09, 0], [0.09, 0.05], [0, 0.05]], 8, outAndOn, { smooth: false });
  }
  // The pod: its cylinder from inside the collar to the cone, skinned and panelled.
  const pod = { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] };
  const POD = [AX, AY, 0];
  const back = POD_BACK - 0.95;
  turned(skin, [AX, AY, back], pod.A, [[POD_R, 0], [POD_R, CONE - back]], 32, outward, { frame: pod, v: (i) => (i * (CONE - back)) / 3.5 });
  // The banded collar over the join, its rings at each end.
  turned(collar, [AX, AY, back], pod.A, [[POD_R + 0.07, -0.1], [POD_R + 0.07, POD_BACK - back]], 32, outward, { frame: pod, v: (i) => i * 4 });
  for (const z of [back - 0.1, POD_BACK]) {
    turned(plate, [AX, AY, z], pod.A, [[POD_R, -0.06], [POD_R + 0.1, 0], [POD_R, 0.06]], 20, outward, { frame: pod, smooth: false });
  }
  // Panel boxes on the pod's flanks.
  for (const [f, z, l] of [[1.95, 7.0, 1.2], [2.7, 6.5, 0.8], [-1.0, 6.9, 1.3], [-2.1, 7.3, 0.8], [-0.4, 6.3, 0.6]]) {
    const dir = [Math.cos(f), Math.sin(f), 0];
    block(dark, add(POD, add(mul(dir, POD_R + 0.04), [0, 0, z])), [cross([0, 0, 1], dir), dir, [0, 0, 1]], [0.15, 0.06, l / 2], ['-v']);
  }
  // The rust-red patch on the pod's back (design.md).
  turned(red, [AX, AY, POD_BACK + 0.15], pod.A, [[POD_R + 0.012, 0], [POD_R + 0.012, 1.15]], 6, outward, { frame: pod, th0: 1.05, th1: 1.95 });
  // The band of side windows running back along the upper cylinder from the cone to the collar,
  // over the top and down the outboard flank: heavy frames, three rows of panes along it (03, 04).
  const [w0, w1] = [1.0, 3.2];
  const [z0, z1] = [POD_BACK + 0.25, CONE - 0.05];
  turned(glass, [AX, AY, z0], pod.A, [[POD_R + 0.008, 0], [POD_R + 0.008, z1 - z0]], 10, outward, { frame: pod, th0: w0, th1: w1, smooth: false });
  for (let i = 0; i <= 3; i += 1) {
    const th = w0 + ((w1 - w0) * i) / 3;
    const dir = [Math.cos(th), Math.sin(th), 0];
    block(plate, add(POD, add(mul(dir, POD_R + 0.03), [0, 0, (z0 + z1) / 2])), [cross([0, 0, 1], dir), dir, [0, 0, 1]], [i % 3 ? 0.05 : 0.08, 0.035, (z1 - z0) / 2 + 0.05], ['-v']);
  }
  for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) turned(plate, [AX, AY, z - 0.04], pod.A, [[POD_R + 0.04, 0], [POD_R + 0.04, 0.08]], 10, outward, { frame: pod, th0: w0 - 0.05, th1: w1 + 0.05, smooth: false });
  // The lit cockpit behind the panes: a lining of consoles and lamps inside the cylinder and the
  // cone, and a back wall, all facing in, seen through the glass from outside (39).
  const inner = bin();
  const fin = POD_R - 0.1;
  turned(inner, [AX, AY, POD_BACK + 0.1], pod.A, [[fin, 0], [fin, CONE - POD_BACK - 0.1]], 16, (rad) => mul(rad, -1), { frame: pod, v: (i) => i * 0.5 });
  turned(inner, [AX, AY, CONE], pod.A, [[fin, 0], [NOSE - 0.08, TIP - CONE - 0.08]], 16, (rad) => mul(rad, -1), { frame: pod, v: (i) => i * 0.5 });
  turned(inner, [AX, AY, POD_BACK + 0.1], pod.A, [[0, 0], [fin, 0]], 16, forward, { frame: pod, smooth: false });
  // The cone of panes: glass from CONE to the round pane at the tip; a thick frame ring at CONE, a
  // ring near the tip with smaller panes inside it, the tip's ring, 8 mullions the whole way and 8
  // more inside the inner ring (02, 03, 39). Mullions 0.1 wide.
  const rAt = (z) => POD_R + ((NOSE - POD_R) * (z - CONE)) / (TIP - CONE);
  turned(glass, [AX, AY, CONE], pod.A, [[POD_R, 0], [NOSE, TIP - CONE]], 32, (rad, A) => add(rad, mul(A, (POD_R - NOSE) / (TIP - CONE))), { frame: pod });
  turned(glass, [AX, AY, TIP], pod.A, [[NOSE, 0], [0, 0]], 24, forward, { frame: pod, smooth: false });
  const frameRing = (z, thick, width, cols) => {
    const r = rAt(z);
    turned(plate, [AX, AY, z], pod.A, [[r + thick, -width], [r + thick, width]], cols, outward, { frame: pod });
    turned(plate, [AX, AY, z], pod.A, [[r + thick, width], [rAt(z + width) - 0.01, width]], cols, forward, { frame: pod, smooth: false });
    turned(plate, [AX, AY, z], pod.A, [[Math.min(POD_R, rAt(z - width)) - 0.01, -width], [r + thick, -width]], cols, backward, { frame: pod, smooth: false });
  };
  const INNER = CONE + (TIP - CONE) * 0.62;
  frameRing(CONE + 0.06, 0.1, 0.12, 24);
  frameRing(INNER, 0.05, 0.05, 16);
  frameRing(TIP - 0.03, 0.06, 0.04, 12);
  const mullion = (th, za, zb) => {
    const dir = [Math.cos(th), Math.sin(th), 0];
    const a = add(POD, add(mul(dir, rAt(za) + 0.03), [0, 0, za]));
    const b = add(POD, add(mul(dir, rAt(zb) + 0.03), [0, 0, zb]));
    const ahead = unit(sub(b, a));
    const across = unit(cross(ahead, dir));
    block(plate, mul(add(a, b), 0.5), [across, cross(across, ahead), ahead], [0.05, 0.035, Math.hypot(...sub(b, a)) / 2], ['-v']);
  };
  for (let i = 0; i < 8; i += 1) {
    mullion(Math.PI / 8 + (i * Math.PI) / 4, CONE + 0.12, TIP - 0.04);
    mullion((i * Math.PI) / 4, INNER, TIP - 0.04);
  }
  put(g, skin, k.skin, true);
  put(g, plate, m.plate);
  put(g, dark, k.grime);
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
  turned(shell, c, s, [[1.45, -0.02], [1.45, lift]], 24, outward);
  turned(shell, c, s, [[1.45, lift], [1.0, lift]], 24, forward, { smooth: false });
  turned(shell, c, s, [0, 0.4, 0.75, 1.1, Math.PI / 2].map((f) => [dome * Math.cos(f), lift + dome * flat * Math.sin(f)]), 16, (rad, A) => add(rad, mul(A, 0.6)));
  turned(glass, add(c, mul(s, lift + dome * flat + 0.005)), s, [[0.3, 0], [0, 0]], 14, forward, { smooth: false });
  const gun = y + side * (lift + 0.22);
  for (const x of [-0.82, 0.82]) {
    block(shell, [x, gun, ZC + 0.15], AXES, [0.15, 0.16, 0.48]);
    for (const dy of [-0.08, 0.08]) {
      rod(dark, [x, gun + dy, ZC + 0.6], [x, gun + dy, ZC + 2.0], 0.045, 6);
      block(dark, [x, gun + dy, ZC + 2.0], AXES, [0.07, 0.05, 0.1]);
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
  const yoke = bin();
  const post = bin();
  // The yoke: a pedestal on the deck, a post, a cross bar and the fork up to the pivots.
  block(yoke, [x, deck + 0.12, z], AXES, [0.45, 0.14, 0.45], ['-v']);
  rod(post, [x, deck + 0.2, z], [x, centre - 1.05, z - 0.25], 0.14, 8);
  block(yoke, [x, centre - 1.05, z - 0.25], AXES, [R + 0.12, 0.08, 0.12]);
  for (const sx of [-1, 1]) {
    block(yoke, [x + sx * (R + 0.08), centre - 0.52, z - 0.25], AXES, [0.06, 0.55, 0.1]);
    rod(post, [x + sx * (R + 0.15), centre, z - 0.25], [x + sx * (R - 0.05), centre, z - 0.25], 0.1, 8);
  }
  put(g, yoke, m.plate, true);
  put(g, post, m.dark);
  // The dish, on its pivots: a group turned back by DISH.tilt. The bowl opens toward +z.
  const mount = hinge(g, x, centre, z - 0.25);
  mount.rotation.x = -DISH.tilt;
  const bowl = bin();
  const ribs = bin();
  const horn = bin();
  const deep = 0.42;
  const surface = (f) => deep * f * f - 0.2;
  turned(bowl, [0, 0, 0], [0, 0, 1], [0, 0.3, 0.6, 0.85, 1].map((f) => [R * f, surface(f)]), 20, (rad, A) => add(A, mul(rad, -0.4)), { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] } });
  turned(bowl, [0, 0, 0], [0, 0, 1], [[R, surface(1)], [R + 0.03, surface(1) - 0.05], [R + 0.03, surface(1) - 0.13]], 20, outward, { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] } });
  // The face: ten radial spokes and three concentric rings standing off the bowl (02, 03).
  for (let i = 0; i < 10; i += 1) {
    const th = (i / 10) * TAU;
    const dir = [Math.cos(th), Math.sin(th), 0];
    const point = (f) => add(mul(dir, R * f), [0, 0, surface(f) + 0.03]);
    rod(ribs, point(0.12), point(0.55), 0.028, 3);
    rod(ribs, point(0.55), point(0.97), 0.028, 3);
  }
  for (const f of [0.32, 0.62, 0.9]) turned(ribs, [0, 0, surface(f) + 0.03], [0, 0, 1], [[R * f - 0.035, 0], [R * f, 0.04], [R * f + 0.035, 0]], 12, forward, { frame: { A: [0, 0, 1], E1: [1, 0, 0], E2: [0, 1, 0] }, smooth: false });
  turned(ribs, [0, 0, -0.32], [0, 0, 1], [[0, 0], [0.24, 0], [0.24, 0.12]], 10, (rad, A) => add(rad, mul(A, -1)), { smooth: false });
  // The feed horn on the axis and its three struts from the rim.
  const tip = [0, 0, deep + 0.75];
  turned(horn, [0, 0, -0.2], [0, 0, 1], [[0.06, 0], [0.06, deep + 0.6], [0.13, deep + 0.75], [0, deep + 0.78]], 8, (rad, A) => add(rad, mul(A, 0.3)), { smooth: false });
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
    turned(rims, p, n, [[0.92, -0.02], [0.92, 0.1], [0.76, 0.1]], 12, outAndOn, { frame, smooth: false });
    turned(wells, add(p, mul(n, 0.04)), n, [[0.76, 0], [0, 0]], 12, forward, { frame, smooth: false });
    for (let i = 0; i < 4; i += 1) {
      const th = (i / 4) * TAU + 0.2;
      const dir = add(mul(t, Math.cos(th)), mul(d, Math.sin(th)));
      block(louvres, add(add(p, mul(n, 0.07)), mul(dir, 0.42)), [dir, n, cross(dir, n)], [0.34, 0.03, 0.035], ['-v']);
    }
    block(louvres, add(p, mul(n, 0.09)), [t, n, d], [0.12, 0.05, 0.12], ['-v']);
  }
  put(g, rims, m.plate, true);
  put(g, wells, k.grille);
  put(g, louvres, k.machine);
}

///////////////
// The landing gear
///////////////

// One landing leg in its own group (leg from stock.js): a broad, square-ish foot of stacked blocks,
// a stout boxy strut with its hydraulic sleeves, and the mount in the belly. The strut is the
// belly's height there, so the ship crouches low on it (09, 12, 14). The foot is 0.9 across.
function landingLeg(gear, m, k, x, z) {
  const top = bellyAt(x, z);
  const a = Math.atan2(x, z - ZC);
  const t = [Math.cos(a), 0, -Math.sin(a)];
  const o = [Math.sin(a), 0, Math.cos(a)];
  const axes = [t, [0, 1, 0], o];
  const plate = bin();
  const dark = bin();
  const metal = bin();
  block(dark, [x, 0.05, z], axes, [0.45, 0.05, 0.45], ['-v']);
  block(plate, [x, 0.16, z], axes, [0.38, 0.06, 0.4], ['-v']);
  block(dark, [x, 0.27, z], axes, [0.26, 0.05, 0.3], ['-v']);
  turned(plate, [x, 0.34, z], [0, 1, 0], [[0.34, 0], [0.34, 0.05], [0.12, 0.05]], 10, outAndOn, { smooth: false });
  block(plate, [x, (0.4 + top - 0.3) / 2, z], axes, [0.14, (top - 0.3 - 0.4) / 2, 0.14]);
  for (const s of [-1, 1]) {
    rod(metal, add([x, 0.36, z], mul(t, s * 0.22)), add([x, top - 0.25, z], mul(t, s * 0.22)), 0.045, 5);
    rod(dark, add([x, top * 0.55, z], mul(t, s * 0.22)), add([x, top - 0.3, z], mul(t, s * 0.22)), 0.075, 5);
  }
  rod(dark, add([x, 0.5, z], mul(o, -0.2)), add([x, top - 0.4, z], mul(o, -0.2)), 0.09, 6);
  // Two more toe pads either side of the foot, on short braces (14).
  for (const s of [-1, 1]) {
    const toe = add([x, 0, z], mul(t, s * 0.68));
    block(dark, add(toe, [0, 0.05, 0]), axes, [0.2, 0.05, 0.26], ['-v']);
    rod(metal, add(toe, [0, 0.1, 0]), add([x, 0.62, z], mul(t, s * 0.14)), 0.04, 4);
  }
  block(plate, [x, top - 0.15, z], axes, [0.42, 0.17, 0.42], ['+v']);  // the leg's head in the belly's plate (15)
  put(gear, plate, m.plate, true);
  put(gear, dark, k.grime, true);
  put(gear, metal, k.machine);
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
  block(plate, [RAMP_LONG / 2, -0.165, 0], AXES, [RAMP_LONG / 2, 0.075, 0.65]);
  for (const side of [-1, 1]) {
    block(plate, [RAMP_LONG / 2 - 0.05, -0.17, side * 0.67], AXES, [RAMP_LONG / 2 - 0.05, 0.1, 0.025]);  // the skirts in the belly's plate, lit, not a black wall (15, 16)
    block(dark, [RAMP_LONG - 0.42, -0.14, side * 0.72], AXES, [0.14, 0.06, 0.03]);
    block(lamps, [RAMP_LONG - 0.42, -0.14, side * 0.755], AXES, [0.09, 0.035, 0.006], [side > 0 ? '-w' : '+w']);
  }
  for (let i = 0; i < 7; i += 1) block(dark, [0.42 + i * 0.4, -0.078, 0], AXES, [0.03, 0.012, 0.58], ['-v']);
  block(dark, [RAMP_LONG - 0.035, -0.13, 0], AXES, [0.035, 0.05, 0.64]);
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
  mandibles(g, m, k);
  cockpitPod(g, m, k);
  turret(g, m, k, 1);
  turret(g, m, k, -1);
  sensorDish(g, m, k);
  vents(g, m, k);
  // Five landing legs in a ring round the middle of the belly (plan.js LEGS).
  for (const [x, z] of LEGS) landingLeg(leg(g), m, k, x, z);
  return ramp(g, m, k);
}
