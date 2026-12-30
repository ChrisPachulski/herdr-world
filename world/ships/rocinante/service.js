// The two stores off the decks: the crate store past the suit store, and the dorsal cargo access past
// the galley, each a small room of its own. Floors and the ways in come from plan.js.
import { THREE, sign } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { bin, block, cube, deckLamps, hitBox, lamps, mesh, meshes, plate, quad, surfaces } from './kit.js';
import { AREAS as PLAN, DOORWAYS as WAYS, REBUILD_LAYOUT as LAYOUT, GROW, GALLEY, LOCKERS, toRoom } from './plan.js';
import { caption, readings, redraw } from './faces.js';
import { CARGO_HATCH, CARGO_SWING } from './hull.js';

export const AREAS = PLAN.service;
export const DOORWAYS = WAYS.service;

const PI = Math.PI;
const bins = () => Object.fromEntries([
  'lining', 'ceiling', 'plating', 'grate', 'pressureShell', 'paintedFrame', 'servicePanel',
  'bareMetal', 'wornRed', 'rib', 'cloth', 'sleeve', 'visor', 'dark', 'white', 'yellow', 'strip', 'cyan', 'amber', 'red', 'caution', 'trim',
].map((key) => [key, bin()]));
const extents = ({ at: [x, z], half: [u, v] }) => [x - u, x + u, z - v, z + v];

function lamp(zone, color, power, x, y, z) {
  const light = new THREE.PointLight(color, power, 6.5, 1.25);
  light.position.set(x, y, z);
  zone.add(light);
  return light;
}

function beam(into, a, b, width, depth = width) {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]);
  const length = Math.hypot(dx, dy, dz);
  const u = [dx / length, dy / length, dz / length];
  const horizontal = Math.hypot(dx, dz);
  const w = horizontal ? [-dz / horizontal, 0, dx / horizontal] : [1, 0, 0];
  const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  block(into, a.map((coord, i) => (coord + b[i]) / 2), [u, v, w], [length / 2, width / 2, depth / 2]);
}

///////////////
// Moulded parts
///////////////

// A made geometry put in a bin where `at` (a matrix) stands it, mapped a metre to a metre across
// whichever way each face looks.
function add(into, geometry, at = new THREE.Matrix4()) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, normal } = part.attributes;
  const turn = new THREE.Matrix3().getNormalMatrix(at);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    const lean = [n.x, n.y, n.z].map(Math.abs);
    const axis = lean.indexOf(Math.max(...lean));
    into.uv.push(...[[p.z, p.y], [p.x, p.z], [p.x, p.y]][axis]);
    into.position.push(...p.applyMatrix4(at));
    into.normal.push(...n.applyMatrix3(turn).normalize());
  }
  if (part !== geometry) part.dispose();
  geometry.dispose();
}
const placed = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

// A box with its edges rounded to `radius`: a pad, a moulded case, a handle.
function soft(into, w, h, d, x, y, z, radius, steps = 1, ry = 0) {
  add(into, roundedBox(w, h, d, radius, radius < 0.05 ? 1 : steps), placed(x, y, z, ry));
}

// A closed outline through `points`, each corner turned round over `radius`.
function outline(points, radius, into = new THREE.Shape()) {
  points.forEach((p, i) => {
    const near = (q) => {
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const share = Math.min(radius, long * 0.45) / long;
      return [p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share];
    };
    const from = near(points.at(i - 1));
    const to = near(points[(i + 1) % points.length]);
    if (i) into.lineTo(...from);
    else into.moveTo(...from);
    into.quadraticCurveTo(...p, ...to);
  });
  into.closePath();
  return into;
}

// The line `off` to the left of a run of points, its corners mitred.
function beside(points, off, closed) {
  const count = points.length;
  const way = (i) => {
    const [a, b] = [points[(i + count) % count], points[(i + 1) % count]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  };
  return points.map((p, i) => {
    const after = way(closed || i < count - 1 ? i : i - 1);
    const before = closed || i ? way(i - 1) : after;
    const mitre = 1 + before[0] * after[0] + before[1] * after[1];
    return [p[0] - (before[1] + after[1]) * off / mitre, p[1] + (before[0] + after[0]) * off / mitre];
  });
}

// A member `width` wide and `depth` deep run along a line in one piece, with no joints at its
// corners and its edges eased. `closed` runs it round to where it began.
function member(points, width, depth, { closed = false, radius = 0.03, bevel = 0.012 } = {}) {
  const [one, two] = [beside(points, width / 2, closed), beside(points, -width / 2, closed)];
  const shape = closed ? outline(two, radius) : outline([...one, ...two.reverse()], radius);
  if (closed) shape.holes.push(outline(one, radius, new THREE.Path()));
  return pressed(shape, depth, bevel);
}
function pressed(shape, depth, bevel) {
  const e = Math.min(bevel, depth * 0.4);
  const made = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * e, curveSegments: 2, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1,
  });
  made.translate(0, 0, e - depth / 2);
  return smoothed(made, 0.9);
}
// A chamfered bulkhead frame in one piece, centred at its sill, as the kit's is laid out.
function frameRound(into, lights, { at: [x, y, z], width, height, corner, depth = 0.16, rim = 0.13 }) {
  const half = width / 2;
  add(into, member([[-half, -rim / 3], [-half, height - corner], [-half + corner, height],
    [half - corner, height], [half, height - corner], [half, -rim / 3]], rim, depth, { radius: 0.05, bevel: 0.016 }), placed(x, y, z));
  if (!lights) return;
  const long = height - corner;
  for (const side of [-1, 1]) soft(lights, 0.028, long * 0.7, 0.012, x + side * half, y + long / 2, z + depth / 2 + 0.006, 0.006);
}

