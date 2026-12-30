// The galley, as the show has it (frames 35 to 37 of the reference board): modelled in Blender
// (blender/galley.py, galley.glb) and put into the room here. The lit table laid for six across the
// mess, the kitchen's bay past it with its round and oval plant windows, the crew passage down one
// side, and the communications display over its bed of plants on the wall.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, the feed on the display, a cup under the coffee machine, the dark of the ladder's well over
// and under the landing before the entry, and the lift's door and the cargo door, which slide.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the galley's zone and returns what idle moves
//   controls                 the coffee machine, the display, a seat at the table, the cargo access
//   idle(t, own, drive)      the display's feed, and the lamps in battle
import { THREE, basic, canvasTex, fitFont, std, text } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, GALLEY, inGalley } from './plan.js';
import { hitBox, hash, part, lifted, screenFrame, FACE, SCREEN as INK, LAMPS } from './kit.js';
import { read, deckModel, roomLamps, glassOf, livePane, shaft } from './model.js';
import { redraw } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.galley;
export const DOORWAYS = WAYS.galley;

const BYTES = await read(new URL('./galley.glb', import.meta.url));

const PI = Math.PI;
const CUP = 0.1;                                    // a cup's height
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// The lamps that light the room, at the model's own fittings: the strips in the mess's ceiling and
// the passage's, the table's glass, the two plant windows, the kitchen's shelves, the cyan strip at
// the arch, and the strip over the landing.
const ROOM_LAMPS = [
  { at: [-0.8, 1.9, 2.4], color: '#BFD6EA', power: 3.6, reach: 6 },
  { at: [0.0, 1.45, 4.7], color: '#DCEBEC', power: 2.6, reach: 4.5 },
  { at: [2.35, 1.9, 1.2], color: '#BFD6EA', power: 2.6, reach: 4.5 },
  { at: [2.35, 1.9, 4.4], color: '#BFD6EA', power: 2.6, reach: 4.5 },
  { at: [-1.15, 1.54, 8.4], color: '#E6F6FA', power: 2.0, reach: 4 },
  { at: [-2.5, 1.54, 6.8], color: '#E6F6FA', power: 1.8, reach: 3.5 },
  { at: [-1.1, 1.9, 7.0], color: '#C3DAEC', power: 2.7, reach: 4.5 },
  { at: [1.0, 1.2, 5.6], color: '#6CCBF0', power: 1.4, reach: 2.6 },
  { at: [0.2, 2.1, -0.5], color: '#8FD8F2', power: 4.0, reach: 3.5 },
  { at: [-3.2, 1.0, 3.9], color: '#A8DDF0', power: 1.8, reach: 2.6 },
];
const PLANTS = [4, 5];                              // the plant windows' own light, which stays white at battle stations
const BATTLE = /^lamp(Strip|Ice|Shelf|Dot)/;

///////////////
// The display's feed
///////////////

const px = (size, weight = 600) => `${weight} ${Math.round(size)}px ${FACE}`;

// An incoming relay with no picture: the dim field, its static and its scan lines, all drawn here.
function incomingRelay(pen, left, top, width, tall, time) {
  pen.save();
  pen.translate(left, top);
  pen.scale(width, tall);
  pen.beginPath();
  pen.rect(0, 0, 1, 1);
  pen.clip();
  const fade = pen.createLinearGradient(0, 0, 0.9, 1);
  fade.addColorStop(0, '#291F1F');
  fade.addColorStop(0.49, '#413432');
  fade.addColorStop(1, '#0E2630');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 115; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(12,19,24,0.22)' : 'rgba(179,176,153,0.16)';
    pen.fillRect(hash(3801 + i), hash(5601 + i), 0.005 + 0.016 * hash(4201 + i), 0.006);
  }
  pen.fillStyle = 'rgba(2,11,19,0.24)';
  for (let i = 2; i < 48; i += 2) pen.fillRect(0, (i + time * 2 % 2) / 48, 1, 0.005);
  pen.restore();
}

