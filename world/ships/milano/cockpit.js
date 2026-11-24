// The cockpit under the Milano's bubble canopy, the upper deck over the lounge's forward end (frames
// 20 to 28; design.md beside this file, "The cockpit"). One long room on a pale grey plate floor with
// an aisle down its middle (22, 27): Quill's seat at the helm to port and the co-pilot's to starboard,
// the console pedestal between them under the canopy's one centre bar (20, 21, 23), the raised centre
// seat behind them in the aisle (22), the two rear stations further back (25, 26), and the floor hatch
// at the aft end that the ladder comes up through from the lounge (27; ways.js builds its rim, grab
// rails and well, and this file leaves it clear).
//
// The five seats are open grey frames with a grille behind the headrest, their seats, backs and
// headrests tan-orange leather rolls, blue harnesses with a chest buckle, and chrome hand grips on
// articulated arms; at the rear stations the inboard hand holds a gun grip under a sight. The pedestal
// carries the paired throttles in their ribbed housings, the switch panel with its two orange-ringed
// gauges, the red ring screen to port and the green one to starboard (the scanner), and the two rows
// of glass cylinder gauges either side of the centre bar's foot. A hooded panel stands before each
// front seat: the pilot's holds the sessions screen, the nav computer and the warning lamp, the
// co-pilot's the comms. Side consoles with rows of orange lamps stand by the front seats.
//
// From the seats the canopy is two clear panes split by the centre bar, with five tinted visor panes
// hung inside its upper edge, and a long pane down each side aft; the panes are the room's windows, so
// the hangar, the jump and the system are seen through them. Aft of the front panes the canopy is lined
// with a ribbed pale shell and its square lamps; the side walls below the sills are quilted, with a
// hinged inner frame beside each front seat; the aft end is a bulkhead with a round frame over the
// ladder's head, and racks and conduit either side of it.
//
// Everything is in the room's coordinates, which are the hull's (plan.js): port is +x, so from the
// seat +x is on the left of the view. The fittings are gathered into one mesh for each material, the
// five seats' together, and the faces of the panels are drawn on two canvases, one drawn once and one
// for the screens, drawn again only when what they show changes.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the cockpit (it has no doorway: the ladder reaches it)
//   build({ zones })       builds into zones.cockpit and returns what idle moves
//   controls               the five seats, the throttles (depart), the nav (home), the sessions screen,
//                          the comms, the warning lamp, the switch panel, the scanner
//   idle(t, own, drive)    the lamps, the warning lamp, the scanner's sweep, the jump's light, the screens
import { THREE, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, CANOPY, BAR, COCKPIT, SEATS, HELM, LAYOUT, canopyAt, arch, rowAt } from './plan.js';
import { PALETTE, LAMP, FACE, lit, materials, loft, bin, quad, block, cube, rod, pipe, mesh, dot, hash, unit, rolls, ringFrame, squareLamp } from './kit.js';
import { SECONDS as JUMP, shine } from './flight.js';

export const AREAS = ALL_AREAS.cockpit;
export const DOORWAYS = ALL_DOORWAYS.cockpit;

const TAU = Math.PI * 2;
const PORT = 1;                                     // +x: the pilot's left
const STARBOARD = -1;                               // -x: the co-pilot's right
const Y = COCKPIT;                                  // the floor

///////////////
// Measurements
///////////////

const [C0, C1] = LAYOUT.console.z;                  // the pedestal, from its face to the nose
const CH = LAYOUT.console.half;
const CTOP = LAYOUT.console.top;
const SIDE = LAYOUT.sides;                          // the side consoles by the front seats
const [S0, S1] = LAYOUT.shaft.z;                    // the floor hatch, kept clear
const SH = LAYOUT.shaft.half;
const AFT = 3.9;                                    // the aft bulkhead
const NOSE = 9.97;                                  // the low wall under the canopy's nose
const GLASS = 6.6;                                  // where the clear bubble begins over the seats
const SHELL = 0.2 * Math.PI;                        // the shell aft spans the arch from here round to PI - SHELL
const HOOD = { x: [0.43, 1.04], z: [9.3, 9.6], low: Y + 0.6, top: Y + 0.95, back: NOSE };  // the panel before each front seat
// The foot of each side wall, [z, half-width], aft to fore: the floor runs out to it.
const FOOT = [[AFT, 1.12], [4.4, 1.26], [5.0, 1.38], [8.9, 1.38], [9.6, 1.22], [NOSE, 1.1]];
const KICK = 0.15;                                  // the dark kick plate along the foot of each wall
const QUILT = 2;                                    // repeats of the quilting's pattern a metre
const BANNER = 3;                                   // seconds a message stays on a screen
const ALARM = new THREE.Color('#FF3B2E');
const AMBER = '#FFB45A';
const CREAM = '#FFE2B8';

const footAt = (z) => rowAt(FOOT, z)[1];

// A point on the inside of the canopy at z, `f` round its arch from the starboard sill (0) over the
// crown (PI / 2) to the port sill (PI), `grow` out from the glass (below zero, in toward the room).
function onCanopy(z, f, grow = 0) {
  const [, w, sill, crown] = canopyAt(z);
  return [-(w + grow) * Math.cos(f), sill + (crown - sill + grow) * Math.sin(f), z];
}

// The way in from the canopy at a point of it, toward the middle of its arch.
function inward(z, f) {
  const [, , sill] = canopyAt(z);
  const p = onCanopy(z, f);
  return unit([-p[0], sill - p[1], 0]);
}

///////////////
// Small geometry, gathered into bins
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dotOf = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

// A flat bar from a to b, `wide` across (along `side`, as near as it lies square to the bar) and
// `deep` through.
function strip(into, a, b, wide, deep, side = [1, 0, 0]) {
  const along = unit(sub(b, a));
  const across = unit(add(side, along, -dotOf(side, along)));
  block(into, mid(a, b), [across, cross(across, along), along], [wide / 2, deep / 2, Math.hypot(...sub(b, a)) / 2]);
}

// A flat piece through a ring of points round its middle, turned to face `facing`.
function fan(into, points, facing) {
  const c = points.reduce((sum, p) => add(sum, p, 1 / points.length), [0, 0, 0]);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    quad(into, [c, p, q, c], facing);
  });
}

// A ring of `n` points about `c`, `r` out along the plane of `u` and `v`.
const circle = (c, u, v, r, n) => Array.from({ length: n }, (_, i) => add(add(c, u, r * Math.cos((i / n) * TAU)), v, r * Math.sin((i / n) * TAU)));

// Rods along the canopy at z from f0 to f1, `grow` in from the glass, in `steps` pieces.
function arc(into, z, f0, f1, grow, t, steps = 8) {
  for (let i = 0; i < steps; i += 1) rod(into, onCanopy(z, f0 + ((f1 - f0) * i) / steps, grow), onCanopy(z, f0 + ((f1 - f0) * (i + 1)) / steps, grow), t);
}

// What was built about a seat's own middle, gathered into `into` moved to `at`.
function gather(into, from, [x, y, z]) {
  for (let i = 0; i < from.position.length; i += 3) into.position.push(from.position[i] + x, from.position[i + 1] + y, from.position[i + 2] + z);
  into.normal.push(...from.normal);
  into.uv.push(...from.uv);
}

// The way a panel faces: `yaw` turned from aft (toward the seats) round toward port, leaning back
// `lean`; and the panel's right and up as someone facing it sees them.
function facingOf(yaw, lean) {
  const n = [Math.sin(yaw) * Math.cos(lean), Math.sin(lean), -Math.cos(yaw) * Math.cos(lean)];
  const right = unit(cross([0, 1, 0], n));
  return { n, right, up: cross(n, right) };
}

// A named group on a panel's face, its middle at `at`: in it +x is the face's right, +y its up and
// +z out of it. A control is pointed at and reached there.
function onFace(parent, name, at, { right, up, n }) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...n)));
  parent.add(group);
  return group;
}

// A named group at [x, y, z].
function part(parent, name, at) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// Something unseen for the hand to point at: a box of `size` at `at` in `parent`.
function target(parent, size, at = [0, 0, 0]) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false }));
  box.position.set(...at);
  parent.add(box);
  return box;
}

///////////////
// The faces of the panels, drawn on canvases
///////////////

// Where each face is drawn on its canvas: [x, y, w, h] in pixels from the top left.
const BOARD = { w: 1024, h: 1024 };
const FACES = {
  switches: [0, 0, 256, 232],
  red: [256, 0, 128, 236],
  green: [384, 0, 128, 236],
  rack: [512, 0, 256, 128],
  nose: [768, 0, 256, 128],
  hoodPilot: [0, 256, 512, 392],
  hoodCopilot: [512, 256, 512, 392],
  side: [0, 648, 512, 160],
  vent: [512, 648, 256, 128],
};
const SCREENS = { w: 1024, h: 512 };
const LIVE = {
  sessions: [0, 0, 512, 336],
  nav: [512, 0, 384, 256],
  comms: [512, 256, 384, 256],
};

// A face's corners' uv on a canvas of `size`.
function uvOf([x, y, w, h], size) {
  const [u0, u1] = [x / size.w, (x + w) / size.w];
  const [v0, v1] = [1 - (y + h) / size.h, 1 - y / size.h];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

// A face `w` by `h` metres at `at`, facing `n`, its picture the region `where` of a canvas.
function picture(into, where, size, at, { right, up, n }, w, h, lift = 0) {
  const c = add(at, n, lift);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(c, right, (i * w) / 2), up, (j * h) / 2));
  quad(into, corners, n, uvOf(where, size));
}

// Lines across a screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// A round gauge: a dark dial, its scale's arc lit `colour` up to `sweep` (of PI, from 0.75 round to
// 2.25), the needle, and its name under it.
function gauge(pen, x, y, r, colour, sweep, label) {
  pen.fillStyle = '#0A0D10';
  dot(pen, x, y, r * 1.18);
  pen.lineWidth = r * 0.16;
  pen.strokeStyle = '#2A3038';
  pen.beginPath();
  pen.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.25);
  pen.stroke();
  pen.strokeStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, Math.PI * 0.75, Math.PI * sweep);
  pen.stroke();
  pen.strokeStyle = '#E8ECEF';
  pen.lineWidth = r * 0.07;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(Math.PI * sweep) * r * 0.85, y + Math.sin(Math.PI * sweep) * r * 0.85);
  pen.stroke();
  if (label) text(pen, label, x, y + r * 1.55, { font: fitFont(pen, label, r * 2.6, Math.round(r * 0.5), FACE, 600, 1), color: '#8C96A0', align: 'center', base: 'middle' });
}

