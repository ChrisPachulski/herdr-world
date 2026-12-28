// The pod on the bridge's roof: the flight deck under the glass canopy and the aft station behind it.
//
// The flight deck: one bubble of glass from the sills up and over (Bell H-13J, frames 25 and 26),
// framed by four thin bows with no centre post forward, the seat being on the middle line, a black glare shield over
// the panel. The pilot's seat stands alone on the middle line, blue covers, a five-point harness in
// yellow and red, a headrest and side rails (frames 25, 29, 32). Across the nose the panel with
// three square displays (frame 29): nav on the left, the sessions in the middle, the drives on the
// right; no yoke across it. Between the knees the pedestal of round dials and the centre stick
// (frames 25, 26), the pedals under the panel, the throttle quadrant at the right hand and the lift
// lever, collective-style, at the left. Over the pilot's head the overhead console of guarded
// toggles with red and green flags (frame 30), with the switch for the lamps below decks. On the
// sills the side consoles: toggles, breakers, dials, two comm boxes (frame 32). Beside the seat to
// port the floor hatch, its lid standing open aft, its padded coaming and yellow grab handle, the
// ladder's rungs seen below (frame 22). Two round windows each side.
//
// The aft station (frame 31): the window looking aft over the bridge and the drives, the desk under
// it with a hand controller, the CCTV monitor that shows the camera on the pod's roof, the panel
// between the window and the door; the lockers each side with labelled doors (frame 36); the
// fold-down jump seat on the starboard wall; the door out onto the bridge-top walkway, shut, its
// window the second of the aft windows. The walls are light panels with blue hook-and-loop squares,
// the carpet blue, the consoles grey.
//
// The throttles advance with the burn's kick and the drive gauges rise with it; the lift lever
// rises while the keels' nozzles blow; the burn washes the pod through the dome lamp.
//
// Everything is in the room's coordinates (plan.js), which are the hull's. Every static part is
// gathered into one heap for each shared material (kit.surfaces), which twinhull.js joins zone by
// zone; the painted faces share one canvas. What a painted face shows as standing off it (toggles,
// gauges' bezels, breakers, keys, lit buttons) is built there too, from the same drawing (fittings).
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, relief, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, HELM, JUMP, POD, POD_CEIL, ROOF, CANOPY, PODHULL, podAt } from './plan.js';
import { bin, quad, block, cube, rod, pipe, disc, plate, mesh, hitBox, surfaces, fill, gate, unit, hash, clamp, ease, COLOURS, LAMPS, FACE, STATE, WORD, EMPTY, ranked, sessionKey, blink } from './kit.js';
import { stage, shine, SECONDS } from './burn.js';

export const AREAS = ALL.cockpit;
export const DOORWAYS = WAYS.cockpit;

const PI = Math.PI;
const TAU = PI * 2;

///////////////
// Small geometry
///////////////

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];

// A flat face on a plane: `o` its origin, `r` the viewer's right along it, `up` up it, `n` toward the
// viewer. at(u, v, off) is the point u right, v up and off out from the origin.
function face(o, r, up) {
  const n = unit(cross(r, up));
  return { o, r: unit(r), up: unit(up), n, at: (u, v, off = 0) => add(add(add(o, unit(r), u), unit(up), v), n, off) };
}

// One flat piece through four corners given as the viewer sees them (lower left, lower right, upper
// right, upper left), facing the viewer.
function card(into, corners, uvs) {
  quad(into, corners, cross(sub(corners[1], corners[0]), sub(corners[3], corners[0])), uvs);
}

// What `draw` puts in a heap, added to `into` with its normals running on from face to face wherever
// two turn less than `crease` radians, so a curve cut into flats is lit as one curve.
function eased(into, draw, crease = 0.8) {
  const part = bin();
  draw(part);
  const { normal } = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(part.position, 3)), crease).attributes;
  for (const v of part.position) into.position.push(v);
  for (const v of normal.array) into.normal.push(v);
  for (const v of part.uv) into.uv.push(v);
}

// A cushion, a case, a knob: a box about `c` along its three axes, its edges and corners rounded to `r`.
const SQUARE = [X, Y, Z];
function soft(into, c, axes, half, r, steps = 2) {
  const dirs = axes.map(unit);
  const { position, normal } = roundedBox(2 * half[0], 2 * half[1], 2 * half[2], Math.min(r, 0.98 * Math.min(...half)), steps).attributes;
  const turned = (a, i) => add(add(add([0, 0, 0], dirs[0], a[i]), dirs[1], a[i + 1]), dirs[2], a[i + 2]);
  const order = dot(cross(dirs[0], dirs[1]), dirs[2]) < 0 ? [0, 6, 3] : [0, 3, 6];
  for (let i = 0; i < position.array.length; i += 9) for (const k of order) {
    into.position.push(...add(c, turned(position.array, i + k)));
    into.normal.push(...turned(normal.array, i + k));
    into.uv.push(0.5, 0.5);
  }
}
// The same, square to the room: `w` by `h` by `d` about [x, y, z].
const softCube = (into, w, h, d, x, y, z, r, steps) => soft(into, [x, y, z], SQUARE, [w / 2, h / 2, d / 2], r, steps);

// A moulding round a closed path of [u, v] on a face: its `profile` runs from the path outward, as
// [how far out, how far off the face] pairs.
function moulding(into, F, path, profile, crease = 0.95) {
  const n = path.length;
  const area = path.reduce((sum, [u, v], i) => sum + u * path[(i + 1) % n][1] - path[(i + 1) % n][0] * v, 0);
  const edge = path.map(([u, v], i) => {
    const [a, b] = path[(i + 1) % n];
    const long = Math.hypot(a - u, b - v) || 1;
    return [((b - v) / long) * Math.sign(area), (-(a - u) / long) * Math.sign(area)];
  });
  const out = edge.map((e, i) => {
    const d = edge[(i + n - 1) % n];
    const k = Math.max(0.5, 1 + d[0] * e[0] + d[1] * e[1]);
    return [(d[0] + e[0]) / k, (d[1] + e[1]) / k];
  });
  const at = (i, [far, off]) => F.at(path[i][0] + out[i][0] * far, path[i][1] + out[i][1] * far, off);
  eased(into, (heap) => {
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const away = add(add([0, 0, 0], F.r, edge[i][0]), F.up, edge[i][1]);
      for (let k = 0; k < profile.length - 1; k += 1) {
        const [p, q] = [profile[k], profile[k + 1]];
        quad(heap, [at(i, p), at(j, p), at(j, q), at(i, q)], add(add([0, 0, 0], away, p[1] - q[1]), F.n, q[0] - p[0]));
      }
    }
  }, crease);
}
// A half-round profile for one, `w` wide and `h` high.
const halfRound = (w, h) => [[0, 0], [0, h * 0.5], [w * 0.08, h * 0.82], [w * 0.28, h], [w * 0.72, h], [w * 0.92, h * 0.82], [w, h * 0.5], [w, 0]];
const lowRound = (w, h) => [[0, 0], [w * 0.1, h * 0.8], [w * 0.5, h], [w * 0.9, h * 0.6], [w, 0]];
const circle = (r, sides = 16) => Array.from({ length: sides }, (_, i) => [r * Math.cos((i / sides) * TAU), r * Math.sin((i / sides) * TAU)]);

// A round rod tapering from radius r0 at a to r1 at b, closed at b: a knob, a boot, a nozzle.
function cone(into, a, b, r0, r1, least = 8) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, X) : cross(axis, Y));
  const up = cross(side, axis);
  const most = Math.max(r0, r1);
  const sides = Math.max(least, most >= 0.04 ? 20 : most >= 0.015 ? 14 : least);
  const slope = (r0 - r1) / (Math.hypot(...sub(b, a)) || 1);
  const ring = Array.from({ length: sides + 1 }, (_, i) => [0, 1, 2].map((d) => Math.cos((i / sides) * TAU) * side[d] + Math.sin((i / sides) * TAU) * up[d]));
  for (let k = 0; k < sides; k += 1) {
    const [p, q] = [ring[k], ring[k + 1]];
    const [n, m] = [p, q].map((v) => unit(add(v, axis, slope)));
    quad(into, [add(a, p, r0), add(b, p, r1), add(b, q, r1), add(a, q, r0)], add(p, q), undefined, [n, n, m, m]);
  }
  if (r1 > 0.002) disc(into, b, axis, r1, sides - (sides % 2));
}

// A tube along a run of points, its two ends closed and rounded.
function closed(into, points, radius) {
  pipe(into, points, radius);
  const n = points.length - 1;
  for (const [end, before] of [[points[0], points[1]], [points[n], points[n - 1]]]) cone(into, end, add(end, unit(sub(end, before)), radius * 0.5), radius, radius * 0.6, 12);
}

// A flat strap from a to b, `wide` across, lying on a surface facing `n`.
function strap(into, a, b, wide, n, thick = 0.006) {
  const along = unit(sub(b, a));
  const across = unit(cross(n, along));
  block(into, mid(a, b), [along, across, cross(along, across)], [Math.hypot(...sub(b, a)) / 2, wide / 2, thick / 2]);
}

// A flat shape with holes in a plane square to z, facing +z (facing 1) or -z: a bulkhead, a door.
// `outline` and each hole are lists of [x, y].
function slab(into, outline, holes, z, facing = 1) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[2] * facing >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// A rounded rectangle from x0 to x1 and y0 to y1 as a list of points, corners of radius r.
function rounded(x0, x1, y0, y1, r, steps = 4) {
  const points = [];
  const corners = [[x1 - r, y0 + r, -PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, PI / 2], [x0 + r, y0 + r, PI]];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= steps; i += 1) {
    const a = a0 + (i / steps) * (PI / 2);
    points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return points;
}

///////////////
// The pod's inside
///////////////

// The pod's walls are lined LINING in from its skin (plan.js's superellipse); the canopy's glass is
// GLASS in, its frames BOW in, just inside the glass. The ceiling aft of the canopy is held to
// POD_CEIL. SPLIT is where the aft station ends and the flight deck begins.
const E = 2 / (1 + PODHULL.round * 3);
const LINING = 0.14;
const GLASS = 0.1;
const BOW = 0.115;
const AFT = LAYOUT.aftWall;
const SPLIT = 1.25;
const SILL = CANOPY.sill;

// A point of the lining at z, `a` of the way round from the port floor edge (0) over the top (0.5)
// to the starboard floor edge (1), `inset` in from the skin.
function skin(z, a, inset = LINING) {
  const { half, top } = podAt(z);
  const t = PI * a;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const h = Math.max(0.02, half - inset);
  const up = Math.max(0.05, top - inset - ROOF);
  const y = ROOF + up * Math.abs(s) ** E;
  return [h * Math.sign(c) * Math.abs(c) ** E, z < CANOPY.aft + 1e-6 && inset >= LINING ? Math.min(POD_CEIL, y) : y, z];
}
// Half the pod across at z and height y, to `inset` in from the skin.
function wallX(z, y, inset = LINING) {
  const { half, top } = podAt(z);
  const h = Math.max(0.02, half - inset);
  const up = Math.max(0.05, top - inset - ROOF);
  const r = clamp((y - ROOF) / up);
  return h * Math.max(0, 1 - r ** (2 / E)) ** (E / 2);
}
// How far round (port side, 0 to 0.5) the lining at z stands y high.
function aAt(z, y, inset = LINING) {
  let [lo, hi] = [0, 0.5];
  if (skin(z, hi, inset)[1] <= y) return 0.5;
  for (let i = 0; i < 30; i += 1) {
    const m = (lo + hi) / 2;
    if (skin(z, m, inset)[1] < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
// The lining's section at z from a0 to a1, with the distance round it to each point.
function section(z, a0 = 0, a1 = 1, inset = LINING, n = 160) {
  const points = [];
  const s = [0];
  for (let i = 0; i <= n; i += 1) {
    points.push(skin(z, a0 + ((a1 - a0) * i) / n, inset));
    if (i) s.push(s[i - 1] + Math.hypot(...sub(points[i], points[i - 1])));
  }
  return { points, s, length: s[n] };
}
// The point `d` round a section.
function along(sec, d) {
  const { points, s } = sec;
  if (d <= 0) return points[0];
  if (d >= sec.length) return points[points.length - 1];
  let [lo, hi] = [0, s.length - 1];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (s[m] < d) lo = m;
    else hi = m;
  }
  const k = (d - s[lo]) / (s[hi] - s[lo] || 1);
  return add(points[lo], sub(points[hi], points[lo]), k);
}
// A point of the lining `d` round from the port floor edge at z, and the way into the room there.
function wallAt(z, d) {
  const here = section(z);
  const p = along(here, d);
  const ds = sub(along(here, d + 0.01), along(here, d - 0.01));
  const dz = sub(along(section(z + 0.01), d), along(section(z - 0.01), d));
  let n = unit(cross(dz, ds));
  if (n[0] * -p[0] + n[1] * -(p[1] - (POD + 0.6)) < 0) n = n.map((v) => -v);
  return { p, n };
}
// Facing into the room from a point of the lining.
const inward = (p) => [-p[0], -(p[1] - (POD + 0.6)), 0];

// The round windows each side (design.md section 4, item 5): at z, y high on the wall, r across;
// `d` is how far round the lining from the port floor edge each one's middle is.
const PORTS = [1.4, 0.2].flatMap((z) => [1, -1].map((side) => ({ z, side, y: POD + 1.0, r: 0.22 })));
for (const port of PORTS) {
  const sec = section(port.z);
  const up = section(port.z, 0, aAt(port.z, port.y)).length;
  port.d = port.side > 0 ? up : sec.length - up;
}
// The window aft over the bridge and the drives, and the door with its window (the other aft
// window, moved into the door: at x -0.55 it would cut the door's leaf in two).
const AFT_WINDOW = { x: [0.3, 0.8], y: [POD + 0.6, POD + 1.1] };
const DOOR = { x: [LAYOUT.aftDoor.x - LAYOUT.aftDoor.half, LAYOUT.aftDoor.x + LAYOUT.aftDoor.half], high: LAYOUT.aftDoor.high };
const DOOR_WINDOW = { x: [LAYOUT.aftDoor.x - 0.2, LAYOUT.aftDoor.x + 0.2], y: [POD + 0.6, POD + 1.1] };
// The door's outline: up its inboard edge, across under the curve of the ceiling, down its outboard edge.
function doorOutline(inset = 0) {
  const [x0, x1] = [DOOR.x[0] + inset, DOOR.x[1] - inset];
  const points = [[x1, POD]];
  for (let i = 0; i <= 16; i += 1) {
    const x = x1 + ((x0 - x1) * i) / 16;
    let y = POD + DOOR.high - inset;
    for (let k = 0; k < 300 && wallX(AFT, y) < Math.abs(x) + 0.07 + inset; k += 1) y -= 0.002;
    points.push([x, y]);
  }
  points.push([x0, POD]);
  return points;
}

///////////////
// Where each fitting goes
///////////////

// The panel across the nose: its face leaning back from FOOT to HEAD ([y, z] each); the glare
// shield's top over it, and its lip.
const PANEL = { half: LAYOUT.panel.half[0], foot: [POD + 0.4, 4.44], head: [LAYOUT.panel.top - 0.02, 4.56], shield: LAYOUT.panel.top + 0.02, lip: 4.4 };
// The hood over the displays: from the lip to `fore`, `lip` half wide at the lip and `edge` at its forward edge.
const HOOD = { fore: 4.78, lip: 0.72, edge: 0.6 };
// The panel's two ends: `wide` across each, cut down to `top` of the face's height.
const END = { wide: 0.08, top: 0.72 };
const DASH = face([0, PANEL.foot[0], PANEL.foot[1]], [-1, 0, 0], [0, PANEL.head[0] - PANEL.foot[0], PANEL.head[1] - PANEL.foot[1]]);
const DASH_LONG = Math.hypot(PANEL.head[0] - PANEL.foot[0], PANEL.head[1] - PANEL.foot[1]);
// The three displays on it, by how far across from the middle toward the pilot's right: nav on
// the left, the sessions in the middle, the drives on the right; and how far up the face.
const SCREENS = { side: 0.3, v: 0.33, nav: -0.55, sessions: 0, drives: 0.55, small: 0.2, strip: 0.87, planV: 0.37, attV: 0.14 };
// The pedestal between the knees, its face leaning toward the pilot.
const PEDESTAL = { at: LAYOUT.pedestal.at, half: [LAYOUT.pedestal.half[0] - 0.01, 0.27, LAYOUT.pedestal.half[1] - 0.03], lean: [0, 0.48, 0.14] };
// The pilot's seat: its pan, its back leaning back LEAN.
const SEAT = { cover: '#3F6DB5', pan: POD + 0.47, front: 3.96, back: 3.46, half: 0.24, lean: 0.21 };
// The throttle quadrant at the right hand: its head, the levers' pivot ([y, z]), their swing.
const QUADRANT = { x: [-0.66, -0.46], z: [3.68, 4.06], top: POD + 0.72, pivot: [POD + 0.66, 3.87], levers: [-0.6, -0.52], back: -0.55, fore: 0.5 };
// The lift lever at the left hand: its pivot beside the seat, its grip at rest just under LAYOUT.lift.
const COLLECTIVE = { pivot: [0.37, POD + 0.27, 3.4], grip: [LAYOUT.lift[0], LAYOUT.lift[1] - 0.08, LAYOUT.lift[2]], swing: 0.26 };
// The overhead console, its rows of toggles and the cabin lamps' switch.
const OVER = { at: LAYOUT.overhead.at, y: LAYOUT.overhead.y, half: [0.34, 0.28], thick: 0.09 };
const OVER_ROWS = [3.37, 3.5, 3.63];
const OVER_COLS = [0.24, 0.16, 0.08, 0, -0.08, -0.16, -0.24];
const LIGHTS_SWITCH = [-0.22, 3.765];
// The side consoles along the sills.
const SIDE = { z: [2.6, 4.25], deep: 0.3, low: POD + 0.4 };
const sideX = (z) => wallX(z, SILL - 0.05);
// The floor hatch beside the seat, its lid standing open aft (radians from shut).
const HATCH = { at: LAYOUT.hatch.at, half: LAYOUT.hatch.half, rim: 0.07, open: 1.78 };
// The aft station: its desk, the monitor, the lockers.
const DESK = { at: LAYOUT.aftDesk.at, half: LAYOUT.aftDesk.half, front: POD + 0.49, back: POD + 0.55 };
const MONITOR = { at: LAYOUT.aftScreen, screen: [0.34, 0.26], bezel: [0.46, 0.38] };
const LOCKER = { z: [-1.45, -0.05], high: 1.24, face: 1.04, cols: 3, rows: 4 };

// The pod's two lamps: the dome lamp over the aft station and the instruments' glow.
const DOME = { at: LAYOUT.podLamps[0], power: 2.6, reach: 7.5, decay: 1.3 };
const GLOW = { at: LAYOUT.podLamps[1], power: 0.9, reach: 3.2, decay: 1.6 };

///////////////
// The painted faces
///////////////

// Every face painted on one canvas: its place on it, in pixels, by name.
const SPOTS = {};
const PAINTS = [];
let SHEET = [2048, 0];
function spot(name, w, h, ppm, draw) {
  PAINTS.push({ name, px: [Math.round(w * ppm), Math.round(h * ppm)], ppm, draw });
}
// The uvs of a spot, or of part of it (fractions of it, from its lower left).
function uvOf(name, f = [0, 0, 1, 1]) {
  const [x, y, w, h] = SPOTS[name];
  const [W, H] = SHEET;
  const u = (k) => (x + w * k) / W;
  const v = (k) => 1 - (y + h * (1 - k)) / H;
  return [[u(f[0]), v(f[1])], [u(f[2]), v(f[1])], [u(f[2]), v(f[3])], [u(f[0]), v(f[3])]];
}
// The spot mapped onto four corners (lower left, lower right, upper right, upper left).
const painted = (into, name, corners, f) => card(into, corners, uvOf(name, f));
// The spot mapped onto part of a flat face: u0 to u1 across and v0 to v1 up, `off` out.
const plateOn = (into, name, F, u0, v0, u1, v1, off = 0.002) => painted(into, name, [F.at(u0, v0, off), F.at(u1, v0, off), F.at(u1, v1, off), F.at(u0, v1, off)]);

// What glows on the faces, gathered as they are painted and painted again onto the glow canvas.
let GLOWS = null;
let ORIGIN = [0, 0];

// What a face's drawing shows as standing off it, gathered by drawing it with a pen that marks
// nothing: { kind, x, y, r or w and h } in its pixels.
let FITTED = null;
let PLAIN = false;
const FITTINGS = new Map();
const NO_PEN = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true });
function fittings(name) {
  if (!FITTINGS.has(name)) {
    const { px, ppm, draw } = PAINTS.find((paint) => paint.name === name);
    FITTED = [];
    draw(NO_PEN, px[0], px[1], ppm);
    FITTINGS.set(name, FITTED.map((it) => ({ ...it, u: it.x / px[0], v: 1 - it.y / px[1], ppm, px })));
    FITTED = null;
  }
  return FITTINGS.get(name);
}

