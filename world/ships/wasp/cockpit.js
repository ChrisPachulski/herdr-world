// The Wasp's cockpit, the room the owner sits in, in the hull's own coordinates (plan.js): a one-
// seat tub just wider than the shoulders (frame 42), the panel forward under a low glare shield,
// a console at hip height either side (27, 43), the tall narrow seat with its padded headbox (31,
// 42), the stick between the knees (26, 28), and the canopy's one hoop, rails and faint glass seen
// from inside (24, 25, 32), with the Wasp's own nose and both intakes in view round them (25). It
// is dressed to the density of the lifting bodies' and the jets' cockpits: grey riveted panels,
// black bezels, backlit legends, red guards and yellow-black stripes. On the panel two square
// displays (the right one lists the space's sessions), an attitude ball, six round gauges, the
// engine gauges in pairs (one per nacelle), a clock, a row of warning lamps round the WASP 01
// placard, a row of labelled switches, the master switch and the home button (24, 28, 30, 34). On
// the left console the twin throttles, the gear lever, the trim wheel and the canopy lever; on the
// right the striped emergency handle, guarded switches, the radio and a block of breakers (26, 27,
// 43). The stowed kit: the checklist on its board, a map in a wall pocket, the suit hose and a
// coiled lead, netting on the bulkhead behind the seat with a bottle in it, and a helmet on its
// hook (33, 34, 36, 43). No figure sits in the seat.
//
// The panel comes up with the master switch: its legends glow, the displays, the warning lamps and
// the HUD light, the flood under the glare shield comes on, and the needles answer the drive (the
// engine gauges rise as both engines light, airspeed and climb at take-off, the clock runs). The
// throttles go forward with the lift, the gear lever comes up after it, and the canopy lever
// follows the canopy.
//
// The room is drawn over the window picture of the hull, which knows nothing of the room's depth,
// so the tub keeps to its own side of the skin: its walls and bulkheads are drawn only from the
// seat's side, and an unseen skin round the tub below the sill (written to depth, never to colour)
// stops whatever lies inside it from being drawn over the hull when the cockpit is looked at from
// outside: from the wing walk, the beam or the ladder. The many small parts are gathered into one
// mesh for each material; what moves is its own group.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the area of the floor plan it builds, and no doorways
//   build({ zones, scene })         builds into zones.cockpit and returns what idle moves:
//                                   { canopy, master, ... } (boarding.js swings canopy; burn.js reads master)
//   controls                        the controls in it
//   idle(t, own, drive)             every frame aboard
//   cockpit(g, m, hull)             what is built round the hull while boarding: nothing
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { occlude, palette, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { COCKPIT, HELM, HINGE, HOOP, BUBBLE, CONSOLE, STATUS, TUB, SEAT, SEATED, STICK, PEDALS } from './plan.js';
import { PAL, FACE, REGISTRATION, loft, tinted, bubbleAt, clamp, smooth, hash, hazard, streamer } from './kit.js';
import { level } from './burn.js';

export const AREAS = [COCKPIT];
export const DOORWAYS = [];

const PI = Math.PI;
const TAU = PI * 2;
const ONE = new THREE.Vector3(1, 1, 1);

///////////////
// Measurements
///////////////

// The room's air and lamps: the window round it all that shows the hangar and the Wasp's own nose
// and nacelles (320 triangles), the sky's light, the lamp under the canopy's crown that stands in
// for the hangar's light (well inside the glass: grazing it, it left two dark discs on the pane),
// and the flood under the glare shield that lights the panel with the master.
const ENVELOPE = { at: [0, 1.8, 0.4], r: 12, detail: 2 };
const AIR = { sky: '#C8D2E0', ground: '#3A3F48', power: 0.8 };
const LAMP = { color: '#FFF0DA', power: 1.5, reach: 2.8, decay: 1.5, at: [0, 2.0, 0.62] };
const FLOOD = { color: '#FFD9A6', power: 1.4, reach: 1.2, decay: 2, at: [0, 1.62, 1.0] };

// The tub: its walls stand at TUB.half and rise to the canopy's sill, which climbs fore and aft of
// the seat (plan.js BUBBLE); the floor runs from the bulkhead behind the seat to the footwell's end.
// The bulkhead behind the seat stops at SHELF, under the turtle deck the canopy hinges on, and the
// footwell's end stands WELL high under the panel.
const FLOOR = TUB.floor;
const WALL = TUB.half;
const AFT = TUB.rear;
const FORE = TUB.well;
const SHELF = 1.68;
const WELL = 1.32;
const TOPS = 1.80;                                  // the walls' picture runs from the floor to here
const STATIONS = [AFT, 0.2, 0.55, 0.95, 1.25, FORE];
const sillAt = (z) => bubbleAt(z).sill;
const SKIN = WALL + 0.006;                          // the unseen skin round the tub, just outside its walls

// The panel's face, w across and h up its slope, leaning back by tilt so it looks up at the seated
// eye, its top at TUB.top and its middle at TUB.panel. The glare shield's hood over it runs from its
// back lip at TUB.shield down to the windscreen's foot (a local measure, 1.68: the line from the
// eye over the hood's front edge then passes under the hull's coaming and the nose's top skin, so
// the nose and its anti-glare panel are in view over it, frame 25).
const PANEL = { w: 0.96, h: 0.47, tilt: 0.40 };
const HOOD = { back: 1.15, front: 1.40, lip: TUB.shield, low: 1.64, half: 0.49, deep: 0.035 };
const hoodAt = (z) => HOOD.lip + ((HOOD.low - HOOD.lip) * (z - HOOD.back)) / (HOOD.front - HOOD.back);

const PT = new THREE.Vector3(0, Math.cos(PANEL.tilt), Math.sin(PANEL.tilt));     // up the face
const PN = new THREE.Vector3(0, Math.sin(PANEL.tilt), -Math.cos(PANEL.tilt));    // out of the face, toward the eye
const PL = new THREE.Vector3(-1, 0, 0);                                          // across the face, to the pilot's right
const PC = new THREE.Vector3(0, TUB.top - (PANEL.h / 2) * PT.y, TUB.panel);

// A place on the panel's face: X across from its left edge (the pilot's left) and Y down from its
// top, metres, `lift` out of the face; `spin` turns a part about the face's normal.
function onPanel(X, Y, lift = 0, spin = 0) {
  const where = PC.clone().addScaledVector(PL, X - PANEL.w / 2).addScaledVector(PT, PANEL.h / 2 - Y).addScaledVector(PN, lift);
  const m = new THREE.Matrix4().makeBasis(PL, PT, PN).setPosition(where);
  return spin ? m.multiply(new THREE.Matrix4().makeRotationZ(spin)) : m;
}

// Where everything on the panel's face stands, [X, Y] as onPanel takes them. The sessions display
// is the right one, where plan.js puts the room's monitor (STATUS); the engine display mirrors it.
const SCREEN = { w: 0.19, h: 0.155, rim: [0.236, 0.205] };
const AT = {
  status: [PANEL.w / 2 - STATUS[0], PANEL.h / 2 - (STATUS[1] - PC.y) / PT.y],
  ball: [0.48, 0.115],
  strip: [0.48, 0.028],
  home: [0.72, 0.080],
  master: [0.900, 0.066],
  dimmer: [0.040, 0.052],
  placard: [0.48, 0.410],
};
AT.nav = [PANEL.w - AT.status[0], AT.status[1]];
const BALL = { r: 0.046, sunk: 0.018 };
const STRIP = { w: 0.60, h: 0.036 };

// The round gauges: where each stands and its radius; its sweep, clockwise from the top; its ticks,
// every how many a major one, the numbers at the major ones, its name; a red band as fractions of
// the sweep. `full` dials go right round.
const GAUGES = {
  speed: { at: [0.420, 0.225], r: 0.034, sweep: [-0.8 * PI, 0.8 * PI], ticks: 16, major: 2, labels: ['0', '40', '80', '120', '160', '200', '240', '280', '320'], name: 'KNOTS' },
  alt: { at: [0.540, 0.225], r: 0.034, sweep: [0, TAU], full: true, ticks: 50, major: 5, labels: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], name: 'ALT' },
  climb: { at: [0.420, 0.315], r: 0.034, sweep: [-1.3 * PI, 0.3 * PI], ticks: 12, major: 2, labels: ['6', '4', '2', '0', '2', '4', '6'], name: 'CLIMB' },
  heading: { at: [0.540, 0.315], r: 0.034, sweep: [0, TAU], full: true, ticks: 36, major: 3, labels: ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'], name: 'HDG' },
  rpmL: { at: [0.035, 0.130], r: 0.022, sweep: [-0.75 * PI, 0.6 * PI], ticks: 10, major: 2, labels: ['0', '2', '4', '6', '8', '10'], name: 'L', red: [0.92, 1] },
  rpmR: { at: [0.090, 0.130], r: 0.022, sweep: [-0.75 * PI, 0.6 * PI], ticks: 10, major: 2, labels: ['0', '2', '4', '6', '8', '10'], name: 'R', red: [0.92, 1] },
  egtL: { at: [0.035, 0.215], r: 0.022, sweep: [-0.75 * PI, 0.6 * PI], ticks: 12, major: 4, labels: ['0', '4', '8', '12'], name: 'L', red: [0.85, 1] },
  egtR: { at: [0.090, 0.215], r: 0.022, sweep: [-0.75 * PI, 0.6 * PI], ticks: 12, major: 4, labels: ['0', '4', '8', '12'], name: 'R', red: [0.85, 1] },
  fuelL: { at: [0.035, 0.300], r: 0.022, sweep: [-0.6 * PI, 0.6 * PI], ticks: 8, major: 4, labels: ['E', '1/2', 'F'], name: 'L', red: [0, 0.12] },
  fuelR: { at: [0.090, 0.300], r: 0.022, sweep: [-0.6 * PI, 0.6 * PI], ticks: 8, major: 4, labels: ['E', '1/2', 'F'], name: 'R', red: [0, 0.12] },
  clock: { at: [0.898, 0.152], r: 0.030, sweep: [0, TAU], full: true, ticks: 60, major: 5, labels: ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], name: '' },
  g: { at: [0.898, 0.237], r: 0.030, sweep: [-0.75 * PI, 0.75 * PI], ticks: 12, major: 2, labels: ['-3', '-1', '1', '3', '5', '7', '9'], name: 'G', red: [0.9, 1] },
  oxy: { at: [0.898, 0.322], r: 0.030, sweep: [-0.6 * PI, 0.6 * PI], ticks: 10, major: 2, labels: ['0', '1', '2', '3', '4', '5'], name: 'OXY' },
};
// The hands: which gauge, which of idle's values (a fraction of the sweep), how long against the
// gauge's radius, and how wide.
const HANDS = [
  { g: 'speed', v: 'speed', long: 0.86, wide: 0.0030 },
  { g: 'alt', v: 'altK', long: 0.55, wide: 0.0042 },
  { g: 'alt', v: 'alt', long: 0.88, wide: 0.0026 },
  { g: 'climb', v: 'climb', long: 0.86, wide: 0.0030 },
  { g: 'heading', v: 'heading', long: 0.80, wide: 0.0032 },
  { g: 'rpmL', v: 'rpmL', long: 0.84, wide: 0.0024 },
  { g: 'rpmR', v: 'rpmR', long: 0.84, wide: 0.0024 },
  { g: 'egtL', v: 'egtL', long: 0.84, wide: 0.0024 },
  { g: 'egtR', v: 'egtR', long: 0.84, wide: 0.0024 },
  { g: 'fuelL', v: 'fuelL', long: 0.84, wide: 0.0024 },
  { g: 'fuelR', v: 'fuelR', long: 0.84, wide: 0.0024 },
  { g: 'clock', v: 'hour', long: 0.52, wide: 0.0036 },
  { g: 'clock', v: 'minute', long: 0.82, wide: 0.0026 },
  { g: 'clock', v: 'second', long: 0.88, wide: 0.0012 },
  { g: 'g', v: 'g', long: 0.84, wide: 0.0028 },
  { g: 'oxy', v: 'oxy', long: 0.84, wide: 0.0028 },
];
// The row of labelled switches along the panel's foot, either side of the stick.
const SWITCHES = [[0.05, 'PITOT'], [0.11, 'NAV'], [0.17, 'BCN'], [0.23, 'STROBE'], [0.29, 'LAND'], [0.67, 'FUEL L'], [0.73, 'FUEL R'], [0.79, 'PUMP'], [0.85, 'IGN L'], [0.91, 'IGN R']].map(([X, word], i) => ({ X, Y: 0.418, word, up: hash(i + 3) > 0.45 }));

// The consoles: their top's size and middle.
const CON = { w: CONSOLE.outer - CONSOLE.inner, long: CONSOLE.z[1] - CONSOLE.z[0], x: (CONSOLE.inner + CONSOLE.outer) / 2, z: (CONSOLE.z[0] + CONSOLE.z[1]) / 2 };
// A place on a console's top, side 1 the left (+x) and -1 the right: X across from its painted left
// edge (outboard on the left console, inboard on the right) and Y aft from its front edge, metres.
// Parts built there have x across, y forward and z up.
function onConsole(side, X, Y, lift = 0) {
  return basis([-1, 0, 0], [0, 0, 1], [0, 1, 0], [side * CON.x - (X - CON.w / 2), CONSOLE.y + lift, CONSOLE.z[1] - Y]);
}
// What each control on the consoles sits at, [X, Y] as onConsole takes them.
const LEFT = { gear: [0.13, 0.08], lamps: [0.05, 0.08], trim: [0.20, 0.23], throttles: [0.10, 0.44], canopy: [0.12, 0.66] };
const RIGHT = { emergency: [0.15, 0.08], guards: [[0.05, 0.245], [0.11, 0.245], [0.17, 0.245]], radio: [0.115, 0.42], breakers: [0.04, 0.595] };
const BREAKERS = ['BATT', 'GEN L', 'GEN R', 'BUS', 'NAV', 'COMM', 'HUD', 'DISP', 'PITOT', 'LTS', 'FUEL', 'IGN', 'GEAR', 'CNPY', 'TRIM', 'AUX'];
const CHANNELS = [['GROUND', '121.900'], ['TOWER', '118.300'], ['DEPART', '124.650'], ['BAY', '133.025'], ['GUARD', '121.500']];
const TRIMS = [0, 1, 2, 1, 0, -1, -2, -1];

// How the levers stand, radians about their pivots (forward is negative): the throttles at idle and
// full, the gear lever down and up, the canopy lever shut and open, the canopy lock locked and open,
// the master switch and its guard.
const THROTTLE = { idle: 0.38, full: -0.52 };
const GEAR = { down: -0.45, up: 0.45 };
const LEVER = { shut: -0.45, open: 0.55 };
const LOCK = { locked: 0, open: -0.95 };
const SWITCH = { on: -0.45, off: 0.45, guard: -1.9 };

///////////////
// Building helpers
///////////////

const there = (p) => Math.sin(PI * p);
const EULER = new THREE.Euler();
const QUAT = new THREE.Quaternion();

// A place at p turned by pitch, yaw and roll (yaw outermost, as a head turns).
function at(p, pitch = 0, yaw = 0, roll = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), QUAT.setFromEuler(EULER.set(pitch, yaw, roll, 'YXZ')), ONE);
}
// A place whose axes are x, y and z, its origin at o.
function basis(x, y, z, o) {
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)).setPosition(...o);
}

