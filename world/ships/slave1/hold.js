// The lower part of Slave I's inside, under the fuselage and in the broad end: just inside the
// lit doorway at the head of the ramp, the low passage on under the fuselage, and the hold under
// the cockpit. Frame 07 sets its look: dark gunmetal and dark blue-grey machinery close on both
// sides, a row of orange lamps and small red lights, nothing lettered. Inside the doorway the
// machinery banks stand on both walls (an octagonal access plate with its round sockets, louvres,
// the orange lamp row, a column of yellow lamps) round the door's control; the passage is low and
// narrow, ribbed, with pipes run overhead; the hold has three barred cages to port, the middle
// one's door hung to swing, the slab frozen in carbonite upright in its rack to starboard with the
// weapons locker and the rifle rack aft of it and the rack of seismic charges forward, the bunk
// along the forward wall, and the ladder up the aft wall through the hatch to the cockpit.
// The door's control, the cage door, the locker's doors, the rifle rack, the charges' arming check
// and the slab's readout can be worked, and the bunk sat on.
// Its areas and doorways are plan.js's (AREAS.hold, DOORWAYS.hold). The slab holds no likeness:
// its face is a field of frosted relief.
//
// Everything is in the room's coordinates, which are the hull's (plan.js). Each area is built into
// a group of its own (slave1-doorway, slave1-passage, slave1-hold), one mesh for each material.
// cockpit() is the warm glow the hull shows through the open doorway while the owner boards.
import { THREE, std, sign, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, LAYOUT, LADDER, CAGE_DOOR, BUNK, DOOR, HOLD_Y, DECK, tread } from './plan.js';
import { LAMP, lit, hash, flicker, surfaces, barReadout, bin, quad, block, cube, bar, lampRow, mesh, unit } from './kit.js';

export const AREAS = ALL_AREAS.hold;
export const DOORWAYS = ALL_DOORWAYS.hold;

///////////////
// Measurements
///////////////

const TAU = Math.PI * 2;
const Y = HOLD_Y;                                   // the floor of all three
const VEST = LAYOUT.vestibule;                      // inside the doorway
const PASS = LAYOUT.passage;
const HOLD = LAYOUT.hold;
// The passage's ceiling plate is built a little over the plan's, which is the walking eye's own
// height (HOLD_Y + 1.7): its ribs and pipes hang under it, close over the head.
const LOW = Math.max(PASS.ceiling, Y + 2.0);
const HATCH = {                                     // the hatch in the hold's ceiling, from the aft wall to the cockpit floor's opening
  x: [LAYOUT.ladder.hatch.at[0] - LAYOUT.ladder.hatch.half[0], LAYOUT.ladder.hatch.at[0] + LAYOUT.ladder.hatch.half[0]],
  z: [HOLD.z[0], LAYOUT.ladder.hatch.at[1] + LAYOUT.ladder.hatch.half[1]],
  floor: LAYOUT.ladder.hatch.at[1] - LAYOUT.ladder.hatch.half[1],
};
const CAGES = LAYOUT.cages;
const SLAB = LAYOUT.carbonite;
const LOCKER = LAYOUT.locker;
const CHARGES = LAYOUT.charges;
const BED = LAYOUT.bunk;
const CELL = { wide: CAGE_DOOR.shut.half[1] * 2, open: -Math.PI / 2 };  // the middle cage's door: its width from the hinge, and how far it swings
const GREEN = '#4BFF7A';                            // a lamp that says all is well

// The cubic ease the cabin moves the doors by.
const ease = (a) => (a < 0.5 ? 4 * a ** 3 : 1 - (-2 * a + 2) ** 3 / 2);

///////////////
// Shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const [p, q, r] = dot(n, facing) >= 0 ? [a, b, c] : [a, c, b];
  const out = dot(n, facing) >= 0 ? n : n.map((v) => -v);
  for (const point of [p, q, r]) {
    into.position.push(...point);
    into.normal.push(...out);
    into.uv.push(0, 0);
  }
}

// A closed drum from a to b: `sides` faces round it, a flat at the top when `phase` is half a side,
// and a cap at each end.
function drum(into, a, b, r, sides = 8, phase = 0) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const ring = (c, k) => {
    const t = phase + (k / sides) * TAU;
    return [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  };
  for (let k = 0; k < sides; k += 1) {
    const t = phase + ((k + 0.5) / sides) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    quad(into, [ring(a, k), ring(b, k), ring(b, k + 1), ring(a, k + 1)], out);
    tri(into, b, ring(b, k), ring(b, k + 1), axis);
    tri(into, a, ring(a, k), ring(a, k + 1), axis.map((v) => -v));
  }
}

// Upright walls: across the ship at z, and along it at x, their faces toward `facing`; a ceiling
// facing down and a floor facing up.
const across = (into, z, x0, x1, y0, y1, facing) => quad(into, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, facing]);
const along = (into, x, z0, z1, y0, y1, facing) => quad(into, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [facing, 0, 0]);
const overhead = (into, y, x0, x1, z0, z1) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, -1, 0]);
const floor = (into, y, x0, x1, z0, z1) => quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0]);

// A box standing `deep` proud of the side wall at x = s * wall (s 1 to port, -1 to starboard),
// from y0 to y1 and z0 to z1, open against the wall.
function onWall(into, s, wall, deep, [y0, y1], [z0, z1]) {
  cube(into, [s * (wall - deep / 2), (y0 + y1) / 2, (z0 + z1) / 2], [deep, y1 - y0, z1 - z0], [s > 0 ? '+u' : '-u']);
}
// The same off an end wall at z, standing out toward `dir` (1 toward +z).
function onEnd(into, z, dir, deep, [x0, x1], [y0, y1]) {
  cube(into, [(x0 + x1) / 2, (y0 + y1) / 2, z + (dir * deep) / 2], [x1 - x0, y1 - y0, deep], [dir > 0 ? '-w' : '+w']);
}

// A row of lamps in a dark slot on a wall facing `facing`, from a to b, a little proud of it.
function lampSlot(into, colour, a, b, n, size, facing) {
  const out = unit(facing);
  const along = unit(sub(b, a));
  const across = unit(cross(out, along));
  const mid = [0, 1, 2].map((d) => (a[d] + b[d]) / 2 + out[d] * 0.006);
  const long = Math.hypot(...sub(b, a)) / 2 + size;
  block(into.black, mid, [along, across, out], [long, size, 0.006], ['-w']);
  lampRow(into[colour], [0, 1, 2].map((d) => a[d] + out[d] * 0.012), [0, 1, 2].map((d) => b[d] + out[d] * 0.012), n, size, facing, 0.008);
}

// Louvres on a wall facing `facing` ([+-1, 0, 0] or [0, 0, +-1]): a plate with `n` dark slots,
// upright or lying.
function louvre(into, at, facing, w, h, n, upright) {
  const out = unit(facing);
  const side = [-out[2], 0, out[0]];
  const axes = [side, [0, 1, 0], out];
  block(into.plate, at, axes, [w / 2, h / 2, 0.008], ['-w']);
  for (let k = 0; k < n; k += 1) {
    const f = (k + 0.5) / n - 0.5;
    const c = [0, 1, 2].map((d) => at[d] + out[d] * 0.01 + (upright ? side[d] * f * w * 0.86 : 0) + (upright ? 0 : (d === 1 ? f * h * 0.86 : 0)));
    block(into.black, c, axes, upright ? [w * 0.028, h * 0.42, 0.003] : [w * 0.42, h * 0.03, 0.003], ['-w']);
  }
}

// Small red lights on a wall facing `facing`.
function pins(into, points, facing) {
  const out = unit(facing);
  const side = [-out[2], 0, out[0]];
  for (const p of points) block(into.redLamp, p.map((v, d) => v + out[d] * 0.005), [side, [0, 1, 0], out], [0.011, 0.011, 0.005], ['-w']);
}