// A painted face with its fittings: the spot `name`, or the part `f` of it, on four corners (lower
// left, lower right, upper right, upper left), `rim` metres of it left off all round where the body
// under it is rounded away.
function faced(heaps, name, given, f = [0, 0, 1, 1], rim = 0) {
  const on = (corners, s, t) => {
    const [low, high] = [add(corners[0], sub(corners[1], corners[0]), s), add(corners[3], sub(corners[2], corners[3]), s)];
    return add(low, sub(high, low), t);
  };
  const a = rim / Math.hypot(...sub(given[1], given[0]));
  const b = rim / Math.hypot(...sub(given[3], given[0]));
  const corners = [on(given, a, b), on(given, 1 - a, b), on(given, 1 - a, 1 - b), on(given, a, 1 - b)];
  const part = [f[0] + (f[2] - f[0]) * a, f[1] + (f[3] - f[1]) * b, f[2] - (f[2] - f[0]) * a, f[3] - (f[3] - f[1]) * b];
  painted(heaps.atlas, name, corners, part);
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[3], corners[0])));
  const r = unit(sub(corners[1], corners[0]));
  for (const it of fittings(name)) {
    const [s, t] = [(it.u - part[0]) / (part[2] - part[0]), (it.v - part[1]) / (part[3] - part[1])];
    if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
    const F = face(on(corners, s, t), r, cross(n, r));
    const size = (it.r ?? 0) / it.ppm;
    if (it.kind === 'toggle') {
      cone(heaps.dark, F.o, F.at(0, 0, size * 0.35), size * 0.5, size * 0.4, 8);
      cone(heaps.steel, F.at(0, 0, size * 0.3), F.at(0, size * (it.up ? 0.95 : -0.95), size * 1.15), size * 0.13, size * 0.22, 8);
      if (it.guard) for (const side of [-1, 1]) block(heaps.steel, F.at(side * size * 0.8, 0, size * 0.22), [F.r, F.up, F.n], [size * 0.12, size * 0.8, size * 0.22], ['-w']);
    } else if (it.kind === 'dial') moulding(heaps.kick, F, circle(size * 0.98), lowRound(size * 0.24, size * 0.26));
    else if (it.kind === 'breaker') cone(heaps.dark, F.o, F.at(0, 0, size * 1.3), size * 0.8, size * 0.66, 8);
    else {
      const [w, h] = [it.w / it.ppm / 2, it.h / it.ppm / 2];
      if (it.kind === 'screen') moulding(heaps.kick, F, rounded(-w, w, -h, h, 0.004, 2), lowRound(0.009, 0.006));
      else {
        // A key or a lit button: its cap stood up off the face on sloping sides, its painted top on it.
        const high = Math.min(0.006, Math.min(w, h) * 0.8);
        const ring = (k, off) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => F.at(i * (w - k), j * (h - k), off));
        const rings = [ring(-0.0012, 0), ring(0, high * 0.75), ring(high * 0.25, high)];
        for (const [low, top] of [[rings[0], rings[1]], [rings[1], rings[2]]]) for (let i = 0; i < 4; i += 1) {
          const j = (i + 1) % 4;
          quad(heaps.dark, [low[i], low[j], top[j], top[i]], add(sub(mid(top[i], top[j]), F.o), F.n, 0.002));
        }
        const [uw, vh] = [it.w / it.px[0] / 2, it.h / it.px[1] / 2];
        painted(heaps.atlas, name, rings[2], [it.u - uw, it.v - vh, it.u + uw, it.v + vh]);
      }
    }
  }
}

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}
// A panel's ground: its tone, a darker edge, a screw at each corner, a few scuffs.
function ground(pen, x, y, w, h, tone, seed = 0) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = tone;
  pen.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
  pen.fillStyle = 'rgba(255, 255, 255, 0.08)';
  pen.fillRect(x + 1.5, y + 1.5, w - 3, 2);
  const r = Math.max(1.2, Math.min(w, h) * 0.018);
  pen.fillStyle = 'rgba(20, 22, 24, 0.7)';
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    pen.beginPath();
    pen.arc(x + 4 + fx * (w - 8), y + 4 + fy * (h - 8), r, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = 'rgba(30, 30, 30, 0.07)';
    pen.fillRect(x + w * hash(seed + i * 3), y + h * hash(seed + i * 7 + 1), 2 + 8 * hash(seed + i), 1);
  }
}
// A blue hook-and-loop square.
function velcro(pen, x, y, s) {
  pen.fillStyle = COLOURS.velcro;
  pen.fillRect(x, y, s, s);
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let i = 1; i < 4; i += 1) pen.fillRect(x, y + (s * i) / 4, s, 0.6);
}
// Small lettering (left off the drawing the relief is taken from: ink has no height), fitted to `wide` pixels when given.
function label(pen, words, x, y, size, colour = '#F2F2EE', align = 'center', wide = 0) {
  if (PLAIN) return;
  const font = wide ? fitFont(pen, words, wide, size, FACE, 700, 0) : `700 ${size}px ${FACE}`;
  text(pen, words, x, y, { font, color: colour, align, base: 'middle' });
}
// A lamp that glows: painted, and kept for the glow canvas.
function lamp(pen, x, y, r, colour, square = false) {
  if (square) FITTED?.push({ kind: 'button', x, y, w: 2 * r, h: 2 * r });
  pen.fillStyle = colour;
  if (square) pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  else {
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
  GLOWS?.push([x + ORIGIN[0], y + ORIGIN[1], r, colour, square]);
}
// A round gauge: bezel, black face, ticks, a needle at `k` (0 to 1) round its scale, its name.
function dial(pen, x, y, r, k = 0.4, colour = '#F4F4EE', words = '') {
  FITTED?.push({ kind: 'dial', x, y, r });
  pen.fillStyle = '#5A5E62';
  pen.beginPath();
  pen.arc(x, y, r * 1.18, 0, TAU);
  pen.fill();
  pen.fillStyle = '#0B0C0E';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = colour;
  pen.lineWidth = Math.max(0.8, r * 0.06);
  for (let i = 0; i <= 10; i += 1) {
    const a = PI * 0.75 + (i / 10) * PI * 1.5;
    const inner = i % 5 === 0 ? 0.7 : 0.8;
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * inner, y + Math.sin(a) * r * inner);
    pen.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    pen.stroke();
  }
  pen.strokeStyle = '#E8E25A';
  pen.lineWidth = Math.max(1, r * 0.09);
  const a = PI * 0.75 + k * PI * 1.5;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  pen.stroke();
  if (words && r > 9) label(pen, words, x, y + r * 0.42, Math.max(6, Math.round(r * 0.26)), '#C9CCC8', 'center', r * 1.3);
}
// A toggle seen from in front: the dark round its boss and a flag beside it. Its boss, its bat and a
// guard each side if guarded stand off the face (faced).
function toggle(pen, x, y, s, { guard = false, flag = null, up = true } = {}) {
  FITTED?.push({ kind: 'toggle', x, y, r: s, guard, up });
  pen.fillStyle = 'rgba(20, 22, 24, 0.45)';
  pen.beginPath();
  pen.arc(x, y, s * 0.68, 0, TAU);
  pen.fill();
  if (flag) {
    pen.fillStyle = '#111';
    pen.fillRect(x + s * 0.95, y - s * 0.5, s * 0.8, s);
    pen.fillStyle = flag;
    pen.fillRect(x + s * 1.05, y - s * 0.4, s * 0.6, s * 0.8);
  }
}
// A row of circuit breakers: black knobs with white collars.
function breakers(pen, x, y, n, step, r) {
  for (let i = 0; i < n; i += 1) {
    FITTED?.push({ kind: 'breaker', x: x + i * step, y, r });
    pen.fillStyle = '#D8D8D2';
    pen.beginPath();
    pen.arc(x + i * step, y, r * 1.3, 0, TAU);
    pen.fill();
    pen.fillStyle = '#121314';
    pen.beginPath();
    pen.arc(x + i * step, y, r, 0, TAU);
    pen.fill();
  }
}
// A blank key: a plain cap, standing off the face.
function key(pen, x, y, w, h, tone) {
  FITTED?.push({ kind: 'key', x: x + w / 2, y: y + h / 2, w, h });
  pen.fillStyle = tone;
  pen.fillRect(x, y, w, h);
}
// A small screen painted on a face (not a live one): dark glass and a few lit lines.
function miniScreen(pen, x, y, w, h, tone = '#58E07A', seed = 0) {
  FITTED?.push({ kind: 'screen', x: x + w / 2, y: y + h / 2, w, h });
  pen.fillStyle = '#3A3E42';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = '#071010';
  pen.fillRect(x, y, w, h);
  GLOWS?.push([x + ORIGIN[0], y + ORIGIN[1], 0, '#061010', 'rect', w, h]);
  pen.strokeStyle = tone;
  pen.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const yy = y + h * (0.2 + i * 0.2);
    const ww = w * (0.35 + 0.5 * hash(seed + i));
    pen.beginPath();
    pen.moveTo(x + w * 0.08, yy);
    pen.lineTo(x + w * 0.08 + ww, yy);
    pen.stroke();
    GLOWS?.push([x + w * 0.08 + ORIGIN[0], yy - 0.5 + ORIGIN[1], 0, tone, 'rect', ww, 1.2]);
  }
}

// The main panel's face (frame 29): grey, the three displays' bezels with their soft keys, round
// gauges at each end, rows of switches and lit buttons under the displays, the ship's plate.
spot('panel', 2 * PANEL.half, DASH_LONG, 400, (pen, w, h, ppm) => {
  ground(pen, 0, 0, w, h, '#A9AEB1', 3);
  const at = (u, v) => [(u + PANEL.half) * ppm, h - v * ppm];
  pen.fillStyle = '#8F9598';
  pen.fillRect(at(-0.78, 0)[0], at(0, 0.53)[1], 1.56 * ppm, 0.4 * ppm);
  for (const [name, u] of [['NAV', SCREENS.nav], ['SESSIONS', SCREENS.sessions], ['DRIVES', SCREENS.drives]]) {
    const [cx, cy] = at(u, SCREENS.v);
    const s = (SCREENS.side + 0.05) * ppm;
    pen.fillStyle = '#2E3236';
    roundRect(pen, cx - s / 2, cy - s / 2, s, s, 6);
    pen.fill();
    pen.fillStyle = '#16181A';
    pen.fillRect(cx - (SCREENS.side * ppm) / 2 - 2, cy - (SCREENS.side * ppm) / 2 - 2, SCREENS.side * ppm + 4, SCREENS.side * ppm + 4);
    // Soft keys down each side.
    for (let i = 0; i < 5; i += 1) {
      const yy = cy - s * 0.38 + i * s * 0.19;
      for (const xx of [cx - s / 2 - 9, cx + s / 2 + 2]) key(pen, xx, yy, 7, 9, '#5B6064');
    }
    // Its name on a plaque under it.
    const [lx, ly] = at(u, 0.105);
    pen.fillStyle = '#1D2023';
    pen.fillRect(lx - 34, ly - 7, 68, 14);
    label(pen, name, lx, ly, 10, '#E9ECE8', 'center', 62);
  }
  // Under the displays: a row of switches and a row of lit buttons.
  for (let i = 0; i < 14; i += 1) {
    const u = -0.74 + i * 0.114;
    if (Math.abs(u - SCREENS.nav) < 0.1 || Math.abs(u - SCREENS.drives) < 0.1 || Math.abs(u) < 0.1) continue;
    const [x, y] = at(u, 0.1);
    toggle(pen, x, y, 7, { guard: i % 4 === 0 });
  }
  for (let i = 0; i < 18; i += 1) {
    const [x, y] = at(-0.76 + i * 0.09, 0.035);
    pen.fillStyle = '#26292C';
    pen.fillRect(x - 9, y - 6, 18, 12);
    lamp(pen, x, y, 4.2, ['#7CF59A', '#FFE27A', '#86CBFF', '#F2F2EE'][i % 4], true);
  }
  // Round gauges at each end; the master caution's housing on the right.
  // The starboard end holds the plan and attitude displays instead: their bezels.
  for (const v of [SCREENS.planV, SCREENS.attV]) {
    const [cx, cy] = at(SCREENS.strip, v);
    const s = (SCREENS.small + 0.04) * ppm;
    pen.fillStyle = '#2E3236';
    roundRect(pen, cx - s / 2, cy - s / 2, s, s, 5);
    pen.fill();
  }
  for (const side of [-1, 1]) {
    if (side > 0) continue;
    for (let k = 0; k < 3; k += 1) {
      const [x, y] = at(side * (0.89 + (k % 2) * 0.09), 0.42 - k * 0.13);
      dial(pen, x, y, 0.043 * ppm, 0.2 + 0.25 * k + (side > 0 ? 0.1 : 0), '#F4F4EE', ['ALT', 'VS', 'TEMP'][k]);
    }
    for (let k = 0; k < 2; k += 1) {
      const [x, y] = at(side * (0.98 - k * 0.09), 0.1);
      toggle(pen, x, y, 7, { guard: true, flag: k ? '#2DBA4E' : '#D8352A' });
    }
  }
  const [mx, my] = at(0.86, 0.5);
  pen.fillStyle = '#1A1C1E';
  pen.fillRect(mx - 22, my - 9, 44, 18);
  // Blue squares, and the plate.
  for (const [u, v] of [[-0.97, 0.52], [0.97, 0.52], [-0.3, 0.52], [0.3, 0.52]]) velcro(pen, ...at(u, v), 10);
  const [px, py] = at(-0.86, 0.505);
  pen.fillStyle = '#1D2023';
  pen.fillRect(px - 38, py - 8, 76, 16);
  label(pen, 'TW-21  TWINHULL', px, py, 10, '#E9ECE8', 'center', 70);
});

