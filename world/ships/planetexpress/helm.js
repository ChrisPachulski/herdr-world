// The helm: what the ship is flown from, on the bridge (refs/planetexpress/board.md, frames 21, 22,
// 23, 26, 27 and 29). This file places it and builds what moves, lights or answers to a hand; the
// room's own materials are bridge.js's, and it builds the rest round these parts. The window band's
// glass across the front, a live window (userData.outside); the captain's chair's place in the middle
// of the room (21, 26); the control column's place just ahead of it, with the three lamps on its
// panel and, on its starboard side, the course-home button under its flip guard (22, 27); and on its
// port side the throttle's post, its needle, its two lamps and the pivot the paddles turn on (29). The
// warm key light hangs over the room behind the chair, so the chair, the column and the stations'
// faces are lit from where the owner comes in.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: the bridge's area is bridge.js's
//   build({ zones })       builds into zones.bridge and returns what idle moves
//   controls               the captain's chair (the helm), the throttle (depart), course home
//   idle(t, own, drive)    the throttle's follow-through and its needle, the guard, the lamps and the
//                          home button
import { THREE, basic, sign, text } from '../../../storyboard/rig.js';
import { roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { PAL, FACE, lit, cel } from './kit.js';
import { HELM, LAYOUT } from './plan.js';
import { glazing, drawn } from './bridge.js';

export const AREAS = [];
export const DOORWAYS = [];

const ROOM = LAYOUT.bridge;
// The key light, warm, high over the room behind the chair.
const KEY = { color: PAL.lamp, power: 2.4, reach: 9, at: [0, 2.2, 7.9] };
// The column's panel (22, 27): its height, how far back toward the chair it stands from the column's
// middle, and its lean; and the course-home button's plate on the column, turned out to starboard.
const PANEL = { at: [0, 0.757, -0.09], lean: 0.34 };
const HOME = { at: [-0.215, 0.83, -0.155], turn: -2.31 };
// The throttle stand (29): its place, its width and depth, its panel's height at front and back, how
// far its edges are rolled over, and how far it stands proud of that width and depth.
const STAND = { at: ROOM.throttle, wide: 0.26, deep: 0.36, front: 0.78, back: 0.86, roll: 0.034, proud: 0.012 };
// The paddles: where they turn on the stand's panel, and their turn about x at rest (leaning back
// toward the captain), given by a push, and at full throw.
const THROTTLE = { at: [-0.035, 0.042, -0.065], rest: -0.35, give: 0.35, full: 0.45 };
const NEEDLE = { at: [-0.098, 0.042, 0.036], run: 0.124 }; // the needle at the foot of the throttle's scale, and how far it runs along it
const GUARD = { shut: 0, open: -1.9 };                   // the flip guard over the course-home button: its turn about x
const PLATE = { wide: 0.12, high: 0.14, corner: 0.02, rim: 0.011 }; // the course-home button's plate, and the raised rim round it
const BUTTON = 0.012;                                    // the course-home button's rise off its plate
const HOME_DIM = '#5A1A14';                              // the course-home button, unlit
const HOME_LIT = new THREE.Color('#FF5A3E');             // and glowing while the ship is set for home
const HOME_OFF = new THREE.Color(HOME_DIM);
const POST = '#3D4045';                                  // the throttle's post (29)

///////////////
// The home plate
///////////////

// The plate round the course-home button: its name, stencilled.
function homePlate(pen, w, h) {
  pen.fillStyle = '#1B1A2B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.hazard;
  pen.lineWidth = h * 0.06;
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  text(pen, 'HOME', w * 0.5, h * 0.88, { font: `800 ${Math.round(h * 0.16)}px ${FACE}`, color: '#FFE2B8', align: 'center', track: '2px' });
}

///////////////
// Rounded shapes
///////////////

// A closed outline through `points`, each of its corners turned on a curve that starts `r` short of it.
function rounded(points, r, path = new THREE.Shape()) {
  const corners = points.map(([x, y]) => new THREE.Vector2(x, y));
  const short = (from, to) => from.clone().add(to.clone().sub(from).setLength(r));
  corners.forEach((corner, i) => {
    const into = short(corner, corners.at(i - 1));
    const out = short(corner, corners[(i + 1) % corners.length]);
    if (i) path.lineTo(into.x, into.y);
    else path.moveTo(into.x, into.y);
    path.quadraticCurveTo(corner.x, corner.y, out.x, out.y);
  });
  path.closePath();
  return path;
}

// The corners of a rectangle w by h round the origin.
const rectangle = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

// A drawing's flat card cut to rounded corners.
const roundCard = (w, h, r) => drawn(new THREE.ShapeGeometry(rounded(rectangle(w, h), r), 3), w, h);

// A push button facing +z, `r` across its middle and `deep` through, its face rolled over at the edge.
function pushButton(r, deep) {
  const roll = deep * 0.4;
  const edge = Array.from({ length: 3 }, (_, i) => {
    const a = (Math.PI / 2) * (i / 2);
    return new THREE.Vector2(r - roll + roll * Math.cos(a), deep / 2 - roll + roll * Math.sin(a));
  });
  return new THREE.LatheGeometry([new THREE.Vector2(r, -deep / 2), ...edge, new THREE.Vector2(0, deep / 2)], 20).rotateX(Math.PI / 2);
}

///////////////
// The window's glass
///////////////

// The window band's glass, seen from inside: a live window.
function glass(zone) {
  const pane = new THREE.Mesh(glazing(), basic('#CFEFFF', { opacity: 0.1, side: THREE.DoubleSide, fog: false }));
  pane.name = 'pe-window';
  pane.userData.outside = 'window';
  zone.add(pane);
  return pane;
}

///////////////
// The chair, the column and the throttle
///////////////

function groupAt(parent, [x, y, z]) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A small lit block on a panel, blinking (idle).
function lamp(parent, size, color, at) {
  const mesh = new THREE.Mesh(roundedBox(...size, 0.005), lit(color));
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

// The captain's chair's place (21, 26), the part the owner points at to sit.
function chair(zone) {
  const [x, z] = ROOM.chair;
  const seat = groupAt(zone, [x, 0, z]);
  seat.name = 'pe-captain-chair';
  return seat;
}

// The control column's place (22, 27): its panel, leaning back toward the chair, with the three
// lamps; and on its starboard side the course-home button on its plate under the flip guard.
function column(zone) {
  const [x, z] = ROOM.pedestal;
  const group = groupAt(zone, [x, 0, z]);
  const panel = groupAt(group, PANEL.at);
  panel.rotation.x = PANEL.lean;
  const lamps = [PAL.green, PAL.yellow, PAL.red].map((color, k) => lamp(panel, [0.02, 0.014, 0.01], color, [-0.137 + k * 0.034, 0.064, -0.088]));

  const home = groupAt(group, HOME.at);
  home.name = 'pe-home';
  home.rotation.y = HOME.turn;
  const { wide, high, corner, rim } = PLATE;
  const plate = sign(home, wide, high, homePlate, { z: 0.002, ppm: 700 });
  plate.geometry.dispose();
  plate.geometry = roundCard(wide, high, corner);
  const roll = 0.003;
  const raised = rounded(rectangle(wide - roll * 2, high - roll * 2), corner - roll);
  raised.holes.push(rounded(rectangle(wide - (rim - roll) * 2, high - (rim - roll) * 2), corner - rim + roll, new THREE.Path()));
  const frame = new THREE.ExtrudeGeometry(raised, { depth: 0.002, bevelEnabled: true, bevelSize: roll, bevelThickness: roll, bevelSegments: 1, curveSegments: 3 });
  home.add(new THREE.Mesh(smoothed(frame, 0.9), cel(PAL.hazard)));
  const button = new THREE.Mesh(pushButton(0.025, 0.02), basic(HOME_DIM, { fog: false }));
  button.position.set(0, 0.012, BUTTON);
  home.add(button);
  const guard = new THREE.Group();
  guard.position.set(0, 0.052, 0.03);
  home.add(guard);
  const cover = new THREE.ExtrudeGeometry(rounded(rectangle(0.07, 0.07), 0.014), { depth: 0.02, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 4 });
  const lid = new THREE.Mesh(cover.translate(0, 0, -0.01), basic('#E0B030', { opacity: 0.55, fog: false }));
  lid.position.set(0, -0.04, 0);
  guard.add(lid);
  return { column: group, panel, home, lamps, button, guard };
}

// The throttle's stand (29), on the column's port side: a dark post whose head slopes up toward the
// window; on the head the pivot the paddles turn on (the part the owner pulls), the needle and two lamps.
function throttle(zone) {
  const [x, z] = STAND.at;
  const group = groupAt(zone, [x, 0, z]);
  const { wide, deep, front, back, roll, proud } = STAND;
  // the post's outline seen from the side, drawn in by the roll of its edges less the 0.012 it stands
  // proud of its width and depth; its foot runs on under the deck, so the roll there is out of sight
  const inset = roll - proud;
  const side = rounded([[-deep / 2 + inset, -inset], [deep / 2 - inset, -inset], [deep / 2 - inset, back - inset], [-deep / 2 + inset, front - inset]], 0.02);
  const body = new THREE.ExtrudeGeometry(side, { depth: wide - inset * 2, bevelEnabled: true, bevelSize: roll, bevelThickness: roll, bevelSegments: 3, curveSegments: 3 });
  body.translate(0, 0, inset - wide / 2).rotateY(-Math.PI / 2);
  group.add(new THREE.Mesh(smoothed(body, 0.9), cel(POST, { floor: 0.35 })));
  const top = groupAt(group, [0, (front + back) / 2 + 0.013, 0]);
  top.rotation.x = -Math.atan2(back - front, deep);
  const pointer = new THREE.Shape([[-0.011, -0.008], [0.011, -0.008], [0, 0.011]].map(([px, py]) => new THREE.Vector2(px, py)));
  const needle = new THREE.Mesh(new THREE.ShapeGeometry(pointer).rotateX(-Math.PI / 2), basic('#10140F', { fog: false }));
  needle.position.set(...NEEDLE.at);
  top.add(needle);
  const pivot = groupAt(top, THROTTLE.at);
  pivot.name = 'pe-throttle';
  pivot.rotation.x = THROTTLE.rest;
  // the lamps sit on the foot of the buttons' strip, clear of the red button's ring
  const lamps = [PAL.green, PAL.red].map((color, k) => lamp(top, [0.016, 0.01, 0.016], color, [0.095 + k * 0.02, 0.0345, -0.1335]));
  return { top, throttle: pivot, needle, lamps };
}

///////////////
// build
///////////////

export function build({ zones }) {
  const zone = zones.bridge;
  const pane = glass(zone);
  const seat = chair(zone);
  const helm = column(zone);
  const lever = throttle(zone);
  const key = new THREE.PointLight(KEY.color, KEY.power, KEY.reach, 1.2);
  key.position.set(...KEY.at);
  zone.add(key);
  return {
    pane,
    seat,
    column: helm.column,
    panel: helm.panel,
    home: helm.home,
    top: lever.top,
    throttle: lever.throttle,
    needle: lever.needle,
    button: helm.button,
    guard: helm.guard,
    lamps: [...helm.lamps, ...lever.lamps],
    key,
    lever: { angle: THROTTLE.rest, pushed: 0, at: null },
    homing: false,
    last: null,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'bridge-helm',
    part: 'pe-captain-chair',
    kind: 'seat',
    act: 'sit',
    label: "Captain's chair: sit at the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'bridge-throttle',
    part: 'pe-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: fire the dark matter engine',
    seconds: 0.5,
    // The push only gives: the rest of its throw comes as the ship lifts and burns (idle).
    move: (p, own) => {
      if (!own?.throttle) return;
      own.lever.pushed = THROTTLE.give * (1 - (1 - p) ** 2);
      own.throttle.rotation.x = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * Math.max(own.lever.pushed, own.lever.level ?? 0);
    },
  },
  {
    id: 'bridge-home',
    part: 'pe-home',
    kind: 'button',
    act: 'home',
    label: 'Course: home to Planet Express',
    seconds: 0.9,
    // The guard lifts, the button goes in and comes out, and the guard drops back over it.
    move: (p, own) => {
      if (!own?.guard) return;
      own.guard.rotation.x = GUARD.open * (between(p, 0, 0.3) - between(p, 0.75, 1));
      own.button.position.z = BUTTON - 0.01 * (between(p, 0.35, 0.45) - between(p, 0.55, 0.7));
      if (p >= 1) own.homing = true;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// How far through its throw the throttle stands for what the ship is doing: up with the lift, full
// through the burn, easing back once it is out, and home at rest.
function throttleFor(drive) {
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  if (phase === 'lift') return THROTTLE.give + (1 - THROTTLE.give) * 0.5 * flight;
  if (phase === 'jump') return 1;
  if (phase === 'drop' || phase === 'land') return 0.5 * flight;
  return 0;
}

export function idle(t, own, drive = {}) {
  if (!own?.throttle) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  // The paddles follow the flight, a little behind it, and the push's give fades once flying; the
  // needle on the scale reads where they stand.
  const want = throttleFor(drive);
  own.lever.level = (own.lever.level ?? 0) + (want - (own.lever.level ?? 0)) * Math.min(1, dt * 3);
  if ((drive.phase ?? 'docked') !== 'docked') own.lever.pushed = Math.max(0, own.lever.pushed - dt * 0.5);
  const thrown = Math.max(own.lever.pushed, own.lever.level);
  own.throttle.rotation.x = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * thrown;
  own.needle.position.x = NEEDLE.at[0] + NEEDLE.run * thrown;
  // The lamps step in a fixed pattern; the course-home button glows, pulsing, while the ship is
  // set for home, from the press until it is back on its berth.
  own.lamps.forEach((lamp, k) => {
    lamp.visible = Math.floor(t * 1.5 + k * 1.7) % 3 !== 0;
  });
  if (drive.phase === 'docked' && drive.outside !== 'orbit') own.homing = false;
  const glowing = own.homing ? 0.65 + 0.35 * Math.sin(t * Math.PI * 2 * 0.8) : 0;
  own.button.material.color.copy(HOME_OFF).lerp(HOME_LIT, glowing);
}