// A blaster rifle standing on its butt at `b` (its own group's coordinates), barrel up.
function rifle(into, b) {
  const [x, y, z] = b;
  cube(into.rifle, [x, y + 0.13, z], [0.04, 0.26, 0.045]);
  cube(into.rifle, [x, y + 0.47, z], [0.055, 0.42, 0.05]);
  cube(into.rifle, [x + 0.045, y + 0.38, z], [0.05, 0.1, 0.03]);
  cube(into.rifle, [x - 0.045, y + 0.56, z], [0.05, 0.1, 0.028]);
  bar(into.steel, [x, y + 0.68, z], [x, y + 1.12, z], 0.012, 6);
  drum(into.rifle, [x + 0.05, y + 0.48, z], [x + 0.05, y + 0.68, z], 0.016, 6);
  drum(into.steel, [x, y + 1.08, z], [x, y + 1.15, z], 0.018, 6);
}

// A named group at [x, y, z], for a control to point at.
function part(parent, name, at = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// A point light with its fitting's lens, kept so idle() can make it stutter now and then.
function lamp(g, own, into, colour, intensity, reach, at, size, seed) {
  cube(into.gunmetal, [at[0], at[1] + 0.03, at[2]], [size[0] + 0.08, 0.06, size[1] + 0.08]);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(size[0], 0.016, size[1]), lit(colour));
  lens.position.set(at[0], at[1] - 0.008, at[2]);
  lens.userData.colour = new THREE.Color(colour);
  g.add(lens);
  const light = new THREE.PointLight(colour, intensity, reach, 1.6);
  light.position.set(at[0], at[1] - 0.2, at[2]);
  g.add(light);
  own.lamps.push({ light, base: intensity, lens, seed });
}

// A drawn face that shows its own light: a readout or a panel of keys, facing `yaw`.
function screen(parent, w, h, draw, at, yaw, ppm = 420) {
  const made = sign(parent, w, h, draw, { x: at[0], y: at[1], z: at[2], ry: yaw, ppm });
  return made;
}

///////////////
// Drawn faces
///////////////

// The door's control: a dark face, two red readouts and a block of dark keys round the button.
function doorPanel(pen, w, h) {
  pen.fillStyle = '#15191D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3B444D';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.03, h * 0.02, w * 0.94, h * 0.96);
  barReadout(pen, w * 0.12, h * 0.07, w * 0.76, h * 0.07, 0.65, 12);
  barReadout(pen, w * 0.12, h * 0.17, w * 0.76, h * 0.07, 0.3, 12);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      pen.fillStyle = '#2A3036';
      pen.fillRect(w * (0.14 + c * 0.26), h * (0.66 + r * 0.1), w * 0.2, h * 0.075);
      pen.fillStyle = 'rgba(160, 172, 184, 0.35)';
      pen.fillRect(w * (0.14 + c * 0.26), h * (0.66 + r * 0.1), w * 0.2, h * 0.012);
    }
  }
}

// The slab's readout: a slow red trace of the life held in it, and the levels it keeps, filling
// as a check runs (`p`, 0 to 1, or null when no check is running).
function slabReadout(pen, w, h, p = null) {
  pen.fillStyle = '#0D0B0B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A2A26';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92);
  pen.strokeStyle = 'rgba(255, 60, 40, 0.25)';
  pen.lineWidth = 1;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.05, h * (k / 6));
    pen.lineTo(w * 0.55, h * (k / 6));
    pen.stroke();
  }
  pen.strokeStyle = LAMP.red;
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.beginPath();
  const reach = p === null ? 1 : Math.max(0.04, p);
  const steps = Math.max(2, Math.round(80 * reach));
  for (let i = 0; i <= steps; i += 1) {
    const u = i / 80;
    const beat = (u * 2.5) % 1;
    const y = beat > 0.45 && beat < 0.55 ? -Math.sin(((beat - 0.45) / 0.1) * Math.PI) * 0.3 : 0;
    const x = w * 0.06 + w * 0.48 * u;
    if (i) pen.lineTo(x, h * (0.55 + y));
    else pen.moveTo(x, h * (0.55 + y));
  }
  pen.stroke();
  const levels = [0.62, 0.48, 0.8];
  levels.forEach((level, k) => barReadout(pen, w * 0.6, h * (0.14 + k * 0.27), w * 0.35, h * 0.18, p === null ? level : level * Math.min(1, p * 1.2), 10));
}

// The charges' arming panel: three rows of dark keys and a red readout over them.
function armingPanel(pen, w, h) {
  pen.fillStyle = '#14181C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3A424A';
  pen.lineWidth = h * 0.03;
  pen.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h * 0.94);
  barReadout(pen, w * 0.06, h * 0.1, w * 0.88, h * 0.16, 0.55, 18);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const x = w * (0.07 + c * 0.148);
      const y = h * (0.38 + r * 0.19);
      pen.fillStyle = '#262C32';
      pen.fillRect(x, y, w * 0.12, h * 0.14);
      pen.fillStyle = r === 0 && c < 2 ? '#B8281A' : 'rgba(150, 162, 174, 0.3)';
      pen.fillRect(x, y, w * 0.12, h * 0.025);
    }
  }
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const g = zones.hold;
  const own = { lamps: [], spent: {} };
  const S = surfaces();
  const M = {
    deck: S.deck,
    machinery: S.machinery,
    gunmetal: S.gunmetal,
    steel: S.steel,
    panel: S.panel,
    bezel: S.bezel,
    carbonite: S.carbonite,
    red: S.red,
    plate: std('#56606A', { rough: 0.6, metal: 0.3 }),            // the lighter cover plates on the machinery (07)
    pipe: std('#454C54', { rough: 0.45, metal: 0.55, flat: false }),
    black: std('#0E1013', { rough: 0.85 }),                        // slots, sockets and the dark behind louvres
    mattress: S.seat,
    cloth: std('#4F4B42', { rough: 0.95 }),
    rifle: std('#1C1E21', { rough: 0.5, metal: 0.45 }),
    charge: std('#3F443F', { rough: 0.55, metal: 0.4, flat: false }),
    orange: lit(LAMP.orange),
    redLamp: lit(LAMP.red),
    yellow: lit(LAMP.yellow),
    doorway: lit(LAMP.doorway),
  };
  own.running = M.orange;

  // A low fill, cool from above and warm from below, so what the lamps miss is dim, not black.
  g.add(new THREE.HemisphereLight('#8C9CB0', '#2E3238', 0.75));
  // The middle cage's door starts shut: its doorway barred, its leaf out of the way.
  delete CAGE_DOOR.shut.low;
  CAGE_DOOR.open.low = Infinity;

  for (const [id, name, builder] of [['ramp', 'slave1-doorway', doorway], ['passage', 'slave1-passage', passage], ['hold', 'slave1-hold', hold]]) {
    const room = part(g, name);
    const into = Object.fromEntries(Object.keys(M).map((key) => [key, bin()]));
    builder(room, own, into, M);
    for (const [key, gathered] of Object.entries(into)) mesh(room, gathered, M[key], `${name}-${key}`);
    let triangles = 0;
    room.traverse((child) => {
      if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
    });
    own.spent[id] = Math.round(triangles);
  }
  return own;
}

