// The TIE/ln cockpit: the inside of the 2.2 m ball, one seat, cramped and dark, as A New Hope's
// set has it (21-28). The ball is lined with flat triangular plates, near black, two shades
// alternating, between heavy frames along every edge and with a hex boss where the frames meet,
// cut round the top hatch's well (kit.js facets, plan.js LINING); what hangs on the plates is
// fittings.js's. Ahead the round viewport seen from the seat (26-28): its first ring of plates is
// the opening, and inside it the octagon with a flat side on top and the eight struts from its
// corners to the round frame, gunmetal with a bright bevelled inner edge and chrome bolt heads at
// the joints. At the bottom middle of the view stands the targeting computer, a thin upright stalk
// with a small dark box and a red lamp on it (26, 27); it slides back toward the pilot and rises on
// its stalk to be the aim, and sinks forward again. Low on the pilot's right a black panel lit red
// faces the seat: the status display in a triangular bezel, the sensor scope, the nav switch with
// its readout and the comlink, and beside it the throttle; on the left a calm one. Below the view
// the two-handled yoke. Behind, the low-backed seat, so the round rear hatch with its rim of
// segmented bolted plates reads behind the pilot's head (24). Overhead the hatch well, the short
// ladder and the hatch lid with its locking wheel. Lit dark and red: a faint cool fill high and
// aft, two red practicals low on the walls by the glyph panels (plan.js LIGHT).
//
// Seated with the targeting computer raised, the cockpit is a game of aim, after the Falcon's gun
// turrets (falcon/turrets.js): three X-wings jink across the window, a look aims, a click fires
// both cannons, whose bolts leave the muzzles low left and low right (plan.js MUZZLES) and
// converge on the aim and fly on past it; a shot is scored as it is fired, against where the
// X-wing is then (a LOCK on the display is a hit), and counted on the computer's red display as
// the bolts arrive. In the hangar the X-wings are the computer's training targets, red outlines;
// in flight and in orbit they are solid. They are drawn small and near, inside the glass, on the
// line from the seated eye to where they really are: from that eye a thing half as far and half
// as big looks the same.
//
// Everything is in the hull's own coordinates (plan.js): the ball's middle at [0, CY, 0], the nose
// toward +z, port toward +x, so the pilot's right is -x.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the areas of the floor plan it builds and the doorways into them
//   build({ zones, scene })         builds into zones.cockpit and returns what idle moves
//   controls                        the controls in it
//   idle(t, own, drive)             every frame aboard
// and, for the tests, the gun game's sums: fighterAt, hitTest, shoot and line.
import { THREE, std, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear, relief } from '../../../storyboard/shipkit.js';
import { PAL, FACE, hash, batch, barMatrix, onBall, inset, facets, lit, glyphPanel, VOLLEY, PULSE_RADIUS, muzzleFlash, pulse, posePulse, sampleVolley } from './kit.js';
import { COCKPIT, HATCHWAY, CY, RI, FLOOR, WINDOW, HATCH, LIP, HELM, LANDING, LINING, SEAT, REAR, MUZZLES, STALK, LIGHT, PILOT, CLIMB_UP } from './plan.js';

export const AREAS = [COCKPIT];
export const DOORWAYS = [HATCHWAY];

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const MIDDLE = new THREE.Vector3(0, CY, 0);
const v3 = (a) => new THREE.Vector3(...a);
const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const DEG = Math.PI / 180;

///////////////
// Measurements
///////////////

// The seated eye, and a point seen from it: `yaw` toward the pilot's right, `pitch` up, `far` off.
const EYE = v3(HELM.eye);
const fromEye = (yaw, pitch, far) => [EYE.x - far * Math.sin(yaw) * Math.cos(pitch), EYE.y + far * Math.sin(pitch), EYE.z + far * Math.cos(yaw) * Math.cos(pitch)];

// The viewport, from inside: the panes' plane, the round frame's opening, the octagon (to the
// middle of its bars), the struts' bearings round the window's axis from straight up, a flat side
// of the octagon on top (plan.js WINDOW), and the bars' depth, their back face on the glass.
const PANE = WINDOW.plane - 0.005;                  // z of the panes
const RIM = WINDOW.r;                               // the round frame's opening
const OCT = WINDOW.octagon;                         // the octagon's corners
const SPOKES = Array.from({ length: 8 }, (_, k) => WINDOW.inside + (k * TAU) / 8);
const BAR = { deep: 0.045, back: PANE - 0.002, bevel: 0.018, bevelDepth: 0.024, roll: 0.003 };
// A point on the window's plane, r from its middle at bearing b (0 up, PI / 2 toward -x).
const onPane = (r, b, z = PANE) => [-r * Math.sin(b), CY + r * Math.cos(b), z];

// The top hatch's well: its hole through the lining, the well's foot, and the collar that closes
// the lining round it, from its inner lip out over the cut plates.
const WELL = { r: HATCH.hole, foot: CY + Math.sqrt(RI * RI - HATCH.hole * HATCH.hole) - 0.05, lip: 0.43, collar: 0.70 };

// The targeting computer (26-28): the box on its stalk, stowed low and forward near the glass and
// raised back toward the pilot, with the turn of its face up toward the eye (about x). Raised, the
// top of the box is under the octagon's foot as the seated eye sees it. The stalk's foot rides a
// carriage along a track in the top of the sill under the window, from under the stowed box to
// under the raised one; the stalk runs out as the box rises.
const STOWED = { at: [0, CY - 0.51, WINDOW.plane - 0.10], turn: 0 };
const RAISED = { at: [0, CY - 0.29, 0.45], turn: 0.22 };
const SILL = { top: CY - 0.66, half: 0.2, back: 0.28, front: WINDOW.plane - 0.03 };
const BOX = { w: STALK.box[0], h: STALK.box[1], d: STALK.box[2] };
const SCREEN = { w: 0.062, h: 0.045 };              // the display on the box's face
const SCOPE = { yaw: 0.55, pitch: 0.38 };           // the half sweep across and up the display shows, in radians

// The yoke, under the view: the grips' middles and their height, the bar under them, and where the
// column stands.
// The grips' turned shape: each radius at its share of the grip's height from the middle.
const GRIP = [[0, -0.5], [0.021, -0.5], [0.025, -0.46], [0.0245, -0.34], [0.0212, -0.22], [0.0236, -0.08], [0.0204, 0.05], [0.0228, 0.18], [0.0202, 0.31], [0.0212, 0.42], [0.018, 0.49], [0, 0.5]];
const YOKE = { grip: [0.17, CY - 0.44, 0.22], tall: 0.16, bar: CY - 0.60, foot: FLOOR };

// The panels low either side of the view, each facing the seated eye, placed by how they are seen
// from it, and their size. The right one holds the status display, the sensor scope, the nav
// switch and the comlink; the left one is calm.
const PANELS = {
  right: { yaw: 41 * DEG, pitch: -31 * DEG, far: 0.76, w: 0.30, h: 0.25 },
  left: { yaw: -34 * DEG, pitch: -23 * DEG, far: 0.76, w: 0.24, h: 0.18 },
};
// On the right panel, in its own frame (x toward the pilot's right, y up the face): the status
// display's triangle (apex, base and half base), the scope, the nav switch and its readout, the
// comlink.
const ON = {
  status: { apex: [-0.015, 0.105], base: -0.105, half: 0.115 },
  scanner: [-0.105, 0.06, 0.034],
  nav: [0.095, 0.078],
  readout: [0.098, 0.03, 0.074, 0.026],
  comm: [0.105, -0.065],
};
const THROTTLE = { pivot: [-0.21, CY - 0.40, 0.38], long: 0.16, rest: -0.35, full: 0.45, give: 0.3 };

// The rear hatch, on the after wall (24): its plane, the door, and the rim's plates.
const STERN = REAR.at[2];

///////////////
// The gun game
///////////////

// The window's axis from the seated eye, out through the octagon's middle; to the pilot's right
// across it, and up.
const AXIS = new THREE.Vector3(0, CY, PANE).sub(EYE).normalize();
const RIGHT = new THREE.Vector3(-1, 0, 0);
const UPWARD = new THREE.Vector3().crossVectors(RIGHT, AXIS).normalize();
const FIELD = Math.atan((RIM - 0.02) / (PANE - EYE.z));  // how far off the axis the window shows, in radians

const SPAN = 11.76;                                 // an X-wing's true span, S-foils open, metres
const PASSES = [5.8, 7.3, 8.9];                     // each X-wing's time from one pass to the next
const HIT = (2.5 * Math.PI) / 180;                  // how near the aim a hit has to be
// The cannons' muzzles, low left and low right under the viewport's collar (plan.js).
const GUNS = MUZZLES.map(v3);

// Where X-wing i is at time t, by the angles off the window's axis (across, positive to the
// pilot's right, and up) and its range in metres, or null between its passes. Each pass crosses
// the window from one side to the other, its line and side drawn from a hash of the pass, and
// every 0.55 s it jinks to a new offset.
export function fighterAt(i, t) {
  const every = PASSES[i];
  const clock = t + i * 2.1;
  const n = Math.floor(clock / every);
  const s = clock - n * every;
  const lasts = every - 1.6;
  if (s > lasts) return null;
  const u = s / lasts;
  const way = hash(n * 7 + i * 3 + 1) > 0.5 ? 1 : -1;
  const step = Math.floor(s / 0.55);
  const into = Math.min(1, (s - step * 0.55) / 0.2);
  const ease = smooth(into);
  const jink = (k, salt) => (k > 0 ? hash(n * 53 + k * 11 + i * 5 + salt) - 0.5 : 0);
  const across = way * (-0.6 + 1.2 * u) + 0.1 * (jink(step - 1, 1) + (jink(step, 1) - jink(step - 1, 1)) * ease);
  const rise = 0.1 + (hash(n * 13 + i) - 0.5) * 0.36 + 0.07 * Math.sin(u * TAU + i) + 0.07 * (jink(step - 1, 2) + (jink(step, 2) - jink(step - 1, 2)) * ease);
  return { n, across, up: clamp(rise, -0.2, 0.36), range: 80 + 160 * Math.abs(u - 0.5) + 15 * i };
}

// The X-wing a shot along `aim` ({ across, up }) hits when its bolts arrive at time t: the one
// nearest the aim within HIT, not already shot down on this pass (downs[i] is the pass it was shot
// down on), or null.
export function hitTest(aim, t, downs = []) {
  let best = null;
  PASSES.forEach((_, i) => {
    const at = fighterAt(i, t);
    if (!at || downs[i] === at.n) return;
    const miss = Math.hypot(at.across - aim.across, at.up - aim.up);
    if (miss < HIT && (!best || miss < best.miss)) best = { i, n: at.n, miss, at };
  });
  return best;
}

// A shot fired along `aim` whose bolts arrive at t, counted: the score after it, and what it hit.
export function shoot(score, aim, t) {
  const hit = hitTest(aim, t, score.downs);
  const downs = [...score.downs];
  if (hit) downs[hit.i] = hit.n;
  return { hits: score.hits + (hit ? 1 : 0), shots: score.shots + 1, downs, hit };
}

///////////////
// Shapes
///////////////

// Whether a point of the lining is in the top hatch's hole.
const inHole = (p) => p.y > CY && Math.hypot(p.x, p.z) < WELL.r;

// The point on a to b (a in the hole, b not) where it leaves the hole.
function crossing(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const qa = dx * dx + dz * dz;
  const qb = 2 * (a.x * dx + a.z * dz);
  const qc = a.x * a.x + a.z * a.z - WELL.r * WELL.r;
  return a.clone().lerp(b, (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa));
}

// A plate's outline less what lies in the hole: a corner in it is cut off along a chord at the
// hole's edge. Null when nothing is left.
function clipHole(points) {
  const out = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    if (!inHole(p)) out.push(p);
    if (inHole(p) !== inHole(q)) out.push(inHole(p) ? crossing(p, q) : crossing(q, p));
  });
  return out.length >= 3 ? out : null;
}