// The panel's wings, angled in at each end: gauges and toggles.
for (const side of ['wingP', 'wingS']) {
  spot(side, 0.3, DASH_LONG, 400, (pen, w, h, ppm) => {
    ground(pen, 0, 0, w, h, '#A3A8AB', side === 'wingP' ? 11 : 17);
    for (let k = 0; k < 2; k += 1) dial(pen, w * (0.3 + k * 0.42), h * 0.25, 0.04 * ppm, 0.35 + k * 0.3, '#F4F4EE', k ? 'FUEL' : 'AMP');
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 4; c += 1) toggle(pen, w * (0.15 + c * 0.22), h * (0.55 + r * 0.17), 6, { guard: r === 0 && c === 1, flag: c === 3 ? (r ? '#2DBA4E' : '#D8352A') : null });
    velcro(pen, w * 0.8, h * 0.9, 9);
  });
}

// The pedestal (frames 25, 26): a black pillar of round dials, a red knob, a placard.
spot('pedestal', 2 * PEDESTAL.half[0], 2 * PEDESTAL.half[1], 520, (pen, w, h, ppm) => {
  ground(pen, 0, 0, w, h, '#1C1E20', 5);
  const r = 0.048 * ppm;
  const words = ['RPM', 'MAN', 'ATT', 'HDG', 'OIL', 'TEMP'];
  for (let i = 0; i < 6; i += 1) dial(pen, w * (i % 2 ? 0.7 : 0.3), h * (0.17 + Math.floor(i / 2) * 0.24), r, 0.15 + 0.13 * i, '#F4F4EE', words[i]);
  pen.fillStyle = '#C42A20';
  pen.beginPath();
  pen.arc(w * 0.22, h * 0.86, r * 0.45, 0, TAU);
  pen.fill();
  for (let i = 0; i < 3; i += 1) toggle(pen, w * (0.48 + i * 0.16), h * 0.88, 6);
  pen.fillStyle = '#8E2A20';
  pen.fillRect(w * 0.1, h * 0.72, w * 0.8, h * 0.05);
  label(pen, 'PEDESTAL', w * 0.5, h * 0.745, 9, '#F2E9D8', 'center', w * 0.74);
});

// The overhead console (frame 30), seen from below with its aft edge at the top: three grey
// panels of guarded toggles with red and green flags, breakers along its forward edge, the cabin
// lamps' switch at its forward right.
spot('overhead', 2 * OVER.half[0], 2 * OVER.half[1], 500, (pen, w, h, ppm) => {
  ground(pen, 0, 0, w, h, '#D2D5D2', 7);
  const at = (x, z) => [(OVER.half[0] - x) * ppm, (z - (OVER.at[1] - OVER.half[1])) * ppm];
  for (let k = 0; k < 3; k += 1) {
    const [x0] = at(0.33 - k * 0.225, 0);
    ground(pen, x0 + 3, h * 0.07, 0.215 * ppm, h * 0.62, '#7E8387', 30 + k);
  }
  OVER_ROWS.forEach((z, r) => OVER_COLS.forEach((x, c) => {
    const [px, py] = at(x, z);
    toggle(pen, px, py, 6, { guard: (r + c) % 3 === 0, flag: (r * 7 + c) % 4 === 0 ? '#D8352A' : (r * 7 + c) % 4 === 2 ? '#2DBA4E' : null });
  }));
  for (let r = 0; r < 3; r += 1) label(pen, ['ELECTRIC', 'DRIVES', 'LIFE SUP'][r], at(0.22 - r * 0.225, 3.3)[0], at(0, 3.3)[1], 9, '#F2F2EE', 'center', 0.2 * ppm);
  breakers(pen, at(0.3, 0)[0], at(0, 3.735)[1], 9, 0.05 * ppm, 5.5);
  breakers(pen, at(0.3, 0)[0], at(0, 3.79)[1], 6, 0.05 * ppm, 5.5);
  // The cabin lamps' switch: its guard in yellow and black, its plate.
  const [sx, sy] = at(...LIGHTS_SWITCH);
  pen.fillStyle = '#E8C21E';
  pen.fillRect(sx - 22, sy - 20, 44, 40);
  pen.fillStyle = '#1C1C1C';
  for (let i = 0; i < 4; i += 1) pen.fillRect(sx - 22 + i * 12, sy - 20, 6, 40);
  pen.fillStyle = '#2A2D30';
  pen.fillRect(sx - 16, sy - 14, 32, 28);
  pen.fillStyle = '#1D2023';
  pen.fillRect(sx - 34, sy - 36, 68, 13);
  label(pen, 'CABIN LTS', sx, sy - 29.5, 10, '#F2F2EE', 'center', 64);
  velcro(pen, w * 0.06, h * 0.86, 12);
  velcro(pen, w * 0.86, h * 0.88, 12);
});

// The side consoles along the sills (frame 32), seen from the seat with forward at the top: rows of
// breakers, round dials, toggles, a small screen.
for (const side of ['sideP', 'sideS']) {
  spot(side, SIDE.deep, SIDE.z[1] - SIDE.z[0], 360, (pen, w, h) => {
    const seed = side === 'sideP' ? 41 : 67;
    ground(pen, 0, 0, w, h, '#8E9397', seed);
    ground(pen, 4, h * 0.04, w - 8, h * 0.26, '#7D8286', seed + 1);
    for (let r = 0; r < 4; r += 1) breakers(pen, w * 0.14, h * (0.08 + r * 0.055), 6, w * 0.145, 4.5);
    label(pen, 'CIRCUIT BREAKERS', w * 0.5, h * 0.035, 8, '#F2F2EE', 'center', w * 0.9);
    for (let k = 0; k < 2; k += 1) dial(pen, w * (0.3 + k * 0.4), h * 0.4, w * 0.15, 0.3 + k * 0.35, '#F4F4EE', side === 'sideP' ? ['O2', 'CAB P'][k] : ['VOLT', 'LOAD'][k]);
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) toggle(pen, w * (0.15 + c * 0.22), h * (0.55 + r * 0.07), 6, { guard: c === 0, flag: c === 3 ? ['#D8352A', '#2DBA4E', '#E8C21E'][r] : null });
    miniScreen(pen, w * 0.15, h * 0.8, w * 0.7, h * 0.1, side === 'sideP' ? '#86CBFF' : '#58E07A', seed);
    for (let i = 0; i < 3; i += 1) lamp(pen, w * (0.25 + i * 0.25), h * 0.94, 4, ['#7CF59A', '#FFE27A', '#7CF59A'][i]);
  });
}

// The comm boxes on the starboard console (frame 32's two radio boxes).
for (const n of [1, 2]) {
  spot(`comm${n}`, 0.24, 0.16, 450, (pen, w, h) => {
    ground(pen, 0, 0, w, h, '#B7A98A', 50 + n);
    label(pen, `COMM ${n}`, w * 0.3, h * 0.2, 12, '#1C1F22', 'center', w * 0.5);
    lamp(pen, w * 0.62, h * 0.2, 4, '#7CF59A');
    pen.fillStyle = '#0B1A10';
    pen.fillRect(w * 0.1, h * 0.38, w * 0.5, h * 0.22);
    GLOWS?.push([w * 0.1 + ORIGIN[0], h * 0.38 + ORIGIN[1], 0, '#0A1A10', 'rect', w * 0.5, h * 0.22]);
    label(pen, n === 1 ? '121.50' : '243.00', w * 0.35, h * 0.49, 13, '#7CF59A', 'center', w * 0.46);
    GLOWS?.push([w * 0.12 + ORIGIN[0], h * 0.42 + ORIGIN[1], 0, '#2C7040', 'rect', w * 0.46, h * 0.14]);
    label(pen, 'VOL', w * 0.78, h * 0.85, 9, '#1C1F22');
  });
}

// The throttle quadrant's head, forward at the top: the two slots and their marks.
spot('quadrant', QUADRANT.x[1] - QUADRANT.x[0], QUADRANT.z[1] - QUADRANT.z[0], 400, (pen, w, h) => {
  ground(pen, 0, 0, w, h, '#3E4246', 71);
  for (const k of [0.3, 0.7]) {
    pen.fillStyle = '#0D0E0F';
    pen.fillRect(w * k - 3, h * 0.1, 6, h * 0.8);
  }
  for (let i = 0; i <= 6; i += 1) {
    pen.fillStyle = '#E9ECE8';
    pen.fillRect(w * 0.42, h * (0.12 + i * 0.125), w * 0.16, 1);
  }
  label(pen, 'MAX', w * 0.5, h * 0.06, 9, '#F2F2EE');
  label(pen, 'IDLE', w * 0.5, h * 0.95, 9, '#F2F2EE');
});

// The aft desk (frame 31), its back edge at the top: switches, a keypad, a small screen, the
// controller's place, lit buttons.
spot('desk', 2 * DESK.half[0], 2 * DESK.half[1] + 0.02, 360, (pen, w, h) => {
  ground(pen, 0, 0, w, h, '#A6ABAE', 81);
  for (let k = 0; k < 4; k += 1) ground(pen, w * (0.02 + k * 0.245), h * 0.08, w * 0.23, h * 0.84, '#959A9D', 90 + k);
  for (let r = 0; r < 2; r += 1) for (let c = 0; c < 5; c += 1) toggle(pen, w * (0.04 + c * 0.04), h * (0.35 + r * 0.3), 6, { guard: c === 4, flag: c === 2 ? '#2DBA4E' : null });
  label(pen, 'ORBITAL LIGHTING', w * 0.135, h * 0.16, 9, '#1C1F22', 'center', w * 0.2);
  for (let i = 0; i < 12; i += 1) {
    const x = w * (0.29 + (i % 4) * 0.035);
    const y = h * (0.32 + Math.floor(i / 4) * 0.2);
    key(pen, x, y, w * 0.028, h * 0.14, '#1B1D1F');
    label(pen, `${(i + 1) % 10}`, x + w * 0.014, y + h * 0.07, 9, '#E9ECE8');
  }
  label(pen, 'KEYPAD', w * 0.355, h * 0.16, 9, '#1C1F22', 'center', w * 0.2);
  miniScreen(pen, w * 0.53, h * 0.24, w * 0.15, h * 0.5, '#58E07A', 4);
  label(pen, 'CONTROLLER', w * 0.6, h * 0.16, 9, '#1C1F22', 'center', w * 0.2);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = '#26292C';
    pen.fillRect(w * (0.77 + i * 0.05), h * 0.3, w * 0.035, h * 0.18);
    lamp(pen, w * (0.787 + i * 0.05), h * 0.39, 4, ['#FFE27A', '#7CF59A', '#7CF59A', '#86CBFF'][i], true);
  }
  for (let i = 0; i < 4; i += 1) toggle(pen, w * (0.78 + i * 0.05), h * 0.72, 6, { guard: i === 0 });
  label(pen, 'CAMERA', w * 0.85, h * 0.16, 9, '#1C1F22', 'center', w * 0.2);
});

// The panel between the aft window and the door (frame 31's middle panel): a rates display, two
// switches, a speaker grille.
spot('aftPanel', 0.62, 0.56, 360, (pen, w, h) => {
  ground(pen, 0, 0, w, h, '#A9AEB1', 61);
  miniScreen(pen, w * 0.1, h * 0.12, w * 0.4, h * 0.32, '#E8C21E', 9);
  label(pen, 'LINE OF SIGHT RATES', w * 0.3, h * 0.06, 8, '#1C1F22', 'center', w * 0.5);
  for (let i = 0; i < 2; i += 1) toggle(pen, w * (0.66 + i * 0.14), h * 0.22, 6, { guard: i === 1 });
  pen.fillStyle = '#2A2D30';
  for (let r = 0; r < 5; r += 1) for (let c = 0; c < 5; c += 1) {
    pen.beginPath();
    pen.arc(w * (0.15 + c * 0.05), h * (0.62 + r * 0.05), 1.8, 0, TAU);
    pen.fill();
  }
  label(pen, 'RANGE / ELEV', w * 0.74, h * 0.4, 8, '#1C1F22', 'center', w * 0.4);
  pen.fillStyle = '#0D0E0F';
  pen.fillRect(w * 0.6, h * 0.56, w * 0.28, h * 0.1);
  velcro(pen, w * 0.82, h * 0.86, 10);
});

// The lockers (frame 36): a grid of white doors, each with its black label, a card, a patch.
for (const [name, seed, row] of [['lockP', 2, 'A'], ['lockS', 5, 'B']]) {
  spot(name, LOCKER.z[1] - LOCKER.z[0], LOCKER.high - 0.08, 300, (pen, w, h) => {
    pen.fillStyle = '#B9BBB5';
    pen.fillRect(0, 0, w, h);
    const cw = w / LOCKER.cols;
    const rh = h / LOCKER.rows;
    const cards = ['FOOD TRAYS', 'IFM TOOLS', 'CAMERA', 'SPARES', 'MEDICAL', 'LAMPS', 'CABLES', 'CREW KIT', 'FILTERS', 'CHECKLISTS', 'MAPS', 'TAPE'];
    for (let c = 0; c < LOCKER.cols; c += 1) for (let r = 0; r < LOCKER.rows; r += 1) {
      const x = c * cw + 3;
      const y = r * rh + 3;
      pen.fillStyle = COLOURS.locker;
      pen.fillRect(x, y, cw - 6, rh - 6);
      pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
      pen.fillRect(x, y + rh - 9, cw - 6, 3);
      const id = `AS${seed}${c + 1}${String.fromCharCode(65 + r + (row === 'B' ? 4 : 0))}`;
      pen.fillStyle = '#16181A';
      pen.fillRect(x + cw * 0.32, y + 17, cw * 0.36, 15);
      label(pen, id, x + cw * 0.5 - 3, y + 24.5, 11, '#F2F2EE', 'center', cw * 0.33);
      const card = cards[(c * 4 + r + seed) % cards.length];
      pen.fillStyle = '#F7F7F2';
      pen.fillRect(x + cw * 0.25, y + rh * 0.42, cw * 0.5, rh * 0.3);
      pen.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      pen.strokeRect(x + cw * 0.25, y + rh * 0.42, cw * 0.5, rh * 0.3);
      label(pen, card, x + cw * 0.5 - 3, y + rh * 0.57, 10, '#2A2C2E', 'center', cw * 0.45);
      pen.fillStyle = ['#8A6A52', '#7E8C93', '#C9C3B4'][(c + r + seed) % 3];
      pen.fillRect(x + cw * 0.8, y + rh * 0.45, 10, 10);
    }
  });
}

// The CCTV monitor's bezel (frame 31): grey, blue squares, a row of buttons, its name.
spot('monitor', MONITOR.bezel[0], MONITOR.bezel[1], 400, (pen, w, h, ppm) => {
  ground(pen, 0, 0, w, h, '#B4B8BA', 21);
  velcro(pen, 4, 4, 12);
  velcro(pen, w - 16, 4, 12);
  const sy = h - ((MONITOR.bezel[1] - MONITOR.screen[1]) / 2) * ppm;
  for (let i = 0; i < 6; i += 1) key(pen, w * (0.08 + i * 0.1), sy + 5, w * 0.06, 8, '#26292C');
  pen.fillStyle = '#1D2023';
  pen.fillRect(w * 0.72, sy + 3, w * 0.24, 12);
  label(pen, 'CCTV AFT', w * 0.84, sy + 9, 9, '#F2F2EE', 'center', w * 0.22);
});

