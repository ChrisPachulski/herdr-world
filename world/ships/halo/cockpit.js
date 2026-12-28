// The Halo's cockpit: the deep narrow tub sunk into the spine under the canopy, in the hull's own
// coordinates. The sill strip just inside the doorway and the seat cushion a step down are its
// one area (plan.js COCKPIT). Real single-seat research craft set what is in it (refs/halo
// board.md, frames 30 to 40): the X-15's tub, its D-shaped pale panel packed with round black
// gauges round a centre instrument, its red warning flags and switch rows; the ER-2's big hooded
// viewsight on top of the panel and its keypad; the M2-F2's consoles along both walls, the
// throttle in a marked gate at the left hand with breakers, guarded switches, a quadrant dial and
// a striped handle, the side stick on a booted base at the right hand with radio boxes, a switch
// panel with lamps and a striped handle; an ejection seat of the Martin-Baker kind, red cushions,
// a headbox with a striped pull loop over it and a striped firing handle between the knees;
// rudder pedals with red heel pads in the footwell under the panel; riveted walls with placards.
//
// The Halo's own: the centre instrument is the ring display, the four-engined ring drawn turning
// at the ring's speed; the viewsight looks straight down through the belly at what lies under the
// ship; the panel's readouts follow what the ship is doing (calm on the berth, the lift flags lit
// as it rises, the burn flags and the ring hot in the burn, the range counting out); the screen
// right of centre lists the space's sessions. Every word and number on it is the ship's own.
//
// The pilot's left, the port side, is +x: the throttle console. The panel is built in its own
// coordinates, `u` to the pilot's right (-x), `y` up, and out toward the pilot from its face at
// PANEL.z.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the area of the floor plan it builds, and no doorways
//   build({ zones })                builds into zones.cockpit and returns what idle moves
//   controls                        the controls in it
//   idle(t, own, drive)             every frame aboard
import { THREE, std, basic, canvasTex, text, glow } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lit, PAL, FACE, STENCIL, stripes, loft, superellipse, clamp, smooth, hash } from './kit.js';
import { COCKPIT, HELM, SILL, TUB, PANEL, STATUS } from './plan.js';

export const AREAS = [COCKPIT];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const ONE = new THREE.Vector3(1, 1, 1);
const there = (p) => Math.sin(Math.PI * p);       // a press in and out, as p runs 0 to 1

///////////////
// Measurements
///////////////

const SEAT = COCKPIT.anchors.seat.at;               // the seat cushion's middle, on the anchor
const WALL = TUB.half;                              // the tub's walls either side
const ARCH = { y: PANEL.top - PANEL.half, r: PANEL.half };       // the D's round top: the height of its centre, its radius
const FZ = PANEL.z;                                 // the panel's face
const VISOR = ARCH.r + 0.022;                       // the coaming's lip round the D's top
const CONSOLE = { inner: 0.34, top: 6.56, z0: 0.92, z1: 2.0, ease: 0.012 };   // each side console: its inboard face, top, aft and fore ends, how round its edges are
const LEDGE = { inner: 0.46, outer: 0.66, top: SILL + 0.035 };   // the sill ledge along each wall, out under the canopy rail
const DECK = { back: FZ + 0.02, front: TUB.z1, crown: 0.05 };    // the coaming deck from behind the panel to the windscreen's foot
const SCOPE = { at: [0, 7.05, FZ - 0.06], r: 0.08, long: 0.15, hood: 0.055 };  // the viewsight: its glass's middle, radius, housing and hood
const PPM = 1100;                                   // the panel's drawing, pixels a metre
const NEEDLE = { from: -0.75 * Math.PI, sweep: 1.5 * Math.PI };  // a needle's travel, clockwise from the top as the pilot sees it

// The panel's round gauges, in the panel's coordinates: [u, y] and radius. `marks` are the
// numbers round the dial, `band` a coloured arc [from, to, colour] of the needle's travel; a
// `ring` dial runs all the way round.
const GAUGES = [
  { id: 'thrust', at: [-0.150, 6.915], r: 0.040, label: 'THRUST', marks: ['0', '2', '4', '6', '8', '10'], band: [0.85, 1, '#E0402E'], tip: PAL.amber },
  { id: 'alt', at: [-0.285, 6.800], r: 0.048, label: 'ALT', marks: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], ring: true },
  { id: 'speed', at: [-0.170, 6.770], r: 0.048, label: 'SPEED', marks: ['0', '50', '100', '150', '200', '260'], band: [0.9, 1, '#E0402E'] },
  { id: 'climb', at: [-0.285, 6.670], r: 0.044, label: 'CLIMB', marks: ['DN', '2', '0', '2', 'UP'] },
  { id: 'fuel', at: [-0.170, 6.650], r: 0.042, label: 'FUEL', marks: ['E', '1/4', '1/2', '3/4', 'F'], band: [0, 0.15, '#E0402E'] },
  { id: 'o2', at: [-0.285, 6.552], r: 0.034, label: 'O2', marks: ['0', '5', '10'], band: [0, 0.2, '#E0402E'] },
  { id: 'hyd', at: [-0.170, 6.552], r: 0.034, label: 'HYD', marks: ['0', '2', '4'] },
  { id: 'rpm', at: [0.105, 6.925], r: 0.036, label: 'RING RPM', marks: ['0', '2', '4', '6'], tip: PAL.amber },
  { id: 'temp', at: [0.170, 6.665], r: 0.044, label: 'RING TEMP', marks: ['0', '2', '4', '6', '8'], band: [0.8, 1, '#E0402E'] },
  { id: 'egt', at: [0.290, 6.665], r: 0.044, label: 'MAIN EGT', marks: ['0', '3', '6', '9', '12'], band: [0.82, 1, '#E0402E'] },
  { id: 'volts', at: [0.170, 6.552], r: 0.034, label: 'VOLTS', marks: ['0', '14', '28'], band: [0.6, 0.85, '#4FBF6A'] },
  { id: 'cabin', at: [-0.385, 6.700], r: 0.028, label: 'CABIN', marks: ['0', '2', '4'], band: [0.8, 1, '#E0402E'] },
  { id: 'accel', at: [0.385, 6.700], r: 0.028, label: 'G', marks: ['-2', '0', '2', '4', '6'], band: [0.85, 1, '#E0402E'] },
];
const CELL = { ring: 16, flags: 17, tiles: 19 };   // the face atlas's cells past the gauges'
const RING_BOX = { at: [0, 6.700], half: 0.11, r: 0.088 };   // the ring display's square housing and its round face
const TILES = { y: 6.845, words: ['BERTH', 'LIFT', 'BURN', 'ORBIT'], at: [-0.0675, -0.0225, 0.0225, 0.0675], w: 0.04, h: 0.022 };
// The warning flags, two columns of four, each with what lights it (a calm one never lights).
const FLAGS = { w: 0.07, h: 0.034, ys: [6.588, 6.546, 6.504, 6.462], cols: [
  { u: -0.40, flags: [['RING HOT', 'burn'], ['LIFT JETS', 'lift'], ['O2 LOW', 'calm'], ['FIRE', 'calm']] },
  { u: 0.40, flags: [['MAIN BURN', 'burn'], ['GEAR', 'lift'], ['CALL', 'call'], ['GEN OUT', 'calm']] },
] };
const SWITCHES = [[-0.33, 'BATT'], [-0.27, 'GEN'], [-0.21, 'PITOT'], [-0.15, 'NAV'], [0.13, 'SCOPE'], [0.19, 'RING']];
const KEYPAD = { at: [0.29, 6.50], w: 0.075, h: 0.095 };
const COUNTER = { at: [0, 6.555], w: 0.075, h: 0.03 };
const SCREEN = { w: 0.16, h: 0.115 };               // the sessions screen at STATUS

// The left console's fittings, in the hull's coordinates.
const QUADRANT = { x0: 0.37, x1: 0.47, z0: 1.08, z1: 1.42, top: 6.60, pivot: [0.42, 6.585, 1.25], rest: -0.38, full: 0.36 };
const TRIM = { at: [0.352, 6.535, 1.53], r: 0.05 };
const HOME = { at: [0.43, CONSOLE.top, 1.64] };
const GUARDS = [1.75, 1.83, 1.91];
const BREAKERS = { z0: 1.50, z1: 1.98, y0: 6.58, y1: 6.78, cols: 6, rows: 4 };
const LEVER = { at: [0.49, 6.70, 2.12] };
// The right console's.
const ARMREST = { x: -0.415, half: 0.045, z0: 0.95, z1: 1.27 };
const STICK = { at: [-0.42, CONSOLE.top, 1.40] };
const RADIOS = [[1.60, 1.79, 'COMM 1'], [1.81, 1.995, 'COMM 2']];
const SWITCHBOARD = { z0: 1.15, z1: 1.58, y0: 6.58, y1: 6.78, toggles: [[1.50, 6.735], [1.42, 6.735], [1.34, 6.735], [1.50, 6.665], [1.42, 6.665], [1.34, 6.665]], lamps: [6.735, 6.700, 6.665, 6.630], lampZ: 1.23 };

// The two lamps (COCKPIT.lights): the flood over the panel and the fill in the footwell; and the
// air the canopy lets in.
const FLOOD = { color: '#FFE6C4', power: 1.7, reach: 2.4, decay: 1.4, at: [0, 6.98, 1.85] };
const FILL = { color: '#CFE0FF', power: 0.75, reach: 1.7, decay: 1.8, at: [0, 6.62, 2.0] };
const AIR = { sky: '#C9D4E0', ground: '#4A443C', power: 0.95 };

// The photographed grain this file's own surfaces wear (wear.js), over the colours they are drawn in:
// a scout kept in good order, as the kit's are.
const KEPT = { ship: 'halo', room: 'room', ahead: 0, scale: 1.2, grime: 0.16, chips: 0, relief: 0.12, spread: 0.14, dirt: '#1B1F26' };
// The drawn plates stand under the hangar's full light with the canopy up: taken down this far, their
// blue-grey holds instead of burning out to white.
const SHADE = new THREE.Color('#CFD2D5');
const GRAIN = {
  wall: { set: 'plastic', setScale: 0.45, setStrength: [1.6, 4, 1.8], mirror: 0.2, fill: 0.6, grime: 0.24, low: 0.3, under: 0.5 },
  floor: { set: 'plate', setScale: 0.42, setStrength: [1.1, 1.6, 1.2], mirror: 0.35, fill: 0.7, grime: 0.3 },
  plate: { set: 'plastic', setScale: 0.3, setStrength: [1.2, 2.6, 1.6], mirror: 0.18, fill: 0.5 },
  skin: { set: 'metal', setScale: 0.3, setStrength: [1.2, 1.6, 1.2], mirror: 0.45, fill: 1.4 },
  stripe: { set: 'plastic', setScale: 0.2, setStrength: [1.2, 3, 1.6], fill: 0.6 },
  webbing: { set: 'canvas', setScale: 0.09, setStrength: [1.2, 3, 1], fill: 0.7 },
  hide: { set: 'leather', setScale: 0.3, setStrength: [2.2, 9, 3], mirror: 0.35, fill: 0.35, grime: 0.34, spread: 0.25 },
};

// The sessions screen's words for what each session is doing, and for the ship's phase.
const HUE = { blocked: '#FF6A55', done: '#6DFFA8', working: '#7CCBFF', idle: '#B8C4CC', offline: '#6A7480' };
const WORD = { blocked: 'NEEDS YOU', done: 'DONE', working: 'WORKING', idle: 'IDLE', offline: 'OFFLINE' };
const PHASE = { docked: 'ON BERTH', lift: 'LIFT', jump: 'BURN', drop: 'COAST', land: 'LANDING', orbit: 'ORBIT' };

///////////////
// Shapes
///////////////

// Many small parts gathered by material, then made into one mesh for each.
function pile() {
  const lots = new Map();
  const add = (geometry, material) => {
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(geometry);
  };
  // A part placed at `at`, turned by [x, y, z] (in that order).
  const put = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => {
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), ONE));
    add(geometry, material);
  };
  const into = (parent) => {
    const made = [];
    for (const [material, list] of lots) {
      const mesh = new THREE.Mesh(merged(list), material);
      parent.add(mesh);
      made.push(mesh);
    }
    lots.clear();
    return made;
  };
  return { add, put, into };
}

