// The bridge, as the show's later bridge draws it (refs/planetexpress/board.md, frames 21 to 27), with
// the first season's side stations (20): a squarish room under the nose, its green walls curving in
// over the head to a darker ceiling of recessed panels and long yellow-green tube lights; across the
// front the low window band (the window strip on top of the nose, seen from inside) under a heavy
// ceiling overhang edged with blue oval light strips and round green lamps (22, 28), the two boxy
// monitors hung over it with the magenta triangle lamps between them, a camera on its ribbed cable
// (20) and a hose hanging at the right (23); under the window the low ledge with its tan panels, its
// glowing sill line and its rail (22, 28). To port the radar station, its yellow scope with
// cross-hairs and its red key strip (20); to starboard the station with the screen, the two orange
// levers and the keyboard (20, 22, 23); a crew seat before each. Aft, the green riveted wall with the
// arched blue double door, its white triangle and its dark frame (24), the ship's grey eye panel
// with its red lens beside it, and the fuse box and its conduits (21, 25); the red cylinders on
// their bracket on the starboard wall (21, 26); red and tan panels on the side walls (20); and the
// round side windows, the hull's first two portholes each side (25). The window's glass, the
// captain's chair, the control column and the throttle are helm.js's.
//
// The port monitor is the room's monitor: it lists the sessions. The starboard one plots the
// course; the starboard station's screen reads out what the ship is doing.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the bridge, and its door from the hall
//   build({ zones })       builds into zones.bridge and returns what idle moves
//   controls               the crew seats, the session display, the master caution
//   idle(t, own, drive)    the door, the screens, the radar's sweep, the lamps, the caution, and
//                          the fill light in the burn
import { THREE, std, basic, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { SOURCE, FACE, lit, batch, hash, cushion, cel, rivets, tube, behind } from './kit.js';
import { OWN, GROW, MAIN, LAYOUT, DOOR_BLOCKS, WIN, MONITOR, toRoom, onSkin, angleAt, roofAt, winAt, stripeY, normalAt } from './plan.js';
import { SECONDS as BURN, shine } from './darkmatter.js';

const TAU = Math.PI * 2;
const ROOM = LAYOUT.bridge;
const AFT = ROOM.bulkhead;                               // the bulkhead's after face, the doorway's plane
const FORE = AFT + 0.18;                                 // its forward face; the door's leaves slide between the two
const Z0 = AFT - 0.02;                                   // where the lining begins, just behind the bulkhead
const LIFT = -0.04;                                      // the lining and the window's glass inside the hull's skin, hull metres (helm.js's glass agrees)
const FOOT = -0.03;                                      // the lining's foot, just under the deck
const CEIL = LAYOUT.ceiling;                             // the ceiling, at most
const DOOR = { half: ROOM.door[0] / 2, high: ROOM.door[1], z: (AFT + FORE) / 2 };
DOOR.spring = DOOR.high - DOOR.half;                     // where the arch springs from its jambs
const FRAME = 0.1;                                       // the door frame's width round the opening
const TRAVEL = DOOR.half + 0.06;                         // how far each leaf slides
const OPEN = 0.45;                                       // seconds the door takes to open or shut
const LEDGE = ROOM.ledge;                                // the low ledge under the window
// The bridge's colours, read off the frames: the walls' green, the darker ceiling and its panels,
// the deck, the green riveted bulkhead (24), the door's blue and its frame (24), the stations'
// bodies and tops (20, 22), the ledge's green top (28), the tan panels and the crew seats (22, 23),
// the red cylinders (21), the hose (23).
const TONE = {
  wall: '#4E9270',
  ceiling: '#2F5A4A',
  panel: '#24453A',
  deck: '#4F6A5E',
  bulkhead: '#4E8C64',
  door: '#2E6F88',
  doorFrame: '#2B4D5C',
  dash: '#14232B',
  mark: '#C9CED2',
  stationDark: '#1E4644',
  stationTop: '#6A8578',
  ledge: '#5FAE86',
  tan: '#A68F55',
  seat: '#8A7A3E',
  tank: '#962A33',
  steel: '#8E979C',
  grey: '#6E767C',
  eye: '#666A7C',
  hose: '#56343A',
  housing: '#2B4A3E',
  monitor: '#3C6660',
  rail: '#8A3026',
  orange: '#E07A36',
  scope: '#D6BE3E',
  keys: '#C2363A',
};
// The window strip's edges in the room: its head over the middle, its outer ends raked back, and
// its sill's outer ends.
const HEAD_OUT = toRoom(winAt(WIN.half, 0))[2];
const SILL_OUT = toRoom(winAt(WIN.half, 1))[2];
// The lining's rows aft of the window's raked ends and alongside the window, and its columns up
// each wall.
const ROWS = { aft: 22, side: 20, round: 16 };
// The ceiling's columns across the window's width, hull x: the end panes and the middle one.
const ACROSS = [
  ...[0, 1, 2, 3, 4, 5].map((k) => -WIN.half + ((WIN.half - WIN.mid) * k) / 6),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => -WIN.mid + (2 * WIN.mid * k) / 8),
  ...[0, 1, 2, 3, 4, 5, 6].map((k) => WIN.mid + ((WIN.half - WIN.mid) * k) / 6),
];
// The crew seats and their stations: each seat turned toward its desk, the desk turned to face it.
const CREW_EYE = 1.2;                                    // a seated crew member's eye over the floor
const CREW = ROOM.crew.map(([x, z], k) => {
  const desk = ROOM.stations.find((station) => station.side === Math.sign(x)).at;
  return {
    id: k ? 'bridge-seat-stbd' : 'bridge-seat-port',
    name: k ? 'pe-seat-stbd' : 'pe-seat-port',
    side: Math.sign(x),
    at: [x, z],
    desk,
    yaw: Math.atan2(desk[0] - x, desk[1] - z),
  };
});
const DESK = { w: 0.95, d: 0.5, front: 0.74, back: 0.86 };   // a station's desk: its width, its depth, its top's height at front and back
// The two monitors hung over the window (20, 23), the port one the room's monitor (MONITOR): held a
// little aft of and under that point, so their housings clear the glass falling away from the head.
const SCREENS = [1, -1].map((side) => ({ side, at: [side * Math.abs(MONITOR[0]), MONITOR[1] - 0.23, MONITOR[2] - 0.33], tilt: 0.2 }));
const SCREEN = { w: 0.4, h: 0.3 };                       // the monitors' screens
// The red cylinders on the starboard wall (21, 26). The hull's first porthole on that side stands
// where LAYOUT puts them, so they sit just forward of it, between it and the next.
const TANKS = { at: [ROOM.tanks[0], 7.94], y: [1.42, 1.66], r: 0.105, long: 0.44 };
// The light: the cool fill off the window, and the light off the walls so nothing faces black.
const FILL = { color: '#CFEFE6', power: 1.6, reach: 5.5, at: [0, 1.5, 10.0] };
const AIR = { sky: '#E8F4EC', ground: '#33413B', power: 0.6 };
const PHASE = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'DARK MATTER DRIVE', drop: 'ARRIVING', land: 'LANDING', orbit: 'IN ORBIT' };
const STATE_HUE = { blocked: '#FF5A4A', done: '#6DFFA8', unknown: '#FFD24A', working: '#6CC6FF', idle: '#A8C8BC' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const GLOW = '#E6FFF4';                                  // the screens' text, green-white

// The bridge's area, with the block this file adds: the red cylinders at head height on the
// starboard wall. The plan's blocks (the door's among them) are kept as they are.
export const AREAS = OWN.bridge.areas.map((area) => ({
  ...area,
  blocks: [...area.blocks, { at: [TANKS.at[0] + 0.05, TANKS.at[1]], half: [0.25, TANKS.long / 2 + 0.08] }],
}));
export const DOORWAYS = OWN.bridge.doorways;

///////////////
// Where things go
///////////////

const toHull = (z) => z / GROW;
// A point of the lining: the skin at room z and angle a round the section, inside it by LIFT, in
// the room's coordinates, held under the ceiling.
function liningAt(z, a) {
  const p = toRoom(onSkin(toHull(z), a, LIFT));
  p[1] = Math.min(p[1], CEIL);
  return p;
}
// The angle round the section at room z where the lining meets the deck, on a side (1 port, -1
// starboard); and the angle of the roof over hull x.
const footAngle = (z, side) => angleAt(toHull(z), MAIN + FOOT / GROW, side);
const overAngle = (z, x) => angleAt(toHull(z), roofAt(Math.abs(x), toHull(z)), x >= 0 ? 1 : -1);
// Where the window's head is over hull x, room z.
const headAt = (x) => toRoom(winAt(x, 0))[2];
// The ceiling's point over room x (no further out than the window's edge) at room z, `drop` under it.
function ceilingAt(x, z, drop = 0) {
  const p = liningAt(z, overAngle(z, x / GROW));
  return [p[0], p[1] - drop, p[2]];
}
// The lining's point at room z and height y on a side, `inset` in from it, for what hangs on the walls.
function wallAt(z, y, side, inset = 0) {
  const a = angleAt(toHull(z), MAIN + y / GROW, side);
  const p = liningAt(z, a);
  const n = normalAt(toHull(z), a);
  return [p[0] - n.x * inset, p[1] - n.y * inset, p[2] - n.z * inset];
}
// The matrix that sets a part at `at`, its +z turned to `ahead`, `up` kept as near up as it can.
function facing(at, ahead, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...ahead).normalize();
  const x = new THREE.Vector3(...up).cross(z).normalize();
  const y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}