// Just inside the doorway (frame 07): the doorway's lit inner frame, the machinery banks on both
// walls with the orange lamp row, the yellow lamp column and the door's control, the deck, and the
// ceiling with its lamp.
function doorway(g, own, into, M) {
  const [z0, z1] = VEST.z;
  const W = VEST.half;
  const top = VEST.ceiling;
  const open = DOOR.half;

  floor(into.deck, Y, -W, W, z0, z1);
  along(into.machinery, W, z0, z1, Y, top, -1);
  along(into.machinery, -W, z0, z1, Y, top, 1);
  overhead(into.gunmetal, top, -W, W, z0, z1);

  // The doorway's inner frame: its jambs and header, lit along their edges as it is outside, and
  // the sill plate the feet cross.
  for (const s of [-1, 1]) {
    cube(into.gunmetal, [(s * (open + W)) / 2, (Y + top) / 2, z0 + 0.09], [W - open, top - Y, 0.18]);
    cube(into.doorway, [s * (open + 0.006), (Y + top) / 2 - 0.05, z0 + 0.1], [0.012, top - Y - 0.3, 0.035]);
  }
  cube(into.gunmetal, [0, top - 0.04, z0 + 0.09], [2 * W, 0.08, 0.18]);
  cube(into.doorway, [0, top - 0.086, z0 + 0.1], [2 * open - 0.12, 0.012, 0.035]);
  cube(into.steel, [0, Y + 0.006, z0 + 0.14], [2 * open, 0.012, 0.28]);

  // The port bank, as frame 07 shows it: a low cabinet, the main block with its octagonal access
  // plate and the plate's round sockets, the orange lamp row in its slot, three round lenses,
  // upright louvres and red lights; a pipe and a squat round fitting over it, and the cornice.
  const P = W;
  onWall(into.machinery, 1, P, 0.16, [Y, Y + 0.5], [-1.9, -0.7]);
  onWall(into.gunmetal, 1, P, 0.17, [Y, Y + 0.07], [-1.9, -0.7]);
  for (const z of [-1.5, -1.1]) cube(into.black, [P - 0.161, Y + 0.28, z], [0.004, 0.36, 0.008]);
  onWall(into.machinery, 1, P, 0.2, [2.62, 3.62], [-1.9, -0.7]);
  const face = P - 0.2;
  drum(into.plate, [face, 3.08, -1.22], [face - 0.035, 3.08, -1.22], 0.3, 8, Math.PI / 8);
  for (const dz of [-0.09, 0.09]) {
    for (const dy of [-0.16, -0.055, 0.055, 0.16]) {
      drum(into.bezel, [face - 0.035, 3.08 + dy, -1.22 + dz], [face - 0.055, 3.08 + dy, -1.22 + dz], 0.034, 8);
      drum(into.black, [face - 0.055, 3.08 + dy, -1.22 + dz], [face - 0.058, 3.08 + dy, -1.22 + dz], 0.019, 6);
    }
  }
  cube(into.orange, [face - 0.037, 2.86, -1.38], [0.006, 0.028, 0.028]);
  lampSlot(into, 'orange', [face, 3.34, -1.86], [face, 3.34, -1.58], 10, 0.022, [-1, 0, 0]);
  for (const z of [-1.86, -1.79, -1.72]) {
    drum(into.plate, [face, 2.76, z], [face - 0.025, 2.76, z], 0.028, 8);
    drum(into.black, [face - 0.025, 2.76, z], [face - 0.028, 2.76, z], 0.014, 6);
  }
  louvre(into, [face, 3.1, -0.84], [-1, 0, 0], 0.18, 0.74, 5, true);
  pins(into, [[face, 3.48, -1.82], [face, 3.48, -1.74], [face, 3.53, -0.95], [face, 2.68, -0.95]], [-1, 0, 0]);
  drum(into.gunmetal, [P - 0.12, 3.62, -1.62], [P - 0.12, 3.72, -1.62], 0.07, 8);
  drum(into.pipe, [P - 0.05, 3.67, z0 + 0.18], [P - 0.05, 3.67, z1], 0.026, 8);
  onWall(into.machinery, 1, P, 0.3, [3.72, top], [-1.92, -0.66]);
  cube(into.gunmetal, [P - 0.155, 3.705, -1.29], [0.31, 0.03, 1.28]);

  // The starboard bank: the cabinet, a shallower block with the column of yellow lamps, a short
  // orange row, a grille and red lights, two pipes and the cornice; and by the doorway the door's
  // control, a dark face of readouts and keys round its button and the lamp that says the door is
  // shut (amber) or open (green).
  onWall(into.machinery, -1, W, 0.16, [Y, Y + 0.5], [-1.9, -0.7]);
  onWall(into.gunmetal, -1, W, 0.17, [Y, Y + 0.07], [-1.9, -0.7]);
  for (const z of [-1.3, -0.95]) cube(into.black, [-W + 0.161, Y + 0.28, z], [0.004, 0.36, 0.008]);
  onWall(into.machinery, -1, W, 0.18, [2.62, 3.55], [-1.5, -0.7]);
  const sface = -W + 0.18;
  lampSlot(into, 'yellow', [sface, 2.84, -1.3], [sface, 3.28, -1.3], 5, 0.026, [1, 0, 0]);
  lampSlot(into, 'orange', [sface, 3.42, -1.08], [sface, 3.42, -0.82], 8, 0.02, [1, 0, 0]);
  louvre(into, [sface, 2.98, -0.95], [1, 0, 0], 0.32, 0.5, 7, false);
  pins(into, [[sface, 3.42, -1.42], [sface, 3.34, -1.42], [sface, 2.72, -1.18]], [1, 0, 0]);
  drum(into.pipe, [-W + 0.05, 3.61, z0 + 0.18], [-W + 0.05, 3.61, z1], 0.024, 8);
  drum(into.steel, [-W + 0.11, 3.67, z0 + 0.18], [-W + 0.11, 3.67, z1], 0.018, 6);
  onWall(into.machinery, -1, W, 0.3, [3.72, top], [-1.92, -0.66]);
  cube(into.gunmetal, [-W + 0.155, 3.705, -1.29], [0.31, 0.03, 1.28]);

  const control = part(g, 'slave1-ramp-control');
  const box = bin();
  onWall(box, -1, W, 0.12, [2.78, 3.44], [-1.9, -1.56]);
  mesh(control, box, M.gunmetal, 'slave1-ramp-control-box');
  screen(control, 0.28, 0.6, doorPanel, [-W + 0.121, 3.11, -1.73], Math.PI / 2, 360);
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.1), lit('#FF9A3A'));
  button.position.set(-W + 0.135, 3.1, -1.73);
  control.add(button);
  own.pad = button;
  own.padRest = button.position.x;
  own.sill = lit(LAMP.amber);
  const status = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.05), own.sill);
  status.position.set(-W + 0.127, 3.24, -1.73);
  control.add(status);

  // Two frames across the ceiling, a pipe along it and the lamp between them.
  for (const z of [-1.62, -0.92]) cube(into.gunmetal, [0, top - 0.045, z], [2 * W, 0.09, 0.09]);
  drum(into.pipe, [0.42, top - 0.12, z0 + 0.18], [0.42, top - 0.12, z1], 0.025, 8);
  lamp(g, own, into, '#D6DDE6', 2.6, 5, [0, top - 0.02, -1.27], [0.34, 0.12], 11);

  // The bulkhead frame into the passage, lower and narrower.
  for (const s of [-1, 1]) cube(into.gunmetal, [(s * (PASS.half + W)) / 2, (Y + top) / 2, z1], [W - PASS.half, top - Y, 0.14]);
  cube(into.gunmetal, [0, (LOW + top) / 2, z1], [2 * W, top - LOW, 0.14]);
  for (const s of [-1, 1]) cube(into.steel, [s * (PASS.half + 0.03), (Y + LOW) / 2, z1 - 0.075], [0.06, LOW - Y, 0.012]);
  cube(into.steel, [0, LOW + 0.03, z1 - 0.075], [2 * PASS.half + 0.12, 0.06, 0.012]);
}