// Geometries with position, normal and uv, as one.
function merged(list) {
  let count = 0;
  let indices = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    count += g.attributes.position.count;
    indices += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const index = new Uint32Array(indices);
  let at = 0;
  let k = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
    if (g.index) for (const i of g.index.array) index[k++] = i + at;
    else for (let i = 0; i < n; i += 1) index[k++] = i + at;
    at += n;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

// A flat four-cornered face from its corners as the viewer sees them (lower left, lower right,
// upper right, upper left), its drawing taken from `rect` [u0, v0, u1, v1] of a texture.
function quad(corners, rect = [0, 0, 1, 1]) {
  const [a, b, c, d] = corners;
  const [u0, v0, u1, v1] = rect;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
  geometry.computeVertexNormals();
  return geometry;
}
// A face standing upright, w by h, its middle at [u, y], `d` out toward the viewer: in the panel's
// coordinates, or any whose +z faces the viewer.
const upright = (u, y, d, w, h, rect) => quad([[u - w / 2, y - h / 2, d], [u + w / 2, y - h / 2, d], [u + w / 2, y + h / 2, d], [u - w / 2, y + h / 2, d]], rect);
// A face lying flat on top of something at height y, x from `left` to `right` as the seated pilot
// sees it and z from z0 aft to z1 forward (forward is up the drawing).
const lying = (left, right, y, z0, z1, rect) => quad([[left, y, z0], [right, y, z0], [right, y, z1], [left, y, z1]], rect);
// A face on a wall at x, seen from the middle of the tub: y from y0 to y1, z from z0 to z1.
const onWall = (x, y0, y1, z0, z1, rect) => (x > 0 ? quad([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], rect) : quad([[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]], rect));
// A console's drawn plates, on the side `s` (+1 port, -1 starboard): its top and its inboard face,
// each rolled halfway round the console's eased edge so the two meet on it, and drawn in from its
// fore and aft ends. `line` is a plate's section, [x out from the middle, y, its facing in x and y,
// how far across the drawing]; `runs` the stretches of z it covers, each with how many of the points it takes.
function rolled(s, line, runs, uvAt) {
  const [position, normal, uv] = [[], [], []];
  for (const [za, zb, most] of runs) {
    for (let i = 1; i < most; i += 1) {
      const corners = [[i - 1, za], [i, za], [i, zb], [i - 1, zb]].map(([k, z]) => ({ p: line[k], z }));
      const order = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of order) {
        const { p: [x, y, nx, ny, k], z } = corners[o];
        position.push(s * (x + nx * 0.0005), y + ny * 0.0005, z);
        normal.push(s * nx, ny, 0);
        uv.push(...uvAt(k, z));
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
// A point `a` round a console's eased edge, from its top (0) to its inboard face (a quarter turn).
const eased = (a) => {
  const { inner, top, ease: r } = CONSOLE;
  return [inner + r - r * Math.sin(a), top - r + r * Math.cos(a), -Math.sin(a), Math.cos(a)];
};
function consoleTop(s, [u0, v0, u1, v1]) {
  const { inner, top, z0, z1, ease: r } = CONSOLE;
  const line = [[WALL, top, 0, 1], ...[0, 1, 2].map((i) => eased((i * Math.PI) / 8))].map((p) => [...p, (WALL - p[0]) / (WALL - inner)]);
  return rolled(s, line, [[z0 + r, z1 - r, line.length]], (k, z) => [u0 + (s > 0 ? k : 1 - k) * (u1 - u0), v0 + ((z - z0) / (z1 - z0)) * (v1 - v0)]);
}
// `hole` [z0, z1, y0]: a notch left in the face from y0 up.
function consoleSide(s, [u0, v0, u1, v1], hole = null) {
  const { inner, top, z0, z1, ease: r } = CONSOLE;
  const feet = [...(hole ? [hole[2]] : []), TUB.floor].map((y) => [inner, y, -1, 0]);
  const line = [...[2, 3, 4].map((i) => eased((i * Math.PI) / 8)), ...feet].map((p) => [...p, (p[1] - TUB.floor) / (top - TUB.floor)]);
  const [a, b] = [z0 + r, z1 - r];
  const uvAt = (k, z) => [u0 + ((s > 0 ? z - z0 : z1 - z) / (z1 - z0)) * (u1 - u0), v0 + k * (v1 - v0)];
  if (!hole) return rolled(s, line, [[a, b, line.length]], uvAt);
  return merged([rolled(s, line, [[a, hole[0], line.length], [hole[1], b, line.length]], uvAt), rolled(s, line.slice(-2), [[hole[0], hole[1], 2]], uvAt)]);
}

// A surface through rows of points, every row the same count, each face wound to be seen from
// `toward(middle)`, a point.
function sheet(rows, toward) {
  const position = [];
  const uv = [];
  const last = rows[0].length - 1;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < last; j += 1) {
      const corner = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]].map((p) => new THREE.Vector3(...p));
      const flat = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]].map(([a, b]) => [a / last, b / (rows.length - 1)]);
      const middle = corner.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(0.25);
      const facing = new THREE.Vector3().crossVectors(corner[1].clone().sub(corner[0]), corner[2].clone().sub(corner[0]));
      const order = facing.dot(new THREE.Vector3(...toward(middle)).sub(middle)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of order) {
        position.push(corner[o].x, corner[o].y, corner[o].z);
        uv.push(...flat[o]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return smoothed(geometry, 0.8);
}

// A block with its edges eased by `r` (a third of its thinnest side, up to a centimetre, when not
// given), its drawing laid whole on every face; a face too narrow to carry one takes the plain
// middle of it. The thinnest slips stay square: no eye finds their edges.
function block(w, h, d, r = Math.min(0.01, Math.min(w, h, d) * 0.32), steps = 1) {
  if (Math.min(w, h, d) < 0.005) return new THREE.BoxGeometry(w, h, d);
  const geometry = roundedBox(w, h, d, r, steps);
  const at = geometry.attributes.position;
  const size = [w, h, d];
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    const [u, v] = [[2, 1], [0, 2], [0, 1]][Math.floor((i * 3) / at.count)];
    const share = Math.min(size[u], size[v]) < 0.06 ? 0.2 : 1;
    uv[i * 2] = 0.5 + (at.getComponent(i, u) / size[u]) * share;
    uv[i * 2 + 1] = 0.5 + (at.getComponent(i, v) / size[v]) * share;
  }
  return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// A striped handle, its stripes crossing it all the way along its length (z).
function banded(w, h, d) {
  const geometry = block(w, h, d, Math.min(w, h) * 0.42, 2);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) geometry.attributes.uv.setXY(i, 0.5 + at.getZ(i) / 0.24, 0.5 + (at.getX(i) + at.getY(i)) / (w + h));
  return geometry;
}

// The share of a drawing left when a face [a0, a1] by [b0, b1] is drawn in by `r` all round.
function cropped([u0, v0, u1, v1], wide, tall, r) {
  const [du, dv] = [((u1 - u0) * r) / wide, ((v1 - v0) * r) / tall];
  return [u0 + du, v0 + dv, u1 - du, v1 - dv];
}

// A moulded ring round a dial, its face toward +z: up its outer side, over a rounded brow and down
// to the glass. `r` its inside, `wide` across the band, `high` off the face it stands on.
function bezel(r, wide, high, segments = 28) {
  const profile = [[1, 0], [1, 0.62], [0.8, 0.94], [0.35, 0.96], [0, 0.35]];
  return new THREE.LatheGeometry(profile.map(([k, y]) => new THREE.Vector2(r + wide * k, high * y)), segments).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
}

// A flat strap of webbing from a to b, `w` wide and `t` thick, its face looking along `normal`.
function strap(a, b, w, t, normal) {
  const from = new THREE.Vector3(...a);
  const run = new THREE.Vector3(...b).sub(from);
  const along = run.clone().normalize();
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(...normal), along).normalize();
  const face = new THREE.Vector3().crossVectors(side, along).normalize();
  const geometry = block(w, run.length(), t, t * 0.45);
  geometry.applyMatrix4(new THREE.Matrix4().makeBasis(side, along, face).setPosition(from.addScaledVector(run, 0.5)));
  return geometry;
}

// A round bar from a to b, `r` thick.
function rod(a, b, r, sides = 14) {
  const from = new THREE.Vector3(...a);
  const run = new THREE.Vector3(...b).sub(from);
  const geometry = new THREE.CylinderGeometry(r, r, run.length(), sides, 1);
  geometry.applyMatrix4(new THREE.Matrix4().compose(from.addScaledVector(run, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize()), ONE));
  return geometry;
}

// A tube along a smooth line through `points`.
const tube = (points, r, segments = 24, sides = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, r, sides, false);

// A cushion: a slab `w` either side and `h` either side of its middle, `long` along its local z
// from 0, its ends rolled off and its faces drawn down along each of its `seams` (places on z), as
// stuffing pulls to a line of stitches. Built lying along z; the caller turns it.
function pillow(w, h, long, square = 4, seams = []) {
  const roll = Math.min(0.035, long * 0.2);
  const over = [0, 0.03, 0.12, 0.3, 0.6, 1];
  const stations = [...over.map((k) => k * roll), ...over.map((k) => long - k * roll), ...seams.flatMap((z) => [-0.028, -0.012, 0, 0.012, 0.028].map((d) => z + d))].sort((a, b) => b - a);
  const rings = stations.map((z) => {
    const near = Math.min(1, Math.min(z, long - z) / roll);
    const k = 0.62 + 0.38 * Math.sqrt(1 - (1 - near) ** 2);
    const drawn = seams.reduce((sum, seam) => sum + Math.exp(-(((z - seam) / 0.013) ** 2)), 0);
    return Array.from({ length: 28 }, (_, j) => {
      const [x, y] = superellipse(w - h * (1 - k), h * k * (1 - 0.32 * drawn), h * k * (1 - 0.32 * drawn), square, (j / 28) * TAU);
      return [x, y, z];
    });
  });
  return loft(rings, null, { caps: true }).geometry;
}

// A shaped grip: sections up its height, each [height, half-width, half-depth, lean forward].
function grip(sections) {
  const rings = sections.map(([y, w, d, lean]) => {
    const ring = Array.from({ length: 20 }, (_, j) => {
      const [x, z] = superellipse(w, d, d, 2.4, (j / 20) * TAU);
      return [x, y, z + lean];
    });
    return [...ring, ring[0]];
  });
  return sheet(rings, (m) => [m.x * 4, m.y, m.z * 4]);
}

// The panel's D outline, in the panel's coordinates, round from the lower left.
function outline(r = ARCH.r, bottom = PANEL.bottom, segments = 36) {
  const points = [[-r, bottom], [r, bottom]];
  for (let i = 0; i <= segments; i += 1) {
    const a = (Math.PI * i) / segments;
    points.push([r * Math.cos(a), ARCH.y + r * Math.sin(a)]);
  }
  return points;
}

///////////////
// Drawings
///////////////

// The largest font, at or below `size` pixels, that keeps `words` inside `room`.
function fit(pen, words, room, size, family = FACE, weight = 700) {
  pen.font = `${weight} ${size}px ${family}`;
  const wide = pen.measureText(words).width;
  const px = wide > room ? Math.max(4, Math.floor((size * room) / wide)) : size;
  return `${weight} ${px}px ${family}`;
}
function label(pen, words, x, y, room, size, color = '#14181C', family = FACE, align = 'center') {
  text(pen, words, x, y, { font: fit(pen, words, room, size, family), color, align, base: 'middle' });
}
function dot(pen, x, y, r, color) {
  pen.fillStyle = color;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}
// Rivets along a line from (x0, y0) to (x1, y1), about `every` pixels apart.
function rivets(pen, x0, y0, x1, y1, every, color = 'rgba(40, 46, 54, 0.55)', r = 1.6) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / every));
  for (let i = 0; i <= n; i += 1) dot(pen, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, color);
}
// A riveted plate: a fill, an edge line and rivets round it.
function plateAt(pen, x, y, w, h, fill, every = 14) {
  pen.fillStyle = fill;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(20, 26, 32, 0.55)';
  pen.lineWidth = 1.5;
  pen.strokeRect(x + 1, y + 1, w - 2, h - 2);
  for (const [a, b, c, d] of [[x + 5, y + 5, x + w - 5, y + 5], [x + 5, y + h - 5, x + w - 5, y + h - 5], [x + 5, y + 5, x + 5, y + h - 5], [x + w - 5, y + 5, x + w - 5, y + h - 5]]) rivets(pen, a, b, c, d, every);
}

// A dial face filling a square cell `s` across: black, ticks and numbers round the needle's travel,
// a coloured band, the gauge's name. The needle is a mesh of its own.
function dial(pen, s, gauge) {
  const c = s / 2;
  const R = s * 0.47;
  dot(pen, c, c, R, '#121417');
  const at = (k, r) => {
    const a = gauge.ring ? k * TAU : NEEDLE.from + NEEDLE.sweep * k;
    return [c + r * Math.sin(a), c - r * Math.cos(a)];
  };
  if (gauge.band) {
    const [from, to, colour] = gauge.band;
    pen.strokeStyle = colour;
    pen.lineWidth = s * 0.05;
    pen.beginPath();
    pen.arc(c, c, R * 0.86, NEEDLE.from + NEEDLE.sweep * from - Math.PI / 2, NEEDLE.from + NEEDLE.sweep * to - Math.PI / 2);
    pen.stroke();
  }
  const steps = gauge.ring ? 50 : 30;
  const every = gauge.ring ? 5 : 6;
  for (let i = 0; i < steps + (gauge.ring ? 0 : 1); i += 1) {
    const major = i % every === 0;
    const [x0, y0] = at(i / steps, R * (major ? 0.74 : 0.82));
    const [x1, y1] = at(i / steps, R * 0.93);
    pen.strokeStyle = '#E8ECEE';
    pen.lineWidth = major ? s * 0.016 : s * 0.008;
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
  gauge.marks.forEach((mark, i) => {
    const k = gauge.ring ? i / gauge.marks.length : i / (gauge.marks.length - 1);
    const [x, y] = at(k, R * 0.58);
    label(pen, mark, x, y, s * 0.2, Math.round(s * 0.11), '#F2F4F4');
  });
  label(pen, gauge.label, c, c + R * 0.42, R * 1.1, Math.round(s * 0.085), '#C9D2D8');
}

// The ring display's face: degree ticks round it, the four ring engines numbered at the diagonals,
// a fixed reference cross; the turning ring is a rotor drawn over it.
function ringFace(pen, s) {
  const c = s / 2;
  const R = s * 0.48;
  dot(pen, c, c, R, '#071018');
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU;
    const long = i % 9 === 0;
    pen.strokeStyle = long ? '#BFEFFF' : 'rgba(150, 210, 240, 0.6)';
    pen.lineWidth = long ? 2.4 : 1.2;
    pen.beginPath();
    pen.moveTo(c + Math.sin(a) * R * (long ? 0.86 : 0.91), c - Math.cos(a) * R * (long ? 0.86 : 0.91));
    pen.lineTo(c + Math.sin(a) * R * 0.97, c - Math.cos(a) * R * 0.97);
    pen.stroke();
  }
  ['1', '2', '3', '4'].forEach((n, i) => {
    const a = TAU / 8 + (i * TAU) / 4;
    label(pen, n, c + Math.sin(a) * R * 0.76, c - Math.cos(a) * R * 0.76, s * 0.08, Math.round(s * 0.07), '#8FDFFF');
  });
  pen.strokeStyle = 'rgba(255, 196, 80, 0.85)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(c - R * 0.22, c);
  pen.lineTo(c - R * 0.06, c);
  pen.moveTo(c + R * 0.06, c);
  pen.lineTo(c + R * 0.22, c);
  pen.moveTo(c, c - R * 0.22);
  pen.lineTo(c, c - R * 0.06);
  pen.stroke();
}

// The turning ring: the ring of airfoil seen end on, its four spokes and pods, the four ring
// engines glowing at the diagonals, and a notch to show it turning.
function ringRotor(pen, s) {
  const c = s / 2;
  const R = s * 0.34;
  pen.clearRect(0, 0, s, s);
  pen.strokeStyle = '#7FE3FF';
  pen.lineWidth = s * 0.05;
  pen.beginPath();
  pen.arc(c, c, R, 0, TAU);
  pen.stroke();
  pen.lineWidth = s * 0.016;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4;
    pen.beginPath();
    pen.moveTo(c + Math.sin(a) * s * 0.05, c - Math.cos(a) * s * 0.05);
    pen.lineTo(c + Math.sin(a) * R, c - Math.cos(a) * R);
    pen.stroke();
    dot(pen, c + Math.sin(a) * R * 1.2, c - Math.cos(a) * R * 1.2, s * 0.03, '#BFEFFF');
    const e = a + TAU / 8;
    dot(pen, c + Math.sin(e) * R, c - Math.cos(e) * R, s * 0.042, '#E8FBFF');
  }
  dot(pen, c, c, s * 0.05, '#7FE3FF');
  pen.fillStyle = '#FFB627';
  pen.fillRect(c - s * 0.012, c - R - s * 0.07, s * 0.024, s * 0.05);
  label(pen, 'RING', c, c + R * 0.55, s * 0.2, Math.round(s * 0.07), '#8FDFFF');
}

