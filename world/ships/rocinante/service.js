// The decks under the suit lockers and the two stores off the crew decks. Floors and access
// points come from plan.js. Keep the static metal in bins and the worked equipment separate.
import { THREE, basic, canvasTex, fitFont, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import {
  FACE, LAMPS, REBUILD_COLOURS, bars, bin, block, corners, cube, deckLamps, deckPlate, grating,
  hash, hitBox, lamps, mesh, meshes, pipe, plate, quad, rod, screenFrame, surfaces,
} from './kit.js';
import { AREAS as PLAN, DOORWAYS as WAYS, LAYOUT as LIVE, REBUILD_LAYOUT as LAYOUT, GROW, GALLEY, toRoom, wall } from './plan.js';
import { command } from './airlock.js';
import { CARGO_HATCH, CARGO_SWING } from './hull.js';

export const AREAS = PLAN.service;
export const DOORWAYS = WAYS.service;

const PI = Math.PI;
const { shop: S, engineering: E } = LAYOUT;
const { shop: SHOP, mezzanine: MEZZ, engineering: ENGINE } = S.decks;
const [sx, sy, sz] = S.hatch.at;
const [ex, ey, ez] = E.hatch.at;
const DOOR_BUTTONS = [
  ['inner', true, 0.151, -0.29], ['inner', false, 0.151, 0.29],
  ['outer', true, 0.861, -0.29], ['outer', false, 0.861, 0.29],
];
const entry = (id) => AREAS.find((area) => area.id === id);
const bins = () => Object.fromEntries([
  'lining', 'ceiling', 'plating', 'grate', 'pressureShell', 'paintedFrame', 'servicePanel',
  'bareMetal', 'wornRed', 'rib', 'cloth', 'sleeve', 'visor', 'dark', 'white', 'yellow', 'strip', 'cyan', 'amber', 'red', 'caution', 'trim',
].map((key) => [key, bin()]));
const ring = (x, y, z, r, n = 20) => Array.from({ length: n + 1 }, (_, i) => {
  const a = i * 2 * PI / n;
  return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
});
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

function ball(into, [x, y, z], radius, across = 8) {
  add(into, new THREE.SphereGeometry(radius, across, across > 6 ? 6 : 4), placed(x, y, z));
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
// A shape drawn across [z, y], standing in the plane of the airlock's doors at `x`.
const athwart = (x, y = 0, z = 0) => new THREE.Matrix4().makeRotationY(-PI / 2).setPosition(x, y, z);

// A chamfered bulkhead frame in one piece, centred at its sill, as the kit's is laid out.
function frameRound(into, lights, { at: [x, y, z], width, height, corner, depth = 0.16, rim = 0.13 }) {
  const half = width / 2;
  add(into, member([[-half, -rim / 3], [-half, height - corner], [-half + corner, height],
    [half - corner, height], [half, height - corner], [half, -rim / 3]], rim, depth, { radius: 0.05, bevel: 0.016 }), placed(x, y, z));
  if (!lights) return;
  const long = height - corner;
  for (const side of [-1, 1]) soft(lights, 0.028, long * 0.7, 0.012, x + side * half, y + long / 2, z + depth / 2 + 0.006, 0.006);
}

// A drum turned about an upright axis, its rims eased.
function drum(into, x, z, low, up, lower, upper, ease = 0.012) {
  const e = Math.min(ease, (up - low) * 0.4);
  const small = upper < 0.2;
  const turn = (r, y) => (small ? [] : [[r - e * 0.3, y]]);
  const profile = [[0.001, low], [lower - e, low], ...turn(lower, low + e * 0.3), [lower, low + e],
    [upper, up - e], ...turn(upper, up - e * 0.3), [upper - e, up], [0.001, up]];
  add(into, smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), small ? 14 : 48), small ? 0.9 : 0.6), placed(x, 0, z));
}

// A sleeve or a trouser leg from a to b, narrowing from `ra` to `rb`, its ends round and its cloth
// gathered in folds along it.
function limb(into, a, b, ra, rb, folds = 2) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const long = from.distanceTo(to);
  const profile = [[0.001, -ra * 0.6], [ra * 0.72, -ra * 0.36]];
  const rows = folds * 2 + 1;
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    profile.push([(ra + (rb - ra) * t) * (i % 2 ? 1.045 : 0.955), t * long]);
  }
  profile.push([rb * 0.72, long + rb * 0.36], [0.001, long + rb * 0.6]);
  const at = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())).setPosition(from);
  add(into, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10), at);
}