// What the finish of this file's own materials shares with the ship's (kit.js).
const WORN = { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', bare: '#8C949A', scale: 1.3, grime: 0.24, chips: 0, relief: 0.2, spread: 0.2, mirror: 0.2 };

// A drawn plate lit by the room as its paint is, not shining of its own.
function painted(display, finish = {}) {
  const { material: drawn } = display;
  display.material = wear(new THREE.MeshStandardMaterial({ map: drawn.map, roughness: 0.6, metalness: 0.1 }), {
    ...WORN, grime: 0.12, set: 'plastic', setScale: 0.5, setStrength: [0.8, 2, 1.2], fill: 2.4, ...finish,
  });
  drawn.dispose();
  return display;
}

///////////////
// Fittings
///////////////

// Two ranks of shallow, lit wall plates. Seams and screw heads are carried by the ship's lining.
function panelWall(b, x0, x1, z, y, height, face) {
  const count = Math.ceil((x1 - x0) / 0.9);
  const width = (x1 - x0) / count;
  cube(b.pressureShell, x1 - x0, height, 0.12, (x0 + x1) / 2, y + height / 2, z);
  for (let i = 0; i < count; i += 1) {
    const x = x0 + (i + 0.5) * width;
    cube(b.lining, width - 0.05, height - 0.32, 0.024, x, y + height / 2 + 0.06, z + face * 0.07, [], true);
    soft(b.paintedFrame, width - 0.18, 0.055, 0.03, x, y + height - 0.24, z + face * 0.085, 0.013);
    if (i) soft(b.rib, 0.042, height - 0.34, 0.05, x - width / 2, y + height / 2 + 0.06, z + face * 0.068, 0.018);
  }
  cube(b.rib, x1 - x0, 0.08, 0.16, (x0 + x1) / 2, y + 0.09, z);
}

// A name plate: its words on an eased plate, which goes in `back`.
function label(zone, back, words, detail, w, h, at, ry = 0) {
  const [x, y, z] = at;
  const deep = 0.014;
  const set = deep / 2 + 0.002;
  soft(back, w + 0.022, h + 0.022, deep, x - Math.sin(ry) * set, y, z - Math.cos(ry) * set, 0.006, 1, ry);
  painted(sign(zone, w, h, (pen, pw, ph) => {
    pen.fillStyle = '#26343D';
    pen.fillRect(0, 0, pw, ph);
    caption(pen, words, pw, ph * 0.35, ph * 0.39);
    caption(pen, detail, pw, ph * 0.73, ph * 0.23, '#9AC1CA');
    pen.fillStyle = '#A85258';
    pen.fillRect(pw * 0.06, ph * 0.9, pw * 0.88, ph * 0.05);
  }, { x, y, z, ry, ppm: 320, fog: false }));
}

function consoleFace(zone, b, title, status, w, h, [x, y, z], ry = PI) {
  // A moulded case with its glass sunk behind a rounded lip.
  soft(b.paintedFrame, w + 0.07, h + 0.08, 0.11, x, y, z - Math.cos(ry) * 0.057, 0.022, 2);
  const lip = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  add(b.paintedFrame, member(lip, 0.03, 0.03, { closed: true, radius: 0.022, bevel: 0.009 }), placed(x, y, z + Math.cos(ry) * 0.002, ry));
  const display = sign(zone, w, h, () => {}, { x, y, z, ry, ppm: 440, fog: false });
  redraw(display, readings(title, status, false));
  return display;
}

function crate(zone, b, x, y, z, w, h, d, serial) {
  soft(b.paintedFrame, w, h, d, x, y + h / 2, z, 0.03, 2);
  soft(b.servicePanel, w - 0.13, h - 0.10, 0.024, x, y + h / 2, z - d / 2 - 0.009, 0.01, 2);
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 - 0.044);
    soft(b.bareMetal, 0.064, h + 0.023, d + 0.021, px, y + h / 2, z, 0.022, 2);
    soft(b.wornRed, 0.040, h * 0.32, 0.03, px, y + h * 0.72, z - d / 2 - 0.02, 0.012, 2);
  }
  cube(b.dark, w - 0.12, 0.04, 0.065, x, y + 0.027, z - d / 2);
  label(zone, b.dark, serial, 'SECURED', w * 0.41, h * 0.37, [x, y + h * 0.55, z - d / 2 - 0.023], PI);
}