// The placard on the aft door.
spot('door', 0.34, 0.12, 400, (pen, w, h) => {
  ground(pen, 0, 0, w, h, '#E8C21E', 3);
  label(pen, 'BRIDGE WALKWAY', w * 0.5, h * 0.34, 16, '#1C1F22', 'center', w * 0.86);
  label(pen, 'KEEP SHUT IN FLIGHT', w * 0.5, h * 0.72, 11, '#1C1F22', 'center', w * 0.86);
});

// Lay every spot out on the sheet, row by row.
(function pack() {
  let [x, y, row] = [0, 0, 0];
  for (const { name, px } of PAINTS) {
    if (x + px[0] > SHEET[0]) [x, y, row] = [0, y + row + 4, 0];
    SPOTS[name] = [x, y, px[0], px[1]];
    x += px[0] + 4;
    row = Math.max(row, px[1]);
  }
  SHEET = [SHEET[0], Math.ceil((y + row + 4) / 64) * 64];
})();

// The sheet painted, and what glows on it painted again on black for its glow.
let sheet = null;
function sheetMaterial() {
  if (sheet) return sheet;
  GLOWS = [];
  const paint = (pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, SHEET[0], SHEET[1]);
    for (const { name, ppm, draw } of PAINTS) {
      const [x, y, w, h] = SPOTS[name];
      ORIGIN = [x, y];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h, ppm);
      pen.restore();
    }
  };
  PLAIN = true;
  const raised = relief(canvasTex(SHEET[0], SHEET[1], paint).image, { strength: 0.7 });
  PLAIN = false;
  const glows = GLOWS;
  GLOWS = null;
  // The picture itself drawn twice as fine, so its lettering stays sharp with the eye close to it.
  const map = canvasTex(SHEET[0] * 2, SHEET[1] * 2, (pen) => {
    pen.scale(2, 2);
    paint(pen);
  });
  const glowMap = canvasTex(SHEET[0], SHEET[1], (pen) => {
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, SHEET[0], SHEET[1]);
    for (const [x, y, r, colour, kind, w, h] of glows) {
      pen.fillStyle = colour;
      if (kind === 'rect') pen.fillRect(x, y, w, h);
      else if (kind) pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      else {
        pen.beginPath();
        pen.arc(x, y, r, 0, TAU);
        pen.fill();
      }
    }
  });
  sheet = std('#FFFFFF', { rough: 0.62, metal: 0.18, flat: false });
  sheet.map = map;
  if (raised) sheet.normalMap = raised;
  sheet.emissive.set('#FFFFFF');
  sheet.emissiveMap = glowMap;
  return sheet;
}

///////////////
// The live displays
///////////////

// A display of its own canvas, on four corners; redrawn only when what it shows changes.
function display(parent, name, corners, px) {
  const texture = canvasTex(px[0], px[1], (pen, w, h) => {
    pen.fillStyle = '#06101C';
    pen.fillRect(0, 0, w, h);
  });
  const into = bin();
  card(into, corners);
  const made = mesh(parent, into, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }), name);
  return { mesh: made, texture, shown: '' };
}
function repaint(item, key, paint, view) {
  if (!item || item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// The frame round a display page: a blue title bar with its name, a thin border.
function page(pen, w, h, title, tone = '#1F4D93') {
  pen.fillStyle = '#081426';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h * 0.14);
  text(pen, title, w * 0.05, h * 0.075, { font: `700 ${Math.round(h * 0.085)}px ${FACE}`, color: '#F2F6FF', base: 'middle', track: '1px' });
  pen.strokeStyle = '#5E86C4';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
}

// The middle display: the sessions, those waiting on the owner first.
function paintSessions(pen, w, h, view) {
  page(pen, w, h, 'SESSIONS');
  const list = ranked(view.sessions);
  const room = w * 0.9;
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, w * 0.06, h * (0.42 + i * 0.16), { font: fitFont(pen, line, room, Math.round(h * 0.1), FACE, 700, 0), color: '#DCE8FF', base: 'middle' }));
    return;
  }
  if (!list.length) {
    text(pen, 'NO SESSIONS', w * 0.06, h * 0.5, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: '#9FB6DA', base: 'middle' });
    return;
  }
  const most = 5;
  const shown = list.slice(0, list.length > most ? most - 1 : most);
  const slot = (h * 0.82) / most;
  shown.forEach((entry, i) => {
    const y = h * 0.16 + slot * (i + 0.5);
    const hue = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = 'rgba(94, 134, 196, 0.16)';
    if (i % 2 === 0) pen.fillRect(w * 0.02, y - slot * 0.45, w * 0.96, slot * 0.9);
    pen.fillStyle = hue;
    pen.fillRect(w * 0.05, y - h * 0.025, h * 0.05, h * 0.05);
    const word = WORD[entry.status] ?? WORD.unknown;
    pen.font = `700 ${Math.round(h * 0.062)}px ${FACE}`;
    const wide = pen.measureText(word).width;
    const name = entry.name ?? '';
    text(pen, name, w * 0.05 + h * 0.08, y, { font: fitFont(pen, name, room - wide - w * 0.12, Math.round(h * 0.075), FACE, 700, 0), color: '#EAF1FF', base: 'middle' });
    text(pen, word, w * 0.95, y, { font: `700 ${Math.round(h * 0.062)}px ${FACE}`, color: hue, align: 'right', base: 'middle' });
  });
  if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, w * 0.06, h * 0.16 + slot * (most - 0.5), { font: `700 ${Math.round(h * 0.062)}px ${FACE}`, color: '#9FB6DA', base: 'middle' });
}

// The left display: where the ship is, and the way home.
const WHERE = { docked: 'ON BERTH', lift: 'LIFTING OFF', jump: 'BURN', vortex: 'BURN', drop: 'ARRIVING', orbit: 'IN ORBIT', land: 'SETTLING' };
function paintNav(pen, w, h, view) {
  page(pen, w, h, 'NAV');
  const [cx, cy, r] = [w * 0.5, h * 0.56, h * 0.3];
  pen.strokeStyle = '#4F78B8';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.arc(cx, cy, r * 0.5, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    const k = i % 9 === 0 ? 0.86 : 0.93;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * r * k, cy - Math.cos(a) * r * k);
    pen.lineTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    pen.stroke();
  }
  ['N', 'E', 'S', 'W'].forEach((word, i) => text(pen, word, cx + Math.sin((i * PI) / 2) * r * 0.74, cy - Math.cos((i * PI) / 2) * r * 0.74, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#9FB6DA', align: 'center', base: 'middle' }));
  // The course: to the system outbound, home once in orbit or once it is set.
  const home = view.phase === 'orbit' || view.flash > 0;
  pen.strokeStyle = home ? '#7CF59A' : '#E8C21E';
  pen.lineWidth = 3;
  pen.setLineDash?.([8, 6]);
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + r * 0.62, cy - r * 0.62);
  pen.stroke();
  pen.setLineDash?.([]);
  pen.fillStyle = '#F2F6FF';
  pen.beginPath();
  pen.moveTo(cx, cy - h * 0.045);
  pen.lineTo(cx + h * 0.03, cy + h * 0.035);
  pen.lineTo(cx - h * 0.03, cy + h * 0.035);
  pen.fill();
  text(pen, WHERE[view.phase] ?? 'ON BERTH', w * 0.05, h * 0.22, { font: `700 ${Math.round(h * 0.07)}px ${FACE}`, color: '#EAF1FF', base: 'middle' });
  pen.fillStyle = home ? '#1E6B3A' : '#203A66';
  pen.fillRect(w * 0.58, h * 0.88, w * 0.38, h * 0.09);
  text(pen, 'HOME', w * 0.77, h * 0.925, { font: `700 ${Math.round(h * 0.065)}px ${FACE}`, color: '#F2F6FF', align: 'center', base: 'middle' });
}

// The ship's plan, the owner's own display: the two hulls and the bridge between them seen from
// above, nose up, TW-21 over them, range rings, a sweep turning round once in six seconds.
function paintPlan(pen, w, h, view) {
  page(pen, w, h, 'PLAN');
  text(pen, 'TW-21', w * 0.95, h * 0.075, { font: `700 ${Math.round(h * 0.085)}px ${FACE}`, color: '#7CF59A', align: 'right', base: 'middle' });
  const [cx, cy, r] = [w * 0.5, h * 0.575, h * 0.38];
  pen.fillStyle = '#0A2238';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  // The sweep: a wedge fading behind a bright arm.
  const arm = ((view.t % 6) / 6) * TAU;
  for (let i = 0; i < 14; i += 1) {
    pen.fillStyle = `rgba(88, 224, 122, ${0.3 * (1 - i / 14)})`;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, r, arm - 0.5 - ((i + 1) * 0.07), arm - 0.5 - i * 0.07);
    pen.fill();
  }
  pen.strokeStyle = '#58E07A';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + r * Math.cos(arm - 0.5), cy + r * Math.sin(arm - 0.5));
  pen.stroke();
  pen.strokeStyle = '#3F6FB5';
  pen.lineWidth = 2;
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  // The ship: a hull each side, a nose on each, the bridge across, the pod on it.
  pen.fillStyle = '#EAF1FF';
  for (const side of [-1, 1]) {
    const x = cx + side * r * 0.22;
    pen.fillRect(x - r * 0.06, cy - r * 0.2, r * 0.12, r * 0.52);
    pen.beginPath();
    pen.moveTo(x - r * 0.06, cy - r * 0.2);
    pen.lineTo(x, cy - r * 0.34);
    pen.lineTo(x + r * 0.06, cy - r * 0.2);
    pen.fill();
  }
  pen.fillRect(cx - r * 0.22, cy + r * 0.02, r * 0.44, r * 0.1);
  pen.fillStyle = '#7CF59A';
  pen.fillRect(cx - r * 0.05, cy - r * 0.05, r * 0.1, r * 0.2);
  text(pen, '10', cx + r * 0.36, cy - r * 0.31, { font: `700 ${Math.round(h * 0.05)}px ${FACE}`, color: '#9FB6DA', base: 'middle' });
}

// The attitude display: the horizon, pitch and roll, a fixed ship symbol, the roll scale.
function paintAttitude(pen, w, h, view) {
  page(pen, w, h, 'ATT');
  const [cx, cy, r] = [w * 0.5, h * 0.57, h * 0.37];
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.clip();
  pen.translate(cx, cy);
  pen.rotate(-view.roll);
  const drop = view.pitch * r * 3;
  pen.fillStyle = '#2A6CB8';
  pen.fillRect(-2 * r, -2 * r + drop, 4 * r, 2 * r);
  pen.fillStyle = '#7A5230';
  pen.fillRect(-2 * r, drop, 4 * r, 2 * r);
  pen.strokeStyle = '#F2F6FF';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(-2 * r, drop);
  pen.lineTo(2 * r, drop);
  pen.stroke();
  pen.lineWidth = 2;
  for (const k of [-2, -1, 1, 2]) {
    pen.beginPath();
    pen.moveTo(-r * (k % 2 ? 0.2 : 0.35), drop + k * r * 0.26);
    pen.lineTo(r * (k % 2 ? 0.2 : 0.35), drop + k * r * 0.26);
    pen.stroke();
  }
  pen.restore();
  pen.strokeStyle = '#5E86C4';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.stroke();
  pen.strokeStyle = '#FFB23A';
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(cx - r * 0.55, cy);
  pen.lineTo(cx - r * 0.2, cy);
  pen.lineTo(cx, cy + r * 0.12);
  pen.lineTo(cx + r * 0.2, cy);
  pen.lineTo(cx + r * 0.55, cy);
  pen.stroke();
  pen.fillStyle = '#FFB23A';
  pen.beginPath();
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx - r * 0.06, cy - r * 1.1);
  pen.lineTo(cx + r * 0.06, cy - r * 1.1);
  pen.fill();
}

// The right display: PORT and STBD thrust arcs the drives fill, and under them the four drives and
// the lift nozzles as short bars.
function paintDrives(pen, w, h, view) {
  page(pen, w, h, 'DRIVES');
  [['PORT', 0.27], ['STBD', 0.73]].forEach(([name, at]) => {
    const [cx, cy, r] = [w * at, h * 0.42, h * 0.17];
    const [from, span] = [PI * 0.75, PI * 1.5];
    const v = clamp(view.level);
    pen.lineCap = 'butt';
    pen.lineWidth = h * 0.05;
    pen.strokeStyle = '#132644';
    pen.beginPath();
    pen.arc(cx, cy, r, from, from + span);
    pen.stroke();
    pen.strokeStyle = v > 0.85 ? '#FFB23A' : '#58E07A';
    pen.beginPath();
    pen.arc(cx, cy, r, from, from + span * Math.max(0.005, v));
    pen.stroke();
    text(pen, `${Math.round(v * 100)}`, cx, cy, { font: `700 ${Math.round(h * 0.075)}px ${FACE}`, color: '#EAF1FF', align: 'center', base: 'middle' });
    text(pen, name, cx, cy + r * 1.28, { font: `700 ${Math.round(h * 0.055)}px ${FACE}`, color: '#C9D8F2', align: 'center', base: 'middle' });
  });
  const bars = [['HULL P', view.level], ['HULL S', view.level], ['BRDG P', view.level * 0.92], ['BRDG S', view.level * 0.92], ['LIFT', view.lift]];
  const base = h * 0.86;
  const tall = h * 0.15;
  bars.forEach(([name, k], i) => {
    const x = w * (0.08 + i * 0.18);
    const bw = w * 0.11;
    pen.fillStyle = '#132644';
    pen.fillRect(x, base - tall, bw, tall);
    const v = clamp(k);
    pen.fillStyle = v > 0.85 ? '#FFB23A' : i === 4 ? '#86CBFF' : '#58E07A';
    pen.fillRect(x, base - tall * v, bw, tall * v);
    pen.strokeStyle = '#5E86C4';
    pen.lineWidth = 1;
    pen.strokeRect(x, base - tall, bw, tall);
    text(pen, name, x + bw / 2, base + h * 0.06, { font: fitFont(pen, name, w * 0.17, Math.round(h * 0.045), FACE, 700, 0), color: '#C9D8F2', align: 'center', base: 'middle' });
  });
}

///////////////
// Building
///////////////

// This file's own materials: the glare shield's black leathercloth, the harness's webbing, the covers.
const WORN = { ship: 'twinhull', room: 'room', ahead: 0, grime: 0.18, chips: 0, relief: 0.1, spread: 0.2, dirt: '#3A3A36' };
let made = null;
function own() {
  if (made) return made;
  const cloth = (colour, rough, how) => wear(std(colour, { rough, flat: false }), { ...WORN, ...how });
  made = {
    hood: cloth('#2A2C30', 0.82, { set: 'leather', setScale: 0.35, setStrength: [0.6, 1.6, 0.8] }),
    webYellow: cloth(COLOURS.grab, 0.85, { set: 'canvas', setScale: 0.09, setStrength: [0.9, 2.4, 0.8] }),
    webRed: cloth(COLOURS.duct, 0.85, { set: 'canvas', setScale: 0.09, setStrength: [0.9, 2.4, 0.8] }),
    cover: cloth(SEAT.cover, 0.85, { set: 'canvas', setScale: 0.2, setStrength: [0.9, 2.4, 0.8] }),
  };
  return made;
}

// Heaps for each shared material, one set for each area, so each area's triangles can be counted.
const heapSet = () => new Proxy({}, { get: (kept, key) => (kept[key] ??= bin()) });