// The low, narrow passage on under the fuselage: ribbed, piped overhead, machinery close either
// side, the orange lamp row along the port wall between the ribs and red lights.
function passage(g, own, into, M) {
  const [z0, z1] = PASS.z;
  const W = PASS.half;
  const ribs = [-0.15, 0.55, 1.25, 1.95];

  floor(into.deck, Y, -W, W, z0, z1);
  along(into.machinery, W, z0, z1, Y, LOW, -1);
  along(into.machinery, -W, z0, z1, Y, LOW, 1);
  overhead(into.gunmetal, LOW, -W, W, z0, z1);
  for (const s of [-1, 1]) onWall(into.gunmetal, s, W, 0.04, [Y, Y + 0.12], [z0, z1]);

  // The ribs: posts, a header under the ceiling and a knee at each corner.
  for (const z of ribs) {
    for (const s of [-1, 1]) {
      onWall(into.gunmetal, s, W, 0.08, [Y, LOW], [z - 0.05, z + 0.05]);
      const knee = [s * (W - 0.15), LOW - 0.17, z];
      block(into.gunmetal, knee, [[-s * Math.SQRT1_2, Math.SQRT1_2, 0], [s * Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1]], [0.13, 0.03, 0.045]);
    }
    cube(into.gunmetal, [0, LOW - 0.05, z], [2 * W, 0.1, 0.1]);
  }

  // Pipes overhead, hung under the headers, clear of the middle where the head goes.
  const runs = [[0.52, 3.905, 0.045, 'pipe'], [0.36, 3.89, 0.028, 'steel'], [-0.5, 3.91, 0.05, 'pipe'], [-0.33, 3.885, 0.025, 'gunmetal'], [0.62, 3.88, 0.02, 'steel']];
  for (const [x, y, r, material] of runs) drum(into[material], [x, y, z0], [x, y, z1], r, 8);
  for (const z of ribs) {
    for (const [x, y, r] of runs) cube(into.gunmetal, [x, (y + r + LOW) / 2, z + 0.08], [0.02, LOW - y - r, 0.02]);
  }

  // Port: low cabinets and an upper bank between the ribs, the orange lamp row along the top,
  // red lights, and a conduit dropping to the deck.
  const bays = [[-0.1, 0.5], [0.6, 1.2], [1.3, 1.9], [2.0, 2.6]];
  bays.forEach(([a, b], k) => {
    onWall(into.machinery, 1, W, 0.1, [Y + 0.12, 2.55 + 0.08 * (k % 2)], [a + 0.02, b - 0.02]);
    if (k !== 3) onWall(into.machinery, 1, W, 0.12 + 0.03 * (k % 2), [2.78, 3.42], [a + 0.04, b - 0.04]);
    lampSlot(into, 'orange', [W - 0.002, 3.56, a + 0.07], [W - 0.002, 3.56, b - 0.07], 6, 0.018, [-1, 0, 0]);
  });
  pins(into, [[W - 0.12, 3.3, 0.0], [W - 0.12, 3.3, 0.07], [W - 0.15, 3.3, 0.72], [W - 0.12, 2.82, 1.45]], [-1, 0, 0]);
  louvre(into, [W - 0.12, 3.1, 1.6], [-1, 0, 0], 0.4, 0.46, 6, true);
  drum(into.pipe, [W - 0.05, Y, 2.62], [W - 0.05, 3.5, 2.62], 0.026, 6);
  onWall(into.machinery, 1, W, 0.18, [2.85, 3.4], [2.35, 2.6]);

  // Starboard: cabinets, a junction box with its red lights, a grille, two conduits, and an
  // upper bank aft.
  bays.forEach(([a, b], k) => onWall(into.machinery, -1, W, 0.1, [Y + 0.12, 2.5 + 0.1 * (k % 2)], [a + 0.02, b - 0.02]));
  onWall(into.machinery, -1, W, 0.18, [2.8, 3.38], [0.72, 1.16]);
  pins(into, [[-W + 0.18, 3.28, 0.82], [-W + 0.18, 3.28, 0.88], [-W + 0.18, 3.28, 0.94]], [1, 0, 0]);
  cube(into.orange, [-W + 0.182, 3.18, 1.06], [0.006, 0.025, 0.05]);
  louvre(into, [-W + 0.002, 3.05, 1.6], [1, 0, 0], 0.46, 0.66, 8, false);
  for (const z of [0.65, 0.7]) drum(into.pipe, [-W + 0.12, Y + 0.12, z], [-W + 0.12, LOW - 0.1, z], 0.018, 6);
  onWall(into.machinery, -1, W, 0.13, [2.78, 3.5], [-0.1, 0.5]);
  pins(into, [[-W + 0.13, 3.38, 0.1]], [1, 0, 0]);
  onWall(into.machinery, -1, W, 0.12, [2.8, 3.45], [2.0, 2.6]);
  lampSlot(into, 'orange', [-W + 0.12, 3.35, 2.1], [-W + 0.12, 3.35, 2.5], 7, 0.018, [1, 0, 0]);

  lamp(g, own, into, '#D0D8E2', 2.2, 5, [0, LOW - 0.02, 0.9], [0.3, 0.12], 17);
}

// The hold: its walls, ceiling and frames, the hatch and the ladder up through it, the cages, the
// slab in its rack, the locker and the rifle rack, the charges, the bunk, and its three lamps.
function hold(g, own, into, M) {
  const [z0, z1] = HOLD.z;
  const W = HOLD.half;
  const top = HOLD.ceiling;
  const frames = [3.85, 5.2, 6.55];

  floor(into.deck, Y, -W, W, z0, z1);
  along(into.machinery, W, z0, z1, Y, top, -1);
  along(into.machinery, -W, z0, z1, Y, top, 1);
  across(into.machinery, z1, -W, W, Y, top, -1);
  for (const s of [-1, 1]) across(into.machinery, z0, s * PASS.half, s * W, Y, top, 1);
  across(into.machinery, z0, -PASS.half, PASS.half, LOW, top, 1);
  overhead(into.gunmetal, top, -W, HATCH.x[0], z0, z1);
  overhead(into.gunmetal, top, HATCH.x[1], W, z0, z1);
  overhead(into.gunmetal, top, HATCH.x[0], HATCH.x[1], HATCH.z[1], z1);
  for (const s of [-1, 1]) onWall(into.gunmetal, s, W, 0.04, [Y, Y + 0.12], [z0, z1]);

  // The passage's mouth in the aft wall, framed.
  for (const s of [-1, 1]) onEnd(into.gunmetal, z0, 1, 0.1, s > 0 ? [PASS.half, PASS.half + 0.1] : [-PASS.half - 0.1, -PASS.half], [Y, LOW + 0.1]);
  onEnd(into.gunmetal, z0, 1, 0.1, [-PASS.half - 0.1, PASS.half + 0.1], [LOW, LOW + 0.1]);

  // The frames: posts up the starboard wall, beams across the ceiling, and the pipes run fore and
  // aft under them.
  for (const z of frames) {
    onWall(into.gunmetal, -1, W, 0.1, [Y, top], [z - 0.05, z + 0.05]);
    cube(into.gunmetal, [0, top - 0.04, z], [2 * W, 0.08, 0.12]);
  }
  const runs = [[-1.9, 4.07, 0.042, 'pipe'], [-1.74, 4.09, 0.028, 'steel'], [0.35, 4.08, 0.035, 'pipe'], [1.45, 4.07, 0.04, 'gunmetal'], [-0.6, 4.09, 0.022, 'steel']];
  for (const [x, y, r, material] of runs) drum(into[material], [x, y, z0], [x, y, z1], r, 8);
  cube(into.machinery, [-0.1, 4.13, 4.45], [0.6, 0.14, 0.5]);
  cube(into.machinery, [-1.0, 4.13, 6.05], [0.6, 0.14, 0.5]);
  pins(into, [[-0.2, 4.13, 4.2], [-0.12, 4.13, 4.2], [-0.9, 4.13, 5.8]], [0, 0, -1]);

  // Orange lamp rows high on the starboard wall between the frames, over the forward wall and the
  // aft wall; small red lights about.
  lampSlot(into, 'orange', [-W + 0.002, 4.0, 2.8], [-W + 0.002, 4.0, 3.72], 12, 0.018, [1, 0, 0]);
  lampSlot(into, 'orange', [-W + 0.002, 4.0, 5.32], [-W + 0.002, 4.0, 6.42], 13, 0.018, [1, 0, 0]);
  lampSlot(into, 'orange', [-1.2, 3.96, z1 - 0.002], [1.2, 3.96, z1 - 0.002], 18, 0.018, [0, 0, -1]);
  lampSlot(into, 'orange', [-1.8, 3.2, z0 + 0.002], [-1.0, 3.2, z0 + 0.002], 9, 0.018, [0, 0, 1]);
  pins(into, [[-W + 0.1, 3.6, 3.85], [-W + 0.1, 3.52, 3.85], [-W + 0.1, 3.6, 5.2], [-W + 0.1, 2.6, 5.2]], [1, 0, 0]);

  // The aft wall: a machinery bank either side of the passage, a pipe down beside it.
  onEnd(into.machinery, z0, 1, 0.18, [-1.85, -0.95], [Y, 3.1]);
  onEnd(into.machinery, z0, 1, 0.12, [-2.45, -0.95], [3.3, 3.95]);
  louvre(into, [-1.4, 2.55, z0 + 0.18], [0, 0, 1], 0.6, 0.5, 6, true);
  pins(into, [[-1.0, 2.95, z0 + 0.18], [-1.08, 2.95, z0 + 0.18]], [0, 0, 1]);
  onEnd(into.machinery, z0, 1, 0.22, [1.3, 2.45], [Y, 3.3]);
  onEnd(into.machinery, z0, 1, 0.1, [1.35, 2.45], [3.45, 4.1]);
  pins(into, [[1.4, 3.15, z0 + 0.22], [1.48, 3.15, z0 + 0.22], [2.2, 2.4, z0 + 0.22]], [0, 0, 1]);
  louvre(into, [1.9, 2.75, z0 + 0.22], [0, 0, 1], 0.7, 0.6, 8, false);

  // The port wall from the aft wall to the cages: a machinery bank with red lights.
  onWall(into.machinery, 1, W, 0.22, [Y, 3.6], [2.9, 3.68]);
  onWall(into.plate, 1, W - 0.22, 0.012, [2.6, 3.3], [3.0, 3.58]);
  pins(into, [[W - 0.234, 3.45, 3.1], [W - 0.234, 3.45, 3.18], [W - 0.234, 2.45, 3.5]], [-1, 0, 0]);

  // The forward wall over the bunk: a panelled backing, a shelf with stowed boxes and a lamp
  // under it, and to starboard a machinery bank.
  onEnd(into.panel, z1, -1, 0.04, [-1.3, 1.3], [2.4, 3.3]);
  for (const x of [-0.65, 0, 0.65]) cube(into.black, [x, 2.85, z1 - 0.041], [0.006, 0.86, 0.004]);
  cube(into.gunmetal, [0, 3.45, z1 - 0.15], [2.0, 0.035, 0.3]);
  for (const x of [-0.95, 0.95]) cube(into.gunmetal, [x, 3.38, z1 - 0.1], [0.03, 0.12, 0.2]);
  cube(into.gunmetal, [-0.6, 3.56, z1 - 0.15], [0.4, 0.19, 0.24]);
  cube(into.red, [-0.12, 3.54, z1 - 0.14], [0.3, 0.15, 0.2]);
  cube(into.panel, [0.45, 3.53, z1 - 0.16], [0.45, 0.13, 0.22]);
  cube(into.doorway, [0.3, 3.425, z1 - 0.12], [0.3, 0.008, 0.04]);
  onEnd(into.machinery, z1, -1, 0.2, [-2.45, -1.4], [Y, 3.0]);
  onEnd(into.machinery, z1, -1, 0.12, [-2.45, -1.4], [3.15, 3.75]);
  pins(into, [[-1.6, 2.8, z1 - 0.2], [-1.68, 2.8, z1 - 0.2]], [0, 0, -1]);

  hatch(g, own, into);
  cages(g, own, into, M);
  carbonite(g, own, into, M);
  locker(g, own, into, M);
  charges(g, own, into, M);
  bunk(g, into, M);

  lamp(g, own, into, '#D8DEE6', 3.0, 6, [0, top - 0.02, 3.45], [0.36, 0.14], 23);
  lamp(g, own, into, '#E2D6C8', 2.8, 6, [0.85, top - 0.02, 5.6], [0.36, 0.14], 29);
  lamp(g, own, into, '#C4CFDE', 2.8, 6, [-1.35, top - 0.02, 4.55], [0.36, 0.14], 31);
}