function narrowShell(zone, b, area, entryWay, top) {
  const shape = area.shapes[0];
  const [x0, x1, z0, z1] = extents(shape);
  const [x, , sill] = entryWay.at;
  const [wide, high] = entryWay.span;
  const y = shape.y;
  const middle = (x0 + x1) / 2;
  const left = x0 - 0.15;
  const right = x1 + 0.15;
  plate(b.plating, [[left, z0], [right, z0], [right, z1], [left, z1]], y + 0.009);
  cube(b.ceiling, right - left + 0.10, 0.08, z1 - z0 + 0.12, middle, y + top, (z0 + z1) / 2, [], true);
  for (const side of [left, right]) cube(b.lining, 0.10, top, z1 - z0 + 0.09, side, y + top / 2, (z0 + z1) / 2, [], true);
  for (const [a, c] of [[left, x - wide / 2], [x + wide / 2, right]]) {
    if (a < c) cube(b.paintedFrame, c - a, high, 0.074, (a + c) / 2, y + high / 2, sill);
  }
  cube(b.pressureShell, x1 - x0, top - high, 0.12, middle, y + (top + high) / 2, sill);
  frameRound(b.paintedFrame, null, { at: [x, y, sill - 0.024], width: wide, height: high, corner: 0.15, rim: 0.105 });
  const jamb = x - wide / 2;
  quad(b.caution, [[jamb - 0.04, y + 0.12, sill - 0.111], [jamb + 0.036, y + 0.12, sill - 0.111],
    [jamb + 0.036, y + high - 0.23, sill - 0.111], [jamb - 0.04, y + high - 0.23, sill - 0.111]], [0, 0, -1], [[0, 0], [0, 1], [7, 1], [7, 0]]);
  cube(b.strip, x1 - x0 - 0.21, 0.033, 0.057, middle, y + top - 0.067, z1 - 0.15);
}

// The door a store is come in by, shut in its frame at `y`, to be pointed at as `part`.
function backDoor(zone, b, { at: [x, , z], span: [wide, high] }, y, part) {
  soft(b.pressureShell, wide, high, 0.05, x, y + high / 2, z - 0.035, 0.02, 2);
  for (const [up, tall] of [[0.62, 0.86], [1.6, 0.8]]) soft(b.paintedFrame, wide - 0.26, tall, 0.03, x, y + up, z - 0.005, 0.012, 2);
  soft(b.bareMetal, 0.05, 0.24, 0.05, x + wide / 2 - 0.07, y + 1.06, z + 0.01, 0.018, 2);
  hitBox(zone, part, wide, 1.9, 0.12, x, y + 1.05, z);
}

// The crate store past the suit store's far door: built in its own metres and stood beyond it.
function store(zone, mats) {
  const b = bins();
  zone.position.set(...LAYOUT.store.shift);
  const area = { shapes: [LAYOUT.store.floor] };
  const way = LAYOUT.store.entry;
  const [x, , sill] = way.at;
  const [left, right, , back] = extents(area.shapes[0]);
  narrowShell(zone, b, area, way, 2.37);
  panelWall(b, left, right, back + 0.01, 0, 2.37, -1);
  crate(zone, b, right - 0.19, 0, back - 0.20, 0.40, 0.35, 0.32, '04');
  crate(zone, b, right - 0.19, 0.35, back - 0.20, 0.36, 0.30, 0.28, '06');
  label(zone, b.dark, 'MCRN TACHI', 'LOCKER STORE / C3', 0.40, 0.17, [x, 2.25, sill - 0.078], PI);
  consoleFace(zone, b, 'STORES', 'ACCESS READY', 0.12, 0.18, [x + 0.53, 1.36, sill - 0.093]);
  backDoor(zone, b, way, 0, 'roci-store-out');
  deckLamps(b.strip, { at: [x, 0.014, 2.36], rows: 4, columns: 5, pitch: 0.050, size: 0.018 });
  lamp(zone, '#CCEAF0', 2.8, x, 1.9, 2.21);
  meshes(zone, b, mats, 'crate-store');
}