// The lining: the walls and ceiling of the aft station and the flight deck aft of the canopy, whole
// rings; forward of the canopy's aft bow, only the walls under the sills. The round windows are
// cut out of it.
// Its panels are laid along it by how far round from the floor they are, the same up both sides, so
// their seams run straight over the curve, drawn out or in a little so one runs along the crown.
function lining(fd, aft) {
  eased(fd.lining, (ahead) => eased(aft.lining, (behind) => liningFaces(ahead, behind), 0.5), 0.5);
}
function liningFaces(ahead, behind) {
  const AROUND = 56;
  const zs = [];
  for (let z = AFT; z < CANOPY.aft - 1e-6; z += 0.1) zs.push(z);
  zs.push(CANOPY.aft);
  // The panels' seams lie half a metre apart: the one nearest the crown's own place.
  const whole = section(0);
  const crown = Math.round(2 * (whole.points[0][1] + whole.length / 2)) / 2;
  const cut = (zc, sc) => PORTS.some((port) => Math.hypot(zc - port.z, sc - port.d) < port.r + 0.075);
  for (let r = 0; r < zs.length - 1; r += 1) {
    const [a, b] = [section(zs[r]), section(zs[r + 1])];
    for (let j = 0; j < AROUND; j += 1) {
      const da = [j, j + 1].map((k) => (a.length * k) / AROUND);
      const db = [j, j + 1].map((k) => (b.length * k) / AROUND);
      const corners = [along(a, da[0]), along(a, da[1]), along(b, db[1]), along(b, db[0])];
      const zc = (zs[r] + zs[r + 1]) / 2;
      if (cut(zc, (da[0] + da[1] + db[0] + db[1]) / 4)) continue;
      const centre = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      const uv = (sec, d, z) => [z, sec.points[0][1] + ((crown - sec.points[0][1]) * Math.min(d, sec.length - d)) / (sec.length / 2)];
      quad(zc < SPLIT ? behind : ahead, corners, inward(centre), [uv(a, da[0], zs[r]), uv(a, da[1], zs[r]), uv(b, db[1], zs[r + 1]), uv(b, db[0], zs[r + 1])]);
    }
  }
  // Under the sills, forward to the nose.
  const fore = [];
  for (let z = CANOPY.aft; z < 6.3; z += 0.15) fore.push(z);
  fore.push(6.3);
  for (let r = 0; r < fore.length - 1; r += 1) {
    for (const side of [1, -1]) {
      const ring = (z) => {
        const top = aAt(z, SILL);
        const sec = side > 0 ? section(z, 0, top, LINING, 40) : section(z, 1 - top, 1, LINING, 40);
        const foot = sec.points[side > 0 ? 0 : sec.points.length - 1][1];
        return Array.from({ length: 9 }, (_, k) => {
          const d = (sec.length * k) / 8;
          return { p: along(sec, d), uv: [z, foot + (side > 0 ? d : sec.length - d)] };
        });
      };
      const [ra, rb] = [ring(fore[r]), ring(fore[r + 1])];
      for (let k = 0; k < 8; k += 1) {
        const corners = [ra[k], ra[k + 1], rb[k + 1], rb[k]];
        quad(ahead, corners.map(({ p }) => p), inward(corners[0].p), corners.map(({ uv }) => uv));
      }
    }
  }
}

// The round windows each side: a frame round each on the wall, a dark reveal out to the glass, and
// the glass, a window onto what lies outside.
function ports(fd, aft, glass) {
  const SIDES = 32;
  for (const port of PORTS) {
    const heap = port.z < SPLIT ? aft : fd;
    const centre = wallAt(port.z, port.d);
    const n = centre.n;
    const t2 = unit(cross(n, Z));
    const ringAt = (rho, off) => Array.from({ length: SIDES + 1 }, (_, i) => {
      const a = (i / SIDES) * TAU;
      const w = wallAt(port.z + rho * Math.cos(a), port.d + rho * Math.sin(a));
      return add(w.p, w.n, off);
    });
    const flat = (rho, off) => Array.from({ length: SIDES + 1 }, (_, i) => {
      const a = (i / SIDES) * TAU;
      return add(add(add(centre.p, n, off), Z, rho * Math.cos(a)), t2, rho * Math.sin(a));
    });
    const frame = [ringAt(port.r + 0.16, 0.004), ringAt(port.r + 0.155, 0.018), ringAt(port.r + 0.135, 0.027), ringAt(port.r + 0.03, 0.034), ringAt(port.r + 0.008, 0.031), ringAt(port.r, 0.02)];
    const deep = flat(port.r, -0.07);
    const lip = flat(port.r + 0.02, 0.03);
    const axis = add(centre.p, n, 0.3);
    eased(heap.frame, (into) => {
      for (let k = 0; k < frame.length - 1; k += 1) for (let i = 0; i < SIDES; i += 1) quad(into, [frame[k][i], frame[k][i + 1], frame[k + 1][i + 1], frame[k + 1][i]], k ? n : add(n, sub(frame[0][i], centre.p), 4));
    });
    eased(heap.dark, (into) => {
      for (let i = 0; i < SIDES; i += 1) quad(into, [lip[i], lip[i + 1], deep[i + 1], deep[i]], sub(axis, lip[i]));
    });
    // The screws that hold the frame.
    for (let i = 0; i < 8; i += 1) {
      const a = ((i + 0.5) / 8) * TAU;
      const w = wallAt(port.z + (port.r + 0.085) * Math.cos(a), port.d + (port.r + 0.085) * Math.sin(a));
      cone(heap.steel, add(w.p, w.n, 0.028), add(w.p, w.n, 0.035), 0.009, 0.006, 10);
    }
    disc(glass, add(centre.p, n, -0.068), n, port.r + 0.01, SIDES);
  }
}

// The canopy's glass from inside: one bubble from the sills up and over, a window onto what lies
// outside (world/outside.js). Returns the glass and where it ends at the nose.
function canopy(zone) {
  const into = bin();
  const zs = [];
  for (let z = CANOPY.aft; z < 6.3; z += 0.25) zs.push(z);
  const end = (() => {
    const s = PODHULL.stations;
    for (let i = 0; i < s.length - 1; i += 1) {
      const [p, q] = [s[i], s[i + 1]];
      if (p.top - GLASS >= SILL && q.top - GLASS < SILL) return p.z + ((q.z - p.z) * (p.top - GLASS - SILL)) / (p.top - q.top);
    }
    return 6.3;
  })();
  zs.push(end - 0.005);
  const ACROSS = 22;
  const rings = zs.map((z) => {
    const a0 = aAt(z, SILL, GLASS);
    return Array.from({ length: ACROSS + 1 }, (_, i) => skin(z, a0 + ((1 - 2 * a0) * i) / ACROSS, GLASS));
  });
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < ACROSS; i += 1) {
      const corners = [rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]];
      quad(into, corners, inward(corners[0]));
    }
  }
  const glass = mesh(zone, into, basic('#BFE6FF', { opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }), 'twinhull-canopy-glass');
  if (glass) glass.userData.outside = 'window';
  return { glass, end };
}

// The canopy's frames inside. The hull draws the bows through the glass itself (CANOPY.bows), so
// a second set here would show every frame twice; inside stands only the aft arch, the sill ring,
// each a little stouter than the hull's frame so it covers it.
const ARCHES = [CANOPY.aft];
function bows(fd, end) {
  for (const z of ARCHES) {
    const wide = 0.1;
    const a0 = aAt(z, SILL - 0.02, BOW);
    const N = 40;
    const pts = Array.from({ length: N + 1 }, (_, i) => skin(z, a0 + ((1 - 2 * a0) * i) / N, BOW));
    const shape = rounded(-wide / 2, wide / 2, -0.022, 0.022, 0.014, 2);
    const rings = pts.map((p, i) => {
      const off = unit(cross(unit(sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)])), Z));
      return shape.map(([u, v]) => add(add(p, Z, u), off, v));
    });
    eased(fd.dark, (into) => {
      for (let i = 0; i < N; i += 1) for (let k = 0; k < shape.length; k += 1) {
        const j = (k + 1) % shape.length;
        const corners = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
        quad(into, corners, sub(mid(corners[0], corners[2]), mid(pts[i], pts[i + 1])));
      }
    });
  }
  for (const side of [1, -1]) {
    const pts = [];
    for (let z = CANOPY.aft; z <= end; z += 0.25) pts.push([side * wallX(z, SILL, BOW + 0.01), SILL, z]);
    pts.push([0, SILL, end + 0.02]);
    pipe(fd.dark, pts, 0.036, 6);
  }
  // No centre post: it would stand on the seated eye's line (the hull draws none either).
}

// The floor: blue carpet from the aft wall to under the panel, the hatch cut out of it, and a metal
// plate under the pedals.
function floor(fd, aft) {
  const H = HATCH;
  const hole = [[H.at[0] - H.half, H.at[1] - H.half], [H.at[0] + H.half, H.at[1] - H.half], [H.at[0] + H.half, H.at[1] + H.half], [H.at[0] - H.half, H.at[1] + H.half]];
  const edge = (z0, z1) => {
    const pts = [];
    for (let z = z0; z < z1 - 1e-6; z += 0.25) pts.push([wallX(z, POD + 0.01), z]);
    pts.push([wallX(z1, POD + 0.01), z1]);
    return [...pts, ...pts.slice().reverse().map(([x, z]) => [-x, z])];
  };
  plate(aft.carpet, edge(AFT, SPLIT), POD);
  plate(fd.carpet, edge(SPLIT, 5.3), POD, 1, [hole]);
  cube(fd.steel, 0.6, 0.006, 0.34, 0, POD + 0.003, 4.42);
}

// The aft bulkhead: its window and the door cut out of it, the window's frame and reveal, the door
// with its own window, the panel between them and the placard.
function bulkhead(aft, glass) {
  const sec = section(AFT, 0, 1, LINING, 64);
  const outline = sec.points.map(([x, y]) => [x, Math.max(POD - 0.02, y)]);
  const [wx0, wx1] = AFT_WINDOW.x;
  const [wy0, wy1] = AFT_WINDOW.y;
  const windowHole = rounded(wx0, wx1, wy0, wy1, 0.07, 8);
  const doorHole = doorOutline();
  slab(aft.panel, outline, [windowHole, doorHole], AFT, 1);
  // The window's heavy frame and its reveal out to the glass.
  moulding(aft.console, face([0, 0, AFT], X, Y), windowHole, halfRound(0.06, 0.024));
  const reveal = (hole, z0, z1, heap) => {
    const c = hole.reduce((sum, p) => [sum[0] + p[0] / hole.length, sum[1] + p[1] / hole.length], [0, 0]);
    eased(heap, (into) => {
      for (let i = 0; i < hole.length; i += 1) {
        const [a, b] = [hole[i], hole[(i + 1) % hole.length]];
        quad(into, [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], [c[0] - a[0], c[1] - a[1], 0]);
      }
    });
  };
  reveal(windowHole, AFT + 0.012, AFT - 0.2, aft.dark);
  slab(glass, windowHole, [], AFT - 0.19, 1);
  // The door: its leaf set in a little, a trim round the opening, hinges, a handle, its window.
  const leaf = doorOutline(0.015);
  const [dx0, dx1] = DOOR_WINDOW.x;
  const [dy0, dy1] = DOOR_WINDOW.y;
  const doorWindow = rounded(dx0, dx1, dy0, dy1, 0.06, 8);
  reveal(doorHole, AFT + 0.005, AFT - 0.04, aft.kick);
  slab(aft.plain, leaf, [doorWindow], AFT - 0.035, 1);
  const doorFace = face([0, 0, AFT - 0.035], X, Y);
  moulding(aft.dark, doorFace, doorWindow, halfRound(0.04, 0.018));
  // The leaf's stiffening, pressed out of it under the window.
  moulding(aft.plain, doorFace, rounded(DOOR.x[0] + 0.12, DOOR.x[1] - 0.12, POD + 0.12, POD + 0.5, 0.05), lowRound(0.03, 0.009));
  reveal(doorWindow, AFT - 0.03, AFT - 0.1, aft.dark);
  slab(glass, doorWindow, [], AFT - 0.095, 1);
  pipe(aft.frame, [...doorHole, doorHole[0]].map(([x, y]) => [x, y, AFT + 0.012]), 0.018, 5);
  for (const y of [POD + 0.3, POD + 1.45]) rod(aft.steel, [DOOR.x[0] + 0.02, y - 0.06, AFT - 0.01], [DOOR.x[0] + 0.02, y + 0.06, AFT - 0.01], 0.018, 6);
  const handle = [DOOR.x[1] - 0.09, POD + 0.98, AFT - 0.03];
  softCube(aft.steel, 0.05, 0.12, 0.02, handle[0], handle[1], handle[2] + 0.01, 0.009);
  rod(aft.steel, add(handle, [0, 0, 0.045]), add(handle, [-0.13, 0, 0.045]), 0.012, 6);
  rod(aft.steel, handle, add(handle, [0, 0, 0.045]), 0.01, 5);
  plateOn(aft.atlas, 'door', face([LAYOUT.aftDoor.x, POD + 1.25, AFT - 0.034], X, Y), -0.17, 0, 0.17, 0.12);
  // The panel between the window and the door, and the translation controller on it.
  const px = (DOOR.x[1] + wx0) / 2 - 0.01;
  const A = face([px, POD + 0.62, AFT + 0.003], X, Y);
  faced(aft, 'aftPanel', [A.at(-0.3, 0, 0.002), A.at(0.3, 0, 0.002), A.at(0.3, 0.54, 0.002), A.at(-0.3, 0.54, 0.002)]);
  moulding(aft.frame, A, rounded(-0.3, 0.3, 0, 0.54, 0.006, 1), lowRound(0.012, 0.01));
  const thc = [px + 0.15, POD + 0.82, AFT];
  softCube(aft.console, 0.15, 0.14, 0.05, thc[0], thc[1], thc[2] + 0.025, 0.018);
  softCube(aft.dark, 0.1, 0.09, 0.03, thc[0], thc[1], thc[2] + 0.06, 0.013);
  cone(aft.dark, add(thc, [0, 0, 0.08]), add(thc, [0, 0, 0.13]), 0.03, 0.026, 8);
}

// The aft desk under the window (frame 31): its body, its sloping top, the hand controller on it.
function desk(aft) {
  const [cx, cz] = DESK.at;
  const [hx, hz] = DESK.half;
  const front = cz + hz;
  const back = AFT + 0.01;
  const low = DESK.front - 0.005;
  cube(aft.console, 2 * hx, low - POD, front - back, cx, (low + POD) / 2, (front + back) / 2);
  for (const side of [-1, 1]) {
    const x = cx + side * hx;
    quad(aft.console, [[x, low, front], [x, low, back], [x, DESK.back, back], [x, DESK.front, front]], [side, 0, 0]);
  }
  cube(aft.kick, 2 * hx + 0.01, 0.1, 0.01, cx, POD + 0.05, front + 0.006);
  // Seen from in front of it, facing aft: the right hand is toward +x.
  faced(aft, 'desk', [[cx - hx, DESK.front, front], [cx + hx, DESK.front, front], [cx + hx, DESK.back, back], [cx - hx, DESK.back, back]]);
  softCube(aft.steel, 2 * hx + 0.02, 0.026, 0.034, cx, DESK.front - 0.008, front + 0.01, 0.012, 3);
  for (const side of [-1, 1]) rod(aft.console, [cx + side * hx, DESK.front - 0.004, front], [cx + side * hx, DESK.back - 0.004, back], 0.011, 10);
  // The hand controller: a base, a boot, the grip leaning forward, a red button.
  const base = [cx + 0.17, DESK.front + 0.03, cz + 0.02];
  softCube(aft.dark, 0.12, 0.05, 0.12, base[0], base[1], base[2], 0.016);
  cone(aft.dark, add(base, [0, 0.02, 0]), add(base, [0, 0.07, 0]), 0.045, 0.02, 8);
  const grip = [base[0], base[1] + 0.21, base[2] - 0.03];
  rod(aft.dark, add(base, [0, 0.06, 0]), grip, 0.022, 8);
  cone(aft.dark, grip, add(grip, [0, 0.03, -0.01]), 0.026, 0.018, 8);
  softCube(aft.duct, 0.02, 0.014, 0.02, grip[0], grip[1] + 0.02, grip[2] + 0.022, 0.006, 1);
}

// The CCTV monitor over the window: its bezel, and the screen that shows the camera on the roof,
// with a shutter over it while it is switched off.
function monitor(zone, aft) {
  const [mx, my, mz] = MONITOR.at;
  const [bw, bh] = MONITOR.bezel;
  const [sw, sh] = MONITOR.screen;
  softCube(aft.console, bw, bh, mz - AFT, mx, my, (mz + AFT) / 2, 0.018, 3);
  const M = face([mx, my, mz], X, Y);
  faced(aft, 'monitor', [M.at(-bw / 2, -bh / 2, 0.002), M.at(bw / 2, -bh / 2, 0.002), M.at(bw / 2, bh / 2, 0.002), M.at(-bw / 2, bh / 2, 0.002)], undefined, 0.016);
  moulding(aft.dark, M, rounded(-sw / 2, sw / 2, 0.025 - sh / 2, 0.025 + sh / 2, 0.008, 2), halfRound(0.016, 0.013));
  const into = bin();
  const sy = my - sh / 2 + 0.025;
  card(into, [[mx - sw / 2, sy, mz + 0.006], [mx + sw / 2, sy, mz + 0.006], [mx + sw / 2, sy + sh, mz + 0.006], [mx - sw / 2, sy + sh, mz + 0.006]]);
  const screen = mesh(zone, into, basic('#0B1118'), 'twinhull-aft-screen');
  screen.userData.outside = 'screen';
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: canvasTex(256, 196, (pen, w, h) => {
    pen.fillStyle = '#05080C';
    pen.fillRect(0, 0, w, h);
    text(pen, 'CAM 1 AFT', w / 2, h * 0.42, { font: `700 30px ${FACE}`, color: '#5A7AA8', align: 'center', base: 'middle' });
    text(pen, 'STANDBY', w / 2, h * 0.62, { font: `700 22px ${FACE}`, color: '#3E5A80', align: 'center', base: 'middle' });
  }), toneMapped: false, fog: false }));
  cover.position.set(mx, sy + sh / 2, mz + 0.009);
  cover.visible = false;
  cover.name = 'twinhull-aft-cover';
  zone.add(cover);
  hitBox(zone, 'twinhull-aft-monitor', bw + 0.04, bh + 0.04, 0.12, mx, my, mz);
  return { screen, cover };
}

