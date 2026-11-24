// The Arwing's cockpit, the one piece of its inside (stock.js, rooms): the sill pad on the work
// platform and the single seat under the canopy, in one zone. What lies outside is seen through
// windows (userData.outside): while the canopy stands open, a low sphere about the seated eye, so
// the hangar, the Arwing's own hull with its canopy and the platform (interior.hullInView) are seen
// all round; once it is down, the canopy's own glass, cut so that the windscreen ahead of the eye
// is one pane and the rest lie beside and behind the head, so the picture outside is drawn only
// over the windscreen while the owner looks ahead. One picture a frame either way.
//
// Inside, as the Star Fox Zero cockpit shows it (frames 23-26; the 64 3D concept, 29 and 30, for
// the controls): a charcoal tub set down in the pod's well, lined in dark panels between ribs; on
// each side wall a mirrored column of consoles in two tiers, the upper one angled under the canopy
// rail with a cyan screen, round gauges and small coloured buttons, the lower one at the elbow
// with a bright green screen, round gauges, buttons and a yellow-black hazard plate on its
// outboard edge (the left one kept dim, under the list of sessions); a ribbed green hose down
// each wall; a low, slim dark coaming with the four screens in a row under its lip (hud.js:
// systems, radar, comm, status), the comm screen between four round green gauges and two amber
// readout boxes; the centre stick with its pink-capped grip in a tall ribbed boot, the trigger
// and roll hat on it; two short pink-capped side handles, the left one the throttle with the boost
// button under the thumb; the nav toggle on the right console; a tall dark seat with its headrest.
// Overhead, the room's own canopy on the hull's hinge: the faint tint inside the glass, its frame
// SILVER from inside (kit.js canopyFrame, heavier than the hull's white one so it covers it), one
// amber lamp at the top of the frame behind the seat, and the thin translucent teal bars over the
// front pane in an inverted Y. The bolts leave the guns under the nose; a barrel roll draws a
// blue-white swirl ring round the view. Built from simple shapes and plain wording; no emblem,
// logo or character anywhere, and no pilot.
//
// What this file gives, as every part of the inside does:
//   AREAS and DOORWAYS     the sill and the seat, and no doorway between them: the climbs join them
//   build({ zones })       builds into zones.cockpit and returns what idle moves
//   controls               the climbs, the seat, the throttle, boost, barrel roll, the twin lasers,
//                          nav, and the status, comm and radar screens
//   idle(t, own, drive)    every frame aboard: the room canopy with the hull's and which windows
//                          show the outside, the boost's shove, the stick, throttle and lamps, the
//                          lasers' bolts, the roll's swirl, the head turning through a climb, the
//                          light, the screens
//   cockpit(g, m, parts)   from outside: the dark well under the open canopy, the amber spill of
//                          its lamp as the canopy lifts, and the work lamp on the platform's head
//
// Everything is in the hull's own coordinates (plan.js): the room is the hull at scale 1. +x is the
// pilot's left.
import { THREE, std, basic, glow, canvasTex, sign } from '../../../storyboard/rig.js';
import { PAL, BOLTS, hash, lit, surfaces, batch, loftShape, motion, fire, shoot, rollAt, leave, opened, canopyTurn, canopyRings, canopyFrame, smooth, stencil, CANOPY, LASERS } from './kit.js';
import { SILL, SEAT, HELM, LANDING, GRAB, HANDLE, DECK, STAND, BUBBLE, HINGE, GUN } from './plan.js';
import * as hud from './hud.js';

export const AREAS = [SILL, SEAT];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const v3 = (a) => new THREE.Vector3(...a);
// How far a move of p 0 to 1 is through a press in and out.
const there = (p) => Math.sin(Math.PI * clamp(p));

///////////////
// Measurements
///////////////

// The window round the cockpit while the canopy is open: its radius about the seated eye, and how
// finely it is cut. Where the canopy's glass is cut into panes once it is down: just behind the
// eye and a little more than the eye's near plane ahead of it, so that the windscreen pane lies
// wholly ahead of the eye.
const SHELL = { r: 9, detail: 1 };
const CUTS = [HELM.eye[2] - 0.13, HELM.eye[2] + 0.17];
// The two lamps and the air (25, 26): the amber key at the lamp on the canopy's frame behind and
// over the seat, which turns with the canopy; the green-cyan fill low from the consoles; and one
// hemisphere light, dim, so that the screens and lamps light the room.
const LAMP = { at: [0, 3.24, -1.12], wide: 0.28, high: 0.05, deep: 0.06 };
const KEY = { color: '#FFC27A', power: 2.6, reach: 3.8, decay: 1.1, at: [0, 3.17, -1.02] };
const FILL = { color: '#9AF0DC', power: 0.9, reach: 1.6, decay: 1.4, at: [0, 2.62, 0.62] };
const AIR = { sky: '#A4ADBA', ground: '#2A2F37', power: 0.8 };

// The tub, inside the pod's well (plan.js WELL, x +-0.66 from z -1.00 to 1.45 under a top at 2.64):
// its floor, the top of its walls under the rim, the walls' x, the aft bulkhead behind the seat and
// the front bulkhead under the coaming; the rim along the sills; the deck aft of the bulkhead under
// the canopy's tail, over the rest of the well.
const TUB = { floor: 2.29, top: 2.63, wall: 0.645, aft: -0.40, fore: 1.45 };
const RIM = { x: 0.652, y: 2.648, r: 0.026, fore: 1.06 };
const AFT = { y: 2.665, z: -2.15 };

// The coaming, low and slim (23, 24): its sections from the lip back to the canopy's front, as
// z, half-width, top and underside; narrowing as the front pane closes in on it. The lip's top
// stands about 17 degrees under the eye's line, so the panel is the bottom quarter of the view.
const COAMING = [[1.05, 0.54, 2.860, 2.836], [1.40, 0.43, 2.745, 2.721], [1.75, 0.29, 2.628, 2.604]];
// The coaming's top at z, between its sections.
const coamingTop = (z) => {
  const i = Math.min(COAMING.length - 1, Math.max(1, COAMING.findIndex((row) => row[0] > z)));
  const [a, b] = [COAMING[i - 1], COAMING[i]];
  return a[2] + (b[2] - a[2]) * Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
};
// The panel under the coaming's lip, leaning back to face the eye: its middle, its lean, its half
// width at its foot and at its head (it narrows up under the coaming, inside the canopy's sides),
// and how far down and up it runs from its middle; how proud of it the screens stand.
const PANEL = { at: [0, 2.615, 1.36], pitch: 0.44, half: 0.60, head: 0.43, low: -0.13, high: 0.15, deep: 0.03 };
const PROUD = 0.04;

// The consoles along each side wall: inboard face, top, fore and aft. The lower tier is a sloped
// face on the console's forward part, at the elbow, rising toward the nose; the upper tier stands
// upright on the rim beside and behind the shoulder, up the wall to just inside the canopy's side.
const CONSOLE = { inner: 0.42, top: 2.52, z0: -0.30, z1: 0.92 };
const LOWER = { z0: 0.52, z1: 0.90, y0: 2.535, y1: 2.645, x: 0.53, wide: 0.20 };
const UPPER = { z0: -0.30, z1: 0.36, foot: [0.578, 2.652], head: [0.575, 2.90] };
// The throttle on the left console, the first of the two side handles: the pivot in its slot, and
// its throw (a turn about x, back at rest, forward at full); the push from the hand only gives, the
// rest of the throw comes with the lift. The other handle is its mirror on the right.
const THROTTLE = { pivot: [0.52, CONSOLE.top + 0.005, 0.36], rest: -0.35, full: 0.45, give: 0.3 };
// The stick: where its boot stands on the floor between the knees, and its height.
const STICK = { foot: [0, TUB.floor, 0.80], tall: 0.48 };
// The seat: the pan's top and its middle fore and aft, its depth and width; the back's foot and how
// far it leans back; the back's length, and the headrest over it.
const CHAIR = { pan: 2.42, z: 0.21, deep: 0.46, wide: 0.48, foot: [2.45, 0.0], lean: 0.13, long: 0.50 };
// The nav toggle and its green readout on the right console's lower tier; the weapons select and
// the guarded bomb switch aft of its handle; the rudder pedals.
const NAV = { at: [-0.465, 0.64], readout: [-0.555, 0.76], size: [0.11, 0.08] };
const SELECT = [-0.47, CONSOLE.top, 0.12];
const BOMB = [-0.56, CONSOLE.top, 0.12];
const PEDALS = { x: 0.15, y: 2.36, z: 1.18 };
// The lasers' bolts: where each starts, at its gun under the nose, and where the two meet ahead,
// on the line the HUD's squares mark; how long a bolt is, how thick, its white core's share; and
// how far ahead of the eye it must be before it is drawn, so it is seen over the nose.
const BOLT = { meet: [0, 2.98, 34], long: 6, thick: 0.20, core: 0.24, seen: 10 };
// The barrel roll's swirl: a ring round the view this far ahead of the eye, its radii, and how
// many turns it makes over one roll.
const SWIRL = { ahead: 1.0, inner: 0.6, outer: 1.4, turns: 1.5 };
// How far a boost shoves the cockpit forward round the eye, metres, how quickly, and how long it
// takes to spring back: the eye lags as the ship surges, so the seat presses into the owner.
const SHOVE = { far: 0.05, rise: 0.12, back: 0.6 };

///////////////
// Shapes
///////////////

// The panel's axes: across it toward the pilot's right, up it, and out of it toward the pilot.
const X = new THREE.Vector3(1, 0, 0);
const U = new THREE.Vector3(0, Math.cos(PANEL.pitch), Math.sin(PANEL.pitch));
const N = new THREE.Vector3(0, Math.sin(PANEL.pitch), -Math.cos(PANEL.pitch));
const ACROSS = U.clone().cross(N);

// A point on the panel: `a` toward +x from its middle, `v` up it, `d` out of it.
function onPanel(a, v, d = 0) {
  return v3(PANEL.at).addScaledVector(X, a).addScaledVector(U, v).addScaledVector(N, d);
}
// The matrix that lays a shape on the panel at `at`: its y up the panel, its z out toward the pilot.
const panelMatrix = (at) => new THREE.Matrix4().makeBasis(ACROSS, U, N).setPosition(at);