// The hatch in the ceiling over the aft wall to port, its shaft up to the cockpit's floor, its
// coaming, and the ladder up through it.
function hatch(g, own, into) {
  const [x0, x1] = HATCH.x;
  const [z0, z1] = HATCH.z;
  const top = HOLD.ceiling;
  along(into.gunmetal, x0, z0, z1, top, DECK, 1);
  along(into.gunmetal, x1, z0, z1, top, DECK, -1);
  across(into.gunmetal, z1, x0, x1, top, DECK, -1);
  across(into.gunmetal, z0, x0, x1, top, DECK, 1);
  overhead(into.gunmetal, DECK - 0.01, x0, x1, z0, HATCH.floor);
  cube(into.steel, [(x0 + x1) / 2, top - 0.03, z1 + 0.03], [x1 - x0 + 0.12, 0.06, 0.06]);
  for (const x of [x0 - 0.03, x1 + 0.03]) cube(into.steel, [x, top - 0.03, (z0 + z1) / 2 + 0.03], [0.06, 0.06, z1 - z0 + 0.06]);
  cube(into.redLamp, [x1 + 0.08, top - 0.07, z1 - 0.1], [0.03, 0.02, 0.03]);

  // The ladder: two rails close together and seven rungs, held off the aft wall.
  const { x, z, rails, rungs } = LAYOUT.ladder;
  const ladder = part(g, 'slave1-ladder', [x, Y, z]);
  const steel = bin();
  const plate = bin();
  const high = DECK - 0.05 - Y;
  for (const s of [-1, 1]) {
    drum(steel, [(s * rails) / 2, 0, 0], [(s * rails) / 2, high, 0], 0.02, 8);
    for (const y of [0.55, 1.9]) bar(steel, [(s * rails) / 2, y, -0.02], [(s * rails) / 2, y, z0 - z], 0.012, 6);
    cube(plate, [(s * rails) / 2, 0.012, 0], [0.06, 0.024, 0.09]);
  }
  for (let k = 1; k <= rungs; k += 1) {
    const y = ((DECK - Y) * k) / (rungs + 1);
    drum(steel, [-rails / 2, y, 0], [rails / 2, y, 0], 0.016, 6);
  }
  cube(plate, [0, 0.008, 0.25], [0.6, 0.016, 0.4]);
  mesh(ladder, steel, surfaces().steel, 'slave1-ladder-rails');
  mesh(ladder, plate, surfaces().gunmetal, 'slave1-ladder-plates');
  // An unseen plate over the whole ladder and up through the hatch, so pointing anywhere at it
  // finds it.
  const hit = new THREE.Mesh(new THREE.BoxGeometry(rails + 0.2, DECK + 1.0 - Y, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, (DECK + 1.0 - Y) / 2, -0.02);
  hit.name = 'slave1-ladder-hit';
  ladder.add(hit);
}

// Three barred cages along the port wall, each with its floor plate, roof, back plate and a ring
// bolt on it, and a red lamp over its front; the middle cage's bench and its door, hung on its aft
// post.
function cages(g, own, into, M) {
  const [front, back] = CAGES.x;
  const top = Y + CAGES.high;
  const mid = (front + back) / 2;
  const deep = back - front;
  own.cageLamps = [];
  for (const z of CAGES.z) {
    cube(into.gunmetal, [front, (Y + top) / 2, z], [0.07, CAGES.high, 0.07]);
    cube(into.gunmetal, [mid, top - 0.04, z], [deep, 0.08, 0.06]);
    cube(into.gunmetal, [mid, Y + 0.05, z], [deep, 0.1, 0.06]);
    cube(into.steel, [mid, 3.05, z], [deep, 0.035, 0.035]);
    for (let x = front + 0.1; x < back - 0.05; x += 0.1) bar(into.steel, [x, Y + 0.1, z], [x, top - 0.08, z], 0.011, 6);
  }
  for (let k = 0; k < 3; k += 1) {
    const [a, b] = [CAGES.z[k], CAGES.z[k + 1]];
    const c = (a + b) / 2;
    const long = b - a - 0.07;
    cube(into.gunmetal, [front, top - 0.04, c], [0.07, 0.08, long]);
    cube(into.steel, [mid, top - 0.015, c], [deep - 0.04, 0.03, long]);
    cube(into.steel, [mid, Y + 0.015, c], [deep - 0.04, 0.03, long]);
    cube(into.panel, [back - 0.03, (Y + top) / 2, c], [0.04, CAGES.high - 0.1, long]);
    for (const dz of [-0.25, 0.25]) cube(into.black, [back - 0.052, (Y + top) / 2, c + dz], [0.004, CAGES.high - 0.3, 0.006]);
    const ring = [back - 0.06, 3.25, c];
    drum(into.steel, [back - 0.05, ring[1], c], [back - 0.08, ring[1], c], 0.025, 6);
    for (let i = 0; i < 8; i += 1) {
      const t0 = (i / 8) * TAU;
      const t1 = ((i + 1) / 8) * TAU;
      bar(into.steel, [ring[0] - 0.04, ring[1] - 0.06 + Math.cos(t0) * 0.05, c + Math.sin(t0) * 0.05], [ring[0] - 0.04, ring[1] - 0.06 + Math.cos(t1) * 0.05, c + Math.sin(t1) * 0.05], 0.007, 4);
    }
    if (k !== 1) {
      cube(into.gunmetal, [front, Y + 0.05, c], [0.07, 0.1, long]);
      cube(into.steel, [front, 3.05, c], [0.035, 0.035, long]);
      for (let z = a + 0.1; z < b - 0.05; z += 0.1) bar(into.steel, [front, Y + 0.1, z], [front, top - 0.08, z], 0.012, 6);
    }
    const material = lit(LAMP.red);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.035, 0.08), material);
    lens.position.set(front - 0.042, top - 0.04, c);
    g.add(lens);
    own.cageLamps.push(lens);
  }
  // The bench at the middle cage's back.
  cube(into.steel, [back - 0.11, 2.45, 5.25], [0.2, 0.05, 0.8]);
  for (const z of [4.95, 5.55]) cube(into.gunmetal, [back - 0.06, 2.3, z], [0.1, 0.26, 0.04]);

  // The door, hung on the aft post of the middle cage's front: a barred leaf with its lock box.
  const [hx, hz] = CAGE_DOOR.hinge;
  const door = hinge(g, hx, Y, hz);
  door.name = 'slave1-cage-door';
  const frame = bin();
  const bars = bin();
  const lock = bin();
  const w = CELL.wide;
  for (const z of [0.03, w - 0.03]) cube(frame, [0, 1.02, z], [0.05, 1.86, 0.05]);
  for (const y of [0.12, 1.02, 1.92]) cube(frame, [0, y, w / 2], [0.05, 0.06, w - 0.02]);
  for (let z = 0.13; z < w - 0.08; z += 0.09) bar(bars, [0, 0.15, z], [0, 1.9, z], 0.011, 6);
  for (const y of [0.3, 1.6]) drum(bars, [0, y, -0.01], [0, y + 0.16, -0.01], 0.024, 6);
  cube(lock, [-0.035, 1.04, w - 0.1], [0.06, 0.18, 0.11]);
  cube(lock, [0.035, 1.04, w - 0.1], [0.04, 0.12, 0.08]);
  mesh(door, frame, M.gunmetal, 'slave1-cage-door-frame');
  mesh(door, bars, M.steel, 'slave1-cage-door-bars');
  mesh(door, lock, M.panel, 'slave1-cage-door-lock');
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.03), own.cageLamps[1].material);
  key.position.set(-0.07, 1.09, w - 0.1);
  door.add(key);
  own.door = door;
  own.cageOpen = false;
}