// A warning flag: red, the words in white; dimmed by its material when not lit.
function flag(pen, w, h, words) {
  pen.fillStyle = '#C8211B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A0A08';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  label(pen, words, w / 2, h / 2 + 1, w * 0.86, Math.round(h * 0.56), '#FFF4E8', STENCIL);
}
// A mode tile over the ring display.
function tile(pen, w, h, words, colour) {
  pen.fillStyle = '#0B1820';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = colour;
  pen.lineWidth = 3;
  pen.strokeRect(3, 3, w - 6, h - 6);
  label(pen, words, w / 2, h / 2 + 1, w * 0.84, Math.round(h * 0.56), colour, STENCIL);
}

// The face atlas: the lit dial faces, the ring display's face, the flags and the mode tiles, in
// cells 256 pixels across, four to a row.
function faces() {
  const cell = 256;
  const tall = 5 * cell;
  const at = (n, row = null) => (row === null ? [(n % 4) * cell, Math.floor(n / 4) * cell, cell, cell] : [(n % 4) * cell, Math.floor(n / 4) * cell + row * 64, cell, 64]);
  const texture = canvasTex(1024, tall, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 1024, tall);
    const inCell = ([x, y, w, h], draw) => {
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(w, h);
      pen.restore();
    };
    GAUGES.forEach((gauge, i) => inCell(at(i), (w) => dial(pen, w, gauge)));
    inCell(at(CELL.ring), (w) => ringFace(pen, w));
    FLAGS.cols.forEach((col, k) => col.flags.forEach(([words], row) => inCell(at(CELL.flags + k, row), (w, h) => flag(pen, w, h, words))));
    const colours = ['#6DFFA8', '#FFB627', '#7FE3FF', '#7CCBFF'];
    TILES.words.forEach((words, row) => inCell(at(CELL.tiles, row), (w, h) => tile(pen, w, h, words, colours[row])));
  });
  const rect = ([x, y, w, h]) => [x / 1024, 1 - (y + h) / tall, (x + w) / 1024, 1 - y / tall];
  return { texture, cell: (n, row = null) => rect(at(n, row)) };
}

// An atlas of drawings: each item w by h pixels, packed in rows; rect(key) gives where it lies.
function atlas(width, height, items) {
  const placed = {};
  let x = 0;
  let y = 0;
  let row = 0;
  for (const item of [...items].sort((a, b) => b.h - a.h)) {
    if (x + item.w > width) {
      x = 0;
      y += row + 4;
      row = 0;
    }
    placed[item.key] = { x, y, w: item.w, h: item.h };
    x += item.w + 4;
    row = Math.max(row, item.h);
  }
  const texture = canvasTex(width, height, (pen) => {
    for (const item of items) {
      const p = placed[item.key];
      pen.save();
      pen.translate(p.x, p.y);
      pen.beginPath();
      pen.rect(0, 0, p.w, p.h);
      pen.clip();
      item.draw(pen, p.w, p.h);
      pen.restore();
    }
  });
  const rect = (key) => {
    const p = placed[key];
    return [p.x / width, 1 - (p.y + p.h) / height, (p.x + p.w) / width, 1 - p.y / height];
  };
  return { texture, rect };
}

// The panel's face: pale blue-grey, riveted round its edge and along its seams, a dark socket and
// four screws for every gauge and its name under it, the flags' frames and headers, the switches'
// names, the keypad's and the screen's surrounds, the nameplate. Drawn as the pilot sees it.
function drawPanel(pen, w, h) {
  const px = (u) => (u + ARCH.r) * PPM;
  const py = (y) => (PANEL.top - y) * PPM;
  const m = (v) => v * PPM;
  pen.save();
  pen.beginPath();
  pen.moveTo(px(-ARCH.r), py(PANEL.bottom));
  pen.lineTo(px(ARCH.r), py(PANEL.bottom));
  pen.lineTo(px(ARCH.r), py(ARCH.y));
  pen.arc(px(0), py(ARCH.y), m(ARCH.r), 0, Math.PI, true);
  pen.closePath();
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#B9C6CF');
  shade.addColorStop(1, '#9AA9B4');
  pen.fillStyle = shade;
  pen.fill();
  pen.clip();
  // The seams between the three panels and the switch strip, riveted.
  pen.strokeStyle = 'rgba(36, 44, 52, 0.45)';
  pen.lineWidth = 2;
  for (const u of [-0.118, 0.118]) {
    pen.beginPath();
    pen.moveTo(px(u), py(6.88));
    pen.lineTo(px(u), py(6.505));
    pen.stroke();
    const k = u < 0 ? -6 : 6;
    rivets(pen, px(u) + k, py(6.87), px(u) + k, py(6.52), 22);
  }
  pen.beginPath();
  pen.moveTo(px(-0.44), py(6.505));
  pen.lineTo(px(0.44), py(6.505));
  pen.stroke();
  rivets(pen, px(-0.36), py(6.497), px(0.36), py(6.497), 24);
  // The edge: a dark line just in from it and rivets all round.
  pen.strokeStyle = 'rgba(30, 36, 42, 0.7)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(px(0), py(ARCH.y), m(ARCH.r - 0.008), 0, Math.PI, true);
  pen.stroke();
  for (let i = 0; i <= 40; i += 1) {
    const a = (Math.PI * i) / 40;
    dot(pen, px(Math.cos(a) * (ARCH.r - 0.016)), py(ARCH.y + Math.sin(a) * (ARCH.r - 0.016)), 2, 'rgba(40, 46, 54, 0.6)');
  }
  rivets(pen, px(-0.44), py(6.408), px(0.44), py(6.408), 26);
  // Each gauge: its socket, four screws and its name.
  for (const g of GAUGES) {
    const [u, y] = g.at;
    dot(pen, px(u), py(y), m(g.r + 0.007), '#1C2024');
    for (let i = 0; i < 4; i += 1) {
      const a = TAU / 8 + (i * TAU) / 4;
      dot(pen, px(u + Math.cos(a) * (g.r + 0.011)), py(y + Math.sin(a) * (g.r + 0.011)), 2.6, '#3A4048');
    }
    label(pen, g.label, px(u), py(y - g.r - 0.0125), m(2.6 * g.r), 12, '#1C2024', STENCIL);
  }
  // The ring display's housing is a box of its own; round it, a white frame.
  pen.strokeStyle = '#F2F4F6';
  pen.lineWidth = 3;
  pen.strokeRect(px(-RING_BOX.half - 0.008), py(RING_BOX.at[1] + RING_BOX.half + 0.008), m(2 * RING_BOX.half + 0.016), m(2 * RING_BOX.half + 0.016));
  label(pen, 'RANGE KM', px(0), py(6.522), m(0.07), 11, '#1C2024', STENCIL);
  // The flags' frames and headers.
  for (const col of FLAGS.cols) {
    const top = FLAGS.ys[0] + FLAGS.h / 2 + 0.006;
    const bottom = FLAGS.ys[3] - FLAGS.h / 2 - 0.006;
    pen.fillStyle = '#2A2E33';
    pen.fillRect(px(col.u - FLAGS.w / 2 - 0.006), py(top), m(FLAGS.w + 0.012), m(top - bottom));
    label(pen, col.u < 0 ? 'WARNING' : 'CAUTION', px(col.u), py(top + 0.009), m(FLAGS.w), 13, '#9A1410', STENCIL);
  }
  // The switches' names, the lamps' sockets.
  for (const [u, words] of SWITCHES) {
    pen.fillStyle = '#2A2E33';
    pen.fillRect(px(u) - m(0.007), py(6.458), m(0.014), m(0.018));
    label(pen, words, px(u), py(6.428), m(0.055), 11, '#1C2024', STENCIL);
    label(pen, 'ON', px(u), py(6.478), m(0.03), 9, '#1C2024', STENCIL);
  }
  for (const u of [-0.04, 0, 0.04]) dot(pen, px(u), py(6.47), m(0.0065), '#24282C');
  // The keypad's surround and name; the sessions screen's name.
  pen.fillStyle = '#24282C';
  pen.fillRect(px(KEYPAD.at[0] - KEYPAD.w / 2 - 0.006), py(KEYPAD.at[1] + KEYPAD.h / 2 + 0.006), m(KEYPAD.w + 0.012), m(KEYPAD.h + 0.012));
  label(pen, 'NAV ENTRY', px(KEYPAD.at[0]), py(KEYPAD.at[1] - KEYPAD.h / 2 - 0.013), m(0.08), 11, '#1C2024', STENCIL);
  label(pen, 'SESSIONS', px(-STATUS[0]), py(STATUS[1] - SCREEN.h / 2 - 0.016), m(0.1), 12, '#1C2024', STENCIL);
  // The nameplate.
  pen.fillStyle = '#20262C';
  pen.fillRect(px(-0.05), py(6.432), m(0.1), m(0.022));
  label(pen, 'HALO  RS-07', px(0), py(6.421), m(0.092), 15, '#E8ECEE', STENCIL);
  pen.restore();
}

// A console's top seen from the seat, forward up the drawing: `side` +1 the left (port) console,
// -1 the right.
function drawConsole(pen, w, h, side) {
  const ppm = w / (WALL - CONSOLE.inner);
  const pz = (z) => (CONSOLE.z1 - z) * ppm;
  const pxs = (x) => (side > 0 ? WALL - x : -CONSOLE.inner - x) * ppm;
  plateAt(pen, 0, 0, w, h, '#A3B1BC', 16);
  pen.strokeStyle = 'rgba(30, 36, 42, 0.45)';
  pen.lineWidth = 1.5;
  for (const z of side > 0 ? [1.04, 1.46, 1.70, 1.97] : [1.30, 1.56, 1.80]) {
    pen.beginPath();
    pen.moveTo(0, pz(z));
    pen.lineTo(w, pz(z));
    pen.stroke();
  }
  const words = (z, s, size = 13, color = '#1C2024') => label(pen, s, w / 2, pz(z), w * 0.86, size, color, STENCIL);
  if (side > 0) {
    // NO STEP aft, the throttle's name, the trim scale, the return switch, the arming switches.
    pen.fillStyle = PAL.yellow;
    pen.fillRect(w * 0.08, pz(1.0), w * 0.84, ppm * 0.05);
    stripes(pen, w * 0.08, pz(1.0), w * 0.12, ppm * 0.05);
    stripes(pen, w * 0.8, pz(1.0), w * 0.12, ppm * 0.05);
    words(0.975, 'NO STEP', 14, '#16181B');
    words(1.055, 'THROTTLE', 14);
    for (let i = 0; i <= 8; i += 1) {
      const z = TRIM.at[2] - 0.045 + (i * 0.09) / 8;
      pen.fillStyle = '#1C2024';
      pen.fillRect(pxs(CONSOLE.inner + 0.03), pz(z) - 1, i % 4 === 0 ? 10 : 6, 2);
    }
    words(1.595, 'RING TRIM', 11);
    pen.fillStyle = '#2A2E33';
    pen.fillRect(pxs(HOME.at[0] + 0.03), pz(HOME.at[2] + 0.025), ppm * 0.06, ppm * 0.05);
    words(1.68, 'RETURN', 13, '#9A5A00');
    for (const [z, s] of [[GUARDS[0], 'LIFT'], [GUARDS[1], 'RING'], [GUARDS[2], 'MAIN']]) label(pen, s, pxs(0.375), pz(z), ppm * 0.05, 11, '#1C2024', STENCIL);
    words(1.955, 'ARM', 11, '#9A1410');
  } else {
    // The stick's well, the armrest's name, the trim marks.
    dot(pen, pxs(STICK.at[0]), pz(STICK.at[2]), ppm * 0.055, '#2A2E33');
    words(1.335, 'SIDE STICK', 12);
    words(1.475, 'TRIM  ROLL', 10);
    words(1.07, 'ARM REST', 10);
  }
}

// A wall of the tub: blue-grey riveted panels, a few access panels and the placards. `side` +1
// the port wall (drawn aft to fore, left to right), -1 the starboard (fore to aft).
function drawWall(pen, w, h, side) {
  const ppmZ = w / (TUB.z1 - TUB.z0);
  const ppmY = h / (SILL - TUB.floor);
  const pz = (z) => (side > 0 ? z - TUB.z0 : TUB.z1 - z) * ppmZ;
  const py = (y) => (SILL - y) * ppmY;
  pen.fillStyle = PAL.tub;
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(28, 34, 42, 0.55)';
  pen.lineWidth = 2;
  for (const z of [0.62, 1.05, 1.50, 2.02, 2.50, 2.98]) {
    pen.beginPath();
    pen.moveTo(pz(z), 0);
    pen.lineTo(pz(z), h);
    pen.stroke();
    rivets(pen, pz(z) - 6, 8, pz(z) - 6, h - 8, 13);
    rivets(pen, pz(z) + 6, 8, pz(z) + 6, h - 8, 13);
  }
  for (const y of [6.58, 6.22]) {
    pen.beginPath();
    pen.moveTo(0, py(y));
    pen.lineTo(w, py(y));
    pen.stroke();
    rivets(pen, 6, py(y) + 6, w - 6, py(y) + 6, 12);
  }
  rivets(pen, 6, 7, w - 6, 7, 11);
  // Access panels with their screws.
  for (const [z0, z1, y0, y1] of [[0.30, 0.55, 6.30, 6.52], [2.60, 2.90, 5.95, 6.15], [1.12, 1.42, 5.95, 6.15]]) {
    const x = Math.min(pz(z0), pz(z1));
    pen.strokeStyle = 'rgba(28, 34, 42, 0.6)';
    pen.strokeRect(x, py(y1), Math.abs(pz(z1) - pz(z0)), py(y0) - py(y1));
    for (const [a, b] of [[z0 + 0.012, y0 + 0.012], [z1 - 0.012, y0 + 0.012], [z0 + 0.012, y1 - 0.012], [z1 - 0.012, y1 - 0.012]]) dot(pen, pz(a), py(b), 3, '#3A4048');
  }
  // Placards: a part number or the canopy's serial aft, a yellow plate by the footwell, the
  // yellow and black keep-clear band along its foot, the red ejection triangle by the seat.
  const placard = (z, y, wide, tall, fill, words, ink) => {
    const x = Math.min(pz(z - wide / 2), pz(z + wide / 2));
    pen.fillStyle = fill;
    pen.fillRect(x, py(y + tall / 2), wide * ppmZ, tall * ppmY);
    pen.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    pen.lineWidth = 1;
    pen.strokeRect(x, py(y + tall / 2), wide * ppmZ, tall * ppmY);
    label(pen, words, x + (wide * ppmZ) / 2, py(y), wide * ppmZ * 0.9, Math.round(tall * ppmY * 0.62), ink, STENCIL);
  };
  if (side > 0) {
    placard(0.42, 6.66, 0.22, 0.04, '#E8E4D8', 'P/N 07-2210-4', '#16181B');
    placard(2.75, 6.30, 0.30, 0.035, PAL.yellow, 'KEEP FEET CLEAR', '#16181B');
  } else {
    placard(0.44, 6.66, 0.26, 0.045, '#E8E4D8', 'CANOPY SER NO RS-07', '#16181B');
    placard(2.75, 6.30, 0.30, 0.035, PAL.yellow, 'PEDAL ADJ  PULL', '#16181B');
  }
  stripes(pen, Math.min(pz(2.30), pz(3.30)), py(5.93), Math.abs(pz(3.30) - pz(2.30)), 0.05 * ppmY);
  const tz = pz(0.70);
  pen.fillStyle = PAL.red;
  pen.beginPath();
  pen.moveTo(tz - 0.05 * ppmZ, py(6.42));
  pen.lineTo(tz + 0.05 * ppmZ, py(6.42));
  pen.lineTo(tz, py(6.33));
  pen.closePath();
  pen.fill();
  label(pen, 'EJECTION', tz, py(6.405), 0.06 * ppmZ, 12, '#FFFFFF', STENCIL);
}