// The turn (Euler YXZ) that faces a thing at `at` toward the seated eye, as hud.js turns its screens.
function eyeward(at) {
  const [dx, dy, dz] = HELM.eye.map((v, i) => v - at[i]);
  return new THREE.Euler(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
}
const eyeMatrix = (at) => new THREE.Matrix4().makeRotationFromEuler(eyeward(at)).setPosition(...at);

// Where hud.js's screens sit under the coaming, from the pilot's left: the systems screen, the
// radar, the comm screen a little higher between its gauges, and the status screen, which is the
// room's monitor. `a` and `v` are on the panel.
const SCREENS = {
  systems: { a: 0.37, v: 0.0 },
  radar: { a: 0.16, v: 0.0 },
  comm: { a: -0.085, v: 0.025 },
  status: { a: -0.35, v: 0.0 },
};
export const LAYOUT = Object.fromEntries(Object.entries(SCREENS).map(([name, s]) => [name, { ...hud.LAYOUT[name], at: onPanel(s.a, s.v, PROUD).toArray() }]));
// The comm screen's two columns of gauges, either side of it: two round green gauges over an amber
// readout box each.
const GAUGES = [0.035, -0.205].map((a) => ({ a, v: 0.005, size: [0.048, 0.20] }));

// The face of a lower console tier: its slope, the normal of its face, and a point on it at z.
const LOWER_SLOPE = Math.atan2(LOWER.y1 - LOWER.y0, LOWER.z1 - LOWER.z0);
const lowerY = (z) => LOWER.y0 + ((z - LOWER.z0) / (LOWER.z1 - LOWER.z0)) * (LOWER.y1 - LOWER.y0) + 0.019;
// The turn that lays a drawn plate on a lower tier, read from the seat with the nose up it.
const LOWER_TURN = [-(Math.PI / 2 + LOWER_SLOPE), 0, Math.PI];
// The upper tier's face, on side +1 or -1: its outward normal (inboard and up), and its middle.
function upperFace(side) {
  const [[fx, fy], [hx, hy]] = [UPPER.foot, UPPER.head];
  const along = new THREE.Vector2(hx - fx, hy - fy).normalize();
  const normal = new THREE.Vector3(-side * along.y, along.x, 0).normalize();
  const up = new THREE.Vector3(side * along.x, along.y, 0);
  const mid = new THREE.Vector3(side * (fx + hx) / 2, (fy + hy) / 2, (UPPER.z0 + UPPER.z1) / 2);
  const tall = Math.hypot(hx - fx, hy - fy);
  const long = UPPER.z1 - UPPER.z0;
  // A point of its drawn plate, (u, w) from its upper left as the seat sees it, 0 to 1, and `d` proud:
  // its canvas runs toward the nose on the left wall and toward the tail on the right.
  const at = (u, w, d = 0) => mid.clone().addScaledVector(new THREE.Vector3(0, 0, side), (u - 0.5) * (long - 0.02)).addScaledVector(up, (0.5 - w) * (tall - 0.02)).addScaledVector(normal, d);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, side), up, normal);
  return { normal, up, mid, tall, long, at, basis };
}

// A box of padding w by h by d, its edges rounded by r, centred on its middle.
function padded(w, h, d, r) {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2 - r, h / 2 - r];
  shape.moveTo(-x, -h / 2);
  shape.lineTo(x, -h / 2);
  shape.absarc(x, -y, r, -Math.PI / 2, 0, false);
  shape.lineTo(w / 2, y);
  shape.absarc(x, y, r, 0, Math.PI / 2, false);
  shape.lineTo(-x, h / 2);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w / 2, -y);
  shape.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
  const bevel = Math.min(r, d / 3);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -d / 2 + bevel);
  return g;
}

// A flat outline [x, z] seen from above, `thick` deep under its top at y.
function plate(outline, y, thick) {
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y, 0);
}

// The coaming: its sections lofted from the lip to the canopy's front, each a slim slab crowned a
// little along its middle.
function coamingShape() {
  const rings = COAMING.map(([z, hw, top, under]) => ({
    z,
    pts: [[hw, under], [hw, top - 0.008], [hw * 0.72, top], [0, top + 0.006], [-hw * 0.72, top], [-hw, top - 0.008], [-hw, under]],
  }));
  return loftShape(rings);
}

// The matrix that stands a unit cylinder (along y) from a to b.
function upright(a, b, r) {
  const from = v3(a);
  const way = v3(b).sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  return new THREE.Matrix4().compose(from.addScaledVector(way, 0.5), turn, new THREE.Vector3(r, way.length(), r));
}

// A ribbed hose along `points` into a batch: the hose itself, and a raised rib every `every` metres.
function hose(kit, points, r, material, every = 0.045) {
  const curve = new THREE.CatmullRomCurve3(points.map(v3));
  kit.add(new THREE.TubeGeometry(curve, 28, r, 6, false), material);
  const ribs = Math.floor(curve.getLength() / every);
  const rib = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  for (let k = 1; k < ribs; k += 1) {
    const t = k / ribs;
    const at = curve.getPointAt(t);
    const way = curve.getTangentAt(t).multiplyScalar(0.007);
    kit.put(rib.clone(), material, upright(at.clone().sub(way).toArray(), at.clone().add(way).toArray(), r * 1.22));
  }
}

// Turn `object` at `at` so that its +z faces `toward`.
function faceTo(object, at, toward) {
  object.position.set(...at);
  object.lookAt(...toward);
  return object;
}

// What a control is worked by: invisible boxes ([w, h, d, x, y, z]) round what is pointed at, kept
// apart from what is seen, so that idle can offer a control only where the owner is: the seat's
// controls in the seat, the climb in on the sill. The group stands at the first box, which is where
// a climb is counted as worked from.
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
function pick(parent, name, boxes) {
  const group = new THREE.Group();
  group.name = name;
  const [, , , ox, oy, oz] = boxes[0];
  group.position.set(ox, oy, oz);
  for (const [w, h, d, x, y, z] of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
    mesh.position.set(x - ox, y - oy, z - oz);
    group.add(mesh);
  }
  parent.add(group);
  return group;
}