// The dorsal cargo access: built in its own metres and stood past the door in the galley's crew
// passage, turned so its own +z runs on through that door.
function cargo(zone, mats) {
  const b = bins();
  zone.position.set(...LAYOUT.cargo.shift);
  zone.rotation.y = LAYOUT.cargo.turn;
  const area = { shapes: [LAYOUT.cargo.floor] };
  const { y } = area.shapes[0];
  narrowShell(zone, b, area, LAYOUT.cargo.entry, 2.64);
  const { x: hullX, y: centre, z, length, width } = CARGO_HATCH;
  const [x, top, rear] = toRoom([hullX, centre + length / 2, z]);
  const tall = length * GROW;
  const wide = width * GROW;
  const sill = top - tall;
  frameRound(b.paintedFrame, b.cyan, { at: [x, sill, rear], width: wide, height: tall, corner: 0.23 });
  for (const side of [-1, 1]) {
    cube(b.pressureShell, 0.071, tall, rear - 2.32, x + side * wide / 2, (top + sill) / 2, (rear + 2.32) / 2);
  }
  quad(b.grate, [[x - wide / 2, y + 0.012, 2.32], [x - wide / 2, sill, rear],
    [x + wide / 2, sill, rear], [x + wide / 2, y + 0.012, 2.32]], [0, 1, 0]);
  const lid = new THREE.Group();
  lid.position.set(x, top, rear);
  zone.add(lid);
  const leaf = bin();
  soft(leaf, wide - 0.08, tall - 0.06, 0.08, 0, -tall / 2, 0, 0.026, 2);
  soft(leaf, 1.39, 0.55, 0.04, 0, -1.75, -0.06, 0.018, 2);
  label(lid, leaf, 'CARGO', 'DORSAL HATCH / 05', 0.54, 0.18, [0, -0.56, -0.052], PI);
  mesh(lid, leaf, mats.paintedFrame, 'roci-cargo-leaf');
  for (const side of [-1, 1]) {
    const cx = x + side * 0.24;
    beam(b.strip, [cx, y + 0.023, 2.14], [cx + side * 0.26, y + 0.023, 1.91], 0.020);
    deckLamps(b.strip, { at: [cx + side * 0.28, y + 0.017, 1.98], rows: 5, columns: 4, pitch: 0.048, size: 0.017 });
  }
  crate(zone, b, 1.94, y, 2.18, 0.34, 0.49, 0.41, '05');
  backDoor(zone, b, LAYOUT.cargo.entry, y, 'roci-cargo-out');
  const status = consoleFace(zone, b, 'HATCH 05', 'SEALED', 0.22, 0.29, [1.77, y + 1.31, 2.36]);
  hitBox(zone, 'roci-cargo-hatch', 0.27, 0.35, 0.12, 1.77, y + 1.31, 2.33);
  lamp(zone, '#D4EEFF', 5.4, 0.70, y + 2.12, 1.74);
  lamp(zone, '#55D4ED', 2.4, 1.32, y + 0.45, 2.21);
  meshes(zone, b, mats, 'cargo');
  return { lid, status, progress: 0, target: 0, time: null };
}


export function build({ zones }) {
  const mats = { ...surfaces(), ...lamps() };
  store(zones['crate-store'], mats);
  return {
    cargo: cargo(zones.cargo, mats),
  };
}

const smooth = (p) => p * p * (3 - 2 * p);

export const controls = [
  { id: 'store-out', part: 'roci-store-out', kind: 'door', act: 'go', label: 'Door: back to the suit store', to: LOCKERS.fromStore },
  { id: 'cargo-out', part: 'roci-cargo-out', kind: 'door', act: 'go', label: 'Door: back to the galley', to: GALLEY.fromCargo },
  {
    id: 'cargo-hatch', part: 'roci-cargo-hatch', kind: 'door', label: 'Cargo access: open or shut the inner hatch',
    move(p, own, state) {
      own.cargo.target = Number(state.on);
    },
  },
];

export function idle(t, own) {
  if (!own) return;
  const { cargo } = own;
  if (cargo.progress !== cargo.target) {
    const delta = Math.min(Math.abs(cargo.target - cargo.progress), Math.max(0, t - (cargo.time ?? t)) / 0.9);
    cargo.progress += Math.sign(cargo.target - cargo.progress) * delta;
    cargo.lid.rotation.x = smooth(cargo.progress) * CARGO_SWING;
    if (cargo.progress === cargo.target) redraw(cargo.status, readings('HATCH 05', cargo.target ? 'DORSAL HATCH OPEN' : 'SEALED', !!cargo.target));
  }
  cargo.time = t;
}