// How the photographed sets (storyboard/wear) are laid on the cockpit: a runabout kept in good order,
// so a little grime and a few chips. The sets move the relief and the shine; each surface keeps the
// colour it is given. The fill is what the hangar's light leaves in the tub's own shade.
const SHIP = 'wasp-cockpit';
const KEPT = { ship: SHIP, ahead: 0, dirt: '#26282B', bare: '#B4B9BE', scale: 1.6, grime: 0.22, chips: 0.003, relief: 0.14, spread: 0.18, contrast: 1.2 };
const ENAMEL = { ...KEPT, set: 'plastic', setScale: 0.22, setStrength: [1, 3, 1.6], mirror: 0.35 };
const FINISH = {
  enamel: [{ roughness: 0.52, metalness: 0.12 }, ENAMEL],
  metal: [{ roughness: 0.38, metalness: 0.55 }, { ...KEPT, set: 'metal', setScale: 0.16, setStrength: [1.2, 1.8, 1.5], mirror: 0.7 }],
  rubber: [{ roughness: 0.82, metalness: 0 }, { ...KEPT, set: 'rubber', setScale: 0.18, setStrength: [0.7, 1.3, 0.8], chips: 0 }],
  cloth: [{ roughness: 0.95, metalness: 0 }, { ...KEPT, set: 'canvas', setScale: 0.14, setStrength: [1.3, 2.2, 0.8], chips: 0 }],
  webbing: [{ roughness: 0.9, metalness: 0 }, { ...KEPT, set: 'canvas', setScale: 0.07, setStrength: [1, 2.2, 0.8], chips: 0 }],
  hide: [{ roughness: 0.6, metalness: 0 }, { ...KEPT, set: 'leather', setScale: 0.22, setStrength: [0.8, 5, 2], chips: 0, mirror: 0.3 }],
};
// One material for every plain part of a finish: each part carries its own colour in its vertices, so
// a pile's plain parts are one mesh and one call for each finish (a part made with ink() is such a part).
function finishes() {
  palette(SHIP, {
    sky: new THREE.Color(AIR.sky).multiplyScalar(0.3),
    ground: new THREE.Color(AIR.ground).multiplyScalar(0.45),
    ahead: new THREE.Color('#000000'),
  });
  return Object.fromEntries(Object.entries(FINISH).map(([name, [look, how]]) => [name, wear(new THREE.MeshStandardMaterial({ vertexColors: true, ...look }), how)]));
}

// Many small parts gathered by material, then made into one mesh for each (as falcon/cockpit.js).
function pile() {
  const lots = new Map();
  const add = (geometry, material, matrix = null) => {
    if (matrix) geometry.applyMatrix4(matrix);
    if (material.ink) {
      const n = geometry.attributes.position.count;
      const color = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) color.set([material.ink.r, material.ink.g, material.ink.b], i * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
      material = material.on;
    }
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(geometry);
    return geometry;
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
  return { add, into };
}

// Geometries with position, normal and uv, as one.
function merged(list) {
  let count = 0;
  let indices = 0;
  for (const g of list) {
    count += g.attributes.position.count;
    indices += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const index = new Uint32Array(indices);
  const painted = list.some((g) => g.attributes.color);
  const color = new Float32Array(painted ? count * 3 : 0).fill(1);
  let start = 0;
  let k = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    position.set(g.attributes.position.array, start * 3);
    if (g.attributes.normal) normal.set(g.attributes.normal.array, start * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, start * 2);
    if (g.attributes.color) color.set(g.attributes.color.array, start * 3);
    if (g.index) for (const i of g.index.array) index[k++] = i + start;
    else for (let i = 0; i < n; i += 1) index[k++] = i + start;
    start += n;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  if (painted) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

// A box with its edges rolled over `r` metres (a third of its least side when not given). A mark
// thinner than 3 mm is left plain.
function boxG(w, h, d, r = null, steps = 0) {
  const thin = Math.min(w, h, d);
  if (thin < 0.003) return new THREE.BoxGeometry(w, h, d);
  const roll = r ?? Math.min(0.008, thin * 0.32);
  return steps ? roundedBox(w, h, d, roll, steps) : easedBox(w, h, d, roll);
}
// A small box with one face along each edge and corner, its normals turning from side to side across
// them, so the edge reads as round for 44 triangles.
function easedBox(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const position = [];
  const normal = [];
  // Each corner (its signs the bits of c) has a point on each of its three sides.
  const sign = (c, axis) => (c >> axis & 1 ? 1 : -1);
  for (let c = 0; c < 8; c += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      for (let k = 0; k < 3; k += 1) {
        position.push(sign(c, k) * (half[k] - (k === axis ? 0 : r)));
        normal.push(k === axis ? sign(c, k) : 0);
      }
    }
  }
  const index = [];
  const at = (i, k) => position[i * 3 + k];
  const tri = (a, b, c) => {
    const [u, v] = [b, c].map((i) => [0, 1, 2].map((k) => at(i, k) - at(a, k)));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = [0, 1, 2].reduce((sum, k) => sum + n[k] * (normal[a * 3 + k] + normal[b * 3 + k] + normal[c * 3 + k]), 0);
    index.push(...(out > 0 ? [a, b, c] : [a, c, b]));
  };
  const quad = (a, b, c, e) => {
    tri(a, b, c);
    tri(a, c, e);
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const s of [0, 1]) {
      const ring = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => (s << axis | i << u | j << v) * 3 + axis);
      quad(...ring);
    }
    // The four edges along this axis.
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const [a, b] = [0, 1].map((s) => (s << axis | i << u | j << v) * 3);
      quad(a + u, b + u, b + v, a + v);
    }
  }
  for (let c = 0; c < 8; c += 1) tri(c * 3, c * 3 + 1, c * 3 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry.setIndex(index);
}
// A box's uv, 0 to 1 over each of its faces, for one that carries a picture.
function wrapped(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const { position, normal } = geometry.attributes;
  const f = (axis, i) => (position.getComponent(i, axis) - min.getComponent(axis)) / (max.getComponent(axis) - min.getComponent(axis));
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [0, 1, 2].map((axis) => Math.abs(normal.getComponent(i, axis)));
    uv.set(x > y && x > z ? [f(2, i), f(1, i)] : [f(0, i), y > z ? f(2, i) : f(1, i)], i * 2);
  }
  return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
const around = (r, n) => Math.max(n, r > 0.03 ? 32 : r > 0.012 ? 20 : r > 0.006 ? 12 : 8);
// A profile of [radius, y] rows turned about y, the empty faces at its poles left out.
function turnedG(rows, n) {
  const geometry = new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const stride = rows.length;
  const pole = (i) => rows[i % stride][0] < 1e-9;
  const kept = Array.from({ length: geometry.index.count / 3 }, (_, i) => [0, 1, 2].map((k) => geometry.index.getX(i * 3 + k))).filter((corners) => corners.filter(pole).length < 2);
  geometry.setIndex(kept.flat());
  return smoothed(geometry, 0.9);
}
// A cylinder about y, r0 its top and r1 its foot, both rims rolled over; `open` is the wall alone.
function cylG(r0, r1, h, n = 8, open = false) {
  const y = h / 2;
  const sides = around(Math.max(r0, r1), n);
  if (open) return new THREE.CylinderGeometry(r0, r1, h, sides, 1, true);
  const e = Math.min(0.003, h * 0.35, Math.min(r0, r1) * 0.35);
  if (r1 < 0.006) return turnedG([[r1, -y], [r0, y - e], [r0 - e, y], [0, y]], sides);
  return turnedG([[0, -y], [r1 - e, -y], [r1 - 0.3 * e, -y + 0.3 * e], [r1, -y + e], [r0, y - e], [r0 - 0.3 * e, y - 0.3 * e], [r0 - e, y], [0, y]], sides);
}
// A knob standing out of a face along its z, r1 at the face, its outer rim rolled over; six sides
// make a nut.
function knobG(r0, r1, h, n = 10) {
  const e = Math.min(0.003, h * 0.4, r0 * 0.4);
  return turnedG([[r1, 0], [r0, h - e], [r0 - 0.3 * e, h - 0.3 * e], [r0 - e, h], [0, h]], n === 6 ? 6 : around(r1, n)).rotateX(PI / 2);
}
// A round gauge's bezel standing out of the panel: a ring from r0 to r1, `h` high, rolled over.
const ringG = (r0, r1, h, n = 28) => new THREE.LatheGeometry([[r1, 0], [r1, h * 0.65], [r1 - 0.35 * (r1 - r0), h], [r0, h * 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(PI / 2);
// A round tube through points.
function tubeG(points, r, sides = 5, segments = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(curve, segments ?? Math.max(2, points.length * 4), r, sides, false);
}
// A tube's rings drawn in and out by turns, a corrugated hose.
function ribbed(geometry, sides, depth) {
  const { position } = geometry.attributes;
  const middle = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let i = 0; i * (sides + 1) < position.count; i += 1) {
    middle.set(0, 0, 0);
    for (let j = 0; j < sides; j += 1) middle.add(point.fromBufferAttribute(position, i * (sides + 1) + j));
    middle.multiplyScalar(1 / sides);
    for (let j = 0; j <= sides; j += 1) {
      const k = i * (sides + 1) + j;
      point.fromBufferAttribute(position, k).sub(middle).multiplyScalar([1, 1, 1 - depth, 1 - depth][i % 4]).add(middle);
      position.setXYZ(k, point.x, point.y, point.z);
    }
  }
  return smoothed(geometry, 1.1);
}
// A bar from a to b, w wide and h deep, its depth laid along `up`, its edges rolled.
function barG(a, b, w, h, up = [0, 1, 0]) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const geometry = easedBox(w, h, Math.max(0.001, from.distanceTo(to)), Math.min(w, h) * 0.35);
  const turn = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(...up));
  turn.setPosition(from.clone().lerp(to, 0.5));
  return geometry.applyMatrix4(turn);
}
// An outline through points with each corner turned on the radius beside it, [x, y, r].
function outlined(points, Kind = THREE.Shape) {
  const shape = new Kind();
  points.forEach(([x, y, r], i) => {
    const toward = ([px, py]) => {
      const long = Math.hypot(px - x, py - y);
      const k = Math.min(r, long * 0.45) / long;
      return [x + (px - x) * k, y + (py - y) * k];
    };
    const start = toward(points[(i + points.length - 1) % points.length]);
    if (i) shape.lineTo(...start);
    else shape.moveTo(...start);
    shape.quadraticCurveTo(x, y, ...toward(points[(i + 1) % points.length]));
  });
  shape.closePath();
  return shape;
}
// An outline `d` thick along z from nought, its edges rolled over `roll` metres inside it.
const moulded = (shape, d, roll, segments = 3) => smoothed(new THREE.ExtrudeGeometry(shape, { depth: d - 2 * roll, curveSegments: 4, bevelEnabled: true, bevelThickness: roll, bevelSize: roll, bevelOffset: -roll, bevelSegments: segments }).translate(0, 0, roll), 0.9);
const cornered = (w, h, r) => [[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]];
// A moulded bezel, w by h, round an opening iw by ih, `d` proud of the face it stands on.
function bezelG(w, h, iw, ih, d) {
  const shape = outlined(cornered(w, h, 0.008));
  shape.holes.push(outlined(cornered(iw, ih, 0.004), THREE.Path));
  return moulded(shape, d, Math.min(d * 0.4, 0.003), 2);
}
// A padded cushion, w by h in x-y and d thick along z, about its middle: its edges rolled over `r`
// and its front sewn across into `rolls`, the seams `sunk` deep.
function cushionG(w, h, d, r, rolls, sunk = 0.006) {
  const lay = (half) => [1, 0.577, 0.268, 0].map((k) => half - r + k * r);
  const ends = (half) => [...lay(half).map((v) => -v), ...lay(half).reverse()];
  const xs = [...ends(w / 2).slice(0, 4), 0, ...ends(w / 2).slice(4)];
  const seams = Array.from({ length: rolls - 1 }, (_, i) => -h / 2 + (h * (i + 1)) / rolls);
  const ys = [...ends(h / 2), ...seams.flatMap((y) => [-0.018, -0.008, -0.003, 0, 0.003, 0.008, 0.018].map((o) => y + o))].sort((a, b) => a - b);
  const zs = ends(d / 2);
  const geometry = new THREE.BoxGeometry(1, 1, 1, xs.length - 1, ys.length - 1, zs.length - 1);
  const { position } = geometry.attributes;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const p = new THREE.Vector3();
  const core = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    p.set(...[xs, ys, zs].map((list, axis) => list[Math.round((p.getComponent(axis) + 0.5) * (list.length - 1))]));
    core.set(clamp(p.x, -inner.x, inner.x), clamp(p.y, -inner.y, inner.y), clamp(p.z, -inner.z, inner.z));
    p.sub(core).setLength(r).add(core);
    const near = Math.min(1, ...seams.map((y) => Math.abs(y - p.y) / 0.018));
    if (p.z > 0) p.z -= sunk * (1 - near) ** 2 * (p.z / (d / 2));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  // Its back, which lies on what it is fixed to, is left out.
  const { index } = geometry;
  geometry.setIndex(Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => index.getX(i * 3 + k))).filter((corners) => corners.some((i) => position.getZ(i) > r - d / 2 - 1e-5)).flat());
  return smoothed(geometry, 1.2);
}

// A flat face through four corners, turned to face `toward`; each corner's uv in `uvs`.
function face4(corners, uvs, toward) {
  let [a, b, c, d] = corners;
  let [ua, ub, uc, ud] = uvs;
  const v = (p) => new THREE.Vector3(...p);
  const n = v(b).sub(v(a)).cross(v(d).sub(v(a))).normalize();
  if (n.dot(v(toward)) < 0) {
    [b, d] = [d, b];
    [ub, ud] = [ud, ub];
    n.negate();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [n.x, n.y, n.z]).flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([...ua, ...ub, ...uc, ...ua, ...uc, ...ud], 2));
  return geometry;
}
const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]];

///////////////
// The atlas: every painted face of the tub in one picture, so the tub draws in one call
///////////////

const ATLAS = 2048;
const AREA = {
  panel: [0, 0, 1536, 752],                         // 0.96 x 0.47 m, 1600 px a metre
  left: [1536, 0, 256, 864],                        // the left console's top, outboard at its left, forward at its top
  right: [1792, 0, 256, 864],                       // the right console's top, inboard at its left
  wall: [0, 752, 1024, 512],                        // either wall, from the floor to TOPS
  floor: [1024, 752, 512, 512],                     // the floor, port at its left, forward at its top
  aft: [1536, 864, 512, 400],                       // the bulkhead behind the seat
  side: [0, 1264, 768, 384],                        // the consoles' faces toward the seat
  well: [768, 1264, 384, 256],                      // the footwell's end under the panel
  hazard: [1152, 1264, 256, 64],                    // yellow and black stripes for the handles
  tag: [1152, 1328, 256, 64],                       // REMOVE BEFORE FLIGHT
  card: [1408, 1264, 256, 352],                     // the checklist card
  map: [1664, 1264, 256, 160],
  compass: [1920, 1264, 128, 96],
  mirror: [1664, 1424, 256, 96],
};

// The uv rectangle [u0, v0, u1, v1] of an area of the atlas, a pixel and a half inside its edge.
function uvOf(name) {
  const [x, y, w, h] = AREA[name];
  const inset = 1.5;
  return [(x + inset) / ATLAS, 1 - (y + h - inset) / ATLAS, (x + w - inset) / ATLAS, 1 - (y + inset) / ATLAS];
}
// The uv of a point at fractions [fx, fy] of a rectangle from uvOf (fy up from its bottom).
const uvAt = (r, fx, fy) => [r[0] + fx * (r[2] - r[0]), r[1] + fy * (r[3] - r[1])];
// Any geometry's uv (0 to 1) squeezed into a rectangle from uvOf.
function remap(geometry, r) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...uvAt(r, uv.getX(i), uv.getY(i)));
  return geometry;
}
// A flat picture w by h from the atlas, facing +z.
const sheet = (w, h, r) => remap(new THREE.PlaneGeometry(w, h), r);

const INK = '#E8E6DC';                              // painted legends and dial marks
const GLOW = '#C6F7D6';                             // the same legends lit from behind, in the glow picture
const PLATE = ['#5F656D', '#596068', '#656B73'];    // the panels' greys (frames 26, 27)
const SEAM = '#2F3439';