// The slab frozen in carbonite, upright in its rack to starboard with its face inboard: a frosted
// block with a raised border round a field of relief, control boxes with their lamps on both sides,
// and the readout across the foot of its face; the rack's plinth, uprights, top clamp and side
// clamps, and the cable down from it.
function carbonite(g, own, into, M) {
  const [sx, sy, sz] = SLAB.at;
  const [deep, tall, wide] = SLAB.size;
  const face = sx + deep / 2;
  const field = face - 0.08;
  const back = sx - deep / 2;
  const foot = sy - tall / 2;
  const head = sy + tall / 2;

  cube(into.carbonite, [(back + field) / 2, sy, sz], [field - back, tall, wide]);
  for (const s of [-1, 1]) cube(into.carbonite, [face - 0.04, sy, sz + s * (wide / 2 - 0.05)], [0.08, tall, 0.1]);
  cube(into.carbonite, [face - 0.04, head - 0.09, sz], [0.08, 0.18, wide - 0.2]);
  cube(into.carbonite, [face - 0.04, foot + 0.15, sz], [0.08, 0.3, wide - 0.2]);
  // The relief: the frozen surface in heaves and drifts across the field, no likeness.
  for (let i = 0; i < 22; i += 1) {
    const y = foot + 0.42 + (tall - 0.7) * hash(i, 3);
    const z = sz + (wide - 0.34) * (hash(i, 4) - 0.5) * (0.6 + 0.4 * hash(i, 9));
    const lift = 0.015 + 0.045 * hash(i, 5);
    if (i % 3 === 0) {
      drum(into.carbonite, [field, y, z], [field + lift, y, z], 0.05 + 0.08 * hash(i, 6), 8);
    } else {
      cube(into.carbonite, [field + lift / 2, y, z], [lift, 0.05 + 0.22 * hash(i, 7), 0.06 + 0.16 * hash(i, 8)]);
    }
  }
  // The control boxes on both sides, and their lamps: red, amber and green.
  own.slabLamps = [lit('#5A1410'), lit('#5A3A14'), lit(GREEN)];
  const lamps = own.slabLamps.map(() => bin());
  for (const s of [-1, 1]) {
    const z = sz + s * (wide / 2 + 0.035);
    for (const y of [foot + 0.55, head - 0.5]) {
      cube(into.panel, [sx, y, z], [0.3, 0.2, 0.07]);
      cube(into.black, [sx, y - 0.04, z + s * 0.036], [0.24, 0.06, 0.004]);
      for (let k = 0; k < 3; k += 1) cube(lamps[k], [sx - 0.09 + 0.09 * k, y + 0.05, z + s * 0.037], [0.04, 0.03, 0.006]);
    }
  }
  lamps.forEach((gathered, k) => mesh(g, gathered, own.slabLamps[k], `slave1-carbonite-lamps-${k}`));

  // The rack.
  cube(into.gunmetal, [sx, Y + 0.025, sz], [0.7, 0.05, wide + 0.15]);
  for (const s of [-1, 1]) {
    cube(into.gunmetal, [back - 0.04, Y + 1.1, sz + s * (wide / 2 + 0.05)], [0.06, 2.2, 0.06]);
    cube(into.gunmetal, [sx - 0.08, sy, sz + s * (wide / 2 + 0.025)], [0.3, 0.1, 0.05]);
    bar(into.black, [sx - 0.1, foot + 0.45, sz + s * (wide / 2 + 0.07)], [back - 0.02, Y + 0.05, sz + s * (wide / 2 + 0.12)], 0.012, 6);
  }
  cube(into.gunmetal, [sx - 0.02, head + 0.03, sz], [0.46, 0.06, wide + 0.15]);

  // The readout across the foot of the face, the part that is worked.
  const panel = part(g, 'slave1-carbonite-panel');
  own.readout = screen(panel, wide - 0.28, 0.22, (pen, w, h) => slabReadout(pen, w, h), [face + 0.002, foot + 0.15, sz], Math.PI / 2, 520);
}