// The lockers each side (frame 36): white doors in a grid, each with a latch, the top a shelf.
function lockers(aft) {
  for (const side of [1, -1]) {
    const [z0, z1] = LOCKER.z;
    const x = side * LOCKER.face;
    const back = side * 1.38;
    cube(aft.locker, Math.abs(back - x), LOCKER.high, z1 - z0, (x + back) / 2, POD + LOCKER.high / 2, (z0 + z1) / 2);
    cube(aft.kick, 0.012, 0.08, z1 - z0, x - side * 0.006, POD + 0.04, (z0 + z1) / 2);
    cube(aft.frame, Math.abs(back - x) + 0.03, 0.03, z1 - z0 + 0.02, (x + back) / 2 - side * 0.015, POD + LOCKER.high + 0.015, (z0 + z1) / 2);
    const F = side > 0 ? face([x - 0.002, POD + 0.08, (z0 + z1) / 2], Z, Y) : face([x + 0.002, POD + 0.08, (z0 + z1) / 2], [0, 0, -1], Y);
    const cw = (z1 - z0) / LOCKER.cols;
    const rh = (LOCKER.high - 0.08) / LOCKER.rows;
    const wide = z1 - z0;
    const tall = LOCKER.high - 0.08;
    const name = side > 0 ? 'lockP' : 'lockS';
    // A part of the painted face, from (u0, v0) to (u1, v1) metres across and up it, `off` out.
    const ticket = (u0, v0, u1, v1, off) => painted(aft.atlas, name, [F.at(u0, v0, off), F.at(u1, v0, off), F.at(u1, v1, off), F.at(u0, v1, off)], [u0 / wide + 0.5, v0 / tall, u1 / wide + 0.5, v1 / tall]);
    card(aft.dark, [F.at(-wide / 2, 0, 0.001), F.at(wide / 2, 0, 0.001), F.at(wide / 2, tall, 0.001), F.at(-wide / 2, tall, 0.001)]);
    for (let c = 0; c < LOCKER.cols; c += 1) for (let r = 0; r < LOCKER.rows; r += 1) {
      const u = -wide / 2 + cw * c;
      const v = rh * r;
      // Its door, rounded, a dark gap round it; its number and its card on it; its latch.
      soft(aft.locker, F.at(u + cw / 2, v + rh / 2, 0.004), [F.r, F.up, F.n], [cw / 2 - 0.005, rh / 2 - 0.005, 0.01], 0.008, 1);
      ticket(u + cw * 0.32 + 0.01, v + rh - 0.0967 - 0.0133, u + cw * 0.68 + 0.01, v + rh - 0.0667, 0.0152);
      ticket(u + cw * 0.25 + 0.01, v + rh * 0.28 - 0.01, u + cw * 0.75 + 0.01, v + rh * 0.58 - 0.01, 0.0152);
      soft(aft.steel, F.at(u + cw * 0.5, v + rh * 0.88, 0.022), [F.r, F.up, F.n], [0.06, 0.008, 0.006], 0.0055, 1);
      for (const k of [-0.045, 0.045]) rod(aft.steel, F.at(u + cw * 0.5 + k, v + rh * 0.88, 0.012), F.at(u + cw * 0.5 + k, v + rh * 0.88, 0.02), 0.004, 6);
    }
  }
}

// The fold-down jump seat on the starboard wall (JUMP): its back on the wall, the pan on folding
// legs, a lap belt.
function jumpSeat(aft) {
  const [ex, , ez] = JUMP.eye;
  const wall = -wallX(ez, POD + 0.6) + 0.04;
  const pan = POD + 0.46;
  const [z0, z1] = [ez - 0.19, ez + 0.21];
  const across = (wall + ex + 0.12) / 2 + 0.03;
  softCube(aft.dark, 0.03, 0.9, 0.44, wall + 0.015, POD + 0.95, ez + 0.01, 0.013);
  for (const k of [-1, 0, 1]) softCube(aft.seat, 0.07, 0.62, 0.1255, wall + 0.065, POD + 0.86, ez + 0.01 + k * 0.127, 0.024, 2);
  softCube(aft.seat, 0.07, 0.16, 0.3, wall + 0.06, POD + 1.32, ez + 0.01, 0.032, 3);
  softCube(aft.dark, 0.4, 0.04, z1 - z0, across, pan - 0.02, ez + 0.01, 0.015);
  for (const k of [-1, 0, 1]) softCube(aft.seat, 0.38, 0.07, 0.1255, across, pan + 0.035, ez + 0.01 + k * 0.127, 0.024, 2);
  const frontX = ex + 0.12;
  for (const z of [z0 + 0.03, z1 - 0.03]) {
    rod(aft.steel, [frontX, pan - 0.03, z], [frontX - 0.04, POD + 0.01, z], 0.015, 6);
    rod(aft.steel, [wall + 0.04, pan - 0.03, z], [wall + 0.04, POD + 0.3, z], 0.014, 6);
    rod(aft.steel, [wall + 0.04, POD + 0.3, z], [frontX - 0.02, pan - 0.04, z], 0.01, 5);
  }
  rod(aft.steel, [frontX - 0.04, POD + 0.01, z0 + 0.03], [frontX - 0.04, POD + 0.01, z1 - 0.03], 0.012, 5);
  for (const z of [z0 + 0.02, z1 - 0.02]) strap(aft.webRed, [wall + 0.1, pan + 0.075, z], [ex + 0.02, pan + 0.075, ez + (z < ez ? -0.03 : 0.03)], 0.04, Y);
  disc(aft.steel, [ex + 0.03, pan + 0.08, ez], Y, 0.03, 8);
  for (const z of [z0 + 0.02, z1 - 0.02]) cube(aft.steel, 0.03, 0.12, 0.03, wall + 0.03, pan, z);
}

// The aft station's ceiling: the dome lamp, two vents, the grab rails along the walls, the
// extinguisher on the port wall.
function ceiling(aft, fd) {
  const [lx, , lz] = DOME.at;
  // Recessed flush in the lining: a thin bezel and its lens, nothing hanging into the eye's way.
  moulding(aft.frame, face([lx, POD_CEIL - 0.002, lz], X, Z), circle(0.128, 32), halfRound(0.042, 0.014));
  disc(aft.lens, [lx, POD_CEIL - 0.008, lz], [0, -1, 0], 0.13, 16);
  for (const z of [-1.1, 1.75]) {
    const heap = z < SPLIT ? aft : fd;
    disc(heap.dark, [0, POD_CEIL - 0.006, z], [0, -1, 0], 0.07, 10);
    moulding(heap.frame, face([0, POD_CEIL - 0.002, z], X, Z), circle(0.068, 24), halfRound(0.022, 0.01));
  }
  for (const side of [1, -1]) {
    const y = POD + 1.45;
    const pts = [-1.35, -0.7, -0.1].map((z) => [side * (wallX(z, y) - 0.05), y, z]);
    closed(aft.grab, pts, 0.016);
    for (const p of pts) rod(aft.grab, p, [side * (wallX(p[2], y) + 0.02), y, p[2]], 0.012, 5);
  }
  // The extinguisher, red, in its bracket on the port wall.
  const ex = [wallX(0.75, POD + 0.4) - 0.1, POD + 0.18, 0.75];
  rod(aft.duct, ex, add(ex, [0, 0.42, 0]), 0.06, 10);
  cone(aft.duct, add(ex, [0, 0.42, 0]), add(ex, [0, 0.44, 0]), 0.06, 0.048);
  cone(aft.duct, add(ex, [0, 0.44, 0]), add(ex, [0, 0.452, 0]), 0.048, 0.024);
  cone(aft.dark, add(ex, [0, 0.45, 0]), add(ex, [0, 0.5, 0]), 0.025, 0.02, 6);
  rod(aft.dark, add(ex, [0, 0.49, 0]), add(ex, [-0.08, 0.47, 0.02]), 0.012, 5);
  for (const dy of [0.1, 0.32]) cube(aft.steel, 0.1, 0.03, 0.15, ex[0] + 0.03, ex[1] + dy, ex[2]);
}

// The pilot's seat: base and rails, the pan, the back leaning back, the headrest, side rails, the
// five-point harness in yellow and red (frames 25, 29, 32).
function pilotSeat(zone, fd) {
  const S = SEAT;
  const cover = bin();
  const third = (S.half * 2 - 0.006) / 4;
  const up = [0, Math.cos(S.lean), -Math.sin(S.lean)];
  const fwd = [0, Math.sin(S.lean), Math.cos(S.lean)];
  const base = [0, S.pan + 0.03, S.back];
  softCube(fd.dark, 0.32, S.pan - POD - 0.08, 0.36, 0, (S.pan + POD - 0.08) / 2, 3.7, 0.03, 3);
  for (const x of [-0.17, 0.17]) {
    rod(fd.steel, [x, POD + 0.02, 3.3], [x, POD + 0.02, 4.0], 0.018, 6);
    cube(fd.kick, 0.06, 0.03, 0.08, x, POD + 0.015, 3.33);
  }
  // The pan, its front a little high, on a dark shell, with its stitched channels.
  const panAxes = [X, [0, Math.cos(0.06), Math.sin(0.06)], [0, -Math.sin(0.06), Math.cos(0.06)]];
  soft(fd.dark, [0, S.pan - 0.04, (S.front + S.back) / 2], panAxes, [S.half + 0.02, 0.035, (S.front - S.back) / 2 + 0.02], 0.026, 3);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) soft(cover, [k * (third + 0.002), S.pan + 0.026, (S.front + S.back) / 2 + 0.01], panAxes, [third / 2, 0.052, (S.front - S.back) / 2], 0.026, 3);
  // The back: a shell in seat blue (never a black slab seen from aft), its cushion in a brighter
  // cover with stitched channels, bolsters at each side, a frame of steel tube down its back, and a
  // shaped headrest, a pad with a cheek angled in at each side.
  soft(fd.seat, add(add(base, up, 0.46), fwd, -0.06), [X, up, fwd], [S.half + 0.02, 0.47, 0.03], 0.028, 3);
  const channel = (2 * (S.half - 0.03) - 0.006) / 4;
  for (const k of [-1.5, -0.5, 0.5, 1.5]) soft(cover, add(add(base, up, 0.45), X, k * (channel + 0.002)), [X, up, fwd], [channel / 2, 0.4, 0.052], 0.024, 3);
  for (const side of [-1, 1]) {
    const lean = [Math.cos(side * 0.4), 0, Math.sin(side * 0.4)];
    soft(cover, add(add(add(base, up, 0.4), fwd, 0.07), X, side * (S.half - 0.015)), [lean, up, cross(lean, up)], [0.027, 0.3, 0.052], 0.024, 3);
    closed(fd.steel, [add(add(add(base, up, 0.04), fwd, -0.1), X, side * 0.17), add(add(add(base, up, 0.9), fwd, -0.1), X, side * 0.17)], 0.011);
  }
  soft(fd.seat, add(add(base, up, 1.0), fwd, -0.04), [X, up, fwd], [0.16, 0.11, 0.035], 0.033, 3);
  soft(cover, add(add(base, up, 1.0), fwd, 0.012), [X, up, fwd], [0.12, 0.09, 0.04], 0.036, 3);
  for (const side of [-1, 1]) {
    const lean = [Math.cos(side * 0.6), 0, Math.sin(side * 0.6)];
    soft(cover, add(add(add(base, up, 1.0), fwd, 0.04), X, side * 0.145), [lean, up, cross(lean, up)], [0.04, 0.085, 0.03], 0.028, 3);
  }
  for (const x of [-0.06, 0.06]) rod(fd.steel, add(add(base, up, 0.86), X, x), add(add(base, up, 0.92), X, x), 0.008, 5);
  // The side rails.
  for (const side of [-1, 1]) {
    const x = side * (S.half + 0.05);
    pipe(fd.steel, [[x, S.pan + 0.03, S.back + 0.05], [x, S.pan + 0.18, S.back + 0.08], [x, S.pan + 0.18, S.front - 0.12], [x, S.pan + 0.03, S.front - 0.08]], 0.014, 6);
  }
  // The harness: shoulder straps over the back, lap belts from the pan's sides, the crotch strap,
  // all to the buckle.
  const buckle = [0, S.pan + 0.09, S.front - 0.16];
  for (const side of [-1, 1]) {
    const top = add(add(add(base, up, 0.86), fwd, 0.056), X, side * 0.085);
    const low = add(add(add(base, up, 0.12), fwd, 0.056), X, side * 0.06);
    strap(fd.webYellow, top, low, 0.05, fwd);
    strap(fd.webYellow, low, add(buckle, [side * 0.03, 0, -0.02]), 0.05, Y);
    strap(fd.webRed, [side * (S.half - 0.01), S.pan + 0.08, S.back + 0.08], add(buckle, [side * 0.035, 0, 0]), 0.05, Y);
  }
  strap(fd.webRed, [0, S.pan + 0.08, S.front], buckle, 0.05, Y);
  cone(fd.steel, add(buckle, [0, -0.004, 0]), add(buckle, [0, 0.01, 0]), 0.041, 0.035);
  cone(fd.dark, add(buckle, [0, 0.01, 0]), add(buckle, [0, 0.017, 0]), 0.024, 0.019);
  mesh(zone, cover, own().cover, 'twinhull-pilot-cover');
}

// The panel across the nose: its face, its wings angled in at each end, the body down to the floor
// with the footwell under it, the glare shield over it.
function panel(fd) {
  const P = PANEL;
  // The face whole across the displays, its two ends cut down to END of its height so the bows'
  // decks show past it from the seat (the ray from the eye to a deck at z 7.0 crosses it at 1.02).
  const piece = (ua, ub, top) => faced(fd, 'panel', [DASH.at(ua, 0), DASH.at(ub, 0), DASH.at(ub, top * DASH_LONG), DASH.at(ua, top * DASH_LONG)], [(ua + P.half) / (2 * P.half), 0, (ub + P.half) / (2 * P.half), top]);
  piece(-P.half + END.wide, P.half - END.wide, 1);
  piece(P.half - END.wide, P.half, END.top);
  piece(-P.half, -P.half + END.wide, END.top);
  // The body under the face, down to the floor outside the footwell.
  const well = 0.45;
  for (const side of [-1, 1]) {
    const x0 = side * well;
    const x1 = side * P.half;
    const [left, right] = x0 > x1 ? [x0, x1] : [x1, x0];
    card(fd.console, [[left, POD, P.foot[1]], [right, POD, P.foot[1]], [right, P.foot[0], P.foot[1]], [left, P.foot[0], P.foot[1]]]);
    quad(fd.dark, [[x0, POD, P.foot[1]], [x0, P.foot[0], P.foot[1]], [x0, P.foot[0], 4.95], [x0, POD, 4.95]], [-side, 0, 0]);
  }
  for (const x of [-well, well]) rod(fd.kick, [x, POD, P.foot[1] + 0.002], [x, P.foot[0], P.foot[1] + 0.002], 0.013, 10);
  quad(fd.dark, [[-well, POD, 4.95], [well, POD, 4.95], [well, P.foot[0], 4.95], [-well, P.foot[0], 4.95]], [0, 0, -1]);
  quad(fd.dark, [[-well, P.foot[0], P.foot[1]], [well, P.foot[0], P.foot[1]], [well, P.foot[0], 4.95], [-well, P.foot[0], 4.95]], [0, -1, 0]);
  cube(fd.kick, 2 * P.half, 0.012, 0.03, 0, P.foot[0] - 0.006, P.foot[1] - 0.01);
  // The wings, from the face's ends to the walls.
  const wingZ = [4.25, 4.37];
  for (const side of [1, -1]) {
    const xo = side * (wallX(wingZ[0], P.foot[0]) - 0.02);
    const xt = side * (wallX(wingZ[1], P.head[0]) - 0.03);
    const xf = side * (wallX(wingZ[0], POD + 0.05) - 0.02);
    const inner = side * P.half;
    if (side > 0) {
      faced(fd, 'wingP', [[xo, P.foot[0], wingZ[0]], [inner, P.foot[0], P.foot[1]], [inner, P.head[0], P.head[1]], [xt, P.head[0], wingZ[1]]]);
      card(fd.console, [[xf, POD, wingZ[0]], [inner, POD, P.foot[1]], [inner, P.foot[0], P.foot[1]], [xo, P.foot[0], wingZ[0]]]);
    } else {
      faced(fd, 'wingS', [[inner, P.foot[0], P.foot[1]], [xo, P.foot[0], wingZ[0]], [xt, P.head[0], wingZ[1]], [inner, P.head[0], P.head[1]]]);
      card(fd.console, [[inner, POD, P.foot[1]], [xf, POD, wingZ[0]], [xo, P.foot[0], wingZ[0]], [inner, P.foot[0], P.foot[1]]]);
    }
  }
  // The glare shield: a hood over the displays only, from the lip to HOOD.fore, narrowing toward its
  // forward edge, so the bows' decks and lamps stand clear of it from the seat. Its top, the lip's
  // face, its underside and a rolled edge.
  const wide = [HOOD.lip, HOOD.edge];
  const e = 0.016;
  const H = face([0, P.shield - 0.07, 0], X, [0, 0, -1]);
  // Its outline, [x, -z], drawn in by the edge that rolls off it, the corners cut round.
  const turn = ([x, z], [ax, az], [bx, bz]) => [0, 0.5, 1].map((t) => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * x + t * t * bx, -((1 - t) ** 2 * az + 2 * t * (1 - t) * z + t * t * bz)]);
  const [lx, lz, ex, ez] = [wide[0] - e, P.lip + e, wide[1] - e, HOOD.fore - e];
  const half = [...turn([lx, lz], [lx - 0.03, lz], [lx - 0.01, lz + 0.03]), ...turn([ex, ez], [ex + 0.01, ez - 0.03], [ex - 0.03, ez])];
  const rim = [...half, ...half.slice().reverse().map(([x, v]) => [-x, v])];
  moulding(fd.hood, H, rim, [[0, 0.07], [e * 0.4, 0.0685], [e * 0.75, 0.0645], [e, 0.055], [e, 0.012], [e * 0.6, 0]]);
  plate(fd.hood, rim.map(([x, v]) => [x, -v]), P.shield, 1);
  plate(fd.dark, rim.map(([x, v]) => [x, -v]), P.shield - 0.07, -1);
}