function disc(pen, x, y, r, fill) {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}
function stroke(pen, x0, y0, x1, y1, width, color) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}
// A slotted screw head.
function screw(pen, x, y, r) {
  disc(pen, x + r * 0.25, y + r * 0.3, r, 'rgba(0,0,0,0.35)');
  disc(pen, x, y, r, '#8F959C');
  stroke(pen, x - r * 0.7, y - r * 0.25, x + r * 0.7, y + r * 0.25, Math.max(1, r * 0.35), '#2E3237');
}
// A row of rivet heads from one point to another.
function rivets(pen, x0, y0, x1, y1, step, r) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = y0 + ((y1 - y0) * i) / n;
    disc(pen, x + r * 0.35, y + r * 0.35, r, 'rgba(0,0,0,0.30)');
    disc(pen, x, y, r, '#9EA4AA');
  }
}
// A panel plate: its grey, a lit top edge and a shaded foot, a dark seam round it and a screw at
// each corner.
function plate(pen, x, y, w, h, tone, r) {
  pen.fillStyle = tone;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = 'rgba(255,255,255,0.08)';
  pen.fillRect(x, y, w, Math.max(1, r * 0.5));
  pen.fillStyle = 'rgba(0,0,0,0.16)';
  pen.fillRect(x, y + h - r * 0.5, w, r * 0.5);
  pen.strokeStyle = SEAM;
  pen.lineWidth = Math.max(1, r * 0.4);
  pen.strokeRect(x, y, w, h);
  for (const [sx, sy] of [[x + r * 1.8, y + r * 1.8], [x + w - r * 1.8, y + r * 1.8], [x + r * 1.8, y + h - r * 1.8], [x + w - r * 1.8, y + h - r * 1.8]]) screw(pen, sx, sy, r);
}
// Words centred (or aligned) on a point, as big as `size` or as fit within `fit`.
function say(pen, words, x, y, size, color, o = {}) {
  const track = Math.max(0, Math.round(size * 0.08));
  const font = o.fit ? fitFont(pen, words, o.fit, Math.round(size), FACE, o.weight ?? 600, track) : `${o.weight ?? 600} ${Math.round(size)}px ${FACE}`;
  text(pen, words, x, y, { font, color, align: o.align ?? 'center', base: 'middle', track: `${track}px` });
}
// A hazard-striped frame round a rectangle, `band` wide.
function striped(pen, x, y, w, h, band) {
  for (const [rx, ry, rw, rh] of [[x, y, w, band], [x, y + h - band, w, band], [x, y, band, h], [x + w - band, y, band, h]]) {
    pen.save();
    pen.beginPath();
    pen.rect(rx, ry, rw, rh);
    pen.clip();
    pen.translate(x, y);
    hazard(pen, w, h, band * 0.9);
    pen.restore();
  }
}

// A round gauge's face: its bezel and black dial, its ticks, numbers, name and red band. `shine`
// draws only what is lit from behind, for the glow picture.
function dial(pen, x, y, r, g, shine) {
  if (!shine) {
    disc(pen, x, y, r * 1.22, '#101113');
    disc(pen, x, y, r * 1.08, '#2A2C30');
    disc(pen, x, y, r, '#0A0A0B');
    for (const a of [0.25, 0.75, 1.25, 1.75]) screw(pen, x + r * 1.15 * Math.cos(a * PI), y + r * 1.15 * Math.sin(a * PI), r * 0.065);
  }
  const ink = shine ? GLOW : INK;
  const [a0, a1] = g.sweep;
  const angle = (f) => a0 + (a1 - a0) * f;
  const point = (a, rr) => [x + rr * Math.sin(a), y - rr * Math.cos(a)];
  if (g.red && !shine) {
    pen.strokeStyle = '#D4382A';
    pen.lineWidth = r * 0.12;
    pen.beginPath();
    pen.arc(x, y, r * 0.89, angle(g.red[0]) - PI / 2, angle(g.red[1]) - PI / 2);
    pen.stroke();
  }
  const count = g.full ? g.ticks : g.ticks + 1;
  for (let i = 0; i < count; i += 1) {
    const a = angle(i / g.ticks);
    const major = i % g.major === 0;
    const [ax, ay] = point(a, r * (major ? 0.74 : 0.84));
    const [bx, by] = point(a, r * 0.95);
    stroke(pen, ax, ay, bx, by, r * (major ? 0.065 : 0.03), ink);
  }
  const big = g.labels.length > 9 ? 0.24 : g.r < 0.025 ? 0.34 : 0.27;
  g.labels.forEach((label, i) => {
    const [lx, ly] = point(angle((i * g.major) / g.ticks), r * 0.52);
    say(pen, label, lx, ly, r * big, ink, { weight: 700 });
  });
  if (g.name) say(pen, g.name, x, y + r * (g.r < 0.025 ? 0.42 : 0.30), r * (g.r < 0.025 ? 0.3 : 0.2), ink, { weight: 700 });
}

// The panel (frames 24, 26, 28, 30, 34): plates round the two displays, the ball and the gauges.
const BLOCKS = [[0, 0, 0.96, 0.058, 1], [0, 0.058, 0.122, 0.358, 0], [0.122, 0.058, 0.358, 0.358, 1], [0.358, 0.058, 0.602, 0.358, 2], [0.602, 0.058, 0.838, 0.358, 1], [0.838, 0.058, 0.96, 0.358, 0], [0, 0.358, 0.96, 0.47, 2]];
function paintPanel(pen, w, h, shine) {
  const k = w / PANEL.w;
  const p = (m) => m * k;
  const ink = shine ? GLOW : INK;
  if (!shine) {
    pen.fillStyle = '#4C5158';
    pen.fillRect(0, 0, w, h);
    for (const [x0, y0, x1, y1, n] of BLOCKS) plate(pen, p(x0), p(y0), p(x1 - x0), p(y1 - y0), PLATE[n], p(0.0035));
    rivets(pen, p(0.012), p(0.004), w - p(0.012), p(0.004), p(0.022), p(0.0014));
    rivets(pen, p(0.012), h - p(0.004), w - p(0.012), h - p(0.004), p(0.022), p(0.0014));
    // The warning lamps' frame and the recess the home button stands in.
    pen.fillStyle = '#0D0E10';
    pen.fillRect(p(AT.strip[0] - STRIP.w / 2 - 0.004), p(AT.strip[1] - STRIP.h / 2 - 0.004), p(STRIP.w + 0.008), p(STRIP.h + 0.008));
    pen.fillRect(p(AT.home[0] - 0.026), p(AT.home[1] - 0.017), p(0.052), p(0.034));
  }
  // The displays' bezels and the words over their buttons.
  for (const [X, Y] of [AT.nav, AT.status]) {
    const [bw, bh] = SCREEN.rim.map(p);
    if (!shine) {
      pen.fillStyle = '#131416';
      pen.fillRect(p(X) - bw / 2, p(Y) - bh / 2, bw, bh);
      pen.fillStyle = '#050607';
      pen.fillRect(p(X - SCREEN.w / 2 - 0.003), p(Y - SCREEN.h / 2 - 0.003), p(SCREEN.w + 0.006), p(SCREEN.h + 0.006));
    }
    const marks = X < 0.5 ? ['ENG', 'FUEL', 'NAV', 'TEST'] : ['SESS', 'LIST', 'PAGE', 'BRT'];
    marks.forEach((word, i) => say(pen, word, p(X + (i - 1.5) * 0.042), p(Y + SCREEN.h / 2 + 0.0035), p(0.0042), ink, { weight: 700 }));
  }
  // The attitude ball's bezel and roll scale.
  const [bx, by] = [p(AT.ball[0]), p(AT.ball[1])];
  if (!shine) {
    disc(pen, bx, by, p(0.060), '#111214');
    disc(pen, bx, by, p(0.050), '#040405');
  }
  for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const a = (d * PI) / 180;
    const long = d % 30 === 0 ? 0.0075 : 0.0045;
    stroke(pen, bx + p(0.051) * Math.sin(a), by - p(0.051) * Math.cos(a), bx + p(0.051 + long) * Math.sin(a), by - p(0.051 + long) * Math.cos(a), p(0.0012), ink);
  }
  for (const g of Object.values(GAUGES)) dial(pen, p(g.at[0]), p(g.at[1]), p(g.r), g, shine);
  // The engine gauges' captions, the dimmer's, the switch rows' and the master's.
  for (const [word, Y] of [['RPM', 0.130], ['EGT', 0.215], ['FUEL', 0.300]]) say(pen, word, p(0.0625), p(Y - 0.0305), p(0.0075), ink, { weight: 700 });
  say(pen, 'PANEL', p(AT.dimmer[0]), p(0.027), p(0.0075), ink, { weight: 700 });
  say(pen, 'DIM', p(AT.dimmer[0] - 0.022), p(0.073), p(0.0058), ink, { weight: 700 });
  say(pen, 'BRT', p(AT.dimmer[0] + 0.022), p(0.073), p(0.0058), ink, { weight: 700 });
  say(pen, 'EXT LIGHTS', p(0.17), p(0.452), p(0.0075), ink, { weight: 700 });
  say(pen, 'ENGINES', p(0.79), p(0.452), p(0.0075), ink, { weight: 700 });
  if (!shine) {
    stroke(pen, p(0.04), p(0.4435), p(0.30), p(0.4435), p(0.0008), INK);
    stroke(pen, p(0.66), p(0.4435), p(0.92), p(0.4435), p(0.0008), INK);
    striped(pen, p(AT.master[0] - 0.032), p(AT.master[1] - 0.031), p(0.064), p(0.060), p(0.006));
    pen.fillStyle = '#2D3136';
    pen.fillRect(p(AT.master[0] - 0.026), p(AT.master[1] - 0.025), p(0.052), p(0.048));
  }
  say(pen, 'MASTER', p(AT.master[0]), p(0.022), p(0.0085), ink, { weight: 700 });
  say(pen, 'ON', p(AT.master[0] + 0.018), p(AT.master[1] - 0.016), p(0.0055), ink, { weight: 700 });
  say(pen, 'OFF', p(AT.master[0] + 0.018), p(AT.master[1] + 0.016), p(0.0055), ink, { weight: 700 });
  for (const s of SWITCHES) say(pen, s.word, p(s.X), p(s.Y - 0.024), p(0.0072), ink, { weight: 700, fit: p(0.054) });
  // Three small push buttons over the engine display, painted.
  ['TEST', 'RESET', 'DAY NT'].forEach((word, i) => {
    const X = AT.nav[0] - 0.06 + i * 0.06;
    if (!shine) {
      pen.fillStyle = '#16181B';
      pen.fillRect(p(X - 0.017), p(0.072), p(0.034), p(0.024));
      pen.fillStyle = '#3A3E44';
      pen.fillRect(p(X - 0.014), p(0.075), p(0.028), p(0.018));
    }
    say(pen, word, p(X), p(0.084), p(0.0062), ink, { weight: 700, fit: p(0.026) });
  });
  // The checklist placard at the panel's foot, behind the stick.
  if (!shine) {
    const [x0, y0, pw, ph] = [p(AT.placard[0] - 0.105), p(0.368), p(0.21), p(0.088)];
    pen.fillStyle = '#D9D5C6';
    pen.fillRect(x0, y0, pw, ph);
    pen.strokeStyle = '#1A1C20';
    pen.lineWidth = p(0.0012);
    pen.strokeRect(x0 + p(0.002), y0 + p(0.002), pw - p(0.004), ph - p(0.004));
    const rows = ['BEFORE FLIGHT', '1  MASTER  ON', '2  CANOPY  SHUT AND LOCKED', '3  HARNESS  FASTENED', '4  THROTTLES  FORWARD'];
    rows.forEach((row, i) => say(pen, row, x0 + p(0.008), y0 + ph * (0.14 + i * 0.18), p(i ? 0.0095 : 0.011), PAL.ink, { align: 'left', weight: i ? 600 : 800, fit: pw - p(0.016) }));
  }
}

// The left console (frames 26, 43): the gear lever, the trim wheel, the twin throttles in their
// quadrant and the canopy lever in its striped panel.
function paintLeft(pen, w, h, shine) {
  const k = w / CON.w;
  const p = (m) => m * k;
  const ink = shine ? GLOW : INK;
  if (!shine) {
    pen.fillStyle = '#4A5056';
    pen.fillRect(0, 0, w, h);
    for (const [y0, y1, n] of [[0, 0.16, 0], [0.16, 0.30, 2], [0.30, 0.58, 1], [0.58, CON.long, 0]]) plate(pen, p(0.004), p(y0 + 0.003), w - p(0.008), p(y1 - y0 - 0.006), PLATE[n], p(0.0032));
    pen.fillStyle = '#08090A';
    pen.fillRect(p(LEFT.gear[0] - 0.007), p(0.035), p(0.014), p(0.09));
    for (const dy of [-0.03, 0, 0.03]) disc(pen, p(LEFT.lamps[0]), p(LEFT.lamps[1] + dy), p(0.0095), '#141517');
    pen.fillStyle = '#08090A';
    pen.fillRect(p(LEFT.trim[0] - 0.016), p(0.19), p(0.032), p(0.08));
    for (let i = 0; i <= 8; i += 1) stroke(pen, p(0.158), p(0.198 + i * 0.008), p(i % 4 ? 0.166 : 0.172), p(0.198 + i * 0.008), p(0.0012), INK);
    disc(pen, p(0.19), p(0.535), p(0.011), '#16171A');
    disc(pen, p(0.19), p(0.535), p(0.006), '#3A3E44');
    striped(pen, p(0.03), p(0.60), p(0.17), p(0.16), p(0.009));
    pen.fillStyle = '#3B4046';
    pen.fillRect(p(0.039), p(0.609), p(0.152), p(0.142));
    pen.fillStyle = '#08090A';
    pen.fillRect(p(LEFT.canopy[0] - 0.007), p(0.63), p(0.014), p(0.07));
  }
  say(pen, 'GEAR', p(0.09), p(0.018), p(0.0105), ink, { weight: 800 });
  say(pen, 'DN', p(0.175), p(0.045), p(0.0085), ink, { weight: 700 });
  say(pen, 'UP', p(0.175), p(0.115), p(0.0085), ink, { weight: 700 });
  say(pen, 'TRIM', p(0.07), p(0.185), p(0.0105), ink, { weight: 800 });
  say(pen, 'NOSE DN', p(0.07), p(0.212), p(0.0075), ink, { weight: 700 });
  say(pen, 'NOSE UP', p(0.07), p(0.278), p(0.0075), ink, { weight: 700 });
  say(pen, 'L', p(0.085), p(0.318), p(0.0085), ink, { weight: 800 });
  say(pen, 'R', p(0.115), p(0.318), p(0.0085), ink, { weight: 800 });
  for (const [word, Y] of [['MAX', 0.345], ['MIL', 0.385], ['IDLE', 0.495], ['OFF', 0.540]]) say(pen, word, p(0.034), p(Y), p(0.0068), ink, { weight: 700, fit: p(0.05) });
  pen.save();
  pen.translate(p(0.19), p(0.44));
  pen.rotate(-PI / 2);
  say(pen, 'THROTTLE', 0, 0, p(0.0105), ink, { weight: 800 });
  pen.restore();
  say(pen, 'FRICT', p(0.19), p(0.555), p(0.0055), ink, { weight: 700 });
  say(pen, 'CLOSE', p(0.165), p(0.635), p(0.0075), ink, { weight: 700 });
  say(pen, 'OPEN', p(0.165), p(0.695), p(0.0075), ink, { weight: 700 });
  say(pen, 'CANOPY', p(0.115), p(0.722), p(0.0105), ink, { weight: 800 });
  say(pen, 'LOCK BEFORE FLIGHT', p(0.115), p(0.742), p(0.0058), ink, { weight: 700, fit: p(0.14) });
}

