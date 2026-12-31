// The cockpit, as the show has it (frames 31 to 34 of the reference board): modelled in Blender
// (blender/cockpit.py, cockpit.glb) and put into the room here. The hatch from ops in its rails
// under three ring frames, Alex's crash couch in its blue-lit hoops facing the wall of displays, the
// second couch beside it, and no window: the hull cameras' pictures are on the displays.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room; the pictures on three of the displays and the bracket over the planet in one of them; the
// lower face of the pedestal, with the course, the thrust and the juice; the projection before the
// pilot, or the three panes of glass in its place; and the throttle by his left hand.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the cockpit's zone and returns what idle moves
//   controls                 the pilot's couch (the helm), the throttle (take her out), the nav (the
//                            course home), the second couch, the pilot's glass and comms
//   idle(t, own, drive)      the couches, the throttle and the readouts through the burn, and the
//                            lamps in battle
import { THREE, basic, std, text } from '../../../storyboard/rig.js';
import { roundedBox } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, COCKPIT, inCockpit } from './plan.js';
import { hitBox, FACE, SCREEN as INK, LAMPS } from './kit.js';
import { read, deckModel, roomLamps, flatGlass, pane, livePane, shaft, pictureOn } from './model.js';
import { redraw, ink } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.cockpit;
export const DOORWAYS = WAYS.cockpit;

const BYTES = await read(new URL('./cockpit.glb', import.meta.url));

const TINTS = { panel_map: '#576E8E', plate_map: '#7592B0' };  // the paint under the baked pictures: blender/cockpit.py's 2.6 and 3 times as light, as the file's shade is a third of what was baked

const PAINT = {
  pearl: { color: '#435478' },                      // the couches' shells, darker than the file has them, as they stand against the displays
  edge: { color: '#8093AB' },                       // and the ribs' folded edges, which else outshine the lamps on them (still 31)
};

const PI = Math.PI;

// The lamps that light the room, at the model's own fittings: the cyan frame round the displays, the
// panel of white glass over the couches, the hoops either side of the pilot, the ring frames' chips,
// and the red banks at the sides.
const both = (x, y, z, rest) => [{ at: [x, y, z], ...rest }, { at: [-x, y, z], ...rest }];
const ROOM_LAMPS = [
  { at: [0, 2.26, 3.2], color: '#D6DCF2', power: 1.6, reach: 4 },
  { at: [0, 1.5, 4.0], color: '#7CC0EE', power: 1.0, reach: 4 },
  { at: [0, 1.95, 0.95], color: '#3EA4E0', power: 1.08, reach: 5 },
  ...both(1.0, 1.9, 4.3, { color: '#36A0DE', power: 1.0, reach: 4 }),
  ...both(0.87, 1.4, 2.13, { color: '#36A0DE', power: 0.75, reach: 4 }),
  { at: [0, 1.0, 0.55], color: '#6FB4E0', power: 0.6, reach: 2 },
  ...both(1.72, 1.1, 3.3, { color: '#FF1A48', power: 1.8, reach: 2.8 }),
];
const WHITE = 2;                                    // the first of them, the white glass overhead and the displays' own light, which stay as they are at battle stations
// The fittings that turn red at battle stations; the white glass stays white, turned down.
const BATTLE = /^lamp_(blue|ice|green)/;
const DIMMED = { lamp_white: 0.3, lamp_opal: 0.5 };  // and how much of its light it keeps then: the ribbed panes let less through

///////////////
// Live faces
///////////////

// Where each display's pictures are on its glass, as fractions across it from the left and up it,
// and the hull camera in each: with no name, the forward telescope's. The model draws eight pictures in
// colour there. On the berth only the telescope's is live, in the first of its display's three, and the
// other seven are the model's; away from it the named cameras' live pictures lie over theirs.
const THIRDS = [[0.048, 0.349], [0.349, 0.648], [0.648, 0.952]];
const PICTURES = {
  screen_1: { up: [0.47, 0.86], views: [['port', THIRDS[0]], ['nadir', THIRDS[1]], ['starboard', THIRDS[2]]] },
  screen_4: { up: [0.47, 0.86], views: [[null, THIRDS[0]]] },
  screen_5: { up: [0.04, 0.68], views: [['landing', [0.048, 0.5]], ['port', [0.5, 0.952]]] },
};

// The hull pictures the model draws there in colour, for the hull cameras' display in ops: the sheet
// they are all on, and where each lies on it, from the left and from the foot.
const SHEET = { screen_1: [0, 0], screen_5: [0, 0.4] };   // each display's corner of the sheet, a quarter of it across and two fifths up
export const hullSheet = () => pictureOn(BYTES, 'screen_glass');
export const HULL_PICTURES = Object.fromEntries(['screen_5', 'screen_1'].flatMap((name) => {
  const { up, views } = PICTURES[name];
  return views.map(([view, across]) => [view, { u: across.map((k) => SHEET[name][0] + 0.25 * k), v: up.map((k) => SHEET[name][1] + 0.4 * k) }]);
}));