// Flat triangles from outlines (a fan each), all facing `normal`s, as one geometry.
function fans(polys) {
  const position = [];
  const normal = [];
  for (const { points, n } of polys) {
    for (let k = 1; k + 1 < points.length; k += 1) {
      const tri = [points[0], points[k], points[k + 1]];
      const turn = new THREE.Vector3().subVectors(tri[1], tri[0]).cross(new THREE.Vector3().subVectors(tri[2], tri[0]));
      if (turn.dot(n) < 0) tri.reverse();         // wound to face n
      for (const p of tri) {
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

// The matrix that sets a box along a to b: its x across (side), its y toward `toward` (a unit
// direction, made square to the bar), its z along, its middle at the bar's middle moved `lift`
// along y.
function along(a, b, toward, lift = 0) {
  const from = v3(a);
  const to = v3(b);
  const z = to.clone().sub(from);
  const long = z.length();
  z.normalize();
  const y = toward.clone().addScaledVector(z, -toward.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(from.add(to).multiplyScalar(0.5).addScaledVector(y, lift));
  return { m, long, x, y, z };
}

// The matrix that stands a thing's own +y along `way` at `at`.
const standing = new THREE.Quaternion();
function standAt(at, way) {
  standing.setFromUnitVectors(UP, way);
  return new THREE.Matrix4().compose(at, standing, new THREE.Vector3(1, 1, 1));
}

// Where the line from `from` along unit `way` meets the lining's sphere.
function toWall(from, way, r = RI) {
  const o = from.clone().sub(MIDDLE);
  const b = o.dot(way);
  return from.clone().addScaledVector(way, -b + Math.sqrt(b * b - (o.lengthSq() - r * r)));
}

// A flat shape on the window's plane, from points [x, y] about its middle, and holes.
function paneShape(points, holes = []) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  for (const hole of holes) {
    const path = new THREE.Path();
    hole.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    shape.holes.push(path);
  }
  return new THREE.ShapeGeometry(shape);
}

// A triangle in its own plane (z = 0, facing +z) with its uv from its bounding box, so a canvas
// drawn over that box lands on it.
function triangle(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(([x, y]) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]), 2));
  return g;
}

// The lining's plates pressed out of sheet: each outline's middle stands in the plate's own plane, and
// its margin rolls down 9 mm where it goes under the frames, so light turns at every edge. The
// outlines are sunk away from the ball's middle, so plates that share an edge still meet. Aft of BARE,
// where no frame covers an edge, and on a sliver too small for a margin, a plate stays flat.
const BARE = -0.35;
const PRESSED = { from: 0.028, to: 0.046, deep: 0.009 };
function pressed(polys) {
  const parts = [];
  for (const { points, n } of polys) {
    const u = points[1].clone().sub(points[0]).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const flat = points.map((p) => p.clone().sub(points[0])).map((p) => [p.dot(u), p.dot(v)]);
    const deep = points.map((p) => (p.z < BARE ? 0 : PRESSED.deep));
    const ring = (d, down) => inset(flat, d).map(([x, y], i) => points[0].clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, -down * deep[i]));
    const [low, high] = [ring(PRESSED.from, 1), ring(PRESSED.to, 0)];
    const holds = high.every((p, i) => {
      const next = (i + 1) % points.length;
      return high[next].clone().sub(p).dot(points[next].clone().sub(points[i])) > 0;
    });
    const under = points.map((p, i) => p.clone().sub(MIDDLE).multiplyScalar(1 + deep[i] / RI).add(MIDDLE));
    if (!holds) {
      parts.push({ points, n });
      continue;
    }
    points.forEach((_, i) => {
      const k = (i + 1) % points.length;
      for (const [a, b] of [[under, low], [low, high]]) parts.push({ points: [a[i], a[k], b[k]], n }, { points: [a[i], b[k], b[i]], n });
    });
    parts.push({ points: high, n });
  }
  return smoothed(fans(parts), 0.9);
}

// A six-sided nut or boss h tall about y, as CylinderGeometry stands, its upper rim cut back.
function nut(top, bottom, h) {
  const c = Math.min(top, h) * 0.3;
  const profile = [[bottom, -h / 2], [top + (bottom - top) * (c / h), h / 2 - c], [top - c, h / 2], [0, h / 2]];
  return smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed(), 0.3);
}

// A padded cushion w by h, d thick at its middle, facing +z: every edge full round, the face crowned,
// and a stitched seam pressed across it at each y of `seams`.
function cushion(w, h, d, seams = []) {
  const r = d / 2;
  const turns = [-1, -0.67, -0.35, 0].map((k) => Math.tan((k * Math.PI) / 4) * r);
  const along = (half, extra = []) => {
    const flat = half - r;
    const inner = [...Array.from({ length: 5 }, (_, i) => flat * (-0.67 + i * 0.335)), ...extra].filter((q) => Math.abs(q) < flat - 0.004);
    return [...turns.map((q) => q - flat), ...inner.sort((a, b) => a - b), ...[...turns].reverse().map((q) => flat - q)];
  };
  const near = seams.flatMap((y) => [-0.02, -0.01, -0.004, 0, 0.004, 0.01, 0.02].map((q) => y + q));
  const [xs, ys] = [along(w / 2), along(h / 2, near)];
  const point = (x, y, side) => {
    const core = [clamp(x, r - w / 2, w / 2 - r), clamp(y, r - h / 2, h / 2 - r)];
    const out = new THREE.Vector3(x - core[0], y - core[1], side * r).normalize().multiplyScalar(r);
    const p = [core[0] + out.x, core[1] + out.y, out.z];
    if (side > 0) {
      const crown = (1 - (2 * p[0] / w) ** 2) * (1 - (2 * p[1] / h) ** 2);
      const seam = seams.reduce((sum, at) => sum + Math.exp(-(((p[1] - at) / 0.007) ** 2)), 0);
      p[2] -= (out.z / r) * (0.012 * (1 - crown) + 0.009 * seam * Math.min(1, crown * 4));
    }
    return p;
  };
  const position = [];
  for (const side of [-1, 1]) {
    for (let i = 1; i < xs.length; i += 1) {
      for (let j = 1; j < ys.length; j += 1) {
        const [a, b, c, e] = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([p, q]) => point(xs[p], ys[q], side));
        position.push(...(side > 0 ? [a, b, c, a, c, e] : [a, c, b, a, e, c]).flat());
      }
    }
  }
  // The half-round edge between the face's outermost row and the back's.
  const walk = [
    ...xs.map((x) => [x, ys[0]]), ...ys.slice(1).map((y) => [xs.at(-1), y]),
    ...xs.slice(0, -1).reverse().map((x) => [x, ys.at(-1)]), ...ys.slice(0, -1).reverse().map((y) => [xs[0], y]),
  ];
  const side = ([x, y], t) => {
    const core = [clamp(x, r - w / 2, w / 2 - r), clamp(y, r - h / 2, h / 2 - r)];
    const long = Math.hypot(x - core[0], y - core[1]) || 1;
    const out = new THREE.Vector3((x - core[0]) / long, (y - core[1]) / long, 0);
    const from = Math.atan2(r, long);
    const a = from - 2 * from * t;
    return [core[0] + out.x * r * Math.cos(a), core[1] + out.y * r * Math.cos(a), r * Math.sin(a)];
  };
  for (let i = 1; i < walk.length; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const ends = (row) => (row === 0 ? [point(...walk[i - 1], 1), point(...walk[i], 1)] : row === 4 ? [point(...walk[i - 1], -1), point(...walk[i], -1)] : [side(walk[i - 1], row / 4), side(walk[i], row / 4)]);
      const [[a, b], [e, c]] = [ends(k), ends(k + 1)];
      position.push(...a, ...e, ...c, ...a, ...c, ...b);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)), 1.1);
}

// A cut shape `depth` thick from z = 0, its edges rolled by `r` inside its own outline.
function moulded(shape, depth, r, curveSegments = 6) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * r, bevelEnabled: true, bevelSize: r, bevelOffset: -r, bevelThickness: r, bevelSegments: 2, curveSegments });
  return smoothed(g.translate(0, 0, r), 0.8);
}

// A plate of the rear hatch's rim: the ring from r0 to r1 between bearings a0 and a1, d thick,
// facing +z.
function sector(r0, r1, a0, a1, d) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1, a0, a1, false);
  shape.lineTo(r0 * Math.cos(a1), r0 * Math.sin(a1));
  shape.absarc(0, 0, r0, a1, a0, true);
  return moulded(shape, d, Math.min(0.005, d * 0.3));
}

// The T-65 X-wing, one unit across its wing tips (11.76 m), its nose toward +z: the long fuselage
// and its tapering nose, the canopy and the astromech behind it, the four wings in their X with a
// red Red Squadron band on each, the four engines at the wing roots glowing at their exhausts, and
// the four long cannons at the tips. One geometry with its colours shaded in from a fixed sun (the
// cockpit's lamps must not light it), the exhausts apart, and its outline for the training targets.
function xwing() {
  const solid = [];
  const exhausts = [];
  const add = (geometry, color) => solid.push([geometry, new THREE.Color(color)]);
  const square = (rTop, rBottom, long) => new THREE.CylinderGeometry(rTop, rBottom, long, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
  add(square(0.075, 0.075, 0.46).translate(0, 0, -0.30), '#D9D7D0');
  add(square(0.02, 0.07, 0.62).translate(0, 0, 0.23), '#D9D7D0');
  add(new THREE.BoxGeometry(0.06, 0.035, 0.14).translate(0, 0.055, 0.0), '#1A1E24');
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6).translate(0, 0.06, -0.15), '#D9D7D0');
  add(new THREE.CylinderGeometry(0.018, 0.022, 0.014, 6).translate(0, 0.081, -0.15), '#3A62B0');
  const plan = (sx, x0, x1, z0, z1, z2, z3, deep) => {
    const shape = new THREE.Shape();
    [[x0 * sx, z0], [x1 * sx, z2], [x1 * sx, z3], [x0 * sx, z1]].forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
    return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, deep / 2, 0);
  };
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const turn = sx * sy * 0.24;
      const place = (g) => g.rotateZ(turn).translate(0, sy * 0.014, 0);
      add(place(plan(sx, 0.04, 0.47, -0.47, -0.13, -0.40, -0.22, 0.012)), '#D2D0C8');
      add(place(plan(sx, 0.17, 0.25, -0.452, -0.152, -0.437, -0.187, 0.016)), '#B3332B');
      add(place(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 6).rotateX(Math.PI / 2).translate(sx * 0.475, 0, -0.08)), '#BFBDB6');
      add(place(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6).rotateX(Math.PI / 2).translate(sx * 0.475, 0, 0.21)), '#8E8C86');
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 8, 1, true).rotateX(Math.PI / 2).translate(sx * 0.085, sy * 0.06, -0.33), '#A9A8A2');
      add(new THREE.CircleGeometry(0.034, 8).translate(sx * 0.085, sy * 0.06, -0.16), '#2A2E33');
      exhausts.push(new THREE.CircleGeometry(0.03, 8).rotateY(Math.PI).translate(sx * 0.085, sy * 0.06, -0.5));
    }
  }
  const sun = new THREE.Vector3(0.35, 0.85, 0.4).normalize();
  const position = [];
  const color = [];
  const normal = new THREE.Vector3();
  for (const [geometry, base] of solid) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.computeVertexNormals();
    const p = g.attributes.position;
    const nrm = g.attributes.normal;
    for (let k = 0; k < p.count; k += 1) {
      normal.fromBufferAttribute(nrm, k);
      const light = 0.42 + 0.58 * Math.abs(normal.dot(sun));
      position.push(p.getX(k), p.getY(k), p.getZ(k));
      color.push(base.r * light, base.g * light, base.b * light);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const glowing = [];
  for (const g of exhausts) glowing.push(...g.toNonIndexed().attributes.position.array);
  const exhaust = new THREE.BufferGeometry();
  exhaust.setAttribute('position', new THREE.Float32BufferAttribute(glowing, 3));
  return { body, exhaust, outline: new THREE.EdgesGeometry(body, 28) };
}

///////////////
// Drawings
///////////////

// The red glyph vocabulary of the set (21-25): red lamps on black, amber where Rogue One has it.
const RED = PAL.scope;
const red = (a) => `rgba(255,62,42,${a})`;
const INK = '#FFD9CF';                              // the pale red-white of a name on a display
const HUE = { blocked: '#FF3B26', done: '#E0604A', unknown: '#FFB23F', working: '#FF8C5A', idle: '#A0564A' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHASE = { docked: 'DOCKED', lift: 'LAUNCH', jump: 'SUBLIGHT', vortex: 'SUBLIGHT', drop: 'APPROACH', land: 'LANDING', orbit: 'ORBIT' };

// Lines across a screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The targeting display's face: a red vector picture of the space ahead, a run of frames going
// away to the middle, the lines from its corners, range marks, and the field the window shows.
function scopeFace(pen, w, h) {
  pen.fillStyle = '#0A0201';
  pen.fillRect(0, 0, w, h);
  const [cx, cy] = [w / 2, h / 2];
  pen.lineWidth = Math.max(2, w / 120);
  for (let k = 0; k < 6; k += 1) {
    const s = 0.94 * 0.66 ** k;
    pen.strokeStyle = red(0.7 - k * 0.08);
    pen.strokeRect(cx - (s * w) / 2, cy - (s * h) / 2, s * w, s * h);
  }
  pen.strokeStyle = red(0.45);
  pen.beginPath();
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    pen.moveTo(x, y);
    pen.lineTo(cx, cy);
  }
  pen.stroke();
  pen.strokeStyle = red(0.75);
  pen.setLineDash([w / 50, w / 50]);
  pen.beginPath();
  pen.ellipse(cx, cy, (FIELD / SCOPE.yaw) * (w / 2), (FIELD / SCOPE.pitch) * (h / 2), 0, 0, TAU);
  pen.stroke();
  pen.setLineDash([]);
  pen.strokeStyle = RED;
  pen.lineWidth = Math.max(3, w / 70);
  pen.strokeRect(2, 2, w - 4, h - 4);
  scan(pen, w, h);
}

// The aim on the display: a broken ring with four ticks.
function reticle(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#FFE2D6';
  pen.lineWidth = w * 0.08;
  for (let k = 0; k < 4; k += 1) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.24, (k * Math.PI) / 2 + 0.25, ((k + 1) * Math.PI) / 2 - 0.25);
    pen.stroke();
  }
  pen.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    pen.moveTo(w / 2 + dx * w * 0.32, h / 2 + dy * h * 0.32);
    pen.lineTo(w / 2 + dx * w * 0.48, h / 2 + dy * h * 0.48);
  }
  pen.stroke();
}