// The right console (frames 27, 43): the striped emergency handle, three guarded switches, the
// radio and a block of breakers.
function paintRight(pen, w, h, shine) {
  const k = w / CON.w;
  const p = (m) => m * k;
  const ink = shine ? GLOW : INK;
  if (!shine) {
    pen.fillStyle = '#4A5056';
    pen.fillRect(0, 0, w, h);
    for (const [y0, y1, n] of [[0, 0.17, 2], [0.17, 0.31, 0], [0.31, 0.53, 1], [0.53, CON.long, 2]]) plate(pen, p(0.004), p(y0 + 0.003), w - p(0.008), p(y1 - y0 - 0.006), PLATE[n], p(0.0032));
    striped(pen, p(RIGHT.emergency[0] - 0.05), p(RIGHT.emergency[1] - 0.045), p(0.10), p(0.09), p(0.008));
    pen.fillStyle = '#121315';
    pen.fillRect(p(RIGHT.emergency[0] - 0.042), p(RIGHT.emergency[1] - 0.037), p(0.084), p(0.074));
    for (const [X, Y] of RIGHT.guards) disc(pen, p(X), p(Y), p(0.0085), '#1A1B1E');
    pen.fillStyle = '#2E3237';
    pen.fillRect(p(0.012), p(0.318), w - p(0.024), p(0.205));
    pen.fillStyle = '#050607';
    pen.fillRect(p(RIGHT.radio[0] - 0.081), p(0.352), p(0.162), p(0.038));
    for (let j = 0; j < 4; j += 1) {
      for (let i = 0; i < 4; i += 1) disc(pen, p(RIGHT.breakers[0] + i * 0.05), p(RIGHT.breakers[1] + j * 0.045), p(0.0095), '#17181B');
    }
  }
  say(pen, 'EMER', p(0.045), p(0.06), p(0.0105), ink, { weight: 800 });
  say(pen, 'PULL', p(0.045), p(0.08), p(0.0085), ink, { weight: 700 });
  say(pen, 'GUARDED', p(0.115), p(0.185), p(0.0085), ink, { weight: 800 });
  ['EMER PWR', 'FIRE L', 'FIRE R'].forEach((word, i) => say(pen, word, p(RIGHT.guards[i][0]), p(0.278), p(0.0062), ink, { weight: 700, fit: p(0.056) }));
  say(pen, 'UHF COMM', p(RIGHT.radio[0]), p(0.337), p(0.0095), ink, { weight: 800 });
  say(pen, 'VOL', p(0.06), p(0.492), p(0.0072), ink, { weight: 700 });
  say(pen, 'CHAN', p(0.17), p(0.492), p(0.0072), ink, { weight: 700 });
  say(pen, 'CIRCUIT BREAKERS', p(RIGHT.radio[0]), p(0.55), p(0.0085), ink, { weight: 800, fit: p(0.2) });
  BREAKERS.forEach((word, n) => say(pen, word, p(RIGHT.breakers[0] + (n % 4) * 0.05), p(RIGHT.breakers[1] + Math.floor(n / 4) * 0.045 + 0.0175), p(0.0055), ink, { weight: 700, fit: p(0.046) }));
}

// The consoles' faces toward the seat: riveted plates, a loom of wiring along the foot, a stencil.
function paintSide(pen, w, h) {
  pen.fillStyle = '#545A61';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i += 1) plate(pen, (w / 3) * i + 2, 4, w / 3 - 4, h * 0.62, PLATE[i], 5);
  rivets(pen, 10, h * 0.7, w - 10, h * 0.7, 22, 2.2);
  pen.fillStyle = '#26292D';
  pen.fillRect(0, h * 0.76, w, h * 0.24);
  for (let i = 0; i < 3; i += 1) {
    pen.strokeStyle = ['#1B1C1E', '#3E3A34', '#2A2E33'][i];
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(0, h * (0.82 + i * 0.05));
    pen.bezierCurveTo(w * 0.3, h * (0.80 + i * 0.05), w * 0.7, h * (0.86 + i * 0.04), w, h * (0.83 + i * 0.05));
    pen.stroke();
  }
  for (let x = 40; x < w; x += 90) {
    pen.fillStyle = '#E8E4D8';
    pen.fillRect(x, h * 0.80, 6, h * 0.16);
  }
  pen.strokeStyle = INK;
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.38, h * 0.18, w * 0.24, h * 0.16);
  say(pen, 'NO STEP', w / 2, h * 0.26, h * 0.09, INK, { weight: 800, fit: w * 0.22 });
}

// The walls: riveted skin between frames, a stringer along the middle.
function paintWall(pen, w, h) {
  pen.fillStyle = '#5B6168';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i += 1) {
    const x = (w / 5) * i;
    pen.fillStyle = PLATE[i % 3];
    pen.fillRect(x + 3, 3, w / 5 - 6, h - 6);
    pen.fillStyle = '#41464C';
    pen.fillRect(x - 7, 0, 14, h);
    rivets(pen, x, 12, x, h - 12, 18, 2.2);
  }
  pen.fillStyle = 'rgba(0,0,0,0.18)';
  pen.fillRect(0, h * 0.46, w, 10);
  rivets(pen, 8, h * 0.46 + 5, w - 8, h * 0.46 + 5, 20, 2.2);
  pen.fillStyle = '#2E3237';
  pen.fillRect(0, h - 26, w, 26);
}

// The floor: the grey under the tread plate's relief (build), the heel mats in the footwell (at its top).
function paintFloor(pen, w, h) {
  pen.fillStyle = '#494E54';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#26282B';
  pen.fillRect(w * 0.12, h * 0.02, w * 0.30, h * 0.16);
  pen.fillRect(w * 0.58, h * 0.02, w * 0.30, h * 0.16);
  for (const y of [h * 0.2, h * 0.75]) rivets(pen, 8, y, w - 8, y, 18, 2);
}

// The bulkhead behind the seat: riveted plates and a red warning placard.
function paintAft(pen, w, h) {
  pen.fillStyle = '#585E65';
  pen.fillRect(0, 0, w, h);
  plate(pen, 4, 4, w / 2 - 6, h - 8, PLATE[0], 5);
  plate(pen, w / 2 + 2, 4, w / 2 - 6, h - 8, PLATE[1], 5);
  rivets(pen, 10, h * 0.5, w - 10, h * 0.5, 20, 2);
  pen.fillStyle = PAL.red;
  pen.fillRect(w * 0.70, h * 0.08, w * 0.24, h * 0.13);
  say(pen, 'DANGER', w * 0.82, h * 0.115, h * 0.045, '#F4F2EC', { weight: 800, fit: w * 0.22 });
  say(pen, 'CANOPY ACTUATOR', w * 0.82, h * 0.175, h * 0.03, '#F4F2EC', { weight: 700, fit: w * 0.22 });
  pen.strokeStyle = INK;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(w * 0.16, h * 0.20, h * 0.07, 0, TAU);
  pen.stroke();
  say(pen, 'O2', w * 0.16, h * 0.20, h * 0.06, INK, { weight: 800 });
}

// The footwell's end: a darker plate with lightening holes and the loom behind the pedals (28).
function paintWell(pen, w, h) {
  pen.fillStyle = '#3A3F45';
  pen.fillRect(0, 0, w, h);
  for (const x of [w * 0.2, w * 0.5, w * 0.8]) {
    disc(pen, x, h * 0.45, h * 0.18, '#25292D');
    disc(pen, x, h * 0.45, h * 0.15, '#15171A');
  }
  pen.strokeStyle = '#1B1C1E';
  pen.lineWidth = 8;
  pen.beginPath();
  pen.moveTo(0, h * 0.82);
  pen.bezierCurveTo(w * 0.3, h * 0.7, w * 0.6, h * 0.95, w, h * 0.78);
  pen.stroke();
  rivets(pen, 8, 10, w - 8, 10, 16, 2);
}

// The checklist card on the kneeboard (34).
function paintCard(pen, w, h) {
  pen.fillStyle = '#ECE8DA';
  pen.fillRect(0, 0, w, h);
  say(pen, `${REGISTRATION}  NORMAL PROCEDURES`, w / 2, h * 0.06, h * 0.045, PAL.ink, { weight: 800, fit: w * 0.92 });
  stroke(pen, w * 0.04, h * 0.1, w * 0.96, h * 0.1, 2, PAL.ink);
  const items = [['BEFORE START', null], ['Canopy', 'SHUT'], ['Lock', 'LOCKED'], ['Harness', 'FASTENED'], ['Master', 'ON'], ['START', null], ['Throttles', 'IDLE'], ['Engine gauges', 'RISING'], ['Warning lamps', 'OUT'], ['TAKE-OFF', null], ['Gear', 'DOWN'], ['Trim', 'SET T.O.'], ['Throttles', 'FORWARD'], ['After lift', 'GEAR UP']];
  items.forEach(([what, how], i) => {
    const y = h * (0.15 + i * 0.06);
    if (!how) {
      say(pen, what, w * 0.06, y, h * 0.034, PAL.red, { align: 'left', weight: 800 });
      return;
    }
    say(pen, what, w * 0.08, y, h * 0.03, PAL.ink, { align: 'left', weight: 600 });
    say(pen, how, w * 0.94, y, h * 0.03, PAL.ink, { align: 'right', weight: 700 });
    pen.fillStyle = 'rgba(26,28,32,0.4)';
    for (let x = w * 0.45; x < w * 0.62; x += 6) pen.fillRect(x, y, 2, 2);
  });
}

// A folded map sticking out of the wall pocket.
function paintMap(pen, w, h) {
  pen.fillStyle = '#D8D6B8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B7CFA5';
  pen.fillRect(0, h * 0.4, w * 0.6, h * 0.6);
  pen.strokeStyle = '#8D7B5A';
  pen.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    pen.beginPath();
    pen.ellipse(w * 0.35, h * 0.7, w * (0.08 + i * 0.05), h * (0.08 + i * 0.07), 0.3, 0, TAU);
    pen.stroke();
  }
  stroke(pen, w * 0.1, h * 0.85, w * 0.9, h * 0.2, 3, PAL.red);
  stroke(pen, w / 2, 0, w / 2, h, 1, 'rgba(0,0,0,0.25)');
}

// The standby compass's card in its window.
function paintCompass(pen, w, h, shine) {
  const ink = shine ? GLOW : INK;
  if (!shine) {
    pen.fillStyle = '#0B0C0D';
    pen.fillRect(0, 0, w, h);
  }
  ['33', 'N', '3', '6'].forEach((word, i) => say(pen, word, w * (0.14 + i * 0.24), h * 0.55, h * 0.36, ink, { weight: 800 }));
  stroke(pen, w / 2, h * 0.05, w / 2, h * 0.95, 3, shine ? GLOW : '#E8822A');
}

// The rear-view mirror on the hoop.
function paintMirror(pen, w, h) {
  const fill = pen.createLinearGradient(0, 0, w, h);
  fill.addColorStop(0, '#C9D2DA');
  fill.addColorStop(0.5, '#8E9AA6');
  fill.addColorStop(1, '#5D6670');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,255,255,0.35)';
  pen.beginPath();
  pen.moveTo(w * 0.2, 0);
  pen.lineTo(w * 0.32, 0);
  pen.lineTo(w * 0.18, h);
  pen.lineTo(w * 0.06, h);
  pen.fill();
}

const PAINTERS = {
  panel: paintPanel,
  left: paintLeft,
  right: paintRight,
  wall: paintWall,
  floor: paintFloor,
  aft: paintAft,
  side: paintSide,
  well: paintWell,
  hazard: (pen, w, h) => hazard(pen, w, h, h * 0.55),
  tag: streamer,
  card: paintCard,
  map: paintMap,
  compass: paintCompass,
  mirror: paintMirror,
};
const SHINES = new Set(['panel', 'left', 'right', 'compass']);

// The atlas's picture, or (shine) its glow: the backlit legends alone over black, at half size.
function atlas(shine) {
  const scale = shine ? 0.5 : 1;
  const size = ATLAS * scale;
  return canvasTex(size, size, (pen) => {
    pen.fillStyle = shine ? '#000000' : PAL.cockpit;
    pen.fillRect(0, 0, size, size);
    pen.scale(scale, scale);
    for (const [name, [x, y, w, h]] of Object.entries(AREA)) {
      if (shine && !SHINES.has(name)) continue;
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      PAINTERS[name](pen, w, h, shine);
      pen.restore();
    }
  });
}

///////////////
// The live faces: the displays, the warning lamps, the radio's window and the HUD
///////////////

const PHASE = { docked: 'ON BERTH', lift: 'LIFT', jump: 'BURN', drop: 'ARRIVING', land: 'LANDING', orbit: 'IN ORBIT', vortex: 'BURN' };
const HUE = { blocked: '#FF6A3D', done: '#7CFFB2', unknown: '#FFC040', working: '#8AD8FF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHOSPHOR = '#8FE8FF';
const HUD = '#7DFFB0';

// A screen w by h metres with its own canvas, ppm pixels a metre, facing +z.
function display(w, h, ppm, name = '', o = {}) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false, transparent: !!o.additive, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !o.additive });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.name = name;
  return { mesh, texture, shown: '' };
}
// Paint a screen again when what it shows has changed.
function repaint(item, key, paint, view) {
  if (!item || item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// A dark screen: black glass with a faint sheen across it, never a flat hole in the panel.
function sheen(pen, w, h) {
  pen.fillStyle = '#050708';
  pen.fillRect(0, 0, w, h);
  const fill = pen.createLinearGradient(0, 0, w, h);
  fill.addColorStop(0, 'rgba(150,170,190,0.16)');
  fill.addColorStop(0.45, 'rgba(150,170,190,0.04)');
  fill.addColorStop(1, 'rgba(150,170,190,0.0)');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
}
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.20)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}
// A display's title bar: its name at the left and the ship's phase at the right.
function title(pen, w, u, words, phase) {
  pen.fillStyle = '#03090C';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = 'rgba(143,232,255,0.14)';
  pen.fillRect(0, 0, w, 52 * u);
  text(pen, words, 16 * u, 37 * u, { font: `700 ${Math.round(31 * u)}px ${FACE}`, color: PHOSPHOR, track: `${Math.round(3 * u)}px` });
  text(pen, PHASE[phase] ?? 'ON BERTH', w - 16 * u, 37 * u, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: '#D6F6FF', align: 'right', track: `${Math.round(2 * u)}px` });
}