// The bracket the ship puts on the planet in orbit, over the telescope's picture.
function bracketFace(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = LAMPS.amber;
  pen.lineWidth = Math.max(2, h * 0.02);
  const [x0, x1, y0, y1, l] = [w * 0.34, w * 0.66, h * 0.3, h * 0.94, h * 0.14];
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(x, y + dy * l);
    pen.lineTo(x, y);
    pen.lineTo(x + dx * l, y);
    pen.stroke();
  }
  text(pen, 'ORBIT LOCKED', w * 0.5, h * 0.16, { font: `700 ${Math.round(h * 0.13)}px ${FACE}`, color: LAMPS.amber, align: 'center', base: 'middle', track: '1px' });
}

// The pedestal's lower face: the course, plotted home or not, the thrust the crew are under in
// gravities, and whether the juice is running.
const flightFace = ({ navLit, g, juice }) => (pen, w, h) => {
  pen.fillStyle = '#03060C';
  pen.fillRect(0, 0, w, h);
  for (const [i, color] of ['#3C8FA4', '#2FD98A', '#3C8FA4', '#9CC4D4', '#9CC4D4'].entries()) {
    pen.fillStyle = i === 1 && !navLit ? '#1D5C48' : color;
    pen.fillRect(w * 0.035, h * (0.08 + i * 0.18), w * 0.11, h * 0.12);
  }
  // The course: the berth, the flip half way and the port, joined up once it is plotted.
  const line = navLit ? INK.amber : '#2C6874';
  pen.strokeStyle = line;
  pen.lineWidth = Math.max(1.5, h * 0.018);
  pen.beginPath();
  pen.moveTo(w * 0.24, h * 0.48);
  pen.quadraticCurveTo(w * 0.56, h * 0.12, w * 0.9, h * 0.48);
  pen.stroke();
  for (const [x, y] of [[0.24, 0.48], [0.57, 0.3], [0.9, 0.48]]) {
    pen.fillStyle = '#03060C';
    pen.fillRect(w * x - h * 0.05, h * y - h * 0.05, h * 0.1, h * 0.1);
    pen.strokeRect(w * x - h * 0.05, h * y - h * 0.05, h * 0.1, h * 0.1);
  }
  text(pen, navLit ? 'COURSE: HOME' : 'COURSE: —', w * 0.2, h * 0.1, { font: ink(h, 0.11, 700), color: navLit ? INK.amber : INK.caption, base: 'middle', track: '1px' });
  text(pen, `THRUST ${g.toFixed(1)} G`, w * 0.2, h * 0.8, { font: ink(h, 0.15, 700), color: g >= 3 ? LAMPS.amber : INK.caption, base: 'middle', track: '1px' });
  pen.fillStyle = juice ? LAMPS.amber : '#2A1A08';
  pen.fillRect(w * 0.76, h * 0.72, w * 0.19, h * 0.16);
  text(pen, 'JUICE', w * 0.855, h * 0.8, { font: ink(h, 0.11, 700), color: juice ? '#1A0E02' : '#7A5A2A', align: 'center', base: 'middle', track: '1px' });
};
const redrawFlight = (own) => redraw(own.flightFace, flightFace(own));

///////////////
// Building
///////////////

// Takes away the fixed faces before a display's glass from v0 to v1 up it, the pictures' width across:
// those lying wholly within 4 cm of it.
function unlouvre(nodes, glass, [v0, v1]) {
  const corners = [glass.point(THIRDS[0][0], v0), glass.point(THIRDS[2][1], v1)];
  const [low, high] = [Math.min, Math.max].map((least, k) => [0, 1, 2].map((d) => least(corners[0][d], corners[1][d]) + (k ? 1 : -1) * (d === 2 ? 0.04 : 0.004)));
  for (const { geometry } of nodes.cockpit.children) {
    const { position } = geometry.attributes;
    const before = (i) => ['getX', 'getY', 'getZ'].every((get, d) => position[get](i) > low[d] && position[get](i) < high[d]);
    const kept = [];
    const { array } = geometry.index;
    for (let i = 0; i < array.length; i += 3) if (![0, 1, 2].every((k) => before(array[i + k]))) kept.push(array[i], array[i + 1], array[i + 2]);
    if (kept.length < array.length) geometry.setIndex(kept);
  }
}