// A target on the display: brackets at its corners round a small X, in `color`.
function bracket(color) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = color;
    pen.lineWidth = w * 0.1;
    const [a, b] = [w * 0.1, w * 0.3];
    pen.beginPath();
    for (const [x, y, dx, dy] of [[a, a, 1, 1], [w - a, a, -1, 1], [a, h - a, 1, -1], [w - a, h - a, -1, -1]]) {
      pen.moveTo(x + dx * (b - a), y);
      pen.lineTo(x, y);
      pen.lineTo(x, y + dy * (b - a));
    }
    pen.moveTo(w * 0.38, h * 0.38);
    pen.lineTo(w * 0.62, h * 0.62);
    pen.moveTo(w * 0.62, h * 0.38);
    pen.lineTo(w * 0.38, h * 0.62);
    pen.stroke();
  };
}

// A burst on the display: lines out from a point.
function starburst(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#FFE6B0';
  pen.lineWidth = w * 0.07;
  pen.beginPath();
  for (let k = 0; k < 8; k += 1) {
    const a = (k * TAU) / 8;
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.12, h / 2 + Math.sin(a) * h * 0.12);
    pen.lineTo(w / 2 + Math.cos(a) * w * (k % 2 ? 0.3 : 0.46), h / 2 + Math.sin(a) * h * (k % 2 ? 0.3 : 0.46));
  }
  pen.stroke();
}

// The score over the display, and the range to the nearest target (or LOCK) under it, red on black.
function tally(pen, w, h, view) {
  pen.fillStyle = '#060101';
  pen.fillRect(0, 0, w, h);
  pen.font = `700 ${Math.round(h * 0.8)}px ${FACE}`;
  pen.textBaseline = 'middle';
  pen.fillStyle = RED;
  pen.textAlign = 'left';
  pen.fillText(view.top ? `H ${String(view.hits).padStart(2, '0')}` : view.range ? String(view.range).padStart(4, '0') : '----', w * 0.04, h * 0.54);
  pen.textAlign = 'right';
  if (view.top) pen.fillText(`S ${String(view.shots).padStart(2, '0')}`, w * 0.96, h * 0.54);
  else {
    pen.fillStyle = view.locked ? '#FFE0A0' : red(0.6);
    pen.fillText(view.locked ? 'LOCK' : view.training ? 'TRN' : 'CBT', w * 0.96, h * 0.54);
  }
}

// The status display, a triangle point up in its bezel: STATUS and the flight's phase in its
// narrow top, then the space's sessions, one a row, each with a lamp in its state's red and its
// word, on the rows that widen toward the base; or how to start a space. Each row is fitted to the
// triangle's width at its height.
function drawStatus(pen, w, h, view) {
  pen.fillStyle = '#050101';
  pen.fillRect(0, 0, w, h);
  const room = (y) => (w * y) / h - w * 0.09;        // the width of the triangle at height y, less a margin
  const row = (words, y, size, o) => text(pen, words, w / 2, y, { font: fitFont(pen, words, room(y - size * 0.3), size, FACE, o.weight ?? 700, 1), color: o.color, align: 'center', track: '1px' });
  row('STATUS', h * 0.27, Math.round(h * 0.06), { color: RED });
  row(PHASE[view.phase] ?? 'DOCKED', h * 0.37, Math.round(h * 0.062), { color: '#FFB23F', weight: 600 });
  pen.fillStyle = red(0.5);
  pen.fillRect(w / 2 - room(h * 0.41) / 2, h * 0.405, room(h * 0.41), Math.max(2, h * 0.006));
  const size = Math.round(h * 0.09);
  if (view.empty) {
    row('NO SPACE YET', h * 0.58, size, { color: INK });
    row('PRESS SHIFT N', h * 0.7, size, { color: RED });
  } else if (!view.sessions.length) {
    row('NO SESSIONS', h * 0.64, size, { color: RED });
  } else {
    const rows = [0.56, 0.78];
    const many = view.sessions.length > rows.length;
    const shown = view.sessions.slice(0, many ? rows.length - 1 : rows.length);
    shown.forEach((entry, i) => {
      const y = h * rows[i];
      const span = room(y - size * 0.4);
      const left = w / 2 - span / 2;
      const hue = HUE[entry.status] ?? HUE.unknown;
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.fillStyle = hue;
      pen.fillRect(left, y - size * 0.72, size * 0.62, size * 0.62);
      pen.font = `600 ${Math.round(size * 0.78)}px ${FACE}`;
      const said = pen.measureText(word).width;
      const name = `${i + 1} ${entry.name ?? ''}`;
      text(pen, name, left + size * 0.95, y, { font: fitFont(pen, name, span - said - size * 1.4, size, FACE, 700, 0), color: INK });
      text(pen, word, left + span, y, { font: `600 ${Math.round(size * 0.78)}px ${FACE}`, color: hue, align: 'right' });
    });
    if (many) row(`+ ${view.sessions.length - shown.length} MORE`, h * rows[rows.length - 1], size, { color: RED, weight: 600 });
  }
  scan(pen, w, h);
}

// The nav readout beside the switch: where the ship is bound.
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#080101';
  pen.fillRect(0, 0, w, h);
  text(pen, view.words, w / 2, h * 0.74, { font: fitFont(pen, view.words, w * 0.88, Math.round(h * 0.66), FACE, 700, 1), color: view.homing ? '#FFB23F' : RED, align: 'center' });
}

// The sensor scope's face: red rings and cross lines on black, and three contacts.
function scannerFace(pen, w, h) {
  pen.fillStyle = '#080101';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = red(0.6);
  pen.lineWidth = Math.max(2, w / 60);
  for (const r of [0.15, 0.3, 0.45]) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * r, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.04);
  pen.lineTo(w / 2, h * 0.96);
  pen.moveTo(w * 0.04, h / 2);
  pen.lineTo(w * 0.96, h / 2);
  pen.stroke();
  pen.fillStyle = '#FFB23F';
  for (const [x, y] of [[0.62, 0.3], [0.33, 0.58], [0.7, 0.66]]) pen.fillRect(w * x, h * y, w * 0.04, w * 0.04);
}

// A calm panel's face: black, a few red glyph rows dim and one glyph triangle.
function calmFace(pen, w, h) {
  pen.fillStyle = '#07080A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#24272C';
  pen.lineWidth = w * 0.01;
  pen.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
  pen.save();
  pen.beginPath();
  pen.moveTo(w * 0.1, h * 0.14);
  pen.lineTo(w * 0.62, h * 0.14);
  pen.lineTo(w * 0.36, h * 0.86);
  pen.closePath();
  pen.clip();
  pen.translate(w * 0.06, h * 0.02);
  glyphPanel(pen, w * 0.6, w * 0.6, 7, '#B8261A');
  pen.restore();
  pen.strokeStyle = '#3A1A16';
  pen.lineWidth = w * 0.012;
  pen.beginPath();
  pen.moveTo(w * 0.1, h * 0.14);
  pen.lineTo(w * 0.62, h * 0.14);
  pen.lineTo(w * 0.36, h * 0.86);
  pen.closePath();
  pen.stroke();
}