// A group set on the deck at room [x, z], turned to yaw.
function standing(zone, [x, z], yaw = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  zone.add(group);
  return group;
}
// The part of a polygon [[x, y], ...] with x at most `most` (Sutherland-Hodgman).
function clipX(points, most) {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (a[0] <= most) out.push(a);
    if ((a[0] <= most) !== (b[0] <= most)) {
      const k = (most - a[0]) / (b[0] - a[0]);
      out.push([most, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return out;
}
const shapeOf = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
// A grid of points [rows][columns] as triangles, appended to `position` and `index`.
function sheet(grid, position, index) {
  const start = position.length / 3;
  const cols = grid[0].length;
  for (const row of grid) for (const p of row) position.push(...p);
  for (let i = 0; i < grid.length - 1; i += 1) {
    for (let j = 0; j < cols - 1; j += 1) {
      const a = start + i * cols + j;
      const b = a + cols;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}
function surface(position, index, material, name) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  if (name) made.name = name;
  return made;
}
// Bars along a run of points, into a batch.
function run(kit, points, w, h, material) {
  for (let i = 0; i < points.length - 1; i += 1) kit.bar(points[i], points[i + 1], w, h, material, 0.02);
}

///////////////
// Drawings
///////////////

// Lines across a screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The sessions: every session of the spaces berthed, its state lamp, its name and its state.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#081210';
  pen.fillRect(0, 0, w, h);
  const u = w / 512;
  pen.fillStyle = 'rgba(124,224,176,0.16)';
  pen.fillRect(0, 0, w, 56 * u);
  text(pen, 'SESSIONS', 18 * u, 40 * u, { font: `700 ${Math.round(32 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(3 * u)}px` });
  const phase = PHASE[view.phase] ?? 'DOCKED';
  text(pen, phase, w - 18 * u, 40 * u, { font: fitFont(pen, phase, w * 0.46, Math.round(24 * u), FACE, 600, 2), color: '#FFC9A8', align: 'right', track: `${Math.round(2 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.58, { font: fitFont(pen, words, w * 0.9, Math.round(44 * u), FACE, 700, 1), color: GLOW, align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.58, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: GLOW, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 70 * u) / most;
    shown.forEach((entry, i) => {
      const y = 66 * u + slot * (i + 0.66);
      const hue = STATE_HUE[entry.status] ?? STATE_HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(28 * u, y - 9 * u, 9 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(24 * u)}px ${FACE}`;
      const room = w - 70 * u - pen.measureText(word).width - 24 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 48 * u, y, { font: fitFont(pen, name, room, Math.round(30 * u), FACE, 700, 0), color: GLOW });
      text(pen, word, w - 18 * u, y, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, 66 * u + slot * (most - 0.34), { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: GLOW, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The course plot: Earth on the left, the destination on the right, and the course between them.
// Docked, the ship sits on Earth at the company's dock; on the way out the course is drawn and the
// ship runs along it with the burn; in orbit it goes round the destination; with the course set
// for home the course runs back the other way.
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#071311';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(124,224,176,0.2)';
  pen.lineWidth = Math.max(1, h / 300);
  for (let x = 0; x <= w; x += w / 10) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y <= h; y += h / 7) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const earth = [w * 0.2, h * 0.64];
  const there = [w * 0.8, h * 0.44];
  const r = h * 0.11;
  pen.fillStyle = '#3D7FB5';
  pen.beginPath();
  pen.arc(...earth, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#6DCB8E';
  pen.beginPath();
  pen.arc(earth[0] - r * 0.3, earth[1] - r * 0.2, r * 0.45, 0, TAU);
  pen.fill();
  pen.fillStyle = '#D98A4E';
  pen.beginPath();
  pen.arc(...there, r * 0.85, 0, TAU);
  pen.fill();
  text(pen, 'EARTH', earth[0], earth[1] + r + h * 0.1, { font: `700 ${Math.round(h * 0.08)}px ${FACE}`, color: GLOW, align: 'center', track: '2px' });
  const bow = (k) => {
    const [a, b] = view.home ? [there, earth] : [earth, there];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * h * 0.2];
  };
  const plotted = view.phase !== 'docked' || view.home;
  if (plotted) {
    pen.strokeStyle = view.home ? '#FFD24A' : '#FF8A5C';
    pen.lineWidth = h * 0.025;
    pen.setLineDash([h * 0.05, h * 0.04]);
    pen.beginPath();
    for (let k = 0; k <= 24; k += 1) pen.lineTo(...bow(k / 24));
    pen.stroke();
    pen.setLineDash([]);
  }
  let ship = view.home ? there : earth;
  if (view.phase === 'orbit') {
    const a = view.t * 0.8;
    ship = [there[0] + Math.cos(a) * r * 1.6, there[1] + Math.sin(a) * r * 1.6];
    pen.strokeStyle = 'rgba(230,255,244,0.5)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(...there, r * 1.6, 0, TAU);
    pen.stroke();
  } else if (plotted && view.phase !== 'docked') {
    ship = bow(view.along);
  }
  pen.fillStyle = '#FF4B3E';
  pen.beginPath();
  pen.arc(...ship, h * 0.045, 0, TAU);
  pen.fill();
  const head = view.home ? 'COURSE: HOME' : view.phase === 'docked' ? 'DOCKED: NEW NEW YORK' : 'COURSE: DELIVERY';
  text(pen, 'NAV', w * 0.05, h * 0.15, { font: `800 ${Math.round(h * 0.1)}px ${FACE}`, color: '#FFC9A8', track: '2px' });
  text(pen, head, w * 0.95, h * 0.15, { font: fitFont(pen, head, w * 0.7, Math.round(h * 0.09), FACE, 700, 2), color: GLOW, align: 'right', track: '2px' });
  scan(pen, w, h);
}

// The starboard station's readout: what the ship is doing, and its dark matter, hull and cargo.
function drawStatus(pen, w, h, view) {
  pen.fillStyle = '#0A1A2A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(108,198,255,0.14)';
  pen.fillRect(0, 0, w, h * 0.25);
  const word = PHASE[view.phase] ?? 'DOCKED';
  text(pen, word, w / 2, h * 0.17, { font: fitFont(pen, word, w * 0.9, Math.round(h * 0.13), FACE, 800, 2), color: GLOW, align: 'center', track: '2px' });
  const rows = [['DARK MATTER', 0.78, '#C9B8FF'], ['HULL', 0.64, '#6DFFA8'], ['CARGO', 0.4, '#FFD24A']];
  rows.forEach(([name, level, color], k) => {
    const y = h * (0.36 + k * 0.21);
    text(pen, name, w * 0.06, y + h * 0.08, { font: fitFont(pen, name, w * 0.36, Math.round(h * 0.1), FACE, 700, 1), color: GLOW });
    pen.fillStyle = '#1E3540';
    pen.fillRect(w * 0.45, y, w * 0.49, h * 0.1);
    pen.fillStyle = color;
    pen.fillRect(w * 0.45, y, w * 0.49 * level, h * 0.1);
  });
  scan(pen, w, h);
}

// The radar scope's face (20): a yellow disc, its rings and cross-hairs, and the red circle.
function drawScope(pen, w) {
  const c = w / 2;
  pen.fillStyle = '#3A3F3A';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = TONE.scope;
  pen.beginPath();
  pen.arc(c, c, c * 0.96, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#5E521A';
  pen.lineWidth = w * 0.018;
  for (const r of [0.32, 0.62, 0.9]) {
    pen.beginPath();
    pen.arc(c, c, c * r, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(c, c * 0.06);
  pen.lineTo(c, w - c * 0.06);
  pen.moveTo(c * 0.06, c);
  pen.lineTo(w - c * 0.06, c);
  pen.stroke();
  pen.strokeStyle = '#C8302A';
  pen.lineWidth = w * 0.03;
  pen.beginPath();
  pen.arc(c, c, c * 0.2, 0, TAU);
  pen.stroke();
}

// The eye panel (24): a grey plate, the slot over the lens, the dark ring round it, the lower grille,
// and the two knobs and the green lamp at its foot. The lens is a part of its own.
function drawEye(pen, w, h) {
  pen.fillStyle = TONE.eye;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2C2E3A';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08);
  pen.fillStyle = '#9A9DAE';
  pen.fillRect(w * 0.2, h * 0.06, w * 0.6, h * 0.1);
  pen.fillStyle = '#3A3C4A';
  pen.fillRect(w * 0.3, h * 0.09, w * 0.4, h * 0.04);
  pen.fillStyle = '#2C2E3A';
  pen.beginPath();
  pen.arc(w / 2, h * 0.3, w * 0.3, 0, TAU);
  pen.fill();
  pen.fillStyle = '#8E91A2';
  pen.fillRect(w * 0.16, h * 0.62, w * 0.68, h * 0.16);
  pen.fillStyle = '#5A5D6C';
  for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.2, h * (0.64 + k * 0.035), w * 0.6, h * 0.012);
  pen.fillStyle = '#2C2E3A';
  pen.fillRect(w * 0.14, h * 0.82, w * 0.72, h * 0.12);
  for (const [x, color] of [[0.3, '#B8BCC8'], [0.5, '#4CD47A'], [0.7, '#B8BCC8']]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(w * x, h * 0.88, w * 0.06, 0, TAU);
    pen.fill();
  }
}

// A keyboard's keys (23): blue keys in rows on a dark plate.
function drawKeys(pen, w, h) {
  pen.fillStyle = '#1A2630';
  pen.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      pen.fillStyle = (r * 9 + c) % 7 === 3 ? '#9FD8FF' : '#3E7FD6';
      pen.fillRect(w * (0.04 + c * 0.106), h * (0.08 + r * 0.225), w * 0.09, h * 0.18);
    }
  }
}

// A station's face: a plate of toggles in their slots and two round dials (20).
function drawFace(pen, w, h) {
  pen.fillStyle = '#183634';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3B6460';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
  for (let k = 0; k < 7; k += 1) {
    const x = w * (0.12 + k * 0.08);
    pen.fillStyle = '#0B1716';
    pen.fillRect(x - w * 0.02, h * 0.22, w * 0.04, h * 0.3);
    pen.fillStyle = '#D9DED6';
    pen.fillRect(x - w * 0.008, h * (k % 2 ? 0.2 : 0.32), w * 0.016, h * 0.16);
  }
  for (const [x, color] of [[0.78, '#FFB347'], [0.9, '#7CE0B0']]) {
    pen.fillStyle = '#2C3B35';
    pen.beginPath();
    pen.arc(w * x, h * 0.42, h * 0.18, 0, TAU);
    pen.fill();
    pen.strokeStyle = color;
    pen.lineWidth = h * 0.05;
    pen.beginPath();
    pen.moveTo(w * x, h * 0.42);
    pen.lineTo(w * x + h * 0.12, h * 0.32);
    pen.stroke();
  }
  pen.fillStyle = '#0B1716';
  pen.fillRect(w * 0.1, h * 0.7, w * 0.8, h * 0.12);
}

// A screen of w by h metres with its own canvas, ppm pixels to the metre, redrawn when what it
// shows changes (repaint).
function display(parent, name, w, h, ppm, o = {}) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  mesh.name = name;
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, 0);
  parent.add(mesh);
  return { mesh, texture, shown: '' };
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

///////////////
// The lining and the deck
///////////////

// The lining: the walls, the inside of the hull's skin from the deck up each side to the window's
// edge, from just behind the bulkhead to the window's sill; and the ceiling over the window's width
// from the bulkhead to the window's head, which is the overhang. The window itself is helm.js's
// glass between them: the walls' top edge runs along the window's side edges and the ceiling's
// front edge along its head, on the same points, so the three meet without a gap. The ceiling is
// held at CEIL, flat in the middle aft where the hull would rise over it (26).
function lining(zone, m) {
  const rows = [];
  for (let i = 0; i <= ROWS.aft; i += 1) rows.push(Z0 + ((HEAD_OUT - Z0) * i) / ROWS.aft);
  for (let i = 1; i <= ROWS.side; i += 1) rows.push(HEAD_OUT + ((SILL_OUT - HEAD_OUT) * i) / ROWS.side);
  const position = [];
  const index = [];
  for (const side of [1, -1]) {
    sheet(rows.map((z) => {
      const a0 = footAngle(z, side);
      const a1 = overAngle(z, side * WIN.half);
      return Array.from({ length: ROWS.round + 1 }, (_, j) => liningAt(z, a0 + ((a1 - a0) * j) / ROWS.round));
    }), position, index);
  }
  zone.add(surface(position, index, m.wall, 'bridge-lining'));
  // the ceiling, column by column across the window's width, each running aft from the head
  const columns = ACROSS.map((x) => {
    const end = headAt(x);
    return Array.from({ length: ROWS.aft + 1 }, (_, i) => {
      const z = Z0 + ((end - Z0) * i) / ROWS.aft;
      return liningAt(z, overAngle(z, x));
    });
  });
  const ceiling = [];
  const ceilingIndex = [];
  sheet(Array.from({ length: ROWS.aft + 1 }, (_, i) => columns.map((column) => column[i])), ceiling, ceilingIndex);
  zone.add(surface(ceiling, ceilingIndex, m.ceiling, 'bridge-ceiling'));
  return rows;
}

// The lining's section at room z, [x, y], from the deck on the port side over the ceiling to the
// deck on the starboard side, grown out a little so a face cut to it meets the lining.
function section(z) {
  const out = [];
  const axis = (stripeY(toHull(z)) - MAIN) * GROW;
  const a0 = footAngle(z, 1);
  const a1 = overAngle(z, WIN.half);
  for (let j = 0; j <= ROWS.round; j += 1) out.push(liningAt(z, a0 + ((a1 - a0) * j) / ROWS.round));
  for (const x of [...ACROSS].reverse().slice(1, -1)) out.push(liningAt(z, overAngle(z, x)));
  const b0 = overAngle(z, -WIN.half);
  const b1 = footAngle(z, -1);
  for (let j = 0; j <= ROWS.round; j += 1) out.push(liningAt(z, b0 + ((b1 - b0) * j) / ROWS.round));
  return out.map(([x, y]) => {
    const d = Math.hypot(x, y - axis) || 1;
    return [x + (x / d) * 0.03, y + ((y - axis) / d) * 0.03];
  });
}

// The bulkhead's outline at z, with the doorway cut up from the deck to the top of its arch.
function bulkheadOutline(z) {
  const round = section(z);
  const points = round.map(([x, y], i) => [x, i === 0 || i === round.length - 1 ? 0 : y]);
  points.push([-DOOR.half, 0], [-DOOR.half, DOOR.spring]);
  for (let k = 1; k < 24; k += 1) {
    const a = Math.PI - (Math.PI * k) / 24;
    points.push([DOOR.half * Math.cos(a), DOOR.spring + DOOR.half * Math.sin(a)]);
  }
  points.push([DOOR.half, DOOR.spring], [DOOR.half, 0]);
  return points;
}

// The deck, from the doorway to under the window's sill, out to where the lining meets it.
function deck(zone, m, rows) {
  const out = (z) => Math.abs(liningAt(z, footAngle(z, 1))[0]);
  const ends = [[out(AFT), AFT - 0.12], [out(AFT), AFT + 0.001], ...rows.filter((z) => z > AFT).map((z) => [out(z), z])];
  const shape = new THREE.Shape();
  shape.moveTo(-ends[0][0], -ends[0][1]);
  for (const [x, z] of ends) shape.lineTo(-x, -z);
  for (const [x, z] of [...ends].reverse()) shape.lineTo(x, -z);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), m.deck);
  floor.name = 'bridge-deck';
  floor.rotation.x = -Math.PI / 2;
  zone.add(floor);
}

///////////////
// The window band and the overhang
///////////////

// The window band's frame, just inside the glass: its head under the overhang, its sides, its sill
// glowing the show's green (22), and the two mullions between the three panes; the sill's panel down
// to the ledge; and the ledge under the window all the way across, its green top, the tan panels
// on its face toward the room, its kick, and the rail along its top on posts (22, 28).
function windowBand(kit, m) {
  const inner = LIFT - 0.035;
  const edge = (x, t) => toRoom(winAt(x, t, inner));
  const down = (x) => Array.from({ length: 9 }, (_, k) => edge(x, k / 8));
  run(kit, ACROSS.map((x) => edge(x, 0)), 0.08, 0.07, m.olive);
  run(kit, ACROSS.map((x) => edge(x, 1)), 0.07, 0.05, lit('#6FE3A0'));
  for (const x of [-WIN.half, WIN.half]) run(kit, down(x), 0.08, 0.07, m.olive);
  for (const x of [-WIN.mid, WIN.mid]) run(kit, down(x), 0.06, 0.05, m.olive);

  const position = [];
  const index = [];
  const sill = ACROSS.map((x) => toRoom(winAt(x, 1, LIFT)));
  sheet([sill.map(([x]) => [x, LEDGE.top, LEDGE.z[1]]), sill], position, index);
  const panel = surface(position, index, m.ledgeTop);

  const [z0, z1] = [LEDGE.z[0], LEDGE.z[1] + 0.2];
  kit.add(new THREE.BoxGeometry(6.0, LEDGE.top - 0.03, z1 - z0), m.stationDark, 0, (LEDGE.top - 0.03) / 2, (z0 + z1) / 2);
  kit.add(new THREE.BoxGeometry(6.0, 0.03, z1 - z0 + 0.03), m.ledgeTop, 0, LEDGE.top - 0.015, (z0 + z1) / 2 - 0.015);
  kit.add(new THREE.BoxGeometry(3.6, 0.08, 0.02), m.dark, 0, 0.04, z0 - 0.01);
  for (let k = 0; k < 4; k += 1) kit.add(cushion(0.74, 0.5, 0.06, 0.08, 0.025), m.tan, (k - 1.5) * 0.8, 0.38, z0 - 0.02);
  kit.add(new THREE.CylinderGeometry(0.022, 0.022, 3.3, 8).rotateZ(Math.PI / 2), m.rail, 0, LEDGE.top + 0.12, z0 + 0.06);
  for (const x of [-1.6, -0.55, 0.55, 1.6]) kit.add(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), m.steel, x, LEDGE.top + 0.06, z0 + 0.06);
  return panel;
}

// The overhang's lights (22, 28): the blue oval strips along its edge, each a row of rounded
// segments, and the round green lamps behind them; the fascia over the window's middle, between
// the monitors, with the two magenta triangle lamps, the two blue square ones and a row of green
// ones (20, 23); and the tube lights along the ceiling's sides (21, 23, 26) and over the door.
function overhang(kit, m) {
  const strip = (x) => ceilingAt(x, headAt(x / GROW) - 0.2, 0.025);
  const segment = new THREE.CylinderGeometry(0.05, 0.05, 0.085, 10).rotateZ(Math.PI / 2).scale(1, 0.42, 1);
  const end = new THREE.SphereGeometry(0.05, 10, 6).scale(1, 0.42, 1);
  for (const [x0, x1] of [[-1.68, -1.24], [-0.6, 0.6], [1.24, 1.68]]) {
    const count = Math.max(2, Math.round((x1 - x0) / 0.1));
    const step = (x1 - x0) / count;
    for (let k = 0; k <= count; k += 1) {
      const x = x0 + step * k;
      const at = strip(x);
      if (k === 0 || k === count) kit.add(end.clone(), lit(SOURCE.ovalBlue), ...at);
      if (k === count) continue;
      const mid = strip(x + step / 2);
      const next = strip(x + step);
      const yaw = -Math.atan2(next[2] - at[2], next[0] - at[0]);
      kit.add(segment.clone(), lit(SOURCE.ovalBlue), ...mid, yaw);
      if (k > 0) kit.add(new THREE.BoxGeometry(0.012, 0.03, 0.09), lit('#2E6E8E'), at[0], at[1] - 0.004, at[2], yaw);
    }
  }
  for (const x of [-1.45, -0.95, -0.35, 0.35, 0.95, 1.45]) {
    const back = Math.abs(x) > 1.2 ? 0.45 : Math.abs(x) > 0.6 ? 0.7 : 0.5;
    const at = ceilingAt(x, headAt(x / GROW) - back, 0.012);
    kit.add(new THREE.CylinderGeometry(0.095, 0.1, 0.025, 14), m.steel, ...at);
    kit.add(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14), lit('#B6D95C'), at[0], at[1] - 0.015, at[2]);
    kit.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10), lit('#F1F58A'), at[0], at[1] - 0.02, at[2]);
  }
  const fz = headAt(0) - 0.12;
  const top = ceilingAt(0, fz)[1];
  const face = fz - 0.052;
  kit.add(new THREE.BoxGeometry(1.2, 0.17, 0.1), m.housing, 0, top - 0.085, fz);
  kit.add(new THREE.BoxGeometry(1.24, 0.03, 0.12), m.dark, 0, top - 0.17, fz);
  const tri = new THREE.Shape([new THREE.Vector2(-0.07, 0.045), new THREE.Vector2(0.07, 0.045), new THREE.Vector2(0, -0.06)]);
  for (const [x, color] of [[-0.1, SOURCE.magenta], [0.1, '#8E4AD8']]) kit.add(new THREE.ShapeGeometry(tri), lit(color), x, top - 0.085, face, Math.PI);
  for (const x of [-0.42, -0.29]) {
    kit.add(new THREE.BoxGeometry(0.09, 0.08, 0.01), m.dark, x, top - 0.085, face);
    kit.add(new THREE.PlaneGeometry(0.065, 0.055), lit('#3E8FE0'), x, top - 0.085, face - 0.006, Math.PI);
  }
  for (const x of [0.3, 0.4, 0.5]) kit.add(new THREE.CircleGeometry(0.016, 8), lit('#B6D95C'), x, top - 0.085, face - 0.001, Math.PI);

  const toward = (a, b) => new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  for (const side of [-1, 1]) {
    const a = ceilingAt(side * 1.45, 6.95, 0.05);
    const b = ceilingAt(side * 1.45, 9.05, 0.05);
    kit.bar(ceilingAt(side * 1.45, 6.95, 0.02), ceilingAt(side * 1.45, 9.05, 0.02), 0.13, 0.04, m.housing);
    const along = toward(a, b);
    const at = new THREE.Vector3(...a).addScaledVector(along, 0.5);
    kit.put(new THREE.CylinderGeometry(0.03, 0.03, 1, 8, 1, true).rotateX(Math.PI / 2), lit(SOURCE.tube), new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), along.clone().normalize()), new THREE.Vector3(1, 1, along.length())));
  }
  tube(kit, [0, CEIL - 0.07, FORE + 0.22], 1.5, SOURCE.tube, m.housing);
}