// The ship's news, in the relay's place.
function newsFace(pen, w, h) {
  screenFrame(pen, w, h, 'SHIPNET  ·  NEWS');
  pen.fillStyle = INK.amber;
  pen.fillRect(w * 0.82, h * 0.1, w * 0.12, h * 0.1);
  text(pen, 'LIVE', w * 0.88, h * 0.155, { font: px(h * 0.07, 700), color: INK.glass, align: 'center', base: 'middle' });
  // A picture of Jupiter beside the headlines.
  const [cx, cy, r] = [w * 0.2, h * 0.55, h * 0.26];
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.clip();
  ['#C9A27A', '#E6D2B2', '#A8774F', '#E1C9A2', '#B98A5E', '#EAD8BC', '#9C6C47'].forEach((band, i) => {
    pen.fillStyle = band;
    pen.fillRect(cx - r, cy - r + (i * 2 * r) / 7, 2 * r, (2 * r) / 7 + 1);
  });
  pen.fillStyle = '#B5523A';
  pen.beginPath();
  pen.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.2, r * 0.11, 0, 0, PI * 2);
  pen.fill();
  pen.restore();
  const lines = [
    ['0412', 'ICE HAULER CANTERBURY LOST'],
    ['0398', 'MCRN FLEET HOLDS AT JUPITER'],
    ['0371', 'CERES RAISES WATER RATION'],
    ['0355', 'TYCHO: NAUVOO ON SCHEDULE'],
    ['0340', 'PIRACY WARNING FOR THE BELT'],
  ];
  lines.forEach(([stamp, words], i) => {
    const y = h * (0.34 + i * 0.12);
    text(pen, stamp, w * 0.42, y, { font: px(h * 0.055, 600), color: INK.dim, base: 'middle', track: '1px' });
    text(pen, words, w * 0.5, y, { font: fitFont(pen, words, w * 0.45, Math.round(h * 0.06), FACE, 600, 1), color: i === 0 ? INK.caption : '#9FB8C0', base: 'middle', track: '1px' });
  });
}

const relay = (time) => (pen, w, h) => incomingRelay(pen, 0, 0, w, h, time);

///////////////
// Building
///////////////

// A cup under the nearer coffee machine's spout, the stream of coffee into it, the coffee rising in
// it and the steam off it; none of them there until one is poured. Places in the model.
const SPOUT = [-1.722, 1.15, 8.55];
const TRAY = 0.945;
function buildCup(root) {
  const enamel = std('#D9DEE0', { rough: 0.45, side: THREE.DoubleSide, flat: false });
  const brown = std('#3B2416', { rough: 0.3 });
  const [x, y, z] = SPOUT;
  const cup = new THREE.Group();
  cup.position.set(x, TRAY, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, CUP, 28, 1, true), enamel);
  body.position.y = CUP / 2;
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.03, 28), enamel);
  base.rotation.x = -PI / 2;
  base.position.y = 0.004;
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.033, 28), brown);
  surface.rotation.x = -PI / 2;
  cup.add(body, base, surface);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 10, 1, true), brown);
  stream.position.set(x, y, z);
  const wisp = canvasTex(32, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const steamMat = basic('#C9D3DA', { opacity: 0, additive: true, side: THREE.DoubleSide, fog: false });
  steamMat.map = wisp;
  const steam = new THREE.Group();
  for (const turn of [0, PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.16), steamMat);
    plane.rotation.y = turn;
    plane.position.y = 0.08;
    steam.add(plane);
  }
  steam.position.set(x, TRAY + CUP, z);
  for (const part of [cup, surface, stream, steam]) part.visible = false;
  root.add(cup, stream, steam);
  return { cup, surface, stream, steam, steamMat };
}