// A screen of w by h metres with its own canvas, repainted when what it shows changes.
function display(parent, name, w, h, ppm, at = [0, 0, 0], geometry = null) {
  const texture = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), () => {});
  const screen = new THREE.Mesh(geometry ?? new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(...at);
  parent.add(screen);
  return { screen, texture, shown: '' };
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// Turn `object` at `at` so that its +z faces `toward`.
const aiming = new THREE.Matrix4();
function faceTo(object, at, toward) {
  object.position.set(...at);
  aiming.lookAt(v3(toward), v3(at), UP);
  object.quaternion.setFromRotationMatrix(aiming);
  object.updateMatrix();
  return object;
}

// Set a mesh made from a unit bar along z (or a bar from barMatrix) to run from a to b.
function stretch(mesh, a, b) {
  barMatrix(a, b).decompose(mesh.position, mesh.quaternion, mesh.scale);
}

///////////////
// build
///////////////

let current = null;                                 // the cockpit as last built, for the controls' tips

// The air of the whole inside, one hemisphere light in the room's own scene: dim and cold in the
// ball (plan.js LIGHT.air), as it was before the rework up in the tube, which is lit for itself.
const TUBE_AIR = { sky: '#B8C2CE', ground: '#3A3F46', power: 0.95 };

// What a control is worked by: invisible boxes ([w, h, d, x, y, z]) round what is pointed at, kept
// apart from what is seen so that idle can put them away while the owner is in the tube: a control
// is offered only in the zone the owner stands in.
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
function pick(parent, name, boxes) {
  const group = new THREE.Group();
  group.name = name;
  for (const [w, h, d, x, y, z] of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
    mesh.position.set(x, y, z);
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

// The photographed grain on each surface (wear.js), over the colour it has: an Imperial cockpit is kept
// clean, its plates mill-marked steel, its frames and cases enamel, its fittings brushed metal. Nothing
// here glows of itself but its lamps and screens; `fill` is the room's dim light on each instead.
const WORN = { ship: 'tie', room: 'room', ahead: 0, scale: 1, grime: 0.22, chips: 0, relief: 0.1, spread: 0.12, dirt: '#15171A', fill: 1.4 };
const PLATED = { set: 'steel', setScale: 0.7, setStrength: [0.9, 1.6, 1.3], mirror: 0.35, fill: 1.8 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1.1], mirror: 0.6 };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.3 };
const COLD = '#A9C8F0';                              // the fill on the blue-grey metals
const HIDE = { set: 'leather', setScale: 0.45, setStrength: [0.9, 5, 1.8], mirror: 0.45, fill: 2.6 };
const GRAIN = {
  plateA: PLATED,
  plateB: PLATED,
  frame: ENAMEL,
  boss: ENAMEL,
  well: ENAMEL,
  black: { ...ENAMEL, mirror: 0.55, fill: 2.4 },
  edge: { ...BRUSHED, setStrength: [1, 1.4, 1] },
  gunmetal: { ...BRUSHED, fill: 2.4, tint: COLD },
  bevel: { ...BRUSHED, setStrength: [1, 1.2, 1], fill: 2.2, tint: COLD },
  rim: { ...BRUSHED, fill: 2 },
  hatchShoulder: { ...BRUSHED, fill: 3, tint: COLD },
  chrome: { ...BRUSHED, setStrength: [0.7, 0.9, 0.8], mirror: 1 },
  buckle: { ...BRUSHED, setStrength: [0.7, 0.9, 0.8], mirror: 0.9 },
  steel: BRUSHED,
  deck: { set: 'grit', setScale: 0.5, setStrength: [1, 2, 1], fill: 2 },
  tread: { set: 'plate', setScale: 0.5, setStrength: [1.2, 1, 1], mirror: 0.6, fill: 2 },
  seat: HIDE,
  grip: { set: 'rubber', setScale: 0.3, setStrength: [1, 1.6, 1], mirror: 0.3, fill: 2.4 },
  strap: { set: 'canvas', setScale: 0.12, setStrength: [1.2, 2.5, 1], fill: 2.6 },
  red: { ...ENAMEL, setStrength: [0.2, 0.5, 0.5], mirror: 0.15, fill: 4 },
};

export function build({ zones, scene }) {
  const zone = zones.cockpit;
  const kit = batch();
  const both = THREE.DoubleSide;
  const mat = {
    plateA: std('#2B2F36', { rough: 0.8, metal: 0.12 }),
    plateB: std('#33373E', { rough: 0.8, metal: 0.12 }),
    frame: std('#41454D', { rough: 0.5, metal: 0.35 }),
    boss: std('#3C4048', { rough: 0.5, metal: 0.35 }),
    gunmetal: std('#1E252F', { rough: 0.48, metal: 0.25, side: both }),
    bevel: std('#A5B1BF', { rough: 0.32, metal: 0.18, side: both }),
    chrome: std('#46505B', { rough: 0.39, metal: 0.35 }),
    rim: std('#545A64', { rough: 0.42, metal: 0.3 }),
    hatchShoulder: std('#657180', { rough: 0.43, metal: 0.2 }),
    steel: std(PAL.steel, { rough: 0.55, metal: 0.4 }),
    black: std(PAL.console, { rough: 0.65, metal: 0.25, side: both }),
    deck: std(PAL.console, { rough: 0.75, metal: 0.2 }),
    tread: std('#1B1E22', { rough: 0.55, metal: 0.4 }),
    edge: std('#2C3035', { rough: 0.45, metal: 0.45 }),
    seat: std('#17191C', { rough: 0.7, metal: 0.02 }),
    grip: std('#0D0E10', { rough: 0.7 }),
    strap: std('#0D0E10', { rough: 0.8 }),
    buckle: std('#8A949E', { rough: 0.35, metal: 0.7 }),
    well: std(PAL.frame, { rough: 0.6, metal: 0.3, side: THREE.BackSide }),
    red: std('#E0261C', { rough: 0.72 }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(mat[name], { ...WORN, ...grain });
  const picks = [];

  // ---- the lining ----
  // The plates, two shades alternating, cut round the hatch's hole; a heavy frame along every edge
  // left, standing in off the plates; a six-sided boss over each joint of the frames; and a few
  // bolt heads along them.
  const corner = new Map();                         // the joints, by where they are
  const edges = new Map();                          // the frames, by their two joints
  const key = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
  const shades = [[], []];
  for (const p of facets()) {
    if (p.band === LINING.rings.length - 2) continue;   // the pane bulkhead takes the last band
    const left = clipHole(p.corners);
    if (left) shades[p.k % 2].push({ points: left, n: p.normal });
    p.corners.forEach((a, i) => {
      const b = p.corners[(i + 1) % 3];
      const id = [key(a), key(b)].sort().join('|');
      if (!edges.has(id)) edges.set(id, { a, b, n: new THREE.Vector3() });
      edges.get(id).n.add(p.normal);
      for (const c of [a, b]) if (!corner.has(key(c))) corner.set(key(c), c);
    });
  }
  kit.add(pressed(shades[0]), mat.plateA);
  kit.add(pressed(shades[1]), mat.plateB);
  let nth = 0;
  for (const { a, b, n } of edges.values()) {
    if ((inHole(a) && inHole(b)) || (a.z < BARE && b.z < BARE)) continue;
    const [p, q] = inHole(a) ? [crossing(a, b), b] : inHole(b) ? [a, crossing(b, a)] : [a, b];
    const bar = along(p.toArray(), q.toArray(), n.normalize(), LINING.stand / 2);
    kit.put(new THREE.BoxGeometry(LINING.frame, LINING.stand, bar.long + 0.03), mat.frame, bar.m);
    nth += 1;
    if (hash(nth * 3.7) > 0.62) {
      for (const f of [0.3, 0.7]) {
        const at = p.clone().lerp(q, f).addScaledVector(bar.y, LINING.stand + 0.002);
        kit.put(new THREE.SphereGeometry(0.009, 6, 2, 0, TAU, 0, Math.PI / 2), mat.chrome, standAt(at, bar.y));
      }
    }
  }
  for (const c of corner.values()) {
    if (inHole(c) || c.z < BARE) continue;
    const inward = MIDDLE.clone().sub(c).normalize();
    kit.put(nut(0.02, 0.024, 0.03), mat.boss, standAt(c.clone().addScaledVector(inward, 0.012), inward));
  }

  // The hatch well: a collar over the lining's cut round the hole, the well's wall up to the rim,
  // and a ring of bolts in the collar.
  const sphereY = (r, down) => CY + Math.sqrt(RI * RI - r * r) - down;
  const collar = [[WELL.lip, WELL.foot + 0.012], [WELL.r + 0.01, WELL.foot - 0.005], [WELL.r + 0.06, sphereY(WELL.r + 0.06, 0.07)], [WELL.collar, sphereY(WELL.collar, 0.085)]];
  kit.add(new THREE.LatheGeometry(collar.map(([r, y]) => new THREE.Vector2(r, y)), 48), mat.edge);
  kit.add(new THREE.CylinderGeometry(WELL.r, WELL.r, LIP - WELL.foot + 0.01, 48, 1, true), mat.well, 0, (LIP + WELL.foot) / 2, 0);
  for (let k = 0; k < 10; k += 1) {
    const b = (k * TAU) / 10 + TAU / 20;
    const r = WELL.r + 0.1;
    kit.add(nut(0.011, 0.011, 0.012).rotateX(Math.PI), mat.chrome, -r * Math.sin(b), sphereY(r, 0.083) - 0.006, r * Math.cos(b));
  }

  // The floor: a dark deck in the bottom of the ball and the tread plate on it.
  const deckR = Math.sqrt(RI * RI - (CY - FLOOR) ** 2);
  kit.add(new THREE.CircleGeometry(deckR, 48).rotateX(-Math.PI / 2), mat.deck, 0, FLOOR - 0.006, 0);
  kit.add(new THREE.BoxGeometry(0.56, 0.02, 0.62), mat.tread, 0, FLOOR - 0.01, 0);

  // ---- the forward viewport ----
  // From the lining's first ring, a short sleeve out to the round frame on the glass and the frame's
  // face round the panes; the octagon's bars and the eight struts from its corners out to the frame,
  // each gunmetal with its bright bevelled edge toward the eye; chrome bolt heads where the struts
  // meet the octagon and the frame.
  const first = Array.from({ length: LINING.round }, (_, j) => v3(onBall(RI, LINING.rings[0], WINDOW.inside + (j * TAU) / LINING.round)));
  const sleeve = [];
  first.forEach((c, j) => {
    const d = first[(j + 1) % first.length];
    for (let s = 0; s < 8; s += 1) {
      const [p0, p1] = [c.clone().lerp(d, s / 8), c.clone().lerp(d, (s + 1) / 8)];
      const out = (p) => v3(onPane(RIM - 0.03, Math.atan2(-p.x, p.y - CY), PANE - 0.006));
      const [q0, q1] = [out(p0), out(p1)];
      const n = MIDDLE.clone().setZ(p0.z).sub(p0).normalize();
      sleeve.push({ points: [p0, p1, q1], n }, { points: [p0, q1, q0], n });
    }
  });
  kit.add(smoothed(fans(sleeve), 0.9), mat.gunmetal);
  kit.add(new THREE.TorusGeometry(RIM - 0.028, 0.007, 10, 64), mat.gunmetal, 0, CY, PANE - 0.01);
  kit.add(new THREE.RingGeometry(RIM - 0.035, RIM + 0.03, 64), mat.gunmetal, 0, CY, PANE - 0.004);
  const toward = new THREE.Vector3(0, 0, -1);
  const slat = (a, b, w, pickedEdge) => {
    const bar = along(a, b, toward);
    const x = w / 2;
    const y = BAR.deep / 2;
    const c = BAR.bevel;
    const end = bar.long / 2 + 0.007;
    const section = [
      [-x, -y], [x, -y], [x, y - BAR.bevelDepth], [x - c, y], [-x + c, y], [-x, y - BAR.bevelDepth],
    ];
    const at = ([u, v], z) => new THREE.Vector3(u, v, z).applyMatrix4(bar.m);
    // Its faces, each stopping short of its corners, and a narrow roll round each corner from one
    // face's normal to the next's.
    const faces = section.map((p, i) => {
      const q = section[(i + 1) % section.length];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const cut = BAR.roll / long;
      const lerp = (f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      const n = bar.x.clone().multiplyScalar(q[1] - p[1]).addScaledVector(bar.y, p[0] - q[0]).normalize();
      return { from: lerp(cut), to: lerp(1 - cut), n, surface: i === pickedEdge ? mat.bevel : i === 2 || i === 4 ? mat.rim : mat.gunmetal };
    });
    faces.forEach((face, i) => {
      const next = faces[(i + 1) % faces.length];
      kit.add(fans([{ points: [at(face.from, -end), at(face.to, -end), at(face.to, end), at(face.from, end)], n: face.n }]), face.surface);
      const n = face.n.clone().add(next.n).normalize();
      const roll = fans([{ points: [at(face.to, -end), at(next.from, -end), at(next.from, end), at(face.to, end)], n }]);
      const { position, normal } = roll.attributes;
      const near = at(face.to, 0);
      for (let v = 0; v < position.count; v += 1) {
        const off = new THREE.Vector3().fromBufferAttribute(position, v).sub(near);
        const own = off.addScaledVector(bar.z, -off.dot(bar.z)).length() < 1e-5 ? face.n : next.n;
        normal.setXYZ(v, own.x, own.y, own.z);
      }
      kit.add(roll, i === pickedEdge || next.surface === mat.bevel ? mat.bevel : mat.rim);
    });
    for (const side of [-1, 1]) {
      kit.add(fans([{ points: section.map((p) => at(p, side * end)), n: bar.z.clone().multiplyScalar(side) }]), mat.gunmetal);
    }
  };
  const mid = BAR.back - BAR.deep / 2;
  SPOKES.forEach((b, k) => {
    const next = SPOKES[(k + 1) % 8];
    // The octagon's bar, its bevel on the edge toward the octagon's middle.
    const a0 = onPane(OCT, b, mid);
    const a1 = onPane(OCT, next, mid);
    const inward = along(a0, a1, toward).x.dot(v3([0, CY, mid]).sub(v3(a0))) > 0 ? 2 : 4;
    slat(a0, a1, WINDOW.strut, inward);
    slat(onPane(OCT + WINDOW.strut / 2, b, mid), onPane(RIM + 0.01, b, mid), WINDOW.strut, Math.sin(b) > 0 ? 2 : 4);
    for (const r of [OCT, RIM - 0.01]) {
      const at = v3(onPane(r, b, BAR.back - BAR.deep + 0.001));
      kit.put(new THREE.SphereGeometry(0.0065, 6, 2, 0, TAU, 0, Math.PI / 2), mat.chrome, standAt(at, new THREE.Vector3(0, 0, -1)));
    }
  });
  // The panes: the octagon and the ring of eight round it, each a real window. A dark pane of glass
  // stands in for each while the owner is up in the tube (idle), where a live window would draw the
  // whole hangar again for the little of it seen down the hatch.
  const glass = basic('#A8C4D6', { opacity: 0.12, side: both });
  const smoked = std('#0B1118', { rough: 0.15, metal: 0.7, side: both });
  const at2 = (r, b) => [-r * Math.sin(b), r * Math.cos(b)];
  const octagon = SPOKES.map((b) => at2(OCT, b));
  const round = Array.from({ length: 48 }, (_, k) => at2(RIM + 0.02, (k * TAU) / 48));
  const centre = new THREE.Mesh(paneShape(octagon), glass);
  centre.name = 'tie-viewport';
  const outer = new THREE.Mesh(paneShape(round, [octagon]), glass);
  outer.name = 'tie-viewport-ring';
  const panes = [centre, outer];
  const shut = [];
  for (const pane of panes) {
    pane.position.set(0, CY, PANE);
    pane.userData.outside = 'window';
    zone.add(pane);
    const dark = new THREE.Mesh(pane.geometry, smoked);
    dark.position.copy(pane.position);
    dark.visible = false;
    zone.add(dark);
    shut.push(dark);
  }

  // ---- the sill and the targeting computer ----
  // The sill under the window, out of the seated view, with the computer's track along its top.
  const side = new THREE.Shape();
  [[SILL.back, SILL.top], [SILL.front, SILL.top], [0.42, FLOOR], [SILL.back, FLOOR]].forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
  kit.add(moulded(side, 2 * SILL.half, 0.01).rotateY(-Math.PI / 2).translate(SILL.half, 0, 0), mat.black);
  kit.add(new THREE.BoxGeometry(0.03, 0.004, SILL.front - SILL.back - 0.06), lit('#050606'), 0, SILL.top + 0.002, (SILL.front + SILL.back) / 2);
  for (const sx of [-1, 1]) kit.add(new THREE.BoxGeometry(0.012, 0.012, SILL.front - SILL.back - 0.04), mat.edge, sx * 0.025, SILL.top + 0.006, (SILL.front + SILL.back) / 2);
  // Either side of the track two rubber pads, screwed down at their corners.
  const run = (SILL.front - SILL.back - 0.05) / 2;
  for (const sx of [-1, 1]) {
    for (const f of [-1, 1]) {
      const z = (SILL.front + SILL.back) / 2 + f * (run / 2 + 0.005);
      kit.add(roundedBox(0.13, 0.008, run, 0.004, 2), mat.grip, sx * 0.115, SILL.top + 0.002, z);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add(nut(0.005, 0.006, 0.004), mat.chrome, sx * 0.115 + dx * 0.054, SILL.top + 0.008, z + dz * (run / 2 - 0.011));
    }
  }
  // The computer: the small dark box with its red lamp on top of its face, the display under the
  // lamp (the score, the scope, the range), on the stalk, whose foot rides its carriage on the
  // track. The box faces -z, toward the pilot; the screen's own +x is the pilot's right.
  const computer = new THREE.Group();
  computer.name = 'tie-targeting-box';
  zone.add(computer);
  const box = batch();
  box.add(roundedBox(BOX.w, BOX.h, BOX.d, 0.007, 2), mat.black);
  box.add(new THREE.BoxGeometry(BOX.w + 0.006, 0.008, BOX.d + 0.006), mat.edge, 0, BOX.h / 2 - 0.004, 0);
  box.add(new THREE.BoxGeometry(BOX.w + 0.006, 0.008, BOX.d + 0.006), mat.edge, 0, -BOX.h / 2 + 0.004, 0);
  box.add(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10), mat.edge, 0, -BOX.h / 2 - 0.004, 0);
  box.add(new THREE.CylinderGeometry(0.014, 0.016, 0.006, 12).rotateX(Math.PI / 2), mat.chrome, 0, BOX.h / 2 - 0.016, -BOX.d / 2 - 0.002);
  box.done(computer, false);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(STALK.lamp, 20, 8, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2), lit('#FF2A1C'));
  lamp.position.set(0, BOX.h / 2 - 0.016, -BOX.d / 2 - 0.004);
  computer.add(lamp);
  const lampGlow = glow(computer, '#FF3A22', 0.05, 0, BOX.h / 2 - 0.016, -BOX.d / 2 - 0.01, 0.5);
  picks.push(pick(computer, 'tie-targeting', [[BOX.w + 0.05, BOX.h + 0.05, BOX.d + 0.05, 0, 0, -0.01]]));
  const screen = new THREE.Group();
  screen.position.set(0, -0.012, -BOX.d / 2 - 0.0015);
  screen.rotation.y = Math.PI;
  computer.add(screen);
  const plane = (w, h, material, z, y = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(0, y, z);
    screen.add(mesh);
    return mesh;
  };
  const flat = (paint, px) => new THREE.MeshBasicMaterial({ map: canvasTex(px, px, paint), transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const scopeMat = new THREE.MeshBasicMaterial({ map: canvasTex(372, 270, scopeFace), color: '#5A2A26', toneMapped: false, fog: false });
  plane(SCREEN.w, SCREEN.h, scopeMat, 0);
  const cross = plane(0.011, 0.011, flat(reticle, 64), 0.0006);
  const lockMat = { free: flat(bracket(RED), 48), locked: flat(bracket('#FFE0A0'), 48) };
  const blips = PASSES.map(() => plane(0.008, 0.008, lockMat.free, 0.0008));
  const burst = plane(0.016, 0.016, flat(starburst, 64), 0.001);
  burst.visible = false;
  const score = display(screen, 'tie-targeting-score', SCREEN.w, 0.011, 4000, [0, SCREEN.h / 2 + 0.0075, 0]);
  const range = display(screen, 'tie-targeting-range', SCREEN.w, 0.010, 4000, [0, -SCREEN.h / 2 - 0.007, 0]);
  // The stalk and its carriage, posed with the box (poseComputer).
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2), mat.steel);
  stalk.name = 'tie-targeting-stalk';
  const carriage = new THREE.Mesh(roundedBox(0.05, 0.03, 0.07, 0.007, 2), mat.edge);
  zone.add(stalk, carriage);
  const arm = { computer, links: [stalk, carriage], k: 0, down: false };
  poseComputer(arm);

  // ---- the guns ----
  // What a click fires: the yoke's grips, and while seated with the computer raised the whole of
  // the window, so that a click wherever the pilot looks out of it fires there. Invisible; the line
  // it was last tried along is kept, which is how the guns know where the pilot points. Its shape
  // is the grips, so the glow on a pointed control sits on them and not on the glass; it stands
  // in the octagon's lower half, where the seat looks, so that pointing finds it.
  const gunsAt = [0, CY - 0.12, PANE - 0.12];
  const gripBox = (sx) => new THREE.BoxGeometry(0.07, YOKE.tall + 0.04, 0.07).translate(sx * YOKE.grip[0] - gunsAt[0], YOKE.grip[1] + YOKE.tall / 2 - gunsAt[1], YOKE.grip[2] - gunsAt[2]);
  const gripShape = new THREE.BufferGeometry();
  const gripParts = [gripBox(-1), gripBox(1)].map((g) => g.toNonIndexed());
  gripShape.setAttribute('position', new THREE.Float32BufferAttribute([...gripParts[0].attributes.position.array, ...gripParts[1].attributes.position.array], 3));
  const guns = new THREE.Mesh(gripShape, HIDDEN);
  guns.name = 'tie-guns';
  guns.position.set(...gunsAt);
  guns.visible = false;
  zone.add(guns);
  const pointing = { dir: new THREE.Vector3(), at: -1 };
  const meet = new THREE.Vector3();
  const middle = new THREE.Vector3(0, CY, PANE - 0.09);
  guns.raycast = function raycast(caster, hits) {
    const ray = caster.ray;
    if (ray.origin.distanceTo(EYE) > 0.3) return;
    pointing.dir.copy(ray.direction);
    pointing.at = performance.now();
    if (ray.direction.z >= 0.05) {
      const far = (middle.z - ray.origin.z) / ray.direction.z;
      ray.at(far, meet);
      if (meet.distanceTo(middle) < RIM && far < caster.far) hits.push({ distance: far, point: meet.clone(), object: this });
    }
    THREE.Mesh.prototype.raycast.call(this, caster, hits);
  };
  // The X-wings, drawn small and near inside the glass, flattened along the line of sight so that
  // the struts in front stay in front; solid, or the computer's red outlines.
  const shape = xwing();
  const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  const exhaustMat = basic('#FF6A48', { additive: true, fog: false, side: both });
  const outlineMat = new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const craft = PASSES.map((_, i) => {
    const holder = new THREE.Group();
    holder.visible = false;
    holder.name = `tie-xwing-${i}`;
    const ship = new THREE.Group();
    const solid = new THREE.Group();
    solid.add(new THREE.Mesh(shape.body, solidMat), new THREE.Mesh(shape.exhaust, exhaustMat));
    const outline = new THREE.LineSegments(shape.outline, outlineMat);
    ship.add(solid, outline);
    holder.add(ship);
    zone.add(holder);
    return { holder, ship, solid, outline };
  });
  const bolts = GUNS.map(() => pulse(zone));
  const reflections = MUZZLES.map(([x, y]) => {
    const rim = (RIM - 0.025) / Math.hypot(x, y - CY);
    const flare = glow(zone, PAL.laser, 0.14, x * rim, CY + (y - CY) * rim, PANE - 0.046, 0);
    flare.visible = false;
    flare.renderOrder = 3;
    return flare;
  });
  const strike = glow(zone, PAL.laser, 0.04, 0, 0, 0, 0);
  strike.visible = false;
  const blast = glow(zone, '#FFD9A0', 0.05, 0, 0, 0, 0);
  blast.visible = false;
  const sparks = Array.from({ length: 8 }, () => {
    const spark = glow(zone, '#FFB45A', 0.012, 0, 0, 0, 0);
    spark.visible = false;
    return spark;
  });

  // ---- the yoke ----
  // Under the view: a column off the floor to a bar across, an upright grip at each end with a red
  // trigger at its front and a red button on its top. It rocks a little.
  const yoke = new THREE.Group();
  yoke.position.set(0, YOKE.bar, YOKE.grip[2]);
  yoke.name = 'tie-yoke';
  zone.add(yoke);
  const yk = batch();
  const [gx, gy, gz] = [YOKE.grip[0], YOKE.grip[1] - YOKE.bar, 0];
  yk.add(new THREE.CylinderGeometry(0.022, 0.03, YOKE.bar - YOKE.foot, 8), mat.steel, 0, -(YOKE.bar - YOKE.foot) / 2, 0);
  yk.add(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 10), mat.edge, 0, YOKE.foot - YOKE.bar + 0.01, 0);
  yk.bar([-gx, 0, 0], [gx, 0, 0], 0.035, 0.035, mat.edge, 0.03);
  const triggers = [];
  for (const sx of [-1, 1]) {
    yk.bar([sx * gx, 0, 0], [sx * gx, gy, gz], 0.028, 0.028, mat.edge, 0.01);
    yk.add(new THREE.LatheGeometry(GRIP.map(([r, f]) => new THREE.Vector2(r, f * YOKE.tall)), 24), mat.grip, sx * gx, gy + YOKE.tall / 2, gz);
    yk.add(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8), mat.red, sx * gx, gy + YOKE.tall + 0.004, gz);
    const trigger = new THREE.Mesh(roundedBox(0.014, 0.03, 0.018, 0.005, 2), mat.red);
    trigger.position.set(sx * gx, gy + YOKE.tall * 0.62, gz + 0.028);
    trigger.userData.rest = trigger.position.z;
    yoke.add(trigger);
    triggers.push(trigger);
  }
  yk.done(yoke, false);

  // ---- the panels ----
  // Each a black face set on a slab, facing the seated eye, on a bracket to the wall behind it.
  const panelOf = (spec) => {
    const at = fromEye(spec.yaw, spec.pitch, spec.far);
    const panel = faceTo(new THREE.Group(), at, EYE.toArray());
    zone.add(panel);
    const put = (geometry, material, x, y, z) => kit.put(geometry, material, panel.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
    put(new THREE.BoxGeometry(spec.w + 0.02, spec.h + 0.02, 0.05), mat.black, 0, 0, -0.026);
    for (const y of [-1, 1]) put(new THREE.BoxGeometry(spec.w + 0.03, 0.016, 0.06), mat.edge, 0, y * (spec.h / 2 + 0.008), -0.02);
    const back = v3(at).addScaledVector(v3(at).sub(EYE).normalize(), 0.05);
    for (const x of [-1, 1]) put(new THREE.BoxGeometry(0.016, spec.h + 0.03, 0.06), mat.edge, x * (spec.w / 2 + 0.008), 0, -0.02);
    kit.bar(back.toArray(), toWall(back, back.clone().sub(EYE).normalize(), RI - 0.02).toArray(), 0.09, 0.07, mat.edge);
    return { panel, put };
  };
  const right = panelOf(PANELS.right);
  const left = panelOf(PANELS.left);
  const fit = (mesh, x, y, z = 0.004) => {
    mesh.position.set(x, y, z);
    right.panel.add(mesh);
    return mesh;
  };
  right.put(new THREE.PlaneGeometry(PANELS.right.w, PANELS.right.h), mat.black, 0, 0, 0.0005);
  // The status display (it is the room's monitor, plan.js STATUS), a triangle point up in a
  // triangular bezel whose rim lights red, and flashes while a session waits on the owner.
  const { apex, base, half } = ON.status;
  const tri = [[apex[0] - half, base], [apex[0] + half, base], apex];
  const status = display(right.panel, 'tie-status-screen', 2 * half, apex[1] - base, 2400, [0, 0, 0.006], triangle(tri));
  status.screen.frustumCulled = false;
  picks.push(pick(right.panel, 'tie-status', [[2 * half * 0.8, (apex[1] - base) * 0.8, 0.02, apex[0], base + (apex[1] - base) * 0.35, 0.012]]));
  const bezel = tri.map((p) => [p[0] + (p[0] - apex[0]) * 0.07, p[1] + (p[1] - (base + apex[1]) / 2) * 0.09]);
  bezel.forEach((p, i) => {
    const q = bezel[(i + 1) % 3];
    const a = v3([...p, 0.012]).applyMatrix4(right.panel.matrix);
    const b = v3([...q, 0.012]).applyMatrix4(right.panel.matrix);
    kit.bar(a.toArray(), b.toArray(), 0.016, 0.016, mat.edge, 0.016);
  });
  const rim = [];
  tri.forEach((p, i) => {
    const q = tri[(i + 1) % 3];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(dx, dy);
    rim.push(new THREE.PlaneGeometry(long + 0.004, 0.0035).rotateZ(Math.atan2(dy, dx)).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0));
  });
  const rimShape = new THREE.BufferGeometry();
  const rimParts = rim.map((g) => g.toNonIndexed());
  rimShape.setAttribute('position', new THREE.Float32BufferAttribute(rimParts.flatMap((g) => [...g.attributes.position.array]), 3));
  const caution = fit(new THREE.Mesh(rimShape, basic('#5A120C', { fog: false })), 0, 0, 0.0075);
  caution.name = 'tie-caution';
  // The sensor scope: a small round red screen in a raised ring, with its sweep.
  const [sx0, sy0, sr] = ON.scanner;
  const scanner = fit(new THREE.Mesh(new THREE.CircleGeometry(sr, 28), new THREE.MeshBasicMaterial({ map: canvasTex(160, 160, scannerFace), toneMapped: false, fog: false })), sx0, sy0, 0.012);
  right.put(new THREE.CylinderGeometry(sr + 0.01, sr + 0.012, 0.022, 24).rotateX(Math.PI / 2), mat.edge, sx0, sy0, 0.0);
  picks.push(pick(right.panel, 'tie-scanner', [[2 * sr + 0.02, 2 * sr + 0.02, 0.03, sx0, sy0, 0.014]]));
  const sweep = fit(new THREE.Mesh(new THREE.PlaneGeometry(0.0025, sr * 0.92).translate(0, sr * 0.46, 0), basic('#FFC8B8', { fog: false })), sx0, sy0, 0.0135);
  // The comlink: a grille and a lit button.
  const comm = new THREE.Group();
  fit(comm, ON.comm[0], ON.comm[1], 0.0);
  const commBox = batch();
  commBox.add(new THREE.BoxGeometry(0.07, 0.05, 0.022), mat.edge, 0, 0, 0.011);
  for (let k = 0; k < 4; k += 1) commBox.add(new THREE.BoxGeometry(0.036, 0.004, 0.004), mat.black, -0.012, 0.015 - k * 0.01, 0.023);
  commBox.done(comm, false);
  const commButton = new THREE.Mesh(roundedBox(0.018, 0.018, 0.01, 0.003, 2), lit('#FF5A2A'));
  commButton.position.set(0.019, 0, 0.026);
  commButton.userData.rest = 0.026;
  comm.add(commButton);
  picks.push(pick(comm, 'tie-comm', [[0.08, 0.06, 0.05, 0, 0, 0.02]]));
  // The nav switch: a guarded toggle with its lamp, and under it the readout of where the ship is
  // bound.
  const nav = new THREE.Group();
  fit(nav, ON.nav[0], ON.nav[1], 0.0);
  const navBox = batch();
  navBox.add(new THREE.BoxGeometry(0.05, 0.04, 0.012), mat.edge, 0, 0, 0.006);
  for (const gxs of [-1, 1]) navBox.add(new THREE.BoxGeometry(0.005, 0.028, 0.036), mat.red, gxs * 0.016, 0, 0.026);
  navBox.done(nav, false);
  const toggle = new THREE.Group();
  toggle.position.set(0, 0, 0.012);
  toggle.rotation.x = -0.5;
  nav.add(toggle);
  toggle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.034, 16).translate(0, 0.017, 0), mat.chrome));
  const navLamp = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 14, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), basic('#3A0E0A', { fog: false }));
  navLamp.position.set(0.0, -0.015, 0.0125);
  nav.add(navLamp);
  picks.push(pick(nav, 'tie-nav', [[0.06, 0.06, 0.05, 0, 0, 0.025]]));
  const [rx, ry, rw, rh] = ON.readout;
  const navShown = display(right.panel, 'tie-nav-readout', rw, rh, 3000, [rx, ry, 0.009]);
  right.put(new THREE.BoxGeometry(rw + 0.01, rh + 0.01, 0.014), mat.edge, rx, ry, 0.0);
  // The left panel, calm: a dim glyph face, two knobs and a row of slow lamps.
  const drawing = canvasTex(480, 360, calmFace);
  const calmMat = std('#FFFFFF', { rough: 0.45, metal: 0.1, flat: false, emissive: '#5E5E5E' });
  calmMat.map = drawing;
  calmMat.emissiveMap = drawing;
  calmMat.normalMap = relief(drawing.image);
  wear(calmMat, { ...WORN, ...ENAMEL });
  const calm = new THREE.Mesh(new THREE.PlaneGeometry(PANELS.left.w, PANELS.left.h), calmMat);
  calm.position.z = 0.002;
  calm.name = 'tie-panel-left';
  left.panel.add(calm);
  for (const kx of [0.055, 0.095]) {
    left.put(new THREE.CylinderGeometry(0.017, 0.019, 0.012, 12).rotateX(Math.PI / 2), mat.edge, kx, 0.03, 0.006);
    left.put(new THREE.CylinderGeometry(0.011, 0.012, 0.016, 10).rotateX(Math.PI / 2), mat.steel, kx, 0.03, 0.02);
  }
  const blinkAt = Array.from({ length: 8 }, (_, k) => ({ on: k % 3 === 2 ? PAL.amber : '#FF2A1C', at: [0.035 + (k % 4) * 0.022, -0.035 - Math.floor(k / 4) * 0.02] }));
  const blinkers = new THREE.InstancedMesh(roundedBox(0.012, 0.008, 0.005, 0.0024), basic('#FFFFFF', { fog: false }), blinkAt.length);
  blinkAt.forEach((lamp, k) => {
    blinkers.setMatrixAt(k, new THREE.Matrix4().makeTranslation(lamp.at[0], lamp.at[1], 0.003));
    blinkers.setColorAt(k, new THREE.Color(lamp.on));
  });
  left.panel.add(blinkers);
  // The throttle: a lever on a slotted quadrant on a post, inboard of the right panel, pushed
  // forward to light the ion engines and launch.
  const [tx, ty, tz] = THROTTLE.pivot;
  kit.add(new THREE.BoxGeometry(0.06, 0.04, 0.2), mat.edge, tx, ty - 0.02, tz);
  kit.add(new THREE.BoxGeometry(0.012, 0.01, 0.17), lit('#050606'), tx, ty + 0.001, tz);
  kit.add(new THREE.CylinderGeometry(0.02, 0.026, ty - 0.04 - (FLOOR + 0.02), 8), mat.black, tx, (ty - 0.04 + FLOOR + 0.02) / 2, tz);
  for (let k = 0; k < 4; k += 1) kit.add(new THREE.BoxGeometry(0.01, 0.004, 0.006), lit(k ? '#3A1410' : PAL.amber), tx + 0.022, ty + 0.002, tz - 0.07 + k * 0.045);
  const throttle = new THREE.Group();
  throttle.position.set(tx, ty, tz);
  throttle.rotation.x = THROTTLE.rest;
  zone.add(throttle);
  const lever = batch();
  lever.add(new THREE.CylinderGeometry(0.008, 0.01, THROTTLE.long, 8), mat.steel, 0, THROTTLE.long / 2, 0);
  lever.add(roundedBox(0.046, 0.04, 0.038, 0.007, 2), mat.grip, 0, THROTTLE.long, 0);
  lever.add(roundedBox(0.048, 0.008, 0.04, 0.0035, 2), mat.red, 0, THROTTLE.long + 0.024, 0);
  lever.done(throttle, false);
  picks.push(pick(throttle, 'tie-throttle', [[0.07, THROTTLE.long + 0.06, 0.06, 0, (THROTTLE.long + 0.06) / 2, 0]]));

  // ---- overhead ----
  // The short ladder hung from the hatch well's forward edge, up through the well.
  const ladder = new THREE.Group();
  const foot = CY + 0.66;                           // the rails' feet
  ladder.position.set(0, foot, LANDING.top[2] + 0.37);
  zone.add(ladder);
  const rungs = batch();
  for (const rxs of [-1, 1]) rungs.add(new THREE.CylinderGeometry(0.016, 0.016, LIP - foot, 8), mat.steel, rxs * 0.17, (LIP - foot) / 2, 0);
  for (const y of [0.12, 0.37, 0.62]) rungs.add(new THREE.CylinderGeometry(0.013, 0.013, 0.34, 8).rotateZ(Math.PI / 2), mat.steel, 0, y, 0);
  for (const rxs of [-1, 1]) rungs.add(new THREE.BoxGeometry(0.03, 0.04, 0.06), mat.edge, rxs * 0.17, 0.58, 0.04);
  rungs.done(ladder, false);
  const climb = pick(ladder, 'tie-ladder', [[0.42, LIP - foot, 0.12, 0, (LIP - foot) / 2, 0]]);
  // The hatch lid from below, on its hinge at the rim's forward edge: its dark underside, its four
  // dogs and the locking wheel the pilot turns. It is shut in the ball and in flight, and opens for
  // the climb out.
  const lid = new THREE.Group();
  lid.position.set(0, LIP, HATCH.hinge);
  zone.add(lid);
  const under = batch();
  under.add(new THREE.CircleGeometry(HATCH.hole + 0.02, 48).rotateX(Math.PI / 2), mat.black, 0, -0.004, -HATCH.hinge);
  under.add(new THREE.TorusGeometry(HATCH.hole - 0.04, 0.012, 5, 28).rotateX(Math.PI / 2), mat.edge, 0, -0.012, -HATCH.hinge);
  for (let k = 0; k < 4; k += 1) {
    const b = (k * TAU) / 4 + TAU / 8;
    under.add(new THREE.BoxGeometry(0.05, 0.03, 0.08), mat.steel, -0.37 * Math.sin(b), -0.02, -HATCH.hinge + 0.37 * Math.cos(b), b);
  }
  for (const wx of [-1, 1]) under.add(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6), mat.steel, wx * 0.05, -0.035, -HATCH.hinge);
  under.done(lid, false);
  const wheel = new THREE.Group();
  wheel.position.set(0, -0.07, -HATCH.hinge);
  lid.add(wheel);
  const spokes = batch();
  spokes.add(new THREE.TorusGeometry(0.14, 0.013, 6, 22).rotateX(Math.PI / 2), mat.gunmetal);
  for (let k = 0; k < 3; k += 1) spokes.add(new THREE.BoxGeometry(0.28, 0.012, 0.016), mat.gunmetal, 0, 0, 0, (k * Math.PI) / 3);
  spokes.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), mat.edge);
  spokes.done(wheel, false);

  // ---- the rear hatch (24) ----
  const shutAt = STERN + 0.006;
  kit.add(new THREE.CircleGeometry(REAR.r + 0.01, 64), mat.edge, 0, CY, shutAt);
  kit.add(new THREE.TorusGeometry(REAR.r - 0.03, 0.013, 6, 32), mat.gunmetal, 0, CY, shutAt + 0.012);
  kit.add(nut(0.11, 0.12, 0.04).rotateX(Math.PI / 2), mat.edge, 0, CY, shutAt + 0.02, 0, 0, Math.PI / 6);
  kit.add(nut(0.05, 0.05, 0.05).rotateX(Math.PI / 2), mat.gunmetal, 0, CY, shutAt + 0.03, 0, 0, Math.PI / 6);
  for (let k = 0; k < 6; k += 1) {
    const b = (k * TAU) / 6;
    kit.bar([-0.12 * Math.sin(b), CY + 0.12 * Math.cos(b), shutAt + 0.012], [-(REAR.r - 0.06) * Math.sin(b), CY + (REAR.r - 0.06) * Math.cos(b), shutAt + 0.012], 0.03, 0.018, mat.edge);
  }
  kit.add(new THREE.RingGeometry(REAR.r - 0.013, REAR.r + REAR.rim + 0.02, 64), mat.gunmetal, 0, CY, shutAt + 0.008);
  const plates = [
    [-11, 23, 0.043, 0.005], [25, 61, 0.139, 0.100], [63, 115, 0.123, 0.056],
    [117, 150, 0.151, 0.092], [152, 190, 0.045, 0.012], [192, 217, 0.051, -0.004],
    [221, 267, 0.038, 0.003], [270, 309, 0.033, -0.016], [312, 346, 0.050, 0.016],
  ];
  for (const [start, end, deep, lip] of plates) {
    const [a0, a1] = [start * DEG, end * DEG];
    const outer = REAR.r + REAR.rim + lip;
    const crown = start >= 25 && end <= 150;
    kit.add(sector(REAR.r - 0.008, outer, a0, a1, deep), mat.edge, 0, CY, shutAt + 0.004);
    kit.add(sector(REAR.r + 0.027, outer - 0.017, a0 + 0.024, a1 - 0.024, 0.009), crown ? mat.hatchShoulder : mat.rim, 0, CY, shutAt + deep + 0.004);
    if (crown) {
      kit.add(sector(outer - 0.067, outer - 0.021, a0 + 0.07, a1 - 0.06, 0.027), mat.frame, 0, CY, shutAt + deep + 0.011);
    }
    for (const f of [0.24, 0.76]) {
      const a = a0 + (a1 - a0) * f;
      const r = THREE.MathUtils.lerp(REAR.r, outer, 0.47);
      const x = r * Math.cos(a);
      const y = CY + r * Math.sin(a);
      kit.add(nut(0.012, 0.017, 0.013).rotateX(Math.PI / 2), mat.chrome, x, y, shutAt + deep + 0.018);
    }
  }
  // The crown keeper and the hinge at the left pier project from the backing ring.
  for (const [outline, depth, front, spin] of [
    [[[-0.18, -0.036], [0.145, -0.039], [0.194, -0.005], [0.146, 0.052],
      [-0.088, 0.067], [-0.179, 0.029]], 0.152, [-0.019, 0.397], 0.05],
    [[[-0.06, -0.111], [0.041, -0.102], [0.087, -0.027], [0.034, 0.083],
      [-0.049, 0.095], [-0.076, 0.033]], 0.135, [-0.373, 0.109], -0.23],
    [[[-0.046, -0.122], [0.058, -0.081], [0.063, 0.044], [0.004, 0.101],
      [-0.042, 0.079]], 0.121, [0.405, 0.082], 0.32],
  ]) {
    const [x, y] = front;
    const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
    const keeper = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3,
    });
    kit.add(smoothed(keeper, 0.6), y > 0.3 ? mat.hatchShoulder : mat.rim, x, CY + y, shutAt + 0.045, 0, 0, spin);
  }
  kit.add(new THREE.BoxGeometry(0.173, 0.028, 0.022), mat.edge, -0.025, CY + 0.411, shutAt + 0.205);
  kit.add(new THREE.CylinderGeometry(0.021, 0.021, 0.21, 8).rotateZ(Math.PI / 2), mat.steel, -0.02, CY + 0.413, shutAt + 0.216);
  for (const [x, y] of [[-0.15, 0.40], [0.117, 0.42], [-0.383, 0.138], [0.421, 0.059]]) {
    kit.add(nut(0.012, 0.017, 0.016).rotateX(Math.PI / 2), mat.chrome, x, CY + y, shutAt + 0.201);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.393;
    const y = CY - 0.177;
    kit.add(new THREE.BoxGeometry(0.090, 0.14, 0.070), mat.frame, x, y, shutAt + 0.039, 0, 0, side * 0.43);
    kit.add(new THREE.CylinderGeometry(0.023, 0.023, 0.103, 10), mat.rim, x, y, shutAt + 0.079, 0, 0, side * 0.43);
  }

  // ---- the seat ----
  // A low-backed seat on a pedestal (24): the pan and the back padded with rounded edges, the back's
  // top at plan.js SEAT.back, a steel frame behind, and the harness: two shoulder straps over the
  // back down to the buckle, and the lap belt.
  const lean = 0.14;
  const deep = 0.42;
  const upward = new THREE.Vector3(0, Math.cos(lean), -Math.sin(lean));
  const outward = new THREE.Vector3(0, Math.sin(lean), Math.cos(lean));
  const foot0 = v3([0, SEAT.top, SEAT.z - deep / 2 + 0.05]);
  const tall = (SEAT.back - SEAT.top) / Math.cos(lean);
  const onBack = (x, f, lift = 0) => foot0.clone().addScaledVector(upward, tall * f).addScaledVector(outward, lift).add(new THREE.Vector3(x, 0, 0));
  kit.add(new THREE.CylinderGeometry(0.06, 0.08, SEAT.top - FLOOR - 0.12, 12), mat.edge, 0, (SEAT.top - 0.12 + FLOOR) / 2, SEAT.z - 0.04);
  kit.add(new THREE.BoxGeometry(0.36, 0.03, 0.4), mat.edge, 0, FLOOR + 0.015, SEAT.z - 0.04);
  kit.add(new THREE.BoxGeometry(0.42, 0.05, 0.38), mat.edge, 0, SEAT.top - 0.115, SEAT.z);
  kit.add(cushion(SEAT.wide + 0.048, deep + 0.048, 0.09, [-0.07, 0.07]).rotateX(-Math.PI / 2), mat.seat, 0, SEAT.top - 0.045, SEAT.z);
  const backMid = onBack(0, 0.5, -0.045);
  kit.add(cushion(SEAT.wide + 0.028, tall + 0.048, 0.09, [-0.2 * tall, 0.16 * tall]), mat.seat, backMid.x, backMid.y, backMid.z, 0, -lean);
  for (const bx of [-1, 1]) {
    kit.bar(onBack(bx * (SEAT.wide / 2 - 0.03), -0.05, -0.11).toArray(), onBack(bx * (SEAT.wide / 2 - 0.03), 0.96, -0.11).toArray(), 0.03, 0.03, mat.steel);
    kit.bar([bx * (SEAT.wide / 2 + 0.015), SEAT.top - 0.06, SEAT.z + deep / 2 - 0.03], [bx * (SEAT.wide / 2 + 0.015), SEAT.top - 0.06, SEAT.z - deep / 2 + 0.03], 0.025, 0.03, mat.steel);
  }
  kit.bar(onBack(-SEAT.wide / 2 + 0.03, 0.96, -0.11).toArray(), onBack(SEAT.wide / 2 - 0.03, 0.96, -0.11).toArray(), 0.03, 0.03, mat.steel);
  const buckle = [0, SEAT.top + 0.15, SEAT.z - deep / 2 + 0.17];
  kit.add(new THREE.BoxGeometry(0.07, 0.07, 0.014), mat.buckle, ...buckle);
  for (const bx of [-1, 1]) {
    kit.bar(onBack(bx * 0.1, 1.02, -0.02).toArray(), onBack(bx * 0.1, 1.0, 0.012).toArray(), 0.05, 0.008, mat.strap);
    kit.bar(onBack(bx * 0.1, 1.0, 0.012).toArray(), [bx * 0.02, buckle[1] + 0.02, buckle[2] - 0.004], 0.05, 0.008, mat.strap);
    kit.bar([bx * (SEAT.wide / 2 - 0.04), SEAT.top + 0.02, SEAT.z - 0.06], [bx * 0.03, buckle[1] - 0.03, buckle[2] - 0.004], 0.05, 0.008, mat.strap);
  }
  const top = onBack(0, 1);
  picks.push(pick(zone, 'tie-seat', [
    [SEAT.wide + 0.06, 0.16, deep + 0.06, 0, SEAT.top - 0.045, SEAT.z],
    [SEAT.wide + 0.06, top.y - foot0.y + 0.04, 0.2, 0, (foot0.y + top.y) / 2, (foot0.z + top.z) / 2 - 0.05],
  ]));

  kit.done(zone, false);

  // ---- light ----
  // A faint cool fill high and aft, two red practicals low on the walls by the glyph panels; and
  // the air of the whole inside (TUBE_AIR), dimmed in the ball by idle.
  const { fill: f, practical: pr } = LIGHT;
  const fill = new THREE.PointLight(f.color, f.power, f.reach, f.decay);
  fill.position.set(...f.at);
  zone.add(fill);
  const practicals = pr.at.map((at, i) => {
    const lamp = new THREE.PointLight(pr.colors[i], pr.power, pr.reach, pr.decay);
    lamp.name = `tie-practical-${i}`;
    lamp.position.set(...at);
    zone.add(lamp);
    return lamp;
  });
  let air = scene?.getObjectByName('tie-air') ?? null;
  if (scene && !air) {
    air = new THREE.HemisphereLight(TUBE_AIR.sky, TUBE_AIR.ground, TUBE_AIR.power);
    air.name = 'tie-air';
    scene.add(air);
  }

  const own = {
    zone, camera: null, last: null, now: 0,
    arm, guns, pointing, craft, bolts, reflections, strike, blast, sparks,
    display: { cross, blips, burst, lockMat, score, range, face: scopeMat, lamp: lampGlow },
    game: { asked: 0, seen: 0, volley: null, score: { hits: 0, shots: 0, downs: PASSES.map(() => -1) }, next: null, aim: { across: 0, up: 0 }, raw: { across: 0, up: 0 }, burstAt: -10, blastAt: null, missAt: -10, locked: -1, lockedBy: 0 },
    blinkers, blinkAt, tick: -1, phase: null,
    yoke, triggers, throttle: { lever: throttle, pushedAt: -10, angle: THROTTLE.rest },
    status, caution, scanner, sweep, commButton, toggle, navLamp, navShown, homing: false,
    ladder, climb, climbing: false, lid, wheel, lidK: 0,
    picks, panes, shut, inTube: false,
    fill, practicals, air, inBall: null,
  };
  own.game.next = own.game.score;
  status.screen.onBeforeRender = (renderer, drawn, camera) => {
    own.camera = camera;
  };
  current = own;
  return own;
}