// The ceiling's recessed panels aft (26): a dark inset in a frame, following the ceiling's slope.
function ceilingPanels(kit, m) {
  for (const [z0, z1] of [[6.95, 7.75], [7.95, 8.85]]) {
    const inset = (x, z) => ceilingAt(x, z, 0.012);
    const q = [inset(-0.62, z0), inset(0.62, z0), inset(0.62, z1), inset(-0.62, z1)];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], 3));
    g.computeVertexNormals();
    kit.add(g, m.panel);
    const rim = (x, z) => ceilingAt(x, z, 0.03);
    run(kit, [rim(-0.66, z0), rim(0.66, z0), rim(0.66, z1), rim(-0.66, z1), rim(-0.66, z0)], 0.06, 0.04, m.housing);
  }
}

///////////////
// Hung from the ceiling
///////////////

// A boxy monitor hung over the window (20, 23): its housing on a short arm from the ceiling,
// tipped down toward the room, a dark bezel and its screen.
function monitor(zone, kit, m, { side, at, tilt }, name, ppm) {
  const top = ceilingAt(at[0], at[2])[1];
  kit.add(new THREE.CylinderGeometry(0.03, 0.03, top - at[1] - 0.15, 8), m.steel, at[0], (top + at[1] + 0.15) / 2, at[2] + 0.04);
  kit.add(new THREE.BoxGeometry(0.16, 0.03, 0.12), m.housing, at[0], top - 0.015, at[2] + 0.04);
  const group = new THREE.Group();
  group.position.set(...at);
  group.rotation.x = -tilt;
  zone.add(group);
  const body = batch();
  body.add(cushion(0.52, 0.4, 0.34, 0.05, 0.03), m.monitor, 0, 0, 0.02);
  body.add(new THREE.BoxGeometry(0.46, 0.34, 0.02), m.dark, 0, 0, -0.155);
  body.add(new THREE.BoxGeometry(0.06, 0.012, 0.012), lit(side > 0 ? '#6DFFA8' : '#FFD24A'), 0.17, -0.185, -0.16);
  body.done(group);
  return display(group, name, SCREEN.w, SCREEN.h, ppm, { z: -0.168, ry: Math.PI });
}