// A plain riveted plate of the tub, for the bulkheads.
function drawBulkhead(pen, w, h) {
  plateAt(pen, 0, 0, w, h, PAL.tub, 10);
  pen.strokeStyle = 'rgba(28, 34, 42, 0.5)';
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.moveTo(w / 2, 4);
  pen.lineTo(w / 2, h - 4);
  pen.stroke();
  rivets(pen, w / 2 - 4, 8, w / 2 - 4, h - 8, 10);
}

// The seat's frame and the radio boxes: dark grey sheet, paler toward its top, rivets just in from
// its edge, one tile to every face.
function drawSkin(pen, w, h) {
  pen.fillStyle = '#59616A';
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (const [a, b, c, d] of [[10, 10, w - 10, 10], [10, h - 10, w - 10, h - 10], [10, 10, 10, h - 10], [w - 10, 10, w - 10, h - 10]]) rivets(pen, a, b, c, d, 16, 'rgba(190, 198, 206, 0.8)', 2.2);
}

// A console's inboard face, seen from the middle of the tub: riveted plates, the hose and cord
// sockets, a grille, its part-number plate and the keep-clear band along its foot. `side` +1 the
// left (port) console, drawn aft to fore; -1 the right, fore to aft.
function drawConsoleSide(pen, w, h, side) {
  const { z0, z1, top } = CONSOLE;
  const ppm = w / (z1 - z0);
  const pz = (z) => (side > 0 ? z - z0 : z1 - z) * ppm;
  const py = (y) => (top - y) * ppm;
  plateAt(pen, 0, 0, w, h, PAL.panel, 13);
  pen.strokeStyle = 'rgba(28, 34, 42, 0.5)';
  pen.lineWidth = 1.5;
  for (const z of [1.46]) {
    pen.beginPath();
    pen.moveTo(pz(z), 4);
    pen.lineTo(pz(z), h - 4);
    pen.stroke();
    rivets(pen, pz(z) - 5, 10, pz(z) - 5, h - 10, 12);
  }
  pen.beginPath();
  pen.moveTo(4, py(6.30));
  pen.lineTo(w - 4, py(6.30));
  pen.stroke();
  rivets(pen, 10, py(6.30) + 5, w - 10, py(6.30) + 5, 12);
  // The sockets: a dark ring, a steel face and its name.
  const socket = (z, y, words) => {
    dot(pen, pz(z), py(y), 0.026 * ppm, '#1C2024');
    dot(pen, pz(z), py(y), 0.018 * ppm, '#8A939C');
    dot(pen, pz(z), py(y), 0.008 * ppm, '#2A2E33');
    label(pen, words, pz(z), py(y - 0.04), 0.09 * ppm, 11, '#1C2024', STENCIL);
  };
  // A grille of slots.
  const grille = (za, zb, ya, yb) => {
    pen.fillStyle = '#2A2E33';
    for (let y = ya; y > yb; y -= 0.018) pen.fillRect(Math.min(pz(za), pz(zb)), py(y), Math.abs(pz(zb) - pz(za)), 0.007 * ppm);
  };
  const plaque = (z, y, wide, words) => {
    const x = pz(z) - (wide * ppm) / 2;
    pen.fillStyle = '#E8E4D8';
    pen.fillRect(x, py(y + 0.016), wide * ppm, 0.032 * ppm);
    pen.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    pen.lineWidth = 1;
    pen.strokeRect(x, py(y + 0.016), wide * ppm, 0.032 * ppm);
    label(pen, words, pz(z), py(y), wide * ppm * 0.9, 12, '#16181B', STENCIL);
  };
  if (side > 0) {
    socket(1.27, 6.42, 'O2');
    socket(1.37, 6.42, 'G SUIT');
    grille(1.60, 1.90, 6.46, 6.34);
    plaque(1.75, 6.20, 0.24, 'CONSOLE L  P/N 07-3310');
  } else {
    socket(1.10, 6.42, 'COMM CORD');
    grille(1.55, 1.85, 6.46, 6.34);
    plaque(1.70, 6.20, 0.24, 'CONSOLE R  P/N 07-3320');
  }
  stripes(pen, 4, py(5.90), w - 8, 0.04 * ppm);
}

// The viewsight's pictures: the deck straight under the berth, and the ground far below in flight
// (fields and roads in false colour, as a downward survey camera shows them), tiled.
function drawDeck(pen, w, h) {
  pen.fillStyle = '#4A5058';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(20, 24, 28, 0.7)';
  pen.lineWidth = 3;
  for (let i = 0; i <= 4; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / 4, 0);
    pen.lineTo((i * w) / 4, h);
    pen.moveTo(0, (i * h) / 4);
    pen.lineTo(w, (i * h) / 4);
    pen.stroke();
  }
  stripes(pen, w * 0.62, 0, w * 0.08, h, PAL.yellow, '#2A2A22', 0.5);
}
function drawGround(pen, w, h) {
  const n = 20;
  const s = w / n;
  const tones = ['#7A2E3A', '#3A5E8A', '#B04A5A', '#2E3E6A', '#8AA0B8', '#5A2232', '#C86070', '#6A7E9A'];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = tones[Math.floor(hash(i * 13 + j * 7) * tones.length)];
      pen.fillRect(i * s, j * s, s, s);
      if (hash(i * 5 + j * 11 + 3) > 0.55) {
        pen.fillStyle = tones[Math.floor(hash(i * 3 + j * 17 + 1) * tones.length)];
        pen.fillRect(i * s + s * 0.1, j * s + s * 0.15, s * 0.5, s * 0.6);
      }
    }
  }
  pen.strokeStyle = 'rgba(230, 236, 240, 0.7)';
  pen.lineWidth = 2;
  for (let i = 0; i <= n; i += 5) {
    pen.beginPath();
    pen.moveTo(i * s, 0);
    pen.lineTo(i * s, h);
    pen.stroke();
  }
  pen.strokeStyle = 'rgba(40, 90, 160, 0.9)';
  pen.lineWidth = 6;
  pen.beginPath();
  pen.moveTo(0, h * 0.3);
  pen.bezierCurveTo(w * 0.3, h * 0.1, w * 0.6, h * 0.6, w, h * 0.3);
  pen.stroke();
}
// The viewsight's reticle and the drift scale round its top.
function drawReticle(pen, w) {
  const c = w / 2;
  pen.clearRect(0, 0, w, w);
  pen.strokeStyle = 'rgba(210, 255, 220, 0.9)';
  pen.lineWidth = 2.5;
  pen.beginPath();
  pen.arc(c, c, w * 0.2, 0, TAU);
  pen.moveTo(c - w * 0.46, c);
  pen.lineTo(c - w * 0.25, c);
  pen.moveTo(c + w * 0.25, c);
  pen.lineTo(c + w * 0.46, c);
  pen.moveTo(c, c + w * 0.25);
  pen.lineTo(c, c + w * 0.46);
  pen.stroke();
  for (let i = -6; i <= 6; i += 1) {
    const a = -Math.PI / 2 + i * 0.12;
    const out = i % 3 ? 0.46 : 0.48;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * w * 0.42, c + Math.sin(a) * w * 0.42);
    pen.lineTo(c + Math.cos(a) * w * out, c + Math.sin(a) * w * out);
    pen.stroke();
  }
  dot(pen, c, c, 3, 'rgba(210, 255, 220, 0.9)');
}

// The sessions screen: the space's sessions and what each is doing, the ship's phase in its head.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#04101C';
  pen.fillRect(0, 0, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(124, 203, 255, 0.16)';
  pen.fillRect(0, 0, w, 58 * u);
  text(pen, 'SESSIONS', 18 * u, 40 * u, { font: `700 ${Math.round(34 * u)}px ${FACE}`, color: PAL.blue, track: `${Math.round(3 * u)}px` });
  const phase = PHASE[view.phase] ?? PHASE.docked;
  text(pen, phase, w - 18 * u, 40 * u, { font: fit(pen, phase, 170 * u, Math.round(28 * u)), color: '#DFF2FF', align: 'right' });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.6, { font: fit(pen, words, w * 0.9, Math.round(40 * u)), color: '#E8F6FF', align: 'center' });
    return;
  }
  if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.6, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: PAL.blue, align: 'center' });
    return;
  }
  const most = 5;
  const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
  const slot = (h - 70 * u) / most;
  shown.forEach((entry, i) => {
    const y = 66 * u + slot * (i + 0.66);
    const hue = HUE[entry.status] ?? HUE.idle;
    dot(pen, 26 * u, y - 10 * u, 9 * u, hue);
    const word = WORD[entry.status] ?? String(entry.status ?? '').toUpperCase();
    pen.font = `600 ${Math.round(26 * u)}px ${FACE}`;
    const room = w - 64 * u - (pen.measureText(word).width || 0) - 28 * u;
    const name = entry.name ?? '';
    text(pen, name, 46 * u, y, { font: fit(pen, name, room, Math.round(32 * u)), color: '#EEF8FF' });
    text(pen, word, w - 16 * u, y, { font: `600 ${Math.round(26 * u)}px ${FACE}`, color: hue, align: 'right' });
  });
  if (view.sessions.length > most) text(pen, `+ ${view.sessions.length - shown.length} MORE`, 46 * u, 66 * u + slot * (most - 0.34), { font: `600 ${Math.round(26 * u)}px ${FACE}`, color: PAL.blue });
}

// The range counter: three white figures on black drums.
function drawCounter(pen, w, h, value) {
  pen.fillStyle = '#101214';
  pen.fillRect(0, 0, w, h);
  const digits = String(Math.max(0, Math.min(999, Math.floor(value)))).padStart(3, '0');
  for (let i = 0; i < 3; i += 1) {
    const x = (w / 3) * i;
    pen.fillStyle = '#202428';
    pen.fillRect(x + 4, 4, w / 3 - 8, h - 8);
    label(pen, digits[i], x + w / 6, h / 2 + 2, w / 3 - 10, Math.round(h * 0.7), '#F2F4F6');
  }
}

// Where each breaker stands on the wall: [z, y].
function breakerAt(row, col) {
  const b = BREAKERS;
  return [b.z0 + 0.06 + col * 0.072, b.y1 - 0.045 - row * 0.034];
}
function drawBreakers(pen, w, h) {
  const b = BREAKERS;
  const ppm = w / (b.z1 - b.z0);
  plateAt(pen, 0, 0, w, h, '#8E9CA8', 12);
  label(pen, 'CIRCUIT BREAKERS', w / 2, 14, w * 0.8, 13, '#1C2024', STENCIL);
  const names = ['RING 1', 'RING 2', 'RING 3', 'RING 4', 'MAIN', 'LIFT', 'SCOPE', 'COMM', 'NAV', 'PITOT', 'LAMPS', 'TRIM', 'GEN', 'BATT', 'INST', 'O2', 'HYD', 'FUEL', 'SEAT', 'CANOPY', 'HEAT', 'PUMP', 'IGN', 'SPARE'];
  for (let r = 0; r < b.rows; r += 1) {
    for (let c = 0; c < b.cols; c += 1) {
      const [z, y] = breakerAt(r, c);
      const x = (z - b.z0) * ppm;
      const py = (b.y1 - y) * ppm;
      dot(pen, x, py, 9, '#2A2E33');
      label(pen, names[r * b.cols + c], x, py + 14, 0.065 * ppm, 9, '#1C2024', STENCIL);
    }
  }
}

function drawSwitchboard(pen, w, h) {
  const b = SWITCHBOARD;
  const ppm = w / (b.z1 - b.z0);
  const px = (z) => (b.z1 - z) * ppm;
  const py = (y) => (b.y1 - y) * ppm;
  plateAt(pen, 0, 0, w, h, '#8E9CA8', 12);
  label(pen, 'LAMPS AND POWER', w / 2, 13, w * 0.8, 12, '#1C2024', STENCIL);
  const names = ['NAV', 'STROBE', 'FLOOD', 'PUMP 1', 'PUMP 2', 'HEAT'];
  b.toggles.forEach(([z, y], i) => {
    pen.fillStyle = '#2A2E33';
    pen.fillRect(px(z) - 6, py(y) - 9, 12, 18);
    label(pen, names[i], px(z), py(y) + 17, 0.07 * ppm, 10, '#1C2024', STENCIL);
  });
  ['RING', 'MAIN', 'LIFT', 'GEAR'].forEach((words, i) => {
    dot(pen, px(b.lampZ), py(b.lamps[i]), 8, '#3A1A18');
    label(pen, words, px(b.lampZ) - 0.034 * ppm, py(b.lamps[i]), 0.045 * ppm, 10, '#1C2024', STENCIL);
  });
}