// The targeting computer at k of the way from stowed (0) to raised (1): the box sliding back
// toward the pilot and rising, its face turning up to the eye, the carriage under it along the
// track, and the stalk from the carriage up to the box's foot.
const foot = new THREE.Vector3();
const facing = new THREE.Euler();
function poseComputer(arm) {
  const k = smooth(clamp(arm.k));
  const turn = STOWED.turn + (RAISED.turn - STOWED.turn) * k;
  arm.computer.position.lerpVectors(v3(STOWED.at), v3(RAISED.at), k);
  arm.computer.rotation.set(turn, 0, 0);
  foot.set(0, -BOX.h / 2 - 0.008, 0).applyEuler(facing.set(turn, 0, 0)).add(arm.computer.position);
  const [stalk, carriage] = arm.links;
  carriage.position.set(0, SILL.top + 0.015, arm.computer.position.z);
  stretch(stalk, [0, SILL.top + 0.02, arm.computer.position.z], foot.toArray());
  stalk.scale.x = STALK.stalk;
  stalk.scale.y = STALK.stalk;
}

///////////////
// Controls
///////////////

// How far a move of p 0 to 1 is through a press in and out.
const there = (p) => Math.sin(Math.PI * p);

export const controls = [
  {
    id: 'tie-seat',
    part: 'tie-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit and take the yoke",
    seat: PILOT,
  },
  {
    id: 'tie-ladder-up',
    part: 'tie-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: climb up to the boarding tube',
    seconds: 3.5,
    to: CLIMB_UP,
    // The lid opens the moment the ladder is worked, and stays open while the owner climbs (idle).
    move: (p, own) => {
      if (own) own.climbing = p < 1;
    },
  },
  {
    id: 'tie-targeting',
    part: 'tie-targeting',
    kind: 'lever',
    label: 'Targeting computer: swing it down or up',
    tip: () => (current?.arm.down ? 'Targeting computer: swing it up' : 'Targeting computer: swing it down'),
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.arm) return;
      own.arm.down = !!state?.on;
      own.arm.k = own.arm.down ? p : 1 - p;
      poseComputer(own.arm);
    },
  },
  {
    id: 'tie-fire',
    part: 'tie-guns',
    kind: 'trigger',
    label: 'Laser cannons: look to aim, click to fire',
    tip: () => (current?.game.score.shots ? 'Laser cannons' : null),    // the full tip until the first shot
    seconds: 0.3,
    move: (p, own, state) => {
      if (own?.game) own.game.asked = state?.count ?? 0;
    },
  },
  {
    id: 'tie-throttle',
    part: 'tie-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: light the ion engines and launch',
    seconds: 0.4,
    // The push only gives: the rest of its throw comes as the ship lifts (idle).
    move: (p, own) => {
      if (!own?.throttle) return;
      own.throttle.pushedAt = own.now;
      own.throttle.angle = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * THROTTLE.give * (1 - (1 - p) ** 2);
      own.throttle.lever.rotation.x = own.throttle.angle;
    },
  },
  {
    id: 'tie-nav',
    part: 'tie-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav: return to the hangar',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.toggle) return;
      own.toggle.rotation.x = -0.5 + 1.0 * smooth(p);
      own.navAt = own.now;
      if (p === 1) own.homing = true;
    },
  },
  { id: 'tie-status', part: 'tie-status', kind: 'screen', act: 'sessions', label: 'Status display: every session', seconds: 0.4 },
  {
    id: 'tie-comm',
    part: 'tie-comm',
    kind: 'switch',
    act: 'reply',
    label: 'Comlink: answer the session',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.commButton) own.commButton.position.z = own.commButton.userData.rest - 0.007 * there(p);
    },
  },
  {
    id: 'tie-scanner', part: 'tie-scanner', kind: 'screen', act: 'scanner', phase: 'orbit',
    label: 'Sensor scope: look outside', seconds: 0.4,
    tip: (_, drive) => drive.phase === 'orbit' ? 'Sensor scope: look outside' : 'Sensor scope: exterior view available in orbit',
  },
];