// The camera on its cable (20): a ribbed black cable from the ceiling, and the grey camera box at
// its end, its small screen and knobs toward the room.
function camera(kit, m) {
  const [x, z, low] = [-0.42, 9.55, 1.66];
  const top = ceilingAt(x, z)[1];
  kit.add(new THREE.CylinderGeometry(0.045, 0.045, top - low - 0.1, 10), m.cable, x, (top + low + 0.1) / 2, z);
  for (let y = low + 0.14; y < top - 0.02; y += 0.065) kit.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), m.cable, x, y, z);
  kit.add(cushion(0.22, 0.15, 0.2, 0.03, 0.02), m.grey, x, low, z);
  kit.add(new THREE.PlaneGeometry(0.09, 0.07), lit('#59B7E8'), x + 0.04, low + 0.01, z - 0.101, Math.PI);
  for (const dx of [-0.06, -0.025]) kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8).rotateX(Math.PI / 2), m.dark, x + dx, low - 0.03, z - 0.1);
}

// The hose hanging at the right (23), banded, from the ceiling down onto the starboard station.
function hose(kit, m) {
  const from = ceilingAt(-1.4, 9.3, -0.02);
  const curve = new THREE.CatmullRomCurve3([from, [-1.52, from[1] - 0.35, 9.42], [-1.72, 1.3, 9.75], [-1.86, 1.02, 9.95], [-1.95, 0.93, 10.06]].map((p) => new THREE.Vector3(...p)));
  kit.add(new THREE.TubeGeometry(curve, 24, 0.045, 8, false), m.hose);
  for (let k = 1; k < 8; k += 1) {
    const where = new THREE.Matrix4().compose(curve.getPoint(k / 8), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangent(k / 8)), new THREE.Vector3(1, 1, 1));
    kit.put(new THREE.TorusGeometry(0.048, 0.01, 4, 10), m.hoseBand, where);
  }
}