// The throttle, on its quadrant outboard of the pilot's left arm: a lever with a red band round its grip.
function buildThrottle(root) {
  const steel = std('#7F8C96', { rough: 0.38, metal: 0.55 });
  const dark = std('#1A222B', { rough: 0.6, metal: 0.2 });
  const red = std('#8E1C22', { rough: 0.5, metal: 0.1 });
  const part = (parent, material, w, h, d, x, y, z, radius = 0.008) => {
    const made = new THREE.Mesh(roundedBox(w, h, d, radius, 2), material);
    made.position.set(x, y, z);
    parent.add(made);
  };
  const [x, y, z] = [0.445, 0.84, 3.1];
  part(root, dark, 0.07, 0.07, 0.24, x, y, z, 0.014);
  part(root, steel, 0.09, 0.022, 0.05, x - 0.05, y - 0.03, z);       // the bracket to the couch's arm
  part(root, steel, 0.016, 0.008, 0.2, x, y + 0.036, z, 0.003);      // its slot's edge
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  root.add(pivot);
  part(pivot, steel, 0.016, 0.13, 0.016, 0, 0.075, 0, 0.005);
  part(pivot, dark, 0.075, 0.034, 0.034, 0, 0.15, 0, 0.015);
  part(pivot, red, 0.018, 0.037, 0.037, 0, 0.15, 0, 0.016);
  pivot.rotation.x = -0.5;
  return pivot;
}

export function build({ zones, parts }) {
  const zone = zones.cockpit;
  const model = deckModel(zone, BYTES, { at: COCKPIT.at, mirror: 1.0, least: 0.027, tints: TINTS, paint: PAINT, gain: { lamp_blue: 0.75, lamp_opal: 1.25, screen_holo: 0.6, screen_glass: 0.8 } });
  const { root, nodes, materials } = model;
  const own = {
    model, couches: {}, sat: null, satAt: -Infinity, now: 0, burnAt: null, navLit: 0, g: 1, juice: false,
    lights: roomLamps(zone, COCKPIT.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
    glass: glowing(materials, /^lamp_(white|opal)$/),
  };
  parts.spine.lights.cockpit = own.lights;          // spine.js's idle gives them the ship's cast with every other deck's

  // The hatch down toward ops, and the one overhead the ladder behind the second couch climbs to.
  shaft(root, COCKPIT.well, -0.02, -1.1);
  shaft(root, COCKPIT.overhead, 2.72, 3.5);

  // The couches, the pilot's with the keys on its arms, and a box to point at round each.
  for (const [key, name, more] of [['pilot', 'roci-pilot', ['screen_arm_left', 'screen_arm_right']], ['second', 'roci-couch-copilot', []]]) {
    const { node, eye } = COCKPIT[key];
    const couch = nodes[node];
    for (const face of more) couch.add(nodes[face]);
    own.couches[key] = { couch, box: hitBox(zone, name, 0.7, 1.1, 0.9, eye[0], eye[1] - 0.45, eye[2] + 0.1) };
  }

  // The hull cameras' pictures, over the ones the model's displays are drawn with, and the louvres the
  // model has before the upper ones taken off: they stripe the pictures.
  for (const name of ['screen_1', 'screen_4']) unlouvre(nodes, flatGlass(nodes[name], 'screen_glass'), [0.33, PICTURES[name].up[1]]);
  own.away = [];
  for (const [name, { up: [v0, v1], views }] of Object.entries(PICTURES)) {
    const glass = flatGlass(nodes[name], 'screen_glass');
    for (const [view, [u0, u1]] of views) {
      const picture = pane(root, glass, basic('#101C29', { fog: false }), { u0, u1, v0, v1, off: 0.003 });
      picture.userData.outside = 'screen';
      if (view) {
        picture.userData.view = view;
        picture.visible = false;
        own.away.push(picture);
      } else {
        picture.name = 'roci-scope';
        own.bracket = livePane(root, glass, bracketFace, { u0, u1, v0, v1, off: 0.005, ppm: 900, transparent: true });
        own.bracket.visible = false;
      }
    }
  }

  // The pedestal's lower face, and the box round both of its faces that plots the course home.
  own.flightFace = livePane(root, flatGlass(nodes.screen_trim_2, 'screen_glass'), flightFace(own), { off: 0.003, ppm: 2600 });
  hitBox(zone, 'roci-nav-cockpit', 0.26, 0.24, 0.1, ...inCockpit([0.014, 0.965, 4.3]));

  // Before the pilot: the projection, up while he is in his couch, or in its place the panes of
  // glass he works with his hand.
  own.projection = nodes.screen_projection;
  own.projection.visible = false;
  own.panes = [nodes.screen_touch, nodes.screen_wing_1, nodes.screen_wing_2];
  for (const node of own.panes) node.visible = false;
  hitBox(zone, 'roci-touch-toggle', 0.46, 0.2, 0.06, ...inCockpit([-0.12, 1.31, 3.24]));

  own.pivot = buildThrottle(root);
  hitBox(zone, 'roci-throttle', 0.16, 0.3, 0.3, ...inCockpit([0.46, 0.95, 3.1]));

  // Comms: the keys on his right arm, and the lamp that blinks on them.
  own.commsLamp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.012), basic(LAMPS.amber, { fog: false }));
  own.commsLamp.position.set(-0.32, 0.956, 3.325);
  nodes.couch_pilot.add(own.commsLamp);
  hitBox(zone, 'roci-comms', 0.16, 0.14, 0.18, ...inCockpit([-0.32, 0.94, 3.28]));

  hitBox(zone, 'roci-ladder-down-cockpit', 0.96, 0.5, 0.96, ...inCockpit([0, 0.1, 0.5]));
  return own;
}