// A screw head in each corner of a plate.
function screws(pen, w, h, r) {
  pen.fillStyle = '#5A6068';
  for (const [u, v] of [[0.04, 0.06], [0.96, 0.06], [0.04, 0.94], [0.96, 0.94]]) dot(pen, w * u, h * v, r);
}

// The switch panel on the pedestal (frame 23): a grey plate, its lamps' bezels and the sockets of
// its two rows of toggles over two round gauges ringed in orange.
function switchesFace(pen, w, h) {
  pen.fillStyle = '#3A3F45';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#22262B';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = '#15181B';
    pen.fillRect(w * (0.14 + i * 0.2), h * 0.07, w * 0.12, h * 0.07);
  }
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      pen.fillStyle = '#1A1D21';
      pen.fillRect(w * (0.15 + col * 0.2), h * (0.2 + row * 0.16), w * 0.1, h * 0.12);
    }
  }
  for (const [u, sweep] of [[0.3, 1.7], [0.7, 1.35]]) {
    const [x, y, r] = [w * u, h * 0.72, w * 0.13];
    pen.fillStyle = '#0B0E11';
    dot(pen, x, y, r * 1.3);
    pen.lineWidth = r * 0.28;
    pen.strokeStyle = '#FF8A2A';
    pen.beginPath();
    pen.arc(x, y, r * 1.05, Math.PI * 0.6, Math.PI * 2.4);
    pen.stroke();
    pen.strokeStyle = '#3FC8C0';
    pen.lineWidth = r * 0.14;
    pen.beginPath();
    pen.arc(x, y, r * 0.62, Math.PI * 0.75, Math.PI * sweep);
    pen.stroke();
  }
  screws(pen, w, h, w * 0.015);
}

// A ring screen, glass on dark (frame 23): rings and ticks in its colour, a cross, what it has found,
// and a word under it.
const ringScreen = (colour, word, seed) => (pen, w, h) => {
  pen.fillStyle = '#07100E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = colour === LAMP.red ? 'rgba(255,74,58,0.12)' : 'rgba(109,255,168,0.12)';
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h * 0.42, w * 0.4];
  pen.strokeStyle = colour;
  for (const [k, line] of [[1, 0.05], [0.68, 0.035], [0.36, 0.03]]) {
    pen.lineWidth = w * line;
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.lineWidth = w * 0.015;
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05);
    pen.lineTo(cx + Math.cos(a) * r * 1.14, cy + Math.sin(a) * r * 1.14);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = colour;
  for (let i = 0; i < 4; i += 1) {
    const a = TAU * hash(i, seed);
    const d = r * (0.2 + 0.7 * hash(i, seed + 1));
    dot(pen, cx + Math.cos(a) * d, cy + Math.sin(a) * d, w * 0.03);
  }
  for (let i = 0; i < 3; i += 1) pen.fillRect(w * 0.14, h * (0.78 + i * 0.05), w * (0.3 + 0.4 * hash(i, seed + 2)), h * 0.018);
  text(pen, word, w / 2, h * 0.95, { font: fitFont(pen, word, w * 0.86, Math.round(h * 0.06), FACE, 700, 2), color: colour, align: 'center' });
  scan(pen, w, h);
};

// An amber readout on a rack aft (frame 26): rows of lit figures and bars on black.
function rackFace(pen, w, h) {
  pen.fillStyle = '#0B0906';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A2A12';
  pen.fillRect(w * 0.03, h * 0.06, w * 0.94, h * 0.88);
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.14 + i * 0.16);
    pen.fillStyle = i % 2 ? '#FFB45A' : '#FFD08A';
    pen.fillRect(w * 0.08, y, w * (0.2 + 0.5 * hash(i, 9)), h * 0.07);
    pen.fillStyle = '#FF8A2A';
    pen.fillRect(w * 0.82, y, w * 0.1, h * 0.07);
  }
}

// The low wall under the nose, between the pedestal and the hoods: lit slots in a grey plate.
function noseFace(pen, w, h) {
  pen.fillStyle = '#5E6266';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = '#1C1E21';
    pen.fillRect(w * 0.08, h * (0.14 + i * 0.2), w * 0.84, h * 0.11);
    pen.fillStyle = '#E8DCC0';
    pen.fillRect(w * 0.1, h * (0.16 + i * 0.2), w * 0.8, h * 0.07);
  }
}

// A vented grey plate, as on the pedestal's flanks and the aft wall.
function ventFace(pen, w, h) {
  pen.fillStyle = '#7C8084';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2D31';
  pen.fillRect(w * 0.08, h * 0.16, w * 0.84, h * 0.68);
  for (let k = 0; k < 8; k += 1) {
    const y = h * (0.2 + k * 0.08);
    pen.fillStyle = '#0E1012';
    pen.fillRect(w * 0.1, y, w * 0.8, h * 0.04);
    pen.fillStyle = '#8A9096';
    pen.fillRect(w * 0.1, y + h * 0.04, w * 0.8, h * 0.012);
  }
  screws(pen, w, h, h * 0.03);
}

// The pilot's hood (frames 20, 23): a dark plate, a column of small dials at its left, the bezel the
// sessions screen sits in, and the nav computer's to its right.
function hoodPilot(pen, w, h) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5058';
  pen.lineWidth = w * 0.012;
  pen.strokeRect(w * 0.01, h * 0.01, w * 0.98, h * 0.98);
  [['#FFB45A', 1.6, 'O2'], ['#3FC8C0', 1.3, 'AUX'], ['#6DFFA8', 1.9, 'GRAV']].forEach(([colour, sweep, label], i) => gauge(pen, w * 0.075, h * (0.2 + i * 0.29), w * 0.04, colour, sweep, label));
  pen.fillStyle = '#0E1114';
  pen.fillRect(w * 0.15, h * 0.12, w * 0.6, h * 0.62);
  pen.fillRect(w * 0.77, h * 0.12, w * 0.21, h * 0.42);
  text(pen, 'CREW', w * 0.45, h * 0.86, { font: `700 ${Math.round(h * 0.07)}px ${FACE}`, color: '#8C96A0', align: 'center', base: 'middle', track: '3px' });
  text(pen, 'NAV', w * 0.875, h * 0.86, { font: `700 ${Math.round(h * 0.07)}px ${FACE}`, color: '#8C96A0', align: 'center', base: 'middle', track: '3px' });
  screws(pen, w, h, w * 0.008);
}

// The co-pilot's hood: two gauges at its left, the comms' bezel, and a column of lamps.
function hoodCopilot(pen, w, h) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5058';
  pen.lineWidth = w * 0.012;
  pen.strokeRect(w * 0.01, h * 0.01, w * 0.98, h * 0.98);
  gauge(pen, w * 0.14, h * 0.3, w * 0.07, '#FFB45A', 1.35, 'THRUST');
  gauge(pen, w * 0.14, h * 0.72, w * 0.07, '#FF8A2A', 1.95, 'FUEL');
  pen.fillStyle = '#0E1114';
  pen.fillRect(w * 0.31, h * 0.12, w * 0.5, h * 0.66);
  text(pen, 'COMMS', w * 0.56, h * 0.88, { font: `700 ${Math.round(h * 0.07)}px ${FACE}`, color: '#8C96A0', align: 'center', base: 'middle', track: '3px' });
  for (let i = 0; i < 6; i += 1) {
    pen.fillStyle = '#121518';
    pen.fillRect(w * 0.86, h * (0.1 + i * 0.13), w * 0.1, h * 0.08);
    pen.fillStyle = i % 3 === 1 ? '#6DFFA8' : '#FFB45A';
    pen.fillRect(w * 0.87, h * (0.11 + i * 0.13), w * 0.08, h * 0.06);
  }
  screws(pen, w, h, w * 0.008);
}

// The side console's face toward its seat: a grey plate, louvres, a stencil and a row of switches.
function sideFace(pen, w, h) {
  pen.fillStyle = '#6E7276';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#25282C';
  pen.fillRect(w * 0.04, h * 0.18, w * 0.4, h * 0.64);
  for (let k = 0; k < 7; k += 1) {
    pen.fillStyle = '#0C0E10';
    pen.fillRect(w * 0.06, h * (0.22 + k * 0.08), w * 0.36, h * 0.04);
  }
  pen.strokeStyle = '#3A3F46';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.5, h * 0.18, w * 0.46, h * 0.64);
  for (let i = 0; i < 6; i += 1) {
    pen.fillStyle = '#1A1D21';
    dot(pen, w * (0.56 + i * 0.07), h * 0.36, h * 0.06);
  }
  text(pen, 'M-SHIP 7', w * 0.73, h * 0.66, { font: fitFont(pen, 'M-SHIP 7', w * 0.4, Math.round(h * 0.16), FACE, 700, 2), color: '#B8662A', align: 'center', base: 'middle' });
  screws(pen, w, h, h * 0.03);
}

const STILL = { switches: switchesFace, red: ringScreen(LAMP.red, 'TARGET', 3), green: ringScreen(LAMP.green, 'SCANNER', 7), rack: rackFace, nose: noseFace, hoodPilot, hoodCopilot, side: sideFace, vent: ventFace };

// The board every still face is drawn on.
function stillBoard() {
  const texture = canvasTex(BOARD.w, BOARD.h, (pen) => {
    for (const [name, [x, y, w, h]] of Object.entries(FACES)) {
      pen.save();
      pen.translate(x, y);
      STILL[name](pen, w, h);
      pen.restore();
    }
  });
  return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false });
}

///////////////
// The screens
///////////////

const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHASE = { docked: 'LANDED', lift: 'LIFTING OFF', jump: 'JUMP POINT', drop: 'CLEAR OF THE JUMP', land: 'LANDING', orbit: 'IN ORBIT' };