// The throttle's gate: the slot and its stops marked, forward up the drawing.
function drawQuadrant(pen, w, h) {
  const q = QUADRANT;
  const ppm = h / (q.z1 - q.z0);
  const pz = (z) => (q.z1 - z) * ppm;
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#7A848E';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  const slot = (q.x1 - q.pivot[0]) * ppm;
  pen.fillStyle = '#08090A';
  pen.fillRect(slot - 5, pz(q.z1 - 0.03), 10, pz(q.z0 + 0.03) - pz(q.z1 - 0.03));
  const stop = (k) => q.pivot[2] + Math.sin(q.rest + (q.full - q.rest) * k) * 0.15;
  for (const [k, words, colour] of [[0, 'OFF', '#E8ECEE'], [0.3, 'IDLE', '#E8ECEE'], [0.6, 'LIFT', PAL.amber], [1, 'BURN', PAL.burn]]) {
    const y = pz(stop(k));
    pen.fillStyle = colour;
    pen.fillRect(slot + 8, y - 1.5, 12, 3);
    label(pen, words, slot + 8 + (w - slot - 8) / 2, y - 11, w - slot - 14, 14, colour, STENCIL);
  }
  stripes(pen, 8, pz(stop(0.8)) - 4, slot - 16, 8);
}

function drawRadio(pen, w, h, name) {
  pen.fillStyle = '#B9B4A2';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(40, 36, 28, 0.6)';
  pen.lineWidth = 2;
  pen.strokeRect(3, 3, w - 6, h - 6);
  label(pen, name, w / 2, 18, w * 0.8, 16, '#16181B', STENCIL);
  pen.fillStyle = '#101214';
  pen.fillRect(w * 0.2, h * 0.62, w * 0.6, h * 0.16);
  label(pen, name.endsWith('1') ? '243.0' : '121.5', w / 2, h * 0.70, w * 0.55, 20, PAL.amber);
  label(pen, 'VOL', w * 0.62, h * 0.86, w * 0.3, 11, '#16181B', STENCIL);
  label(pen, 'CHAN', w * 0.62, h * 0.47, w * 0.3, 11, '#16181B', STENCIL);
  for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) dot(pen, x, y, 2.5, '#4A4638');
}

function drawPedestal(pen, w, h) {
  plateAt(pen, 0, 0, w, h, '#A3B1BC', 14);
  const cy = h * 0.2;
  dot(pen, w / 2, cy, w * 0.34, '#1C2024');
  dot(pen, w / 2, cy, w * 0.29, '#121417');
  for (let i = 0; i <= 10; i += 1) {
    const a = NEEDLE.from + (NEEDLE.sweep * i) / 10;
    pen.strokeStyle = '#E8ECEE';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.sin(a) * w * 0.2, cy - Math.cos(a) * w * 0.2);
    pen.lineTo(w / 2 + Math.sin(a) * w * 0.27, cy - Math.cos(a) * w * 0.27);
    pen.stroke();
  }
  pen.strokeStyle = '#F2F4F4';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(w / 2, cy);
  pen.lineTo(w / 2 + w * 0.18, cy - w * 0.08);
  pen.stroke();
  label(pen, 'AUX PRESS', w / 2, cy + w * 0.44, w * 0.86, 13, '#1C2024', STENCIL);
  for (const [y, words] of [[0.48, 'LIFT TRIM'], [0.63, 'RING BRAKE'], [0.78, 'PEDAL ADJ']]) {
    pen.fillStyle = '#2A2E33';
    pen.fillRect(w / 2 - 7, h * y - 10, 14, 20);
    label(pen, words, w / 2, h * y + 20, w * 0.86, 11, '#1C2024', STENCIL);
  }
}

// The keypad: pale keys with black figures, in a black frame.
function drawKeypad(pen, w, h) {
  pen.fillStyle = '#16181B';
  pen.fillRect(0, 0, w, h);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENT'];
  const kw = (w - 8) / 3;
  const kh = (h - 8) / 4;
  keys.forEach((key, i) => {
    const x = 4 + (i % 3) * kw;
    const y = 4 + Math.floor(i / 3) * kh;
    pen.fillStyle = key === 'ENT' ? '#3E9A5A' : '#E8E6DE';
    pen.fillRect(x + 2, y + 2, kw - 4, kh - 4);
    pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
    pen.fillRect(x + 2, y + kh - 6, kw - 4, 4);
    label(pen, key, x + kw / 2, y + kh / 2, kw - 8, 15, key === 'ENT' ? '#F2F4F4' : '#16181B');
  });
}

// The trim wheel's face: its scale round the rim.
function drawTrim(pen, w) {
  const c = w / 2;
  dot(pen, c, c, c - 2, '#1C1E21');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    label(pen, String(i * 10), c + Math.sin(a) * c * 0.72, c - Math.cos(a) * c * 0.72, 20, 12, '#E8ECEE');
  }
  dot(pen, c, c, 6, '#6A747E');
}

function drawTriangle(pen, w, h) {
  pen.fillStyle = PAL.red;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FFFFFF';
  pen.beginPath();
  pen.moveTo(w * 0.08, h * 0.1);
  pen.lineTo(w * 0.92, h * 0.1);
  pen.lineTo(w / 2, h * 0.92);
  pen.closePath();
  pen.fill();
  pen.fillStyle = PAL.red;
  pen.beginPath();
  pen.moveTo(w * 0.17, h * 0.16);
  pen.lineTo(w * 0.83, h * 0.16);
  pen.lineTo(w / 2, h * 0.8);
  pen.closePath();
  pen.fill();
  label(pen, 'EJECTION', w / 2, h * 0.3, w * 0.5, 12, '#FFFFFF', STENCIL);
  label(pen, 'SEAT', w / 2, h * 0.45, w * 0.32, 12, '#FFFFFF', STENCIL);
}

function smallPlate(pen, w, h, words, ink, fill) {
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  pen.lineWidth = 2;
  pen.strokeRect(2, 2, w - 4, h - 4);
  label(pen, words, w / 2, h / 2 + 1, w * 0.88, Math.round(h * 0.55), ink, STENCIL);
}

// The red tag that hangs from the striped handle.
function drawTag(pen, w, h) {
  pen.fillStyle = '#C8211B';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w / 2, h / 2);
  pen.rotate(-Math.PI / 2);
  label(pen, 'REMOVE BEFORE FLIGHT', 0, 0, h * 0.9, Math.round(w * 0.36), '#FFFFFF', STENCIL);
  pen.restore();
}

// Paint an item's canvas again, only when what it shows has changed.
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// A texture that tiles: hazard stripes for the handles, webbing for the straps, tread plate.
function tiled(w, h, draw, repeat = [1, 1]) {
  const texture = canvasTex(w, h, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  return texture;
}
function webbing(color, edge) {
  return (pen, w, h) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = edge;
    pen.lineWidth = 1;
    for (let x = 2; x < w; x += 4) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h);
      pen.stroke();
    }
    pen.fillStyle = edge;
    pen.fillRect(0, 0, 3, h);
    pen.fillRect(w - 3, 0, 3, h);
  };
}
// A surface with a drawing on it, lit by the room.
function drawn(texture, o = {}) {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.7, metal: o.metal ?? 0.05, flat: false });
  material.map = texture;
  return material;
}

///////////////
// The build
///////////////

export function build({ zones }) {
  const g = zones.cockpit;
  // The console boxes stand in the same shade as the plates drawn on them.
  const mats = { ...surfaces() };
  mats.panel = mats.panel.clone();
  mats.panel.color.multiply(SHADE);
  const own = { last: null, thrust: 0, burn: 0, speed: 0, range: 0, climb: 0, fuel: 0.92, spin: 0.25, temp: 0.12, push: 0, glow: 0, tick: -1, phase: null, alarm: null };

  // The drawn surfaces: the walls, the floor, the plates of the panel and the consoles, the faces
  // of the dials and flags, the hazard stripes and the webbing; and the seat's hide.
  const wallTex = canvasTex(2048, 512, (pen) => {
    pen.save();
    drawWall(pen, 1024, 512, 1);
    pen.translate(1024, 0);
    drawWall(pen, 1024, 512, -1);
    pen.restore();
  });
  const wall = drawn(wallTex, { rough: 0.75 });
  const floor = std('#5C6670', { rough: 0.6, metal: 0.3, flat: false });
  const plates = atlas(2048, 1024, [
    { key: 'panel', w: Math.round(2 * ARCH.r * PPM), h: Math.round((PANEL.top - PANEL.bottom) * PPM), draw: drawPanel },
    { key: 'leftTop', w: 96, h: 648, draw: (pen, w, h) => drawConsole(pen, w, h, 1) },
    { key: 'rightTop', w: 96, h: 648, draw: (pen, w, h) => drawConsole(pen, w, h, -1) },
    { key: 'breakers', w: 336, h: 140, draw: drawBreakers },
    { key: 'switchboard', w: 301, h: 140, draw: drawSwitchboard },
    { key: 'quadrant', w: 90, h: 306, draw: drawQuadrant },
    { key: 'radio1', w: 117, h: 171, draw: (pen, w, h) => drawRadio(pen, w, h, RADIOS[0][2]) },
    { key: 'radio2', w: 117, h: 166, draw: (pen, w, h) => drawRadio(pen, w, h, RADIOS[1][2]) },
    { key: 'pedestal', w: 104, h: 368, draw: drawPedestal },
    { key: 'keypad', w: 90, h: 114, draw: drawKeypad },
    { key: 'trim', w: 120, h: 120, draw: drawTrim },
    { key: 'triangle', w: 100, h: 90, draw: drawTriangle },
    { key: 'serial', w: 210, h: 45, draw: (pen, w, h) => smallPlate(pen, w, h, 'SEAT RS-07-01', '#16181B', '#E8E4D8') },
    { key: 'feet', w: 240, h: 60, draw: (pen, w, h) => smallPlate(pen, w, h, 'NO STEP ON PANEL', '#16181B', PAL.yellow) },
    { key: 'tag', w: 48, h: 110, draw: drawTag },
    { key: 'bulkhead', w: 210, h: 200, draw: drawBulkhead },
    { key: 'surround', w: 250, h: 100, draw: drawBulkhead },
    { key: 'wellEnd', w: 230, h: 126, draw: drawBulkhead },
    { key: 'leftSide', w: 324, h: 213, draw: (pen, w, h) => drawConsoleSide(pen, w, h, 1) },
    { key: 'rightSide', w: 324, h: 213, draw: (pen, w, h) => drawConsoleSide(pen, w, h, -1) },
  ]);
  const plate = drawn(plates.texture, { rough: 0.6 });
  const face = faces();
  const dials = basic('#E2E6E8', { fog: false });
  dials.map = face.texture;
  const stripe = drawn(tiled(64, 32, (pen, w, h) => stripes(pen, 0, 0, w, h, PAL.yellow, PAL.black, 0.25), [6, 1]), { rough: 0.5 });
  const harness = drawn(tiled(32, 64, webbing('#8E8A6E', '#6A664E'), [1, 4]), { rough: 0.9 });
  const cords = drawn(tiled(32, 64, webbing('#3D5FB0', '#2A4688'), [1, 4]), { rough: 0.8 });
  const skin = drawn(tiled(128, 128, drawSkin), { rough: 0.5, metal: 0.35 });
  const twoSided = mats.graphite.clone();
  twoSided.side = THREE.DoubleSide;
  for (const material of [wall, plate]) material.color.copy(SHADE);
  const hide = mats.cushion.clone();
  hide.color.multiplyScalar(0.55);
  hide.roughness = 0.58;
  // What is drawn is also cut and riveted, and each surface wears its photographed grain.
  wall.normalMap = relief(wallTex.image, { strength: 1.1 });
  plate.normalMap = relief(plates.texture.image, { strength: 0.7 });
  for (const [material, grain] of [[wall, GRAIN.wall], [floor, GRAIN.floor], [plate, GRAIN.plate], [skin, GRAIN.skin], [stripe, GRAIN.stripe], [harness, GRAIN.webbing], [cords, GRAIN.webbing], [hide, GRAIN.hide]]) wear(material, { ...KEPT, ...grain });

  const stay = pile();
  tub(stay, mats, wall, floor, plates, plate);
  coaming(stay, mats, twoSided);
  footwell(stay, mats, plates, plate);
  own.seat = seat(g, mats, plates, plate, stripe, harness, cords, skin, hide);
  Object.assign(own, panel(g, mats, plates, plate, face, dials));
  Object.assign(own, leftConsole(g, stay, mats, plates, plate, stripe));
  Object.assign(own, rightConsole(g, stay, mats, plates, plate, stripe, skin));
  Object.assign(own, viewsight(g, mats, twoSided));
  stay.into(g);

  // The lamps: the flood over the panel and the fill in the footwell; the air; and the glare that
  // comes in through the canopy in the burn.
  const flood = new THREE.PointLight(FLOOD.color, FLOOD.power, FLOOD.reach, FLOOD.decay);
  flood.position.set(...FLOOD.at);
  g.add(flood);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, FILL.decay);
  fill.position.set(...FILL.at);
  g.add(fill);
  const air = new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power);
  air.name = 'halo-air';
  g.add(air);
  const glare = glow(g, PAL.burn, 1.6, 0, 7.42, 3.4, 0);
  glare.visible = false;
  Object.assign(own, { light: flood, fill, air, glare, skyColour: new THREE.Color(AIR.sky), burnColour: new THREE.Color(PAL.burn), sunColour: new THREE.Color() });
  return own;
}