///////////////
// The walls
///////////////

// The round side windows (25), the hull's first two portholes each side: a heavy olive ring round
// the glass, which is a live window (userData.outside). All four panes are one mesh.
function sideWindows(zone, kit, m) {
  const panes = [];
  for (const [px, py, pz] of ROOM.windows) {
    const z = toHull(pz);
    const a = angleAt(z, MAIN + py / GROW, Math.sign(px));
    const n = normalAt(z, a);
    const inward = [-n.x, -n.y, -n.z];
    kit.put(new THREE.TorusGeometry(0.4, 0.075, 6, 22), m.olive, facing(toRoom(onSkin(z, a, LIFT - 0.05)), inward));
    kit.put(new THREE.RingGeometry(0.42, 0.56, 22), m.oliveDeep, facing(toRoom(onSkin(z, a, LIFT - 0.02)), inward));
    panes.push(new THREE.CircleGeometry(0.36, 22).applyMatrix4(facing(toRoom(onSkin(z, a, LIFT - 0.06)), inward)).toNonIndexed());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(panes.flatMap((g) => Array.from(g.attributes.position.array)), 3));
  geometry.computeVertexNormals();
  const glass = new THREE.Mesh(geometry, basic('#9EC8DA', { opacity: 0.2, fog: false }));
  glass.name = 'pe-side-windows';
  glass.userData.outside = 'window';
  zone.add(glass);
  return glass;
}

// A raised panel on a side wall, from height y0 to y1 at room z, `wide` along the wall.
function wallPanel(kit, material, z, y0, y1, side, wide) {
  const lo = new THREE.Vector3(...wallAt(z, y0, side, 0.02));
  const hi = new THREE.Vector3(...wallAt(z, y1, side, 0.02));
  const up = hi.clone().sub(lo);
  const out = new THREE.Vector3(-side, 0, 0).projectOnPlane(up.clone().normalize()).normalize();
  kit.put(new THREE.BoxGeometry(wide, up.length(), 0.03), material, facing(lo.clone().lerp(hi, 0.5).toArray(), out.toArray(), up.toArray()));
}