// The sessions screen: the space's sessions, each with its state and how much of its context it has
// used, or how to start a space; amber across the top, red while a session waits on the owner.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#06111C';
  pen.fillRect(0, 0, w, h);
  const u = w / 512;
  pen.fillStyle = view.alarm ? 'rgba(255,70,50,0.32)' : 'rgba(224,123,44,0.28)';
  pen.fillRect(0, 0, w, 46 * u);
  text(pen, 'CREW', 16 * u, 33 * u, { font: `700 ${Math.round(28 * u)}px ${FACE}`, color: view.alarm ? '#FFB0A0' : AMBER, track: `${Math.round(4 * u)}px` });
  text(pen, PHASE[view.phase] ?? 'LANDED', w - 16 * u, 33 * u, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: CREAM, align: 'right', track: `${Math.round(2 * u)}px` });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.6, { font: fitFont(pen, words, w * 0.9, Math.round(42 * u), FACE, 700, 1), color: CREAM, align: 'center' });
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.6, { font: `700 ${Math.round(40 * u)}px ${FACE}`, color: AMBER, align: 'center', track: `${Math.round(3 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 56 * u) / most;
    shown.forEach((entry, i) => {
      const y = 52 * u + slot * (i + 0.7);
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      dot(pen, 22 * u, y - 9 * u, 7 * u);
      const word = WORD[entry.status] ?? WORD.unknown;
      const used = Number.isFinite(entry.ctx) ? `${Math.round(entry.ctx)}%` : '';
      pen.font = `600 ${Math.round(22 * u)}px ${FACE}`;
      const room = w - 52 * u - pen.measureText(word).width - (used ? 70 * u : 0) - 24 * u;
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 40 * u, y, { font: fitFont(pen, name, room, Math.round(28 * u), FACE, 700, 0), color: '#F2E8DA' });
      if (used) text(pen, used, w - 24 * u - pen.measureText(word).width - 16 * u, y, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: '#B89A78', align: 'right' });
      text(pen, word, w - 16 * u, y, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: hue, align: 'right', track: `${Math.round(u)}px` });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 40 * u, 52 * u + slot * (most - 0.3), { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: AMBER, track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The nav computer: a chart, the ship and a dashed course from it to the jump point, and HOME across
// it for a moment once the course home is plotted.
function drawNav(pen, w, h, view) {
  pen.fillStyle = '#04101A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#123247';
  pen.lineWidth = 1;
  for (let k = 1; k < 8; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 8, 0);
    pen.lineTo((w * k) / 8, h);
    pen.moveTo(0, (h * k) / 6);
    pen.lineTo(w, (h * k) / 6);
    pen.stroke();
  }
  pen.fillStyle = '#9FD4F0';
  for (let i = 0; i < 14; i += 1) dot(pen, w * hash(i, 21), h * (0.15 + 0.8 * hash(i, 22)), w * 0.006);
  const [ax, ay, bx, by] = [w * 0.2, h * 0.72, w * 0.78, h * 0.32];
  pen.strokeStyle = '#FFB45A';
  pen.lineWidth = w * 0.012;
  pen.setLineDash?.([w * 0.03, w * 0.02]);
  pen.beginPath();
  pen.moveTo(ax, ay);
  pen.quadraticCurveTo(w * 0.45, h * 0.3, bx, by);
  pen.stroke();
  pen.setLineDash?.([]);
  pen.strokeStyle = '#6DFFA8';
  pen.lineWidth = w * 0.01;
  pen.beginPath();
  pen.arc(bx, by, w * 0.05, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#FFE2B8';
  dot(pen, ax, ay, w * 0.018);
  text(pen, 'NAV', w * 0.05, h * 0.16, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: '#7FB8D8', track: '2px' });
  if (view.banner) {
    pen.fillStyle = 'rgba(4,16,26,0.82)';
    pen.fillRect(0, h * 0.36, w, h * 0.3);
    text(pen, view.banner, w / 2, h * 0.58, { font: fitFont(pen, view.banner, w * 0.8, Math.round(h * 0.22), FACE, 700, 4), color: '#6DFFA8', align: 'center' });
  }
  scan(pen, w, h);
}

// The comms screen: a carrier wave, quiet, save for the session that waits on the owner or the
// channel opened to answer it.
function drawComms(pen, w, h, view) {
  pen.fillStyle = '#0B0E12';
  pen.fillRect(0, 0, w, h);
  const u = w / 384;
  text(pen, 'COMMS', 14 * u, 30 * u, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: AMBER, track: `${Math.round(3 * u)}px` });
  text(pen, 'CH 3', w - 14 * u, 30 * u, { font: `600 ${Math.round(20 * u)}px ${FACE}`, color: '#8C7A62', align: 'right' });
  pen.strokeStyle = view.open ? '#6DFFA8' : '#3A6B78';
  pen.lineWidth = 3 * u;
  pen.beginPath();
  for (let i = 0; i <= 64; i += 1) {
    const x = 14 * u + ((w - 28 * u) * i) / 64;
    const y = h * 0.5 + Math.sin(i * 0.7) * h * (view.open ? 0.12 : 0.04) * (0.6 + 0.4 * Math.sin(i * 0.23));
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
  if (view.open) {
    text(pen, 'CHANNEL OPEN', 14 * u, h * 0.88, { font: fitFont(pen, 'CHANNEL OPEN', w - 28 * u, Math.round(26 * u), FACE, 700, 2), color: '#6DFFA8' });
  } else if (view.waiting) {
    const words = `WAITING: ${view.waiting}`;
    text(pen, words, 14 * u, h * 0.88, { font: fitFont(pen, words, w - 28 * u, Math.round(24 * u), FACE, 700, 1), color: '#FF8A5A' });
  }
  scan(pen, w, h);
}

// Draw a screen's region of the live board again when what it shows has changed.
function repaint(own, name, key, paint, view) {
  const board = own.board;
  if (board.shown[name] === key) return;
  board.shown[name] = key;
  const canvas = board.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  const [x, y, w, h] = LIVE[name];
  pen.save();
  pen.translate(x, y);
  pen.beginPath();
  pen.rect(0, 0, w, h);
  pen.clip();
  paint(pen, w, h, view);
  pen.restore();
  board.texture.needsUpdate = true;
}

// The quilting on the side walls (frames 24, 25): padded diamonds and their stitching, a tile of it.
function quilting() {
  const texture = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#B4B6B8';
    pen.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let i = -1; i <= n; i += 1) {
      for (let j = -1; j <= n; j += 1) {
        const [cx, cy] = [(i + 0.5) * s + (j % 2 ? s / 2 : 0), (j + 0.5) * s];
        const shade = pen.createRadialGradient?.(cx - s * 0.12, cy - s * 0.12, s * 0.05, cx, cy, s * 0.62);
        if (shade?.addColorStop) {
          shade.addColorStop(0, '#E2E4E6');
          shade.addColorStop(1, '#8E9194');
          pen.fillStyle = shade;
        }
        pen.beginPath();
        pen.moveTo(cx, cy - s / 2);
        pen.lineTo(cx + s / 2, cy);
        pen.lineTo(cx, cy + s / 2);
        pen.lineTo(cx - s / 2, cy);
        pen.closePath();
        pen.fill();
      }
    }
    pen.strokeStyle = '#4A4C50';
    pen.lineWidth = 3;
    for (let k = -n; k <= 2 * n; k += 1) {
      pen.beginPath();
      pen.moveTo(k * s, 0);
      pen.lineTo(k * s + h, h);
      pen.moveTo(k * s, 0);
      pen.lineTo(k * s - h, h);
      pen.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

///////////////
// The seats
///////////////

// One seat, built about its own middle on the floor facing the nose and gathered at `at` into the
// shared bins (frames 21, 22, 24, 25, 26): an open grey frame on a post, a grille box behind the
// headrest and a strut and canister on its back; the seat, the back and the headrest banks of
// tan-orange leather rolls; padded arms; the blue harness, two shoulder straps and the lap and crotch
// straps meeting at a round chrome buckle with lit studs; and a chrome grip on an articulated arm at
// the end of each arm. At a rear station (`gun`, the side toward the aisle) that hand holds a gun
// grip, two uprights and a leather-wrapped bar, under a sight frame of glass.
function seat(shared, at, { gun = 0 } = {}) {
  const s = { pale: bin(), leather: bin(), harness: bin(), chrome: bin(), dark: bin(), machinery: bin(), buckle: bin(), red: bin(), glassy: bin() };
  const X = [1, 0, 0];
  const UPWARD = [0, 1, 0];
  const FWD = [0, 0, 1];
  // The frame.
  cube(s.pale, [0, 0.02, -0.06], [0.44, 0.04, 0.5]);
  cube(s.pale, [0, 0.2, -0.08], [0.14, 0.32, 0.16]);
  cube(s.pale, [0, 0.39, 0], [0.54, 0.05, 0.52]);
  for (const side of [-1, 1]) {
    cube(s.pale, [side * 0.25, 0.32, 0], [0.03, 0.09, 0.5]);
    cube(s.pale, [side * 0.25, 0.95, -0.37], [0.05, 1.06, 0.07]);
    cube(s.pale, [side * 0.27, 0.64, 0], [0.05, 0.04, 0.44]);
    cube(s.pale, [side * 0.27, 0.52, -0.14], [0.04, 0.2, 0.04]);
  }
  cube(s.pale, [0, 1.49, -0.37], [0.56, 0.05, 0.08]);
  cube(s.pale, [0, 0.47, -0.38], [0.54, 0.05, 0.07]);
  cube(s.pale, [0, 1.05, -0.42], [0.5, 0.04, 0.04]);
  // The grille box behind the headrest, its slats facing aft; the strut and the canister.
  cube(s.pale, [0, 1.32, -0.47], [0.4, 0.26, 0.12]);
  for (let i = 0; i < 6; i += 1) {
    const y = 1.215 + i * 0.042;
    quad(s.dark, [[-0.17, y, -0.532], [0.17, y, -0.532], [0.17, y + 0.022, -0.532], [-0.17, y + 0.022, -0.532]], [0, 0, -1]);
  }
  pipe(s.machinery, [0.14, 0.5, -0.45], [0.14, 1.12, -0.45], 0.032, 6);
  pipe(s.chrome, [0.14, 1.12, -0.45], [0.14, 1.18, -0.45], 0.018, 6);
  pipe(s.machinery, [-0.12, 0.58, -0.465], [-0.12, 0.86, -0.465], 0.05, 8);
  // The leather: the seat, the back and the headrest, banks of rolls on their backing, and the arm pads.
  cube(s.leather, [0, 0.44, 0.01], [0.48, 0.05, 0.48]);
  rolls(s.leather, [-0.24, 0.465, -0.23], X, FWD, 0.48, 0.48, 4, UPWARD, 0.045);
  cube(s.leather, [0, 0.86, -0.345], [0.44, 0.7, 0.04]);
  rolls(s.leather, [-0.22, 0.52, -0.325], X, UPWARD, 0.44, 0.68, 6, FWD, 0.05);
  cube(s.leather, [0, 1.335, -0.35], [0.32, 0.2, 0.05]);
  rolls(s.leather, [-0.16, 1.24, -0.325], X, UPWARD, 0.32, 0.19, 4, FWD, 0.03);
  for (const side of [-1, 1]) cube(s.leather, [side * 0.27, 0.675, 0.02], [0.07, 0.03, 0.38]);
  // The harness and its buckle.
  for (const side of [-1, 1]) {
    strip(s.harness, [side * 0.11, 1.31, -0.272], [side * 0.03, 0.86, -0.262], 0.055, 0.012);
    strip(s.harness, [side * 0.23, 0.5, 0.06], [side * 0.035, 0.79, -0.25], 0.05, 0.012);
  }
  strip(s.harness, [0, 0.5, 0.16], [0, 0.77, -0.255], 0.05, 0.012);
  pipe(s.chrome, [0, 0.82, -0.272], [0, 0.82, -0.236], 0.05, 8);
  fan(s.chrome, circle([0, 0.82, -0.236], X, UPWARD, 0.05, 8), FWD);
  for (const [dx, dy] of [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) cube(s.buckle, [dx, 0.82 + dy, -0.232], [0.014, 0.014, 0.01]);
  // A flight grip on its articulated arm, at the end of an arm.
  // Two chrome grips side by side on a crossbar, at the end of a two-link chrome arm (22, 24).
  const grip = (side) => {
    const [x0, x1] = [side * 0.27, side * 0.31];
    rod(s.chrome, [x0, 0.66, 0.18], [x0, 0.8, 0.3], 0.035);                       // the lower link
    pipe(s.chrome, [x0 - 0.03, 0.8, 0.3], [x0 + 0.03, 0.8, 0.3], 0.045, 8);       // its elbow
    rod(s.chrome, [x0, 0.8, 0.3], [x1, 0.87, 0.4], 0.03);                         // the upper link
    pipe(s.chrome, [x1 - 0.09, 0.88, 0.41], [x1 + 0.09, 0.88, 0.41], 0.022, 8);   // the crossbar
    for (const dx of [-0.07, 0.07]) {
      pipe(s.chrome, [x1 + dx, 0.88, 0.41], [x1 + dx, 1.04, 0.4], 0.026, 8);      // a grip
      cube(s.dark, [x1 + dx, 1.055, 0.4], [0.055, 0.03, 0.055]);                 // its thumb cap
    }
    cube(s.red, [x1, 0.9, 0.43], [0.014, 0.02, 0.012]);
  };
  for (const side of [-1, 1]) {
    if (side !== gun) {
      grip(side);
      continue;
    }
    // The gun grip and its sight.
    const x = side * 0.25;
    rod(s.chrome, [side * 0.27, 0.66, 0.2], [x, 0.8, 0.34], 0.03);
    cube(s.chrome, [x, 0.815, 0.35], [0.2, 0.025, 0.06]);
    for (const dx of [-0.08, 0.08]) rod(s.chrome, [x + dx, 0.82, 0.36], [x + dx, 0.97, 0.37], 0.022);
    pipe(s.leather, [x - 0.07, 0.9, 0.366], [x + 0.07, 0.9, 0.366], 0.026, 6);
    const sight = [[x - 0.1, 0.99, 0.44], [x + 0.1, 0.99, 0.44], [x + 0.1, 1.12, 0.44], [x - 0.1, 1.12, 0.44]];
    sight.forEach((p, i) => rod(s.chrome, p, sight[(i + 1) % 4], 0.016));
    rod(s.chrome, [x, 0.97, 0.38], [x, 0.99, 0.44], 0.02);
    quad(s.glassy, sight, [0, 0, -1]);
  }
  for (const [name, into] of Object.entries(s)) gather(shared[name], into, at);
}

// The seat's part for the hand: its seat and its back, small enough that the eye of someone sitting
// in it is outside them, in a group named `name`.
function seatPart(parent, name, [x, y, z]) {
  const group = part(parent, name, [x, y + 0.5, z]);
  target(group, [0.5, 0.12, 0.5], [0, -0.04, 0.02]);
  target(group, [0.5, 0.95, 0.12], [0, 0.42, -0.37]);
  return group;
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const g = zones.cockpit;
  const M = materials();
  const own = { now: 0, last: null, jumpAt: null, homeAt: -99, openAt: -99, bank: { on: false, thrown: 0 } };
  M.pale.emissive.set('#262626');
  M.plate.emissive.set('#1C1C1C');
  M.quilt.map = quilting();
  M.quilt.color.set('#7A7E84');
  const fixed = { pale: bin(), plate: bin(), quilt: bin(), dark: bin(), frame: bin(), chrome: bin(), machinery: bin(), leather: bin(), harness: bin(), buckle: bin(), red: bin(), glassy: bin(), visor: bin(), square: bin(), amber: bin(), cores: bin(), faces: bin(), screens: bin() };

  // The light: daylight under the canopy's crown over the seats, a warmer lamp aft over the stations,
  // and a fill from the sky through the glass.
  const light = (colour, power, reach, at) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.6);
    lamp.position.set(...at);
    g.add(lamp);
    return { lamp, colour: new THREE.Color(colour), power };
  };
  own.lights = { fore: light('#EEF2F6', 3.4, 6.5, [0, 6.75, 8.1]), aft: light('#FFDDB0', 2.8, 5, [0, 6.35, 4.9]) };
  const sky = new THREE.HemisphereLight('#DCE4EA', '#4E4A46', 0.95);
  g.add(sky);
  own.sky = { light: sky, colour: sky.color.clone(), power: sky.intensity };

  // The floor: pale grey plates out to the walls, the hatch at its aft end cut out; the aisle's raised
  // edges, and the seams between the plates.
  const outline = [...FOOT.map(([z, x]) => [x, z]), ...FOOT.slice().reverse().map(([z, x]) => [-x, z])];
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  shape.holes.push(new THREE.Path([[-SH, S0], [SH, S0], [SH, S1], [-SH, S1]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const floorShape = new THREE.ShapeGeometry(shape);
  floorShape.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorShape, M.plate);
  floor.position.y = Y;
  floor.name = 'milano-cockpit-floor';
  g.add(floor);
  for (const side of [-1, 1]) cube(fixed.dark, [side * 0.37, Y + 0.012, 6.8], [0.04, 0.024, 4.4]);
  for (const side of [-1, 1]) cube(fixed.dark, [side * 0.9, Y + 0.003, 6.95], [0.014, 0.006, 5.9]);
  for (let z = 4.7; z < 9.8; z += 0.62) {
    const reach = footAt(z) - 0.02;
    cube(fixed.dark, [0, Y + 0.003, z], [2 * reach, 0.006, 0.014]);
  }
  for (const side of [-1, 1]) cube(fixed.plate, [side * 0.18, Y + 0.008, 6.4], [0.26, 0.016, 0.6]);

  // The side walls below the sills, a dark kick plate and the quilting over it, with pale ribs
  // between the quilted panels.
  const stations = [AFT, 4.4, 5.0, 5.6, 6.2, GLASS, 7.2, 7.8, 8.3, 8.9, 9.3, 9.6, NOSE];
  const wallRing = (z, side) => {
    const [, w, sill] = canopyAt(z);
    const f = footAt(z);
    return [[side * f, Y, z], [side * f, Y + KICK, z], [side * (w - 0.03), sill, z]];
  };
  for (const side of [PORT, STARBOARD]) {
    for (let i = 0; i < stations.length - 1; i += 1) {
      const [a, b] = [wallRing(stations[i], side), wallRing(stations[i + 1], side)];
      quad(fixed.dark, [a[0], b[0], b[1], a[1]], [-side, 0, 0]);
      const rise = (r) => Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
      quad(fixed.quilt, [a[1], b[1], b[2], a[2]], [-side, 0, 0], [[a[1][2] * QUILT, 0], [b[1][2] * QUILT, 0], [b[1][2] * QUILT, rise(b) * QUILT], [a[1][2] * QUILT, rise(a) * QUILT]]);
    }
    for (const z of [4.4, 5.0, 5.6, 6.2, GLASS, 7.8]) {
      const r = wallRing(z, side);
      rod(fixed.pale, add(r[0], [-side * 0.03, 0, 0]), add(r[2], [-side * 0.03, 0, 0]), 0.06);
    }
  }

  // The shell lining the canopy aft of the clear bubble (frame 22): pale, ribbed, its square lamps in
  // dark bezels; and the canopy's frame inside, its sills, the rails over the long side panes, the
  // heavy arch where the bubble begins, and the one centre bar along the crown and down to the
  // pedestal.
  const shellZ = [AFT, 4.4, 5.0, 5.6, 6.2, GLASS];
  const shellF = Array.from({ length: 9 }, (_, i) => SHELL + ((Math.PI - 2 * SHELL) * i) / 8);
  for (let i = 0; i < shellZ.length - 1; i += 1) {
    for (let k = 0; k < shellF.length - 1; k += 1) {
      const corners = [[shellZ[i], shellF[k]], [shellZ[i + 1], shellF[k]], [shellZ[i + 1], shellF[k + 1]], [shellZ[i], shellF[k + 1]]].map(([z, f]) => onCanopy(z, f, -0.04));
      quad(fixed.pale, corners, inward((shellZ[i] + shellZ[i + 1]) / 2, (shellF[k] + shellF[k + 1]) / 2));
    }
  }
  for (const [f0, f1] of [[0, SHELL], [Math.PI - SHELL, Math.PI]]) {
    for (let k = 0; k < 2; k += 1) {
      const [fa, fb] = [f0 + ((f1 - f0) * k) / 2, f0 + ((f1 - f0) * (k + 1)) / 2];
      quad(fixed.pale, [onCanopy(AFT, fa, -0.04), onCanopy(4.4, fa, -0.04), onCanopy(4.4, fb, -0.04), onCanopy(AFT, fb, -0.04)], inward(4.15, (fa + fb) / 2));
    }
  }
  for (const z of [4.4, 5.0, 5.6, 6.2]) arc(fixed.pale, z, z === 4.4 ? 0 : SHELL, z === 4.4 ? Math.PI : Math.PI - SHELL, -0.08, 0.06, z === 4.4 ? 10 : 6);
  for (const z of [4.7, 5.3, 5.9]) {
    for (const f of [0.38 * Math.PI, 0.62 * Math.PI]) {
      const p = onCanopy(z, f, -0.06);
      squareLamp(fixed.dark, add(p, [0, 0.008, 0]), 0.26);
      squareLamp(fixed.square, p, 0.17);
    }
  }
  for (const f of [0.26 * Math.PI, 0.74 * Math.PI]) {
    for (let i = 0; i < shellZ.length - 1; i += 1) pipe(fixed.machinery, onCanopy(shellZ[i], f, -0.09), onCanopy(shellZ[i + 1], f, -0.09), 0.03, 6);
  }
  for (const f of [0.47 * Math.PI, 0.53 * Math.PI]) {
    for (let i = 0; i < shellZ.length - 1; i += 1) pipe(fixed.dark, onCanopy(shellZ[i], f, -0.075), onCanopy(shellZ[i + 1], f, -0.075), 0.012, 5);
  }
  const sillZ = [AFT, ...CANOPY.map(([z]) => z).filter((z) => z > AFT && z < 10.5)];
  for (const f of [0, Math.PI]) {
    for (let i = 0; i < sillZ.length - 1; i += 1) rod(fixed.frame, onCanopy(sillZ[i], f, -0.05), onCanopy(sillZ[i + 1], f, -0.05), 0.07);
  }
  for (const f of [SHELL, Math.PI - SHELL]) rod(fixed.frame, onCanopy(4.4, f, -0.06), onCanopy(GLASS, f, -0.06), 0.06);
  arc(fixed.frame, GLASS, 0, Math.PI, -0.07, 0.1, 12);
  const crown = [6.2, GLASS, 7.2, 7.8, 8.4, 9.0, 9.4, 9.75].map((z) => onCanopy(z, Math.PI / 2, -BAR.half - 0.02));
  const foot = [0, CTOP + 0.05, BAR.to + 0.03];
  const path = [...crown, foot];
  for (let i = 0; i < path.length - 1; i += 1) {
    strip(fixed.frame, path[i], path[i + 1], 0.075, 0.05);                         // a slim grey spar (20, 21)
    const down = (p) => add(p, unit(sub([0, canopyAt(p[2])[2], p[2]], p)), 0.027);
    strip(fixed.dark, down(path[i]), down(path[i + 1]), 0.03, 0.01);
  }
  const last = crown[crown.length - 1];
  for (let k = 1; k < 5; k += 1) {
    const p = add(last, sub(foot, last), k / 5);
    cube(fixed.dark, add(p, [0, 0, -0.04]), [0.1, 0.03, 0.012]);
  }
  for (const side of [-1, 1]) strip(fixed.frame, add(foot, [0, 0.22, -0.02]), add(foot, [side * 0.13, 0.02, 0]), 0.04, 0.04, [0, 0, 1]);
  cube(fixed.frame, add(foot, [0, -0.02, 0]), [0.22, 0.05, 0.1]);

  // The canopy's glass from inside, the room's window: the bubble from where it begins over the seats
  // to the nose, and a long pane down each side aft of it (frame 28).
  const rings = CANOPY.map((c) => arch(c, -0.02));
  const firstGlass = CANOPY.findIndex(([z]) => z >= GLASS - 1e-6);
  const glass = loft(g, rings, [basic('#A9D2E8', { opacity: 0.12, side: THREE.DoubleSide, fog: false, depthWrite: false })], [], {
    open: true,
    caps: [undefined, 0],
    shadow: false,
    skip: (k, r) => r === 0 || (r < firstGlass && k >= 2 && k <= 7),
  });
  glass.name = 'milano-canopy-glass';
  glass.userData.outside = 'window';
  own.glass = glass;

  // The visor strips hung close under the canopy's upper edge before the front seats (frames 20,
  // 21): thin tinted glass, a slim rim and a clamp to the canopy, high over the view out.
  for (const f of [0.36, 0.44, 0.56, 0.64].map((k) => k * Math.PI)) {
    const [z0, z1, half] = [9.12, 9.34, 0.035 * Math.PI];
    const corner = (z, df) => onCanopy(z, f + df, -0.07);
    const pane = [corner(z0 + 0.03, -half), corner(z0, -half * 0.8), corner(z0, half * 0.8), corner(z0 + 0.03, half), corner(z1 - 0.03, half), corner(z1, half * 0.8), corner(z1, -half * 0.8), corner(z1 - 0.03, -half)];
    fan(fixed.visor, pane, inward((z0 + z1) / 2, f));
    pane.forEach((p, i) => rod(fixed.frame, p, pane[(i + 1) % pane.length], 0.007));
    const hinge = corner((z0 + z1) / 2, f > Math.PI / 2 ? -half : half);
    rod(fixed.frame, hinge, onCanopy((z0 + z1) / 2, f + (f > Math.PI / 2 ? -half : half), -0.03), 0.02);
  }

  // The hinged inner frame beside each front seat (frames 24, 25): a slim frame inside the side
  // glass, a bar across it, its hinge at the top and the strut from the sill that holds it.
  for (const side of [PORT, STARBOARD]) {
    const [fa, fb] = side > 0 ? [0.74 * Math.PI, Math.PI - 0.02] : [0.02, 0.26 * Math.PI];
    const [za, zb] = [7.85, 8.85];
    arc(fixed.pale, za, fa, fb, -0.1, 0.035, 3);
    arc(fixed.pale, zb, fa, fb, -0.1, 0.035, 3);
    arc(fixed.pale, (za + zb) / 2, fa, fb, -0.1, 0.025, 3);
    const top = side > 0 ? fa : fb;
    const low = side > 0 ? fb : fa;
    rod(fixed.pale, onCanopy(za, top, -0.1), onCanopy(zb, top, -0.1), 0.035);
    rod(fixed.pale, onCanopy(za, low, -0.1), onCanopy(zb, low, -0.1), 0.035);
    pipe(fixed.chrome, onCanopy(za + 0.1, top, -0.08), onCanopy(zb - 0.1, top, -0.08), 0.02, 6);
    const strut = [onCanopy(8.05, side > 0 ? Math.PI : 0, -0.12), onCanopy(8.25, side > 0 ? 0.86 * Math.PI : 0.14 * Math.PI, -0.11)];
    pipe(fixed.machinery, strut[0], mid(...strut), 0.028, 6);
    pipe(fixed.chrome, mid(...strut), strut[1], 0.014, 6);
  }

  // The aft bulkhead under the shell, with the round frame over the ladder's head and its small
  // lamps, the dark recess inside it with its conduit; racks either side with amber readouts, boxes
  // and cabling; conduit down the bulkhead and along the walls under the sills (frames 22, 25, 26).
  const back = [[-footAt(AFT), Y, AFT], [footAt(AFT), Y, AFT], ...arch(canopyAt(AFT), -0.04).reverse().map(([x, y]) => [x, y, AFT])];
  fan(fixed.pale, back.map((p) => add(p, [0, 0, 0.005])), [0, 0, 1]);
  const ring = [0, Y + 1.0, AFT + 0.06];
  ringFrame(fixed.pale, ring, 0.42, 0.56, 0.1, -Infinity, { sides: 20, bulbs: fixed.amber, lamps: [-1.2, -0.6, 0, 0.6, 1.2] });
  fan(fixed.dark, circle(add(ring, [0, 0, -0.04]), [1, 0, 0], [0, 1, 0], 0.43, 16), [0, 0, 1]);
  for (const dy of [-0.22, 0, 0.2]) pipe(fixed.machinery, add(ring, [-0.42, dy, -0.02]), add(ring, [0.42, dy, -0.02]), 0.025, 6);
  picture(fixed.faces, FACES.rack, BOARD, add(ring, [0, 0.12, -0.01]), facingOf(0, 0), 0.26, 0.13);
  for (const side of [PORT, STARBOARD]) {
    const x = side * 0.84;
    const [z0, z1] = [AFT + 0.02, AFT + 0.18];
    for (const dx of [-0.2, 0.2]) cube(fixed.machinery, [x + dx, Y + 0.6, (z0 + z1) / 2], [0.04, 1.2, z1 - z0]);
    for (const y of [0.05, 0.42, 0.8, 1.15]) cube(fixed.pale, [x, Y + y, (z0 + z1) / 2], [0.42, 0.03, z1 - z0]);
    cube(fixed.dark, [x - 0.07, Y + 0.24, z0 + 0.07], [0.2, 0.32, 0.1]);
    cube(fixed.pale, [x + 0.1, Y + 0.2, z0 + 0.07], [0.14, 0.22, 0.12]);
    cube(fixed.dark, [x + 0.05, Y + 0.6, z0 + 0.06], [0.3, 0.3, 0.08]);
    picture(fixed.faces, FACES.rack, BOARD, [x + 0.05, Y + 0.62, z0 + 0.105], facingOf(0, 0), 0.24, 0.12);
    cube(fixed.machinery, [x - 0.08, Y + 0.97, z0 + 0.07], [0.2, 0.28, 0.12]);
    picture(fixed.faces, FACES.rack, BOARD, [x + 0.1, Y + 0.97, z0 + 0.135], facingOf(0, 0), 0.12, 0.08);
    for (let k = 0; k < 3; k += 1) pipe(fixed.dark, [x - 0.17 + k * 0.03, Y + 0.05, z0 + 0.13], [x - 0.17 + k * 0.03, Y + 1.2, z0 + 0.13], 0.01, 5);
    pipe(fixed.machinery, [side * 0.48, Y, AFT + 0.06], [side * 0.48, Y + 1.25, AFT + 0.06], 0.035, 6);
    let from = null;
    for (const z of [AFT + 0.1, 4.4, 5.0, 5.6, 6.2]) {
      const p = [side * (footAt(z) + (canopyAt(z)[1] - footAt(z)) * 0.55 - 0.08), Y + KICK + (canopyAt(z)[2] - Y - KICK) * 0.55, z];
      if (from) pipe(fixed.machinery, from, p, 0.028, 6);
      from = p;
    }
  }

  // The low wall under the nose, its lit slots, and the deck under the front of the glass.
  quad(fixed.pale, [[-footAt(NOSE), Y, NOSE], [footAt(NOSE), Y, NOSE], [footAt(NOSE), canopyAt(NOSE)[2], NOSE], [-footAt(NOSE), canopyAt(NOSE)[2], NOSE]], [0, 0, -1]);
  const noseDeck = [9.6, NOSE, 10.2, 10.55].map((z) => [canopyAt(z)[1] - 0.03, canopyAt(z)[2] + 0.005, z]);
  for (let i = 0; i < noseDeck.length - 1; i += 1) {
    const [a, b] = [noseDeck[i], noseDeck[i + 1]];
    quad(fixed.machinery, [[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]], [0, 1, 0]);
  }
  for (const x of [-0.6, -0.2, 0.2, 0.6]) cube(fixed.dark, [x, canopyAt(10.1)[2] + 0.03, 10.1], [0.05, 0.05, 0.5]);

  // The pedestal under the centre bar (frames 20, 21, 23): its lower body with four ribbed panels on
  // its face, the head over it, the switch panel with its two orange-ringed gauges, the red ring
  // screen to port and the green one to starboard, and either side of the bar's foot a tower holding a
  // row of tall glass cylinder gauges lit orange inside.
  const bodyTop = Y + 0.6;
  cube(fixed.pale, [0, (Y + bodyTop) / 2, (C0 + 0.1 + C1) / 2], [2 * CH - 0.12, bodyTop - Y, C1 - C0 - 0.1]);
  for (let i = 0; i < 4; i += 1) {
    const x = -0.21 + i * 0.14;
    cube(fixed.pale, [x, Y + 0.28, C0 + 0.085], [0.11, 0.48, 0.03]);
    for (let j = 0; j < 6; j += 1) quad(fixed.dark, [[x - 0.04, Y + 0.1 + j * 0.07, C0 + 0.069], [x + 0.04, Y + 0.1 + j * 0.07, C0 + 0.069], [x + 0.04, Y + 0.12 + j * 0.07, C0 + 0.069], [x - 0.04, Y + 0.12 + j * 0.07, C0 + 0.069]], [0, 0, -1]);
  }
  for (const side of [-1, 1]) picture(fixed.faces, FACES.vent, BOARD, [side * (CH - 0.06), Y + 0.3, (C0 + C1) / 2 + 0.05], facingOf(side * Math.PI / 2, 0), 0.7, 0.35, 0.002);
  const headLow = bodyTop - 0.15;
  const headTop = Y + 0.8;
  cube(fixed.pale, [0, (headLow + headTop) / 2, (9.25 + C1) / 2], [2 * CH, headTop - headLow, C1 - 9.25]);
  cube(fixed.dark, [0, headTop + 0.005, (9.25 + C1) / 2], [2 * CH - 0.04, 0.01, C1 - 9.25 - 0.04]);
  const switches = facingOf(0, 0.45);
  const switchAt = [0, headTop + 0.1, 9.33];
  cube(fixed.dark, add(switchAt, switches.n, -0.04), [0.26, 0.24, 0.07]);
  picture(fixed.faces, FACES.switches, BOARD, switchAt, switches, 0.22, 0.2, 0.002);
  const screens = [[PORT, 'red'], [STARBOARD, 'green']].map(([side, name]) => {
    const facing = facingOf(side * 0.35, 0.2);
    const at = [side * 0.2, headTop + 0.13, 9.36];
    const frame = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(add(at, facing.right, i * 0.072), facing.up, j * 0.127), facing.n, -0.01));
    frame.forEach((p, i) => rod(fixed.chrome, p, frame[(i + 1) % 4], 0.014));
    cube(fixed.dark, [side * 0.2, headTop + 0.005, 9.38], [0.12, 0.02, 0.08]);
    picture(fixed.faces, FACES[name], BOARD, at, facing, 0.13, 0.24);
    return { at, facing };
  });
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * 0.14, side * 0.36];
    const [z0, z1] = [9.6, 9.92];
    const top = CTOP + 0.07;
    cube(fixed.pale, [(x0 + x1) / 2, (headTop + top) / 2, z1 - 0.02], [Math.abs(x1 - x0), top - headTop, 0.04]);
    for (const x of [x0, x1]) cube(fixed.pale, [x, (headTop + top) / 2, (z0 + z1) / 2], [0.03, top - headTop, z1 - z0]);
    cube(fixed.pale, [(x0 + x1) / 2, top, (z0 + z1) / 2], [Math.abs(x1 - x0) + 0.02, 0.03, z1 - z0 + 0.02]);
    cube(fixed.dark, [(x0 + x1) / 2, headTop + 0.01, (z0 + z1) / 2], [Math.abs(x1 - x0), 0.02, z1 - z0]);
    for (let i = 0; i < 3; i += 1) {
      const x = side * (0.18 + i * 0.07);
      const [y0, y1] = [headTop + 0.03, top - 0.025];
      const z = 9.74;
      pipe(fixed.glassy, [x, y0, z], [x, y1, z], 0.028, 8);
      const level = y0 + (y1 - y0) * (0.45 + 0.45 * hash(i, side + 4));
      pipe(fixed.cores, [x, y0 + 0.01, z], [x, level, z], 0.014, 6);
      for (const y of [y0, y1]) pipe(fixed.chrome, [x, y - 0.008, z], [x, y + 0.008, z], 0.032, 8);
    }
  }

  // The throttles: two ribbed grey housings at the pedestal's face, the paired levers on them joined by
  // a bar, their black grips; the levers are pushed forward to take off.
  const throttle = part(g, 'milano-throttle', [0, bodyTop - 0.05, C0 - 0.04]);
  target(throttle, [0.36, 0.42, 0.24], [0, 0.05, 0]);
  const housings = bin();
  for (const side of [-1, 1]) {
    const x = side * 0.1;
    pipe(housings, [x, -0.32, 0], [x, 0, 0], 0.085, 10);
    fan(housings, circle([x, 0, 0], [1, 0, 0], [0, 0, 1], 0.085, 10), [0, 1, 0]);
    for (let k = 0; k < 4; k += 1) pipe(housings, [x, -0.28 + k * 0.075, 0], [x, -0.26 + k * 0.075, 0], 0.093, 10);
  }
  mesh(throttle, housings, M.machinery, 'milano-throttle-housings');
  own.levers = part(throttle, '', [0, 0, 0]);
  const shafts = bin();
  const knobs = bin();
  for (const side of [-1, 1]) {
    rod(shafts, [side * 0.1, 0, 0], [side * 0.1, 0.2, -0.06], 0.026);
    cube(knobs, [side * 0.1, 0.225, -0.068], [0.06, 0.07, 0.06]);
  }
  rod(shafts, [-0.1, 0.19, -0.057], [0.1, 0.19, -0.057], 0.02);
  mesh(own.levers, shafts, M.chrome, 'milano-throttle-levers');
  mesh(own.levers, knobs, M.dark, 'milano-throttle-grips');

  // The switch panel's toggles and lamps: two rows of four toggles under four lamps, which step from
  // amber to green as the row is thrown.
  const bank = onFace(g, 'milano-switch-bank', add(switchAt, switches.n, 0.003), switches);
  target(bank, [0.22, 0.2, 0.02]);
  const leverShape = new THREE.BoxGeometry(0.012, 0.012, 0.04);
  leverShape.translate(0, 0, 0.02);
  const pivots = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 4; col += 1) pivots.push([-0.11 + 0.22 * (0.2 + col * 0.2), 0.1 - 0.2 * (0.26 + row * 0.16), 0]);
  }
  const levers = new THREE.InstancedMesh(leverShape, M.chrome, pivots.length);
  levers.name = 'milano-toggles';
  levers.frustumCulled = false;
  bank.add(levers);
  own.toggles = { levers, pivots, angles: pivots.map(() => 0.5) };
  pivots.forEach((_, i) => throwToggle(own.toggles, i, 0.5));
  own.bankLamps = lampRow(bank, 'milano-bank-lamps', [0, 1, 2, 3].map((i) => [-0.11 + 0.22 * (0.2 + i * 0.2), 0.1 - 0.2 * 0.105, 0.004]), [0.024, 0.012, 0.008], '#4A3E22');
  for (let i = 0; i < 4; i += 1) tint(own.bankLamps, i, i === 1 ? LAMP.amber : '#4A3E22');

  // The scanner: the green ring screen, its sweep turning.
  const [, greenScreen] = screens;
  const scope = onFace(g, 'milano-scope', add(greenScreen.at, greenScreen.facing.n, 0.003), greenScreen.facing);
  target(scope, [0.13, 0.24, 0.02]);
  own.sweep = part(scope, '', [0, 0.127 - 0.24 * 0.42, 0.001]);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.002), lit('#B8FFC8'));
  beam.position.x = 0.025;
  own.sweep.add(beam);

  // The hood before each front seat: its body under it, the sloped face, its top, its ends; a row of
  // lamps along its top edge, which come up as the ship spools.
  const hoodFace = facingOf(0, Math.atan2(HOOD.z[1] - HOOD.z[0], HOOD.top - HOOD.low));
  const hoodMid = [0, (HOOD.low + HOOD.top) / 2, (HOOD.z[0] + HOOD.z[1]) / 2];
  const hoodW = HOOD.x[1] - HOOD.x[0];
  const hoodH = Math.hypot(HOOD.top - HOOD.low, HOOD.z[1] - HOOD.z[0]);
  own.rows = [];
  for (const side of [PORT, STARBOARD]) {
    const [xa, xb] = HOOD.x.map((x) => side * x);
    const xm = (xa + xb) / 2;
    cube(fixed.pale, [xm, (Y + HOOD.low) / 2, (HOOD.z[0] + HOOD.back) / 2], [hoodW, HOOD.low - Y, HOOD.back - HOOD.z[0]]);
    for (let k = 0; k < 3; k += 1) cube(fixed.square, [xm, Y + 0.18 + k * 0.12, HOOD.z[0] - 0.004], [hoodW * 0.7, 0.035, 0.008]);
    for (let k = 0; k < 3; k += 1) cube(fixed.dark, [xm, Y + 0.18 + k * 0.12, HOOD.z[0] - 0.002], [hoodW * 0.76, 0.06, 0.004]);
    const [lo, hi] = [[HOOD.low, HOOD.z[0]], [HOOD.top, HOOD.z[1]]];
    quad(fixed.dark, [[xa, lo[0], lo[1]], [xb, lo[0], lo[1]], [xb, hi[0], hi[1]], [xa, hi[0], hi[1]]], hoodFace.n);
    quad(fixed.pale, [[xa, HOOD.top, HOOD.z[1]], [xb, HOOD.top, HOOD.z[1]], [xb, HOOD.top, HOOD.back], [xa, HOOD.top, HOOD.back]], [0, 1, 0]);
    for (const x of [xa, xb]) {
      const out = [Math.sign(x - xm), 0, 0];
      quad(fixed.pale, [[x, HOOD.low, HOOD.z[0]], [x, HOOD.low, HOOD.back], [x, HOOD.top, HOOD.back], [x, HOOD.top, HOOD.z[1]]], out);
      quad(fixed.pale, [[x, HOOD.low, HOOD.z[0]], [x, HOOD.top, HOOD.z[1]], [x, HOOD.top, HOOD.z[1]], [x, HOOD.low, HOOD.z[1]]], out);
    }
    const face = [xm, hoodMid[1], hoodMid[2]];
    picture(fixed.faces, side > 0 ? FACES.hoodPilot : FACES.hoodCopilot, BOARD, face, hoodFace, hoodW - 0.02, hoodH - 0.02, 0.003);
    const lamps = bin();
    for (let i = 0; i < 8; i += 1) cube(lamps, [xa + (xb - xa) * (0.08 + i * 0.12), HOOD.top + 0.006, HOOD.z[1] + 0.03], [0.04, 0.012, 0.025]);
    own.rows.push({ mesh: mesh(g, lamps, lit(LAMP.amber), `milano-hood-lamps-${side > 0 ? 'port' : 'starboard'}`), on: new THREE.Color(LAMP.amber) });
  }
  // Where a point of a hood's face is, `u` across it from its left as its seat sees it and `v` up it.
  const onHood = (side, u, v) => {
    const [xa, xb] = HOOD.x.map((x) => side * x);
    const left = side > 0 ? Math.max(xa, xb) : Math.min(xa, xb) * -1 * -1;
    const x = side > 0 ? xb - (xb - xa) * u : xa + (xb - xa) * u;
    return add([x - (side > 0 ? 0 : 0) + 0 * left, hoodMid[1], hoodMid[2]], hoodFace.up, (v - 0.5) * hoodH);
  };

  // On the pilot's hood: the sessions screen before the pilot, the nav computer toward the pedestal
  // and its keys, which light one by one as the course home is plotted; the warning lamp on its top.
  const sessionsAt = onHood(PORT, 0.45, 0.57);
  const [SW, SHt] = [0.36, 0.36 * (LIVE.sessions[3] / LIVE.sessions[2])];
  picture(fixed.screens, LIVE.sessions, SCREENS, sessionsAt, hoodFace, SW, SHt, 0.006);
  const sessions = onFace(g, 'milano-sessions-screen', add(sessionsAt, hoodFace.n, 0.006), hoodFace);
  target(sessions, [SW, SHt, 0.01]);
  const navAt = onHood(PORT, 0.875, 0.67);
  const [NW, NH] = [0.12, 0.12 * (LIVE.nav[3] / LIVE.nav[2])];
  picture(fixed.screens, LIVE.nav, SCREENS, navAt, hoodFace, NW, NH, 0.006);
  const nav = onFace(g, 'milano-nav', add(navAt, hoodFace.n, 0.006), hoodFace);
  target(nav, [NW + 0.02, NH + 0.1, 0.01], [0, -0.03, 0]);
  own.navKeys = lampRow(nav, 'milano-nav-keys', Array.from({ length: 8 }, (_, i) => [-0.054 + (i % 4) * 0.036, -NH / 2 - 0.035 - Math.floor(i / 4) * 0.028, 0.002]), [0.026, 0.018, 0.008], '#1E2A24');
  const alarm = part(g, 'milano-alarm', [HOOD.x[0] + 0.08, HOOD.top, (HOOD.z[1] + HOOD.back) / 2]);
  const cup = bin();
  pipe(cup, [0, 0, 0], [0, 0.025, 0], 0.045, 8);
  mesh(alarm, cup, M.chrome, 'milano-alarm-cup');
  own.alarm = new THREE.Mesh(new THREE.SphereGeometry(0.037, 10, 5, 0, TAU, 0, Math.PI / 2), lit('#3A0E0A'));
  own.alarm.position.y = 0.024;
  alarm.add(own.alarm);

  // On the co-pilot's hood: the comms screen before the co-pilot, and the lamp that shows the channel
  // open.
  const commsAt = onHood(STARBOARD, 0.56, 0.58);
  const [MW, MH] = [0.3, 0.3 * (LIVE.comms[3] / LIVE.comms[2])];
  picture(fixed.screens, LIVE.comms, SCREENS, commsAt, hoodFace, MW, MH, 0.006);
  const comms = onFace(g, 'milano-comms', add(commsAt, hoodFace.n, 0.006), hoodFace);
  target(comms, [MW, MH, 0.01]);
  own.commsLamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.008), lit('#2A3A2E'));
  own.commsLamp.position.set(MW / 2 - 0.02, -MH / 2 - 0.025, 0.002);
  comms.add(own.commsLamp);

  // The side consoles by the front seats (frame 23): low beside the seat, under its arm, then taller
  // forward of it; a dark top with knobs; the face toward the seat with its louvres; and a row of
  // orange lamps along its inboard edge, which come up as the ship spools.
  for (const side of [PORT, STARBOARD]) {
    const [x0, x1] = [side * SIDE.x[0], side * (SIDE.x[1] + 0.08)];
    const xm = (x0 + x1) / 2;
    const xw = Math.abs(x1 - x0);
    const split = 8.95;
    const low = Y + 0.52;
    cube(fixed.pale, [xm, (Y + low) / 2, (SIDE.z[0] + split) / 2], [xw, low - Y, split - SIDE.z[0]]);
    cube(fixed.leather, [side * (SIDE.x[0] + 0.08), low + 0.02, (SIDE.z[0] + split) / 2 - 0.05], [0.12, 0.04, split - SIDE.z[0] - 0.2]);
    cube(fixed.pale, [xm, (Y + SIDE.top) / 2, (split + SIDE.z[1]) / 2], [xw, SIDE.top - Y, SIDE.z[1] - split]);
    cube(fixed.dark, [xm, SIDE.top + 0.006, (split + SIDE.z[1]) / 2], [xw - 0.04, 0.012, SIDE.z[1] - split - 0.04]);
    for (let k = 0; k < 3; k += 1) pipe(fixed.chrome, [xm + side * 0.05, SIDE.top, split + 0.15 + k * 0.17], [xm + side * 0.05, SIDE.top + 0.03, split + 0.15 + k * 0.17], 0.018, 8);
    const sideFacing = facingOf(-side * Math.PI / 2, 0);
    picture(fixed.faces, FACES.side, BOARD, [x0, (Y + low) / 2 + 0.02, (SIDE.z[0] + split) / 2], sideFacing, split - SIDE.z[0] - 0.08, low - Y - 0.12, 0.002);
    picture(fixed.faces, FACES.vent, BOARD, [x0, (Y + SIDE.top) / 2 - 0.08, (split + SIDE.z[1]) / 2], sideFacing, SIDE.z[1] - split - 0.08, 0.32, 0.002);
    const lamps = bin();
    for (let i = 0; i < 6; i += 1) cube(lamps, [x0 - side * 0.004, SIDE.top - 0.05, split + 0.06 + i * 0.1], [0.008, 0.025, 0.05]);
    for (let i = 0; i < 6; i += 1) cube(lamps, [x0 - side * 0.004, SIDE.top - 0.1, split + 0.06 + i * 0.1], [0.008, 0.025, 0.05]);
    own.rows.push({ mesh: mesh(g, lamps, lit(LAMP.orange), `milano-side-lamps-${side > 0 ? 'port' : 'starboard'}`), on: new THREE.Color(LAMP.orange) });
  }

  // The five seats (frames 20 to 27): Quill's at the helm to port and the co-pilot's to starboard; the
  // raised centre seat behind them in the aisle on its plinth, with its glass instrument box before it
  // on a post (22); the two rear stations, their gun grips on the aisle side.
  seat(fixed, SEATS.pilot);
  seat(fixed, SEATS.copilot);
  seat(fixed, SEATS.centre);
  SEATS.rear.forEach((at) => seat(fixed, at, { gun: -Math.sign(at[0]) }));
  seatPart(g, HELM.part, SEATS.pilot);
  seatPart(g, 'milano-copilot-seat', SEATS.copilot);
  seatPart(g, 'milano-centre-seat', SEATS.centre);
  seatPart(g, 'milano-rear-port', SEATS.rear[0]);
  seatPart(g, 'milano-rear-starboard', SEATS.rear[1]);
  const [, cy, cz] = SEATS.centre;
  cube(fixed.pale, [0, (Y + cy) / 2, cz], [0.72, cy - Y, 0.84]);
  cube(fixed.dark, [0, cy - 0.01, cz], [0.74, 0.02, 0.86]);
  for (const side of [-1, 1]) cube(fixed.dark, [side * 0.362, (Y + cy) / 2, cz], [0.004, (cy - Y) * 0.6, 0.6]);
  const boxAt = [0, cy + 0.85, cz + 0.44];
  pipe(fixed.chrome, [0, cy, cz + 0.4], [0, cy + 0.77, cz + 0.42], 0.02, 6);
  block(fixed.glassy, boxAt, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.15, 0.07, 0.08]);
  for (const [dy, dz] of [[-0.07, -0.08], [0.07, -0.08], [-0.07, 0.08], [0.07, 0.08]]) rod(fixed.chrome, add(boxAt, [-0.15, dy, dz]), add(boxAt, [0.15, dy, dz]), 0.012);
  for (let i = 0; i < 3; i += 1) cube(fixed.buckle, add(boxAt, [-0.08 + i * 0.08, -0.02, -0.02]), [0.05, 0.03, 0.004]);

  // Every fitting, one mesh to each material.
  const glassy = basic('#CFE6EE', { opacity: 0.22, side: THREE.DoubleSide, fog: false, depthWrite: false });
  const visor = basic('#4F8496', { opacity: 0.26, side: THREE.DoubleSide, fog: false, depthWrite: false });
  own.board = { texture: canvasTex(SCREENS.w, SCREENS.h, () => {}), shown: {} };
  const live = new THREE.MeshBasicMaterial({ map: own.board.texture, toneMapped: false, fog: false });
  for (const [name, material] of [
    ['pale', M.pale], ['plate', M.plate], ['quilt', M.quilt], ['dark', M.dark], ['frame', M.frame], ['chrome', M.chrome],
    ['machinery', M.machinery], ['leather', M.leather], ['harness', M.harness], ['buckle', lit('#C8FF6A')], ['red', lit(LAMP.red)],
    ['square', lit(LAMP.square)], ['amber', lit(LAMP.amber)], ['cores', lit(LAMP.orange)], ['faces', stillBoard()], ['screens', live],
    ['glassy', glassy], ['visor', visor],
  ]) mesh(g, fixed[name], material, `milano-cockpit-${name}`);

  return own;
}

///////////////
// Rows of lamps and toggles
///////////////

// A row of small lamps or keys drawn as one: a box of `size` at each of `places` in `parent`, each
// lit in a colour of its own, which tint() changes.
function lampRow(parent, name, places, size, colour) {
  const row = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false }), places.length);
  const at = new THREE.Matrix4();
  const shade = new THREE.Color(colour);
  places.forEach((p, i) => {
    row.setMatrixAt(i, at.makeTranslation(...p));
    row.setColorAt(i, shade);
  });
  row.name = name;
  row.frustumCulled = false;
  parent.add(row);
  return row;
}
const TINT = new THREE.Color();
function tint(row, i, colour) {
  row.setColorAt(i, TINT.set(colour));
  row.instanceColor.needsUpdate = true;
}

// Tip toggle i of a bank to `angle` about its pivot.
const LEVER = new THREE.Matrix4();
function throwToggle(bank, i, angle) {
  bank.angles[i] = angle;
  LEVER.makeRotationX(angle).setPosition(...bank.pivots[i]);
  bank.levers.setMatrixAt(i, LEVER);
  bank.levers.instanceMatrix.needsUpdate = true;
}

///////////////
// Controls
///////////////

const there = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
const KEYS = ['#FFB627', '#6DFFA8', '#7CCBFF', '#FF5A36', '#FFB627', '#6DFFA8', '#7CCBFF', '#FF5A36'];
const TOGGLES = 8;
const BANK_TIME = 0.85;                             // the part of the bank's throw the toggles take

// A seat: the eye 1.2 m over its floor, a little forward of its middle, looking out ahead; standing
// up, the owner steps out to `stand`.
const sitting = ([x, y, z], stand, toward = x) => ({ eye: [x, y + 1.2, z + 0.05], look: [toward, y + 1.0, z + 20], stand });

// Which of the four lamps a bank with `thrown` of its toggles up shows green.
const greenOf = (thrown) => Math.floor((thrown * 4) / TOGGLES);

export const controls = [
  {
    id: 'cockpit-seat',
    part: HELM.part,
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  { id: 'cockpit-copilot', part: 'milano-copilot-seat', kind: 'seat', act: 'sit', label: "Co-pilot's seat: sit", seat: sitting(SEATS.copilot, HELM.stand) },
  { id: 'cockpit-centre', part: 'milano-centre-seat', kind: 'seat', act: 'sit', label: 'Centre seat: sit', seat: sitting(SEATS.centre, [0, COCKPIT, 6.5]) },
  { id: 'cockpit-rear-port', part: 'milano-rear-port', kind: 'seat', act: 'sit', label: 'Rear station: sit', seat: sitting(SEATS.rear[0], [0.15, COCKPIT, 6.2], SEATS.rear[0][0] * 0.4) },
  { id: 'cockpit-rear-starboard', part: 'milano-rear-starboard', kind: 'seat', act: 'sit', label: 'Rear station: sit', seat: sitting(SEATS.rear[1], [-0.15, COCKPIT, 6.2], SEATS.rear[1][0] * 0.4) },
  {
    id: 'cockpit-launch',
    part: 'milano-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off and make for the jump point',
    seconds: 0.8,
    move: (p, own) => {
      if (own?.levers) own.levers.rotation.x = 0.55 * there(p);
    },
  },
  {
    id: 'cockpit-home',
    part: 'milano-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav computer: plot the jump home',
    seconds: 0.6,
    move: (p, own, state) => {
      if (!own?.navKeys) return;
      if (own.homeCount !== state?.count) {
        own.homeCount = state?.count;
        own.homeAt = own.now ?? 0;
      }
      KEYS.forEach((colour, i) => tint(own.navKeys, i, p < 1 && p * KEYS.length > i ? colour : '#1E2A24'));
    },
  },
  { id: 'cockpit-sessions', part: 'milano-sessions-screen', kind: 'screen', act: 'sessions', label: 'Screen: every session', seconds: 0.4 },
  {
    id: 'cockpit-reply',
    part: 'milano-comms',
    kind: 'console',
    act: 'reply',
    label: 'Comms: answer the waiting session',
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.commsLamp) return;
      if (own.replyCount !== state?.count) {
        own.replyCount = state?.count;
        own.openAt = own.now ?? 0;
      }
      own.commsLamp.material.color.set(p < 1 ? LAMP.green : '#2A3A2E');
    },
  },
  {
    id: 'cockpit-alarm',
    part: 'milano-alarm',
    kind: 'button',
    act: 'sessions',
    label: 'Warning lamp: lit red while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.alarm) own.alarm.position.y = 0.024 - 0.012 * there(p);
    },
  },
  {
    id: 'cockpit-switches',
    part: 'milano-switch-bank',
    kind: 'switch',
    label: 'Switch panel: throw the row',
    seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.toggles) return;
      const on = !!state?.on;
      const k = Math.min(TOGGLES, Math.floor((Math.min(1, Math.max(0, p)) * TOGGLES) / BANK_TIME + 1e-9));
      const thrown = on ? k : TOGGLES - k;
      own.bank = { on, thrown };
      own.toggles.pivots.forEach((_, i) => throwToggle(own.toggles, i, i < thrown ? -0.5 : 0.5));
      const green = greenOf(thrown);
      for (let i = 0; i < 4; i += 1) tint(own.bankLamps, i, i < green ? '#4DE08A' : i === 1 ? LAMP.amber : '#4A3E22');
    },
  },
  { id: 'cockpit-scanner', part: 'milano-scope', kind: 'screen', act: 'scanner', label: 'Scanner: look outside', seconds: 0.4 },
];

///////////////
// Every frame aboard
///////////////

// The rows of lamps glow on the berth and come up one by one as the ship spools; the warning lamp
// flashes while a session waits on the owner; the scanner sweeps; the jump washes the cockpit in its
// light, outbound if it lifted off from the hangar, home if from orbit; and the screens are drawn
// again only when what they show changes.
export function idle(t, own, drive = {}) {
  if (!own?.lights) return;
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const hangar = (drive.outside ?? 'hangar') === 'hangar';
  if (phase === 'lift') own.outbound = hangar;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const alarm = !!drive.cloister;

  // The rows of lamps: a standby glow on the berth, coming up one by one as the ship spools.
  const spool = phase === 'docked' ? 0 : phase === 'lift' && hangar ? Math.min(1, (drive.flight ?? 0) * 4) : 1;
  own.rows.forEach((row, i) => {
    const level = spool * own.rows.length > i + 0.5 ? 1 : 0.35;
    if (row.level === level) return;
    row.level = level;
    row.mesh.material.color.copy(row.on).multiplyScalar(level);
  });

  // The warning lamp, flashing while a session waits.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.alarm.material.color.set(flash ? '#FF2A1A' : alarm ? '#5A120C' : '#3A0E0A');

  // The scanner's sweep.
  own.sweep.rotation.z = -t * 1.6;

  // The jump: when it began and how far through it the ship is, and its light in the cockpit; the
  // forward lamp pulses red while a session waits.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);
  const sky = phase === 'jump' ? shine(p, own.outbound ?? true) : { amount: 0, color: '#FFFFFF' };
  const pulse = alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * TAU) : 0;
  const { fore, aft } = own.lights;
  fore.lamp.intensity = fore.power * (flying ? 1.1 : 1) * (1 + 0.3 * pulse) + 5 * sky.amount;
  fore.lamp.color.copy(fore.colour).lerp(ALARM, alarm ? 0.15 + 0.3 * pulse : 0).lerp(new THREE.Color(sky.color), sky.amount);
  aft.lamp.intensity = aft.power + 2 * sky.amount;
  aft.lamp.color.copy(aft.colour).lerp(new THREE.Color(sky.color), sky.amount * 0.6);
  const outside = phase === 'orbit' || (!hangar && phase !== 'jump') ? 0.55 : 1;
  own.sky.light.intensity = own.sky.power * outside + 0.8 * sky.amount;
  own.sky.light.color.copy(own.sky.colour).lerp(new THREE.Color(sky.color), sky.amount);

  // The screens, drawn again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const banner = t - own.homeAt < BANNER ? 'HOME' : '';
  repaint(own, 'sessions', JSON.stringify([phase, !!drive.empty, alarm, sessions.map((entry) => [entry.key, entry.name, entry.status, Number.isFinite(entry.ctx) ? Math.round(entry.ctx) : null])]), drawSessions, { phase, sessions, empty: !!drive.empty, alarm });
  repaint(own, 'nav', banner, drawNav, { banner });
  const waiting = alarm ? (sessions.find((entry) => entry.status === 'blocked')?.name ?? '') : '';
  const open = t - own.openAt < BANNER;
  repaint(own, 'comms', [waiting, open].join('|'), drawComms, { waiting, open });
}

// What is built round the hull outside while boarding: nothing; the way in is ways.js's.
export function cockpit() {
  return {};
}