// A soft band round an upright sleeve.
function drumBand(into, x, y, z, radius, high) {
  add(into, new THREE.LatheGeometry([[radius - 0.01, -0.5], [radius, -0.3], [radius, 0.3], [radius - 0.01, 0.5]].map(([r, t]) => new THREE.Vector2(r, t * high)), 14), placed(x, y, z));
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

function frameRail(b, points, y) {
  for (const [x, z] of points) {
    rod(b.paintedFrame, [x, y, z], [x, y + 0.98, z], 0.02, 12);
    drum(b.bareMetal, x, z, y, y + 0.022, 0.052, 0.05, 0.006);
    drum(b.bareMetal, x, z, y + 0.018, y + 0.05, 0.029, 0.026, 0.006);
  }
  for (const height of [0.46, 0.99]) {
    const run = points.map(([x, z]) => [x, y + height, z]);
    pipe(b.bareMetal, run, 0.019, 12);
    for (const end of [run[0], run.at(-1)]) ball(b.bareMetal, end, 0.0195, 12);
  }
}

function ladder(b, x, z, bottom, top) {
  for (const offset of [-0.28, 0.28]) {
    cube(b.bareMetal, 0.044, top - bottom, 0.054, x + offset, (top + bottom) / 2, z);
    for (let y = bottom + 0.18; y < top; y += 0.83) {
      cube(b.paintedFrame, 0.075, 0.061, 0.18, x + offset, y, z - 0.08);
    }
  }
  for (let y = bottom + 0.18; y < top - 0.04; y += 0.28) {
    soft(b.bareMetal, 0.53, 0.031, 0.07, x, y, z + 0.015, 0.014);
    cube(b.dark, 0.42, 0.006, 0.025, x, y + 0.017, z + 0.02);
  }
}

function hatchRim(b, [x, y, z], [u, v]) {
  for (const side of [-1, 1]) {
    cube(b.paintedFrame, 0.075, 0.13, 2 * v + 0.075, x + side * u, y - 0.034, z);
    cube(b.paintedFrame, 2 * u, 0.13, 0.075, x, y - 0.034, z + side * v);
    const edge = z + side * v;
    quad(b.caution, [[x - u, y + 0.034, edge - 0.025], [x + u, y + 0.034, edge - 0.025],
      [x + u, y + 0.034, edge + 0.025], [x - u, y + 0.034, edge + 0.025]], [0, 1, 0], [[0, 0], [4, 0], [4, 1], [0, 1]]);
  }
}

function caption(pen, words, w, y, size, color = '#D3EEF4') {
  const font = fitFont(pen, words, w * 0.86, Math.round(size), FACE, 700, 0);
  text(pen, words, w / 2, y, { font, color, align: 'center', base: 'middle' });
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

function diagnostic(draw, title, sub, on) {
  const { image: { width: w, height: h } } = draw.material.map;
  const pen = draw.material.map.image.getContext('2d');
  screenFrame(pen, w, h);
  caption(pen, title, w, h * 0.12, h * 0.065);
  pen.fillStyle = '#155266';
  pen.fillRect(w * 0.07, h * 0.21, w * 0.86, h * 0.008);
  const values = on ? [0.86, 0.69, 0.94, 0.79, 0.60, 0.90] : [0.65, 0.78, 0.58, 0.83, 0.40, 0.66];
  bars(pen, w * 0.32, h * 0.28, w * 0.56, h * 0.52, values, on ? '#76DD92' : '#61B4C7');
  values.forEach((v, i) => text(pen, String(Math.round(v * 100)).padStart(2, '0') + '%', w * 0.10, h * (0.306 + i * 0.087), {
    font: `600 ${Math.round(h * 0.056)}px ${FACE}`, color: '#9DC1C8', base: 'middle',
  }));
  caption(pen, sub, w, h * 0.90, h * 0.061, on ? '#ACF7AE' : '#8BBBC3');
  draw.material.map.needsUpdate = true;
}

function consoleFace(zone, b, title, status, w, h, [x, y, z], ry = PI) {
  // A moulded case with its glass sunk behind a rounded lip.
  soft(b.paintedFrame, w + 0.07, h + 0.08, 0.11, x, y, z - Math.cos(ry) * 0.057, 0.022, 2);
  const lip = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  add(b.paintedFrame, member(lip, 0.03, 0.03, { closed: true, radius: 0.022, bevel: 0.009 }), placed(x, y, z + Math.cos(ry) * 0.002, ry));
  const display = sign(zone, w, h, () => {}, { x, y, z, ry, ppm: 440, fog: false });
  diagnostic(display, title, status, false);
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

function store(zone, mats) {
  const b = bins();
  const area = entry('crate-store');
  const way = LAYOUT.airlock.store;
  const [x, , sill] = way.at;
  const [left, right, , back] = extents(area.shapes[0]);
  narrowShell(zone, b, area, way, 2.37);
  panelWall(b, left, right, back + 0.01, 0, 2.37, -1);
  crate(zone, b, right - 0.19, 0, back - 0.20, 0.40, 0.35, 0.32, '04');
  crate(zone, b, right - 0.19, 0.35, back - 0.20, 0.36, 0.30, 0.28, '06');
  label(zone, b.dark, 'MCRN TACHI', 'LOCKER STORE / C3', 0.40, 0.17, [x, 2.25, sill - 0.078], PI);
  consoleFace(zone, b, 'STORES', 'ACCESS READY', 0.12, 0.18, [x + 0.53, 1.36, sill - 0.093]);
  deckLamps(b.strip, { at: [x, 0.014, 2.10], rows: 4, columns: 5, pitch: 0.050, size: 0.018 });
  lamp(zone, '#CCEAF0', 2.8, x, 1.9, 2.21);
  meshes(zone, b, mats, 'crate-store');
}

// The dorsal cargo access: built in its own metres and stood past the galley's crew passage.
function cargo(zone, mats) {
  const b = bins();
  zone.position.set(...LAYOUT.cargo.shift);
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
  // The door back to the galley, shut in its frame.
  const [doorX, , sillZ] = LAYOUT.cargo.entry.at;
  const [doorWide, doorHigh] = LAYOUT.cargo.entry.span;
  soft(b.pressureShell, doorWide, doorHigh, 0.05, doorX, y + doorHigh / 2, sillZ - 0.035, 0.02, 2);
  for (const [up, high] of [[0.62, 0.86], [1.6, 0.8]]) soft(b.paintedFrame, doorWide - 0.26, high, 0.03, doorX, y + up, sillZ - 0.005, 0.012, 2);
  soft(b.bareMetal, 0.05, 0.24, 0.05, doorX + doorWide / 2 - 0.07, y + 1.06, sillZ + 0.01, 0.018, 2);
  hitBox(zone, 'roci-cargo-out', doorWide, 1.9, 0.12, doorX, y + 1.05, sillZ);
  const status = consoleFace(zone, b, 'HATCH 05', 'SEALED', 0.22, 0.29, [1.77, y + 1.31, 2.36]);
  hitBox(zone, 'roci-cargo-hatch', 0.27, 0.35, 0.12, 1.77, y + 1.31, 2.33);
  lamp(zone, '#D4EEFF', 5.4, 0.70, y + 2.12, 1.74);
  lamp(zone, '#55D4ED', 2.4, 1.32, y + 0.45, 2.21);
  meshes(zone, b, mats, 'cargo');
  return { lid, status, progress: 0, target: 0, time: null };
}

// The flight-free side of the airlock floor: open the commissioned hatch into a short ladder.
function shopEntry(zone, b, mats) {
  const shape = { kind: 'rect', at: [sx, sz], half: S.hatch.half };
  const floor = zone.getObjectByName('roci-airlock-spine-plating');
  if (floor) {
    const cut = bin();
    deckPlate(cut, sy, [shape]);
    mesh(zone, cut, floor.material, floor.name);
    floor.removeFromParent();
    floor.geometry.dispose();
  }
  // The earlier suite drew a sealed hatch at this same coaming. Replace only its cover.
  for (const child of zone.children) {
    if (child.isMesh && child.geometry.type === 'PlaneGeometry' &&
      Math.abs(child.position.x - sx) < 0.01 && Math.abs(child.position.z - sz) < 0.01 &&
      Math.abs(child.position.y - sy) < 0.025) child.visible = false;
  }
  hatchRim(b, S.hatch.at, S.hatch.half);
  frameRail(b, [[sx - 0.47, sz + 0.34], [sx - 0.47, sz - 0.46], [sx + 0.47, sz - 0.46], [sx + 0.47, sz + 0.34]], sy);
  const [ax, , az] = S.hatch.deckFoot;
  hitBox(zone, 'roci-shop-down', 0.77, 0.43, 0.55, ax, sy + 0.22, az - 0.32);
  label(zone, b.dark, 'MACHINE SHOP', 'LADDER / LOWER DECKS', 0.47, 0.15, [sx, 0.75, sz - 0.44]);
  meshes(zone, b, mats, 'service-hatch');
}

// A leaf of the salad beds from its root at `at`: up, over and out toward `turn`, creased down its
// middle, drawn on both its sides.
function leafBlade(into, [x, y, z], turn, long, lean) {
  const out = [Math.cos(turn), Math.sin(turn)];
  const spine = [[0, 0, 0.1], [0.42, 0.62, 0.9], [0.8, 0.86, 0.8], [1.1, 0.8, 0.02]].map(([o, up, wide]) => ({
    p: [x + out[0] * o * long * lean, y + up * long, z + out[1] * o * long * lean], wide: wide * long * 0.24,
  }));
  for (let i = 1; i < spine.length; i += 1) {
    const [a, c] = [spine[i - 1], spine[i]];
    for (const side of [-1, 1]) {
      const edge = ({ p, wide }) => [p[0] - out[1] * side * wide, p[1] + wide * 0.35, p[2] + out[0] * side * wide];
      for (const facing of [[0, 1, 0], [0, -1, 0]]) quad(into, [a.p, c.p, edge(c), edge(a)], facing);
    }
  }
}

function shopBench(zone, b, mats) {
  const [x, y, z] = S.bench;
  soft(b.paintedFrame, 1.75, 0.11, 0.73, x, y - 0.055, z, 0.026, 2);
  soft(b.bareMetal, 1.64, 0.024, 0.61, x, y, z, 0.011, 2);
  for (const side of [-1, 1]) {
    cube(b.servicePanel, 0.32, 0.85, 0.56, x + side * 0.66, y - 0.49, z);
    for (const lift of [0.22, 0.42, 0.63]) {
      soft(b.paintedFrame, 0.28, 0.16, 0.036, x + side * 0.66, y - lift, z - 0.293, 0.014, 2);
      const [hx, hy] = [x + side * 0.66, y - lift + 0.016];
      pipe(b.bareMetal, [[hx - 0.062, hy, z - 0.305], [hx - 0.062, hy, z - 0.331], [hx + 0.062, hy, z - 0.331], [hx + 0.062, hy, z - 0.305]], 0.008, 8);
    }
  }
  cube(b.strip, 1.70, 0.022, 0.017, x, y - 0.033, z - 0.372);
  cube(b.paintedFrame, 1.53, 0.042, 0.053, x, y + 0.76, z + 0.27);
  cube(b.strip, 1.47, 0.014, 0.035, x, y + 0.733, z + 0.27);
  soft(b.wornRed, 0.17, 0.072, 0.056, x + 0.64, y + 0.55, z + 0.225, 0.02, 2);
  soft(b.red, 0.108, 0.027, 0.019, x + 0.64, y + 0.55, z + 0.191, 0.0095, 2);
  soft(b.dark, 0.41, 0.032, 0.30, x - 0.43, y + 0.029, z - 0.03, 0.014, 2);
  for (const offset of [-0.53, -0.44, -0.35, -0.25]) {
    // A driver: a red grip, a collar and its shank.
    const along = (t) => [x + offset - 0.06 * t, y + 0.058, z + 0.11 - 0.24 * t];
    rod(b.bareMetal, along(0), along(0.62), 0.006, 8);
    rod(b.bareMetal, along(0.54), along(0.62), 0.011, 10);
    rod(b.wornRed, along(0.60), along(0.95), 0.014, 12);
    ball(b.wornRed, along(0.95), 0.0145);
    ball(b.wornRed, along(0.61), 0.0145);
  }
  soft(b.wornRed, 0.21, 0.09, 0.23, x + 0.59, y + 0.058, z - 0.13, 0.026, 2);
  soft(b.bareMetal, 0.30, 0.055, 0.09, x + 0.49, y + 0.127, z - 0.15, 0.018, 2);
  const grille = { x: x - 0.49, y: y + 0.34, z: z + 0.395 };
  soft(b.bareMetal, 0.59, 0.59, 0.061, grille.x, grille.y, grille.z + 0.037, 0.02, 2);
  add(b.bareMetal, member([[-0.272, -0.267], [0.272, -0.267], [0.272, 0.267], [-0.272, 0.267]], 0.036, 0.034, { closed: true, radius: 0.026, bevel: 0.011 }),
    placed(grille.x, grille.y, grille.z));
  cube(b.strip, 0.49, 0.025, 0.058, grille.x, grille.y + 0.29, grille.z + 0.02);
  painted(sign(zone, 0.52, 0.51, (pen, w, h) => {
    pen.fillStyle = '#416878';
    pen.fillRect(0, 0, w, h);
    const r = w / 15;
    for (let column = -1; column <= 10; column += 1) {
      for (let row = -1; row <= 10; row += 1) {
        const mx = column * 1.5 * r;
        const my = (row + (column % 2) / 2) * Math.sqrt(3) * r;
        pen.beginPath();
        for (let s = 0; s < 6; s += 1) {
          const a = s * PI / 3;
          const point = [mx + Math.cos(a) * r, my + Math.sin(a) * r];
          if (s === 0) pen.moveTo(...point);
          else pen.lineTo(...point);
        }
        pen.closePath();
        pen.fillStyle = ['#7096A5', '#88AAB6', '#759DAC'][Math.floor(hash(row * 13 + column) * 3)];
        pen.fill();
        pen.strokeStyle = '#304E5E';
        pen.lineWidth = w / 92;
        pen.stroke();
      }
    }
  }, { ...grille, ry: PI, ppm: 510, fog: false }), { set: 'metal', setScale: 0.4, setStrength: [1, 2, 1.2], fill: 1 }).material.color.set('#A2A2A2');
  const display = [x + 0.74, MEZZ - 0.41, 0.68];
  const monitor = consoleFace(zone, b, 'AUTOMATED SYSTEM REPAIR', 'DIAGNOSTIC STANDBY', 0.56, 0.45, display);
  hitBox(zone, 'roci-shop-diagnostics', 0.59, 0.49, 0.1, display[0], display[1], display[2] - 0.03);
  label(zone, b.dark, 'A4-TCHI 5-299-RD', 'SERVICE WORKSTATION', 0.73, 0.096, [display[0], MEZZ - 0.083, 0.690], PI);
  soft(b.rib, 0.21, 0.041, 0.051, display[0] - 0.51, MEZZ - 0.086, 0.69, 0.018);
  soft(b.red, 0.17, 0.016, 0.014, display[0] - 0.51, MEZZ - 0.088, 0.661, 0.007);
  const grow = bin();
  for (const k of [0, 1, 2]) {
    const height = SHOP + 0.39 + k * 0.30;
    soft(b.paintedFrame, 0.47, 0.076, 0.61, 1.90, height, 1.53, 0.024, 2);
    cube(b.strip, 0.40, 0.02, 0.022, 1.90, height + 0.19, 1.24);
    for (let i = 0; i < 9; i += 1) {
      const u = 1.73 + Math.floor(i / 3) * 0.16;
      const v = 1.37 + i % 3 * 0.12;
      for (let n = 0; n < 5; n += 1) leafBlade(grow, [u, height + 0.036, v], n * 1.26 + 6 * hash(i + 9 * k), 0.085 + 0.055 * hash(i * 7 + n), 0.55 + 0.55 * hash(n * 5 + i));
    }
  }
  mesh(zone, grow, mats.plant, 'roci-machine-shop-greens');
  return monitor;
}

function shop(zone, mats) {
  const b = bins();
  const [base, , deck, side] = entry('shop').shapes;
  const [x0, x1, z0, z1] = extents(base);
  const T = S.stairs;
  plate(b.plating, [[x0 - 0.18, z0 - 0.18], [x1 + 0.19, z0 - 0.18], [x1 + 0.19, z1 + 0.15],
    [x0 - 0.18, z1 + 0.15]], SHOP, 1, base.holes.map(corners));
  for (const shape of [deck, side]) {
    plate(b.grate, corners(shape), MEZZ, 1);
    plate(b.grate, corners(shape), MEZZ - 0.058, -1);
  }
  hatchRim(b, E.hatch.at, E.hatch.half);
  frameRail(b, [[ex - 0.43, ez + 0.36], [ex - 0.43, ez - 0.44], [ex + 0.43, ez - 0.44], [ex + 0.43, ez + 0.36]], SHOP);
  const tread = (T.z[1] - T.z[0]) / T.steps;
  for (let i = 0; i < T.steps; i += 1) {
    const edge = T.z[0] + (i + 1) * tread;
    const y = T.bottom + (i + 1) * T.rise;
    soft(b.paintedFrame, T.x[1] - T.x[0], 0.10, tread + 0.009, (T.x[0] + T.x[1]) / 2, y - 0.052, edge - tread / 2, 0.018);
    cube(b.grate, T.x[1] - T.x[0] - 0.06, 0.007, tread - 0.02, (T.x[0] + T.x[1]) / 2, y, edge - tread / 2, [], true);
    quad(b.caution, [[T.x[0] + 0.04, y + 0.007, edge - tread], [T.x[1] - 0.04, y + 0.007, edge - tread],
      [T.x[1] - 0.04, y + 0.007, edge - tread + 0.045], [T.x[0] + 0.04, y + 0.007, edge - tread + 0.045]], [0, 1, 0], [[0, 0], [4, 0], [4, 1], [0, 1]]);
  }
  for (const x of T.x) {
    beam(b.paintedFrame, [x, SHOP + 0.02, T.z[0]], [x, MEZZ - 0.15, T.z[1]], 0.13, 0.073);
    const hand = [[x, SHOP + 1.0, T.z[0]], [x, MEZZ + 1.0, T.z[1]]];
    rod(b.bareMetal, ...hand, 0.021, 14);
    for (const end of hand) ball(b.bareMetal, end, 0.0215, 12);
    for (const k of [0.1, 0.45, 0.79, 1]) {
      const [foot, z] = [SHOP + k * (MEZZ - SHOP), T.z[0] + k * (T.z[1] - T.z[0])];
      rod(b.bareMetal, [x, foot, z], [x, foot + 0.99, z], 0.018, 12);
    }
  }
  frameRail(b, [[-1.05, 0.72], [0.34, 0.72], [1.63, 0.72], [1.63, -0.36], [1.63, -1.52], [2.00, -1.52]], MEZZ);
  soft(b.wornRed, 2.68, 0.115, 0.073, 0.29, MEZZ - 0.09, 0.735, 0.022, 2);
  soft(b.paintedFrame, 0.10, MEZZ - SHOP, 0.09, -1.06, (MEZZ + SHOP) / 2, 0.75, 0.024, 2);
  soft(b.paintedFrame, 0.10, MEZZ - SHOP, 0.09, 1.64, (MEZZ + SHOP) / 2, 0.75, 0.024, 2);

  const top = -0.06;
  panelWall(b, x0 - 0.18, 1.91, z0 - 0.16, SHOP, top - SHOP, 1);
  panelWall(b, 1.91, 2.70, z0 - 0.16, SHOP, MEZZ - SHOP, 1);
  panelWall(b, 1.91, 2.76, sz - 0.51, MEZZ, top - MEZZ, 1);
  cube(b.lining, 0.09, top - MEZZ, 0.51, 1.91, (top + MEZZ) / 2, z0 - 0.24, [], true);
  cube(b.lining, 0.09, top - MEZZ, 0.51, 2.76, (top + MEZZ) / 2, z0 - 0.24, [], true);
  panelWall(b, x0 - 0.18, 2.74, z1 + 0.15, SHOP, top - SHOP, -1);
  for (const x of [x0 - 0.18, 2.74]) cube(b.lining, 0.095, top - SHOP, z1 - z0 + 0.33, x, (top + SHOP) / 2, 0, [], true);
  plate(b.ceiling, [[x0, z0 - 0.49], [2.76, z0 - 0.49], [2.76, z1], [x0, z1]], top, -1,
    [corners({ kind: 'rect', at: [sx, sz], half: S.hatch.half })]);
  for (const z of [-1.20, 0.17, 1.43]) {
    frameRound(b.paintedFrame, null, { at: [0.18, SHOP, z], width: 5.11, height: 3.82, corner: 0.31, depth: 0.09, rim: 0.11 });
    for (const side of [-1, 1]) beam(b.cyan, [0.18 + side * 2.50, -0.42, z - 0.055], [0.18 + side * 2.23, -0.15, z - 0.055], 0.030);
  }
  // A fixed mesh screen guards the low machinery under the starboard side of the mezzanine.
  const gate = 1.68;
  for (let i = 0; i < 15; i += 1) rod(b.bareMetal, [gate, SHOP + 0.13, -0.42 + i * 0.073], [gate, SHOP + 1.21, -0.42 + i * 0.073], 0.0085, 8);
  for (let i = 0; i < 13; i += 1) cube(b.paintedFrame, 0.017, 0.014, 1.04, gate, SHOP + 0.15 + i * 0.087, 0.095);
  for (const z of [-0.46, 0.65]) cube(b.rib, 0.10, 1.28, 0.055, gate, SHOP + 0.65, z);
  label(zone, b.dark, 'F8', 'FABRICATION', 0.37, 0.22, [2.666, SHOP + 2.31, -0.54], -PI / 2);
  grating(b, SHOP, [-0.90, 1.48, -0.82, 0.54]);
  deckLamps(b.strip, { at: [-0.52, SHOP + 0.012, -1.45], rows: 3, columns: 10, pitch: 0.060, size: 0.020 });
  ladder(b, sx, sz - 0.39, MEZZ, 0);
  hitBox(zone, 'roci-shop-up', 0.65, 1.05, 0.25, sx, MEZZ + 1.47, sz - 0.29);
  hitBox(zone, 'roci-engineering-down', 0.65, 0.44, 0.48, ex, ey + 0.19, ez);
  label(zone, b.dark, 'ENGINEERING', 'REACTOR ACCESS', 0.61, 0.15, [ex, SHOP + 0.86, z0 + 0.03]);
  const monitor = shopBench(zone, b, mats);
  lamp(zone, '#8ACBEF', 8.6, -1.38, -1.34, -0.41);
  lamp(zone, '#A8D8F1', 6.1, 1.55, -1.10, 0.90);
  const task = lamp(zone, '#FFD7CD', 4.2, 0.54, SHOP + 1.49, 1.18);
  task.distance = 1.9;
  meshes(zone, b, mats, 'machine-shop');
  return monitor;
}

function vessel(zone, b, mats) {
  const { at: [x, z], radius: r, high } = E.reactor;
  const stand = ENGINE + 0.12;
  const top = ENGINE + high;
  const bands = [
    [stand, stand + 0.13, r - 0.04, r, b.paintedFrame],
    [stand + 0.13, top - 0.11, r * 0.85, r * 0.85, b.pressureShell],
    [stand + 0.40, stand + 0.46, r * 0.96, r * 0.96, b.bareMetal],
    [top - 0.14, top - 0.04, r, r, b.dark],
    [top - 0.04, top, r, r - 0.055, b.bareMetal],
    [top, top + 0.014, r * 0.73, r * 0.65, b.servicePanel],
  ];
  for (const [low, up, lower, upper, into] of bands) drum(into, x, z, low, up, lower, upper, 0.018);
  const emit = bin();
  // Each lamp of the ring is a short tube bent to it, with round ends.
  for (let i = 0; i < 24; i += 1) {
    const at = (t) => {
      const a = (i + t) * PI / 12;
      return [x + Math.cos(a) * r * 0.76, top + 0.018, z + Math.sin(a) * r * 0.76];
    };
    const bent = [0.05, 0.325, 0.6].map(at);
    pipe(emit, bent, 0.0145, 8);
    for (const end of [bent[0], bent[2]]) ball(emit, end, 0.0145, 6);
  }
  const material = basic('#88D9EB', { fog: false });
  mesh(zone, emit, material, 'roci-reactor-ring');
  for (let i = 0; i < 8; i += 1) {
    const a = i * PI / 4;
    const point = (scale, y) => [x + Math.cos(a) * r * scale, y, z + Math.sin(a) * r * scale];
    pipe(b.bareMetal, [point(0.99, top - 0.18), point(0.99, stand + 0.30), point(1.13, stand + 0.17), point(1.16, ENGINE + 0.04)], 0.029, 14);
    beam(b.wornRed, point(0.89, stand + 0.49), point(0.89, top - 0.20), 0.072, 0.053);
  }
  const railY = ENGINE + 0.99;
  const bend = ring(x, railY, z, r + 0.30, 60).slice(9, 58);
  pipe(b.bareMetal, bend, 0.028, 12);
  pipe(b.paintedFrame, bend.map(([u, y, v]) => [u, y - 0.52, v]), 0.022, 10);
  for (const end of [bend[0], bend.at(-1)]) ball(b.bareMetal, end, 0.0285, 14);
  for (const [u, , v] of bend.filter((_, i) => i % 12 === 0)) {
    rod(b.bareMetal, [u, ENGINE, v], [u, ENGINE + 0.99, v], 0.021, 12);
    drum(b.paintedFrame, u, v, ENGINE, ENGINE + 0.027, 0.063, 0.06, 0.007);
  }
  for (const radius of [r * 0.69, r * 0.86]) pipe(b.bareMetal, ring(x, top + 0.018, z, radius, 48), 0.009, 6);
  return material;
}

function engineering(zone, mats) {
  const b = bins();
  const base = entry('engineering').shapes[0];
  const [x0, x1, z0, z1] = extents(base);
  const left = x0 - 0.18;
  const right = x1 + 0.18;
  const roof = [[left, z0 - 0.18], [right, z0 - 0.18], [right, z1 + 0.18], [left, z1 + 0.18]];
  plate(b.plating, roof, ENGINE);
  plate(b.ceiling, roof, SHOP - 0.10, -1, [corners({ kind: 'rect', at: [ex, ez], half: E.hatch.half })]);
  hatchRim(b, [ex, SHOP - 0.02, ez], E.hatch.half);
  grating(b, ENGINE, [-1.88, 1.74, -0.87, 1.5]);
  for (const [z, face] of [[z0 - 0.18, 1], [z1 + 0.18, -1]]) {
    panelWall(b, left, right, z, ENGINE, SHOP - ENGINE, face);
    soft(b.paintedFrame, x1 - x0 - 0.30, 0.12, 0.14, 0, SHOP - 0.28, z + face * 0.09, 0.03, 2);
    soft(b.cyan, x1 - x0 - 0.56, 0.056, 0.026, 0, SHOP - 0.28, z + face * 0.174, 0.012, 2);
  }
  for (const x of [left, right]) cube(b.lining, 0.08, SHOP - ENGINE, z1 - z0 + 0.36, x, (SHOP + ENGINE) / 2, 0.05, [], true);
  for (const x of [-1.99, -1.74]) {
    pipe(b.bareMetal, [[x, ENGINE + 0.03, 1.69], [x, ENGINE + 0.38, 1.76], [x, ENGINE + 2.35, 1.76],
      [x, ENGINE + 2.58, 1.58], [x, ENGINE + 2.58, 0.41]], 0.047, 7);
    for (const y of [ENGINE + 0.69, ENGINE + 1.66, ENGINE + 2.12]) soft(b.paintedFrame, 0.14, 0.053, 0.14, x, y, 1.76, 0.018, 2);
  }
  for (const z of [-1.76, 1.71]) frameRound(b.paintedFrame, null, { at: [0.06, ENGINE, z], width: 4.82, height: 2.82, corner: 0.44 });
  ladder(b, ex, E.ladder[2], ENGINE, SHOP);
  for (const side of [-1, 1]) {
    cube(b.bareMetal, 0.095, 0.093, 0.87, ex + side * 0.44, SHOP - 0.10, ez);
    cube(b.cyan, 0.024, 0.015, 0.68, ex + side * 0.43, SHOP - 0.157, ez);
  }
  hitBox(zone, 'roci-engineering-up', 0.66, 1.4, 0.26, ex, ENGINE + 1.25, E.ladder[2] + 0.10);
  const ringMaterial = vessel(zone, b, mats);
  const monitor = consoleFace(zone, b, 'REACTOR STATUS', 'CONTAINMENT NOMINAL', 0.49, 0.43, [1.13, ENGINE + 1.53, 1.88]);
  hitBox(zone, 'roci-reactor-status', 0.58, 0.49, 0.2, 1.13, ENGINE + 1.53, 1.84);
  label(zone, b.dark, 'EPSTEIN DRIVE', 'ENGINEERING / R01', 0.70, 0.19, [1.14, ENGINE + 1.95, 1.924], PI);
  lamp(zone, '#AFE4FF', 8.3, -0.83, SHOP - 0.55, -0.94);
  lamp(zone, '#67CDE3', 6.0, 1.41, SHOP - 0.50, 1.03);
  lamp(zone, '#E6DECD', 4.8, -0.94, ENGINE + 0.7, 1.56);
  meshes(zone, b, mats, 'engineering');
  return { monitor, ringMaterial };
}

function cycleReadout(display, lock) {
  display.userData.equalizing = lock.equalizing;
  const { image } = display.material.map;
  const { width: w, height: h } = image;
  const pen = image.getContext('2d');
  const teal = '#8DDFEA';
  const pink = '#C54E7A';
  const darkPink = '#582541';
  const rows = [
    ['AIRLOCK INNER DOORS', lock.inner, 0.06],
    ['AIRLOCK OUTER DOORS', lock.outer, 0.77],
  ];
  pen.fillStyle = '#0B2436';
  pen.fillRect(0, 0, w, h);
  for (const [title, aperture, y] of rows) {
    caption(pen, title, w, h * y, h * 0.030, teal);
    for (const [x, word] of [[0.07, 'OPEN'], [0.65, 'CLOSE']]) {
      const active = word === (aperture > 0 ? 'OPEN' : 'CLOSE');
      pen.fillStyle = active ? pink : darkPink;
      pen.fillRect(w * x, h * (y + 0.036), w * 0.28, h * 0.112);
      pen.strokeStyle = '#D687A9';
      pen.lineWidth = 1;
      pen.strokeRect(w * (x + 0.012), h * (y + 0.042), w * 0.256, h * 0.10);
      text(pen, word, w * (x + 0.14), h * (y + 0.091), {
        font: `700 ${Math.round(h * 0.032)}px ${FACE}`, color: '#FFF1F6', align: 'center', base: 'middle',
      });
    }
    for (let k = 0; k < 9; k += 1) {
      pen.fillStyle = k === 4 ? '#DB738F' : ['#6B9EAC', '#436273'][k % 2];
      pen.fillRect(w * (0.39 + k % 3 * 0.076), h * (y + 0.041 + Math.floor(k / 3) * 0.034), w * 0.059, h * 0.025);
    }
  }
  caption(pen, 'INNER / OUTER DOOR STATUS', w, h * 0.265, h * 0.026, teal);
  const status = (aperture) => aperture >= 0.99 ? 'OPEN' : aperture > 0 ? 'MOVING' : 'LOCKED';
  const target = lock.want === 'outer' ? 0 : 1;
  const equal = 1 - Math.abs(lock.pressure - target);
  const atmosphere = 0.8 + lock.pressure * 0.2;
  const summary = lock.equalizing ? 'LOCKED  /  EQUALIZING' : `${status(lock.inner)} / ${status(lock.outer)}`;
  const meters = [[summary, 0.304, 0.083, 1], [`${atmosphere.toFixed(2)} ATMOSPHERE`, 0.477, 0.037, atmosphere],
    [`${Math.round(equal * 100)}% EQUALIZED`, 0.613, 0.037, equal]];
  for (const [word, y, height, value] of meters) {
    pen.fillStyle = darkPink;
    pen.fillRect(w * 0.08, h * y, w * 0.84, h * height);
    pen.fillStyle = pink;
    pen.fillRect(w * 0.08, h * y, w * 0.84 * value, h * height);
    caption(pen, word, w, h * (y + height / 2), h * height * 0.64, '#FFF0F7');
  }
  for (const [word, y] of [['OXYGEN', 0.421], ['PRESSURE', 0.557]]) {
    text(pen, word, w * 0.09, h * y, { font: `700 ${Math.round(h * 0.021)}px ${FACE}`, color: teal });
    for (let i = 0; i < 15; i += 1) {
      pen.fillStyle = i < 15 * (y < 0.5 ? atmosphere : equal) ? '#6EAAA2' : '#273F50';
      pen.fillRect(w * (0.08 + i * 0.056), h * (y + 0.017), w * 0.035, h * 0.010);
    }
  }
  display.material.map.needsUpdate = true;
}

// The outlines of a leaf's two sunk panels, across it and down it from its top, as shares of each.
const LEAF_PANELS = [
  [[0.15, 0.11], [0.68, 0.11], [0.90, 0.19], [0.90, 0.32], [0.58, 0.32]],
  [[0.10, 0.58], [0.87, 0.58], [0.87, 0.76], [0.31, 0.89], [0.10, 0.81]],
];

function leafFace(pen, w, h, side, inner) {
  pen.fillStyle = '#A9B3B9';
  pen.fillRect(0, 0, w, h);
  const inset = (points, edge) => {
    pen.beginPath();
    points.forEach(([u, v], i) => {
      const x = w * (side < 0 ? u : 1 - u);
      if (i === 0) pen.moveTo(x, h * v);
      else pen.lineTo(x, h * v);
    });
    pen.closePath();
    pen.fillStyle = '#29343C';
    pen.fill();
    pen.strokeStyle = edge;
    pen.lineWidth = w * 0.050;
    pen.stroke();
  };
  inset(LEAF_PANELS[0], inner ? '#973C4D' : '#43505B');
  inset(LEAF_PANELS[1], '#973C4D');
  pen.fillStyle = '#57636C';
  pen.fillRect(w * (side < 0 ? 0.94 : 0.02), 0, w * 0.04, h);
  for (let i = 0; i < 6; i += 1) {
    pen.fillStyle = '#1E2A31';
    pen.fillRect(w * (side < 0 ? 0.53 - i * 0.03 : 0.27), h * (0.36 + i * 0.021), w * (0.20 + i * 0.03), h * 0.008);
  }
  caption(pen, inner ? side < 0 ? '36-' : 'MCRN TACHI' : side < 0 ? 'PORT' : 'AIRLOCK 01', w, h * 0.69, w * 0.14, '#D2E3EB');
  caption(pen, inner && side > 0 ? 'C3' : 'PRESSURE BOUNDARY', w, h * 0.76, w * 0.084, '#9DB6C3');
}

function chamber(zone, mats, hatch) {
  const b = bins();
  const { x } = LIVE.inner;
  const { half } = LIVE.chamber;
  const [start] = LIVE.chamber.x;
  for (const group of [...hatch.outer, ...hatch.inner]) {
    const outer = hatch.outer.includes(group);
    const { side, rest } = group.userData;
    const [body, , handle] = group.children;
    const { height, depth } = body.geometry.parameters;
    body.material = mats.white;
    group.userData.travel = depth - (outer ? 0.12 : 0.075);
    const [bevel, edging, frame] = [bin(), bin(), bin()];
    for (const face of [-1, 1]) {
      const angle = face * PI / 2;
      const skin = sign(group, depth - 0.035, height - 0.045, (pen, w, h) => leafFace(pen, w, h, side * face, !outer), {
        x: face * 0.028, ry: angle, ppm: 360,
      });
      const original = skin.material;
      skin.material = wear(new THREE.MeshStandardMaterial({ map: original.map, roughness: 0.73, metalness: 0.13 }),
        { ...WORN, grime: 0.34, set: 'plastic', setScale: 0.6, setStrength: [1.5, 3, 1.6] });
      original.dispose();
      const rim = [[-depth / 2 + 0.013, -height / 2 + 0.026], [depth / 2 - 0.013, -height / 2 + 0.026],
        [depth / 2 - 0.013, height / 2 - 0.026], [-depth / 2 + 0.013, height / 2 - 0.026]];
      add(bevel, member(rim, 0.03, 0.044, { closed: true, radius: 0.03, bevel: 0.011 }), athwart(face * 0.024));
      // The two sunk panels drawn on the skin stand behind a moulded rim.
      LEAF_PANELS.forEach((points, i) => {
        const run = points.map(([u, v]) => [((side * face < 0 ? u : 1 - u) - 0.5) * (0.035 - depth) * face, (0.5 - v) * (height - 0.045)]);
        add(i || !outer ? edging : frame, member(run, depth * 0.05, 0.016, { closed: true, radius: 0.045, bevel: 0.007 }), athwart(face * 0.031));
      });
    }
    mesh(group, bevel, mats.bareMetal, 'roci-pressure-leaf-rim');
    mesh(group, edging, mats.wornRed, 'roci-pressure-leaf-edging');
    mesh(group, frame, mats.paintedFrame, 'roci-pressure-leaf-frame');
    handle.position.z = -Math.sign(rest) * (depth / 2 - 0.07);
    handle.position.y = -0.13;
  }

  // A nested frame around the inner opening and two illuminated, chamfered passage ribs.
  for (const [px, wide, height] of [[x - 0.11, 1.54, 2.47], [x + 0.17, 1.54, 2.49],
    [x + 0.64, 1.54, 2.55], [x + 1.25, 1.64, 2.52]]) {
    const path = [
      [px, 0.08, -wide / 2], [px, 0.40, -wide / 2 - 0.21], [px, height - 0.37, -wide / 2 - 0.21],
      [px, height, -wide / 2 + 0.09], [px, height, wide / 2 - 0.09], [px, height - 0.37, wide / 2 + 0.21],
      [px, 0.40, wide / 2 + 0.21], [px, 0.08, wide / 2],
    ];
    const run = path.map(([, y, z]) => [z, y]);
    add(b.paintedFrame, member(run, px < x ? 0.198 : 0.14, 0.14, { radius: 0.05, bevel: 0.02 }), athwart(px));
    if (px < x) add(b.bareMetal, member(run, 0.139, 0.041, { radius: 0.05, bevel: 0.014 }), athwart(px - 0.081));
    for (let i = 1; i < path.length; i += 1) {
      const [a] = path.slice(i - 1, i + 1);
      if (i === 2 || i === 6) {
        const z = a[2] * 0.94;
        soft(b.cyan, 0.026, 0.30, 0.022, px + 0.07, 1.94, z, 0.01, 2);
        if (px < x) {
          const corners = [[px - 0.073, 0.46, z - 0.042], [px - 0.073, 0.46, z + 0.042],
            [px - 0.073, 1.53, z + 0.042], [px - 0.073, 1.53, z - 0.042]];
          quad(b.caution, corners, [-1, 0, 0], [[0, 0], [0, 1], [6, 1], [6, 0]]);
        }
      }
    }
  }
  // The painted jambs' and lintel's inner faces, a skin over where the bulkhead comes flush with them.
  const { half: jamb, high } = LIVE.inner;
  for (const side of [-1, 1]) cube(b.trim, 0.096, high, 0.008, x - 0.016, high / 2, side * (jamb - 0.002));
  cube(b.trim, 0.096, 0.008, 2 * jamb, x - 0.016, high - 0.002, 0);
  for (const z of [-0.50, 0.50]) {
    cube(b.rib, 1.03, 0.062, 0.18, start + 0.72, 2.88, z);
    cube(b.bareMetal, 0.95, 0.019, 0.136, start + 0.72, 2.842, z);
    cube(b.cyan, 0.83, 0.016, 0.078, start + 0.72, 2.829, z);
  }
  const oct = [[-0.29, -0.19], [-0.19, -0.30], [0.19, -0.30], [0.29, -0.19],
    [0.29, 0.19], [0.19, 0.30], [-0.19, 0.30], [-0.29, 0.19]];
  add(b.paintedFrame, member(oct, 0.081, 0.065, { closed: true, radius: 0.05, bevel: 0.02 }), placed(start + 0.47, 1.49, -half + 0.064));
  add(b.wornRed, member(oct, 0.022, 0.018, { closed: true, radius: 0.05, bevel: 0.007 }), placed(start + 0.47, 1.49, -half + 0.099));
  soft(b.dark, 0.28, 0.17, 0.064, start + 1.31, 1.47, -half + 0.038, 0.02, 2);
  for (const dx of [-0.077, 0, 0.077]) {
    soft(b.wornRed, 0.050, 0.050, 0.027, start + 1.31 + dx, 1.48, -half + 0.083, 0.011, 2);
    soft(b.amber, 0.027, 0.010, 0.012, start + 1.31 + dx, 1.53, -half + 0.076, 0.005);
  }
  for (const px of [-3.73, -3.15, -2.56, -1.94, -1.35]) {
    for (const side of [-1, 1]) deckLamps(b.strip, { at: [px, 0.015, side * 0.39], rows: 4, columns: 8, pitch: 0.056, size: 0.022 });
  }

  const [cx, cy, cz] = [start + 1.04, 1.57, half - 0.074];
  const status = sign(zone, 0.42, 0.73, () => {}, { x: cx, y: cy, z: cz, ry: PI, ppm: 560, fog: false });
  status.name = 'roci-airlock-status';
  soft(b.pressureShell, 0.46, 0.79, 0.05, cx, cy, cz + 0.028, 0.02, 2);
  add(b.paintedFrame, member([[-0.21, -0.365], [0.21, -0.365], [0.21, 0.365], [-0.21, 0.365]], 0.028, 0.026, { closed: true, radius: 0.02, bevel: 0.009 }), placed(cx, cy, cz));
  for (const [side, open, row, across] of DOOR_BUTTONS) {
    hitBox(zone, `roci-airlock-${side}-${open ? 'open' : 'close'}`, 0.111, 0.087, 0.043,
      cx - across * 0.42, cy + 0.73 * (0.5 - row), cz - 0.018);
  }
  soft(b.wornRed, 0.045, 1.56, 0.032, cx + 0.31, 1.54, cz + 0.006, 0.013, 2);
  const glow = bin();
  const red = basic('#ED244A', { fog: false });
  soft(glow, 0.026, 1.38, 0.019, cx + 0.31, 1.54, cz - 0.017, 0.009, 2);
  mesh(zone, glow, red, 'roci-airlock-red-jamb');
  cycleReadout(status, hatch.lock);
  meshes(zone, b, mats, 'airlock-refit');
  return { hatch, status, red, readout: '' };
}

function clearPreviousFittings(zone) {
  const back = wall(1.5).zf;
  const [min, max] = LIVE.lockers.x;
  for (const object of [...zone.children]) {
    if (!object.name.startsWith('roci-airlock-lockers-')) continue;
    const { position, normal, uv } = object.geometry.attributes;
    const kept = bin();
    for (let i = 0; i < position.count; i += 3) {
      const indices = [i, i + 1, i + 2];
      const inLocker = (j) => position.getX(j) >= min - 0.12 && position.getX(j) <= max + 0.12 &&
        position.getZ(j) >= back - 0.65 && position.getY(j) <= 2.61;
      const onCover = (j) => Math.abs(position.getX(j) - sx) < 0.20 &&
        Math.abs(position.getZ(j) - sz) < 0.18 && Math.abs(position.getY(j) - sy) < 0.055;
      if (indices.every(inLocker) || indices.every(onCover)) continue;
      for (const j of indices) {
        kept.position.push(position.getX(j), position.getY(j), position.getZ(j));
        kept.normal.push(normal.getX(j), normal.getY(j), normal.getZ(j));
        kept.uv.push(uv.getX(j), uv.getY(j));
      }
    }
    mesh(zone, kept, object.material, object.name);
    object.geometry.dispose();
    object.removeFromParent();
  }
  for (const object of [...zone.children]) {
    if (object.geometry?.type !== 'PlaneGeometry') continue;
    const { width, height } = object.geometry.parameters;
    const isNameBoard = Math.abs(object.position.z - back + 0.61) < 0.004 && Math.abs(object.position.y - 2.72) < 0.004;
    const isSealedIndicator = width === 0.34 && height === 0.46 && object.position.y === 1.47;
    if (!isNameBoard && !isSealedIndicator) continue;
    object.geometry.dispose();
    object.material.map?.dispose();
    object.material.dispose();
    object.removeFromParent();
  }
}

function emptySuit(b, x, z) {
  const y = 0.18;
  for (const side of [-1, 1]) {
    const foot = x + side * 0.095;
    soft(b.dark, 0.13, 0.104, 0.26, foot, y + 0.052, z - 0.038, 0.045, 2);
    soft(b.rib, 0.138, 0.026, 0.27, foot, y + 0.013, z - 0.038, 0.011);
    limb(b.sleeve, [foot, y + 0.11, z], [foot, y + 0.52, z], 0.066, 0.072);
    limb(b.cloth, [foot, y + 0.52, z], [x + side * 0.107, y + 0.91, z], 0.080, 0.098);
    soft(b.bareMetal, 0.092, 0.10, 0.045, foot, y + 0.51, z - 0.070, 0.02, 2);
    const arm = x + side * 0.218;
    limb(b.cloth, [arm, y + 1.42, z], [arm + side * 0.028, y + 1.12, z], 0.071, 0.058);
    limb(b.sleeve, [arm + side * 0.028, y + 1.12, z], [arm + side * 0.014, y + 0.89, z - 0.03], 0.057, 0.047);
    rod(b.bareMetal, [arm + side * 0.015, y + 0.895, z - 0.029], [arm + side * 0.0135, y + 0.872, z - 0.032], 0.053, 14);
    soft(b.dark, 0.085, 0.112, 0.097, arm + side * 0.013, y + 0.825, z - 0.030, 0.037, 2);
    drumBand(b.wornRed, arm + side * 0.003, y + 1.37, z, 0.075, 0.036);
    soft(b.bareMetal, 0.035, 0.30, 0.044, x + side * 0.139, y + 1.27, z - 0.135, 0.015, 2);
    pipe(b.dark, [[x + side * 0.105, y + 1.36, z - 0.155], [x + side * 0.115, y + 1.45, z - 0.165], [x + side * 0.068, y + 1.545, z - 0.085]], 0.014, 8);
  }
  soft(b.sleeve, 0.31, 0.29, 0.25, x, y + 1.03, z, 0.09, 2);
  soft(b.cloth, 0.39, 0.39, 0.27, x, y + 1.32, z, 0.095, 2);
  soft(b.dark, 0.27, 0.16, 0.05, x, y + 1.28, z - 0.143, 0.022, 2);
  soft(b.bareMetal, 0.15, 0.077, 0.044, x - 0.024, y + 1.38, z - 0.155, 0.018, 2);
  soft(b.cyan, 0.020, 0.010, 0.006, x + 0.026, y + 1.388, z - 0.177, 0.003);
  drum(b.bareMetal, x, z, y + 1.50, y + 1.58, 0.127, 0.123, 0.014);
  drum(b.dark, x, z, y + 1.575, y + 1.60, 0.112, 0.108, 0.008);
  // The helmet, its visor and the gasket round it.
  const head = [x, y + 1.72, z];
  const egg = (into, geometry, [w, h, d], dz) => add(into, geometry, placed(head[0], head[1], head[2] + dz).scale(new THREE.Vector3(w, h, d)));
  egg(b.paintedFrame, new THREE.SphereGeometry(0.145, 22, 14), [0.95, 1.08, 1.12], 0);
  egg(b.visor, new THREE.SphereGeometry(0.119, 24, 14), [1.02, 0.66, 0.61], -0.101);
  egg(b.dark, new THREE.TorusGeometry(0.119, 0.009, 5, 22), [1.02, 0.67, 1.3], -0.094);
  for (const side of [-1, 1]) {
    const ear = x + side * 0.131;
    rod(b.bareMetal, [ear, head[1] - 0.03, z + 0.025], [ear + side * 0.018, head[1] - 0.03, z + 0.025], 0.036, 16);
    ball(b.dark, [ear + side * 0.008, head[1] - 0.03, z + 0.025], 0.024);
  }
}

function suitDeck(zone, mats, lower) {
  clearPreviousFittings(zone);
  const b = bins();
  const { x: [first, last], z: front, bench, bay: [width, height], count } = LAYOUT.suitRack;
  const saved = Object.entries(lower.lockers);
  // Two tubes behind a ribbed diffuser, falling off to its edges.
  const backlight = basic('#E5F1F0', { fog: false });
  backlight.map = canvasTex(128, 384, (pen, w, h) => {
    pen.fillStyle = '#93AAB0';
    pen.fillRect(0, 0, w, h);
    for (const at of [0.27, 0.73]) {
      const fall = pen.createLinearGradient(w * (at - 0.25), 0, w * (at + 0.25), 0);
      [[0, 'rgba(236,246,246,0)'], [0.36, 'rgba(236,246,246,0.75)'], [0.5, '#FFFFFF'], [0.64, 'rgba(236,246,246,0.75)'], [1, 'rgba(236,246,246,0)']]
        .forEach(([t, colour]) => fall.addColorStop(t, colour));
      pen.fillStyle = fall;
      pen.fillRect(w * (at - 0.25), h * 0.02, w * 0.5, h * 0.96);
    }
    pen.fillStyle = 'rgba(38,58,66,0.30)';
    for (let i = 0; i < 48; i += 1) pen.fillRect(0, (i * h) / 48, w, h / 160);
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#A8D4EC', transparent: true, opacity: 0.09, roughness: 0.16, metalness: 0.37, depthWrite: false,
  });
  for (let i = 0; i < count; i += 1) {
    const x = first + i * (last - first) / (count - 1);
    const z = front;
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    zone.add(rack);
    const frame = bins();
    soft(frame.paintedFrame, width - 0.04, 0.071, 0.44, 0, 0.126, 0.21, 0.02, 2);
    soft(frame.paintedFrame, width - 0.04, 0.071, 0.44, 0, height + 0.116, 0.21, 0.02, 2);
    for (const side of [-1, 1]) {
      soft(frame.pressureShell, 0.053, height, 0.44, side * (width / 2 - 0.04), height / 2 + 0.08, 0.21, 0.018, 2);
      soft(frame.strip, 0.027, height - 0.21, 0.017, side * (width / 2 - 0.094), height / 2 + 0.116, 0.319, 0.008, 2);
    }
    const lit = bin();
    cube(lit, width - 0.174, height - 0.15, 0.021, 0, height / 2 + 0.088, 0.430);
    mesh(rack, lit, backlight, 'roci-locker-diffuser');
    const [wide, tall] = [width - 0.174, height - 0.15];
    add(frame.paintedFrame, member([[-wide / 2, -tall / 2], [wide / 2, -tall / 2], [wide / 2, tall / 2], [-wide / 2, tall / 2]],
      0.042, 0.03, { closed: true, radius: 0.03, bevel: 0.012 }), placed(0, height / 2 + 0.088, 0.417));
    emptySuit(frame, 0, 0.22);
    meshes(rack, frame, mats, 'vac-suit-bay');

    const [id, retained] = saved[i] ?? [];
    const hinge = retained?.hinge ?? new THREE.Group();
    for (const child of [...hinge.children]) {
      child.geometry.dispose();
      child.material.map?.dispose();
      child.material.dispose();
      child.removeFromParent();
    }
    hinge.position.set(-width / 2 + 0.035, 0.13, -0.029);
    rack.add(hinge);
    const door = bin();
    const pressing = outline([[0.004, 0.002], [width - 0.062, 0.002], [width - 0.062, height - 0.001], [0.004, height - 0.001]], 0.03);
    pressing.holes.push(outline([[0.032, 0.066], [0.032, height - 0.065], [width - 0.09, height - 0.065], [width - 0.09, 0.066]], 0.035, new THREE.Path()));
    add(door, pressed(pressing, 0.044, 0.012));
    const grip = width - 0.105;
    soft(door, 0.058, 0.20, 0.022, grip, 1.00, -0.016, 0.009, 2);
    pipe(door, [[grip, 0.925, -0.02], [grip, 0.925, -0.068], [grip, 1.075, -0.068], [grip, 1.075, -0.02]], 0.013, 12);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.15, height - 0.11), glass);
    pane.position.set(width / 2 - 0.028, height / 2, -0.014);
    pane.rotation.y = PI;
    hinge.add(pane);
    label(hinge, door, id ? id.toUpperCase() : 'SPARE', `BAY 0${i + 1}`, 0.24, 0.071, [width / 2 - 0.028, height - 0.09, -0.031], PI);
    mesh(hinge, door, mats.bareMetal, 'roci-glazed-locker-frame');
    if (retained) zone.getObjectByName(`roci-locker-${id}`).position.set(x, 1.12, z - 0.08);
  }
  const [bx, bz] = bench;
  soft(b.bareMetal, 1.55, 0.046, 0.42, bx, 0.45, bz, 0.02, 3);
  soft(b.paintedFrame, 1.49, 0.025, 0.38, bx, 0.413, bz, 0.01);
  for (const offset of [-0.65, 0.65]) {
    pipe(b.bareMetal, [[bx + offset, 0.025, bz - 0.17], [bx + offset, 0.14, bz - 0.19],
      [bx + offset, 0.35, bz - 0.12], [bx + offset, 0.415, bz - 0.03],
      [bx + offset, 0.415, bz + 0.09], [bx + offset, 0.027, bz + 0.18]], 0.023, 7);
  }
  cube(b.paintedFrame, 0.13, 2.36, 0.11, -1.42, 1.24, 1.73);
  cube(b.cyan, 0.045, 1.98, 0.035, -1.42, 1.24, 1.664);
  for (const x of [-1.02, -0.26, 0.50, 1.26, 2.02, 2.78]) {
    for (const z of [0.36, 0.94]) deckLamps(b.strip, { at: [x, 0.014, z], rows: 5, columns: 7, pitch: 0.054, size: 0.022 });
  }
  meshes(zone, b, mats, 'suit-deck-refit');
}

export function build({ zones, parts }) {
  const mats = { ...surfaces(), ...lamps(),
    plant: new THREE.MeshStandardMaterial({ color: '#436D46', roughness: 0.83 }),
    visor: new THREE.MeshStandardMaterial({ color: '#263A49', roughness: 0.21, metalness: 0.45 }),
    cloth: new THREE.MeshStandardMaterial({ color: REBUILD_COLOURS.paintedFrame, roughness: 0.92, metalness: 0.02 }),
    sleeve: new THREE.MeshStandardMaterial({ color: REBUILD_COLOURS.pressureShell, roughness: 0.92, metalness: 0.02 }),
  };
  const weave = { ...WORN, set: 'canvas', setScale: 0.22, setStrength: [0.9, 2, 0.8], mirror: 0, fill: 2.2 };
  wear(mats.cloth, weave);
  wear(mats.sleeve, weave);
  wear(mats.plant, { ...WORN, grime: 0.1, set: 'leather', setScale: 0.12, setStrength: [0.4, 1.5, 0.8], mirror: 0.1, fill: 1.4 });
  wear(mats.visor, { ...WORN, grime: 0.08, spread: 0.08, relief: 0.04, mirror: 0.9, fill: 1 });
  const suits = zones.suits ?? zones.airlock;
  shopEntry(suits, bins(), mats);
  suitDeck(suits, mats, parts.lower);
  store(zones['crate-store'], mats);
  return {
    airlock: chamber(zones.airlock, mats, parts.hatch),
    cargo: cargo(zones.cargo, mats),
    shop: shop(zones.shop, mats),
    engineering: engineering(zones.engineering, mats),
  };
}

const climb = (at, from, seconds) => ({ at, from, seconds, facing: 0, pitch: 0, how: 'climb' });
const transit = (id, label, to) => ({ id, part: `roci-${id}`, kind: 'ladder', act: 'go', label, to });
const smooth = (p) => p * p * (3 - 2 * p);

export const controls = [
  transit('shop-down', 'Climb down to the machine shop', climb(S.landing.at, [sx, 0, sz + 0.04], 2.0)),
  transit('shop-up', 'Climb up to the suit deck', climb(S.hatch.deckFoot, [sx, MEZZ, sz + 0.10], 2.0)),
  transit('engineering-down', 'Climb down to engineering', climb([ex, ENGINE, ez + 0.35], [ex, ey, ez], 2.4)),
  transit('engineering-up', 'Climb up to the machine shop', climb([ex, ey, ez + 0.52], [ex, ENGINE, ez - 0.06], 2.4)),
  ...DOOR_BUTTONS.map(([side, open]) => ({
    id: `airlock-${side}-${open ? 'open' : 'close'}`,
    part: `roci-airlock-${side}-${open ? 'open' : 'close'}`,
    kind: 'button',
    label: `Airlock: ${open ? 'open' : 'close'} ${side} doors`,
    move(p, own, { count }) {
      const { lock } = own.airlock.hatch;
      const key = side + open;
      if (lock.counts[key] === count) return;
      lock.counts[key] = count;
      command(lock, side, open);
    },
  })),
  {
    id: 'shop-diagnostics', part: 'roci-shop-diagnostics', kind: 'button', label: 'Workstation: run diagnostics',
    move(p, own, state) {
      if (p === 1) diagnostic(own.shop, 'AUTOMATED SYSTEM REPAIR', state.on ? 'DIAGNOSTIC COMPLETE' : 'DIAGNOSTIC STANDBY', state.on);
    },
  },
  {
    id: 'reactor-status', part: 'roci-reactor-status', kind: 'button', label: 'Reactor: check containment',
    move(p, own, state) {
      if (p === 1) diagnostic(own.engineering.monitor, 'REACTOR STATUS', state.on ? 'SELF-CHECK PASSED' : 'CONTAINMENT NOMINAL', state.on);
    },
  },
  { id: 'cargo-out', part: 'roci-cargo-out', kind: 'door', act: 'go', label: 'Door: back to the galley', to: GALLEY.fromCargo },
  {
    id: 'cargo-hatch', part: 'roci-cargo-hatch', kind: 'door', label: 'Cargo access: open or shut the inner hatch',
    move(p, own, state) {
      own.cargo.target = Number(state.on);
    },
  },
];

export function idle(t, own, drive) {
  if (!own) return;
  const { airlock, cargo } = own;
  if (cargo.progress !== cargo.target) {
    const delta = Math.min(Math.abs(cargo.target - cargo.progress), Math.max(0, t - (cargo.time ?? t)) / 0.9);
    cargo.progress += Math.sign(cargo.target - cargo.progress) * delta;
    cargo.lid.rotation.x = smooth(cargo.progress) * CARGO_SWING;
    if (cargo.progress === cargo.target) diagnostic(cargo.status, 'HATCH 05', cargo.target ? 'DORSAL HATCH OPEN' : 'SEALED', !!cargo.target);
  }
  cargo.time = t;
  const { lock } = airlock.hatch;
  const readout = [lock.inner, lock.outer, lock.pressure].map((value) => Math.round(value * 100)).join('/') + `/${lock.equalizing}/${lock.want}`;
  if (readout !== airlock.readout) {
    cycleReadout(airlock.status, lock);
    airlock.readout = readout;
    airlock.red.color.set(lock.inner || lock.outer ? '#78BAD2' : '#ED244A');
  }
  if (drive.zone !== 'engineering') return;
  const strength = 0.87 + 0.13 * Math.sin(t * 1.4);
  own.engineering.ringMaterial.color.setRGB(0.31 * strength, 0.71 * strength, strength);
}