// What stands on the walls: an olive band along their foot; the red and tan panels (20), tall on
// the port wall between its windows and a tan one under the cylinders; and the red cylinders on
// the starboard wall (21, 26), two lying fore and aft one over the other, each with its domed ends
// and two grey straps on a grey bracket, a valve on the upper one's end.
function walls(kit, m) {
  for (const side of [-1, 1]) {
    for (let k = 0; k < 14; k += 1) {
      const z0 = FORE + 0.02 + ((10.4 - FORE) * k) / 14;
      const z1 = FORE + 0.02 + ((10.4 - FORE) * (k + 1)) / 14;
      kit.bar(wallAt(z0, 0.08, side, 0.012), wallAt(z1, 0.08, side, 0.012), 0.025, 0.16, m.olive, 0.01);
    }
  }
  wallPanel(kit, m.redPanel, 7.82, 0.3, 1.45, 1, 0.26);
  wallPanel(kit, m.tan, 8.07, 0.3, 1.45, 1, 0.2);
  wallPanel(kit, m.tan, 7.94, 0.3, 1.05, -1, 0.4);
  const tz = TANKS.at[1];
  for (const y of TANKS.y) {
    const x = wallAt(tz, y, -1)[0] + TANKS.r + 0.07;
    kit.add(new THREE.CylinderGeometry(TANKS.r, TANKS.r, TANKS.long, 18).rotateX(Math.PI / 2), m.tank, x, y, tz);
    for (const end of [-1, 1]) kit.add(new THREE.SphereGeometry(TANKS.r, 16, 6, 0, TAU, 0, Math.PI / 2).rotateX((end * Math.PI) / 2), m.tank, x, y, tz + (end * TANKS.long) / 2);
    for (const dz of [-0.12, 0.12]) {
      kit.add(new THREE.TorusGeometry(TANKS.r + 0.012, 0.018, 4, 18), m.steel, x, y, tz + dz);
      kit.add(new THREE.BoxGeometry(0.12, 0.04, 0.04), m.steel, x - TANKS.r - 0.05, y, tz + dz);
    }
  }
  const wall = wallAt(tz, TANKS.y[0], -1)[0];
  for (const dz of [-0.12, 0.12]) kit.bar([wall + 0.03, TANKS.y[0] - 0.12, tz + dz], [wall + 0.03, TANKS.y[1] + 0.12, tz + dz], 0.04, 0.05, m.steel);
  const vx = wallAt(tz, TANKS.y[1], -1)[0] + TANKS.r + 0.07;
  kit.add(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateX(Math.PI / 2), m.steel, vx, TANKS.y[1], tz + TANKS.long / 2 + 0.16);
  kit.add(new THREE.CylinderGeometry(0.05, 0.05, 0.025, 12).rotateX(Math.PI / 2), m.dark, vx, TANKS.y[1], tz + TANKS.long / 2 + 0.25);
}

///////////////
// The stations and the crew seats
///////////////

// A station's desk (20, 22, 23): a dark teal body whose top slopes up away from its seat, turned to
// face it, a face of toggles and dials toward the room; the top a group of its own, so fittings
// stand on it. Returns the top.
function desk(zone, m, at, yaw) {
  const group = standing(zone, at, yaw);
  const { w, d, front, back } = DESK;
  const side = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 2, back), new THREE.Vector2(-d / 2, front)]);
  const body = new THREE.ExtrudeGeometry(side, { depth: w, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  body.translate(0, 0, -w / 2).rotateY(-Math.PI / 2);
  const kit = batch();
  kit.add(body, m.station);
  kit.add(new THREE.BoxGeometry(w + 0.02, 0.07, 0.04), m.stationDark, 0, 0.035, -d / 2 - 0.005);
  kit.done(group);
  sign(group, w * 0.86, 0.36, drawFace, { y: 0.42, z: -d / 2 - 0.018, ry: Math.PI, ppm: 300 });
  const top = new THREE.Group();
  top.position.set(0, (front + back) / 2 + 0.016, 0);
  top.rotation.x = -Math.atan2(back - front, d);
  group.add(top);
  const slab = batch();
  slab.add(new THREE.BoxGeometry(w + 0.02, 0.02, d + 0.02), m.stationTop, 0, -0.01, 0);
  slab.done(top);
  return top;
}

// Five small lamps on a desk's top, stepped by idle.
function lamps(top, at, tones) {
  return tones.map((tone, k) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.035), lit(tone));
    lamp.position.set(at[0] + (k % 3) * 0.055, 0.008, at[1] + Math.floor(k / 3) * 0.055);
    top.add(lamp);
    return lamp;
  });
}

// The port station (20): the yellow radar scope in its round grey housing, its sweep turning; a
// small blue screen; the red key strip along its front; lit buttons; and the master caution lamp,
// a red dome, on its inner end.
function portStation(zone, m, seat) {
  const top = desk(zone, m, seat.desk, seat.yaw);
  const parts = batch();
  parts.add(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 22), m.grey, 0.2, 0.035, 0.04);
  parts.add(new THREE.TorusGeometry(0.145, 0.018, 6, 22).rotateX(Math.PI / 2), m.steel, 0.2, 0.072, 0.04);
  for (let k = 0; k < 9; k += 1) parts.add(new THREE.BoxGeometry(0.05, 0.022, 0.075), m.keys, -0.4 + k * 0.058, 0.011, -0.17);
  parts.add(new THREE.BoxGeometry(0.17, 0.11, 0.06), m.grey, -0.16, 0.06, 0.13, 0, 0.5);
  parts.add(new THREE.PlaneGeometry(0.13, 0.08), lit('#5FB3FF'), -0.16, 0.078, 0.097, Math.PI, -0.5);
  parts.done(top);
  sign(top, 0.27, 0.27, drawScope, { x: 0.2, y: 0.073, z: 0.04, rx: -Math.PI / 2, ppm: 600 });
  const sweep = new THREE.Group();
  sweep.position.set(0.2, 0.076, 0.04);
  top.add(sweep);
  sweep.add(new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.125).translate(0, 0.0625, 0).rotateX(-Math.PI / 2), basic('#FFF6B8', { fog: false })));
  const caution = new THREE.Group();
  caution.name = 'pe-caution';
  caution.position.set(-0.4, 0, 0.12);
  top.add(caution);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.025, 14), m.steel);
  ring.position.y = 0.012;
  caution.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 8, 0, TAU, 0, Math.PI / 2), basic('#3A0E0A', { fog: false }));
  dome.position.y = 0.025;
  caution.add(dome);
  return { sweep, caution: dome, lamps: lamps(top, [-0.08, 0.0], ['#6DFFA8', '#FFD24A', '#FF5A4A', '#6CC6FF', '#6DFFA8']) };
}

// The starboard station (20, 22, 23): the screen in its raised housing, leaning back, a round lens
// on top, the ship's status readout on it; the two orange levers before it; the keyboard of blue
// keys at its outer end; and lit buttons.
function stbdStation(zone, m, seat) {
  const top = desk(zone, m, seat.desk, seat.yaw);
  const parts = batch();
  parts.add(cushion(0.34, 0.3, 0.16, 0.04, 0.02), m.monitor, 0.08, 0.17, 0.13, 0, 0.18);
  parts.add(new THREE.BoxGeometry(0.29, 0.23, 0.01), m.dark, 0.08, 0.185, 0.05, 0, 0.18);
  parts.add(new THREE.BoxGeometry(0.1, 0.06, 0.08), m.monitor, 0.08, 0.35, 0.17);
  parts.add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14).rotateX(Math.PI / 2), m.dark, 0.08, 0.36, 0.125);
  parts.add(new THREE.BoxGeometry(0.42, 0.02, 0.09), m.grey, 0.08, 0.01, -0.1);
  for (const dx of [-0.13, 0.13]) {
    parts.add(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 8), m.orange, 0.08 + dx, 0.08, -0.09, 0, -0.25);
    parts.add(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8).rotateZ(Math.PI / 2), m.orange, 0.08 + dx, 0.155, -0.11);
  }
  parts.add(new THREE.BoxGeometry(0.3, 0.03, 0.2), m.grey, -0.3, 0.03, 0.02, 0, -0.12);
  parts.done(top);
  sign(top, 0.27, 0.18, drawKeys, { x: -0.3, y: 0.047, z: 0.018, rx: -Math.PI / 2 - 0.12, ppm: 500 });
  const status = display(top, 'pe-status', 0.25, 0.19, 900, { x: 0.08, y: 0.188, z: 0.038, rx: 0.18, ry: Math.PI });
  return { status, lamps: lamps(top, [0.3, -0.19], ['#FFD24A', '#6DFFA8', '#6CC6FF', '#FF5A4A', '#FFD24A']) };
}