// The tub: its floor, its two walls, the aft bulkhead behind the seat, the surround behind the
// panel and the footwell's end, the sill ledge along each wall and the warm strip lamps under
// them that spill light down the walls, the floor's edge angles and the seat's tracks.
function tub(stay, mats, wall, floor, plates, plate) {
  const { floor: y0, z0, z1, well } = TUB;
  const h = WALL;
  stay.add(lying(h, -h, y0, z0, well), floor);
  stay.add(onWall(h, y0, SILL, z0, z1, [0, 0, 0.5, 1]), wall);
  stay.add(onWall(-h, y0, SILL, z0, z1, [0.5, 0, 1, 1]), wall);
  stay.add(quad([[-h, y0, z0], [h, y0, z0], [h, SILL, z0], [-h, SILL, z0]], plates.rect('bulkhead')), plate);
  stay.add(quad([[h, PANEL.bottom, DECK.back], [-h, PANEL.bottom, DECK.back], [-h, SILL, DECK.back], [h, SILL, DECK.back]], plates.rect('surround')), plate);
  stay.add(quad([[h, y0, well], [-h, y0, well], [-h, PANEL.bottom, well], [h, PANEL.bottom, well]], plates.rect('wellEnd')), plate);
  stay.add(quad([[h, PANEL.bottom, well], [-h, PANEL.bottom, well], [-h, PANEL.bottom, DECK.back], [h, PANEL.bottom, DECK.back]]), mats.tub);
  for (const s of [-1, 1]) {
    const mid = (LEDGE.inner + LEDGE.outer) / 2;
    stay.put(block(LEDGE.outer - LEDGE.inner, 0.03, z1 - z0, 0.0145, 4), mats.hull, [s * mid, LEDGE.top - 0.015, (z0 + z1) / 2]);
    stay.put(block(0.03, 0.05, z1 - z0, 0.01, 2), mats.dark, [s * (LEDGE.inner + 0.01), SILL + 0.005, (z0 + z1) / 2]);
    stay.put(block(0.006, 0.012, z1 - z0 - 0.4), lit(PAL.lamp, 0.75), [s * (h - 0.004), SILL - 0.028, (z0 + z1) / 2]);
    stay.put(block(0.03, 0.03, well - z0), mats.dark, [s * (h - 0.015), y0 + 0.015, (z0 + well) / 2]);
    stay.put(block(0.03, 0.012, 0.75), mats.steel, [s * 0.18, y0 + 0.006, 0.85]);
  }
  stay.add(lying(0.12, -0.12, y0 + 0.002, 2.02, 2.08, plates.rect('feet')), plate);
}

// The coaming: the deck that runs from behind the panel to the windscreen's foot, crowned over the
// D's round top, the lip that overhangs the D (parted round the viewsight) and the two flood lamps
// under it.
function coaming(stay, mats, twoSided) {
  const across = 40;
  const archAt = (x) => (Math.abs(x) < VISOR ? ARCH.y + Math.sqrt(VISOR * VISOR - x * x) : -Infinity);
  const rows = Array.from({ length: 9 }, () => []);
  for (let i = 0; i <= across; i += 1) {
    const x = WALL - (2 * WALL * i) / across;
    const [back, front] = [Math.max(SILL, archAt(x)), SILL + DECK.crown * (1 - (x / WALL) ** 2)];
    rows.forEach((row, k) => row.push([x, back + ((front - back) * k) / (rows.length - 1), DECK.back + ((DECK.front - DECK.back) * k) / (rows.length - 1)]));
  }
  stay.add(sheet(rows, () => [0, 9, 1.5]), mats.graphite);
  const arc = (k0, k1, r, drop, z) => Array.from({ length: 17 }, (_, i) => {
    const a = k0 + ((k1 - k0) * i) / 16;
    return [r * Math.cos(a), ARCH.y + r * Math.sin(a) - drop, z];
  });
  const gap = Math.asin((SCOPE.r + 0.025) / VISOR);
  for (const [k0, k1] of [[0, Math.PI / 2 - gap], [Math.PI / 2 + gap, Math.PI]]) {
    stay.add(sheet([arc(k0, k1, VISOR, 0, DECK.back), arc(k0, k1, VISOR - 0.004, 0.008, FZ - 0.06)], (m) => [m.x * 0.2, m.y + 3, m.z - 0.5]), twoSided);
    stay.add(tube(arc(k0, k1, VISOR - 0.004, 0.008, FZ - 0.06), 0.008, 28, 8), mats.graphite);   // the lip's padded edge
  }
  for (const x of [-0.31, 0.31]) {
    const y = ARCH.y + Math.sqrt(VISOR * VISOR - x * x) - 0.024;
    stay.put(new THREE.CylinderGeometry(0.014, 0.016, 0.03, 18), mats.dark, [x, y, FZ - 0.04], [0.5, 0, 0]);
    stay.put(new THREE.CircleGeometry(0.012, 10), lit(PAL.lamp), [x, y - 0.0135, FZ - 0.047], [Math.PI / 2 + 0.5, 0, 0]);
  }
}

// The footwell under the panel: the pedestal between the knees, the rudder pedals with their red
// heel pads, the pedals' tracks.
function footwell(stay, mats, plates, plate) {
  const y0 = TUB.floor;
  stay.put(block(0.13, PANEL.bottom - y0, 0.09, 0.014, 3), mats.panel, [0, (PANEL.bottom + y0) / 2, FZ - 0.025]);
  stay.add(quad([[0.053, y0 + 0.062, FZ - 0.0705], [-0.053, y0 + 0.062, FZ - 0.0705], [-0.053, PANEL.bottom - 0.052, FZ - 0.0705], [0.053, PANEL.bottom - 0.052, FZ - 0.0705]], cropped(plates.rect('pedestal'), 0.13, PANEL.bottom - y0 - 0.09, 0.012)), plate);
  for (const s of [-1, 1]) {
    const x = s * 0.15;
    stay.put(block(0.03, 0.014, 0.5), mats.steel, [x, y0 + 0.007, 2.68]);
    stay.put(block(0.095, 0.03, 0.12, 0.01, 2), mats.red, [x, y0 + 0.015, 2.44]);
    stay.put(block(0.1, 0.006, 0.125), mats.dark, [x, y0 + 0.031, 2.44]);
    stay.add(rod([x, y0 + 0.02, 2.80], [x, y0 + 0.15, 2.70], 0.012), mats.steel);
    stay.put(block(0.095, 0.16, 0.016, 0.007, 2), mats.dark, [x, y0 + 0.2, 2.66], [0.55, 0, 0]);
    stay.put(block(0.08, 0.13, 0.006), mats.steel, [x, y0 + 0.2, 2.645], [0.55, 0, 0]);
    stay.put(block(0.11, 0.02, 0.03, 0.009, 2), mats.red, [x, y0 + 0.13, 2.61], [0.55, 0, 0]);
  }
}

// The ejection seat on its anchor, facing the nose: the riveted grey bucket on its riser, the
// red pan cushion and back cushion with their stitched seams, the rounded headbox with its red pad
// and the striped pull loop over its front, the catapult rails behind, the side rails with a
// striped handle at the front of each, the harness and its buckle, the striped firing handle
// between the knees, the leg restraint lines to the floor, its placards. It is the seat control,
// every part of it.
function seat(g, mats, plates, plate, stripe, harness, cords, skin, hide) {
  const group = new THREE.Group();
  group.name = 'halo-seat';
  g.add(group);
  const s = pile();
  const [cx, top, cz] = SEAT;
  const lean = -0.14;                               // the back leans aft
  const back = (y, d = 0) => [0, y, 0.90 + (y - 6.40) * Math.tan(lean) + d];   // a point up the back cushion's foot line
  const stood = [-Math.PI / 2 + lean, 0, 0];        // a pillow stood up the back
  // The bucket: its tray, its sides with their rails, rivets and handles, its riser to the floor.
  s.put(block(0.50, 0.05, 0.56), skin, [cx, top - 0.13, cz]);
  for (const k of [-1, 1]) {
    s.put(block(0.018, 0.28, 0.56), skin, [k * 0.255, top - 0.02, cz]);
    s.put(block(0.03, 0.022, 0.5), mats.steel, [k * 0.262, top + 0.12, cz - 0.02]);
    s.put(banded(0.032, 0.03, 0.13), stripe, [k * 0.262, top + 0.146, cz + 0.16]);
    s.put(block(0.04, top - 0.16 - TUB.floor, 0.32), skin, [k * 0.18, (top - 0.16 + TUB.floor) / 2, cz - 0.02]);
    s.put(block(0.05, 0.03, 0.42), mats.steel, [k * 0.18, TUB.floor + 0.015, cz - 0.05]);
    for (let i = 0; i < 6; i += 1) s.put(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 10), mats.chrome, [k * 0.265, top - 0.08 + (i % 2) * 0.1, cz - 0.24 + Math.floor(i / 2) * 0.24], [0, 0, Math.PI / 2]);
  }
  // The pan cushion and the back cushion, red, their seams stitched across.
  s.put(pillow(0.215, 0.04, 0.46, 4, [0.16, 0.31]), hide, [cx, top - 0.04, cz - 0.23]);
  for (const z of [cz - 0.07, cz + 0.08]) s.add(rod([-0.19, top - 0.0125, z], [0.19, top - 0.0125, z], 0.0022, 6), mats.graphite);
  const backCushion = pillow(0.2, 0.035, 0.62, 4, [0.22 / Math.cos(lean), 0.40 / Math.cos(lean)]);
  backCushion.applyMatrix4(new THREE.Matrix4().makeRotationX(stood[0]));
  s.put(backCushion, hide, back(6.40));
  for (const y of [6.62, 6.80]) {
    const [, sy, sz] = back(y, 0.0245);
    s.add(rod([-0.175, sy, sz], [0.175, sy, sz], 0.0022, 6), mats.graphite);
  }
  // The back plate and its side channels, up to the headbox.
  s.put(block(0.48, 0.80, 0.03), skin, back(6.75, -0.05), [lean, 0, 0]);
  for (const k of [-1, 1]) s.put(block(0.03, 0.86, 0.08), skin, [k * 0.235, 6.74, back(6.74)[2] - 0.03], [lean, 0, 0]);
  // The headbox, rounded, its red pad; the pull loop over its front on two stubs.
  const head = back(7.03, -0.07);
  const box = pillow(0.17, 0.10, 0.36, 6);
  box.applyMatrix4(new THREE.Matrix4().makeRotationX(stood[0]));
  s.put(box, skin, head);
  s.put(pillow(0.13, 0.02, 0.17), hide, [0, 7.06, head[2] + 0.1], stood);
  const brow = [head[1] + 0.35, head[2] + 0.05];   // the headbox's top front edge
  for (const k of [-1, 1]) s.put(block(0.022, 0.03, 0.03), mats.steel, [k * 0.1, brow[0] + 0.005, brow[1]]);
  s.add(tube([[-0.1, brow[0] + 0.015, brow[1]], [-0.088, brow[0] + 0.06, brow[1] + 0.035], [0, brow[0] + 0.085, brow[1] + 0.055], [0.088, brow[0] + 0.06, brow[1] + 0.035], [0.1, brow[0] + 0.015, brow[1]]], 0.011), stripe);
  // The catapult rails behind the back, from the floor up into the headbox.
  for (const k of [-1, 1]) s.add(rod([k * 0.13, TUB.floor, 0.80], [k * 0.13, 7.36, 0.62], 0.016), mats.steel);
  // The harness: the shoulder straps down the back cushion and onto the pan, the lap belts and the
  // negative-g strap, all to the buckle.
  const buckle = [0, top + 0.012, cz - 0.02];
  const along = [0, Math.sin(-lean), Math.cos(-lean)];
  for (const k of [-1, 1]) {
    s.add(strap([k * 0.075, 6.99, back(6.99)[2] + 0.04], [k * 0.08, 6.62, back(6.62)[2] + 0.045], 0.045, 0.006, along), harness);
    s.add(strap([k * 0.08, 6.62, back(6.62)[2] + 0.045], [k * 0.07, top + 0.01, cz - 0.15], 0.045, 0.006, [0, 0.6, 0.8]), harness);
    s.add(strap([k * 0.07, top + 0.01, cz - 0.15], [k * 0.025, buckle[1], buckle[2] - 0.02], 0.045, 0.006, [0, 1, 0]), harness);
    s.add(strap([k * 0.21, top + 0.02, cz - 0.12], [k * 0.035, buckle[1], buckle[2]], 0.05, 0.006, [0, 1, 0]), harness);
  }
  s.add(strap([0, top + 0.01, cz + 0.21], [0, buckle[1], buckle[2] + 0.03], 0.04, 0.006, [0, 1, 0]), harness);
  s.put(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 28), mats.chrome, buckle);
  s.put(block(0.03, 0.006, 0.02), mats.red, [0, buckle[1] + 0.009, buckle[2]]);
  // The leg restraint lines, from the pan's front down to the floor.
  for (const k of [-1, 1]) {
    s.add(rod([k * 0.15, top - 0.1, cz + 0.27], [k * 0.17, TUB.floor + 0.01, cz + 0.42], 0.006, 8), cords);
    s.add(rod([k * 0.17, TUB.floor + 0.01, cz + 0.42], [k * 0.12, TUB.floor + 0.01, cz + 0.62], 0.006, 8), cords);
  }
  // The firing handle between the knees.
  s.add(tube([[-0.055, top - 0.03, cz + 0.27], [-0.05, top + 0.035, cz + 0.32], [0, top + 0.05, cz + 0.335], [0.05, top + 0.035, cz + 0.32], [0.055, top - 0.03, cz + 0.27]], 0.011), stripe);
  // Its placards: the red triangle on each flank of the headbox, the serial plate on the pan's front.
  for (const k of [-1, 1]) {
    const x = k * 0.1715;
    const [z0, z1] = [head[2] - 0.05, head[2] + 0.05];
    s.add(k > 0 ? quad([[x, 7.10, z1], [x, 7.10, z0], [x, 7.19, z0], [x, 7.19, z1]], plates.rect('triangle')) : quad([[x, 7.10, z0], [x, 7.10, z1], [x, 7.19, z1], [x, 7.19, z0]], plates.rect('triangle')), plate);
  }
  const front = cz + 0.2805;
  s.add(quad([[-0.07, top - 0.135, front], [0.07, top - 0.135, front], [0.07, top - 0.105, front], [-0.07, top - 0.105, front]], plates.rect('serial')), plate);
  s.into(group);
  return group;
}