// The three displays on the panel's face.
function screens(zone, fd) {
  const s = SCREENS.side / 2;
  const bezel = (u, v, half, w) => moulding(fd.dark, face(DASH.at(u, v), DASH.r, DASH.up), rounded(-half, half, -half, half, 0.008, 2), halfRound(w, 0.013));
  for (const u of [SCREENS.nav, SCREENS.sessions, SCREENS.drives]) bezel(u, SCREENS.v, s, 0.025);
  for (const v of [SCREENS.planV, SCREENS.attV]) bezel(SCREENS.strip, v, SCREENS.small / 2, 0.018);
  const square = (u) => [DASH.at(u - s, SCREENS.v - s, 0.004), DASH.at(u + s, SCREENS.v - s, 0.004), DASH.at(u + s, SCREENS.v + s, 0.004), DASH.at(u - s, SCREENS.v + s, 0.004)];
  const q = SCREENS.small / 2;
  const small = (u, v) => [DASH.at(u - q, v - q, 0.004), DASH.at(u + q, v - q, 0.004), DASH.at(u + q, v + q, 0.004), DASH.at(u - q, v + q, 0.004)];
  return {
    nav: display(zone, 'twinhull-nav', square(SCREENS.nav), [384, 384]),
    sessions: display(zone, 'twinhull-screen', square(SCREENS.sessions), [512, 512]),
    drives: display(zone, 'twinhull-drives', square(SCREENS.drives), [384, 384]),
    plan: display(zone, 'twinhull-plan', small(SCREENS.strip, SCREENS.planV), [320, 320]),
    attitude: display(zone, 'twinhull-attitude', small(SCREENS.strip, SCREENS.attV), [320, 320]),
  };
}

// The pedestal of round dials between the knees, their bezels standing proud of its face, a
// compass on top; the centre stick in front of it; the pedals either side.
function pedestal(zone, fd) {
  const [px, pz] = PEDESTAL.at;
  const up = unit(PEDESTAL.lean);
  const fwd = cross(X, up);
  const [hx, hy, hz] = PEDESTAL.half;
  const centre = [px, POD + hy * up[1] - 0.02, pz];
  soft(fd.dark, centre, [X, up, fwd], [hx, hy, hz], 0.018, 3);
  const F = face(add(add(centre, up, -hy), fwd, -hz), [-1, 0, 0], up);
  faced(fd, 'pedestal', [F.at(-hx, 0, 0.001), F.at(hx, 0, 0.001), F.at(hx, 2 * hy, 0.001), F.at(-hx, 2 * hy, 0.001)], undefined, 0.013);
  const crown = add(centre, up, hy);
  softCube(fd.dark, 0.14, 0.07, 0.1, crown[0], crown[1] + 0.03, crown[2] + 0.02, 0.026, 3);
  disc(fd.lens, [crown[0], crown[1] + 0.04, crown[2] - 0.031], [0, 0, -1], 0.03, 10);
  // The centre stick: a boot on the floor, then the shaft and grip with its red button in a group
  // idle rocks about the boot (frame 25).
  const foot = [0, POD, 4.0];
  const pivot = add(foot, [0, 0.08, 0]);
  cone(fd.dark, foot, pivot, 0.07, 0.025, 10);
  const stick = new THREE.Group();
  stick.position.set(...pivot);
  stick.name = 'twinhull-stick';
  zone.add(stick);
  const grip = sub([0, POD + 0.62, 3.93], pivot);
  const shaft = bin();
  rod(shaft, [0, 0, 0], grip, 0.014, 8);
  mesh(stick, shaft, std('#9EA3A8', { rough: 0.35, metal: 0.7, flat: false }));
  const head = bin();
  cone(head, grip, add(grip, [0, 0.14, -0.015]), 0.025, 0.022, 8);
  cone(head, add(grip, [0, 0.14, -0.015]), add(grip, [0, 0.152, -0.016]), 0.022, 0.012, 8);
  cone(head, add(grip, [0, -0.012, 0.001]), grip, 0.018, 0.03, 8);
  softCube(head, 0.012, 0.03, 0.02, grip[0], grip[1] + 0.09, grip[2] + 0.022, 0.0055);
  mesh(stick, head, std('#1C1E20', { rough: 0.6 }));
  const button = bin();
  softCube(button, 0.02, 0.014, 0.02, grip[0], grip[1] + 0.128, grip[2] + 0.004, 0.0065);
  mesh(stick, button, std('#C42A20', { rough: 0.5, flat: false }));
  for (const side of [-1, 1]) {
    const x = side * 0.18;
    rod(fd.steel, [x, POD + 0.3, 4.62], [x, POD + 0.12, 4.38], 0.012, 6);
    soft(fd.dark, [x, POD + 0.12, 4.36], [X, unit([0, 0.82, -0.57]), unit([0, 0.57, 0.82])], [0.035, 0.08, 0.009], 0.008);
  }
  return stick;
}

// The throttle quadrant at the right hand: a column, its head with the slots, and two levers on a
// common pivot, each in a group of its own that idle turns.
function quadrant(zone, fd) {
  const Q = QUADRANT;
  const [x0, x1] = Q.x;
  const [z0, z1] = Q.z;
  const cx = (x0 + x1) / 2;
  softCube(fd.dark, 0.14, Q.top - POD - 0.12, 0.22, cx, (Q.top - 0.12 + POD) / 2, (z0 + z1) / 2, 0.024, 3);
  softCube(fd.console, x1 - x0, 0.12, z1 - z0, cx, Q.top - 0.06, (z0 + z1) / 2, 0.018, 3);
  faced(fd, 'quadrant', [[x1, Q.top + 0.001, z0], [x0, Q.top + 0.001, z0], [x0, Q.top + 0.001, z1], [x1, Q.top + 0.001, z1]], undefined, 0.016);
  const shaft = std('#9EA3A8', { rough: 0.35, metal: 0.7, flat: false });
  const knobs = [std('#1C1E20', { rough: 0.5, flat: false }), std('#2B4A7A', { rough: 0.5, flat: false })];
  const levers = Q.levers.map((x, i) => {
    const g = new THREE.Group();
    g.position.set(x, Q.pivot[0], Q.pivot[1]);
    g.name = `twinhull-throttle-${i + 1}`;
    zone.add(g);
    const a = bin();
    rod(a, [0, 0, 0], [0, 0.24, 0], 0.011, 6);
    mesh(g, a, shaft);
    const b = bin();
    softCube(b, 0.06, 0.036, 0.046, 0, 0.255, 0, 0.015, 3);
    cone(b, [-0.03, 0.255, 0], [-0.045, 0.255, 0], 0.017, 0.012, 6);
    mesh(g, b, knobs[i]);
    return g;
  });
  hitBox(zone, 'twinhull-throttle', x1 - x0 + 0.08, 0.42, z1 - z0 + 0.1, cx, Q.top + 0.08, (z0 + z1) / 2);
  return levers;
}

// The lift lever at the left hand, collective-style: its box on the seat's side, the arm, the twist
// grip with its switch box, in a group idle raises.
function collective(zone, fd) {
  const C = COLLECTIVE;
  softCube(fd.dark, 0.08, 0.12, 0.18, C.pivot[0], C.pivot[1] - 0.04, C.pivot[2], 0.018, 3);
  const g = new THREE.Group();
  g.position.set(...C.pivot);
  g.name = 'twinhull-lift-lever';
  zone.add(g);
  const grip = sub(C.grip, C.pivot);
  const arm = bin();
  rod(arm, [0, 0, 0], grip, 0.016, 8);
  mesh(g, arm, std('#2F6FB0', { rough: 0.4, metal: 0.4, flat: false }));
  const head = bin();
  rod(head, grip, add(grip, unit(grip), 0.12), 0.024, 8);
  cone(head, add(grip, unit(grip), 0.12), add(grip, unit(grip), 0.13), 0.024, 0.014);
  softCube(head, 0.06, 0.05, 0.07, grip[0], grip[1] + 0.03, grip[2] - 0.03, 0.014, 3);
  mesh(g, head, std('#1C1E20', { rough: 0.6 }));
  const tip = bin();
  for (const dx of [-0.015, 0.015]) softCube(tip, 0.016, 0.012, 0.016, grip[0] + dx, grip[1] + 0.058, grip[2] - 0.03, 0.005, 1);
  mesh(g, tip, std('#C42A20', { rough: 0.5 }));
  const reach = add(C.pivot, grip, 0.55);
  hitBox(zone, 'twinhull-lift', 0.16, 0.32, 0.62, reach[0] + 0.03, reach[1] + 0.06, reach[2] + 0.04);
  return g;
}

// The overhead console over the pilot's head (frame 30): its body hung under the canopy's crown,
// its painted face, rows of toggles with guards standing down from it, and the cabin lamps' switch
// in a group of its own.
function overhead(zone, fd) {
  const O = OVER;
  const [cx, cz] = O.at;
  const [hx, hz] = O.half;
  softCube(fd.switch, 2 * hx, O.thick, 2 * hz, cx, O.y + O.thick / 2, cz, 0.022, 3);
  // Seen from below with its aft edge at the top.
  faced(fd, 'overhead', [[hx, O.y - 0.001, cz + hz], [-hx, O.y - 0.001, cz + hz], [-hx, O.y - 0.001, cz - hz], [hx, O.y - 0.001, cz - hz]], undefined, 0.018);
  for (const z of [cz - hz + 0.06, cz + hz - 0.06]) rod(fd.dark, [0, O.y + O.thick, z], [0, skin(z, 0.5, BOW)[1], z], 0.018, 6);
  // The spine along the crown it hangs from.
  const spine = [];
  for (let z = CANOPY.aft; z <= CANOPY.post + 1e-6; z += 0.25) spine.push(skin(z, 0.5, BOW));
  pipe(fd.dark, spine, 0.02, 6);
  // The cabin lamps' switch: its bat, its yellow guards, its tell-tale.
  const [sx, sz] = LIGHTS_SWITCH;
  const g = new THREE.Group();
  g.position.set(sx, O.y - 0.006, sz);
  g.name = 'twinhull-cabin-switch';
  zone.add(g);
  const bat = bin();
  rod(bat, [0, 0, 0], [0, -0.05, 0], 0.006, 6);
  cube(bat, 0.016, 0.014, 0.016, 0, -0.054, 0);
  mesh(g, bat, std('#D8DCDF', { rough: 0.3, metal: 0.6 }));
  const guard = bin();
  for (const s of [-1, 1]) cube(guard, 0.006, 0.055, 0.05, sx + s * 0.03, O.y - 0.028, sz);
  mesh(zone, guard, std('#E8C21E', { rough: 0.5 }), 'twinhull-cabin-guard');
  const tell = bin();
  disc(tell, [sx + 0.055, O.y - 0.003, sz], [0, -1, 0], 0.011, 8);
  const tellMaterial = basic('#58E07A');
  mesh(zone, tell, tellMaterial, 'twinhull-cabin-tell');
  hitBox(zone, 'twinhull-cabin-lights', 0.14, 0.1, 0.12, sx, O.y - 0.03, sz);
  return { bat: g, tell: tellMaterial };
}

// The side consoles on the sills (frame 32): each a deep top along the wall, the port one a shelf
// over the hatch, the starboard one down to the floor, with breakers standing up from them and two
// comm boxes on the starboard one.
function sideConsoles(fd) {
  const [z0, z1] = SIDE.z;
  const N = 8;
  for (const side of [1, -1]) {
    const low = side > 0 ? SIDE.low : POD;
    const rows = Array.from({ length: N + 1 }, (_, i) => {
      const z = z0 + ((z1 - z0) * i) / N;
      const xo = side * (sideX(z) + 0.01);
      const xi = side * (sideX(z) - SIDE.deep);
      // The top slopes to the inner edge, which rolls over into the face below: `roll` is that edge.
      const [outer, inner, down] = [[xo, SILL - 0.01, z], [xi, SILL - 0.07, z], [xi, SILL - 0.1, z]];
      const near = add(inner, sub(outer, inner), 0.03 / Math.abs(xo - xi));
      const roll = [0, 0.25, 0.5, 0.75, 1].map((t) => add(add(add([0, 0, 0], near, (1 - t) ** 2), inner, 2 * t * (1 - t)), down, t * t));
      return { z, xo, xi, outer, near, roll, down };
    });
    eased(fd.switch, (into) => {
      for (let i = 0; i < N; i += 1) for (let k = 0; k < 4; k += 1) {
        const [a, b] = [rows[i].roll, rows[i + 1].roll];
        quad(into, [a[k], b[k], b[k + 1], a[k + 1]], [-side, 1, 0]);
      }
    }, 1);
    for (let i = 0; i < N; i += 1) {
      const [a, b] = [rows[i], rows[i + 1]];
      const f = [0, i / N, 1, (i + 1) / N];
      // Seen from the seat, forward at the top: the port one's left edge is its outer one.
      if (side > 0) faced(fd, 'sideP', [a.outer, a.near, b.near, b.outer], f);
      else faced(fd, 'sideS', [a.near, a.outer, b.outer, b.near], f);
      quad(fd.switch, [a.down, b.down, [b.xi, low, b.z], [a.xi, low, a.z]], [-side, 0, 0]);
      if (side > 0) quad(fd.switch, [[a.xi, low, a.z], [b.xi, low, b.z], [b.xo, low, b.z], [a.xo, low, a.z]], [0, -1, 0]);
    }
    const [a] = rows;
    const end = [a.outer, ...a.roll, [a.xi, low, a.z], [a.xo, low, a.z]];
    for (let k = 1; k < end.length - 1; k += 2) quad(fd.switch, [end[0], end[k], end[k + 1], end[Math.min(k + 2, end.length - 1)]], [0, 0, -1]);
    cube(fd.kick, 0.012, 0.06, z1 - z0, rows[N / 2].xi - side * 0.004, low + 0.03, (z0 + z1) / 2);
  }
  // The comm boxes, on the starboard console's aft end.
  for (const [n, z] of [[1, z0 + 0.14], [2, z0 + 0.38]]) {
    const x = -(sideX(z) - 0.03) + 0.13;
    const y = SILL - 0.02;
    softCube(fd.console, 0.17, 0.08, 0.24, x, y + 0.04, z, 0.014, 3);
    faced(fd, `comm${n}`, [[x + 0.085, y + 0.081, z - 0.12], [x - 0.085, y + 0.081, z - 0.12], [x - 0.085, y + 0.081, z + 0.12], [x + 0.085, y + 0.081, z + 0.12]], undefined, 0.012);
    for (const k of [-0.065, 0.07]) cone(fd.dark, [x + 0.045, y + 0.08, z + k], [x + 0.045, y + 0.105, z + k], 0.0155, 0.0125, 14);
  }
}