// The faces of a sheet of glass stretched through the canopy's rings from i0 to i1, on the facets
// in `js` (0 the left side to 3 the right side), without caps; with `strip`, only that share
// [from, to] of each facet's width.
function sheet(rings, i0, i1, js, strip = [0, 1]) {
  const v = [];
  const along = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  for (let i = i0; i < i1; i += 1) {
    for (const j of js) {
      const [p0, p1, q0, q1] = [rings[i].pts[j], rings[i].pts[j + 1], rings[i + 1].pts[j], rings[i + 1].pts[j + 1]];
      const [a0, a1, b0, b1] = [along(p0, p1, strip[0]), along(p0, p1, strip[1]), along(q0, q1, strip[0]), along(q0, q1, strip[1])];
      const [za, zb] = [rings[i].z, rings[i + 1].z];
      v.push(a0[0], a0[1], za, a1[0], a1[1], za, b0[0], b0[1], zb, a1[0], a1[1], za, b1[0], b1[1], zb, b0[0], b0[1], zb);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  shape.computeVertexNormals();
  return shape;
}

// The canopy's section at z (plan.js BUBBLE), each value in line between the rows either side:
// [z, sill half-width, sill y, height, top share].
function bubbleAt(z) {
  const next = BUBBLE.findIndex((row) => row[0] > z);
  const i = next < 0 ? BUBBLE.length - 1 : Math.max(1, next);
  const [a, b] = [BUBBLE[i - 1], BUBBLE[i]];
  const k = clamp((z - a[0]) / (b[0] - a[0]));
  return a.map((v, j) => v + (b[j] - v) * k);
}

// A batch that hands kit.js canopyFrame's bands (ribShape, built of quads of six points each with
// no uv) a uv over each quad, corner to corner, so a drawn face lies over each quad as it does over
// each face of a bar; the bars' boxes keep their own.
function faced(kit) {
  const QUAD = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
  const mapped = (geometry) => {
    if (geometry.attributes.uv || geometry.index) return geometry;
    const count = geometry.attributes.position.count;
    const uv = new Float32Array(count * 2);
    for (let k = 0; k < count * 2; k += 1) uv[k] = QUAD[k % QUAD.length];
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geometry;
  };
  return {
    ...kit,
    put: (geometry, material, placed) => kit.put(mapped(geometry), material, placed),
  };
}

///////////////
// Drawings
///////////////

const PHASE = { docked: 'DOCKED', lift: 'LAUNCH', jump: 'CRUISE', vortex: 'CRUISE', drop: 'APPROACH', land: 'LANDING', orbit: 'ORBIT' };
const SCREEN_GREEN = PAL.screenGreen;
const DIM_GREEN = '#2E7A34';

// A round gauge at (x, y) of radius r: a dark face, a lit rim, ticks and a needle at `value`.
function gauge(pen, x, y, r, color, value) {
  pen.fillStyle = '#081410';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = color;
  pen.lineWidth = Math.max(1, r * 0.16);
  pen.beginPath();
  pen.arc(x, y, r * 0.86, 0, TAU);
  pen.stroke();
  pen.lineWidth = Math.max(1, r * 0.08);
  for (let k = 0; k <= 6; k += 1) {
    const a = Math.PI * 0.75 + (k / 6) * Math.PI * 1.5;
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
    pen.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
    pen.stroke();
  }
  const a = Math.PI * 0.75 + clamp(value) * Math.PI * 1.5;
  pen.lineWidth = Math.max(1, r * 0.12);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
  pen.stroke();
}

// A lit square screen at (x, y), s across: bright ground, a darker grid, a trace and two bars.
function squareScreen(pen, x, y, s, color, ground) {
  pen.fillStyle = '#0B0F10';
  pen.fillRect(x - s * 0.06, y - s * 0.06, s * 1.12, s * 1.12);
  pen.fillStyle = ground;
  pen.fillRect(x, y, s, s);
  pen.strokeStyle = 'rgba(0, 30, 10, 0.45)';
  pen.lineWidth = Math.max(1, s * 0.02);
  for (let k = 1; k < 4; k += 1) {
    pen.beginPath();
    pen.moveTo(x + (k * s) / 4, y);
    pen.lineTo(x + (k * s) / 4, y + s);
    pen.moveTo(x, y + (k * s) / 4);
    pen.lineTo(x + s, y + (k * s) / 4);
    pen.stroke();
  }
  pen.strokeStyle = color;
  pen.lineWidth = Math.max(1, s * 0.045);
  pen.beginPath();
  for (let k = 0; k <= 20; k += 1) {
    const px = x + s * (0.08 + 0.84 * (k / 20));
    const py = y + s * (0.38 - 0.16 * Math.sin(k * 0.9) * Math.cos(k * 0.37));
    if (k) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  }
  pen.stroke();
  pen.fillStyle = color;
  pen.fillRect(x + s * 0.1, y + s * 0.66, s * 0.55, s * 0.08);
  pen.fillRect(x + s * 0.1, y + s * 0.80, s * 0.32, s * 0.08);
}

// A row of small coloured buttons from (x, y), each b across, `gap` apart.
function buttons(pen, x, y, b, colors, gap = b * 1.6) {
  colors.forEach((color, k) => {
    pen.fillStyle = '#101418';
    pen.fillRect(x + k * gap - b * 0.15, y - b * 0.15, b * 1.3, b * 1.3);
    pen.fillStyle = color;
    pen.fillRect(x + k * gap, y, b, b);
  });
}

// Diagonal yellow and black hazard stripes over (x, y, w, h).
function hazard(pen, x, y, w, h) {
  pen.fillStyle = '#E8C21E';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#16181A';
  const band = Math.max(4, h * 0.45);
  for (let s = -h; s < w + h; s += band * 2) {
    pen.beginPath();
    pen.moveTo(x + s, y);
    pen.lineTo(x + s + band, y);
    pen.lineTo(x + s + band - h, y + h);
    pen.lineTo(x + s - h, y + h);
    pen.closePath();
    pen.fill();
  }
  pen.strokeStyle = '#16181A';
  pen.lineWidth = Math.max(1, h * 0.06);
  pen.strokeRect(x, y, w, h);
}

// A console face's dark ground with a thin light rule round it.
function ground(pen, w, h) {
  pen.fillStyle = '#23272D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A626C';
  pen.lineWidth = Math.max(1, Math.min(w, h) * 0.02);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
}

// An upper tier (26): along it, from aft to fore as the pilot sees it on that side, a cyan square
// screen, a pair of round cyan gauges, and rows of small coloured buttons.
function drawUpper(side) {
  return (pen, w, h) => {
    ground(pen, w, h);
    const s = h * 0.72;
    const fore = (x) => (side > 0 ? x : w - x);
    const screenX = side > 0 ? w * 0.56 : w * 0.44 - s;
    squareScreen(pen, screenX, h * 0.14, s, '#E8FFFF', PAL.screenCyan);
    for (const [k, value] of [[0, 0.62], [1, 0.35]]) gauge(pen, fore(w * (0.12 + 0.13 * k)), h * 0.38, h * 0.17, PAL.screenCyan, value);
    buttons(pen, w * 0.06, h * 0.68, h * 0.08, ['#39E0FF', '#FFB43A', '#6CFF6A', '#FF5A6E', '#39E0FF', '#6CFF6A'], h * 0.12);
    buttons(pen, side > 0 ? w * 0.86 : w * 0.04, h * 0.22, h * 0.07, ['#6CFF6A', '#39E0FF'], h * 0.11);
    buttons(pen, side > 0 ? w * 0.86 : w * 0.04, h * 0.42, h * 0.07, ['#FFB43A', '#6CFF6A'], h * 0.11);
  };
}

// A lower tier (26), seen from the seat with the nose up the canvas: the bright green square
// screen (on the right, the nav readout stands over its place), round green gauges, buttons, and
// the hazard plate along the outboard edge. The left one, under the list of sessions, is dim.
function drawLower(side) {
  return (pen, w, h) => {
    ground(pen, w, h);
    const dim = side > 0;
    const green = dim ? DIM_GREEN : SCREEN_GREEN;
    const outboard = side > 0 ? 0 : w - w * 0.13;
    hazard(pen, outboard + w * 0.02, h * 0.06, w * 0.09, h * 0.88);
    const inner = side > 0 ? w * 0.16 : w * 0.04;
    const s = w * 0.5;
    if (side > 0) squareScreen(pen, inner + w * 0.06, h * 0.06, s, '#103A14', green);
    for (const [k, value] of [[0, 0.4], [1, 0.7]]) gauge(pen, inner + w * (0.16 + 0.4 * k), h * 0.62, w * 0.12, green, value);
    buttons(pen, inner + w * 0.06, h * 0.82, w * 0.06, dim ? ['#2E6A3A', '#5C4A1E', '#2E6A3A', '#1E4E5C'] : ['#6CFF6A', '#FFB43A', '#39E0FF', '#FF5A6E'], w * 0.1);
  };
}

// The comm screen's gauge column: two round green gauges over an amber readout box.
function drawGauges(index) {
  return (pen, w, h) => {
    pen.fillStyle = '#1A1E23';
    pen.fillRect(0, 0, w, h);
    for (const [k, value] of [[0, 0.3 + 0.3 * index], [1, 0.75 - 0.2 * index]]) gauge(pen, w / 2, h * (0.15 + 0.27 * k), w * 0.38, SCREEN_GREEN, value);
    pen.fillStyle = '#2A1A06';
    pen.fillRect(w * 0.08, h * 0.66, w * 0.84, h * 0.28);
    pen.strokeStyle = PAL.amberLamp;
    pen.lineWidth = Math.max(1, w * 0.04);
    pen.strokeRect(w * 0.08, h * 0.66, w * 0.84, h * 0.28);
    pen.fillStyle = PAL.amberLamp;
    for (let row = 0; row < 3; row += 1) {
      const long = 0.3 + 0.5 * hash(row + 7 * index);
      pen.fillRect(w * 0.18, h * (0.70 + row * 0.075), w * 0.64 * long, h * 0.035);
    }
  };
}

// The nav readout, the right lower tier's green screen: where the ship is bound, on bright green,
// amber once it is told home.
function drawNav(pen, w, h, { words = 'DOCKED', homing = false } = {}) {
  pen.fillStyle = '#0B0F10';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = homing ? '#C88A22' : SCREEN_GREEN;
  pen.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  stencil(pen, 'NAV', w * 0.12, h * 0.32, h * 0.2, '#0C3A12');
  stencil(pen, words, w * 0.88, h * 0.74, h * 0.3, '#06240A', 'right');
}

// The barrel roll's swirl: arcs of blue-white light round a ring, brightest at its middle.
function drawSwirl(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const [cx, cy] = [w / 2, h / 2];
  const r0 = (SWIRL.inner / SWIRL.outer) * (w / 2);
  const r1 = w / 2;
  for (let k = 0; k < 26; k += 1) {
    const r = r0 + (r1 - r0) * (0.1 + 0.8 * hash(k + 11));
    const from = hash(k + 3) * TAU;
    const reach = 0.5 + 1.2 * hash(k + 5);
    const middle = 1 - Math.abs((r - r0) / (r1 - r0) - 0.45) * 1.6;
    pen.strokeStyle = `rgba(200, 232, 255, ${clamp(0.25 + 0.6 * middle).toFixed(2)})`;
    pen.lineWidth = 2 + 7 * hash(k + 9);
    pen.beginPath();
    pen.arc(cx, cy, r, from, from + reach);
    pen.stroke();
  }
}

///////////////
// build
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const s = surfaces();
  const mat = {
    coaming: std('#24282E', { rough: 0.7, metal: 0.15, side: THREE.DoubleSide }),
    back: std(PAL.wall, { rough: 0.8, side: THREE.DoubleSide }),
    edge: std('#6A727C', { rough: 0.45, metal: 0.5 }),
    rib: std('#2A2E34', { rough: 0.7, metal: 0.2 }),
    seat: std('#383F48', { rough: 0.75, flat: false }),
    seam: std('#15181C', { rough: 0.9 }),
    shell: std('#3A3F48', { rough: 0.55, metal: 0.25 }),
    strap: std('#3A414C', { rough: 0.85 }),
    buckle: std('#9AA6B4', { rough: 0.3, metal: 0.7 }),
    rubber: std('#15181C', { rough: 0.95, flat: false }),
    grip: std('#1C2026', { rough: 0.7, flat: false }),
    pink: std(PAL.pink, { rough: 0.45, flat: false }),
    hose: std(PAL.hose, { rough: 0.55, metal: 0.1, flat: false }),
    tread: std('#4A525C', { rough: 0.75, metal: 0.3 }),
    pad: std('#2A2F36', { rough: 0.9, flat: false }),
    trigger: std('#8E1F18', { rough: 0.5 }),
    knob: std('#C9D0D8', { rough: 0.4, metal: 0.4, flat: false }),
  };

  // The windows: while the canopy is open, the sphere round the eye; once it is down, the canopy's
  // own glass (below), and this dark backstop round everything in case any chink shows past the
  // tub. Neither is shoved with the rest.
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, SHELL.detail), std('#0B1118', { side: THREE.BackSide }));
  shell.name = 'arwing-shell';
  shell.userData.outside = 'window';
  shell.position.set(...HELM.eye);
  zone.add(shell);
  const backstop = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, 0), basic('#05080C', { side: THREE.BackSide, fog: false }));
  backstop.name = 'arwing-backstop';
  backstop.position.set(...HELM.eye);
  backstop.visible = false;
  zone.add(backstop);

  // Everything else stands in the body, which a boost shoves round the eye.
  const body = new THREE.Group();
  body.name = 'arwing-body';
  zone.add(body);
  const kit = batch();

  // ---- the tub ----
  // The floor with its tread strips; the walls either side, lined in charcoal panels between ribs
  // with a stringer along them; the aft bulkhead behind the seat and the front one under the
  // coaming; the deck aft of the bulkhead over the rest of the well, under the canopy's tail, with
  // two avionics boxes and the hinge's block; and the padded rim along the sills.
  const long = TUB.fore - TUB.aft;
  const zMid = (TUB.fore + TUB.aft) / 2;
  const wallHigh = TUB.top - TUB.floor;
  kit.add(new THREE.BoxGeometry(2 * TUB.wall, 0.03, long), s.dark, 0, TUB.floor - 0.015, zMid);
  // The footwell's floor under the tub, where the feet stand on the seat pad.
  kit.add(new THREE.BoxGeometry(0.34, 0.02, 0.5), s.dark, 0, LANDING.seat[1] - 0.01, LANDING.seat[2]);
  for (const x of [-0.16, 0.16]) kit.add(new THREE.BoxGeometry(0.05, 0.006, 1.0), mat.tread, x, TUB.floor + 0.003, 0.85);
  for (const side of [-1, 1]) {
    const x = side * TUB.wall;
    kit.add(new THREE.BoxGeometry(0.02, wallHigh, long), s.lining, x + side * 0.01, TUB.floor + wallHigh / 2, zMid);
    const ribs = [-0.38, -0.02, 0.34, 0.70, 1.06, 1.43];
    for (let k = 0; k + 1 < ribs.length; k += 1) {
      const z0 = ribs[k] + 0.025;
      const z1 = ribs[k + 1] - 0.025;
      kit.add(new THREE.BoxGeometry(0.008, wallHigh - 0.08, z1 - z0), s.panel, x - side * 0.004, TUB.floor + wallHigh / 2 + 0.01, (z0 + z1) / 2);
    }
    for (const z of ribs) kit.add(new THREE.BoxGeometry(0.02, wallHigh, 0.03), mat.rib, x - side * 0.01, TUB.floor + wallHigh / 2, z);
    kit.add(new THREE.BoxGeometry(0.016, 0.022, long), s.frame, x - side * 0.012, TUB.floor + 0.14, zMid);
    const roll = new THREE.CylinderGeometry(RIM.r, RIM.r, RIM.fore - TUB.aft, 8).rotateX(Math.PI / 2);
    kit.add(roll, mat.pad, side * RIM.x, RIM.y, (RIM.fore + TUB.aft) / 2);
  }
  kit.add(new THREE.BoxGeometry(2 * TUB.wall, AFT.y - TUB.floor, 0.03), s.lining, 0, (AFT.y + TUB.floor) / 2, TUB.aft - 0.015);
  for (const x of [-0.32, 0, 0.32]) kit.add(new THREE.BoxGeometry(0.03, AFT.y - TUB.floor - 0.04, 0.012), mat.rib, x, (AFT.y + TUB.floor) / 2, TUB.aft + 0.004);
  kit.add(new THREE.BoxGeometry(2 * TUB.wall, TUB.top - TUB.floor, 0.03), s.lining, 0, (TUB.top + TUB.floor) / 2, TUB.fore + 0.015);
  kit.add(plate([[0.665, TUB.aft], [-0.665, TUB.aft], [-0.665, -1.02], [-0.47, AFT.z], [0.47, AFT.z], [0.665, -1.02]], AFT.y, 0.03), s.lining, 0, 0, 0);
  for (const z of [-0.8, -1.3, -1.8]) kit.add(new THREE.BoxGeometry(1.0, 0.006, 0.02), mat.rib, 0, AFT.y + 0.003, z);
  for (const side of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(0.2, 0.08, 0.3), s.panel, side * 0.28, AFT.y + 0.04, -1.05);
    kit.add(new THREE.BoxGeometry(0.16, 0.006, 0.22), s.frame, side * 0.28, AFT.y + 0.083, -1.05);
  }
  kit.add(new THREE.BoxGeometry(0.34, 0.07, 0.12), s.frame, HINGE[0], HINGE[1] - 0.05, HINGE[2] + 0.12);

  // ---- the footwell ----
  // The rudder pedals either side of the stick, each a plate on its arm from the pedal box under
  // the panel, and a footrest bar across the well.
  for (const side of [-1, 1]) {
    const x = side * PEDALS.x;
    kit.bar([x, PEDALS.y + 0.1, PEDALS.z + 0.1], [x, PEDALS.y + 0.02, PEDALS.z + 0.02], 0.022, 0.022, s.frame);
    kit.add(new THREE.BoxGeometry(0.1, 0.17, 0.022), s.panel, x, PEDALS.y, PEDALS.z - 0.01, 0, 0.45);
    kit.add(new THREE.BoxGeometry(0.1, 0.012, 0.03), mat.rubber, x, PEDALS.y - 0.06, PEDALS.z - 0.04, 0, 0.45);
  }
  kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6).rotateZ(Math.PI / 2), s.frame, 0, TUB.floor + 0.05, 1.02);

  // ---- the coaming and the panel ----
  // The coaming low and slim, a grey edge along its lip; under the lip the panel leaning back to
  // face the eye, dark, narrowing up under the coaming, with a grey bezel round each of hud.js's
  // screens; the knee panel below it; the projector block the HUD's glass stands on.
  kit.add(coamingShape(), mat.coaming);
  const [lz, lhw, ltop] = COAMING[0];
  kit.add(new THREE.BoxGeometry(2 * lhw - 0.02, 0.008, 0.012), mat.edge, 0, ltop - 0.004, lz + 0.004);
  for (const x of [-0.30, 0.30]) kit.bar([x, ltop + 0.004, lz + 0.06], [x * 0.7, COAMING[2][2] + 0.002, COAMING[2][0] - 0.05], 0.008, 0.004, mat.rib);
  const face = new THREE.Shape();
  [[PANEL.half, PANEL.low], [PANEL.head, PANEL.high], [-PANEL.head, PANEL.high], [-PANEL.half, PANEL.low]].forEach(([x, y], i) => (i ? face.lineTo(x, y) : face.moveTo(x, y)));
  kit.put(new THREE.ExtrudeGeometry(face, { depth: PANEL.deep, bevelEnabled: false }).translate(0, 0, -PANEL.deep), s.dark, panelMatrix(onPanel(0, 0, 0)));
  kit.put(new THREE.BoxGeometry(2 * PANEL.half, 0.012, 0.014), s.panel, panelMatrix(onPanel(0, PANEL.low + 0.006, 0.004)));
  const knee = onPanel(0, PANEL.low, -0.01);
  kit.bar([0, knee.y, knee.z], [0, TUB.floor + 0.05, TUB.fore - 0.02], 2 * PANEL.half, 0.02, s.lining);
  for (const name of Object.keys(SCREENS)) {
    const at = LAYOUT[name].at;
    const [w, h] = hud.LAYOUT[name].size;
    const m = eyeMatrix(at).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.006));
    if (name === 'radar') {
      kit.put(new THREE.CylinderGeometry(w / 2 + 0.02, w / 2 + 0.02, 0.016, 24).rotateX(Math.PI / 2), s.panel, m);
    } else {
      for (const [bw, bh, x, y] of [[w + 0.03, 0.014, 0, h / 2 + 0.008], [w + 0.03, 0.014, 0, -h / 2 - 0.008], [0.014, h + 0.016, w / 2 + 0.008, 0], [0.014, h + 0.016, -w / 2 - 0.008, 0]]) {
        kit.put(new THREE.BoxGeometry(bw, bh, 0.016), s.panel, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0)));
      }
    }
    kit.put(new THREE.BoxGeometry(w + 0.01, h + 0.01, PROUD), s.frame, eyeMatrix(at).multiply(new THREE.Matrix4().makeTranslation(0, 0, -PROUD / 2 - 0.004)));
  }
  kit.add(new THREE.BoxGeometry(0.13, 0.05, 0.08), s.frame, 0, 2.878, 1.10);
  kit.add(new THREE.BoxGeometry(0.15, 0.008, 0.09), mat.edge, 0, 2.856, 1.10);

  // ---- the consoles ----
  // Each a box along the wall beside the seat, charcoal with a grey top. On its forward part the
  // lower tier, a face rising toward the nose at the elbow; standing on its outboard edge the hazard
  // plate. On the rim beside and behind the shoulder the upper tier, leaning out under the rail on
  // its backing. Bezels round the screens and gauges stand proud of the faces drawn below.
  const cMid = (CONSOLE.z0 + CONSOLE.z1) / 2;
  const cLong = CONSOLE.z1 - CONSOLE.z0;
  const cWide = TUB.wall - CONSOLE.inner;
  for (const side of [-1, 1]) {
    const x = side * (CONSOLE.inner + TUB.wall) / 2;
    kit.add(new THREE.BoxGeometry(cWide, CONSOLE.top - TUB.floor, cLong), s.lining, x, (CONSOLE.top + TUB.floor) / 2, cMid);
    kit.add(new THREE.BoxGeometry(cWide + 0.012, 0.014, cLong + 0.012), s.panel, x, CONSOLE.top + 0.003, cMid);
    kit.add(new THREE.BoxGeometry(0.006, 0.12, cLong - 0.1), s.frame, side * CONSOLE.inner - side * 0.003, CONSOLE.top - 0.08, cMid);
    kit.bar([side * LOWER.x, LOWER.y0, LOWER.z0], [side * LOWER.x, LOWER.y1, LOWER.z1], LOWER.wide, 0.03, s.panel, 0.01);
    const wedge = new THREE.Shape();
    [[LOWER.z0, CONSOLE.top], [LOWER.z1, CONSOLE.top], [LOWER.z1, LOWER.y1 - 0.015], [LOWER.z0, LOWER.y0 - 0.015]].forEach(([z, y], i) => (i ? wedge.lineTo(z, y) : wedge.moveTo(z, y)));
    kit.add(new THREE.ExtrudeGeometry(wedge, { depth: LOWER.wide - 0.01, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(side * LOWER.x + (LOWER.wide - 0.01) / 2, 0, 0), s.lining);
    kit.add(new THREE.BoxGeometry(0.012, 0.085, 0.32), s.frame, side * (TUB.wall - 0.03), CONSOLE.top + 0.04, 0.20);
    const up = upperFace(side);
    const [[fx, fy], [hx, hy]] = [UPPER.foot, UPPER.head];
    const back = new THREE.Shape();
    [[fx + 0.012, fy - 0.01], [TUB.wall + 0.01, fy - 0.01], [hx + 0.03, hy + 0.008], [hx + 0.012, hy + 0.008]].forEach(([px, py], i) => (i ? back.lineTo(px, py) : back.moveTo(px, py)));
    const backing = new THREE.ExtrudeGeometry(back, { depth: up.long, bevelEnabled: false }).translate(0, 0, UPPER.z0);
    if (side < 0) backing.scale(-1, 1, 1);
    kit.add(backing, mat.back);
    kit.put(new THREE.BoxGeometry(up.long + 0.02, up.tall + 0.02, 0.012), s.panel, up.basis.clone().setPosition(up.mid.clone().addScaledVector(up.normal, -0.004)));
    // Round bezels standing proud round the upper tier's two gauges and its screen (drawUpper).
    const r = (up.tall - 0.02) * 0.17;
    for (const k of [0, 1]) {
      const u = side > 0 ? 0.12 + 0.13 * k : 0.88 - 0.13 * k;
      kit.put(new THREE.TorusGeometry(r, 0.004, 4, 14), mat.edge, up.basis.clone().setPosition(up.at(u, 0.38, 0.004)));
    }
    const sq = (up.tall - 0.02) * 0.72;
    const su = side > 0 ? 0.56 + (0.5 * sq) / (up.long - 0.02) : 0.44 - (0.5 * sq) / (up.long - 0.02);
    for (const [bw, bh, du, dw] of [[sq + 0.016, 0.008, 0, -0.5], [sq + 0.016, 0.008, 0, 0.5], [0.008, sq + 0.016, -0.5, 0], [0.008, sq + 0.016, 0.5, 0]]) {
      const at = up.at(su + (du * (sq + 0.008)) / (up.long - 0.02), 0.14 + sq / (2 * (up.tall - 0.02)) + (dw * (sq + 0.008)) / (up.tall - 0.02), 0.005);
      kit.put(new THREE.BoxGeometry(bw, bh, 0.01), mat.edge, up.basis.clone().setPosition(at));
    }
  }
  // Each side's ribbed green hose: from the upper tier's forward end down the wall to the floor
  // ahead of the console.
  for (const side of [-1, 1]) hose(kit, [[side * 0.625, 2.80, 0.38], [side * 0.632, 2.72, 0.62], [side * 0.628, 2.62, 0.93], [side * 0.60, 2.46, 1.00], [side * 0.54, TUB.floor + 0.03, 1.02]], 0.026, mat.hose);

  // The weapons select and the guarded bomb switch on the right console aft of its handle.
  kit.add(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 12), mat.knob, SELECT[0], SELECT[1] + 0.02, SELECT[2]);
  kit.add(new THREE.BoxGeometry(0.006, 0.006, 0.03), s.dark, SELECT[0], SELECT[1] + 0.032, SELECT[2] - 0.006, 0.5);
  kit.add(new THREE.BoxGeometry(0.04, 0.012, 0.05), s.dark, BOMB[0], BOMB[1] + 0.016, BOMB[2]);
  kit.add(new THREE.BoxGeometry(0.044, 0.026, 0.054), mat.trigger, BOMB[0], BOMB[1] + 0.04, BOMB[2] - 0.012, 0, -0.5);
  kit.add(new THREE.BoxGeometry(0.07, 0.012, 0.07), s.dark, NAV.at[0], lowerY(NAV.at[1]) + 0.002, NAV.at[1], 0, -LOWER_SLOPE);

  // The second side handle, the throttle's mirror on the right: its slot, its stem and its grip
  // reaching inboard to a pink cap.
  for (const side of [-1, 1]) {
    const [px, , pz] = THROTTLE.pivot;
    kit.add(new THREE.BoxGeometry(0.034, 0.004, 0.24), s.dark, side * px, CONSOLE.top + 0.012, pz);
    kit.add(new THREE.BoxGeometry(0.05, 0.003, 0.28), s.frame, side * px, CONSOLE.top + 0.0105, pz);
  }
  const right = new THREE.Group();
  right.position.set(-THROTTLE.pivot[0], THROTTLE.pivot[1], THROTTLE.pivot[2]);
  right.rotation.x = THROTTLE.rest;
  right.updateMatrix();
  for (const [geometry, material, x, y, z] of handleParts(-1, mat)) kit.put(geometry, material, right.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));

  // ---- the seat ----
  // A tall dark seat (25): the bucket on its pedestal; the pan's dark cushion and its side
  // bolsters; the back's cushion, leaning back, with its bolsters, and the tall shell behind it
  // with its wings; the headrest; the harness, grey on the dark.
  const lean = CHAIR.lean;
  const backUp = new THREE.Vector3(0, Math.cos(lean), -Math.sin(lean));
  const backOut = new THREE.Vector3(0, Math.sin(lean), Math.cos(lean));
  const foot = new THREE.Vector3(0, ...CHAIR.foot);
  const onBack = (x, along, out) => foot.clone().addScaledVector(backUp, along).addScaledVector(backOut, out).setX(x).toArray();
  kit.add(new THREE.BoxGeometry(0.36, 0.08, 0.4), s.frame, 0, TUB.floor + 0.04, CHAIR.z);
  kit.add(new THREE.BoxGeometry(CHAIR.wide + 0.06, 0.05, CHAIR.deep + 0.04), mat.shell, 0, CHAIR.pan - 0.09, CHAIR.z);
  kit.add(padded(CHAIR.wide - 0.04, CHAIR.deep, 0.07, 0.03).rotateX(-Math.PI / 2), mat.seat, 0, CHAIR.pan - 0.035, CHAIR.z);
  for (const side of [-1, 1]) {
    kit.add(padded(0.07, CHAIR.deep - 0.04, 0.06, 0.025).rotateX(-Math.PI / 2), mat.seat, side * 0.225, CHAIR.pan - 0.01, CHAIR.z);
    kit.add(new THREE.BoxGeometry(0.03, 0.2, CHAIR.deep + 0.04), mat.shell, side * (CHAIR.wide / 2 + 0.03), CHAIR.pan - 0.04, CHAIR.z);
  }
  const rx = -lean;
  kit.add(padded(0.40, CHAIR.long, 0.07, 0.04), mat.seat, ...onBack(0, CHAIR.long / 2, 0), 0, rx);
  for (const x of [-0.075, 0.075]) kit.add(new THREE.BoxGeometry(0.008, CHAIR.long - 0.1, 0.006), mat.seam, ...onBack(x, CHAIR.long / 2, 0.036), 0, rx);
  for (const side of [-1, 1]) {
    kit.add(padded(0.08, CHAIR.long - 0.1, 0.11, 0.03), mat.seat, ...onBack(side * 0.235, CHAIR.long / 2 - 0.03, 0.02), 0, rx);
    kit.add(new THREE.BoxGeometry(0.035, CHAIR.long + 0.14, 0.16), mat.shell, ...onBack(side * 0.28, CHAIR.long / 2 + 0.03, -0.03), 0, rx);
    kit.add(new THREE.BoxGeometry(0.012, CHAIR.long + 0.1, 0.012), mat.edge, ...onBack(side * 0.28, CHAIR.long / 2 + 0.03, 0.052), 0, rx);
  }
  kit.add(new THREE.BoxGeometry(0.54, CHAIR.long + 0.24, 0.05), mat.shell, ...onBack(0, CHAIR.long / 2 + 0.1, -0.06), 0, rx);
  kit.add(padded(0.30, 0.16, 0.09, 0.035), mat.seat, ...onBack(0, CHAIR.long + 0.1, 0.0), 0, rx);
  kit.add(new THREE.BoxGeometry(0.40, 0.012, 0.03), mat.edge, ...onBack(0, CHAIR.long + 0.215, -0.04), 0, rx);
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.012, 0.16, 0.012), mat.edge, ...onBack(side * 0.155, CHAIR.long + 0.1, 0.03), 0, rx);
  const strapAt = (x, along) => onBack(x, along, 0.04);
  for (const side of [-1, 1]) {
    kit.bar(strapAt(side * 0.085, CHAIR.long - 0.04), strapAt(side * 0.07, 0.06), 0.045, 0.006, mat.strap);
    kit.bar(strapAt(side * 0.07, 0.06), [side * 0.035, CHAIR.pan + 0.006, CHAIR.z + 0.06], 0.045, 0.006, mat.strap);
    kit.bar([side * 0.22, CHAIR.pan + 0.006, CHAIR.z - 0.1], [side * 0.04, CHAIR.pan + 0.008, CHAIR.z + 0.06], 0.045, 0.006, mat.strap);
    kit.add(new THREE.BoxGeometry(0.03, 0.01, 0.022), mat.buckle, ...strapAt(side * 0.08, CHAIR.long - 0.2));
  }
  kit.add(new THREE.BoxGeometry(0.07, 0.014, 0.055), mat.buckle, 0, CHAIR.pan + 0.012, CHAIR.z + 0.06);

  // ---- the boarding grab bar ----
  // A yellow hoop on the nose deck beside the canopy's front left, which the climb in is worked by.
  const [bx, , bz] = GRAB;
  const deck = 2.575;
  for (const z of [bz - 0.09, bz + 0.09]) kit.bar([bx - 0.04, deck, z], [bx - 0.06, deck + 0.16, z], 0.024, 0.024, s.hazard, 0.012);
  kit.bar([bx - 0.06, deck + 0.16, bz - 0.09], [bx - 0.06, deck + 0.16, bz + 0.09], 0.024, 0.024, s.hazard, 0.024);
  kit.add(new THREE.BoxGeometry(0.05, 0.01, 0.24), s.frame, bx - 0.04, deck + 0.005, bz);

  // ---- the sill pad ----
  // On the platform, inboard of the gate: the padded lip hooked over the cockpit's left shoulder,
  // its hazard edge, and the tread from the lip to the gate with its anti-slip ribs.
  const sillMid = (STAND.z0 + STAND.z1) / 2;
  const sillDeep = STAND.z1 - STAND.z0 - 0.08;
  kit.add(padded(STAND.inner - STAND.lip, sillDeep, 0.09, 0.03).rotateX(-Math.PI / 2), mat.pad, (STAND.lip + STAND.inner) / 2, DECK - 0.045, sillMid);
  kit.add(padded(0.06, sillDeep, 0.14, 0.025).rotateX(-Math.PI / 2), mat.pad, STAND.lip + 0.02, DECK - 0.09, sillMid);
  kit.add(new THREE.BoxGeometry(0.05, 0.012, sillDeep), s.hazard, STAND.lip + 0.03, DECK + 0.006, sillMid);
  kit.add(new THREE.BoxGeometry(STAND.gate - STAND.inner, 0.06, STAND.z1 - STAND.z0), mat.tread, (STAND.inner + STAND.gate) / 2, DECK - 0.03, sillMid);
  for (let k = 0; k < 6; k += 1) {
    const x = STAND.inner + 0.06 + k * ((STAND.gate - STAND.inner - 0.12) / 5);
    kit.add(new THREE.BoxGeometry(0.03, 0.006, STAND.z1 - STAND.z0 - 0.1), s.frame, x, DECK + 0.003, sillMid);
  }
  kit.done(body, false);

  // ---- the console faces ----
  // Drawn plates, legible from the seat: each upper tier facing inboard and up; each lower tier on
  // its slope, read with the nose up; the hazard plates upright on the consoles' outboard edges;
  // the comm screen's two gauge columns under the coaming.
  for (const side of [-1, 1]) {
    const up = upperFace(side);
    const plateMesh = sign(body, up.long - 0.02, up.tall - 0.02, drawUpper(side), { ppm: 700, fog: false });
    faceTo(plateMesh, up.mid.clone().addScaledVector(up.normal, 0.004).toArray(), up.mid.clone().addScaledVector(up.normal, 1).toArray());
    const z = (LOWER.z0 + LOWER.z1) / 2;
    const length = Math.hypot(LOWER.z1 - LOWER.z0, LOWER.y1 - LOWER.y0) - 0.02;
    sign(body, LOWER.wide - 0.02, length, drawLower(side), { x: side * LOWER.x, y: lowerY(z), z, ppm: 800, fog: false }).rotation.set(...LOWER_TURN);
    sign(body, 0.30, 0.07, (pen, w, h) => hazard(pen, 0, 0, w, h), { x: side * (TUB.wall - 0.038), y: CONSOLE.top + 0.04, z: 0.20, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2, ppm: 600, fog: false });
  }
  GAUGES.forEach((column, index) => {
    const at = onPanel(column.a, column.v, PROUD - 0.012).toArray();
    const mesh = sign(body, ...column.size, drawGauges(index), { ppm: 1100, fog: false });
    mesh.position.set(...at);
    mesh.rotation.copy(eyeward(at));
  });

  // ---- the stick ----
  // A tall ribbed boot on the floor between the knees, the shaft, and the grip with its pink cap,
  // the roll hat, on top and the trigger under the forefinger; it rocks on its foot and leans with
  // a roll, and the trigger draws back as the lasers fire.
  const stick = new THREE.Group();
  stick.name = 'arwing-stick';
  stick.position.set(...STICK.foot);
  body.add(stick);
  const sk = batch();
  const folds = 7;
  for (let k = 0; k < folds; k += 1) {
    const r = 0.072 - (0.036 * k) / folds;
    sk.add(new THREE.CylinderGeometry(r * 0.72, r, 0.018, 12), mat.rubber, 0, 0.009 + k * 0.03, 0);
    sk.add(new THREE.CylinderGeometry(r * 0.98, r * 0.72, 0.012, 12), mat.rubber, 0, 0.024 + k * 0.03, 0);
  }
  sk.add(new THREE.CylinderGeometry(0.013, 0.013, 0.22, 8), s.frame, 0, 0.25, 0);
  sk.add(padded(0.052, 0.12, 0.058, 0.02), mat.grip, 0, STICK.tall - 0.075, -0.01, 0, -0.18);
  sk.add(new THREE.CylinderGeometry(0.03, 0.032, 0.028, 14), mat.pink, 0, STICK.tall - 0.004, -0.018);
  sk.add(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 10), lit('#FFD0E4'), 0, STICK.tall + 0.014, -0.018);
  sk.done(stick, false);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.016), mat.trigger);
  trigger.position.set(0, STICK.tall - 0.09, 0.026);
  trigger.userData.rest = trigger.position.z;
  stick.add(trigger);

  // ---- the throttle ----
  // The left side handle: its stem in the slot on the left console, the grip reaching inboard to
  // its pink cap, and the boost button under the thumb on the grip's top, blue (amber for a moment
  // when pressed on a meter not full).
  const lever = new THREE.Group();
  lever.name = 'arwing-throttle-lever';
  lever.position.set(...THROTTLE.pivot);
  lever.rotation.x = THROTTLE.rest;
  body.add(lever);
  const tk = batch();
  for (const [geometry, material, x, y, z] of handleParts(1, mat)) tk.add(geometry, material, x, y, z);
  tk.done(lever, false);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), basic(PAL.blue, { fog: false }));
  button.position.set(-0.03, 0.138, 0);
  button.userData.rest = button.position.y;
  lever.add(button);

  // ---- the nav toggle and its readout ----
  const toggle = new THREE.Group();
  toggle.position.set(NAV.at[0], lowerY(NAV.at[1]) + 0.01, NAV.at[1]);
  toggle.rotation.x = -0.5;
  body.add(toggle);
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.05, 6), s.frame);
  bat.position.y = 0.025;
  toggle.add(bat);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 8), s.hazard);
  tip.position.y = 0.054;
  toggle.add(tip);
  const navLamp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.018), basic('#2A3A2E', { fog: false }));
  navLamp.position.set(NAV.at[0] + 0.05, lowerY(NAV.at[1] - 0.04) + 0.006, NAV.at[1] - 0.04);
  body.add(navLamp);
  const [rw, rh] = NAV.size;
  const readoutTex = canvasTex(Math.round(rw * 1300), Math.round(rh * 1300), (pen, w, h) => drawNav(pen, w, h));
  const readout = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), new THREE.MeshBasicMaterial({ map: readoutTex, toneMapped: false, fog: false }));
  readout.name = 'arwing-nav-readout';
  readout.position.set(NAV.readout[0], lowerY(NAV.readout[1]) + 0.004, NAV.readout[1]);
  readout.rotation.set(...LOWER_TURN);
  body.add(readout);
  const navShown = { screen: readout, texture: readoutTex, shown: null, at: -Infinity, every: 0, paints: 0 };

  // ---- the lamps ----
  // One mesh of small lamps: a blinking row along the panel's foot under the middle and right
  // screens (none on the left: the lower left of the view is kept calm).
  const lampsAt = [];
  for (let k = 0; k < 10; k += 1) lampsAt.push({ m: panelMatrix(onPanel(0.20 - k * 0.07, PANEL.low + 0.03, 0.003)), on: [PAL.green, PAL.blue, PAL.amber, PAL.red][Math.floor(hash(k + 3) * 4)], blinks: true });
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.011, 0.006), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), lampsAt.length);
  const hue = new THREE.Color();
  lampsAt.forEach((lamp, k) => {
    lamps.setMatrixAt(k, lamp.m);
    lamps.setColorAt(k, hue.set(lamp.on));
  });
  lamps.instanceMatrix.needsUpdate = true;
  lamps.instanceColor.needsUpdate = true;
  lamps.frustumCulled = false;
  body.add(lamps);

  // The strip along the coaming's lip, dim teal, which flashes while a session waits on the owner,
  // and the master caution lamp on the coaming's right.
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * lhw - 0.1, 0.005, 0.004), basic('#1E4A4A', { fog: false }));
  strip.position.set(0, ltop - 0.016, lz - 0.002);
  body.add(strip);
  const strips = [strip];
  const caution = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.028), basic('#3A0E0A', { fog: false }));
  caution.position.set(-0.34, coamingTop(lz + 0.09) + 0.006, lz + 0.09);
  caution.rotation.x = 0.32;
  body.add(caution);

  // ---- the room's canopy ----
  // On the hull's hinge, turned with the hull's own canopy every frame: the faint blue-grey tint
  // just inside the glass; the frame in silver, a little heavier than the hull's white one so it
  // covers it (25); the rail's grab handle by the left hand; the amber lamp at the top of the
  // frame behind the seat; the teal bars over the front pane in an inverted Y (23, 24); and the
  // glass itself as windows, shown once the canopy is down: the windscreen ahead of the eye as one
  // pane, and the rest a pane to each facet beside and behind the head.
  const canopy = new THREE.Group();
  canopy.name = 'arwing-canopy';
  canopy.position.set(...HINGE);
  body.add(canopy);
  const [hx, hy, hz] = HINGE;
  const local = ([x, y, z]) => [x - hx, y - hy, z - hz];
  const ck = batch();
  ck.put(loftShape(canopyRings(0.985, [], 0.004), (i, j) => j === 4), s.pane, new THREE.Matrix4());
  // The kit's silver, less metallic and lifted a little: in here only the two lamps light it, with
  // no sky to mirror, and as the kit has it the frame's inner faces read as flat dark bands. Plain
  // lit metal, no picture, and only a little thicker than the hull's white frame it hides, so the
  // bars stay thin across the view from the seat.
  const silver = s.silver.clone();
  silver.metalness = 0.25;
  silver.roughness = 0.42;
  silver.emissive.set('#1C2026');
  canopyFrame(faced(ck), silver, 0.006, 1.25);
  const [gx, gy, gz] = HANDLE;
  const rail = bubbleAt(gz);
  ck.bar(local([gx, gy, gz - 0.08]), local([gx, gy, gz + 0.08]), 0.02, 0.02, silver, 0.02);
  ck.bar(local([gx, gy, gz - 0.035]), local([gx, gy, gz + 0.035]), 0.026, 0.026, s.hazard);
  for (const z of [gz - 0.08, gz + 0.08]) ck.bar(local([gx, gy, z]), local([rail[1] - 0.05, rail[2] + 0.05, z]), 0.016, 0.016, silver);
  const lampTop = bubbleAt(LAMP.at[2]);
  const roof = lampTop[2] + lampTop[3];
  const housing = roof - (LAMP.at[1] + LAMP.high / 2) + 0.004;
  ck.add(new THREE.BoxGeometry(LAMP.wide + 0.05, housing, LAMP.deep + 0.02), s.frame, ...local([0, roof - housing / 2, LAMP.at[2]]));
  ck.done(canopy, false);
  const amber = new THREE.Mesh(new THREE.BoxGeometry(LAMP.wide, LAMP.high, LAMP.deep), lit(PAL.amberLamp));
  amber.name = 'arwing-amber-lamp';
  amber.position.set(...local(LAMP.at));
  canopy.add(amber);
  const halo = glow(canopy, PAL.amberLamp, 0.45, ...local([0, LAMP.at[1] - 0.03, LAMP.at[2] + 0.04]), 0.55);
  const teal = batch();
  const tealMaterial = basic(PAL.teal, { opacity: 0.36, fog: false, side: THREE.DoubleSide, depthWrite: false });
  const below = (z, x = 0, inset = 0.014) => {
    const [, , yb, h] = bubbleAt(z);
    return local([x, yb + h - inset, z]);
  };
  const crown = BUBBLE.find((row) => row[0] >= 0.95)[0];
  const node = 1.475;
  const sill = bubbleAt(1.40);
  teal.bar(below(crown + 0.07), below(1.40), 0.015, 0.004, tealMaterial, 0.006);
  teal.bar(below(1.40), below(node), 0.015, 0.004, tealMaterial, 0.006);
  for (const side of [-1, 1]) teal.bar(below(node), local([side * (sill[1] - 0.07), sill[2] + 0.05, 1.40]), 0.014, 0.004, tealMaterial, 0.006);
  const bars = teal.done(canopy, false);
  for (const mesh of bars) mesh.renderOrder = 3;
  const glassRings = canopyRings(1, CUTS);
  const cutAt = CUTS.map((z) => glassRings.findIndex((r) => Math.abs(r.z - (z - hz)) < 1e-9));
  const panes = [];
  const pane = (name, geometry) => {
    const mesh = new THREE.Mesh(geometry, s.pane);
    mesh.name = name;
    mesh.userData.outside = 'window';
    mesh.visible = false;
    canopy.add(mesh);
    panes.push(mesh);
  };
  // Beside the head, each top facet is cut in two along its length, so that no pane's box reaches
  // into the view ahead while the pane itself lies above or beside it.
  pane('arwing-windscreen', sheet(glassRings, cutAt[1], glassRings.length - 1, [0, 1, 2, 3]));
  for (const j of [0, 1, 2, 3]) {
    const halves = j === 0 || j === 3 ? [[0, 1]] : [[0, 0.5], [0.5, 1]];
    halves.forEach((part, k) => pane(`arwing-canopy-beside-${j}-${k}`, sheet(glassRings, cutAt[0], cutAt[1], [j], part)));
    pane(`arwing-canopy-aft-${j}`, sheet(glassRings, 0, cutAt[0], [j]));
  }

  // ---- the lasers' bolts ----
  // A pair of long bright bars in the laser's colour, each with a white core, one from each gun
  // under the nose, meeting ahead on the HUD's squares; drawn over everything once they are well
  // ahead of the eye.
  const glowing = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const boltMaterial = glowing(BOLTS.green, 0.9);
  const coreMaterial = glowing(BOLTS.core, 1);
  const bolts = [-1, 1].map((side) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(BOLT.thick, BOLT.thick, BOLT.long), boltMaterial);
    mesh.name = `arwing-bolt-${side > 0 ? 'left' : 'right'}`;
    mesh.renderOrder = 10;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.userData.from = new THREE.Vector3(side * GUN.x, GUN.y, GUN.z);
    const core = new THREE.Mesh(new THREE.BoxGeometry(BOLT.thick * BOLT.core, BOLT.thick * BOLT.core, BOLT.long * 1.02), coreMaterial);
    core.renderOrder = 11;
    core.frustumCulled = false;
    mesh.add(core);
    zone.add(mesh);
    return mesh;
  });

  // ---- the barrel roll's swirl ----
  // A blue-white ring round the view, light added to it, spinning with the roll and fading in and
  // out over it; not shoved with the body.
  const swirlTex = canvasTex(256, 256, drawSwirl);
  const swirl = new THREE.Mesh(new THREE.RingGeometry(SWIRL.inner, SWIRL.outer, 48, 1), new THREE.MeshBasicMaterial({ map: swirlTex, color: PAL.swirl, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  swirl.name = 'arwing-swirl';
  swirl.renderOrder = 12;
  swirl.frustumCulled = false;
  swirl.visible = false;
  const ahead = v3(HELM.look).sub(v3(HELM.eye)).normalize();
  faceTo(swirl, v3(HELM.eye).addScaledVector(ahead, SWIRL.ahead).toArray(), HELM.eye);
  swirl.userData.turn = swirl.quaternion.clone();
  zone.add(swirl);

  // ---- the screens ----
  // The HUD's glass over the coaming and the four screens under its lip, set where this panel has
  // them (LAYOUT), in the body so that a boost shoves them with it.
  const own = { layout: LAYOUT };
  hud.build(body, own);

  // ---- what the controls are worked by ----
  // Each pick is a little bigger than what it stands for, so that it is easy to point at from the
  // seat; the throttle's at the grip's capped end, the boost button's over the thumb.
  const climbIn = pick(zone, 'arwing-climb-in', [[0.3, 0.4, 0.5, ...GRAB]]);
  const climbOut = pick(zone, 'arwing-climb-out', [[0.25, 0.25, 0.3, ...HANDLE]]);
  const seatPick = pick(zone, 'arwing-seat-back', [
    [0.5, 0.86, 0.16, ...onBack(0, CHAIR.long / 2 + 0.06, 0.02)],
    [0.5, 0.1, CHAIR.deep, 0, CHAIR.pan, CHAIR.z],
  ]);
  const throttlePick = pick(lever, 'arwing-throttle', [[0.08, 0.12, 0.08, -0.06, 0.07, 0]]);
  const boostPick = pick(lever, 'arwing-boost', [[0.05, 0.04, 0.06, -0.03, 0.15, 0]]);
  const rollPick = pick(zone, 'arwing-roll', [[0.12, 0.07, 0.11, STICK.foot[0], STICK.foot[1] + STICK.tall + 0.01, STICK.foot[2] - 0.02]]);
  const triggerPick = pick(zone, 'arwing-trigger', [[0.08, 0.07, 0.06, STICK.foot[0], STICK.foot[1] + STICK.tall - 0.09, STICK.foot[2] + 0.045]]);
  const navPick = pick(zone, 'arwing-nav', [[0.09, 0.08, 0.09, NAV.at[0], lowerY(NAV.at[1]) + 0.04, NAV.at[1]]]);
  const seatPicks = [seatPick, throttlePick, boostPick, rollPick, triggerPick, navPick];

  // ---- light ----
  const key = new THREE.PointLight(KEY.color, KEY.power, KEY.reach, KEY.decay);
  key.position.set(...local(KEY.at));
  canopy.add(key);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, FILL.decay);
  fill.position.set(...FILL.at);
  zone.add(fill);
  const air = new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power);
  air.name = 'arwing-air';
  zone.add(air);

  return Object.assign(own, {
    zone, shell, backstop, panes, body, canopy, stick, trigger, lever, button, toggle, navLamp, navShown, lamps, lampsAt, strips, caution, bolts, swirl, amber, halo,
    climbIn, climbOut, seatPicks, key, fill, air,
    throttle: { pushedAt: -10, angle: THROTTLE.rest },
    now: 0, last: null, tick: -1, phase: null, homing: false, leaving: false, feet: null, climb: null,
  });
}