///////////////
// Every frame aboard
///////////////

const look = new THREE.Vector3();
const from = new THREE.Vector3();
const dir = new THREE.Vector3();
const soon = new THREE.Vector3();
const goal = new THREE.Vector3();
const spin = new THREE.Quaternion();
const held = new THREE.Quaternion();
const back = new THREE.Matrix4();
const ALONG = new THREE.Vector3(0, 0, 1);

// The line from the seated eye at angles (across, up) off the window's axis, in the cockpit.
export function line(across, up, out) {
  return out.copy(AXIS).multiplyScalar(Math.cos(up) * Math.cos(across)).addScaledVector(RIGHT, Math.cos(up) * Math.sin(across)).addScaledVector(UPWARD, Math.sin(up)).normalize();
}

// How far from the seated eye along the line (across, up) the glass is, `inset` short of it; false
// when the window does not show that line.
function toGlass(across, up, inset = 0.03) {
  line(across, up, dir);
  if (dir.z < 0.05) return false;
  const far = (PANE - EYE.z) / dir.z;
  const x = EYE.x + dir.x * far;
  const y = EYE.y + dir.y * far - CY;
  if (Math.hypot(x, y) > RIM - 0.015) return false;
  return far - inset;
}

// Project either end of the exterior pulse just inside the live glass. The frame and sill
// keep their depth, and the projected near and far widths come from the same physical halo.
function intoGlass(real, out) {
  const scale = (PANE - 0.018 - EYE.z) / (real.z - EYE.z);
  out.copy(EYE).lerp(real, scale);
  return scale;
}