// The right display: the space's sessions, each with its state, or how to start a space.
function drawStatus(pen, w, h, view) {
  if (view.dark) {
    sheen(pen, w, h);
    return;
  }
  const u = w / 512;
  title(pen, w, u, 'SESSIONS', view.phase);
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.55, { font: fitFont(pen, words, w * 0.9, Math.round(40 * u), FACE, 700, 1), color: '#EAFBFF', align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.55, { font: `700 ${Math.round(38 * u)}px ${FACE}`, color: PHOSPHOR, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 64 * u) / most;
    shown.forEach((entry, i) => {
      const y = 60 * u + slot * (i + 0.64);
      const hue = HUE[entry.status] ?? HUE.unknown;
      disc(pen, 26 * u, y - 9 * u, 8 * u, hue);
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(22 * u)}px ${FACE}`;
      const room = w - 64 * u - pen.measureText(word).width - 22 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 44 * u, y, { font: fitFont(pen, name, room, Math.round(28 * u), FACE, 700, 0), color: '#EAFBFF' });
      text(pen, word, w - 16 * u, y, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 44 * u, 60 * u + slot * (most - 0.36), { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: PHOSPHOR, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The left display: both engines' thrust as bars, the Wasp from above with its canopy, gear and
// burning nozzles, and the trim, fuel and battery along its foot.
function drawEngines(pen, w, h, view) {
  if (view.dark) {
    sheen(pen, w, h);
    return;
  }
  const u = w / 512;
  title(pen, w, u, 'ENGINES', view.phase);
  const base = h - 70 * u;
  const tall = h - 150 * u;
  ['L', 'R'].forEach((side, i) => {
    const x = (40 + i * 70) * u;
    const v = view.thrust[i];
    pen.strokeStyle = '#4C7A88';
    pen.lineWidth = 2 * u;
    pen.strokeRect(x, base - tall, 44 * u, tall);
    pen.fillStyle = v > 0.9 ? '#FFC040' : '#7CFFB2';
    pen.fillRect(x + 4 * u, base - (tall - 8 * u) * v - 4 * u, 36 * u, (tall - 8 * u) * v);
    text(pen, `${Math.round(v * 100)}`, x + 22 * u, base - tall - 10 * u, { font: `700 ${Math.round(22 * u)}px ${FACE}`, color: '#EAFBFF', align: 'center' });
    text(pen, side, x + 22 * u, base + 26 * u, { font: `700 ${Math.round(22 * u)}px ${FACE}`, color: PHOSPHOR, align: 'center' });
  });
  // The Wasp from above, nose up: the pod and boom, the beam, the nacelles, the canopy, the gear.
  const cx = 350 * u;
  const cy = h * 0.52;
  const s = 30 * u;
  pen.strokeStyle = '#BFEFFF';
  pen.lineWidth = 2.5 * u;
  pen.beginPath();
  pen.ellipse(cx, cy - 0.4 * s, 0.62 * s, 2.6 * s, 0, 0, TAU);
  pen.stroke();
  stroke(pen, cx, cy + 2.2 * s, cx, cy + 4.6 * s, 3 * u, '#BFEFFF');
  stroke(pen, cx - 0.8 * s, cy + 4.4 * s, cx + 0.8 * s, cy + 4.4 * s, 2.5 * u, '#BFEFFF');
  for (const side of [-1, 1]) {
    stroke(pen, cx + side * 0.6 * s, cy + 0.4 * s, cx + side * 3.0 * s, cy - 0.2 * s, 5 * u, '#BFEFFF');
    pen.strokeStyle = '#BFEFFF';
    pen.lineWidth = 2.5 * u;
    pen.strokeRect(cx + side * 3.4 * s - 0.34 * s, cy - 2.0 * s, 0.68 * s, 2.9 * s);
    if (view.burn > 0.04) {
      pen.fillStyle = `rgba(140,220,255,${0.3 + 0.7 * view.burn})`;
      pen.beginPath();
      pen.moveTo(cx + side * 3.4 * s - 0.25 * s, cy + 0.9 * s);
      pen.lineTo(cx + side * 3.4 * s + 0.25 * s, cy + 0.9 * s);
      pen.lineTo(cx + side * 3.4 * s, cy + (1.2 + 2.2 * view.burn) * s);
      pen.fill();
    }
  }
  pen.strokeStyle = view.open ? '#FFC040' : view.locked ? '#7CFFB2' : '#FFE08A';
  pen.lineWidth = 3 * u;
  pen.beginPath();
  pen.ellipse(cx, cy - 1.0 * s, 0.4 * s, 0.9 * s, 0, 0, TAU);
  pen.stroke();
  const tone = view.gear === 'down' ? '#7CFFB2' : view.gear === 'moving' ? '#FF6A3D' : null;
  if (tone) {
    for (const [gx, gy] of [[0, -2.1], [-3.4, 0.2], [3.4, 0.2]]) {
      pen.fillStyle = tone;
      pen.fillRect(cx + gx * s - 5 * u, cy + gy * s - 5 * u, 10 * u, 10 * u);
    }
  }
  const trim = `${view.trim > 0 ? '+' : ''}${view.trim.toFixed(1)}`;
  const foot = `TRIM ${trim}   FUEL ${Math.round(view.fuel * 100)}%   BATT 28.${view.batt}V`;
  text(pen, foot, w / 2, h - 18 * u, { font: fitFont(pen, foot, w * 0.92, Math.round(22 * u), FACE, 600, 1), color: PHOSPHOR, align: 'center' });
  scan(pen, w, h);
}

// The warning lamps either side of the WASP 01 placard: dark lenses with their words, lit amber,
// green or red with the master.
const TONES = { off: ['#1B1A18', '#5E5A52'], amber: ['#FFB020', '#2A1800'], green: ['#3DFF8E', '#002A12'], red: ['#FF3A2A', '#2A0500'] };
function drawLamps(pen, w, h, view) {
  pen.fillStyle = '#0D0E10';
  pen.fillRect(0, 0, w, h);
  const plateW = w * (0.11 / STRIP.w);
  const side = (w - plateW) / 2;
  const gap = w * 0.006;
  const each = (side - 3 * gap) / 4;
  view.lamps.forEach(([word, tone], i) => {
    const x = i < 4 ? i * (each + gap) : side + plateW + (i - 4) * (each + gap);
    const [fill, ink] = TONES[tone] ?? TONES.off;
    pen.fillStyle = fill;
    pen.fillRect(x + 2, 3, each - 4, h - 6);
    if (tone !== 'off') {
      pen.fillStyle = 'rgba(255,255,255,0.18)';
      pen.fillRect(x + 2, 3, each - 4, (h - 6) * 0.35);
    }
    say(pen, word, x + each / 2, h * 0.54, h * 0.46, ink, { weight: 800, fit: each - 10 });
  });
  pen.fillStyle = '#B9BCBE';
  pen.fillRect(side + 4, 2, plateW - 8, h - 4);
  pen.strokeStyle = '#6E7276';
  pen.lineWidth = 2;
  pen.strokeRect(side + 6, 4, plateW - 12, h - 8);
  say(pen, REGISTRATION, side + plateW / 2, h * 0.55, h * 0.58, '#16181B', { weight: 800, fit: plateW - 24 });
}

// The radio's window: the channel and its frequency, amber, with the master.
function drawRadio(pen, w, h, view) {
  pen.fillStyle = '#060504';
  pen.fillRect(0, 0, w, h);
  if (view.dark) return;
  const [name, freq] = CHANNELS[view.channel] ?? CHANNELS[0];
  say(pen, name, w * 0.04, h * 0.52, h * 0.36, '#FFB547', { align: 'left', weight: 700, fit: w * 0.34 });
  say(pen, freq, w * 0.96, h * 0.54, h * 0.72, '#FFC86A', { align: 'right', weight: 700, fit: w * 0.56 });
}

// The HUD's symbology, green on the combiner glass: the aircraft mark, the horizon and its ladder
// turned with the ball, speed and height in their boxes, the heading along the top.
function drawHud(pen, w, h, view) {
  pen.clearRect(0, 0, w, h);
  const line = Math.max(2, w * 0.008);
  const cx = w / 2;
  const cy = h * 0.52;
  pen.save();
  pen.translate(cx, cy);
  pen.rotate(-view.roll);
  const shift = view.pitch * h * 2.2;
  for (const d of [-2, -1, 0, 1, 2]) {
    const y = shift - d * h * 0.18;
    const half = d ? w * 0.18 : w * 0.42;
    stroke(pen, -half, y, -w * 0.07, y, line, HUD);
    stroke(pen, w * 0.07, y, half, y, line, HUD);
  }
  pen.restore();
  pen.strokeStyle = HUD;
  pen.lineWidth = line;
  pen.beginPath();
  pen.moveTo(cx - w * 0.09, cy);
  pen.lineTo(cx - w * 0.04, cy);
  pen.lineTo(cx, cy + h * 0.04);
  pen.lineTo(cx + w * 0.04, cy);
  pen.lineTo(cx + w * 0.09, cy);
  pen.stroke();
  pen.strokeRect(w * 0.03, cy - h * 0.06, w * 0.2, h * 0.12);
  pen.strokeRect(w * 0.77, cy - h * 0.06, w * 0.2, h * 0.12);
  say(pen, `${Math.round(view.speed * 320)}`, w * 0.13, cy + h * 0.005, h * 0.08, HUD, { weight: 700 });
  say(pen, `${Math.round(view.alt) % 10000}`, w * 0.87, cy + h * 0.005, h * 0.08, HUD, { weight: 700, fit: w * 0.18 });
  const hdg = Math.round(view.heading * 36) % 36;
  say(pen, String(hdg).padStart(2, '0'), cx, h * 0.08, h * 0.08, HUD, { weight: 700 });
  stroke(pen, cx, h * 0.13, cx, h * 0.17, line, HUD);
}

// The attitude ball's skin: grey sky over a dark ground, the horizon and the pitch ladder, its
// middle (u 0.25) facing the pilot.
function paintBall(pen, w, h) {
  pen.fillStyle = '#8D969F';
  pen.fillRect(0, 0, w, h / 2);
  pen.fillStyle = '#2C2622';
  pen.fillRect(0, h / 2, w, h / 2);
  pen.fillStyle = '#F2F0E8';
  pen.fillRect(0, h / 2 - 2, w, 4);
  for (const middle of [0.25, 0.75]) {
    for (const d of [-60, -45, -30, -20, -10, -5, 5, 10, 20, 30, 45, 60]) {
      const y = h / 2 - (d / 180) * h;
      const half = (Math.abs(d) % 10 ? 0.025 : 0.05) * w;
      const ink = d > 0 ? '#1A1C20' : '#F2F0E8';
      stroke(pen, middle * w - half, y, middle * w + half, y, 2, ink);
      if (!(Math.abs(d) % 10)) {
        say(pen, String(Math.abs(d)), middle * w - half - 12, y, 13, ink, { weight: 700 });
        say(pen, String(Math.abs(d)), middle * w + half + 12, y, 13, ink, { weight: 700 });
      }
    }
  }
}

// The home button's cap: HOME on a dark lens.
function paintHome(pen, w, h) {
  pen.fillStyle = '#0C1410';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3B4A40';
  pen.lineWidth = 4;
  pen.strokeRect(3, 3, w - 6, h - 6);
  say(pen, 'HOME', w / 2, h * 0.54, h * 0.5, '#E6FFF0', { weight: 800, fit: w * 0.8 });
}

// The netting on the bulkhead behind the seat: a diamond mesh, holes cut out by its alpha.
function paintNet(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = -h; i < w + h; i += 32) {
    stroke(pen, i, 0, i + h, h, 5, '#2C3027');
    stroke(pen, i, h, i + h, 0, 5, '#2C3027');
  }
  pen.fillStyle = '#1C1E1A';
  pen.fillRect(0, 0, w, 14);
}

///////////////
// build
///////////////

const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
// A box that is pointed at, unseen.
function pick(parent, w, h, d, p = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
  mesh.position.set(...p);
  parent.add(mesh);
  return mesh;
}
// A named group placed by a matrix, for a control or a moving part.
function part(parent, name, matrix) {
  const group = new THREE.Group();
  group.name = name;
  group.applyMatrix4(matrix);
  parent.add(group);
  return group;
}
// A group inside another, its parts gathered from a pile.
function moving(parent, fill) {
  const group = new THREE.Group();
  parent.add(group);
  const lot = pile();
  fill(lot.add);
  lot.into(group);
  return group;
}

export function build({ zones, scene }) {
  const zone = zones.cockpit;

  // ---- the window, the air and the two lamps ----
  const envelope = new THREE.Mesh(new THREE.IcosahedronGeometry(ENVELOPE.r, ENVELOPE.detail), basic('#000000'));
  envelope.position.set(...ENVELOPE.at);
  envelope.userData.outside = 'window';
  zone.add(envelope);
  scene.add(new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power));
  const lamp = new THREE.PointLight(LAMP.color, LAMP.power, LAMP.reach, LAMP.decay);
  lamp.position.set(...LAMP.at);
  zone.add(lamp);
  const flood = new THREE.PointLight(FLOOD.color, 0, FLOOD.reach, FLOOD.decay);
  flood.position.set(...FLOOD.at);
  zone.add(flood);

  // ---- materials ----
  // The painted faces share one picture: the backlit ones, the lining and the consoles' sides, and
  // the floor, each with a finish of its own.
  const finish = finishes();
  const ink = (hex, on = finish.enamel) => ({ ink: new THREE.Color(hex), on });
  const map = atlas(false);
  const painted = (look, how) => wear(new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.1, ...look }), how);
  const face = painted({ emissiveMap: atlas(true), emissive: '#FFFFFF', emissiveIntensity: 0 }, { ...ENAMEL, setScale: 0.3, setStrength: [0.8, 2.4, 1.6], mirror: 0.25 });
  const lining = painted({}, { ...ENAMEL, setScale: 0.4, grime: 0.35, chips: 0.008, mirror: 0.25 });
  const tread = painted({ roughness: 0.7 }, { ...KEPT, set: 'plate', setScale: 0.3, setStrength: [0.5, 1.8, 1], grime: 0.4 });
  const M = {
    black: ink(PAL.black),
    dark: ink(PAL.dark),
    grey: ink('#626870'),
    metal: ink(PAL.metal, finish.metal),
    rubber: ink(PAL.rubber, finish.rubber),
    red: ink(PAL.red),
    fabric: ink('#474B42', finish.cloth),
    pad: ink('#7C2B23', finish.hide),
    shield: ink(PAL.black, finish.hide),
    webbing: ink('#6F8695', finish.webbing),
    hose: ink('#5A6851', finish.rubber),
    white: ink('#DAD8CF'),
    orange: ink('#FF9A2E'),
  };
  const all = pile();
  const add = all.add;

  // ---- the tub's shell, drawn only from the seat's side ----
  const square = (name) => SQUARE.map(([fx, fy]) => uvAt(uvOf(name), fx, fy));
  add(face4([[WALL, FLOOR, AFT], [-WALL, FLOOR, AFT], [-WALL, FLOOR, FORE], [WALL, FLOOR, FORE]], square('floor'), [0, 1, 0]), tread);
  const wallUV = uvOf('wall');
  for (const side of [1, -1]) {
    const x = side * WALL;
    const u = (z) => (side > 0 ? (z - AFT) / (FORE - AFT) : (FORE - z) / (FORE - AFT));
    const v = (y) => (y - FLOOR) / (TOPS - FLOOR);
    for (let i = 0; i < STATIONS.length - 1; i += 1) {
      const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
      const [t0, t1] = [sillAt(z0), sillAt(z1)];
      add(face4([[x, FLOOR, z0], [x, FLOOR, z1], [x, t1, z1], [x, t0, z0]], [uvAt(wallUV, u(z0), 0), uvAt(wallUV, u(z1), 0), uvAt(wallUV, u(z1), v(t1)), uvAt(wallUV, u(z0), v(t0))], [-side, 0, 0]), lining);
      // The sill's ledge over the wall, out to the canopy's rail.
      const [o0, o1] = [Math.max(WALL + 0.035, bubbleAt(z0).hw + 0.035), Math.max(WALL + 0.035, bubbleAt(z1).hw + 0.035)];
      add(face4([[x, t0, z0], [x, t1, z1], [side * o1, t1, z1], [side * o0, t0, z0]], SQUARE, [0, 1, 0]), M.dark);
    }
    add(tubeG(STATIONS.map((z) => [x - side * 0.004, sillAt(z) - 0.004, z]), 0.011, 8, 20), M.rubber);
    // The lining's frames and the stringer between them, pressed out of the skin, a row of rivets on each.
    const mid = TOPS - 0.46 * (TOPS - FLOOR) - 0.008;
    const stud = (y, z) => add(new THREE.SphereGeometry(0.0042, 6, 2, 0, TAU, 0, PI / 2).scale(1, 0.6, 1).rotateZ(side * PI / 2), M.metal, at([x - side * 0.006, y, z]));
    for (const z of [0.2, 0.55, 0.9, 1.25]) {
      const top = sillAt(z) - 0.014;
      add(easedBox(0.012, top - CONSOLE.y + 0.02, 0.030, 0.005), M.grey, at([x, (top + CONSOLE.y - 0.02) / 2, z]));
      for (let y = CONSOLE.y + 0.025; y < top - 0.01; y += 0.045) if (Math.abs(y - mid) > 0.02) stud(y, z);
    }
    add(easedBox(0.010, 0.026, FORE - AFT, 0.004), M.grey, at([x, mid, (AFT + FORE) / 2]));
    for (let z = AFT + 0.03; z < 1.3; z += 0.05) if ([0.2, 0.55, 0.9, 1.25].every((rib) => Math.abs(rib - z) > 0.024)) stud(mid, z);
  }
  // The bulkhead behind the seat, the turtle deck over it to the hinge, and the footwell's end.
  add(face4([[-WALL, FLOOR, AFT], [WALL, FLOOR, AFT], [WALL, SHELF, AFT], [-WALL, SHELF, AFT]], square('aft'), [0, 0, 1]), lining);
  const deck = bubbleAt(AFT).hw;
  add(face4([[-deck, SHELF, AFT], [deck, SHELF, AFT], [0.40, HINGE[1] - 0.01, HINGE[2] + 0.01], [-0.40, HINGE[1] - 0.01, HINGE[2] + 0.01]], SQUARE, [0, 1, 1]), M.grey);
  for (const s of [-1, 1]) add(cylG(0.022, 0.022, 0.06, 10).rotateZ(PI / 2), M.metal, at([s * 0.33, HINGE[1] - 0.02, HINGE[2] + 0.05]));
  const wellUV = uvOf('well');
  add(face4([[WALL, FLOOR, FORE], [-WALL, FLOOR, FORE], [-WALL, WELL, FORE], [WALL, WELL, FORE]], square('well'), [0, 0, -1]), lining);

  // ---- the panel: its face, its frame, the displays' bezels and the gauges' rims ----
  add(sheet(PANEL.w, PANEL.h, uvOf('panel')), face, onPanel(PANEL.w / 2, PANEL.h / 2));
  for (const [w, h, X, Y] of [[0.014, PANEL.h, 0.007, PANEL.h / 2], [0.014, PANEL.h, PANEL.w - 0.007, PANEL.h / 2], [PANEL.w, 0.014, PANEL.w / 2, PANEL.h - 0.007]]) add(boxG(w, h, 0.02), M.black, onPanel(X, Y, 0.004));
  const [rw, rh] = SCREEN.rim;
  const bandH = (rh - SCREEN.h) / 2;
  const bandW = (rw - SCREEN.w) / 2;
  for (const [X, Y] of [AT.nav, AT.status]) {
    add(bezelG(rw, rh, SCREEN.w, SCREEN.h, 0.008), M.black, onPanel(X, Y));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) add(boxG(0.013, 0.0075, 0.005), M.grey, onPanel(X + (i - 1.5) * 0.042, Y + s * (SCREEN.h / 2 + bandH / 2), 0.0095));
      for (let i = 0; i < 3; i += 1) add(boxG(0.0075, 0.013, 0.005), M.grey, onPanel(X + s * (SCREEN.w / 2 + bandW / 2), Y + (i - 1) * 0.042, 0.0095));
    }
  }
  for (const g of Object.values(GAUGES)) add(ringG(g.r * 1.01, g.r * 1.2, 0.008), M.black, onPanel(...g.at));
  add(ringG(0.0595, 0.0645, 0.012, 48), M.black, onPanel(...AT.ball));
  add(bezelG(STRIP.w + 0.010, STRIP.h + 0.010, STRIP.w, STRIP.h, 0.006), M.black, onPanel(...AT.strip));
  // The ball's miniature aircraft, in front of it.
  add(boxG(0.05, 0.0035, 0.003), M.orange, onPanel(AT.ball[0], AT.ball[1] + 0.004, 0.031));
  add(boxG(0.006, 0.006, 0.003), M.orange, onPanel(AT.ball[0], AT.ball[1], 0.031));
  // The switch row along the foot: a nut and a bat each, some up, some down.
  for (const s of SWITCHES) {
    add(knobG(0.0058, 0.0058, 0.004, 6), M.metal, onPanel(s.X, s.Y, 0));
    add(cylG(0.0021, 0.0033, 0.022, 6).translate(0, 0.011, 0).rotateX(PI / 2 + (s.up ? -0.38 : 0.38)), M.metal, onPanel(s.X, s.Y, 0.004));
  }

  // The attitude ball, sunk into its bezel, turned by idle.
  const ballTexture = canvasTex(512, 256, paintBall);
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTexture, emissiveMap: ballTexture, emissive: '#FFFFFF', emissiveIntensity: 0, roughness: 0.4, metalness: 0.1 });
  const ballMount = part(zone, '', onPanel(AT.ball[0], AT.ball[1], -BALL.sunk));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 28, 16), ballMat);
  ballMount.add(ball);

  // The two displays, the warning lamps, and the needles.
  const status = display(SCREEN.w, SCREEN.h, 2700, 'wasp-screen');
  status.mesh.applyMatrix4(onPanel(...AT.status, 0.002));
  const engines = display(SCREEN.w, SCREEN.h, 2700);
  engines.mesh.applyMatrix4(onPanel(...AT.nav, 0.002));
  const strip = display(STRIP.w, STRIP.h, 2000);
  strip.mesh.applyMatrix4(onPanel(...AT.strip, 0.0015));
  for (const item of [status, engines, strip]) zone.add(item.mesh);
  const needleMat = std('#F1EEE4', { rough: 0.5, flat: false });
  needleMat.emissive.set('#F1EEE4');
  needleMat.emissiveIntensity = 0;
  const needles = needleMesh(needleMat);
  zone.add(needles.mesh);

  // The dimmer for the panel lights, the master switch under its guard, and the home button.
  const dimmer = part(zone, 'wasp-panel-lights', onPanel(...AT.dimmer, 0));
  const dimKnob = moving(dimmer, (put) => {
    put(knobG(0.0115, 0.0125, 0.014, 12), M.black);
    put(boxG(0.0022, 0.009, 0.0016), M.white, at([0, 0.0045, 0.0142]));
  });
  dimKnob.rotation.z = 1.1;
  pick(dimmer, 0.04, 0.04, 0.03, [0, 0, 0.012]);
  const master = part(zone, 'wasp-master', onPanel(...AT.master, 0));
  add(knobG(0.0075, 0.0075, 0.005, 8), M.metal, onPanel(...AT.master, 0));
  const masterBat = moving(master, (put) => put(cylG(0.0028, 0.0042, 0.026, 8).translate(0, 0.013, 0).rotateX(PI / 2), M.metal));
  masterBat.position.z = 0.005;
  const masterGuard = moving(master, (put) => {
    put(boxG(0.028, 0.042, 0.003), M.red, at([0, -0.022, 0.034]));
    put(boxG(0.003, 0.042, 0.032), M.red, at([0.0125, -0.022, 0.018]));
    put(boxG(0.003, 0.042, 0.032), M.red, at([-0.0125, -0.022, 0.018]));
  });
  masterGuard.position.set(0, 0.022, 0.002);
  pick(master, 0.05, 0.05, 0.04, [0, 0, 0.02]);
  const home = part(zone, 'wasp-home', onPanel(...AT.home, 0));
  const homeCap = moving(home, (put) => put(boxG(0.046, 0.028, 0.008, 0.0028, 2), M.black));
  homeCap.position.z = 0.004;
  const homeFace = new THREE.MeshBasicMaterial({ map: canvasTex(176, 104, paintHome), toneMapped: false, fog: false, color: '#5A5A5A' });
  const homeLens = new THREE.Mesh(new THREE.PlaneGeometry(0.040, 0.022), homeFace);
  homeLens.position.z = 0.0042;
  homeCap.add(homeLens);
  pick(home, 0.05, 0.034, 0.02, [0, 0, 0.008]);

  // ---- the glare shield's hood, the HUD, the standby compass and the grab handle ----
  const H = HOOD;
  const topZ = PC.z + (PANEL.h / 2) * PT.z;
  const brow = outlined([[H.back, H.lip, 0.016], [H.back, H.lip - H.deep, 0.012], [topZ + 0.01, TUB.top - 0.004, 0.004], [H.front, H.low, 0.004]]);
  add(moulded(brow, H.half * 2, 0.008).rotateY(-PI / 2), M.shield, at([H.half, 0, 0]));
  add(cylG(0.011, 0.011, H.half * 2, 8, true).rotateZ(PI / 2), M.rubber, at([0, H.lip - 0.004, H.back - 0.004]));
  const hudZ = 1.25;
  const hudY = hoodAt(hudZ);
  const hudTurn = (p) => at(p, -0.25, PI);
  add(boxG(0.13, 0.02, 0.08, 0.006, 2), M.black, at([0, hudY + 0.008, hudZ + 0.03]));
  for (const s of [-1, 1]) add(boxG(0.005, 0.125, 0.005), M.dark, at([s * 0.067, hudY + 0.085, hudZ], 0.12));
  add(boxG(0.139, 0.005, 0.005), M.dark, at([0, hudY + 0.148, hudZ - 0.008]));
  const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.134, 0.112), new THREE.MeshBasicMaterial({ color: '#B8F0D0', transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false }));
  hudGlass.applyMatrix4(hudTurn([0, hudY + 0.095, hudZ - 0.004]));
  hudGlass.renderOrder = 2;
  zone.add(hudGlass);
  const hud = display(0.13, 0.108, 1900, '', { additive: true });
  hud.mesh.applyMatrix4(hudTurn([0, hudY + 0.095, hudZ - 0.006]));
  hud.mesh.renderOrder = 3;
  hud.mesh.visible = false;
  zone.add(hud.mesh);
  const compassZ = 1.30;
  const compassY = hoodAt(compassZ) + 0.024;
  add(boxG(0.062, 0.045, 0.05, 0.007, 2), M.black, at([-0.34, compassY, compassZ]));
  add(boxG(0.02, 0.012, 0.03), M.metal, at([-0.34, compassY - 0.026, compassZ + 0.01]));
  add(sheet(0.046, 0.028, uvOf('compass')), face, at([-0.34, compassY + 0.002, compassZ - 0.0256], 0, PI));
  const grabZ = [1.20, 1.36];
  for (const z of grabZ) add(boxG(0.012, 0.038, 0.012), M.dark, at([0.36, hoodAt(z) + 0.018, z]));
  add(barG([0.36, hoodAt(grabZ[0]) + 0.036, grabZ[0]], [0.36, hoodAt(grabZ[1]) + 0.036, grabZ[1]], 0.014, 0.014), M.dark);

  // ---- the consoles: tops, faces toward the seat, ends ----
  const sideUV = uvOf('side');
  for (const side of [1, -1]) {
    const inner = side * CONSOLE.inner;
    const outer = side * WALL;
    const [z0, z1] = CONSOLE.z;
    add(sheet(CON.w, CON.long, uvOf(side > 0 ? 'left' : 'right')), face, onConsole(side, CON.w / 2, CON.long / 2));
    const u = (z) => (side > 0 ? (z - z0) / CON.long : (z1 - z) / CON.long);
    add(face4([[inner, FLOOR, z0], [inner, FLOOR, z1], [inner, CONSOLE.y, z1], [inner, CONSOLE.y, z0]], [uvAt(sideUV, u(z0), 0), uvAt(sideUV, u(z1), 0), uvAt(sideUV, u(z1), 1), uvAt(sideUV, u(z0), 1)], [-side, 0, 0]), lining);
    add(face4([[inner, FLOOR, z1], [outer, FLOOR, z1], [outer, CONSOLE.y, z1], [inner, CONSOLE.y, z1]], SQUARE.map(([fx, fy]) => uvAt(wellUV, fx * 0.3, fy)), [0, 0, 1]), lining);
    add(face4([[inner, FLOOR, z0], [outer, FLOOR, z0], [outer, CONSOLE.y, z0], [inner, CONSOLE.y, z0]], SQUARE, [0, 0, -1]), M.grey);
    add(boxG(0.012, 0.012, CON.long), M.black, at([inner, CONSOLE.y - 0.004, CON.z]));
  }

  // The left console: the throttle quadrant and the twin throttles, the canopy lever, the gear lever
  // and its lamps, the trim wheel.
  add(boxG(0.075, 0.22, 0.04, 0.008, 2), M.black, onConsole(1, LEFT.throttles[0], LEFT.throttles[1], 0.02));
  for (const s of [-1, 1]) add(boxG(0.006, 0.19, 0.002), M.dark, onConsole(1, LEFT.throttles[0] + s * 0.015, LEFT.throttles[1], 0.0405));
  const throttles = part(zone, 'wasp-throttles', onConsole(1, ...LEFT.throttles, 0.04));
  const levers = [-1, 1].map((s) => {
    const lever = moving(throttles, (put) => {
      put(boxG(0.007, 0.012, 0.10).translate(0, 0, 0.05), M.metal);
      put(new THREE.CapsuleGeometry(0.0135, 0.024, 5, 16).rotateZ(PI / 2), M.black, at([s * 0.008, 0, 0.106]));
      if (s > 0) put(knobG(0.004, 0.004, 0.005, 6), M.red, at([0.025, 0, 0.106], 0, PI / 2));
    });
    lever.position.x = s * 0.015;
    return lever;
  });
  pick(throttles, 0.08, 0.10, 0.14, [0, 0, 0.07]);
  add(boxG(0.03, 0.05, 0.006), M.dark, onConsole(1, LEFT.canopy[0], LEFT.canopy[1], 0.003));
  const canopyLever = part(zone, 'wasp-canopy-lever', onConsole(1, ...LEFT.canopy, 0.006));
  const canopyArm = moving(canopyLever, (put) => {
    put(boxG(0.008, 0.008, 0.10).translate(0, 0, 0.05), M.metal);
    put(remap(wrapped(boxG(0.05, 0.016, 0.018, 0.005, 2)), uvOf('hazard')), face, at([0, 0, 0.104]));
  });
  pick(canopyLever, 0.07, 0.08, 0.13, [0, 0, 0.065]);
  const gearKnob = wear(std('#E2DED2', { rough: 0.4, flat: false }), ENAMEL);
  gearKnob.emissive.set('#FF2A1A');
  gearKnob.emissiveIntensity = 0;
  const gear = part(zone, 'wasp-gear', onConsole(1, ...LEFT.gear, 0.002));
  const gearArm = moving(gear, (put) => {
    put(boxG(0.009, 0.009, 0.085).translate(0, 0, 0.0425), M.metal);
    put(cylG(0.021, 0.021, 0.012, 14).rotateZ(PI / 2), gearKnob, at([0, 0, 0.092]));
  });
  pick(gear, 0.05, 0.08, 0.12, [0, 0, 0.06]);
  const gearLamp = basic('#123A1E', { fog: false });
  for (const dy of [-0.03, 0, 0.03]) add(knobG(0.0075, 0.0075, 0.004, 8), gearLamp, onConsole(1, LEFT.lamps[0], LEFT.lamps[1] + dy, 0));
  const trim = part(zone, 'wasp-trim', onConsole(1, ...LEFT.trim, -0.02));
  const trimWheel = moving(trim, (put) => {
    put(cylG(0.05, 0.05, 0.022, 22).rotateZ(PI / 2), M.black);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU;
      put(boxG(0.024, 0.0035, 0.006), i % 5 ? M.grey : M.white, at([0, 0.0505 * Math.sin(a), 0.0505 * Math.cos(a)], -a));
    }
  });
  pick(trim, 0.04, 0.10, 0.08, [0, 0, 0.03]);

  // The right console: the striped emergency handle, the guarded switches, the radio, the breakers.
  const emergency = part(zone, 'wasp-emergency', onConsole(-1, ...RIGHT.emergency, 0));
  const handle = moving(emergency, (put) => {
    put(remap(new THREE.TorusGeometry(0.03, 0.0068, 9, 20, PI), uvOf('hazard')).rotateX(PI / 2), face, at([0, 0, 0.012]));
    for (const s of [-1, 1]) put(knobG(0.0052, 0.0052, 0.016, 6), M.black, at([s * 0.03, 0, -0.004]));
  });
  pick(emergency, 0.08, 0.04, 0.06, [0, 0, 0.02]);
  RIGHT.guards.forEach(([X, Y], i) => {
    const open = i === 1;
    add(knobG(0.006, 0.006, 0.004, 6), M.metal, onConsole(-1, X, Y, 0));
    add(cylG(0.0021, 0.0032, 0.020, 6).translate(0, 0.010, 0).rotateX(PI / 2 + (open ? 0.38 : -0.38)), M.metal, onConsole(-1, X, Y, 0.004));
    add(boxG(0.026, 0.038, 0.028, 0.004).translate(0, -0.019, 0.014), M.red, onConsole(-1, X, Y - 0.019, 0.001).multiply(at([0, 0, 0], open ? -1.9 : 0)));
  });
  const radio = part(zone, 'wasp-radio', onConsole(-1, ...RIGHT.radio, 0));
  const readout = display(0.155, 0.032, 1700);
  readout.mesh.position.set(0, 0.05, 0.001);
  radio.add(readout.mesh);
  const radioAt = onConsole(-1, ...RIGHT.radio, 0);
  const knobParts = (put) => {
    put(knobG(0.013, 0.0145, 0.016, 12), M.black);
    put(boxG(0.0025, 0.010, 0.0016), M.white, at([0, 0.005, 0.0162]));
  };
  knobParts((g, m, k) => {
    if (k) g.applyMatrix4(k);
    add(g, m, radioAt.clone().multiply(at([-0.055, -0.035, 0])));
  });
  const knob = moving(radio, knobParts);
  knob.position.set(0.055, -0.035, 0);
  const knobs = [null, knob];
  pick(radio, 0.18, 0.12, 0.03, [0, 0, 0.012]);
  for (let n = 0; n < 16; n += 1) {
    const popped = n === 6;
    const [X, Y] = [RIGHT.breakers[0] + (n % 4) * 0.05, RIGHT.breakers[1] + Math.floor(n / 4) * 0.045];
    add(knobG(0.0068, 0.0068, popped ? 0.016 : 0.009, 8), M.black, onConsole(-1, X, Y, 0));
    if (popped) add(knobG(0.0071, 0.0071, 0.004, 8), M.white, onConsole(-1, X, Y, 0.002));
  }

  // ---- the seat: bucket, sides, cushions, the headbox and its pad, rails, harness, firing loop ----
  const up = new THREE.Vector3(0, Math.cos(SEAT.lean), -Math.sin(SEAT.lean));
  const out = new THREE.Vector3(0, Math.sin(SEAT.lean), Math.cos(SEAT.lean));
  const foot = new THREE.Vector3(0, SEAT.pan, SEAT.back);
  const along = (h, o = 0, x = 0) => foot.clone().addScaledVector(up, h).addScaledVector(out, o).setX(x).toArray();
  add(boxG(SEAT.half * 2 - 0.04, SEAT.pan - 0.065 - FLOOR, SEAT.front - SEAT.back - 0.06, 0.02, 2), M.dark, at([0, (FLOOR + SEAT.pan - 0.065) / 2, (SEAT.back + SEAT.front) / 2]));
  const outline = [[SEAT.front - 0.02, FLOOR + 0.02], [SEAT.front - 0.02, SEAT.pan + 0.03], [SEAT.back + 0.05, SEAT.pan + 0.07], along(0.70, -0.02), along(0.70, -0.14), along(0.0, -0.14), [0.12, FLOOR + 0.02]].map((p) => (p.length === 3 ? [p[2], p[1]] : p));
  for (const s of [-1, 1]) {
    const shape = outlined(outline.map(([z, y]) => [z, y, 0.03]));
    add(moulded(shape, 0.014, 0.005).rotateY(-PI / 2), M.black, at([s * (SEAT.half + 0.005) + 0.007, 0, 0]));
  }
  add(cushionG(SEAT.half * 2 + 0.004, SEAT.front - SEAT.back + 0.024, 0.065, 0.022, 4).rotateX(-PI / 2), M.fabric, at([0, SEAT.pan - 0.0325, (SEAT.back + SEAT.front) / 2]));
  add(cushionG(0.424, 0.664, 0.07, 0.024, 6), M.fabric, at(along(0.36, -0.035), -SEAT.lean));
  add(boxG(0.44, 0.74, 0.02), M.black, at(along(0.37, -0.08), -SEAT.lean));
  add(boxG(0.36, 0.22, 0.18, 0.024, 3), M.black, at(along(0.858, -0.06), -SEAT.lean));
  add(cushionG(0.304, 0.174, 0.04, 0.018, 3, 0.004), M.pad, at(along(0.85, 0.05), -SEAT.lean));
  for (const s of [-1, 1]) add(boxG(0.03, 1.0, 0.03), M.metal, at([s * 0.15, 1.47, AFT + 0.025]));
  // The harness lying on the empty seat (43): shoulder straps down the back onto the cushion, the
  // lap belts in from the sides, the crotch strap, and the round buckle they meet in.
  const pan = SEAT.pan + 0.004;
  for (const s of [-1, 1]) {
    add(barG(along(0.66, 0.006, s * 0.075), along(0.10, 0.006, s * 0.085), 0.045, 0.004, out.toArray()), M.webbing);
    add(barG(along(0.10, 0.006, s * 0.085), [s * 0.05, pan, 0.50], 0.045, 0.004), M.webbing);
    add(barG([s * 0.22, pan, 0.30], [s * 0.045, pan, 0.52], 0.045, 0.004), M.webbing);
    add(boxG(0.03, 0.006, 0.02), M.metal, at([s * 0.20, pan + 0.002, 0.32]));
  }
  add(barG([0, pan, SEAT.front - 0.01], [0, pan, 0.56], 0.045, 0.004), M.webbing);
  add(cylG(0.033, 0.033, 0.012, 14), M.metal, at([0, pan + 0.004, 0.53]));
  add(boxG(0.03, 0.006, 0.012), M.dark, at([0, pan + 0.012, 0.53]));
  add(boxG(0.11, 0.03, 0.025), M.dark, at([0, SEAT.pan - 0.045, SEAT.front + 0.004]));
  add(remap(new THREE.TorusGeometry(0.045, 0.0075, 9, 20, PI), uvOf('hazard')), face, at([0, SEAT.pan - 0.03, SEAT.front + 0.012], -0.25));
  const tagMat = painted({ side: THREE.DoubleSide, roughness: 0.85 }, { ...KEPT, set: 'canvas', setScale: 0.08, setStrength: [0.6, 1.6, 0.8], chips: 0 });
  const tag = new THREE.Mesh(sheet(0.16, 0.03, uvOf('tag')).rotateZ(-PI / 2), tagMat);
  tag.applyMatrix4(at([0.032, SEAT.pan - 0.115, SEAT.front + 0.022], 0, 0.15));
  zone.add(tag);

  // ---- the stick between the knees, and the pedals ----
  const lean = new THREE.Matrix4().makeTranslation(0, 0.44, 0).multiply(new THREE.Matrix4().makeRotationX(0.16)).multiply(new THREE.Matrix4().makeTranslation(0, -0.44, 0));
  const onGrip = (p) => lean.clone().multiply(at(p));
  const lathe = (rows) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const stick = part(zone, '', at(STICK));
  moving(stick, (put) => {
    put(lathe([[0.056, 0], [0.05, 0.016], [0.043, 0.026], [0.047, 0.04], [0.037, 0.056], [0.041, 0.07], [0.029, 0.086], [0.031, 0.098], [0.016, 0.118], [0.012, 0.122]]), M.rubber);
    put(cylG(0.011, 0.011, 0.34, 8, true), M.metal, at([0, 0.29, 0]));
    put(lathe([[0.0, 0.44], [0.017, 0.441], [0.022, 0.46], [0.024, 0.495], [0.021, 0.525], [0.024, 0.55], [0.019, 0.57], [0.008, 0.582], [0.0, 0.584]]), M.rubber, lean);
    put(boxG(0.008, 0.022, 0.012), M.red, onGrip([0, 0.50, 0.026]));
    put(knobG(0.0055, 0.0055, 0.008, 8).rotateX(-PI / 2), M.black, onGrip([0, 0.581, -0.004]));
    put(knobG(0.0048, 0.0048, 0.006, 8).rotateX(-PI / 2), M.red, onGrip([0.013, 0.565, 0.006]));
  });
  for (const s of [-1, 1]) {
    const x = s * PEDALS.x;
    add(boxG(0.085, 0.15, 0.012, 0.0045, 2), M.rubber, at([x, PEDALS.y, PEDALS.z], -0.95));
    for (const dy of [-0.04, 0, 0.04]) add(boxG(0.07, 0.006, 0.004), M.dark, at([x, PEDALS.y + dy * 0.58, PEDALS.z - 0.008 - dy * 0.8], -0.95));
    add(barG([x, PEDALS.y + 0.02, PEDALS.z + 0.03], [x, WELL - 0.03, FORE], 0.018, 0.018), M.metal);
    add(boxG(0.10, 0.012, 0.06), M.dark, at([x, FLOOR + 0.006, PEDALS.z - 0.12]));
  }

  // ---- the canopy from inside: faint glass, the rails and their fittings, one hoop, the bows, the
  // mirror, the handle and the lock, the hinge arms behind the head ----
  const canopy = hinge(zone, ...HINGE);
  const rel = ([x, y, z]) => [x, y - HINGE[1], z - HINGE[2]];
  const across = 32;
  const rings = BUBBLE.map(([z, hw, sill, crown]) => Array.from({ length: across + 1 }, (_, j) => {
    const a = PI * (j / across);
    return rel([hw * Math.cos(a), sill + crown * Math.sin(a), z]);
  }));
  const glass = loft(rings, tinted(0.10), null, false);
  glass.name = 'wasp-canopy-glass';
  glass.renderOrder = 2;
  canopy.add(glass);
  const arc = (z, n, lift = 0) => {
    const b = bubbleAt(z);
    return Array.from({ length: n }, (_, j) => {
      const a = PI * (j / (n - 1));
      return rel([b.hw * Math.cos(a), b.sill + b.crown * Math.sin(a) - lift, z]);
    });
  };
  const crown = bubbleAt(HOOP);
  const mirrorAt = rel([0, crown.sill + crown.crown - 0.075, HOOP - 0.035]);
  const lockAt = rel([0.545, 1.676, 0.30]);
  moving(canopy, (put) => {
    for (const s of [-1, 1]) {
      put(tubeG(BUBBLE.map(([z, hw, sill]) => rel([s * hw, sill + 0.006, z])), 0.017, 9, 30), M.dark);
      for (const z of [-0.1, 0.15, 0.4, 0.65, 0.9, 1.1, 1.3]) {
        const b = bubbleAt(z);
        put(boxG(0.018, 0.014, 0.03), M.grey, at(rel([s * (b.hw - 0.014), b.sill + 0.012, z])));
      }
      put(barG(rel([s * 0.44, 1.735, -0.24]), rel([s * 0.33, 1.795, -0.44]), 0.026, 0.04), M.metal);
    }
    put(tubeG(arc(HOOP, 25, 0.012), 0.018, 12, 48), M.dark);
    put(tubeG(arc(BUBBLE[BUBBLE.length - 1][0] - 0.01, 13), 0.016, 8, 24), M.dark);
    put(tubeG(arc(BUBBLE[0][0] + 0.02, 13), 0.016, 8, 24), M.dark);
    put(barG(rel([0, crown.sill + crown.crown - 0.02, HOOP]), [mirrorAt[0], mirrorAt[1] + 0.02, mirrorAt[2] + 0.008], 0.012, 0.012, [0, 0, 1]), M.dark);
    put(boxG(0.15, 0.05, 0.014, 0.006, 2), M.black, at(mirrorAt, 0.30));
    put(sheet(0.138, 0.040, uvOf('mirror')), face, at([mirrorAt[0], mirrorAt[1] - 0.002, mirrorAt[2] - 0.0075], 0.30, PI));
    put(tubeG([rel([0.56, 1.67, 0.80]), rel([0.52, 1.705, 0.83]), rel([0.52, 1.705, 0.97]), rel([0.555, 1.675, 1.0])], 0.0085, 8, 20), M.black);
    put(boxG(0.03, 0.022, 0.06), M.dark, at(lockAt));
  });
  const lockPart = part(canopy, 'wasp-canopy-lock', at([lockAt[0] - 0.02, lockAt[1] + 0.012, lockAt[2] - 0.02]));
  const lock = moving(lockPart, (put) => {
    put(boxG(0.011, 0.011, 0.09).translate(0, 0, 0.045), M.metal);
    put(boxG(0.02, 0.026, 0.022), M.red, at([0, 0.004, 0.092]));
  });
  lock.rotation.x = LOCK.open;
  pick(lockPart, 0.05, 0.06, 0.12, [0, 0.02, 0.05]);

  // ---- the stowed kit ----
  // The checklist on its kneeboard, clipped to the right wall over the console.
  add(boxG(0.008, 0.17, 0.13), M.black, at([-WALL + 0.006, 1.52, 0.92]));
  add(sheet(0.115, 0.155, uvOf('card')), face, at([-WALL + 0.0105, 1.515, 0.92], 0, PI / 2));
  add(boxG(0.012, 0.014, 0.06), M.metal, at([-WALL + 0.014, 1.598, 0.92]));
  // A map in a pocket on the left wall.
  add(boxG(0.014, 0.13, 0.20, 0.0065, 2), M.fabric, at([WALL - 0.008, 1.47, 0.58]));
  add(boxG(0.016, 0.012, 0.20), M.black, at([WALL - 0.009, 1.536, 0.58]));
  add(sheet(0.15, 0.06, uvOf('map')), face, at([WALL - 0.024, 1.55, 0.57], 0.15, -PI / 2));
  // The suit-hose socket on the right wall and its hose, over the console's back and down to the floor.
  const socket = [-WALL + 0.012, 1.49, 0.40];
  add(cylG(0.036, 0.036, 0.006, 14).rotateZ(PI / 2), M.dark, at([-WALL + 0.003, socket[1], socket[2]]));
  add(cylG(0.028, 0.028, 0.026, 12, true).rotateZ(PI / 2), M.metal, at(socket));
  add(cylG(0.024, 0.024, 0.04, 10).rotateZ(PI / 2), M.metal, at([-WALL + 0.04, socket[1], socket[2]]));
  add(ribbed(tubeG([[-WALL + 0.06, 1.49, 0.40], [-0.40, 1.44, 0.37], [-0.37, 1.40, 0.32], [-0.34, 1.30, 0.25], [-0.31, 1.12, 0.23], [-0.31, 1.0, 0.25], [-0.36, 0.975, 0.21]], 0.0185, 9, 112), 9, 0.13), M.hose);
  // A coiled lead hung on the right wall aft of the console.
  add(boxG(0.02, 0.03, 0.02), M.dark, at([-WALL + 0.01, 1.58, 0.21]));
  add(tubeG(Array.from({ length: 26 }, (_, i) => {
    const a = i * 0.95;
    return [-WALL + 0.035 + 0.018 * Math.cos(a), 1.56 - i * 0.007, 0.21 + 0.018 * Math.sin(a)];
  }), 0.0035, 5, 100), M.rubber);
  add(cylG(0.008, 0.008, 0.035, 8), M.black, at([-WALL + 0.035, 1.37, 0.21]));
  // Netting on the bulkhead either side of the seat, a bottle in the left and a torch in the right.
  const net = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, paintNet), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 });
  zone.add(new THREE.Mesh(merged([-1, 1].map((s) => new THREE.PlaneGeometry(0.21, 0.40).translate(s * 0.375, 1.40, AFT + 0.09))), net));
  for (const s of [-1, 1]) {
    add(boxG(0.215, 0.012, 0.01), M.black, at([s * 0.375, 1.60, AFT + 0.09]));
    for (const y of [1.20, 1.60]) for (const x of [0.27, 0.48]) add(boxG(0.01, 0.012, 0.09), M.dark, at([s * x, y, AFT + 0.045]));
  }
  add(lathe([[0, 0], [0.034, 0.002], [0.036, 0.02], [0.036, 0.17], [0.03, 0.19], [0.014, 0.205], [0.014, 0.225], [0, 0.226]]), M.metal, at([0.40, 1.24, AFT + 0.045]));
  add(cylG(0.019, 0.023, 0.16, 10), M.black, at([-0.33, 1.32, AFT + 0.05], 0, 0, 0.5));
  // The helmet on its hook, on the bulkhead aft of the right console.
  add(barG([-0.40, 1.67, AFT + 0.003], [-0.40, 1.67, AFT + 0.05], 0.012, 0.012), M.metal);
  add(barG([-0.40, 1.67, AFT + 0.05], [-0.40, 1.695, AFT + 0.06], 0.012, 0.012), M.metal);
  add(barG([-0.40, 1.665, AFT + 0.05], [-0.375, 1.60, AFT + 0.11], 0.016, 0.004, [1, 0, 0]), M.rubber);
  add(new THREE.SphereGeometry(0.118, 28, 14, 0, TAU, 0, 0.62 * PI), M.white, at([-0.375, 1.49, AFT + 0.13], 0.1, -0.6));
  add(new THREE.TorusGeometry(0.118 * Math.sin(0.62 * PI), 0.007, 6, 28).rotateX(PI / 2).translate(0, 0.118 * Math.cos(0.62 * PI), 0), M.rubber, at([-0.375, 1.49, AFT + 0.13], 0.1, -0.6));
  add(new THREE.SphereGeometry(0.122, 20, 6, 0.18 * PI, 0.64 * PI, 0.32 * PI, 0.2 * PI), M.black, at([-0.375, 1.49, AFT + 0.13], 0.1, -0.6));

  // ---- the unseen skin round the tub below the sill, written to depth only ----
  // It faces out, so from inside it is never drawn; from outside it hides whatever of the room lies
  // inside it, and the window picture of the hull shows there instead.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false });
  const below = FLOOR - 0.006;
  const skin = pile();
  for (const side of [1, -1]) {
    for (let i = 0; i < STATIONS.length - 1; i += 1) {
      const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
      skin.add(face4([[side * SKIN, below, z0], [side * SKIN, below, z1], [side * SKIN, sillAt(z1) - 0.006, z1], [side * SKIN, sillAt(z0) - 0.006, z0]], SQUARE, [side, 0, 0]), unseen);
    }
  }
  skin.add(face4([[SKIN, below, AFT - 0.006], [-SKIN, below, AFT - 0.006], [-SKIN, below, FORE + 0.006], [SKIN, below, FORE + 0.006]], SQUARE, [0, -1, 0]), unseen);
  skin.add(face4([[SKIN, below, AFT - 0.006], [-SKIN, below, AFT - 0.006], [-SKIN, SHELF - 0.006, AFT - 0.006], [SKIN, SHELF - 0.006, AFT - 0.006]], SQUARE, [0, 0, -1]), unseen);
  skin.add(face4([[SKIN, below, FORE + 0.006], [-SKIN, below, FORE + 0.006], [-SKIN, HOOD.low, FORE + 0.006], [SKIN, HOOD.low, FORE + 0.006]], SQUARE, [0, 0, 1]), unseen);
  for (const mesh of skin.into(zone)) {
    mesh.name = 'wasp-tub-skin';
    mesh.renderOrder = -0.5;
  }

  all.into(zone);
  // The room's own shade: the creases where the consoles, the seat and the panel meet the tub.
  occlude(zone, { skip: [canopy, tag, ball, needles.mesh, stick, ...levers, canopyArm, gearArm, trimWheel, masterBat, masterGuard, homeCap, dimKnob, knob, handle], cell: 0.04, reach: 0.2, near: 0.035, wide: 0.13, strength: 0.8, spread: 0.6, floor: 0.2, direct: 0.7 });
  // The seat's own pick box, over the cushion.
  const seat = pick(zone, 0.5, 0.3, 0.5, [0, HELM.eye[1] - 0.7, 0.48]);
  seat.name = 'wasp-seat';

  const own = {
    canopy, master: false, last: null,
    face, lamp, flood, ball, ballMat, needles, needleMat, tag,
    status, engines, strip, hud, radio: readout, knobs, homeCap, homeFace,
    masterBat, masterGuard, dimKnob, levers, canopyArm, gearArm, gearKnob, gearLamp, trimWheel, handle, lock, stick,
    locked: false, dim: false, channel: 0, radioCount: 0,
    trim: 0, trimAngle: 0, trimFrom: 0, trimCount: 0,
    throttle: THROTTLE.idle, throttleKick: 0,
    gearAngle: GEAR.down, gearKick: 0, gearUp: false, gearAt: -9,
    pull: 0, values: {}, alt: 0, heading: 0.12, pitch: 0, roll: 0,
  };
  masterPose(own, 0);
  return own;
}

// The needles: one mesh of thin pointers, a kite each, one for every hand of every gauge, laid
// again by idle as their values change.
function needleMesh(material) {
  const count = HANDS.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 12), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count * 4 }, () => [PN.x, PN.y, PN.z]).flat()), 3));
  const index = [];
  for (let i = 0; i < count; i += 1) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const frames = HANDS.map((hand) => onPanel(...GAUGES[hand.g].at, 0.0062));
  return { mesh, frames, shown: HANDS.map(() => null) };
}

const corner = new THREE.Vector3();
// Lay each hand at its gauge's value (a fraction of its sweep).
function layNeedles(needles, values) {
  const position = needles.mesh.geometry.attributes.position;
  let moved = false;
  HANDS.forEach((hand, i) => {
    const g = GAUGES[hand.g];
    const f = values[hand.v] ?? 0;
    const a = g.sweep[0] + (g.sweep[1] - g.sweep[0]) * (g.full ? f - Math.floor(f) : clamp(f));
    if (needles.shown[i] !== null && Math.abs(needles.shown[i] - a) < 0.002) return;
    needles.shown[i] = a;
    moved = true;
    const L = g.r * hand.long;
    const w = hand.wide;
    const [s, c] = [Math.sin(-a), Math.cos(-a)];
    [[0, -0.16 * L], [w, 0], [0, L], [-w, 0]].forEach(([px, py], k) => {
      corner.set(px * c - py * s, px * s + py * c, 0).applyMatrix4(needles.frames[i]);
      position.setXYZ(i * 4 + k, corner.x, corner.y, corner.z);
    });
  });
  if (moved) position.needsUpdate = true;
}

// The master switch's pose, 0 off (guard down, bat down) to 1 on (guard up, bat up).
function masterPose(own, k) {
  if (own?.masterGuard) own.masterGuard.rotation.x = SWITCH.guard * smooth(clamp(k * 2));
  if (own?.masterBat) own.masterBat.rotation.x = SWITCH.off + (SWITCH.on - SWITCH.off) * smooth(clamp((k - 0.35) / 0.4));
}

///////////////
// Controls
///////////////

const trimWords = (v) => (v ? `${Math.abs(v)} notch${Math.abs(v) > 1 ? 'es' : ''} nose ${v > 0 ? 'up' : 'down'}` : 'set for take-off');

export const controls = [
  {
    id: 'wasp-seat',
    part: 'wasp-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Seat: sit and take the stick',
    // Standing up under the canopy opens it on the berth, and is not done in flight.
    seat: SEATED,
  },
  {
    id: 'wasp-throttles',
    part: 'wasp-throttles',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 0.4,
    move: (p, own) => {
      if (own) own.throttleKick = there(p);
    },
  },
  {
    id: 'wasp-home',
    part: 'wasp-home',
    kind: 'switch',
    act: 'home',
    label: 'Home: fly back to the hangar',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.homeCap) own.homeCap.position.z = 0.004 - 0.003 * there(p);
    },
  },
  {
    id: 'wasp-canopy-lever',
    part: 'wasp-canopy-lever',
    kind: 'lever',
    act: 'doors',
    label: 'Canopy: open or shut',
    seconds: 0.5,
  },
  {
    id: 'wasp-master',
    part: 'wasp-master',
    kind: 'switch',
    label: 'Master: power on or off',
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own) return;
      const on = !!state?.on;
      masterPose(own, on ? p : 1 - p);
      if (p === 1) own.master = on;
    },
  },
  {
    id: 'wasp-screen',
    part: 'wasp-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Panel screen: every session',
    seconds: 0.4,
  },
  {
    id: 'wasp-gear',
    part: 'wasp-gear',
    kind: 'lever',
    label: 'Gear lever: locked down on the ground, up after take-off',
    seconds: 0.6,
    move: (p, own) => {
      if (own) own.gearKick = there(p);
    },
  },
  {
    id: 'wasp-canopy-lock',
    part: 'wasp-canopy-lock',
    kind: 'lever',
    label: 'Canopy lock: lock or unlock',
    tip: (own) => (own?.locked ? 'Canopy lock: locked (click to unlock)' : 'Canopy lock: unlocked (click to lock)'),
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own?.lock) return;
      const on = !!state?.on;
      own.lock.rotation.x = LOCK.open + (LOCK.locked - LOCK.open) * smooth(on ? p : 1 - p);
      if (p === 1) own.locked = on;
    },
  },
  {
    id: 'wasp-trim',
    part: 'wasp-trim',
    kind: 'wheel',
    label: 'Trim wheel: roll it a notch',
    tip: (own) => `Trim wheel: ${trimWords(own?.trim ?? 0)}`,
    seconds: 0.6,
    move: (p, own, state) => {
      if (!own?.trimWheel) return;
      const count = state?.count ?? 0;
      if (count !== own.trimCount) {
        own.trimCount = count;
        own.trimFrom = own.trimAngle;
        own.trim = TRIMS[count % TRIMS.length];
      }
      own.trimAngle = own.trimFrom + (own.trim * 0.9 - own.trimFrom) * smooth(p);
      own.trimWheel.rotation.x = own.trimAngle;
    },
  },
  {
    id: 'wasp-panel-lights',
    part: 'wasp-panel-lights',
    kind: 'knob',
    label: 'Panel lights: bright or dim',
    tip: (own) => (own?.dim ? 'Panel lights: dim (click for bright)' : 'Panel lights: bright (click to dim)'),
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.dimKnob) return;
      const dim = !!state?.on;
      own.dimKnob.rotation.z = 1.1 - 2.2 * smooth(dim ? p : 1 - p);
      if (p === 1) own.dim = dim;
    },
  },
  {
    id: 'wasp-radio',
    part: 'wasp-radio',
    kind: 'knob',
    label: 'Radio: next channel',
    tip: (own) => {
      const [name, freq] = CHANNELS[own?.channel ?? 0];
      return `Radio: ${name} ${freq} (click for the next channel)`;
    },
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.knobs) return;
      const count = state?.count ?? 0;
      if (count !== own.radioCount) {
        own.radioCount = count;
        own.channel = count % CHANNELS.length;
      }
      own.knobs[1].rotation.z = -0.7 * (Math.max(0, own.radioCount - 1) + smooth(p));
    },
  },
  {
    id: 'wasp-emergency',
    part: 'wasp-emergency',
    kind: 'handle',
    label: 'Emergency handle: pinned on the berth, it only gives a little',
    seconds: 0.8,
    move: (p, own) => {
      if (own) own.pull = there(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const PUSH = { docked: THROTTLE.idle, lift: THROTTLE.full, jump: THROTTLE.full, vortex: THROTTLE.full, drop: -0.1, orbit: 0.05, land: 0.2 };
const CLIMB = { jump: 1, vortex: 1, drop: -0.3, orbit: 0 };
const SPEED = { jump: 0.97, vortex: 0.97, drop: 0.7, orbit: 0.62 };
const NOSE = { jump: 0.12, vortex: 0.12, drop: -0.05 };

export function idle(t, own, drive = {}) {
  if (!own?.needles) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const ease = (from, to, rate) => from + (to - from) * Math.min(1, dt * rate);
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const ajar = clamp(drive.ajar ?? 0);
  const shake = clamp(drive.shake ?? 0);
  const away = phase !== 'docked';
  // Taking off with the master off brings it on first: the panel is never dark in flight.
  if (away && !own.master) {
    own.master = true;
    masterPose(own, 1);
  }
  const master = !!own.master;
  const burn = level(drive, master);
  const bright = master ? (own.dim ? 0.4 : 1) : 0;

  // Light: the legends, the flood under the hood, the needles and the ball, with the master.
  own.face.emissiveIntensity = 0.9 * bright;
  own.flood.intensity = FLOOD.power * bright;
  own.needleMat.emissiveIntensity = 0.45 * bright;
  own.ballMat.emissiveIntensity = 0.35 * bright;
  own.tag.visible = !master && !away;

  // The levers: the throttles forward with the burn, the gear lever up once clear, the canopy lever
  // with the canopy.
  own.throttle = ease(own.throttle, PUSH[phase] ?? THROTTLE.idle, 3);
  own.levers[0].rotation.x = own.throttle - 0.25 * own.throttleKick;
  own.levers[1].rotation.x = own.throttle + 0.03 - 0.25 * own.throttleKick;
  const gearUp = ['jump', 'vortex', 'drop', 'orbit'].includes(phase) || (phase === 'lift' && flight > 0.35) || (phase === 'land' && flight > 0.5);
  if (gearUp !== own.gearUp) {
    own.gearUp = gearUp;
    own.gearAt = t;
  }
  own.gearAngle = ease(own.gearAngle, gearUp ? GEAR.up : GEAR.down, 5);
  own.gearArm.rotation.x = own.gearAngle - 0.12 * own.gearKick;
  const moving = t >= own.gearAt && t - own.gearAt < 1.4;
  own.gearKnob.emissiveIntensity = moving && master ? 0.9 : 0;
  own.gearLamp.color.set(!master ? '#0E1A12' : moving ? '#FF3A2A' : gearUp ? '#0E1A12' : '#3DFF8E');
  own.canopyArm.rotation.x = LEVER.shut + (LEVER.open - LEVER.shut) * ajar;
  own.handle.position.z = 0.03 * own.pull;
  own.stick.rotation.x = away ? 0.04 * Math.sin(t * 1.3) * flight + 0.03 * shake * Math.sin(t * 23) : 0;
  own.stick.rotation.z = away ? 0.03 * Math.sin(t * 0.9 + 1) * flight : 0;

  // What the gauges read: the engines from the burn, airspeed, climb and g from the flight, the
  // height and heading run on, the clock from the time aboard.
  const climbRate = phase === 'lift' ? 0.8 * flight : phase === 'land' ? -0.5 * (1 - flight) : CLIMB[phase] ?? 0;
  own.alt = away ? Math.max(0, own.alt + dt * climbRate * 900) : ease(own.alt, 0, 1.5);
  if (phase === 'orbit') own.heading += dt * 0.004;
  const target = {
    speed: phase === 'lift' ? 0.55 * flight : phase === 'land' ? 0.4 * flight : SPEED[phase] ?? 0,
    climb: 0.5 + 0.5 * clamp(climbRate + 0.08 * shake * Math.sin(t * 17), -1, 1),
    g: (4 + (phase === 'lift' ? 1.6 * flight : phase === 'jump' ? 2.2 : 0) + 0.4 * shake * Math.sin(t * 13)) / 12,
    rpmL: master ? 0.08 + 0.9 * burn : 0,
    rpmR: master ? 0.08 + 0.89 * burn : 0,
    egtL: master ? 0.05 + 0.82 * burn : 0,
    egtR: master ? 0.05 + 0.8 * burn : 0,
    fuelL: master ? 0.84 : 0,
    fuelR: master ? 0.82 : 0,
    oxy: master ? 0.78 : 0,
  };
  const v = own.values;
  for (const [name, want] of Object.entries(target)) v[name] = v[name] === undefined ? want : ease(v[name], want, name.startsWith('egt') ? 1.2 : 3);
  v.alt = own.alt / 1000;
  v.altK = own.alt / 10000;
  v.heading = own.heading;
  const clock = 10 * 3600 + 37 * 60 + t;
  v.hour = clock / 43200;
  v.minute = clock / 3600;
  v.second = Math.floor(clock) / 60;
  layNeedles(own.needles, v);

  // The ball: the nose up through the lift, a little roll in flight.
  own.pitch = ease(own.pitch, phase === 'lift' ? 0.22 * flight : phase === 'land' ? -0.08 * flight : NOSE[phase] ?? 0, 2);
  own.roll = away ? 0.06 * Math.sin(t * 0.6) * flight + 0.02 * shake * Math.sin(t * 9) : ease(own.roll, 0, 2);
  own.ball.rotation.set(own.pitch, 0, own.roll);

  // The displays, the lamps, the radio's window and the HUD, painted again when what they show changes.
  const dark = !master;
  const tint = own.dim ? 0.7 : 1;
  for (const item of [own.status, own.engines, own.strip, own.radio]) item.mesh.material.color.setScalar(tint);
  const sessions = drive.sessions ?? [];
  repaint(own.status, JSON.stringify([phase, !!drive.empty, dark, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawStatus, { phase, sessions, empty: !!drive.empty, dark });
  const gear = moving ? 'moving' : gearUp ? 'up' : 'down';
  const thrust = [v.rpmL, v.rpmR].map((x) => clamp((x - 0.08) / 0.9));
  const open = ajar > 0.05;
  repaint(own.engines, [phase, dark, gear, open, own.locked, own.trim, thrust.map((x) => Math.round(x * 40)).join(), Math.round(burn * 20)].join('|'), drawEngines, { phase, dark, gear, open, locked: own.locked, trim: own.trim * 0.5, thrust, burn, fuel: 0.83, batt: master ? 4 : 0 });
  const lamps = [
    ['CANOPY', ajar > 0.02 ? 'amber' : 'off'],
    ['LOCK', ajar <= 0.02 && !own.locked ? 'amber' : 'off'],
    ['BRAKE', away ? 'off' : 'amber'],
    ['GEAR DN', moving ? 'red' : gearUp ? 'off' : 'green'],
    ['ENG L', burn > 0.15 ? 'green' : 'amber'],
    ['ENG R', burn > 0.15 ? 'green' : 'amber'],
    ['FUEL', 'green'],
    ['RADIO', own.radioCount ? 'green' : 'off'],
  ].map(([word, tone]) => [word, master ? tone : 'off']);
  repaint(own.strip, JSON.stringify(lamps), drawLamps, { lamps });
  repaint(own.radio, `${dark}|${own.channel}`, drawRadio, { dark, channel: own.channel });
  own.hud.mesh.visible = master;
  if (master) repaint(own.hud, [Math.round(own.pitch * 200), Math.round(own.roll * 100), Math.round(v.speed * 60), Math.round(own.alt / 10), Math.round(own.heading * 36)].join('|'), drawHud, { pitch: own.pitch, roll: own.roll, speed: v.speed, alt: own.alt, heading: own.heading });
  own.homeFace.color.set(!master ? '#3A3A3A' : phase === 'orbit' ? '#B8FFD0' : '#8A8F8C');
}

export function cockpit() {
  return {};
}