// A crew seat (20, 23): an olive-tan bucket seat, its tall back pierced by two slots, on one
// pedestal on a round foot, turned toward its station.
function crewSeat(zone, m, seat) {
  const group = standing(zone, seat.at, seat.yaw);
  group.name = seat.name;
  const kit = batch();
  kit.add(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 18), m.pedestal, 0, 0.025, 0);
  kit.add(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 12), m.pedestal, 0, 0.23, 0);
  kit.add(cushion(0.5, 0.46, 0.1, 0.08, 0.035), m.seat, 0, 0.47, 0.02, 0, Math.PI / 2);
  const [hw, h] = [0.24, 0.66];
  const back = new THREE.Shape();
  back.moveTo(-hw + 0.1, 0);
  back.lineTo(hw - 0.1, 0);
  back.quadraticCurveTo(hw, 0, hw, 0.1);
  back.lineTo(hw + 0.02, h - 0.12);
  back.quadraticCurveTo(hw + 0.02, h, hw - 0.1, h);
  back.lineTo(-hw + 0.1, h);
  back.quadraticCurveTo(-hw - 0.02, h, -hw - 0.02, h - 0.12);
  back.lineTo(-hw, 0.1);
  back.quadraticCurveTo(-hw, 0, -hw + 0.1, 0);
  for (const x of [-0.09, 0.09]) back.holes.push(new THREE.Path([new THREE.Vector2(x - 0.022, 0.3), new THREE.Vector2(x + 0.022, 0.3), new THREE.Vector2(x + 0.022, 0.52), new THREE.Vector2(x - 0.022, 0.52)]));
  const shell = new THREE.ExtrudeGeometry(back, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 4 });
  kit.add(shell.rotateX(-0.12), m.seat, 0, 0.5, -0.24);
  kit.add(new THREE.BoxGeometry(0.08, 0.14, 0.05), m.pedestal, 0, 0.47, -0.2);
  kit.done(group);
  return group;
}

///////////////
// The bulkhead and its door
///////////////

// The bulkhead across the bridge's after end: its forward face, the green riveted wall (24), and its
// after face toward the hall, cut short of the galley's wall; the door's dark frame round the
// arch, its slots marked in dashes on both faces (24); the arched blue leaves meeting in the middle,
// each with its half of the white triangle; and on the forward face the ship's eye panel, the fuse
// box and its conduits (21, 24, 25). What is seen from the hall with the door shut, the after face
// and the frame, is one group.
function bulkhead(zone, m) {
  const fore = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(bulkheadOutline(FORE))), m.bulkhead);
  fore.position.z = FORE;
  zone.add(fore);
  const aft = new THREE.Group();
  zone.add(aft);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(clipX(bulkheadOutline(AFT), LAYOUT.hall.x1 + 0.04))), m.bulkhead);
  back.position.z = AFT;
  aft.add(back);
  const outer = DOOR.half + FRAME;
  const band = new THREE.Shape();
  band.moveTo(-outer, 0);
  band.lineTo(-outer, DOOR.spring);
  band.absarc(0, DOOR.spring, outer, Math.PI, 0, true);
  band.lineTo(outer, 0);
  band.lineTo(DOOR.half, 0);
  band.lineTo(DOOR.half, DOOR.spring);
  band.absarc(0, DOOR.spring, DOOR.half, 0, Math.PI, false);
  band.lineTo(-DOOR.half, 0);
  const [f0, f1] = [AFT - 0.04, FORE + 0.04];
  const frame = batch();
  frame.add(new THREE.ExtrudeGeometry(band, { depth: f1 - f0 - 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 20 }), m.doorFrame, 0, 0, f0 + 0.01);
  const mid = DOOR.half + FRAME / 2;
  const marks = [];
  for (let y = 0.12; y < DOOR.spring - 0.1; y += 0.19) for (const s of [-1, 1]) marks.push([s * mid, y + 0.05, 0]);
  for (let k = 1; k < 9; k += 1) {
    const a = Math.PI - (Math.PI * k) / 9;
    marks.push([mid * Math.cos(a), DOOR.spring + mid * Math.sin(a), a - Math.PI / 2]);
  }
  for (const [x, y, turn] of marks) for (const z of [f0 - 0.004, f1 + 0.004]) frame.add(new THREE.BoxGeometry(0.02, 0.1, 0.006), m.dash, x, y, z, 0, 0, turn);
  frame.done(aft);

  const leaves = [-1, 1].map((side) => {
    const wide = DOOR.half + 0.03;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(side * wide, 0);
    shape.lineTo(side * wide, DOOR.spring);
    shape.absarc(0, DOOR.spring, wide, side > 0 ? 0 : Math.PI, Math.PI / 2, side < 0);
    shape.lineTo(0, 0);
    const leaf = new THREE.Group();
    leaf.position.set(0, 0, DOOR.z);
    zone.add(leaf);
    const parts = batch();
    parts.add(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 12 }), m.door, 0, 0, -0.025);
    // its half of the white triangle on each face, and the dark line where the leaves meet
    const half = (s) => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 1.92), new THREE.Vector2(s * 0.1, 1.92), new THREE.Vector2(0, 1.74)]));
    parts.add(half(side), m.mark, 0, 0, 0.027);
    parts.add(half(-side), m.mark, 0, 0, -0.027, Math.PI);
    parts.add(new THREE.BoxGeometry(0.008, DOOR.high - 0.02, 0.052), m.dash, side * 0.004, (DOOR.high - 0.02) / 2, 0);
    parts.done(leaf);
    return { leaf, side };
  });

  const [ex] = ROOM.eye;
  const [fx] = ROOM.fuse;
  const kit = batch();
  kit.add(new THREE.BoxGeometry(0.21, 0.66, 0.025), m.steel, ex, 1.48, FORE + 0.0125);
  kit.add(new THREE.SphereGeometry(0.042, 14, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), lit('#FF5A30'), ex, 1.65, FORE + 0.03);
  kit.add(new THREE.SphereGeometry(0.016, 8, 6), lit('#FFE0A0'), ex + 0.012, 1.662, FORE + 0.058);
  kit.add(new THREE.BoxGeometry(0.17, 0.05, 0.012), m.steel, ex, 1.05, FORE + 0.006);
  kit.add(new THREE.BoxGeometry(0.4, 0.52, 0.14), m.fuse, fx, 1.52, FORE + 0.07);
  kit.add(new THREE.BoxGeometry(0.34, 0.44, 0.012), m.fuseDoor, fx, 1.52, FORE + 0.146);
  kit.add(new THREE.BoxGeometry(0.02, 0.07, 0.02), m.dark, fx + 0.13, 1.52, FORE + 0.16);
  const ceiling = section(FORE);
  for (const dx of [-0.1, 0.1]) {
    const over = ceiling.filter(([x]) => Math.abs(x - (fx + dx)) < 0.4).reduce((most, [, y]) => Math.max(most, y), 0);
    const reach = Math.min(over, CEIL) - 1.78;
    kit.add(new THREE.CylinderGeometry(0.022, 0.022, reach, 8), m.steel, fx + dx, 1.78 + reach / 2, FORE + 0.05);
  }
  for (const y of [1.38, 1.62]) {
    kit.add(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10).rotateZ(Math.PI / 2), m.cable, fx - 0.31, y, FORE + 0.06);
    for (let k = 0; k < 3; k += 1) kit.add(new THREE.TorusGeometry(0.05, 0.01, 4, 10).rotateY(Math.PI / 2), m.cable, fx - 0.24 - k * 0.06, y, FORE + 0.06);
  }
  kit.done(zone);
  sign(zone, 0.17, 0.58, drawEye, { x: ex, y: 1.48, z: FORE + 0.028, ppm: 400 });
  sign(zone, 0.15, 0.035, (pen, w, h) => {
    pen.fillStyle = '#8E91A2';
    pen.fillRect(0, 0, w, h);
    text(pen, 'PLANET EXPRESS', w / 2, h * 0.72, { font: fitFont(pen, 'PLANET EXPRESS', w * 0.84, Math.round(h * 0.6), FACE, 700, 1), color: '#2C2E3A', align: 'center' });
  }, { x: ex, y: 1.05, z: FORE + 0.0135, ppm: 900 });
  return { leaves, aft };
}

///////////////
// build
///////////////