///////////////
// Controls
///////////////

const sitIn = (key) => (p, own) => {
  if (!own) return;
  own.sat = key;
  own.satAt = own.now;
};
const seatOf = ({ eye, look, stand }, more = {}) => ({ eye, look, stand, ...more });

export const controls = [
  {
    id: 'cockpit-pilot',
    part: 'roci-pilot',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's couch: take the helm",
    seat: seatOf(COCKPIT.pilot, { helm: true }),
    move: sitIn('pilot'),
  },
  {
    id: 'cockpit-burn',
    part: 'roci-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: light the drive and burn',
    seconds: 0.6,
    move: (p, own) => {
      if (own?.pivot) own.pivot.rotation.x = -0.5 + 0.9 * Math.sin((PI / 2) * p);
    },
  },
  {
    id: 'cockpit-nav',
    part: 'roci-nav-cockpit',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the course home',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p >= 1 && !own.navLit) {
        own.navLit = 1;
        redrawFlight(own);
      }
    },
  },
  {
    id: 'cockpit-copilot',
    part: 'roci-couch-copilot',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's couch: strap in",
    seconds: 0.6,
    seat: seatOf(COCKPIT.second),
    move: sitIn('second'),
  },
  {
    id: 'cockpit-touch',
    part: 'roci-touch-toggle',
    kind: 'screen',
    label: 'Pilot display: switch flight view',
    seconds: 0.18,
    move: (p, own, state) => {
      if (!own?.panes || p < 1) return;
      for (const node of own.panes) node.visible = !!state?.on;
    },
  },
  {
    id: 'cockpit-comms',
    part: 'roci-comms',
    kind: 'screen',
    act: 'sessions',
    label: 'Comms: every session',
  },
];

///////////////
// Every frame
///////////////

// The thrust the crew are under, in gravities, to a tenth.
function gravities({ phase, now }) {
  if (phase === 'jump') return Math.round((0.3 * now.spool + 7 * now.push + 2 * now.kick) * 10) / 10;
  if (phase === 'lift' || phase === 'land') return 1.2;
  return phase === 'orbit' || phase === 'drop' ? 0 : 1;
}

// The couches shudder on their mounts under the drive, and the one the owner lies in is put out of
// the pointer's reach; the throttle follows the drive; the pedestal shows the thrust, its juice lamp
// firing while it is hard; the planet's bracket is up in orbit; comms' lamp blinks; and the fittings
// go amber as the drive spools and red at battle stations.
export function idle(t, own, drive = {}) {
  if (!own?.couches) return;
  own.now = t;
  const cast = castOf(t, own, drive);
  const { phase, now, shudder } = cast;
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = null;
  for (const [key, { couch, box }] of Object.entries(own.couches)) {
    couch.position.x = 0.5 * shudder;
    box.visible = !(drive.seated && own.sat === key);
  }
  lit(own, cast, (i) => i < WHITE);
  for (const { material, rest } of own.glass) material.color.copy(rest).multiplyScalar(cast.battle ? DIMMED[material.name] : 1);
  if (phase === 'jump' || phase === 'lift') own.pivot.rotation.x = -0.5 + 0.9 * Math.max(now.push, phase === 'lift' ? 0.4 : 0);
  const g = gravities(cast);
  const juice = now.push > 0.2 && Math.floor(t * 4) % 2 === 0;
  const navLit = phase === 'docked' ? 0 : own.navLit;
  if (g !== own.g || juice !== own.juice || navLit !== own.navLit) {
    Object.assign(own, { g, juice, navLit });
    redrawFlight(own);
  }
  own.projection.visible = !!drive.seated && own.sat === 'pilot' && !own.panes[0].visible;
  own.bracket.visible = phase === 'orbit';
  for (const picture of own.away) picture.visible = (drive.outside ?? 'hangar') !== 'hangar';
  own.commsLamp.visible = t % 1.6 < 0.8;
}