export function build({ zones, parts }) {
  const zone = zones.galley;
  const model = deckModel(zone, BYTES, { at: GALLEY.at, gain: { lampStrip: 1.25, lampTable: 0.62 } });
  const { root, nodes, materials } = model;
  const own = {
    model, now: 0, burnAt: null, relayAt: 0, news: false,
    lights: roomLamps(zone, GALLEY.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
    coffee: { ...buildCup(root), glass: materials.screenCoffee, rest: materials.screenCoffee.color.clone() },
  };
  parts.spine.lights.galley = own.lights;           // spine.js's idle gives them the ship's cast with every other deck's
  hitBox(zone, 'roci-coffee', 0.5, 0.42, 0.5, ...inGalley([-1.8, 1.13, 8.48]));

  const feed = glassOf(nodes.screen_wall, 'screenFeed');
  own.feed = livePane(root, feed, relay(0), { off: 0.002, ppm: 560 });
  hitBox(zone, 'roci-galley-comms', 0.12, 0.62, 1.36, ...inGalley([-3.46, 1.753, 3.9]));

  const [x, , z] = GALLEY.seat.eye;
  own.seat = hitBox(zone, 'roci-table', 0.5, 0.9, 0.6, x, inGalley([0, 0.5, 0])[1], z);

  // The landing's ladder in its well, up and down, and its lift; and the door to the dorsal cargo access.
  const { well, liftDoor, cargoDoor } = GALLEY;
  shaft(root, well, -0.28, -1.3);
  shaft(root, well, 2.83, 3.3);
  hitBox(root, 'roci-ladder-up-galley', 0.66, 1.1, 0.16, well.at[0], 1.85, -2.34);
  hitBox(root, 'roci-ladder-down-galley', 0.66, 1.1, 0.16, well.at[0], 0.7, -2.34);
  const slides = (node, { at: [x, z], half }, name) => {
    hitBox(root, name, half * 2, 2.1, 0.16, x, 1.08, z);
    return [Object.assign(node, { userData: { rest: 0, side: 1, travel: half * 2 } })];
  };
  parts.spine.lifts.galley = slides(nodes.lift_door, liftDoor, 'roci-lift-galley');
  own.cargo = slides(nodes.cargo_door, cargoDoor, 'roci-galley-cargo');
  return own;
}

///////////////
// Controls and every frame
///////////////

// The coffee machine pouring a cup, at p of the pour: the cup drops onto the tray, the stream runs
// and the cup fills, and the steam rises off it and fades. The machine's displays are amber while
// it brews and green for a while when it is done.
function pour(p, own) {
  const c = own?.coffee;
  if (!c) return;
  const [x, spout, z] = SPOUT;
  const fill = ease(0.22, 0.75, p);
  c.cup.visible = true;
  c.cup.position.y = TRAY + 0.1 * (1 - ease(0, 0.12, p));
  const level = 0.012 + fill * (CUP - 0.025);
  c.surface.visible = fill > 0.01;
  c.surface.position.y = level;
  const surfaceY = TRAY + level;
  const bottom = p < 0.26 ? spout - (spout - surfaceY) * ease(0.2, 0.26, p) : surfaceY;
  const top = p < 0.72 ? spout : spout - (spout - surfaceY) * ease(0.72, 0.77, p);
  const long = top - bottom;
  c.stream.visible = p > 0.2 && long > 0.003;
  c.stream.scale.y = Math.max(long, 0.001);
  c.stream.position.set(x, (top + bottom) / 2, z);
  const rise = ease(0.6, 1, p);
  c.steam.visible = p > 0.6 && p < 1;
  c.steam.position.y = TRAY + CUP + 0.02 + rise * 0.12;
  c.steam.scale.setScalar(0.7 + rise * 0.6);
  c.steamMat.opacity = 0.45 * bump(0.6, 0.72, 1, p);
  c.glass.color.set(p < 0.78 ? LAMPS.amber : LAMPS.green);
  c.doneAt = p >= 1 ? own.now : null;
}

export const controls = [
  {
    id: 'galley-coffee',
    part: 'roci-coffee',
    kind: 'button',
    label: 'Coffee machine: pour a cup',
    seconds: 3.5,
    move: pour,
  },
  {
    id: 'galley-comms',
    part: 'roci-galley-comms',
    kind: 'screen',
    label: 'Communications: switch between live feed and ShipNet',
    move: (p, own, state) => {
      if (p < 1 || !own?.feed) return;
      own.news = !!state.on;
      redraw(own.feed, own.news ? newsFace : relay(own.now));
    },
  },
  {
    id: 'galley-table',
    part: 'roci-table',
    kind: 'seat',
    act: 'sit',
    label: 'Galley table: sit down',
    seat: { eye: GALLEY.seat.eye, look: GALLEY.seat.look, stand: GALLEY.seat.stand },
  },
  {
    id: 'galley-cargo',
    part: 'roci-galley-cargo',
    kind: 'door',
    act: 'go',
    label: 'Dorsal cargo access: go through',
    seconds: 1.4,
    to: GALLEY.toCargo,
    move: (p, own) => part(own?.cargo, lifted(p)),
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.feed) return;
  own.now = t;
  if (drive.zone === 'galley' && !own.news && t >= own.relayAt) {
    redraw(own.feed, relay(t));
    own.relayAt = t + 0.28;
  }
  const c = own.coffee;
  if (c.doneAt != null && t - c.doneAt > 20) {
    c.doneAt = null;
    c.glass.color.copy(c.rest);
  }
  own.seat.visible = !(drive.seated && drive.zone === 'galley');
  lit(own, castOf(t, own, drive), (i) => PLANTS.includes(i));
}