export function build({ zones }) {
  const zone = zones.bridge;
  const riveted = cel(TONE.bulkhead, { side: THREE.DoubleSide });
  riveted.map = rivets('#FFFFFF', 32);
  const m = {
    wall: cel(TONE.wall, { side: THREE.DoubleSide }),
    ceiling: cel(TONE.ceiling, { side: THREE.DoubleSide }),
    panel: cel(TONE.panel),
    deck: cel(TONE.deck),
    bulkhead: riveted,
    door: cel(TONE.door, { side: THREE.DoubleSide }),
    doorFrame: cel(TONE.doorFrame),
    dash: cel(TONE.dash, { floor: 0.5 }),
    mark: cel(TONE.mark, { floor: 0.45 }),
    station: cel(SOURCE.teal),
    stationDark: cel(TONE.stationDark),
    stationTop: cel(TONE.stationTop),
    ledgeTop: cel(TONE.ledge, { side: THREE.DoubleSide }),
    tan: cel(TONE.tan),
    redPanel: cel('#8E2A2C'),
    seat: cel(TONE.seat),
    pedestal: cel('#3A4446'),
    tank: cel(TONE.tank),
    steel: std(TONE.steel, { rough: 0.45, metal: 0.35, flat: false }),
    grey: cel(TONE.grey),
    fuse: cel('#5F7064'),
    fuseDoor: cel('#6E8072'),
    hose: cel(TONE.hose),
    hoseBand: cel('#3A2226'),
    cable: cel('#22282A', { floor: 0.35 }),
    housing: cel(TONE.housing),
    monitor: cel(TONE.monitor),
    dark: cel('#1A2224', { floor: 0.4 }),
    olive: cel(SOURCE.olive),
    oliveDeep: cel(SOURCE.oliveDeep, { side: THREE.DoubleSide }),
    rail: cel(TONE.rail),
    orange: cel(TONE.orange),
    keys: cel(TONE.keys, { floor: 0.4 }),
  };
  const rows = lining(zone, m);
  deck(zone, m, rows);
  const kit = batch();
  zone.add(windowBand(kit, m));
  overhang(kit, m);
  ceilingPanels(kit, m);
  camera(kit, m);
  hose(kit, m);
  walls(kit, m);
  const windows = sideWindows(zone, kit, m);
  const sessions = monitor(zone, kit, m, SCREENS[0], 'pe-display', 1100);
  const nav = monitor(zone, kit, m, SCREENS[1], 'pe-nav', 900);
  kit.done(zone);
  const scope = portStation(zone, m, CREW[0]);
  const readout = stbdStation(zone, m, CREW[1]);
  const seats = CREW.map((seat) => crewSeat(zone, m, seat));
  const aft = bulkhead(zone, m);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, 1.5);
  fill.position.set(...FILL.at);
  zone.add(fill);
  zone.add(new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power));
  return {
    sessions,
    nav,
    status: readout.status,
    sweep: scope.sweep,
    lamps: [...scope.lamps, ...readout.lamps],
    caution: scope.caution,
    windows,
    seats,
    door: { at: [0, 0, AFT], block: DOOR_BLOCKS.bridge, leaves: aft.leaves, ajar: 0, aft: aft.aft },
    zone,
    hidden: null,
    fill,
    tint: new THREE.Color(FILL.color),
    sky: new THREE.Color(),
    last: null,
    tick: null,
    jumpAt: null,
    settled: 'docked',
    homeward: false,
  };
}

///////////////
// Controls
///////////////

const crewControl = (seat) => ({
  id: seat.id,
  part: seat.name,
  kind: 'seat',
  act: 'sit',
  label: 'Crew seat: sit',
  seat: {
    eye: [seat.at[0] + Math.sin(seat.yaw) * 0.05, CREW_EYE, seat.at[1] + Math.cos(seat.yaw) * 0.05],
    look: [seat.at[0] + Math.sin(seat.yaw) * 20, 0.95, seat.at[1] + Math.cos(seat.yaw) * 20],
    stand: [seat.at[0] - Math.sin(seat.yaw) * 0.65, 0, seat.at[1] - Math.cos(seat.yaw) * 0.65],
  },
});

export const controls = [
  ...CREW.map(crewControl),
  { id: 'bridge-display', part: 'pe-display', kind: 'screen', act: 'sessions', label: 'Monitor: every session', seconds: 0.4 },
  {
    id: 'bridge-caution',
    part: 'pe-caution',
    kind: 'button',
    act: 'sessions',
    label: 'Caution: lit while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.caution) own.caution.position.y = 0.025 - 0.01 * Math.sin(Math.PI * p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The door slides open while the owner comes up to it facing it, or stands in its doorway while
// it is open, and shuts otherwise; its block stops the feet until it is more than half open
// (enterprise/quarters.js).
function slide(door, feet, dt) {
  let want = 0;
  if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
    const dx = door.at[0] - feet.x;
    const dz = door.at[2] - feet.z;
    const far = Math.hypot(dx, dz);
    const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
    const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
    want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
  }
  door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
  door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
  const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
  for (const { leaf, side } of door.leaves) leaf.position.x = side * k * TRAVEL;
}

export function idle(t, own, drive = {}, inner = {}) {
  if (!own?.door) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const alarm = !!drive.cloister;
  slide(own.door, drive.feet, dt);
  // The bridge, and its window live, is drawn only while it can be seen: from the bridge, or through
  // its door while the door is open. Shut, from the hall, only the leaves and the bulkhead's after
  // face and frame are drawn, and the hangar is not drawn for the window. Until the owner is placed
  // on the plan it is all drawn, and forward of the bulkhead it is drawn whichever zone the doorway
  // counts the feet in. (The helm's parts are built into the same zone, so they are hidden with it.)
  const seen = !drive.zone || drive.zone === 'bridge' || own.door.ajar > 0 || (drive.feet?.z ?? AFT) > AFT;
  own.hidden ??= behind(own.zone, [...own.door.leaves, { leaf: own.door.aft }]);
  for (const part of own.hidden) part.visible = seen;
  const pane = inner?.helm?.pane;
  if (pane) pane.visible = seen;

  // Which way the ship is going: home once it lifts from orbit, out once it lifts from the dock.
  if (phase === 'docked' || phase === 'orbit') own.settled = phase;
  own.homeward = flying && own.settled === 'orbit';
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const seconds = own.homeward ? BURN.home : BURN.out;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / seconds);

  // The radar sweeps; the stations' lamps step in a fixed pattern, quicker in flight.
  own.sweep.rotation.y = -t * (flying ? 4 : 1.6);
  const tick = Math.floor(t * (flying ? 5 : 1.6));
  if (tick !== own.tick) {
    own.tick = tick;
    own.lamps.forEach((lamp, k) => {
      lamp.visible = hash(tick * 7 + k * 3) > 0.3;
    });
  }

  // The caution lamp, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.caution.material.color.set(flash ? '#FF2A1A' : alarm ? '#5A120C' : '#3A0E0A');

  // The fill: cool off the window, washed by the burn's light through it.
  const sky = phase === 'jump' ? shine(p, !own.homeward) : { amount: 0, color: FILL.color };
  own.fill.intensity = FILL.power * (1 + (alarm ? 0.2 * Math.sin(t * 2.4 * TAU) : 0)) + 7 * sky.amount;
  own.fill.color.copy(own.tint).lerp(own.sky.set(sky.color), Math.min(1, sky.amount * 1.2));

  // The screens, painted again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const home = own.homeward || !!inner?.helm?.homing;
  const view = { phase, sessions, empty: !!drive.empty, t, home, along: 0 };
  repaint(own.sessions, JSON.stringify([phase, view.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, view);
  if (phase === 'lift') view.along = 0.06 * flight;
  else if (phase === 'jump') view.along = 0.06 + 0.88 * p;
  else if (phase === 'drop' || phase === 'land') view.along = 0.94 + 0.06 * (1 - flight);
  repaint(own.nav, [phase, home, Math.round(view.along * 60), phase === 'orbit' ? Math.floor(t * 4) : ''].join('|'), drawNav, view);
  repaint(own.status, phase, drawStatus, view);
}