// The panel, built in its own coordinates (u to the pilot's right, y up, out toward the pilot
// along its +z): the D face with its drawing and its rim, the gauges (bezels, lit faces, needles),
// the ring display's housing, face and turning ring, the mode tiles, the flags, the switches and
// lamps, the keypad, the range counter and the sessions screen.
function panel(g, mats, plates, plate, face, dials) {
  const frame = new THREE.Group();
  frame.position.set(0, 0, FZ);
  frame.rotation.y = Math.PI;
  g.add(frame);
  const s = pile();
  // The D face, and its rim back to the surround.
  const dFace = new THREE.ShapeGeometry(new THREE.Shape(outline().map(([u, y]) => new THREE.Vector2(u, y))), 1);
  const [u0, v0, u1, v1] = plates.rect('panel');
  const position = dFace.attributes.position;
  const uv = dFace.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, u0 + ((position.getX(i) + ARCH.r) / (2 * ARCH.r)) * (u1 - u0), v0 + ((position.getY(i) - PANEL.bottom) / (PANEL.top - PANEL.bottom)) * (v1 - v0));
  }
  s.add(dFace, plate);
  const bead = [[-0.006, 0.0005], [-0.0045, 0.005], [-0.001, 0.0075], [0.0025, 0.0065], [0.004, 0.003], [0.004, -0.025]].map(([out, d]) => {
    const edge = outline(ARCH.r + out, PANEL.bottom - out);
    return [...edge, edge[0]].map(([u, y]) => [u, y, d]);
  });
  s.add(sheet(bead, (m) => [m.x * 1.2, ARCH.y + (m.y - ARCH.y) * 1.2, m.z + 1]), mats.dark);
  // The gauges.
  const needles = {};
  GAUGES.forEach((gauge, i) => {
    const [u, y] = gauge.at;
    s.put(bezel(gauge.r * 0.94, gauge.r * 0.18, 0.018), mats.dark, [u, y, 0]);
    s.put(cellDisc(gauge.r * 0.95, 32, face.cell(i)), dials, [u, y, 0.005]);
    s.put(new THREE.CircleGeometry(gauge.r * 0.12, 16), mats.dark, [u, y, 0.0105]);
    const pin = new THREE.BoxGeometry(gauge.r * 0.07, gauge.r * 0.86, 0.0015);
    pin.translate(0, gauge.r * 0.3, 0);
    const needle = new THREE.Mesh(pin, lit(gauge.tip ?? '#F4F2EA'));
    needle.position.set(u, y, 0.009);
    frame.add(needle);
    needles[gauge.id] = needle;
  });
  // The ring display: its square housing standing proud, its face, its bezel, the turning ring.
  const [ru, ry] = RING_BOX.at;
  s.put(block(2 * RING_BOX.half, 2 * RING_BOX.half, 0.03, 0.009, 3), mats.graphite, [ru, ry, 0.015]);
  s.put(bezel(RING_BOX.r - 0.001, 0.013, 0.008, 48), mats.steel, [ru, ry, 0.0295]);
  s.put(cellDisc(RING_BOX.r, 48, face.cell(CELL.ring)), dials, [ru, ry, 0.031]);
  for (const [cu, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.put(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10), mats.chrome, [ru + cu * (RING_BOX.half - 0.012), ry + cy * (RING_BOX.half - 0.012), 0.031], [Math.PI / 2, 0, 0]);
  const rotorMat = basic('#FFFFFF', { opacity: 1, fog: false });
  rotorMat.map = canvasTex(256, 256, ringRotor);
  const rotor = new THREE.Mesh(new THREE.CircleGeometry(RING_BOX.r * 0.98, 48), rotorMat);
  rotor.position.set(ru, ry, 0.0325);
  frame.add(rotor);
  // The mode tiles over the ring display, each lit on its own.
  const tiles = TILES.words.map((words, k) => {
    const material = dials.clone();
    material.color = new THREE.Color('#3A4448');
    const mesh = new THREE.Mesh(upright(TILES.at[k], TILES.y, 0.004, TILES.w, TILES.h, face.cell(CELL.tiles, k)), material);
    frame.add(mesh);
    s.put(block(TILES.w + 0.006, TILES.h + 0.006, 0.003), mats.dark, [TILES.at[k], TILES.y, 0.0015]);
    return mesh;
  });
  // The flags, gathered by what lights them.
  const lots = {};
  FLAGS.cols.forEach((col, c) => col.flags.forEach(([, when], row) => {
    (lots[when] ??= []).push(upright(col.u, FLAGS.ys[row], 0.006, FLAGS.w, FLAGS.h, face.cell(CELL.flags + c, row)));
    s.put(block(FLAGS.w + 0.004, FLAGS.h + 0.002, 0.005), mats.graphite, [col.u, FLAGS.ys[row], 0.0025]);
  }));
  const flags = {};
  for (const [when, list] of Object.entries(lots)) {
    const material = dials.clone();
    material.color = new THREE.Color('#463434');
    flags[when] = new THREE.Mesh(merged(list), material);
    frame.add(flags[when]);
  }
  // The switches; the three lamps over the counter.
  for (const [u] of SWITCHES) {
    s.put(block(0.012, 0.016, 0.004), mats.dark, [u, 6.449, 0.002]);
    s.put(new THREE.CylinderGeometry(0.0022, 0.0032, 0.022, 10), mats.chrome, [u, 6.455, 0.012], [Math.PI / 2 - 0.45, 0, 0]);
  }
  const lamps = lit('#2C3A30').clone();
  for (const u of [-0.04, 0, 0.04]) s.put(new THREE.CircleGeometry(0.0055, 10), lamps, [u, 6.47, 0.002]);
  // The keypad, the counter and the sessions screen in their bezels.
  s.put(block(KEYPAD.w + 0.008, KEYPAD.h + 0.008, 0.01), mats.dark, [KEYPAD.at[0], KEYPAD.at[1], 0.005]);
  s.add(upright(KEYPAD.at[0], KEYPAD.at[1], 0.0105, KEYPAD.w, KEYPAD.h, plates.rect('keypad')), plate);
  s.put(block(COUNTER.w + 0.01, COUNTER.h + 0.01, 0.012), mats.dark, [COUNTER.at[0], COUNTER.at[1], 0.006]);
  const counterTex = canvasTex(192, 72, (pen, w, h) => drawCounter(pen, w, h, 0));
  const counterMat = basic('#FFFFFF', { fog: false });
  counterMat.map = counterTex;
  frame.add(new THREE.Mesh(upright(COUNTER.at[0], COUNTER.at[1], 0.0125, COUNTER.w, COUNTER.h), counterMat));
  const su = -STATUS[0];
  const sd = FZ - STATUS[2];
  s.put(block(SCREEN.w + 0.016, SCREEN.h + 0.016, sd, 0.007, 3), mats.graphite, [su, STATUS[1], sd / 2]);
  const screenTex = canvasTex(512, 368, (pen, w, h) => drawSessions(pen, w, h, { phase: 'docked', sessions: [] }));
  const screenMat = basic('#FFFFFF', { fog: false });
  screenMat.map = screenTex;
  const screen = new THREE.Mesh(upright(su, STATUS[1], sd + 0.0005, SCREEN.w, SCREEN.h), screenMat);
  screen.name = 'halo-screen';
  frame.add(screen);
  s.into(frame);
  return { screen, needles, rotor, tiles, flags, panelLamps: lamps, counter: { texture: counterTex, shown: null }, sessions: { texture: screenTex, shown: null } };
}

// A round face whose drawing is the cell `rect` of an atlas.
function cellDisc(r, segments, rect) {
  const disc = new THREE.CircleGeometry(r, segments);
  const [a0, b0, a1, b1] = rect;
  const uv = disc.attributes.uv;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, a0 + uv.getX(k) * (a1 - a0), b0 + uv.getY(k) * (b1 - b0));
  return disc;
}

// The left console, at the left hand: the throttle in its marked gate on a raised quadrant, the
// ring trim wheel half sunk in the console's inboard edge, the return switch between its guards
// with its lamp, three red-guarded arming switches, the breaker block on the wall over it, the
// striped emergency handle on its inboard face, and the canopy handle on the wall at its forward end.
function leftConsole(g, stay, mats, plates, plate, stripe) {
  const { inner, top, z0, z1 } = CONSOLE;
  const h = WALL;
  stay.put(block(h - inner, top - TUB.floor, z1 - z0, CONSOLE.ease, 2), mats.panel, [(h + inner) / 2, (top + TUB.floor) / 2, (z0 + z1) / 2]);
  stay.add(consoleTop(1, plates.rect('leftTop')), plate);
  stay.add(consoleSide(1, plates.rect('leftSide'), [TRIM.at[2] - TRIM.r - 0.005, TRIM.at[2] + TRIM.r + 0.005, TRIM.at[1] - TRIM.r - 0.005]), plate);
  // The quadrant and its gate.
  const q = QUADRANT;
  stay.put(block(q.x1 - q.x0, q.top - top, q.z1 - q.z0, 0.007, 2), mats.dark, [(q.x0 + q.x1) / 2, (q.top + top) / 2, (q.z0 + q.z1) / 2]);
  stay.add(lying(q.x1 - 0.006, q.x0 + 0.006, q.top + 0.0005, q.z0 + 0.006, q.z1 - 0.006, cropped(plates.rect('quadrant'), q.x1 - q.x0, q.z1 - q.z0, 0.006)), plate);
  // The throttle: an arm out of the gate and a grip turned in toward the hand, a red button on it.
  const throttle = new THREE.Group();
  throttle.name = 'halo-throttle';
  throttle.position.set(...q.pivot);
  throttle.rotation.x = q.rest;
  g.add(throttle);
  const t = pile();
  t.put(block(0.012, 0.15, 0.02), mats.steel, [0, 0.075, 0]);
  t.put(new THREE.CylinderGeometry(0.019, 0.017, 0.075, 20), mats.graphite, [-0.028, 0.155, 0], [0, 0, Math.PI / 2]);
  t.put(new THREE.SphereGeometry(0.02, 20, 14), mats.graphite, [-0.066, 0.155, 0]);
  t.put(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 14), mats.red, [-0.03, 0.176, 0.004]);
  t.put(block(0.014, 0.012, 0.03), mats.chrome, [0.012, 0.155, 0]);
  t.into(throttle);
  // The trim wheel and its numbered face.
  const [tx, ty, tz] = TRIM.at;
  const tr = TRIM.r * 0.8;
  stay.put(new THREE.CylinderGeometry(TRIM.r, TRIM.r, 0.018, 40), mats.graphite, TRIM.at, [0, 0, Math.PI / 2]);
  stay.add(onWall(tx - 0.0095, ty - tr, ty + tr, tz - tr, tz + tr, plates.rect('trim')), plate);
  // The return switch: a yellow guard either side, the bat that is the control, its lamp.
  const [hx, hy, hz] = HOME.at;
  for (const k of [-1, 1]) stay.put(block(0.004, 0.022, 0.03), mats.yellow, [hx + k * 0.012, hy + 0.011, hz]);
  stay.put(block(0.02, 0.008, 0.026), mats.dark, [hx, hy + 0.004, hz]);
  const home = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.03, 14), mats.chrome);
  home.geometry.translate(0, 0.015, 0);
  home.position.set(hx, hy + 0.008, hz);
  home.rotation.x = -0.35;
  home.name = 'halo-home';
  g.add(home);
  const homeLamp = new THREE.Mesh(block(0.018, 0.008, 0.018), lit('#3A2C10').clone());
  homeLamp.position.set(hx + 0.035, hy + 0.004, hz);
  g.add(homeLamp);
  // The arming switches under their red guards.
  for (const z of GUARDS) {
    stay.put(block(0.02, 0.006, 0.02), mats.dark, [0.42, top + 0.003, z]);
    stay.put(new THREE.CylinderGeometry(0.003, 0.004, 0.022, 10), mats.chrome, [0.42, top + 0.014, z], [0.4, 0, 0]);
    stay.put(block(0.026, 0.016, 0.034), mats.red, [0.42, top + 0.028, z - 0.012], [-1.0, 0, 0]);
  }
  // The breaker block on the wall: its plate and its knobs in rows.
  const b = BREAKERS;
  stay.put(block(0.01, b.y1 - b.y0, b.z1 - b.z0, 0.004, 2), mats.panel, [h - 0.001, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]);
  stay.add(onWall(h - 0.0064, b.y0 + 0.004, b.y1 - 0.004, b.z0 + 0.004, b.z1 - 0.004, cropped(plates.rect('breakers'), b.z1 - b.z0, b.y1 - b.y0, 0.004)), plate);
  for (let r = 0; r < b.rows; r += 1) {
    for (let c = 0; c < b.cols; c += 1) {
      const [z, y] = breakerAt(r, c);
      stay.put(new THREE.CylinderGeometry(0.0062, 0.0068, 0.014, 14), mats.graphite, [h - 0.011, y, z], [0, 0, Math.PI / 2]);
    }
  }
  // The striped emergency handle on the console's inboard face, aft, on its dark bracket.
  stay.add(tube([[inner, top - 0.06, 1.02], [inner - 0.03, top - 0.055, 1.03], [inner - 0.04, top - 0.07, 1.075], [inner - 0.03, top - 0.085, 1.12], [inner, top - 0.08, 1.13]], 0.009), stripe);
  stay.put(block(0.006, 0.05, 0.13), mats.dark, [inner - 0.003, top - 0.07, 1.075]);
  // The canopy handle on the wall at the console's forward end: a pivot block and a striped T-handle.
  const lever = new THREE.Group();
  lever.name = 'halo-canopy-lever';
  lever.position.set(...LEVER.at);
  g.add(lever);
  stay.put(block(0.02, 0.05, 0.06), mats.dark, LEVER.at);
  const l = pile();
  l.put(block(0.05, 0.012, 0.016), mats.steel, [-0.03, 0, 0]);
  l.put(new THREE.CylinderGeometry(0.009, 0.009, 0.075, 18), stripe, [-0.06, 0, 0], [Math.PI / 2, 0, 0]);
  l.into(lever);
  return { throttle, home, homeLamp, lever };
}