// The floor hatch to port of the seat (frame 22): the shaft's lining down to the bay's ceiling, a
// padded coaming round it, the ladder's last rung and its rails standing up as grab hoops, the lid
// standing open aft on its hinge with a stay, and the yellow grab handle forward of it.
function hatch(zone, fd) {
  const [hx, hz] = HATCH.at;
  const h = HATCH.half;
  const rim = HATCH.rim;
  const low = POD - 0.35;
  quad(fd.plain, [[hx - h, low, hz - h], [hx + h, low, hz - h], [hx + h, POD, hz - h], [hx - h, POD, hz - h]], Z);
  quad(fd.plain, [[hx - h, low, hz + h], [hx + h, low, hz + h], [hx + h, POD, hz + h], [hx - h, POD, hz + h]], [0, 0, -1]);
  quad(fd.plain, [[hx - h, low, hz - h], [hx - h, low, hz + h], [hx - h, POD, hz + h], [hx - h, POD, hz - h]], X);
  quad(fd.plain, [[hx + h, low, hz - h], [hx + h, low, hz + h], [hx + h, POD, hz + h], [hx + h, POD, hz - h]], [-1, 0, 0]);
  // The coaming: white with blue squares, a dark pad along its forward and outboard edges.
  const top = POD + 0.05;
  moulding(fd.panel, face([hx, POD, hz], X, [0, 0, -1]), rounded(-h, h, -h, h, 0.012, 3), [[0, 0], [0, 0.038], [0.004, 0.046], [0.013, 0.05], [rim - 0.016, 0.05], [rim - 0.005, 0.045], [rim, 0.034], [rim, 0]]);
  rod(fd.seat, [hx - h, top + 0.025, hz + h + 0.035], [hx + h, top + 0.025, hz + h + 0.035], 0.035, 8);
  rod(fd.seat, [hx + h + 0.035, top + 0.02, hz - h], [hx + h + 0.035, top + 0.02, hz + h], 0.03, 8);
  // The ladder's last rung in the shaft, its rails rising out of it and bending over onto the coaming.
  const lz = hz + h - 0.06;
  for (const x of [hx - 0.24, hx + 0.24]) pipe(fd.grab, [[x, low, lz], [x, POD + 0.5, lz], [x, POD + 0.58, lz + 0.06], [x, top, lz + 0.1]], 0.018, 6);
  rod(fd.steel, [hx - 0.24, POD - 0.15, lz], [hx + 0.24, POD - 0.15, lz], 0.016, 6);
  // The lid, standing open aft on its hinge: its outer face (now facing aft) and its padded inner face.
  const hinge = [hx, top, hz - h - 0.005];
  const a = HATCH.open;
  const length = [0, Math.sin(a), Math.cos(a)];
  const outer = [0, Math.cos(a), -Math.sin(a)];
  const centre = add(add(hinge, length, h), outer, -0.02);
  soft(fd.plain, centre, [X, length, outer], [h - 0.01, h - 0.01, 0.02], 0.018, 3);
  const pad = (h - 0.07) / 2;
  for (const u of [-1, 1]) for (const v of [-1, 1]) soft(fd.seat, add(add(add(centre, outer, -0.022), X, u * pad), length, v * pad), [X, length, outer], [pad - 0.001, pad - 0.001, 0.014], 0.013, 2);
  soft(fd.steel, add(add(hinge, length, h * 1.3), outer, 0.015), [X, length, outer], [0.09, 0.015, 0.012], 0.01);
  for (const x of [hx - h + 0.08, hx + h - 0.08]) rod(fd.steel, [x - 0.06, hinge[1], hinge[2]], [x + 0.06, hinge[1], hinge[2]], 0.016, 6);
  rod(fd.steel, add(add(hinge, length, h * 1.1), X, h - 0.05), [hx + h - 0.05, POD + 0.01, hinge[2] - 0.38], 0.008, 5);
  // The grab handle forward of the opening (frame 22's yellow handle).
  cube(fd.dark, 0.28, 0.006, 0.1, hx, POD + 0.003, hz + h + rim + 0.1);
  softCube(fd.grab, 0.22, 0.03, 0.05, hx, POD + 0.015, hz + h + rim + 0.1, 0.014, 3);
  hitBox(zone, 'twinhull-hatch', 2 * (h + rim), 0.16, 2 * (h + rim), hx, POD + 0.06, hz);
}

// The flight deck's walls aft of the consoles: a grab rail each side under the windows.
function flightWalls(fd) {
  for (const side of [1, -1]) {
    const y = POD + 0.55;
    const pts = [1.45, 2.4].map((z) => [side * (wallX(z, y) - 0.05), y, z]);
    closed(fd.grab, pts, 0.016);
    for (const p of pts) rod(fd.grab, p, [side * (wallX(p[2], y) + 0.02), y, p[2]], 0.012, 5);
  }
}

export function build({ zones }) {
  const zone = zones.pod;
  const S = surfaces();
  const fd = heapSet();
  const aft = heapSet();
  const glass = bin();

  lining(fd, aft);
  ports(fd, aft, glass);
  const { end } = canopy(zone);
  bows(fd, end);
  floor(fd, aft);
  bulkhead(aft, glass);
  desk(aft);
  const aftMonitor = monitor(zone, aft);
  lockers(aft);
  jumpSeat(aft);
  ceiling(aft, fd);
  pilotSeat(zone, fd);
  panel(fd);
  const shown = screens(zone, fd);
  const stick = pedestal(zone, fd);
  const levers = quadrant(zone, fd);
  const lift = collective(zone, fd);
  const cabin = overhead(zone, fd);
  sideConsoles(fd);
  hatch(zone, fd);
  flightWalls(fd);

  // The round windows and the aft ones, windows onto what lies outside.
  const windows = mesh(zone, glass, basic('#BFE6FF', { opacity: 0.12, depthWrite: false }), 'twinhull-pod-windows');
  windows.userData.outside = 'window';

  // Each area's heaps counted, then each material's heaps of both made into one mesh.
  const count = (heaps) => Object.keys(heaps).reduce((sum, key) => sum + heaps[key].position.length / 9, 0);
  zone.userData.spentBy = { flightdeck: count(fd), aftstation: count(aft) };
  for (const key of new Set([...Object.keys(fd), ...Object.keys(aft)])) {
    const into = bin();
    for (const heap of [fd, aft]) {
      if (!Object.keys(heap).includes(key)) continue;
      into.position = into.position.concat(heap[key].position);
      into.normal = into.normal.concat(heap[key].normal);
      into.uv = into.uv.concat(heap[key].uv);
    }
    if (key !== 'lining') {
      mesh(zone, into, key === 'atlas' ? sheetMaterial() : S[key] ?? own()[key], `twinhull-pod-${key}`);
      continue;
    }
    // The lining keeps the uvs it was laid with, which mesh() would lay again square to the room.
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(into[name], size));
    const lined = new THREE.Mesh(geometry, S.panel);
    lined.name = 'twinhull-pod-lining';
    zone.add(lined);
  }

  // The seats, to point at.
  hitBox(zone, 'twinhull-pilot-seat', 0.62, 1.3, 0.3, 0, POD + 0.65, 3.42);  // its back only: a box round the whole seat stood in the line from the eye to the nav and session displays
  hitBox(zone, 'twinhull-jump-seat', 0.46, 0.95, 0.5, JUMP.eye[0] - 0.12, POD + 0.62, JUMP.eye[2]);

  // The lamps, and the faint fill that is on while the owner is in the pod.
  const dome = new THREE.PointLight(LAMPS.dome, DOME.power, DOME.reach, DOME.decay);
  dome.position.set(...add(DOME.at, Y, -0.25));  // hung a little under its lens, so the ceiling round it is lit too
  zone.add(dome);
  const glow = new THREE.PointLight(LAMPS.instrument, GLOW.power, GLOW.reach, GLOW.decay);
  glow.position.set(...GLOW.at);
  zone.add(glow);
  const fills = { pod: fill(zone, 0.5, '#E4EAF2', '#7C838E') };

  // The master caution on the panel, lit while a session waits on the owner.
  const caution = bin();
  const c = DASH.at(0.86, 0.5, 0.004);
  const corner = (u, v) => add(add(c, DASH.r, u), DASH.up, v);
  card(caution, [corner(-0.016, -0.012), corner(0.016, -0.012), corner(0.016, 0.012), corner(-0.016, 0.012)]);
  const cautionMaterial = basic('#3A0E0A');
  mesh(zone, caution, cautionMaterial, 'twinhull-caution');

  return {
    levers,
    lift,
    stick,
    cabin,
    screens: shown,
    aftMonitor,
    caution: cautionMaterial,
    lamps: { dome, glow, domeColour: new THREE.Color(LAMPS.dome), burnColour: new THREE.Color(LAMPS.burn) },
    fills,
    house: [zones.cabin, zones.middeck].filter(Boolean),
    last: null,
    burnAt: null,
    push: 0,
    raise: 0,
    nudge: 0,
    pull: 0,
    flip: 0,
    flash: 0,
    cabinDark: false,
    darkened: false,
    monitorOff: false,
  };
}

export const controls = [
  {
    id: 'pod-pilot',
    part: 'twinhull-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: take the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'pod-jump',
    part: 'twinhull-jump-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Jump seat: sit',
    seat: { eye: JUMP.eye, look: JUMP.look, stand: JUMP.stand },
  },
  {
    id: 'pod-throttle',
    part: 'twinhull-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: lift off and burn',
    seconds: 1.2,
    move(p, parts) {
      if (parts) parts.nudge = 0.35 * Math.sin(PI * p);
    },
  },
  {
    id: 'pod-lift',
    part: 'twinhull-lift',
    kind: 'lever',
    label: "Lift lever: she rises on her keels' nozzles with it",
    seconds: 1.4,
    move(p, parts) {
      if (parts) parts.pull = 0.7 * Math.sin(PI * p);
    },
  },
  {
    id: 'pod-home',
    part: 'twinhull-nav',
    kind: 'screen',
    act: 'home',
    label: 'Nav: set the course home',
    move(p, parts) {
      if (parts) parts.flash = 1 - p;
    },
  },
  {
    id: 'pod-screen',
    part: 'twinhull-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Display: every session',
  },
  {
    id: 'pod-hatch',
    part: 'twinhull-hatch',
    kind: 'ladder',
    act: 'go',
    label: 'Floor hatch: climb down to the bay',
    to: LADDER.down,
  },
  {
    id: 'pod-cabin-lights',
    part: 'twinhull-cabin-lights',
    kind: 'switch',
    label: 'Cabin lights: the lamps below decks',
    tip: (parts) => (parts?.cabinDark ? 'Cabin lights: off below decks. Switch them on' : 'Cabin lights: on below decks. Switch them off'),
    seconds: 0.4,
    move(p, parts, state) {
      if (!parts) return;
      parts.cabinDark = !!state?.on;
      parts.flip = parts.cabinDark ? p : 1 - p;
    },
  },
  {
    id: 'pod-aft-monitor',
    part: 'twinhull-aft-monitor',
    kind: 'switch',
    label: 'Aft monitor: the camera on the roof',
    tip: (parts) => (parts?.monitorOff ? 'Aft monitor: standing by. Switch the camera on' : 'Aft monitor: the camera on the roof. Switch it off'),
    seconds: 0.4,
    move(p, parts, state) {
      if (parts) parts.monitorOff = !!state?.on;
    },
  },
];

// How hard the drives burn, as the panel shows it (twinhull.js's driveLevel, seen from inside), and
// how hard the keels' nozzles blow.
function drivesOf(phase, flight, burn) {
  switch (phase) {
    case 'lift':
    case 'land': return 0.08 + 0.37 * ease(0.3, 1, flight);
    case 'jump':
    case 'vortex': return burn ? burn.level : 1;
    case 'drop': return 0.4 + 0.6 * flight;
    case 'orbit': return 0.3;
    default: return 0.08;
  }
}
const liftOf = (phase, flight) => (phase === 'lift' || phase === 'land' ? 1 - ease(0.55, 0.95, flight) : 0);

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  gate(own.fills, drive);

  // The burn: when it began, and how far through it the ship is.
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / SECONDS);
  const burn = phase === 'jump' ? stage(p) : null;
  const level = drivesOf(phase, flight, burn);
  const lift = liftOf(phase, flight);

  // The throttles: forward with the burn's kick, part way as she lifts and arrives, a touch in orbit.
  const want = burn ? 0.25 + 0.75 * burn.kick : phase === 'lift' ? 0.3 * ease(0.2, 1, flight) : phase === 'drop' ? 0.45 : phase === 'orbit' ? 0.15 : phase === 'land' ? 0.2 * flight : 0;
  own.push += (clamp(want + own.nudge) - own.push) * Math.min(1, dt * 6);
  own.levers.forEach((lever, i) => {
    lever.rotation.x = QUADRANT.back + (QUADRANT.fore - QUADRANT.back) * own.push - i * 0.02;
  });
  // The lift lever: up while the keels' nozzles blow.
  own.raise += (clamp(lift + own.pull) - own.raise) * Math.min(1, dt * 4);
  own.lift.rotation.x = -COLLECTIVE.swing * own.raise;

  // The displays.
  const { nav, sessions, drives, plan, attitude } = own.screens;
  repaint(sessions, sessionKey(drive), paintSessions, { sessions: drive.sessions ?? [], empty: !!drive.empty });
  const flash = own.flash > 0.02 ? 1 : 0;
  repaint(nav, `${phase}|${flash}`, paintNav, { phase, flash });
  repaint(drives, `${Math.round(level * 40)}|${Math.round(lift * 20)}`, paintDrives, { level, lift });
  // The ship's plan, its sweep turning (redrawn ten times a second), and the attitude: level on the
  // berth with a breath of motion, nose up as she lifts and drops, a roll in the burn.
  repaint(plan, `${Math.floor(t * 10)}`, paintPlan, { t });
  const pitch = (phase === 'lift' ? 0.05 + 0.04 * Math.sin(PI * flight) : phase === 'drop' ? -0.06 : phase === 'jump' || phase === 'vortex' ? 0.09 : phase === 'land' ? 0.03 * (1 - flight) : 0) + 0.006 * Math.sin(t * 0.7);
  const roll = (burn ? 0.06 * Math.sin(p * 9) : 0) + 0.012 * Math.sin(t * 0.5 + 1);
  repaint(attitude, `${Math.round(pitch * 400)}|${Math.round(roll * 400)}`, paintAttitude, { pitch, roll });
  // The centre stick rocks gently, as a hand's weight shifts on it.
  own.stick.rotation.z = 0.045 * Math.sin(t * 0.8) + 0.012 * Math.sin(t * 2.1);
  own.stick.rotation.x = 0.035 * Math.sin(t * 0.55 + 1) - 0.12 * own.push;

  // The master caution, while a session waits on the owner.
  own.caution.color.set(blink(t, drive.cloister) ? '#FF3A22' : drive.cloister ? '#6A160E' : '#3A0E0A');

  // The lamps: the dome lamp washed by the burn, the instruments' glow brighter as the drives build.
  const wash = burn ? shine(p) : { amount: 0 };
  const { dome, glow, domeColour, burnColour } = own.lamps;
  dome.intensity = DOME.power + 7 * wash.amount;
  dome.color.copy(domeColour).lerp(burnColour, wash.amount);
  glow.intensity = GLOW.power * (0.8 + 0.5 * level);

  // The cabin lamps' switch: the bat thrown, its tell-tale, the lamps below decks.
  own.cabin.bat.rotation.x = -0.5 + own.flip;
  own.cabin.tell.color.set(own.cabinDark ? '#4A3A10' : '#58E07A');
  if (own.cabinDark !== own.darkened) {
    own.darkened = own.cabinDark;
    for (const room of own.house) {
      room.userData.lampsOff = own.cabinDark;
      room.traverse((child) => {
        if (!child.isPointLight) return;
        if (own.cabinDark) {
          child.userData.podIntensity = child.intensity;
          child.intensity = 0;
        } else if (child.userData.podIntensity !== undefined) {
          child.intensity = child.userData.podIntensity;
        }
      });
    }
  }

  // The aft monitor's shutter.
  own.aftMonitor.cover.visible = !!own.monitorOff;
}

export function cockpit() {
  return {};
}