// A side handle's parts in its pivot's own coordinates, on side +1 (the left, the throttle) or -1:
// the stem up out of the slot, the grip reaching inboard, and its pink cap. [geometry, material, x,
// y, z] each.
function handleParts(side, mat) {
  const reach = 0.10;
  return [
    [new THREE.BoxGeometry(0.018, 0.12, 0.022), mat.grip, 0, 0.06, 0],
    [new THREE.CylinderGeometry(0.017, 0.017, reach, 10).rotateZ(Math.PI / 2), mat.grip, -side * reach / 2, 0.122, 0],
    [new THREE.CylinderGeometry(0.023, 0.021, 0.03, 12).rotateZ(Math.PI / 2), mat.pink, -side * (reach + 0.012), 0.122, 0],
  ];
}

///////////////
// Controls
///////////////

// Through a climb the head comes round to where the climb ends facing, over the same last part
// of it as the head comes level (cabin.js carry), so that the view turns rather than cuts there.
// `own.feet` is the owner's feet, which idle keeps; the turn is the shorter way round.
function turnHead(own, p, state, facing) {
  const feet = own?.feet;
  if (!feet) return;
  const count = state?.count ?? 1;
  if (!own.climb || own.climb.count !== count) own.climb = { count, from: feet.yaw };
  const way = Math.atan2(Math.sin(facing - own.climb.from), Math.cos(facing - own.climb.from));
  feet.yaw = own.climb.from + way * smooth(clamp((p - 0.6) / 0.4));
  if (p >= 1) {
    feet.yaw = facing;
    own.climb = null;
  }
}