// The weapons locker and the open rifle rack beside it, starboard aft: the locker's two doors on
// their hinges with the rifles and stores inside, and three rifles stood in the rack, the middle
// one able to be lifted out.
function locker(g, own, into, M) {
  const [lx, lz] = LOCKER.at;
  const [hx, hz] = LOCKER.half;
  const back = lx - hx;
  const front = back + 0.48;
  const [a, b] = [lz - hz + 0.02, lz - hz + 0.48];
  const top = 3.9;

  const box = part(g, 'slave1-locker');
  const shell = Object.fromEntries(['gunmetal', 'panel', 'steel', 'red', 'rifle', 'black', 'plate'].map((key) => [key, bin()]));
  for (const z of [a + 0.015, b - 0.015]) cube(shell.gunmetal, [(back + front) / 2, (Y + top) / 2, z], [front - back, top - Y, 0.03]);
  cube(shell.gunmetal, [(back + front) / 2, top - 0.015, (a + b) / 2], [front - back, 0.03, b - a]);
  cube(shell.gunmetal, [(back + front) / 2, Y + 0.04, (a + b) / 2], [front - back, 0.08, b - a]);
  cube(shell.panel, [back + 0.015, (Y + top) / 2, (a + b) / 2], [0.03, top - Y, b - a - 0.06]);
  cube(shell.steel, [(back + front) / 2 - 0.02, 3.36, (a + b) / 2], [0.4, 0.025, b - a - 0.06]);
  cube(shell.red, [back + 0.16, 3.46, a + 0.13], [0.2, 0.17, 0.15]);
  cube(shell.panel, [back + 0.16, 3.44, b - 0.12], [0.22, 0.13, 0.16]);
  cube(shell.steel, [back + 0.2, 3.6, (a + b) / 2], [0.12, 0.035, 0.28]);
  rifle(shell, [back + 0.16, Y + 0.08, a + 0.12]);
  rifle(shell, [back + 0.16, Y + 0.08, b - 0.12]);
  for (const [key, gathered] of Object.entries(shell)) mesh(box, gathered, M[key], `slave1-locker-${key}`);

  // The doors: a leaf on each side, louvred, with a handle at the closing edge.
  own.leaves = [];
  const half = (b - a) / 2;
  for (const [s, z] of [[1, a], [-1, b]]) {
    const leaf = hinge(box, front, Y + 0.08, z);
    const face = bin();
    const slats = bin();
    const grip = bin();
    cube(face, [0.012, (top - Y - 0.12) / 2, (s * half) / 2], [0.024, top - Y - 0.12, half - 0.01]);
    for (let k = 0; k < 6; k += 1) cube(slats, [0.026, 1.25 + k * 0.06, (s * half) / 2], [0.004, 0.022, half * 0.7]);
    bar(grip, [0.05, 0.75, s * (half - 0.04)], [0.05, 0.98, s * (half - 0.04)], 0.009, 6);
    for (const y of [0.75, 0.98]) bar(grip, [0.024, y, s * (half - 0.04)], [0.05, y, s * (half - 0.04)], 0.006, 4);
    cube(grip, [0.026, 0.86, s * (half - 0.04)], [0.004, 0.06, 0.03]);
    mesh(leaf, face, M.plate, 'slave1-locker-leaf');
    mesh(leaf, slats, M.black, 'slave1-locker-louvres');
    mesh(leaf, grip, M.steel, 'slave1-locker-handle');
    own.leaves.push({ leaf, s });
  }

  // The rifle rack: a backboard, the trough their butts stand in, a bar across them, and three
  // rifles.
  const rack = part(g, 'slave1-rifle-rack');
  const fixed = Object.fromEntries(['gunmetal', 'steel', 'rifle', 'black'].map((key) => [key, bin()]));
  const [c, d] = [b + 0.05, lz + hz - 0.01];
  cube(fixed.gunmetal, [back + 0.02, 3.05, (c + d) / 2], [0.04, 1.6, d - c]);
  cube(fixed.gunmetal, [back + 0.12, Y + 0.07, (c + d) / 2], [0.2, 0.14, d - c]);
  cube(fixed.black, [back + 0.12, Y + 0.141, (c + d) / 2], [0.16, 0.004, d - c - 0.04]);
  bar(fixed.steel, [back + 0.2, 3.32, c], [back + 0.2, 3.32, d], 0.012, 6);
  for (const z of [c + 0.02, d - 0.02]) bar(fixed.steel, [back + 0.04, 3.32, z], [back + 0.2, 3.32, z], 0.01, 4);
  const spots = [0.2, 0.5, 0.8].map((f) => c + (d - c) * f);
  rifle(fixed, [back + 0.13, Y + 0.13, spots[0]]);
  rifle(fixed, [back + 0.13, Y + 0.13, spots[2]]);
  for (const [key, gathered] of Object.entries(fixed)) mesh(rack, gathered, M[key], `slave1-rifle-rack-${key}`);
  const holder = part(rack, 'slave1-rifle-held', [back + 0.13, Y + 0.13, spots[1]]);
  own.rifle = new THREE.Group();
  holder.add(own.rifle);
  const loose = { rifle: bin(), steel: bin() };
  rifle(loose, [0, 0, 0]);
  mesh(own.rifle, loose.rifle, M.rifle, 'slave1-rifle');
  mesh(own.rifle, loose.steel, M.steel, 'slave1-rifle-barrel');
}

// The rack of seismic charges, starboard forward: a frame of three shelves, six charges in their
// cradles with a lamp in each one's inboard cap, and the arming panel over them.
function charges(g, own, into, M) {
  const [cx, cz] = CHARGES.at;
  const long = CHARGES.long;
  const [x0, x1] = [cx - 0.27, cx + 0.27];
  const box = part(g, 'slave1-charges');
  const into2 = Object.fromEntries(['gunmetal', 'steel', 'charge', 'bezel', 'panel', 'black'].map((key) => [key, bin()]));
  for (const x of [x0 + 0.03, x1 - 0.03]) {
    for (const z of [cz - long / 2 + 0.04, cz + long / 2 - 0.04]) cube(into2.gunmetal, [x, Y + 0.78, z], [0.05, 1.56, 0.05]);
  }
  for (const y of [Y + 0.1, 2.8, 3.54]) cube(into2.steel, [cx, y, cz], [x1 - x0, 0.03, long - 0.04]);
  own.charges = [];
  for (const shelf of [Y + 0.115, 2.815]) {
    for (const f of [-1, 0, 1]) {
      const z = cz + f * 0.33;
      const y = shelf + 0.13;
      for (const dx of [-0.1, 0.1]) cube(into2.gunmetal, [cx + dx, shelf + 0.03, z], [0.04, 0.06, 0.2]);
      drum(into2.charge, [x0 + 0.06, y, z], [x1 - 0.04, y, z], 0.12, 10);
      for (const x of [x0 + 0.14, x1 - 0.12]) drum(into2.bezel, [x - 0.012, y, z], [x + 0.012, y, z], 0.127, 10);
      drum(into2.panel, [x1 - 0.04, y, z], [x1 - 0.02, y, z], 0.08, 10);
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.035, 0.035), lit(LAMP.red));
      light.position.set(x1 - 0.016, y, z);
      box.add(light);
      own.charges.push(light);
    }
  }
  cube(into2.panel, [x1 - 0.05, 3.3, cz], [0.1, 0.36, 0.7]);
  for (const [key, gathered] of Object.entries(into2)) mesh(box, gathered, M[key], `slave1-charges-${key}`);
  screen(box, 0.62, 0.3, armingPanel, [x1 + 0.001, 3.3, cz], Math.PI / 2, 420);
  // The machinery over the rack.
  onWall(into.machinery, -1, HOLD.half, 0.15, [3.62, 3.92], [cz - long / 2 - 0.05, cz + long / 2 + 0.05]);
}

// The bunk along the forward wall: its steel base, the mattress, a folded blanket and a pillow,
// and the strap rail over it.
function bunk(g, into, M) {
  const [bx, bz] = BED.at;
  const long = BED.long;
  const back = HOLD.z[1];
  const front = back - 0.7;
  const box = part(g, 'slave1-bunk');
  const parts = Object.fromEntries(['gunmetal', 'steel', 'mattress', 'cloth', 'harness', 'black'].map((key) => [key, bin()]));
  cube(parts.gunmetal, [bx, Y + 0.13, (front + back) / 2], [long, 0.26, back - front]);
  cube(parts.black, [bx, Y + 0.13, front - 0.002], [long - 0.3, 0.12, 0.004]);
  cube(parts.steel, [bx, Y + 0.27, front + 0.02], [long, 0.03, 0.05]);
  cube(parts.mattress, [bx, Y + 0.32, (front + back) / 2 + 0.01], [long - 0.08, 0.12, back - front - 0.06]);
  cube(parts.cloth, [bx + long / 2 - 0.4, Y + 0.41, (front + back) / 2], [0.55, 0.07, back - front - 0.1]);
  cube(parts.cloth, [bx + long / 2 - 0.4, Y + 0.46, (front + back) / 2 + 0.02], [0.5, 0.04, back - front - 0.16]);
  cube(parts.mattress, [bx - long / 2 + 0.32, Y + 0.43, back - 0.25], [0.42, 0.1, 0.36]);
  bar(parts.steel, [bx - long / 2 + 0.1, 2.95, back - 0.06], [bx + long / 2 - 0.1, 2.95, back - 0.06], 0.014, 6);
  for (const f of [-0.3, 0.05, 0.4]) {
    const x = bx + f * long;
    cube(parts.harness, [x, 2.72, back - 0.07], [0.06, 0.46, 0.012]);
    cube(parts.steel, [x, 2.5, back - 0.07], [0.07, 0.04, 0.02]);
  }
  for (const [key, gathered] of Object.entries(parts)) mesh(box, gathered, key === 'harness' ? surfaces().harness : M[key], `slave1-bunk-${key}`);
}