// Put a thing at angles (across, up) and `range` metres, `size` metres big, inside the glass.
function inGlass(object, across, up, range, size, inset) {
  const near = toGlass(across, up, inset);
  if (near === false) return false;
  object.position.copy(EYE).addScaledVector(dir, near);
  object.scale.setScalar((size * near) / range);
  return near;
}

const tail = new THREE.Vector3();
const tip = new THREE.Vector3();
const near0 = new THREE.Vector3();
const near1 = new THREE.Vector3();

// Draw the seated projection of a volley at the supplied age, measured from its trigger.
export function showVolley(own, volley, since) {
  own.bolts.forEach((bolt, k) => {
    bolt.visible = !!volley && sampleVolley(GUNS[k], volley.point, since, tail, tip) > 0;
    if (!bolt.visible) return;
    const nearWidth = Math.min(0.17, 0.68 * PULSE_RADIUS * intoGlass(tail, near0));
    const farWidth = 0.68 * PULSE_RADIUS * intoGlass(tip, near1);
    posePulse(bolt, near0, near1, nearWidth, farWidth);
  });
  const flare = volley ? muzzleFlash(since) : 0;
  for (const reflection of own.reflections) {
    reflection.visible = flare > 0;
    reflection.material.opacity = 0.22 * flare;
  }
}