export const controls = [
  {
    id: 'arwing-climb-in',
    part: 'arwing-climb-in',
    kind: 'ladder',
    act: 'go',
    label: 'Grab bar: climb over the rim into the seat',
    seconds: 2.8,
    // Over the left rim, above and behind the HUD glass, and down onto the seat pad, the head
    // coming level onto the windscreen over the last of the climb.
    to: { at: LANDING.seat, from: LANDING.over, facing: Math.PI, pitch: -0.05, seconds: 2.8, how: 'climb' },
    move: (p, own, state) => turnHead(own, p, state, Math.PI),
  },
  {
    id: 'arwing-seat',
    part: 'arwing-seat-back',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit and take the stick",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: LANDING.seat },
  },
  {
    id: 'arwing-throttle',
    part: 'arwing-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: boost out of the hangar',
    seconds: 0.4,
    // The push only gives: the rest of its throw, and the take-off boost, come with the lift.
    move: (p, own) => {
      if (!own?.throttle) return;
      own.throttle.pushedAt = own.now;
      own.throttle.angle = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * THROTTLE.give * (1 - (1 - p) ** 2);
      own.lever.rotation.x = own.throttle.angle;
    },
  },
  {
    id: 'arwing-boost',
    part: 'arwing-boost',
    kind: 'button',
    label: 'Boost',
    seconds: 0.3,
    // Fires once a press, and only on a full meter; otherwise the button blinks amber once. The
    // button goes in under the thumb either way.
    move: (p, own, state) => {
      if (own?.button) own.button.position.y = own.button.userData.rest - 0.005 * there(p);
      const count = state?.count ?? 1;
      if (motion.pressed === count) return;
      motion.pressed = count;
      fire(motion.now);
    },
  },
  {
    id: 'arwing-roll',
    part: 'arwing-roll',
    kind: 'switch',
    label: 'Barrel roll',
    // On the berth and in orbit the outside cannot be rolled: the stick, the HUD and the swirl
    // still roll.
    tip: () => (motion.phase === 'jump' ? 'Barrel roll' : 'Barrel roll: in flight'),
    seconds: 1.1,
    move: (p, own, state) => rollAt(p, state?.count ?? 1),
  },
  {
    id: 'arwing-fire',
    part: 'arwing-trigger',
    kind: 'button',
    label: 'Trigger: fire the twin lasers',
    seconds: LASERS.flight,
    // Fires once a press: a pair of bolts from the guns under the nose, meeting ahead on the HUD's
    // squares, which flash; each shot counts on the HUD's hits. The trigger draws back under the
    // finger.
    move: (p, own, state) => {
      if (own?.trigger) own.trigger.position.z = own.trigger.userData.rest - 0.008 * there(p);
      shoot(state?.count ?? 1, motion.now);
    },
  },
  {
    id: 'arwing-nav',
    part: 'arwing-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav: return to the hangar',
    seconds: 0.5,
    // The toggle flips forward; the readout says HANGAR and its lamp turns amber (idle).
    move: (p, own) => {
      if (!own?.toggle) return;
      own.toggle.rotation.x = -0.5 + 1.0 * smooth(p);
      if (p >= 1) own.homing = true;
    },
  },
  { id: 'arwing-status', part: 'arwing-status', kind: 'screen', act: 'sessions', label: 'Status: every session', seconds: 0.4 },
  {
    id: 'arwing-comm',
    part: 'arwing-comm',
    kind: 'switch',
    act: 'reply',
    label: 'Comm: answer the session',
    seconds: 0.4,
    move: (p, own) => hud.pressComm(own?.hud, p),
  },
  { id: 'arwing-radar', part: 'arwing-radar', kind: 'screen', act: 'scanner', label: 'Radar: look outside', seconds: 0.4 },
  {
    id: 'arwing-climb-out',
    part: 'arwing-climb-out',
    kind: 'ladder',
    act: 'go',
    label: 'Canopy rail: climb out onto the platform',
    seconds: 3.2,
    // The canopy pops open as the climb starts (kit.js leave), and the owner comes up over the
    // rim and out onto the sill pad, facing the gate.
    to: { at: LANDING.sill, from: LANDING.over, facing: -Math.PI / 2, seconds: 3.2, how: 'climb' },
    move: (p, own, state) => {
      leave(p);
      if (own) own.leaving = motion.leaving;
      turnHead(own, p, state, -Math.PI / 2);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const WARM = new THREE.Color(KEY.color);
const FLIGHT = new THREE.Color('#C9B8FF');
const FLASH = new THREE.Color('#FFE2B0');
const ALARM = new THREE.Color('#FF5A4A');
const SKY = new THREE.Color(AIR.sky);
const GROUND = new THREE.Color(AIR.ground);
const sky = new THREE.Color();
const blink = new THREE.Color();
const FLYING = ['lift', 'jump', 'vortex', 'drop', 'land'];
const meet = new THREE.Vector3();
const spin = new THREE.Quaternion();
const FORWARD = new THREE.Vector3(0, 0, 1);

// kit.js track has already brought `motion` up to date this frame (arwing.js idle): the canopy's
// rule (down 0.6 s after the feet are on the seat pad, down in every phase but docked, up 0.7 s
// into the climb out, open whenever the feet are out of the cockpit), the boost's meter and push,
// the lasers' last shot, and the take-off boost as the lift starts. This turns the room's canopy
// with the hull's, and plays the rest.
export function idle(t, own, drive = {}) {
  if (!own?.body) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.now = t;
  own.feet = drive.feet ?? null;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const docked = phase === 'docked';
  const flying = FLYING.includes(phase);
  const away = phase !== 'docked' && phase !== 'lift' && phase !== 'land';
  if (docked && own.phase !== null && own.phase !== 'docked') own.homing = false;

  // Which climb is offered where; the seat's controls only in the seat.
  const seated = (drive.feet?.y ?? DECK) < CANOPY.pad;
  own.climbIn.visible = !seated && docked;
  own.climbOut.visible = seated && docked;
  for (const item of own.seatPicks) item.visible = seated;

  // The room's canopy at the hull's turn; and the windows: the sphere round the eye while the
  // canopy is anything but down, the canopy's own glass once it is down, with the dark backstop
  // behind it.
  own.canopy.rotation.x = canopyTurn();
  const down = motion.shut >= 0.999 && opened() <= 0.001;
  own.shell.visible = !down;
  own.backstop.visible = down;
  for (const pane of own.panes) pane.visible = down;

  // The lasers' bolts: out from the guns to where they meet, over LASERS.flight seconds; drawn
  // only once well ahead of the eye.
  const shot = t - motion.firedAt;
  const bolting = shot >= 0 && shot < LASERS.flight;
  for (const bolt of own.bolts) {
    if (!bolting) {
      bolt.visible = false;
      continue;
    }
    const k = shot / LASERS.flight;
    const from = bolt.userData.from;
    meet.set(...BOLT.meet);
    bolt.position.copy(from).lerp(meet, k);
    bolt.lookAt(meet);
    bolt.position.z += own.body.position.z;
    bolt.visible = bolt.position.z - HELM.eye[2] > BOLT.seen;
  }

  // The barrel roll's swirl: in over the first part of the roll, out over the last, turning with it.
  const into = Math.sin(Math.PI * clamp(Math.abs(motion.roll) / TAU));
  own.swirl.visible = into > 0.01;
  own.swirl.material.opacity = 0.85 * into;
  own.swirl.quaternion.copy(own.swirl.userData.turn).multiply(spin.setFromAxisAngle(FORWARD, -motion.roll * SWIRL.turns));

  // The boost's shove: the cockpit lurches forward round the eye and springs back.
  const since = t - motion.boostAt;
  let shove = 0;
  if (since >= 0 && since < SHOVE.rise) shove = smooth(since / SHOVE.rise);
  else if (since >= SHOVE.rise) shove = 1 - smooth((since - SHOVE.rise) / SHOVE.back);
  own.body.position.z = SHOVE.far * shove;

  // The stick rocks a little, more in flight, and leans and twists through a barrel roll.
  const rock = flying || away ? 1 : 0.35;
  const way = Math.sign(motion.roll);
  own.stick.rotation.set(0.03 * rock * Math.sin(t * 0.9) + 0.05 * motion.boost, 0.25 * way * into, 0.04 * rock * Math.sin(t * 0.63 + 1) + 0.3 * way * into);

  // The throttle: given while the push holds, thrown through the lift, open in the run, eased back
  // in orbit, closed on the berth; full while a boost pushes.
  const th = own.throttle;
  if (t - th.pushedAt > 0.4 || !docked) {
    let want = 0;
    if (phase === 'lift') want = THROTTLE.give + (1 - THROTTLE.give) * flight;
    else if (phase === 'jump' || phase === 'vortex') want = 0.8;
    else if (phase === 'drop' || phase === 'land') want = 0.4 + 0.4 * flight;
    else if (phase === 'orbit') want = 0.45;
    else if (t - th.pushedAt < 4) want = THROTTLE.give;
    want = Math.max(want, motion.boost);
    const target = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * want;
    th.angle += (target - th.angle) * Math.min(1, dt * 5);
    own.lever.rotation.x = th.angle;
  }
  // The boost button: blue, amber for a moment when pressed on a meter not full.
  const denied = t - motion.denied >= 0 && t - motion.denied < 0.45;
  own.button.material.color.set(denied ? PAL.amber : motion.meter < 1 ? '#2C5C86' : PAL.blue);

  // The lamp row blinks, quicker in flight and red while a session waits on the owner.
  const alarm = !!drive.cloister;
  const tick = Math.floor(t * (alarm ? 6 : flying ? 4 : 1.4));
  if (tick !== own.tick || phase !== own.phase) {
    own.tick = tick;
    own.lampsAt.forEach((lamp, k) => {
      if (!lamp.blinks) return;
      const on = hash(k * 29 + tick) > 0.3;
      blink.set(on ? (alarm && k % 3 === 0 ? '#FF2A1A' : lamp.on) : '#16202A');
      own.lamps.setColorAt(k, blink);
    });
    own.lamps.instanceColor.needsUpdate = true;
  }
  // The master caution lamp and the coaming's strip flash red and amber while a session waits.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF4A3A' : alarm ? '#5A120C' : '#3A0E0A');
  const stripColor = !alarm ? '#1E4A4A' : flash ? '#FF4B3E' : (t * 2.4) % 2 < 1 ? '#5A1A10' : '#6A4A10';
  for (const s of own.strips) s.material.color.set(stripColor);

  // The nav toggle's lamp and readout.
  own.navLamp.material.color.set(own.homing ? PAL.amber : phase === 'orbit' ? '#5BF08A' : '#2A3A2E');
  const words = own.homing ? 'HANGAR' : PHASE[phase] ?? 'DOCKED';
  hud.repaint(own.navShown, `${words}|${own.homing}`, drawNav, { words, homing: own.homing });
  if (phase !== own.phase && !own.homing && docked) own.toggle.rotation.x = -0.5;
  own.phase = phase;

  // Light: the amber key over the seat, cooler in flight, flaring with a boost and red under the
  // cloister; the fill brighter with a boost; the air the hangar's tone on the berth and the
  // system's sun in orbit.
  own.key.color.copy(WARM).lerp(FLIGHT, 0.35 * clamp(flying ? flight : away ? 1 : 0));
  if (since >= 0 && since < 0.1) own.key.color.lerp(FLASH, 0.6);
  if (flash) own.key.color.lerp(ALARM, 0.5);
  own.fill.intensity = FILL.power * (1 + 0.4 * motion.boost);
  const outside = phase === 'orbit' && drive.sky ? 1 : 0;
  own.air.color.copy(SKY);
  if (outside) own.air.color.lerp(sky.set(drive.sky), 0.55);
  own.air.groundColor.copy(GROUND);
  own.air.intensity = AIR.power * (away ? 0.75 : 1);

  // The HUD and the screens.
  hud.idle(t, own.hud, drive);
}

///////////////
// From outside
///////////////

// From outside, as the canopy lifts: the cockpit's well, dark, so the open canopy shows a cockpit
// and not the hollow of the pod (it lies just outside the room's own tub, which covers it from the
// seat); the amber spill of its lamp over the open sill; and the work lamp on the platform's head,
// on its post at the stair's top, which brightens with it.
export function cockpit(g, m, parts = {}) {
  const dark = std(PAL.charcoal, { rough: 0.85 });
  const well = batch();
  const long = TUB.fore - TUB.aft + 0.02;
  const zMid = (TUB.fore + TUB.aft) / 2;
  well.add(new THREE.BoxGeometry(2 * TUB.wall + 0.03, 0.02, long), dark, 0, TUB.floor - 0.04, zMid);
  for (const side of [-1, 1]) well.add(new THREE.BoxGeometry(0.01, TUB.top - TUB.floor, long), dark, side * (TUB.wall + 0.017), (TUB.top + TUB.floor) / 2, zMid);
  well.add(new THREE.BoxGeometry(2 * TUB.wall, TUB.top - TUB.floor, 0.01), dark, 0, (TUB.top + TUB.floor) / 2, TUB.aft - 0.04);
  well.add(new THREE.BoxGeometry(2 * TUB.wall, TUB.top - TUB.floor, 0.01), dark, 0, (TUB.top + TUB.floor) / 2, TUB.fore + 0.04);
  const back = new THREE.Vector3(0, ...CHAIR.foot).addScaledVector(new THREE.Vector3(0, Math.cos(CHAIR.lean), -Math.sin(CHAIR.lean)), CHAIR.long / 2 + 0.1).addScaledVector(new THREE.Vector3(0, Math.sin(CHAIR.lean), Math.cos(CHAIR.lean)), -0.06);
  well.add(new THREE.BoxGeometry(0.50, CHAIR.long + 0.2, 0.03), dark, 0, back.y, back.z, 0, -CHAIR.lean);
  well.add(new THREE.BoxGeometry(0.34, 0.06, 0.38), dark, 0, TUB.floor + 0.04, CHAIR.z);
  well.done(g, false);
  const spill = glow(g, PAL.amberLamp, 1.6, 0, 3.1, -0.6, 0);
  const head = [STAND.outer, DECK + STAND.rail + 0.06, STAND.z1];
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.08), std(PAL.stand, { rough: 0.6, metal: 0.3 }));
  housing.position.set(...head);
  g.add(housing);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.045), basic('#D8E8FF', { fog: false }));
  lens.position.set(head[0] - 0.051, head[1], head[2]);
  lens.rotation.y = -Math.PI / 2;
  g.add(lens);
  const beam = glow(g, '#CFE4FF', 0.6, head[0] - 0.1, head[1], head[2], 0.3);
  spill.onBeforeRender = () => {
    const open = parts?.canopy ? opened() : 0;
    spill.material.opacity = 0.3 * open;
    beam.material.opacity = 0.3 + 0.4 * open;
  };
  return { spill, lens, beam };
}