///////////////
// Controls, and every frame aboard
///////////////

const SHOW = { red: new THREE.Color(LAMP.red), amber: new THREE.Color(LAMP.amber), green: new THREE.Color(GREEN), orange: new THREE.Color(LAMP.orange) };
const DIM = [new THREE.Color('#5A1410'), new THREE.Color('#5A3A14'), new THREE.Color(GREEN)];
const OFF = new THREE.Color('#141414');

// Redraw the slab's readout.
function showReadout(own, p) {
  const map = own?.readout?.material?.map;
  const canvas = map?.image;
  const pen = canvas?.getContext?.('2d');
  if (!pen) return;
  slabReadout(pen, canvas.width, canvas.height, p);
  map.needsUpdate = true;
}

export const controls = [
  {
    id: 'hold-ramp',
    part: 'slave1-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Door control: open or shut the door',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pad) own.pad.position.x = own.padRest - 0.012 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'hold-cage',
    part: 'slave1-cage-door',
    kind: 'door',
    label: 'Cage door: open or shut',
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.door) return;
      own.cageOpen = !!state?.on;
      const e = ease(p);
      const swung = own.cageOpen ? e : 1 - e;
      own.door.rotation.y = CELL.open * swung;
      // The doorway is passable once the door is well open, and the leaf stops whoever walks
      // into it while it stands out in the hold.
      if (swung > 0.6) CAGE_DOOR.shut.low = Infinity;
      else delete CAGE_DOOR.shut.low;
      if (swung > 0.2) delete CAGE_DOOR.open.low;
      else CAGE_DOOR.open.low = Infinity;
    },
  },
  {
    id: 'hold-carbonite',
    part: 'slave1-carbonite-panel',
    kind: 'panel',
    label: 'Carbonite: check the hibernation readout',
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.slabLamps) return;
      own.checking = p < 1;
      // Each lamp blinks red, then amber, then holds green.
      const stage = p < 1 / 3 ? SHOW.red : p < 2 / 3 ? SHOW.amber : SHOW.green;
      const on = p >= 2 / 3 || Math.floor(p * 18) % 2 === 0;
      for (const material of own.slabLamps) material.color.copy(on ? stage : OFF);
      const drawn = p < 1 ? Math.floor(p * 30) : 'done';
      if (own.drawn !== drawn) {
        own.drawn = drawn;
        showReadout(own, p < 1 ? p : null);
      }
    },
  },
  {
    id: 'hold-locker',
    part: 'slave1-locker',
    kind: 'door',
    label: 'Weapons locker: open or shut',
    seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.leaves) return;
      const e = ease(p);
      const open = state?.on ? e : 1 - e;
      for (const { leaf, s } of own.leaves) leaf.rotation.y = s * 1.75 * open;
    },
  },
  {
    id: 'hold-rifles',
    part: 'slave1-rifle-rack',
    kind: 'rack',
    label: 'Rifle rack: lift a rifle out or put it back',
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.rifle) return;
      const e = ease(p);
      const out = state?.on ? e : 1 - e;
      own.rifle.position.set(0.32 * out, 0.3 * out, 0);
      own.rifle.rotation.z = -0.45 * out;
    },
  },
  {
    id: 'hold-charges',
    part: 'slave1-charges',
    kind: 'panel',
    label: 'Seismic charges: run the arming check',
    seconds: 3.0,
    move: (p, own) => {
      if (!own?.charges) return;
      // Each charge in turn shows amber, then holds green; once all have answered they go back to
      // red, safe.
      const step = Math.floor(p * (own.charges.length + 0.5));
      own.charges.forEach((light, i) => {
        const shows = p >= 1 ? SHOW.red : i < step ? SHOW.green : i === step && Math.floor(p * 24) % 2 === 0 ? SHOW.amber : SHOW.red;
        light.material.color.copy(shows);
      });
    },
  },
  {
    id: 'hold-bunk',
    part: 'slave1-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Bunk: sit',
    seat: BUNK,
  },
  { id: 'hold-ladder', part: 'slave1-ladder', kind: 'ladder', act: 'go', label: 'Ladder: climb to the cockpit', to: { ...LADDER.up, seconds: 2.6, how: 'climb' } },
];

// The door control's lamp says whether the door is open; each lamp stutters for a moment once in
// a while; the slab's lamps glow low, the green one breathing; the orange rows and the cage lamps
// go red while a session waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own?.lamps) return;
  const ajar = Math.min(1, Math.max(0, drive.ajar ?? 0));
  own.sill.color.copy(ajar >= 0.97 ? SHOW.green : SHOW.amber);

  for (const { light, base, lens, seed } of own.lamps) {
    const dip = flicker(t, seed);
    if (light.intensity === base * dip) continue;
    light.intensity = base * dip;
    lens.material.color.copy(lens.userData.colour).multiplyScalar(0.35 + 0.65 * dip);
  }

  const alarm = !!drive.cloister;
  const flash = 0.5 + 0.5 * Math.sin(t * TAU * 1.2);
  if (alarm) own.running.color.copy(SHOW.orange).lerp(SHOW.red, flash);
  else own.running.color.copy(SHOW.orange);
  own.cageLamps.forEach((lens, i) => {
    if (alarm) lens.material.color.copy(SHOW.red).multiplyScalar(0.3 + 0.7 * flash);
    else lens.material.color.copy(i === 1 && own.cageOpen ? SHOW.green : SHOW.red);
  });

  if (!own.checking) {
    own.slabLamps.forEach((material, k) => material.color.copy(DIM[k]));
    own.slabLamps[2].color.multiplyScalar(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * Math.PI * 0.8)));
  }
}

///////////////
// Outside, while boarding
///////////////

// The warm light of the doorway, seen from the ramp while the owner boards: a glow in the opening
// and the light it throws down the head of the ramp, both as bright as the door is open (the door
// is gear.js's, `parts.door`, which slides up DOOR.lift as it opens).
export function cockpit(g, m, parts = {}) {
  const howOpen = () => (parts?.door ? Math.min(1, Math.max(0, parts.door.position.y / DOOR.lift)) : 1);
  // A soft glow laid flat in the doorway's plane, so nothing cuts it with a straight edge.
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (pen, w, h) => {
      const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255, 220, 170, 0.9)');
      r.addColorStop(0.4, 'rgba(255, 170, 90, 0.35)');
      r.addColorStop(1, 'rgba(255, 140, 60, 0)');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
    }),
    color: '#FFC890',
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  }));
  halo.position.set(0, DOOR.sill + DOOR.high * 0.5, DOOR.z - 0.08);
  halo.scale.set(2.4, 2.6, 1);
  halo.raycast = () => {};
  g.add(halo);

  // The spill down the tread: brightest at the sill, fading over a metre and a half.
  const long = 1.6;
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.2, long), new THREE.MeshBasicMaterial({
    map: canvasTex(16, 128, (pen, w, h) => {
      const r = pen.createLinearGradient(0, 0, 0, h);
      r.addColorStop(0, 'rgba(255, 150, 80, 0)');
      r.addColorStop(1, 'rgba(255, 190, 120, 0.55)');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
    }),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  const mid = DOOR.z - long / 2;
  spill.position.set(0, tread(mid) + 0.02, mid);
  spill.rotation.x = -Math.PI / 2 - Math.atan2(DOOR.sill - tread(DOOR.z - 1), 1);
  spill.raycast = () => {};
  g.add(spill);

  for (const [made, most] of [[halo, 0.5], [spill, 1]]) {
    made.onBeforeRender = () => {
      made.material.opacity = most * howOpen();
    };
  }
  return {};
}