function playGame(t, own, drive, outside) {
  const { game, display, arm } = own;
  // Seated: the eye is at the helm, as the camera that drew the cockpit last says.
  let seated = false;
  const camera = own.camera;
  if (camera) {
    camera.getWorldPosition(from);
    own.zone.worldToLocal(from);
    seated = from.distanceTo(EYE) < 0.3;
  }
  const ready = arm.down && arm.k >= 1;
  own.guns.visible = ready && drive.zone !== 'tube';
  const playing = ready && seated;
  // Where the pilot points: the line the pointer was last tried along, or the middle of the view.
  // The aim drawn eases after it; the aim a shot is fired along, and that the display locks on, is
  // where the pointer is now.
  if (playing) {
    if (performance.now() - own.pointing.at < 150) look.copy(own.pointing.dir);
    else camera.getWorldDirection(look);
    look.transformDirection(back.copy(own.zone.matrixWorld).invert());
    game.raw.across = Math.atan2(look.dot(RIGHT), look.dot(AXIS));
    game.raw.up = Math.asin(clamp(look.dot(UPWARD), -1, 1));
    game.aim.across += (game.raw.across - game.aim.across) * 0.5;
    game.aim.up += (game.raw.up - game.aim.up) * 0.5;
  } else {
    game.aim.across *= 0.9;
    game.aim.up *= 0.9;
    game.raw.across = game.aim.across;
    game.raw.up = game.aim.up;
  }
  // A click fires both cannons. The shot is scored as it is fired, against where the X-wings are
  // then, so that a LOCK on the display is a hit; the bolts fly the real distance to the aim at
  // their real speed, and the score and the burst come as they arrive.
  if (game.asked !== game.seen) {
    game.seen = game.asked;
    if (playing) {
      if (game.volley) land(game, game.volley, t);
      const shot = shoot(game.next, game.raw, t);
      game.next = { hits: shot.hits, shots: shot.shots, downs: shot.downs };
      // A hit is led, as the computer does: the bolts go to where the X-wing will be as they
      // arrive, and it bursts there.
      let ahead = { across: game.raw.across, up: game.raw.up, range: VOLLEY.reach };
      if (shot.hit) {
        ahead = shot.hit.at;
        for (let k = 0; k < 2; k += 1) ahead = fighterAt(shot.hit.i, t + ahead.range / VOLLEY.speed) ?? ahead;
      }
      game.volley = { point: line(ahead.across, ahead.up, new THREE.Vector3()).multiplyScalar(ahead.range).add(EYE), aim: { across: ahead.across, up: ahead.up }, at: t, arrive: t + ahead.range / VOLLEY.speed, shot, goal: ahead, landed: false };
    }
  }
  if (game.volley && !game.volley.landed && t >= game.volley.arrive) land(game, game.volley, t);
  // The X-wings: on the display wherever they are in its sweep, and in the window while seated.
  // Training targets, red outlines, in the hangar; solid out in space.
  const training = outside !== 'space';
  game.locked = -1;
  let nearest = null;
  PASSES.forEach((_, i) => {
    const at = fighterAt(i, t);
    // Shown until the bolts that shoot it down arrive; locked on only while no shot is on its way.
    const up = !!at && game.score.downs[i] !== at.n;
    const blip = display.blips[i];
    const off = up && game.next.downs[i] !== at.n ? Math.hypot(at.across - game.raw.across, at.up - game.raw.up) : Infinity;
    if (off < HIT && (game.locked < 0 || off < game.lockedBy)) {
      game.locked = i;
      game.lockedBy = off;
    }
    blip.visible = ready && up && Math.abs(at.across) < SCOPE.yaw && Math.abs(at.up) < SCOPE.pitch;
    if (blip.visible) {
      blip.position.x = (at.across / SCOPE.yaw) * (SCREEN.w / 2);
      blip.position.y = (at.up / SCOPE.pitch) * (SCREEN.h / 2);
      blip.scale.setScalar(0.7 + 60 / at.range);
      if (!nearest || at.range < nearest) nearest = at.range;
    }
    const { holder, ship, solid, outline } = own.craft[i];
    holder.visible = playing && up && inGlass(holder, at.across, at.up, at.range, SPAN, 0.022) !== false;
    if (!holder.visible) return;
    // Flattened along the line of sight; the ship inside turned nose along its way, as if full size.
    holder.quaternion.setFromUnitVectors(ALONG, dir);
    holder.scale.z *= 0.18;
    solid.visible = !training;
    outline.visible = training;
    const next = fighterAt(i, t + 0.08);
    if (next && next.n === at.n) {
      line(next.across, next.up, soon).multiplyScalar(next.range);
      line(at.across, at.up, goal).multiplyScalar(at.range);
      soon.sub(goal).normalize();
      back.lookAt(soon, goal.set(0, 0, 0), UPWARD);
      spin.setFromRotationMatrix(back);
      spin.multiply(held.setFromAxisAngle(ALONG, (hash(at.n * 3 + i) - 0.5) * 1.4));
      ship.quaternion.copy(holder.quaternion).invert().multiply(spin);
    }
  });
  display.blips.forEach((blip, i) => {
    blip.material = i === game.locked ? display.lockMat.locked : display.lockMat.free;
  });
  // The aim on the display, held to its edge.
  const sx = SCREEN.w / 2 - 0.006;
  const sy = SCREEN.h / 2 - 0.006;
  display.cross.position.x = clamp((game.aim.across / SCOPE.yaw) * (SCREEN.w / 2), -sx, sx);
  display.cross.position.y = clamp((game.aim.up / SCOPE.pitch) * (SCREEN.h / 2), -sy, sy);
  display.cross.visible = ready;
  const since = game.volley ? t - game.volley.at : Infinity;
  showVolley(own, playing ? game.volley : null, since);
  for (const trigger of own.triggers) trigger.position.z = trigger.userData.rest - (since < 0.12 ? 0.008 : 0);
  // A miss: a small flash where the bolts pass the aim. A hit: a burst where the X-wing was, its
  // sparks, and the burst on the display.
  const missed = t - game.missAt;
  own.strike.visible = playing && missed < 0.18 && !!game.missAim;
  if (own.strike.visible) {
    const near = inGlass(own.strike, game.missAim.across, game.missAim.up, 1, 1, 0.04);
    if (near === false) own.strike.visible = false;
    else {
      own.strike.scale.setScalar(0.02 + 0.03 * (missed / 0.18));
      own.strike.material.opacity = 1 - missed / 0.18;
    }
  }
  const burst = t - game.burstAt;
  const showing = playing && burst < 0.7 && !!game.blastAt;
  own.blast.visible = showing;
  if (showing) {
    const { across, up, range } = game.blastAt;
    const near = inGlass(own.blast, across, up, range, SPAN * (1.0 + burst * 3.5));
    if (near === false) own.blast.visible = false;
    own.blast.material.opacity = Math.max(0, 1 - burst / 0.7);
    own.sparks.forEach((spark, k) => {
      spark.visible = near !== false;
      if (!spark.visible) return;
      const a = (k * TAU) / 8 + hash(k + game.score.hits * 9) * 0.6;
      const out = (0.25 + 0.75 * hash(k * 7 + game.score.hits)) * burst * 0.5;
      inGlass(spark, across + Math.cos(a) * out, up + Math.sin(a) * out, range, SPAN * 0.25);
      spark.material.opacity = Math.max(0, 1 - burst / 0.6);
    });
  } else {
    for (const spark of own.sparks) spark.visible = false;
  }
  display.burst.visible = ready && burst < 0.5 && !!game.blastAt;
  if (display.burst.visible) {
    display.burst.position.x = (game.blastAt.across / SCOPE.yaw) * (SCREEN.w / 2);
    display.burst.position.y = (game.blastAt.up / SCOPE.pitch) * (SCREEN.h / 2);
    display.burst.scale.setScalar(0.5 + burst * 3);
    display.burst.material.opacity = Math.max(0, 1 - burst / 0.5);
  }
  // The score and the range, painted only when they change; the display dim and its lamp low while
  // the computer is stowed.
  repaint(display.score, `${game.score.hits}|${game.score.shots}`, tally, { top: true, hits: game.score.hits, shots: game.score.shots });
  const rounded = nearest ? Math.round(nearest / 5) * 5 : 0;
  repaint(display.range, `${rounded}|${game.locked >= 0}|${training}`, tally, { top: false, range: rounded, locked: game.locked >= 0, training });
  display.face.color.set(ready ? '#FFFFFF' : '#5A2A26');
  display.lamp.material.opacity = ready ? 0.8 + 0.2 * Math.sin(t * 9) : 0.35;
}

// A volley's bolts arrive: the shot scored when it was fired is counted, and a hit bursts where
// the X-wing was then; a miss flashes where the bolts passed the aim.
function land(game, volley, t) {
  if (volley.landed) return;
  volley.landed = true;
  const { shot } = volley;
  game.score = { hits: game.score.hits + (shot.hit ? 1 : 0), shots: game.score.shots + 1, downs: shot.downs };
  if (shot.hit) {
    game.burstAt = t;
    game.blastAt = { across: volley.goal.across, up: volley.goal.up, range: volley.goal.range };
  } else {
    game.missAt = t;
    game.missAim = volley.aim;
  }
}

const COOL = new THREE.Color(LIGHT.fill.color);
const ION = new THREE.Color(PAL.ion);
const blink = new THREE.Color();

export function idle(t, own, drive = {}) {
  if (!own?.game) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const docked = phase === 'docked';
  const flying = ['lift', 'jump', 'vortex', 'drop', 'land'].includes(phase);
  const outside = ['jump', 'vortex', 'drop', 'orbit'].includes(phase) ? 'space' : 'hangar';
  if (docked) own.homing = false;

  // Out of the hangar the ladder cannot be worked: in flight the pilot stays in the ball. And a
  // control is offered only to the owner in the ball, never up through the hatch from the tube.
  own.ladder.visible = docked;
  const here = drive.zone === undefined || drive.zone === 'cockpit';
  for (const item of own.picks) item.visible = here;
  own.climb.visible = here;
  // Up in the tube the window panes are dark glass, and the outside is not drawn for them.
  const inTube = drive.zone === 'tube';
  if (inTube !== own.inTube) {
    own.inTube = inTube;
    for (const pane of own.panes) pane.visible = !inTube;
    for (const pane of own.shut) pane.visible = inTube;
  }
  // The air: dim and cold in the ball, as before up in the tube.
  if (own.air && here !== own.inBall) {
    own.inBall = here;
    const air = here ? LIGHT.air : TUBE_AIR;
    own.air.color.set(air.sky);
    own.air.groundColor.set(air.ground);
    own.air.intensity = air.power;
  }
  // The hatch lid: open for the climb out, and while the owner is up in the tube with the doors
  // open; shut in the ball and always out of the hangar. The locking wheel turns as it goes.
  // Getting up from the seat on the berth is the climb out (plan.js PILOT): the lid opens for it too.
  if (own.seated && !drive.seated && docked) own.risenAt = t;
  own.seated = !!drive.seated;
  const rising = t - (own.risenAt ?? -Infinity) < CLIMB_UP.seconds;
  const open = docked && (own.climbing || rising || (drive.zone === 'tube' && (drive.ajar ?? 0) > 0.5));
  own.lidK = clamp(own.lidK + (open ? 1 : -1) * (dt / 0.7));
  own.lid.rotation.x = HATCH.open * smooth(own.lidK);
  own.wheel.rotation.y = 2.4 * smooth(clamp(own.lidK * 3));

  playGame(t, own, drive, outside);

  // The calm panel's lamps: slow, quicker in flight, and red while a session waits on the owner.
  const alarm = !!drive.cloister;
  const tick = Math.floor(t * (alarm ? 6 : flying ? 5 : 1.2));
  if (tick !== own.tick || phase !== own.phase) {
    own.tick = tick;
    own.blinkAt.forEach((lamp, k) => {
      const on = hash(k * 29 + tick) > 0.35;
      blink.set(on ? (alarm && k % 3 === 0 ? '#FF2A1A' : lamp.on) : '#1E0C0A');
      own.blinkers.setColorAt(k, blink);
    });
    own.blinkers.instanceColor.needsUpdate = true;
  }
  // The status display's rim, lit red, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF4A3A' : alarm ? '#7A1810' : '#5A120C');

  // The throttle: given while the push holds, thrown through the lift, open in the run, eased back
  // in orbit, and closed on the berth.
  const th = own.throttle;
  if (t - th.pushedAt > 0.4 || !docked) {
    const span = THROTTLE.full - THROTTLE.rest;
    let want = 0;
    if (phase === 'lift') want = THROTTLE.give + (1 - THROTTLE.give) * flight;
    else if (phase === 'jump' || phase === 'vortex') want = 1;
    else if (phase === 'drop' || phase === 'land') want = 0.4 + 0.6 * flight;
    else if (phase === 'orbit') want = 0.45;
    else if (t - th.pushedAt < 4) want = THROTTLE.give;
    const target = THROTTLE.rest + span * want;
    th.angle += (target - th.angle) * Math.min(1, dt * 4);
    th.lever.rotation.x = th.angle;
  }

  // The yoke rocks a little; more in flight.
  const rock = flying || outside === 'space' ? 1 : 0.35;
  own.yoke.rotation.set(0.025 * rock * Math.sin(t * 0.9), 0, 0.04 * rock * Math.sin(t * 0.63 + 1));

  // The sensor scope's sweep, quicker out in space; the nav readout and its lamp; the sessions.
  own.scanner.material.color.set(docked ? '#9C8681' : '#FFFFFF');
  own.sweep.material.color.set(docked ? '#8E5548' : '#FFC8B8');
  own.status.screen.material.color.set(docked ? '#B7A39F' : '#FFFFFF');
  own.navShown.screen.material.color.set(docked ? '#B7A39F' : '#FFFFFF');
  own.sweep.rotation.z = -t * (outside === 'space' ? 2.6 : 1.4);
  own.navLamp.material.color.set(own.homing ? '#FFB23F' : phase === 'orbit' ? '#FF3B26' : '#3A0E0A');
  const words = own.homing ? 'HANGAR' : PHASE[phase] ?? 'DOCKED';
  repaint(own.navShown, `${words}|${own.homing}`, drawNav, { words, homing: own.homing });
  if (docked && !own.homing && own.now - (own.navAt ?? -Infinity) > 1.2) own.toggle.rotation.x = -0.5;
  own.phase = phase;
  const sessions = drive.sessions ?? [];
  repaint(own.status, JSON.stringify([phase, !!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawStatus, { phase, sessions, empty: !!drive.empty });

  // The fill warms under ion power and the red practicals pulse while a session waits.
  const warm = phase === 'lift' ? flight : phase === 'jump' || phase === 'vortex' ? 1 : phase === 'drop' || phase === 'land' ? flight * 0.7 : 0;
  own.fill.color.copy(COOL).lerp(ION, 0.3 * warm);
  own.fill.intensity = LIGHT.fill.power + 0.2 * warm;
  for (const lamp of own.practicals) lamp.intensity = LIGHT.practical.power * (alarm ? 0.85 + 0.3 * (flash ? 1 : 0) : 1);
}