// The right console, at the right hand: the armrest, the side stick on its booted base, the two
// radio boxes with their knobs (the reply control), the switch panel with its red lamps on the
// wall, and the striped handle with its red tag on the wall over the radios.
function rightConsole(g, stay, mats, plates, plate, stripe, skin) {
  const { inner, top, z0, z1 } = CONSOLE;
  const h = WALL;
  stay.put(block(h - inner, top - TUB.floor, z1 - z0, CONSOLE.ease, 2), mats.panel, [-(h + inner) / 2, (top + TUB.floor) / 2, (z0 + z1) / 2]);
  stay.add(consoleTop(-1, plates.rect('rightTop')), plate);
  stay.add(consoleSide(-1, plates.rect('rightSide')), plate);
  // The armrest.
  stay.put(pillow(ARMREST.half, 0.03, ARMREST.z1 - ARMREST.z0, 5), mats.graphite, [ARMREST.x, top + 0.034, ARMREST.z0]);
  stay.put(block(0.06, 0.012, ARMREST.z1 - ARMREST.z0 - 0.04), mats.dark, [ARMREST.x, top + 0.006, (ARMREST.z0 + ARMREST.z1) / 2]);
  // The side stick: a black boot on a collar, a shaped grip leaning forward, its trigger and
  // buttons. A group of its own, so it can stir in flight.
  const stick = new THREE.Group();
  stick.position.set(...STICK.at);
  g.add(stick);
  const k = pile();
  k.put(new THREE.CylinderGeometry(0.024, 0.046, 0.06, 28, 3), mats.graphite, [0, 0.03, 0]);
  k.put(new THREE.CylinderGeometry(0.02, 0.022, 0.014, 28), mats.chrome, [0, 0.067, 0]);
  k.add(grip([[0.074, 0.017, 0.02, 0], [0.10, 0.019, 0.025, 0.004], [0.13, 0.017, 0.026, 0.012], [0.16, 0.018, 0.024, 0.018], [0.18, 0.016, 0.02, 0.016], [0.19, 0.008, 0.012, 0.012]]), mats.graphite);
  k.put(new THREE.SphereGeometry(0.009, 14, 10), mats.graphite, [0, 0.19, 0.012]);
  k.put(block(0.012, 0.022, 0.012), mats.red, [0, 0.145, 0.04]);
  k.put(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 14), mats.red, [0.006, 0.195, 0.016]);
  k.put(new THREE.CylinderGeometry(0.005, 0.005, 0.01, 14), mats.chrome, [-0.01, 0.19, 0.004]);
  k.into(stick);
  // The radios: two boxes with drawn faces and their knobs, one group; the first box's big knob
  // turns when it is worked.
  const radio = new THREE.Group();
  radio.name = 'halo-radio';
  g.add(radio);
  const r = pile();
  let knob = null;
  RADIOS.forEach(([a, b], i) => {
    const [x0, x1] = [-0.49, -0.36];
    r.put(block(x1 - x0, 0.09, b - a, 0.009, 3), skin, [(x0 + x1) / 2, top + 0.045, (a + b) / 2]);
    r.add(lying(x1 - 0.008, x0 + 0.008, top + 0.0905, a + 0.008, b - 0.008, plates.rect(`radio${i + 1}`)), plate);
    r.put(new THREE.CylinderGeometry(0.008, 0.009, 0.012, 20), mats.graphite, [-0.455, top + 0.096, a + 0.05]);
    if (i === 0) {
      knob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.016, 24), mats.graphite);
      knob.position.set(-0.415, top + 0.098, a + 0.105);
      radio.add(knob);
    } else {
      r.put(new THREE.CylinderGeometry(0.015, 0.017, 0.016, 24), mats.graphite, [-0.415, top + 0.098, a + 0.105]);
    }
  });
  r.into(radio);
  // The switch panel on the wall: its plate, its toggles, its red lamps.
  const w = SWITCHBOARD;
  stay.put(block(0.01, w.y1 - w.y0, w.z1 - w.z0, 0.004, 2), mats.panel, [-h + 0.001, (w.y0 + w.y1) / 2, (w.z0 + w.z1) / 2]);
  stay.add(onWall(-h + 0.0064, w.y0 + 0.004, w.y1 - 0.004, w.z0 + 0.004, w.z1 - 0.004, cropped(plates.rect('switchboard'), w.z1 - w.z0, w.y1 - w.y0, 0.004)), plate);
  for (const [z, y] of w.toggles) {
    stay.put(block(0.004, 0.016, 0.012), mats.dark, [-h + 0.008, y, z]);
    stay.put(new THREE.CylinderGeometry(0.0025, 0.0035, 0.022, 10), mats.chrome, [-h + 0.018, y + 0.004, z], [0, 0, -Math.PI / 2 + 0.45]);
  }
  const redLamps = lit('#3A0E0A').clone();
  for (const y of w.lamps) stay.put(new THREE.CylinderGeometry(0.0055, 0.0065, 0.008, 18), redLamps, [-h + 0.01, y, w.lampZ], [0, 0, Math.PI / 2]);
  // The striped handle on its brackets over the radios, and its red tag.
  for (const z of [1.70, 1.92]) stay.put(block(0.03, 0.02, 0.016), mats.dark, [-h + 0.015, 6.725, z]);
  stay.put(banded(0.024, 0.026, 0.24), stripe, [-h + 0.04, 6.725, 1.81]);
  stay.add(onWall(-h + 0.053, 6.62, 6.712, 1.82, 1.86, plates.rect('tag')), plate);
  return { stick, radio, knob, redLamps };
}

// The viewsight: a round glass standing on the panel's top in a dark housing that runs forward
// into the coaming, a hood over its top half, a reticle on the glass; it looks straight down
// through the belly. Turned to face the eye. The scanner control.
function viewsight(g, mats, twoSided) {
  const group = new THREE.Group();
  group.name = 'halo-scope';
  group.position.set(...SCOPE.at);
  g.add(group);
  group.lookAt(new THREE.Vector3(...HELM.eye));
  const s = pile();
  const { r, long, hood } = SCOPE;
  s.put(new THREE.CylinderGeometry(r + 0.012, r + 0.012, long, 48, 1, true), mats.dark, [0, 0, -long / 2], [Math.PI / 2, 0, 0]);
  s.put(bezel(r - 0.001, 0.015, 0.01, 48), mats.steel, [0, 0, -0.004]);
  s.put(new THREE.CircleGeometry(r + 0.012, 48), mats.dark, [0, 0, -long], [Math.PI, 0, 0]);
  s.put(new THREE.CylinderGeometry(r + 0.016, r + 0.016, hood, 36, 1, true, Math.PI / 2, Math.PI), twoSided, [0, 0, hood / 2], [Math.PI / 2, 0, 0]);
  s.put(block(0.06, 0.05, 0.08), mats.dark, [0, -r - 0.02, -0.06]);
  s.into(group);
  const deckTex = canvasTex(256, 256, drawDeck);
  const groundTex = tiled(512, 512, drawGround, [1.6, 1.6]);
  const scopeMat = basic('#B8C0C4', { fog: false });
  scopeMat.map = deckTex;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 48), scopeMat);
  glass.position.z = -0.012;
  group.add(glass);
  const reticle = basic('#FFFFFF', { opacity: 0.9, fog: false });
  reticle.map = canvasTex(256, 256, (pen, w) => drawReticle(pen, w));
  const cross = new THREE.Mesh(new THREE.CircleGeometry(r, 48), reticle);
  cross.position.z = -0.008;
  group.add(cross);
  return { scope: group, scopeMat, deckTex, groundTex };
}

///////////////
// The controls
///////////////

export const controls = [
  {
    id: 'halo-seat',
    part: 'halo-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Seat: strap in and take the controls',
    // Standing up under the canopy opens it on the berth, and is not done in flight.
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: COCKPIT.anchors.seat.at, open: true },
  },
  {
    id: 'halo-throttle',
    part: 'halo-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: take off',
    seconds: 0.6,
    move: (p, own) => {
      if (!own?.throttle) return;
      own.push = Math.max(own.push ?? 0, Math.min(1, p * 1.4));
      own.throttle.rotation.x = QUADRANT.rest + (QUADRANT.full - QUADRANT.rest) * 0.6 * own.push;
    },
  },
  {
    id: 'halo-home',
    part: 'halo-home',
    kind: 'switch',
    act: 'home',
    label: 'Return switch: fly home to the hangar',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.home) own.home.rotation.x = -0.35 + 0.7 * there(p);
    },
  },
  {
    id: 'halo-canopy',
    part: 'halo-canopy-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Canopy handle: open or shut',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.lever) own.lever.rotation.z = 0.7 * there(p);
    },
  },
  {
    id: 'halo-screen',
    part: 'halo-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Panel screen: every session',
  },
  {
    id: 'halo-radio',
    part: 'halo-radio',
    kind: 'switch',
    act: 'reply',
    label: 'Radio: answer the session',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.knob) own.knob.rotation.y = -1.2 * smooth(p);
    },
  },
  {
    id: 'halo-scope',
    part: 'halo-scope',
    kind: 'screen',
    act: 'scanner',
    label: 'Viewsight: look outside',
  },
];

///////////////
// Every frame aboard
///////////////

// What each dial reads, 0 to 1, from what the ship is doing.
export function readings(own, t) {
  return {
    thrust: own.thrust,
    alt: (own.range % 10) / 10,
    speed: own.speed,
    climb: clamp(0.5 + own.climb * 0.45),
    fuel: own.fuel,
    o2: 0.78 + 0.01 * Math.sin(t * 0.3),
    hyd: 0.62 + (own.thrust > 0.2 ? 0.03 * Math.sin(t * 5.3) : 0),
    rpm: clamp(own.spin / 6.5),
    temp: own.temp,
    egt: clamp(0.08 + 0.86 * own.burn),
    volts: 0.72 + 0.008 * Math.sin(t * 1.7),
    cabin: 0.42 + 0.06 * Math.min(1, own.range / 40),
    accel: clamp((3 + 2.6 * own.burn + 0.7 * own.climb + 0.4 * own.thrust) / 8),
  };
}

export function idle(t, own, drive = {}) {
  if (!own?.needles) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const burning = phase === 'jump';
  const rising = phase === 'lift' || phase === 'land';
  const ease = (from, to, rate) => from + (to - from) * Math.min(1, dt * rate);

  // What the ship is doing: its thrust, the main engine's burn, its speed and climb, the ring's
  // spin and heat, the range out from the berth, the fuel.
  own.thrust = ease(own.thrust, burning ? 1 : rising ? 0.55 + 0.06 * Math.sin(t * 7) : phase === 'drop' ? 0.35 : phase === 'orbit' ? 0.06 : 0, 2.5);
  own.burn = ease(own.burn, burning ? 1 : 0, 1.5);
  own.speed = ease(own.speed, burning ? 0.92 : phase === 'drop' ? 0.6 : phase === 'orbit' ? 0.45 : rising ? 0.08 * flight : 0, 1.2);
  own.climb = ease(own.climb, phase === 'lift' ? 0.85 : phase === 'land' ? -0.7 : burning ? 0.25 : 0, 2);
  own.spin = ease(own.spin, burning ? 6 : rising ? 2.2 : phase === 'drop' ? 3 : phase === 'orbit' ? 0.9 : 0.25, 0.8);
  own.temp = ease(own.temp, 0.12 + 0.72 * own.thrust, 0.6);
  const rate = phase === 'docked' ? -own.range * 2 : phase === 'land' ? -own.range * 1.2 : burning ? 48 : phase === 'drop' ? 14 : rising ? 1.5 : 0;
  own.range = clamp(own.range + rate * dt, 0, 999);
  own.fuel = phase === 'docked' ? ease(own.fuel, 0.92, 0.2) : Math.max(0.2, own.fuel - dt * 0.006 * own.thrust);
  const read = readings(own, t);
  for (const gauge of GAUGES) {
    own.needles[gauge.id].rotation.z = gauge.ring ? -read[gauge.id] * TAU : -(NEEDLE.from + NEEDLE.sweep * read[gauge.id]);
  }

  // The ring display turns at the ring's speed, brighter as the engines take it.
  own.rotor.rotation.z -= own.spin * dt;
  own.rotor.material.color.setScalar(0.55 + 0.45 * Math.max(own.thrust, 0.2));

  // The mode tiles, the flags and the lamps, set again only as the tick or the phase changes.
  const tick = Math.floor(t * 3);
  const alarm = !!drive.cloister;
  if (tick !== own.tick || phase !== own.phase || alarm !== own.alarm) {
    own.tick = tick;
    own.phase = phase;
    own.alarm = alarm;
    const blink = tick % 2 === 0;
    const mode = phase === 'docked' ? 0 : rising ? 1 : burning || phase === 'drop' ? 2 : 3;
    own.tiles.forEach((mesh, k) => mesh.material.color.set(k === mode ? '#FFFFFF' : '#3A4448'));
    const set = (when, on) => own.flags[when]?.material.color.set(on ? '#FFFFFF' : '#463434');
    set('lift', rising && (phase === 'land' || blink));
    set('burn', burning);
    set('call', alarm && blink);
    set('calm', false);
    own.panelLamps.color.set(phase === 'docked' ? '#3CFF8A' : burning ? PAL.burn : PAL.amber);
    own.redLamps.color.set(burning ? '#FF3A2A' : rising && blink ? '#FF3A2A' : '#3A0E0A');
    own.homeLamp.material.color.set(phase === 'orbit' ? (blink ? PAL.amber : '#7A5410') : phase === 'docked' ? '#3A2C10' : '#7A5410');
  }

  // The throttle follows the thrust, or the hand that pushed it; the stick stirs in flight.
  own.push = Math.max(0, own.push - dt * 0.4);
  own.throttle.rotation.x = ease(own.throttle.rotation.x, QUADRANT.rest + (QUADRANT.full - QUADRANT.rest) * Math.max(own.thrust, 0.6 * own.push), 6);
  own.stick.rotation.z = flight * 0.06 * Math.sin(t * 1.3);
  own.stick.rotation.x = -0.05 * own.thrust + flight * 0.03 * Math.sin(t * 0.9 + 1);

  // The viewsight: the deck under the berth, still; the ground far below in flight, running aft.
  const away = phase !== 'docked' && phase !== 'land' && (phase !== 'lift' || flight > 0.3);
  const shows = away ? own.groundTex : own.deckTex;
  if (own.scopeMat.map !== shows) {
    own.scopeMat.map = shows;
    own.scopeMat.needsUpdate = true;
  }
  if (away) own.groundTex.offset.y += dt * (0.02 + 0.4 * own.speed);

  // Light: the flood and the fill come up with the panel in the burn, the air takes the burn's
  // cyan (and the sun's colour in orbit), and glare comes in through the canopy.
  own.glow = ease(own.glow, burning ? 1 : 0, 1.2);
  own.light.intensity = FLOOD.power * (1 + 0.5 * own.glow);
  own.fill.intensity = FILL.power * (1 + 0.6 * own.glow);
  own.air.color.copy(own.skyColour).lerp(own.burnColour, 0.55 * own.glow);
  if (phase === 'orbit' && drive.sky) own.air.color.lerp(own.sunColour.set(drive.sky), 0.4);
  own.air.intensity = AIR.power * (phase === 'orbit' ? 0.6 : 1) * (1 + 0.6 * own.glow);
  own.glare.visible = own.glow > 0.01;
  own.glare.material.opacity = own.glow * (0.32 + 0.08 * Math.sin(t * 9));

  // The counter and the sessions screen, painted again only when what they show changes.
  repaint(own.counter, String(Math.floor(own.range)), (pen, w, h) => drawCounter(pen, w, h, own.range));
  const sessions = drive.sessions ?? [];
  repaint(own.sessions, JSON.stringify([phase, !!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, { phase, sessions, empty: !!drive.empty });
}
