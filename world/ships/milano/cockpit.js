// Milano's upper flight deck (frames 20–28 and 40). The wraparound canopy frames the
// paired pilot stations, raised centre chair, and two low rear stations. Static hardware
// is batched by material. Pointing targets and animated fittings have their own groups.
import { THREE, basic, canvasTex, std, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, CANOPY, BAR, CANOPY_FRAME, COCKPIT, SEATS, HELM, LAYOUT, canopyAt, canopyPoint as onCanopy, arch, frontFrameAt, rowAt } from './plan.js';
import { LAMP, FACE, lit, materials, bin, quad, block, cube, rod, pipe, mesh, dot, hash, unit, ringFrame } from './kit.js';
import { SECONDS as JUMP, shine } from './flight.js';
import { wear, occlude, roundedBox } from '../../../storyboard/shipkit.js';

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
const SHELL_END = 8.24;                             // the quilted roof ends ahead of the centre station
const CANOPY_OPTICS = { tint: '#718A9B', density: 0.23 };
// The foot of each side wall, [z, half-width], aft to fore: the floor runs out to it.
const FOOT = [[AFT, 1.12], [4.4, 1.26], [5.0, 1.38], [8.9, 1.38], [9.6, 1.22], [NOSE, 1.1]];
const KICK = 0.15;                                  // the dark kick plate along the foot of each wall
const QUILT = 2;                                    // repeats of the quilting's pattern a metre
const BANNER = 3;                                   // seconds a message stays on a screen
const ALARM = new THREE.Color('#FF3B2E');
const AMBER = '#FFB45A';
const CREAM = '#FFE2B8';


const footAt = (z) => rowAt(FOOT, z)[1];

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
// `deep` through; `joined` where it runs on into the next one, its ends left square.
function strip(into, a, b, wide, deep, side = [1, 0, 0], joined = false) {
  const along = unit(sub(b, a));
  const across = unit(add(side, along, -dotOf(side, along)));
  block(into, mid(a, b), [across, cross(across, along), along], [wide / 2, deep / 2, Math.hypot(...sub(b, a)) / 2], [], joined ? 2 : -1);
}

// A flat piece through a ring of points round its middle, turned to face `facing`.
function fan(into, points, facing) {
  const c = points.reduce((sum, p) => add(sum, p, 1 / points.length), [0, 0, 0]);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const normal = unit(cross(sub(p, c), sub(q, c)));
    const forward = dotOf(normal, facing) > 0;
    into.position.push(...c, ...(forward ? p : q), ...(forward ? q : p));
    const n = forward ? normal : add([0, 0, 0], normal, -1);
    into.normal.push(...n, ...n, ...n);
    into.uv.push(0.5, 0.5, 0, 0, 1, 0);
  });
}

// A ring of `n` points about `c`, `r` out along the plane of `u` and `v`.
const circle = (c, u, v, r, n) => Array.from({ length: n }, (_, i) => add(add(c, u, r * Math.cos((i / n) * TAU)), v, r * Math.sin((i / n) * TAU)));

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
  hoodPilot: [0, 256, 512, 392],
  hoodCopilot: [512, 256, 512, 392],
  side: [0, 648, 512, 160],
  vent: [512, 648, 256, 128],
  perforation: [768, 648, 256, 128],
  floor: [0, 812, 256, 200],
  channels: [256, 812, 256, 200],
  rearGlass: [512, 812, 256, 160],
  pivot: [808, 820, 128, 128],
  grip: [810, 958, 128, 48],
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
  for (let i = 0; i < 6; i += 1) {
    pen.fillStyle = i % 4 === 2 ? '#8C9A83' : '#B88559';
    pen.fillRect(w * (0.54 + i * 0.064), h * 0.64, w * 0.045, h * 0.07);
  }
  screws(pen, w, h, h * 0.03);
}

function plateTexture(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, '#848c92');
  shade.addColorStop(0.38, '#aeb3b6');
  shade.addColorStop(1, '#6b737a');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 210; i += 1) {
    const x = w * hash(i, 59);
    const y = h * hash(i, 60);
    pen.fillStyle = i % 3 ? 'rgba(25,31,39,0.14)' : 'rgba(235,241,244,0.19)';
    pen.fillRect(x, y, 1 + w * 0.05 * hash(i, 61), 0.7);
  }
  pen.strokeStyle = '#666c73';
  pen.lineWidth = 1;
  pen.strokeRect(4, 4, w - 8, h - 8);
  screws(pen, w, h, 2.5);
}

function perforation(pen, w, h) {
  plateTexture(pen, w, h);
  pen.fillStyle = '#111a21';
  const pitch = 12;
  for (let y = 12; y < h - 7; y += pitch) {
    for (let x = 10; x < w - 7; x += pitch) {
      pen.fillStyle = '#d4d5d0';
      pen.fillRect(x, y + 5, 7, 2.5);
      pen.fillStyle = '#171f24';
      pen.fillRect(x, y, 7, 5);
    }
  }
}

function channels(pen, w, h) {
  plateTexture(pen, w, h);
  for (const row of [0.12, 0.48, 0.75]) {
    const y = h * row;
    pen.fillStyle = '#273032';
    pen.fillRect(w * 0.075, y, w * 0.85, h * 0.10);
    pen.fillStyle = '#a8a9a0';
    pen.fillRect(w * 0.09, y + h * 0.087, w * 0.82, h * 0.014);
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = i % 3 ? '#c9a164' : '#657f80';
      pen.fillRect(w * (0.15 + i * 0.13), y + h * 0.023, w * 0.052, h * 0.032);
    }
  }
}

function pivotFace(pen, w, h) {
  const metal = pen.createLinearGradient(0, h, w, 0);
  metal.addColorStop(0, '#667278');
  metal.addColorStop(0.43, '#B3BEC0');
  metal.addColorStop(1, '#859397');
  pen.fillStyle = metal;
  pen.fillRect(0, 0, w, h);
  for (const [r, colour] of [[0.47, '#4B555C'], [0.40, '#AEB9BC'], [0.33, '#677681'], [0.22, '#333C43'], [0.16, '#838D92']]) {
    pen.fillStyle = colour;
    dot(pen, w / 2, h / 2, w * r);
  }
  pen.fillStyle = '#2E363A';
  pen.fillRect(w * 0.37, h * 0.48, w * 0.26, h * 0.043);
}

function gripFace(pen, w, h) {
  pen.fillStyle = '#855A40';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 2 ? '#9B6D4E' : '#6F4A36';
    pen.fillRect(w * hash(i, 20), h * hash(i, 15), 1 + hash(i, 18) * 3, 1.5);
  }
  for (const x of [w * 0.30, w * 0.66]) {
    pen.fillStyle = '#573C2E';
    pen.fillRect(x, 0, 2.5, h);
    pen.fillStyle = '#B28767';
    for (let y = 0; y < h; y += 7) pen.fillRect(x + 2, y, 2, 4);
  }
}

function rearGlass(pen, w, h) {
  const gradient = pen.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, '#384b48');
  gradient.addColorStop(0.46, '#1f3434');
  gradient.addColorStop(1, '#101b22');
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#40565b';
  pen.lineWidth = 1;
  for (let i = 1; i < 10; i += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.57 * i / 10, h * 0.08);
    pen.lineTo(w * 0.57 * i / 10, h * 0.83);
    pen.stroke();
  }
  gauge(pen, w * 0.30, h * 0.47, h * 0.255, '#91af9f', 1.82, '');
  gauge(pen, w * 0.75, h * 0.49, h * 0.19, '#d5a76b', 1.4, '');
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = i % 3 ? '#a7925f' : '#708f91';
    pen.fillRect(w * (0.1 + i * 0.107), h * 0.83, w * 0.036, h * 0.035);
  }
  scan(pen, w, h);
}

const STILL = {
  switches: switchesFace,
  red: ringScreen(LAMP.red, 'TARGET', 3),
  green: ringScreen(LAMP.green, 'SCANNER', 7),
  rack: rackFace,
  hoodPilot,
  hoodCopilot,
  side: sideFace,
  vent: ventFace,
  perforation,
  floor: plateTexture,
  channels,
  rearGlass,
  pivot: pivotFace,
  grip: gripFace,
};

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
      const small = `600 ${Math.round(22 * u)}px ${FACE}`;
      pen.font = small;
      const right = w - 16 * u;
      const statusWidth = pen.measureText(word).width + Math.round(u) * word.length;
      const percentage = right - statusWidth - 12 * u;
      const room = percentage - 52 * u - (used ? pen.measureText(used).width : 0);
      const title = `${i + 1}  ${entry.name ?? ''}`;
      const font = fitFont(pen, title, room, Math.round(28 * u), FACE, 700);
      pen.font = font;
      let name = title;
      if (pen.measureText(title).width > room) {
        const glyphs = Array.from(title);
        while (glyphs.length && pen.measureText(glyphs.join('') + '…').width > room) glyphs.pop();
        name = glyphs.length ? glyphs.join('') + '…' : '';
      }
      text(pen, name, 40 * u, y, { font, color: '#F2E8DA' });
      if (used) text(pen, used, percentage, y, { font: small, color: '#B89A78', align: 'right' });
      text(pen, word, right, y, { font: small, color: hue, align: 'right', track: `${Math.round(u)}px` });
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
  const N = 256;
  const n = 4;
  // How far the padding stands up at a pixel: a pillow in each diamond, nothing on its seams.
  const puff = (x, y) => {
    const [a, b] = [((x + y) * n) / N, ((x - y) * n) / N].map((v) => Math.sin(Math.PI * (v - Math.floor(v))));
    return Math.sqrt(a * b);
  };
  const paint = (shade) => {
    const texture = canvasTex(N, N, (pen, w, h) => {
      const image = pen.createImageData(w, h);
      if (!image?.data) return;
      for (let i = 0; i < w * h; i += 1) image.data.set([...shade(i % w, Math.floor(i / w)), 255], i * 4);
      pen.putImageData(image, 0, 0);
    });
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  };
  const map = paint((x, y) => {
    const tone = 74 + 150 * Math.min(1, puff(x, y) * 1.5);
    return [tone, tone + 2, tone + 4];
  });
  const DEEP = 9;                                   // how high the pillows stand, in pixels
  const normalMap = paint((x, y) => {
    const way = unit([(puff(x - 1, y) - puff(x + 1, y)) * DEEP / 2, (puff(x, y + 1) - puff(x, y - 1)) * DEEP / 2, 1]);
    return way.map((v) => Math.round((v * 0.5 + 0.5) * 255));
  });
  normalMap.colorSpace = THREE.NoColorSpace;
  return { map, normalMap };
}

///////////////
// The seats
///////////////

function cap(into, ring, normal) {
  const forward = dotOf(cross(sub(ring[1], ring[0]), sub(ring[2], ring[0])), normal) > 0;
  for (let i = 1; i < ring.length - 1; i += 1) {
    const [a, b] = forward ? [ring[i], ring[i + 1]] : [ring[i + 1], ring[i]];
    into.position.push(...ring[0], ...a, ...b);
    into.normal.push(...normal, ...normal, ...normal);
    into.uv.push(0, 0, 1, 0, 0, 1);
  }
}

// Closed turned parts, from successive [distance, radius] pairs.
function turning(into, at, axis, profile, sides = 8, back = true, band = into) {
  const right = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? X : UP));
  const up = cross(axis, right);
  const widest = Math.max(...profile.map(([, r]) => r));
  const faces = Math.max(sides, widest > 0.08 ? 28 : widest > 0.04 ? 20 : widest > 0.018 ? 16 : 10);
  const rings = profile.map(([d, r]) => circle(add(at, axis, d), right, up, r, faces));
  const round = circle([0, 0, 0], right, up, 1, faces);
  // How far each band leans and how long it is. A narrow band is an eased edge: it takes the lean of
  // whatever it lies between, so the light rolls over it.
  const bands = profile.slice(1).map(([d, r], i) => {
    const [rise, fall] = [d - profile[i][0], r - profile[i][1]];
    const long = Math.hypot(rise, fall) || 1;
    return { long, way: [rise / long, -fall / long] };
  });
  const lean = (i, end) => {
    const own = bands[i];
    if (own.long > 0.02) return own.way;
    const next = bands[i + (end ? 1 : -1)];
    if (next) return next.long > own.long ? next.way : own.way;
    return end ? [0, 1] : back ? [0, -1] : own.way;
  };
  const normal = (j, [out, along]) => unit(add(add([0, 0, 0], round[j], out), axis, along));
  for (let i = 0; i < bands.length; i += 1) {
    const [low, high] = [lean(i, 0), lean(i, 1)];
    for (let j = 0; j < faces; j += 1) {
      const k = (j + 1) % faces;
      quad(i === 1 ? band : into, [rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k]],
        normal(j, bands[i].way), undefined, [normal(j, low), normal(j, high), normal(k, high), normal(k, low)]);
    }
  }
  if (back) cap(into, rings[0], add([0, 0, 0], axis, -1));
  cap(into, rings.at(-1), axis);
}

// A service plate with its corners clipped and its brushed edge catching the light.
function panel(into, at, facing, w, h, depth, cut = 0.02) {
  const { right, up, n } = facing;
  const TURN = 4;                                   // flats to each clipped corner, and the light smooth over them
  const outline = (hx, hy, c) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, quarter]) => Array.from({ length: TURN + 1 }, (_, i) => {
    const a = (quarter + i / TURN) * Math.PI / 2;
    // Between a clip and a quarter round, as a cast corner is.
    const [x, y] = [Math.cos(a), Math.sin(a)];
    const flat = 1 / (Math.abs(x) + Math.abs(y));
    const k = 0.45 * flat + 0.55;
    return { p: [sx * (hx - c) + x * k * c, sy * (hy - c) + y * k * c], out: [x, y] };
  }));
  const ease = Math.min(0.011, depth * 0.45, Math.min(w, h) * 0.1);
  const [fx, fy] = [w * 0.47, h * 0.47];
  const ring = (d, give) => outline(Math.min(w / 2, fx + give), Math.min(h / 2, fy + give), Math.min(cut, w * 0.45, h * 0.45))
    .map(({ p: [x, y] }) => add(add(add(at, n, d), right, x), up, y));
  const outs = outline(fx, fy, cut).map(({ out: [x, y] }) => add(add([0, 0, 0], right, x), up, y));
  const rows = [ring(-depth, w), ring(-ease, ease), ring(-ease * 0.29, ease * 0.71), ring(0, 0)];
  const leans = [0.08, 0.08, 1, 40];                // how far the face's way counts in each row's normal
  const facings = leans.map((k) => outs.map((out) => unit(add(out, n, k))));
  cap(into, rows[3], n);
  cap(into, rows[0], add([0, 0, 0], n, -1));
  for (let r = 1; r < rows.length; r += 1) {
    for (let i = 0; i < outs.length; i += 1) {
      const k = (i + 1) % outs.length;
      quad(into, [rows[r - 1][i], rows[r - 1][k], rows[r][k], rows[r][i]], add(add(outs[i], outs[k]), n, 0.2), undefined,
        [facings[r - 1][i], facings[r - 1][k], facings[r][k], facings[r][i]]);
    }
  }
}

const X = [1, 0, 0];
const UP = [0, 1, 0];
const FWD = [0, 0, 1];
const AFT_FACE = facingOf(0, 0);
const FWD_FACE = facingOf(Math.PI, 0);
const TOP_FACE = { n: UP, right: X, up: [0, 0, -1] };
const TRACK_FACE = facingOf(0, 0.78);

// Leather rolls with rounded shoulders and smooth normals at the seams.
function cushion(into, [x, y, z], w, h, d) {
  // Each end draws in over a rounded shoulder to a puckered flat, as a stuffed roll does.
  const SHOULDER = Math.min(0.036, w * 0.14);
  const ease = [0, 0.35, 0.7, 1].map((k) => k * Math.PI / 2);
  const end = (side) => ease.map((a) => ({ u: side * (w / 2 - SHOULDER * (1 - Math.sin(a))), r: 0.66 + 0.34 * Math.cos(a), out: side * Math.sin(a), round: Math.cos(a) }));
  const ends = [...end(-1).reverse(), ...end(1)];
  const sides = 18;
  const sample = ({ u, r, out, round }, i) => {
    const a = TAU * i / sides;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { p: [x + u, y + c * r * h / 2, z + s * r * d / 2], n: unit([out, c * round, (s * round * h) / d]) };
  };
  for (let j = 0; j < ends.length - 1; j += 1) {
    for (let i = 0; i < sides; i += 1) {
      const band = [sample(ends[j], i), sample(ends[j + 1], i), sample(ends[j + 1], i + 1), sample(ends[j], i + 1)];
      const a = TAU * (i + 0.5) / sides;
      quad(into, band.map(({ p }) => p), [ends[j].out + ends[j + 1].out, Math.cos(a), Math.sin(a)], [[0, 0], [1, 0], [1, 1], [0, 1]], band.map(({ n }) => n));
    }
  }
  for (const side of [-1, 1]) cap(into, Array.from({ length: sides }, (_, i) => sample(ends[side < 0 ? 0 : ends.length - 1], i).p), [side, 0, 0]);
}

function bolt(into, at, axis, r = 0.013) {
  turning(into, at, axis, [[-0.004, r], [0.004, r * 0.84]], 6, false);
}

function bearing(s, at, w, r) {
  turning(s.machinery, at, X, [[-w / 2, r * 0.79], [-0.02, r], [0.02, r], [w / 2, r * 0.79]], 8, true, s.chrome);
  for (const side of [-1, 1]) {
    const axis = [side, 0, 0];
    const end = add(at, axis, w / 2 + 0.001);
    const face = { right: [0, 0, -side], up: UP, n: axis };
    picture(s.etched, FACES.pivot, BOARD, end, face, r * 0.99, r * 0.99);
  }
}

function pedal(s, x, z, low) {
  const foot = [x, low + 0.16, z];
  strip(s.machinery, [x, low + 0.035, z - 0.13], foot, 0.032, 0.03);
  panel(s.machinery, foot, TRACK_FACE, 0.102, 0.178, 0.022, 0.018);
  picture(s.etched, FACES.perforation, BOARD, foot, TRACK_FACE, 0.08, 0.143, 0.001);
}

// Two pinned links, a cross shaft, a leather-wrapped grip and small cast thumb tabs.
function handControl(s, side, rear, inboard) {
  const x = side * (rear ? 0.265 : 0.278);
  const lift = rear ? -0.065 : 0;
  const mount = [x, 0.61, 0.12];
  const elbow = [x, 0.69 + lift, 0.29];
  const pivot = [x, 0.81 + lift, 0.41];
  const grip = [x, 0.91 + lift, 0.43];
  for (const offset of [-0.038, 0.038]) {
    const shift = (p) => add(p, X, offset);
    strip(s.machinery, shift(mount), shift(elbow), 0.021, 0.041);
    pipe(s.chrome, shift(elbow), shift(pivot), 0.014, 6);
    pipe(s.chrome, shift(pivot), shift(grip), 0.010, 6);
  }
  bearing(s, elbow, 0.12, rear ? 0.044 : 0.054);
  bearing(s, pivot, 0.092, 0.029);
  pipe(s.dark, add(mount, [0, -0.022, 0]), add(elbow, [0, -0.033, -0.015]), 0.014);
  turning(s.chrome, grip, X, [[-0.075, 0.018], [-0.066, 0.024], [0.066, 0.024], [0.075, 0.018]]);
  for (const handed of [-1, 1]) {
    const x0 = handed * 0.014;
    const x1 = handed * 0.06;
    const [lo, hi] = [Math.min(x0, x1), Math.max(x0, x1)];
    turning(s.grip, grip, X, [[lo, 0.026], [lo + 0.006, 0.031], [hi - 0.005, 0.030], [hi, 0.026]], 6, false);
    const tread = add(grip, [(lo + hi) / 2, 0.0269, 0]);
    picture(s.etched, FACES.grip, BOARD, tread, TOP_FACE, hi - lo - 0.010, 0.023);
    const tab = add(grip, [handed * 0.053, 0.038, 0.008]);
    for (const edge of [-1, 1]) cube(s.chrome, add(tab, [edge * 0.015, -0.013, 0]), [0.007, 0.03, 0.022]);
    cube(s.chrome, tab, [0.035, 0.008, 0.021]);
    cube(s.chrome, add(tab, [0, -0.025, 0]), [0.035, 0.006, 0.021]);
  }
  cube(s.amber, add(pivot, [0, 0.026, 0.014]), [0.018, 0.006, 0.014]);
  if (rear && inboard) {
    const at = add(grip, [-side * 0.15, 0.01, 0.02]);
    strip(s.frame, add(pivot, [0, -0.028, 0]), add(at, [0, -0.078, 0]), 0.023, 0.028);
    instrument(s, at, AFT_FACE, 0.19, 0.155, FACES.rearGlass, true);
  }
}

// One upholstered seat. The back is a pair of inclined uprights around an exposed actuator
// and hoses, with a perforated headrest bridge instead of a full seat shell.
function seat(fixed, at, { rear = false, centre = false } = {}) {
  const s = Object.fromEntries(Object.keys(fixed).map((key) => [key, bin()]));
  cube(s.frame, [0, 0.026, -0.04], [0.46, 0.05, 0.52]);
  turning(s.machinery, [0, 0, -0.08], UP, [[0.04, 0.15], [0.085, 0.15], [0.12, 0.095], [0.34, 0.095]], 12);
  cube(s.dark, [0, 0.365, -0.02], [0.44, 0.07, 0.48]);
  for (const side of [-1, 1]) {
    const x = side * 0.245;
    strip(s.frame, [x, 0.38, -0.23], [x, 1.23, -0.41], 0.048, 0.054);
    strip(s.machinery, [x * 0.68, 1.22, -0.41], [x * 0.59, centre ? 1.35 : 1.43, -0.427], 0.029, 0.042);
    rod(s.machinery, [x, 0.36, -0.26], [x, 0.36, 0.22], 0.047);
    rod(s.machinery, [x, 0.39, -0.19], [side * 0.27, 0.62, 0.085], 0.036);
    strip(s.frame, [side * 0.272, 0.62, -0.22], [side * 0.272, 0.62, 0.14], 0.06, 0.032);
    block(s.leather, [side * 0.27, 0.642, -0.057], [X, UP, FWD], [0.034, 0.015, 0.147]);
    turning(s.machinery, [x, 0.57, -0.302], X, [[-0.035, 0.06], [0.035, 0.06]], 10);
    bolt(s.chrome, [x + side * 0.038, 0.57, -0.302], X, 0.021);
    pipe(s.chrome, [x, 0.7, -0.345], [x, 1.23, -0.457], 0.012);
    handControl(s, side, rear, side === -Math.sign(at[0]));
  }
  rod(s.frame, [-0.26, 0.53, -0.275], [0.26, 0.53, -0.275], 0.038);
  rod(s.frame, [-0.25, 1.18, -0.41], [0.25, 1.18, -0.41], 0.038);
  const rearGrille = facingOf(0, 0.55);
  const grillAt = [0, 1.235, -0.452];
  panel(s.machinery, grillAt, rearGrille, 0.437, 0.145, 0.025, 0.028);
  picture(s.etched, FACES.perforation, BOARD, grillAt, rearGrille, 0.377, 0.105, 0.001);
  turning(s.dark, [0.082, 0.62, -0.385], UP, [[0, 0.062], [0.05, 0.062], [0.41, 0.046], [0.44, 0.046]], 10);
  pipe(s.chrome, [0.082, 1.05, -0.385], [0.082, 1.18, -0.427], 0.022, 8);
  for (const x of [-0.152, -0.112]) {
    pipe(s.machinery, [x, 0.4, -0.29], [x, 0.67, -0.377], 0.016);
    pipe(s.dark, [x, 0.67, -0.377], [x, 1.15, -0.453], 0.016);
  }
  const pack = [-0.066, 0.74, -0.403];
  panel(s.frame, pack, AFT_FACE, 0.14, 0.24, 0.05);
  picture(s.etched, FACES.vent, BOARD, pack, AFT_FACE, 0.117, 0.192, 0.001);

  for (let j = 0; j < 4; j += 1) cushion(s.leather, [0, 0.426, -0.184 + j * 0.113], 0.46, 0.095, 0.126);
  for (let j = 0; j < 5; j += 1) {
    cushion(s.leather, [0, 0.558 + j * 0.125, -0.257 - j * 0.023], 0.461 - j * 0.006, 0.136, 0.139);
  }
  cushion(s.leather, [0, centre ? 1.29 : 1.364, -0.393], centre ? 0.25 : 0.32, centre ? 0.105 : 0.142, 0.122);
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.149, 1.213, -0.308];
    const latch = [side * 0.12, 1.108, -0.267];
    const waist = [side * 0.044, 0.713, -0.157];
    strip(s.harness, shoulder, latch, 0.065, 0.014);
    strip(s.harness, latch, waist, 0.059, 0.013);
    strip(s.harness, [side * 0.218, 0.465, -0.039], waist, 0.064, 0.011);
    block(s.chrome, add(latch, [0, 0, 0.008]), [X, UP, FWD], [0.026, 0.023, 0.007]);
    cube(s.dark, add(latch, [0, 0.004, 0.017]), [0.037, 0.007, 0.003]);
  }
  turning(s.machinery, [0, 0.701, -0.165], FWD, [[0, 0.045], [0.025, 0.047], [0.036, 0.036]], 8);
  for (const [x, y] of [[-0.022, 0.018], [0.022, 0.018], [0, -0.021]]) cube(s.buckle, [x, 0.701 + y, -0.128], [0.01, 0.014, 0.004]);
  const pedalZ = rear || centre ? 0.4 : 0.57;
  for (const x of [-0.127, 0.127]) pedal(s, x, pedalZ, 0);
  for (const [name, into] of Object.entries(s)) gather(fixed[name], into, at);
}

// A raised rim round a face w by h at 'at', so that a screen sits in its panel and not on it.
function bezel(into, at, { right, up, n }, w, h, wide, tall) {
  const c = add(at, n, tall / 2 - 0.001);
  for (const side of [-1, 1]) {
    block(into, add(c, right, side * (w + wide) / 2), [right, up, n], [wide / 2, h / 2 + wide, tall / 2]);
    block(into, add(c, up, side * (h + wide) / 2), [right, up, n], [w / 2 + wide * 0.2, wide / 2, tall / 2]);
  }
}

const PLATES = new Set([FACES.vent, FACES.channels, FACES.side, FACES.perforation]);
function instrument(s, at, facing, w, h, art, smoked = false) {
  const rim = smoked ? 0.014 : 0.031;
  panel(s.frame, at, facing, w + rim, h + rim, smoked ? 0.012 : 0.028, 0.008);
  const center = add(at, facing.n, 0.002);
  // A vent or a plate of channels is metal, lit by the room; only a screen shines.
  picture(PLATES.has(art) ? s.plates : s.faces, art, BOARD, center, facing, w, h);
  bezel(s.frame, at, facing, w, h, smoked ? 0.007 : 0.012, smoked ? 0.006 : 0.009);
  if (smoked) {
    const edge = add(center, facing.n, 0.002);
    picture(s.smoke, art, BOARD, edge, facing, w, h);
    const a = add(add(edge, facing.right, -w * 0.48), facing.up, h * 0.47);
    const b = add(add(edge, facing.right, w * 0.48), facing.up, h * 0.47);
    strip(s.chrome, a, b, 0.005, 0.004, facing.up);
  }
}

function centreStation(fixed) {
  const [, y, z] = SEATS.centre;
  cube(fixed.frame, [0, y - 0.145, z - 0.04], [0.48, 0.278, 0.59]);
  for (const side of [-1, 1]) {
    const at = [side * 0.24, y - 0.155, z - 0.04];
    const facing = facingOf(side * Math.PI / 2, 0);
    panel(fixed.machinery, at, facing, 0.51, 0.17, 0.018);
    picture(fixed.etched, FACES.vent, BOARD, at, facing, 0.44, 0.12, 0.002);
    rod(fixed.machinery, [side * 0.208, Y + 0.022, z - 0.29], [side * 0.208, Y + 0.022, z + 0.23], 0.03);
  }
  const display = [0, y + 0.38, z + 0.23];
  pipe(fixed.machinery, [0, y, z + 0.17], [0, y + 0.38, z + 0.24], 0.028, 8);
  instrument(fixed, display, facingOf(0, 0.68), 0.218, 0.10, FACES.rearGlass, true);
  const rear = add(display, [0, -0.018, 0.035]);
  picture(fixed.etched, FACES.vent, BOARD, rear, FWD_FACE, 0.21, 0.075);
}

function rearStations(fixed) {
  for (const [x, y, z] of SEATS.rear) {
    const side = Math.sign(x);
    const base = [x + side * 0.36, y + 0.48, z + 0.18];
    panel(fixed.frame, base, facingOf(-side * 1.36, 0), 0.56, 0.55, 0.09, 0.06);
    const display = [x + side * 0.23, y + 0.88, z + 0.57];
    strip(fixed.machinery, add(base, [0, 0.13, 0]), add(display, [0, 0, 0.035]), 0.048, 0.052);
    instrument(fixed, display, facingOf(-side * 0.56, 0.24), 0.19, 0.246, side > 0 ? FACES.rearGlass : FACES.rack, side > 0);
    turning(fixed.machinery, add(base, [-side * 0.085, 0.1, -0.22]), FWD, [[-0.05, 0.093], [0, 0.113], [0.2, 0.113], [0.23, 0.092]], 14);
    const face = add(base, [-side * 0.085, 0.1, -0.275]);
    turning(fixed.chrome, face, FWD, [[0, 0.065], [0.009, 0.082], [0.026, 0.082]], 14);
    turning(fixed.dark, face, FWD, [[-0.005, 0.046], [0, 0.058]], 12);
    for (let i = 0; i < 4; i += 1) {
      cube(fixed.dark, add(base, [-side * 0.004, -0.127 + i * 0.055, 0.11]), [0.049, 0.037, 0.172]);
      cube(fixed.amber, add(base, [-side * 0.031, -0.127 + i * 0.055, 0.122]), [0.008, 0.012, 0.13]);
    }
  }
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

// Floors and hatch landings stay in the shared plan. The ladder and its grab rails are built in ways.
function floorAndHatch(g, s, M) {
  const outline = [...FOOT.map(([z, x]) => [x, z]), ...FOOT.slice().reverse().map(([z, x]) => [-x, z])];
  const point = ([x, z]) => new THREE.Vector2(x, -z);
  const shape = new THREE.Shape(outline.map(point));
  shape.holes.push(new THREE.Path([[-SH, S0], [SH, S0], [SH, S1], [-SH, S1]].map(point)));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(geometry, M.plate);
  floor.name = 'milano-cockpit-floor';
  floor.position.y = Y;
  g.add(floor);

  const breaks = [4.64, 5.27, 6.1, 6.64, 7.94, 8.62, 9.37, NOSE];
  for (let i = 1; i < breaks.length; i += 1) {
    const [a, b] = [breaks[i - 1], breaks[i]];
    const z = (a + b) / 2;
    for (const side of [-1, 1]) {
      const at = [side * 0.77, Y + 0.003, z];
      picture(s.etched, FACES.floor, BOARD, at, TOP_FACE, 0.60, b - a - 0.012);
      const out = side * (footAt(z) - 0.16);
      picture(s.etched, FACES.perforation, BOARD, [out, Y + 0.004, z], TOP_FACE, 0.12, b - a - 0.09);
    }
    picture(s.etched, FACES.floor, BOARD, [0, Y + 0.004, z], TOP_FACE, 0.918, b - a - 0.012);
  }

  const corners = [[-SH, S0], [SH, S0], [SH, S1], [-SH, S1]];
  for (let i = 0; i < corners.length; i += 1) {
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    const outside = (p, k, y) => [p[0] * (1 + k / SH), y, p[1] + Math.sign(p[1] - (S0 + S1) / 2) * k];
    const outer = [outside(a, 0.114, Y + 0.002), outside(b, 0.114, Y + 0.002)];
    const lip = [outside(a, 0.054, Y + 0.014), outside(b, 0.054, Y + 0.014)];
    const inner = [outside(a, 0.003, Y - 0.054), outside(b, 0.003, Y - 0.054)];
    quad(s.machinery, [outer[0], outer[1], lip[1], lip[0]], UP);
    quad(s.frame, [lip[0], lip[1], inner[1], inner[0]], UP);
    bolt(s.chrome, mid(...outer), UP, 0.011);
  }
  for (const side of [-1, 1]) {
    for (const [a, b] of [[6.63, 6.92], [6.98, 7.56], [7.62, 7.91]]) {
      const edge = side * 0.735;
      quad(s.pale, [[edge - 0.018, Y + 0.006, a], [edge + 0.018, Y + 0.006, a],
        [edge + 0.018, Y + 0.006, b], [edge - 0.018, Y + 0.006, b]], UP);
    }
    picture(s.etched, FACES.floor, BOARD, [side * 0.81, Y + 0.004, (S0 + S1) / 2], TOP_FACE, 0.47, 0.57);
    cube(s.dark, [side * 0.52, Y + 0.002, S1 + 0.06], [0.12, 0.008, 0.047]);
    cube(s.amber, [side * 0.52, Y + 0.007, S1 + 0.06], [0.082, 0.004, 0.015]);
  }
}

function canopyRib(s, z, a, b, width, depth, given = 10) {
  const steps = given * 3;
  const lands = [[-0.65, -0.01], [-0.51, -depth * 0.68], [-0.34, -depth], [0.36, -depth], [0.44, -depth * 0.76], [0.62, -0.01]];
  const paint = [s.dark, s.machinery, s.frame, s.frame, s.machinery];
  const row = (i) => {
    const angle = a + (b - a) * i / steps;
    const station = z === CANOPY_FRAME.cross ? frontFrameAt(angle) : z;
    return { n: inward(z, angle), p: lands.map(([w, inset]) => onCanopy(station + width * w, angle, inset)) };
  };
  // Which way each land faces, fore and in; the second and the fourth are eased edges between the others.
  const ways = lands.slice(1).map(([w, inset], j) => [inset - lands[j][1], (w - lands[j][0]) * width]);
  const ends = ways.map((way, j) => (j === 1 || j === 3 ? [ways[j - 1], ways[j + 1]] : [way, way]));
  const turn = (n, [fore, into]) => unit(add(add([0, 0, 0], n, into), FWD, fore));
  for (let i = 0; i < steps; i += 1) {
    const [p, q] = [row(i), row(i + 1)];
    for (let j = 0; j < ways.length; j += 1) {
      const [low, high] = ends[j];
      quad(paint[j], [p.p[j], q.p[j], q.p[j + 1], p.p[j + 1]], turn(p.n, ways[j]), undefined, [turn(p.n, low), turn(q.n, low), turn(q.n, high), turn(p.n, high)]);
    }
  }
}

function canopy(g, s) {
  const { rail, junction, cross: frontRib } = CANOPY_FRAME;
  const aft = 4.4;
  const front = CANOPY.at(-1)[0];
  const crown = Math.PI / 2;
  const walls = [AFT, aft, 5, 5.6, 6.2, 6.6, 7.2, junction, 8.35, 8.8, frontRib, 9.6, NOSE];
  for (const side of [-1, 1]) {
    const facing = [-side, 0, 0];
    const ring = (z) => {
      const [, w, sill] = canopyAt(z);
      return [[side * footAt(z), Y, z], [side * footAt(z), Y + KICK, z], [side * (w - 0.035), sill, z]];
    };
    for (let i = 1; i < walls.length; i += 1) {
      const [a, b] = [ring(walls[i - 1]), ring(walls[i])];
      quad(s.dark, [a[0], b[0], b[1], a[1]], facing);
      const rise = (r) => Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
      quad(s.quilt, [a[1], b[1], b[2], a[2]], facing, [[a[1][2] * QUILT, 0], [b[1][2] * QUILT, 0], [b[1][2] * QUILT, rise(b) * QUILT], [a[1][2] * QUILT, rise(a) * QUILT]]);
      const conduit = (r) => add(add(r[1], sub(r[2], r[1]), 0.58), facing, 0.038);
      const p = conduit(a);
      const q = conduit(b);
      pipe(s.machinery, p, q, 0.018, 6);
      if (i < walls.length - 1) {
        const tip = add(b[2], facing, 0.037);
        strip(s.frame, add(b[0], facing, 0.037), tip, 0.069, 0.032, FWD);
      }
    }
  }

  const railEnd = frontFrameAt(rail);
  const stations = [...new Set([...CANOPY.map(([z]) => z), aft, 5, 5.95, 6.6, SHELL_END, railEnd, NOSE])].sort((a, b) => a - b);
  const glass = basic('#AEC8D2', { opacity: 0.12, side: THREE.DoubleSide, fog: false, depthWrite: false });
  glass.forceSinglePass = true;
  const angles = [0, rail, 0.7, 0.99, 1.28, crown];
  for (const side of [-1, 1]) {
    const f = (u) => side > 0 ? Math.PI - u : u;
    const sill = f(0);
    const waist = f(rail);
    const point = (z, u, inset) => onCanopy(z, f(u), inset);
    const glazing = [bin(), bin()];
    for (let i = 1; i < stations.length; i += 1) {
      const [a, b] = [stations[i - 1], stations[i]];
      for (let j = 1; j < angles.length; j += 1) {
        const u = angles[j - 1];
        const lined = a < aft || b <= 6.6 || (b <= 7.2 && (u < 0.7 || u >= 0.99))
          || (b <= junction && u >= 0.7) || (b <= SHELL_END && (u === 0 || u >= 0.99));
        // Each part of the arch is laid in fine strips, the padding just behind the ribs that hold it.
        const shrink = lined ? -0.016 : -0.012;
        const finer = Math.ceil((angles[j] - u) / 0.1);
        for (let k = 0; k < finer; k += 1) {
          const [lo, hi] = [k, k + 1].map((i) => u + ((angles[j] - u) * i) / finer);
          const corners = [point(a, lo, shrink), point(b, lo, shrink), point(b, hi, shrink), point(a, hi, shrink)];
          const facing = inward((a + b) / 2, f((lo + hi) / 2));
          const normals = [inward(a, f(lo)), inward(b, f(lo)), inward(b, f(hi)), inward(a, f(hi))];
          if (lined) {
            const rise = (r) => r * 1.6 * QUILT;
            quad(s.quilt, corners, facing, [[a * QUILT, rise(lo)], [b * QUILT, rise(lo)], [b * QUILT, rise(hi)], [a * QUILT, rise(hi)]], normals);
          } else {
            quad(glazing[a < 8.8 ? 0 : 1], corners, facing, undefined, normals);
          }
        }
      }
      if (a < AFT) continue;
      const seal = (u, depth) => [point(a, u, depth), point(b, u, depth)];
      strip(s.machinery, ...seal(0, -0.036), 0.17, 0.076, X, true);
      if (a >= aft && b <= railEnd) {
        strip(s.frame, ...seal(rail, -0.047), 0.085, 0.049, X, true);
      }
      if (a >= aft && b <= SHELL_END) {
        const track = f(0.91);
        pipe(s.machinery, onCanopy(a, track, -0.081), onCanopy(b, track, -0.081), 0.018);
      }
    }
    for (const [i, bin] of glazing.entries()) {
      const pane = mesh(g, bin, glass, `milano-canopy-${side > 0 ? 'port' : 'starboard'}-${i === 0 ? 'side' : 'front'}`);
      pane.userData.outside = 'window';
      pane.userData.windowOptics = CANOPY_OPTICS;
    }
    // A rolled hem along the padding's open edge, where it gives way to the glass.
    const hem = [[SHELL_END, crown], [SHELL_END, 0.99], [junction, 0.99], [junction, 0.7], [7.2, 0.7]];
    for (let i = 1; i < hem.length; i += 1) {
      const [from, to] = [hem[i - 1], hem[i]];
      const parts = 1 + Math.ceil(Math.abs(to[1] - from[1]) / 0.1);
      for (let k = 0; k < parts; k += 1) {
        const [p, q] = [k, k + 1].map((step) => point(from[0] + ((to[0] - from[0]) * step) / parts, from[1] + ((to[1] - from[1]) * step) / parts, -0.02));
        pipe(s.quilt, p, q, 0.017, 10);
      }
    }
    pipe(s.quilt, point(SHELL_END, 0.02, -0.02), point(SHELL_END, rail, -0.02), 0.017, 10);
    canopyRib(s, junction, sill, f(crown), 0.083, 0.050, 8);
    canopyRib(s, aft, sill, waist, 0.057, 0.034, 4);

    // Gas strut, hinge block and screws at the side glazing rail.
    const p = point(7.13, 0.08, -0.09);
    const q = point(junction, rail - 0.03, -0.084);
    const step = add(p, sub(q, p), 0.57);
    pipe(s.machinery, p, step, 0.025, 8);
    pipe(s.chrome, step, q, 0.011, 8);
    bolt(s.chrome, add(q, X, -side * 0.016), X);
    for (const z of [5.05, 5.58, 6.1, 6.58, 7.11, 8.38, 8.87, 9.22]) {
      bolt(s.machinery, point(z, rail, -0.073), X, 0.009);
    }
  }

  canopyRib(s, frontRib, 0, Math.PI, 0.245, 0.086, 18);
  for (const z of [4.4, 5, 5.95, 6.6, 7.13]) canopyRib(s, z, 0.03, Math.PI - 0.03, 0.085, 0.042, 10);
  // The aft pair sits back against the rib at 4.4, clear of a head in the cockpit's back corners.
  for (const z of [4.54, 5.42, 6.23, 7.02]) {
    for (const f of [0.34 * Math.PI, 0.66 * Math.PI]) {
      const p = onCanopy(z, f, -0.098);
      // A cast housing up to the padding, a dark well in it, and a pillowed lens.
      cube(s.frame, add(p, UP, 0.036), [0.19, 0.072, 0.19]);
      bezel(s.dark, p, { right: X, up: FWD, n: [0, -1, 0] }, 0.118, 0.118, 0.02, 0.013);
      cube(s.square, add(p, UP, -0.001), [0.114, 0.012, 0.114]);
    }
  }
  const centre = stations.filter((z) => z >= aft).map((z) => onCanopy(z, crown, -0.054));
  for (let i = 1; i < centre.length; i += 1) {
    const [a, b] = [centre[i - 1], centre[i]];
    strip(s.frame, a, b, 2 * BAR.half, 0.045, X, true);
    const p = mid(a, b);
    bolt(s.machinery, add(p, UP, -0.026), UP);
  }
  const head = onCanopy(10.2, crown, -0.042);
  strip(s.frame, head, [0, CTOP - 0.06, C1 - 0.003], 0.13, 0.045);
  strip(s.machinery, add(head, FWD, -0.033), [0, CTOP, C1 - 0.049], 0.09, 0.026);
  const nose = canopyAt(front);
  const noseArc = arch(nose, -0.012);
  fan(s.dark, noseArc, [0, 0, -1]);

  // Four tinted visors on the aft lip of the forward frame.
  for (const f of [0.29, 0.42, 0.58, 0.71].map((k) => k * Math.PI)) {
    const [za, zb, u] = [-0.33, -0.025, 0.112];
    const p = (z, df) => onCanopy(frontFrameAt(f + df) + z, f + df, -0.097);
    const pane = [p(za, -u * 0.78), p(za, u * 0.78), p(za + 0.04, u), p(zb - 0.05, u),
      p(zb, u * 0.83), p(zb, -u * 0.83), p(zb - 0.05, -u), p(za + 0.04, -u)];
    fan(s.visor, pane, inward(frontFrameAt(f) + (za + zb) / 2, f));
    for (let i = 0; i < pane.length; i += 1) pipe(s.frame, pane[i], pane[(i + 1) % pane.length], 0.006, 5);
    for (const df of [-0.068, 0.068]) {
      strip(s.machinery, p(zb - 0.063, df), onCanopy(frontFrameAt(f + df), f + df, -0.061), 0.042, 0.027);
    }
  }

  const fore = canopyAt(NOSE);
  quad(s.frame, [[-footAt(NOSE), Y, NOSE], [footAt(NOSE), Y, NOSE], [fore[1], fore[2], NOSE], [-fore[1], fore[2], NOSE]], [0, 0, -1]);
  const noseDeck = [NOSE, 10.2, 10.55, front].map((z) => [canopyAt(z)[1] - 0.015, canopyAt(z)[2] - 0.006, z]);
  for (let i = 1; i < noseDeck.length; i += 1) {
    const [a, b] = [noseDeck[i - 1], noseDeck[i]];
    quad(s.machinery, [[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]], UP);
  }
}

function aftBulkhead(s) {
  const back = [[-footAt(AFT), Y, AFT], [footAt(AFT), Y, AFT], ...Array.from({ length: 37 }, (_, i) => onCanopy(AFT, Math.PI * (1 - i / 36), -0.012))];
  fan(s.frame, back, FWD);
  const ring = [0, Y + 0.88, AFT + 0.065];
  ringFrame(s.machinery, ring, 0.48, 0.61, 0.1, Y + 0.22, { sides: 24 });
  // Round bulkhead lamps on the ring's inner face, each a lens in a cast cup.
  for (const a of [-1.12, -0.65, 0, 0.65, 1.12]) {
    const out = [Math.sin(a), Math.cos(a), 0];
    const [foot, inner] = [add(ring, out, 0.48), add([0, 0, 0], out, -1)];
    turning(s.frame, foot, inner, [[-0.01, 0.036], [0.011, 0.036], [0.017, 0.03]], 20, false);
    turning(s.amber, foot, inner, [[0.004, 0.028], [0.02, 0.026], [0.027, 0.017], [0.029, 0.006]], 20, false);
  }
  fan(s.dark, circle(add(ring, [0, 0, -0.022]), X, UP, 0.49, 20), FWD);
  const controls = add(ring, [0, 0.22, 0.018]);
  instrument(s, controls, FWD_FACE, 0.38, 0.17, FACES.rack);
  for (let i = 0; i < 4; i += 1) {
    const y = ring[1] - 0.33 + i * 0.112;
    const reach = Math.sqrt(0.45 ** 2 - (y - ring[1]) ** 2);
    strip(s.frame, [-reach, y, ring[2] + 0.024], [reach, y, ring[2] + 0.024], 0.032, 0.035, UP);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.84;
    for (const [y, face] of [[0.29, FACES.vent], [0.58, FACES.rearGlass], [0.93, FACES.rack], [1.23, FACES.perforation]]) {
      const at = [x, Y + y, AFT + 0.146];
      instrument(s, at, FWD_FACE, 0.32, 0.185, face);
    }
    for (const dx of [-0.198, 0.198]) {
      const a = [x + dx, Y + 0.12, AFT + 0.07];
      const b = [x + dx * 0.8, Y + 1.4, AFT + 0.07];
      strip(s.machinery, a, b, 0.029, 0.054);
      pipe(s.chrome, add(a, FWD, 0.031), add(b, FWD, 0.031), 0.01, 5);
    }
    for (const dx of [-0.06, 0.06]) {
      const a = [x + dx, Y + 1.38, AFT + 0.135];
      const b = add(a, [-side * 0.11, 0.14, 0]);
      const c = add(b, [0, 0.04, 0.23]);
      pipe(s.dark, a, b, 0.018);
      pipe(s.machinery, b, c, 0.018);
    }
  }
}

function gaugeBanks(s) {
  for (const side of [-1, 1]) {
    const x = side * 0.344;
    const at = [x, Y + 0.80, 9.74];
    const facing = facingOf(0.37 * side, 0.08);
    panel(s.dark, at, facing, 0.17, 0.31, 0.09, 0.046);
    picture(s.etched, FACES.channels, BOARD, at, facing, 0.126, 0.225, 0.002);
    for (const [dx, z, base, h, r] of [[0, 9.49, 0.895, 0.303, 0.027], [0.05 * side, 9.513, 0.907, 0.253, 0.014], [-0.049 * side, 9.523, 0.889, 0.23, 0.015]]) {
      const foot = [x + dx, Y + base - 0.183, z + 0.145];
      const level = h * (0.46 + hash(dx, side + 8) * 0.46);
      pipe(s.glassy, foot, add(foot, UP, h), r, 12);
      pipe(s.chrome, add(foot, UP, 0.014), add(foot, UP, h - 0.01), r * 0.18, 6);
      pipe(s.cores, add(foot, UP, 0.03), add(foot, UP, level), r * 0.48, 8);
      pipe(s.chrome, add(foot, [r * 0.51, 0.028, -r * 0.79]), add(foot, [r * 0.51, h - 0.02, -r * 0.79]), 0.0019, 5);
      for (const dy of [0.012, h - 0.01]) {
        turning(s.chrome, add(foot, UP, dy), UP, [[-0.007, r * 1.18], [0.005, r * 1.18], [0.01, r]], 8, false);
      }
      for (let i = 0; i < 6; i += 1) {
        const p = add(foot, [-r * 0.48, h * (0.19 + 0.105 * i), -r * 0.88]);
        const w = r * (i % 2 ? 0.33 : 0.22);
        quad(s.machinery, [add(p, [-w, 0, 0]), add(p, [w, 0, 0]), add(p, [w, 0.002, 0]), add(p, [-w, 0.002, 0])], AFT_FACE.n);
      }
    }
    turning(s.machinery, [x + side * 0.093, Y + 0.83, 9.67], FWD, [[-0.011, 0.025], [0.0, 0.032], [0.031, 0.032]], 12);
    bolt(s.chrome, [x + side * 0.093, Y + 0.83, 9.66], FWD, 0.022);
  }
}

function throttles(g, s, M, own) {
  const at = [0, Y + 0.655, C0 + 0.087];
  const gripsAt = [0, 0.197, -0.072];
  const housing = part(g, 'milano-throttle', add(at, gripsAt));
  target(housing, [0.255, 0.097, 0.085]);
  own.levers = part(housing, '', sub(at, housing.position.toArray()));
  const stems = bin();
  const grips = bin();
  for (const x of [-0.075, 0.075]) {
    const axle = add(at, X, x);
    turning(s.machinery, axle, X, [[-0.058, 0.09], [-0.05, 0.111], [0.05, 0.111], [0.058, 0.09]], 12);
    for (const dx of [-0.042, 0.042]) {
      turning(s.chrome, add(axle, X, dx), X, [[-0.009, 0.109], [-0.005, 0.122], [0.005, 0.122], [0.009, 0.109]], 12, false);
    }
    const heel = add(axle, [0, -0.387, 0.079]);
    const neck = add(axle, [0, -0.065, -0.094]);
    strip(s.frame, heel, neck, 0.111, 0.053);
    const tread = facingOf(0, 0.49);
    picture(s.etched, FACES.perforation, BOARD, add(mid(heel, neck), tread.n, 0.03), tread, 0.077, 0.309);
    strip(stems, [x, -0.004, 0], [x, 0.196, -0.073], 0.031, 0.024);
    const handle = [x, 0.197, -0.072];
    turning(stems, handle, X, [[-0.049, 0.02], [-0.043, 0.028], [0.043, 0.028], [0.049, 0.02]], 12);
    turning(grips, handle, X, [[-0.035, 0.024], [-0.032, 0.029], [0.032, 0.029], [0.035, 0.024]], 20);
  }
  mesh(own.levers, stems, M.chrome, 'milano-throttle-levers');
  mesh(own.levers, grips, M.leather, 'milano-throttle-grips');
}

function centreConsole(g, s, M, own) {
  const base = [0, Y + 0.29, C0 + 0.215];
  panel(s.frame, base, facingOf(0, 0.12), 0.46, 0.531, 0.44, 0.059);
  picture(s.etched, FACES.vent, BOARD, base, facingOf(0, 0.12), 0.37, 0.44, 0.002);
  const midDeck = [0, Y + 0.72, 9.395];
  panel(s.machinery, midDeck, TRACK_FACE, 2 * CH - 0.03, 0.62, 0.13, 0.05);
  picture(s.etched, FACES.channels, BOARD, midDeck, TRACK_FACE, 0.58, 0.47, 0.002);
  for (const side of [-1, 1]) {
    const sideFace = facingOf(side * Math.PI / 2, 0.13);
    const at = [side * 0.24, Y + 0.33, 9.48];
    instrument(s, at, sideFace, 0.57, 0.34, FACES.vent);
    const trimAt = [side * 0.253, Y + 0.65, 9.23];
    instrument(s, trimAt, AFT_FACE, 0.12, 0.096, FACES.channels);
  }
  const switches = facingOf(0, 0.43);
  const switchAt = [0, Y + 0.92, 9.405];
  const bankW = 0.223;
  const bankH = 0.204;
  instrument(s, switchAt, switches, bankW, bankH, FACES.switches);
  const bank = onFace(g, 'milano-switch-bank', add(switchAt, switches.n, 0.006), switches);
  target(bank, [bankW, bankH, 0.012]);
  const leverShape = roundedBox(0.009, 0.01, 0.026, 0.003, 2);
  leverShape.translate(0, 0, 0.013);
  const pivots = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 4; col += 1) pivots.push([bankW * (-0.3 + col * 0.2), bankH * (0.24 - row * 0.16), 0]);
  }
  const levers = new THREE.InstancedMesh(leverShape, M.chrome, pivots.length);
  levers.name = 'milano-toggles';
  levers.frustumCulled = false;
  bank.add(levers);
  own.toggles = { levers, pivots, angles: pivots.map(() => 0.5) };
  pivots.forEach((_, i) => throwToggle(own.toggles, i, 0.5));
  own.bankLamps = lampRow(bank, 'milano-bank-lamps', [0, 1, 2, 3].map((i) => [bankW * (-0.3 + i * 0.2), bankH * 0.395, 0.001]), [0.019, 0.009, 0.008], '#4A3E22');
  tint(own.bankLamps, 1, LAMP.amber);

  for (const [side, name] of [[PORT, 'red'], [STARBOARD, 'green']]) {
    const at = [side * 0.204, Y + 0.94, 9.46];
    const facing = facingOf(side * 0.23, 0.40);
    instrument(s, at, facing, 0.112, 0.217, FACES[name], true);
    if (side === STARBOARD) {
      const scope = onFace(g, 'milano-scope', add(at, facing.n, 0.008), facing);
      target(scope, [0.12, 0.24, 0.009]);
      own.sweep = part(scope, '', [0, 0.24 * 0.08, 0.001]);
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.002, 0.002), lit('#B8FFC8'));
      trace.position.x = 0.021;
      own.sweep.add(trace);
    }
  }
  gaugeBanks(s);
  throttles(g, s, M, own);
}

function helmPanels(g, s, M, own) {
  const facing = facingOf(0, 0.74);
  const screenAt = (center, u, v) => add(add(center, facing.right, (u - 0.5) * 0.55), facing.up, (v - 0.5) * 0.36);
  for (const side of [PORT, STARBOARD]) {
    const x = side * 0.782;
    const center = [x, Y + 0.48, 9.65];
    const frame = [x, Y + 0.25, 9.648];
    panel(s.machinery, frame, facingOf(0, 0.12), 0.49, 0.45, 0.21, 0.05);
    picture(s.etched, FACES.channels, BOARD, frame, facingOf(0, 0.12), 0.42, 0.36, 0.002);
    panel(s.frame, center, facing, 0.573, 0.383, 0.061, 0.032);
    picture(s.faces, side === PORT ? FACES.hoodPilot : FACES.hoodCopilot, BOARD, center, facing, 0.55, 0.36, 0.002);
    const bulbs = bin();
    for (let i = 0; i < 8; i += 1) {
      const at = screenAt(center, 0.12 + i * 0.108, 0.956);
      block(s.dark, add(at, facing.n, 0.005), [facing.right, facing.up, facing.n], [0.019, 0.011, 0.007]);
      block(bulbs, add(at, facing.n, 0.014), [facing.right, facing.up, facing.n], [0.012, 0.005, 0.004]);
    }
    const points = mesh(g, bulbs, lit(LAMP.amber), `milano-helm-lamps-${side}`);
    own.rows.push({ mesh: points, on: new THREE.Color(LAMP.amber) });

    if (side === PORT) {
      const sessionAt = screenAt(center, 0.45, 0.57);
      const [sw, sh] = [0.308, 0.198];
      picture(s.screens, LIVE.sessions, SCREENS, sessionAt, facing, sw * 0.92, sh * 0.82, 0.004);
      bezel(s.frame, sessionAt, facing, sw, sh, 0.009, 0.01);
      const session = onFace(g, 'milano-sessions-screen', add(sessionAt, facing.n, 0.004), facing);
      target(session, [sw, sh, 0.008]);
      const navAt = screenAt(center, 0.873, 0.668);
      const [nw, nh] = [0.106, 0.108];
      picture(s.screens, LIVE.nav, SCREENS, navAt, facing, nw, nh, 0.004);
      bezel(s.frame, navAt, facing, nw, nh, 0.006, 0.009);
      const nav = onFace(g, 'milano-nav', add(navAt, facing.n, 0.004), facing);
      target(nav, [nw, nh + 0.056, 0.008], [0, -0.028, 0]);
      const keys = Array.from({ length: 8 }, (_, i) => [-0.039 + (i % 4) * 0.026, -nh / 2 - 0.013 - Math.floor(i / 4) * 0.019, 0.006]);
      own.navKeys = lampRow(nav, 'milano-nav-keys', keys, [0.016, 0.011, 0.008], '#1E2A24');

      const alarmAt = add(screenAt(center, 0.81, 0.96), [0, 0.025, 0.019]);
      const alarm = part(g, 'milano-alarm', alarmAt);
      const cup = bin();
      turning(cup, [0, 0, 0], UP, [[0, 0.044], [0.015, 0.044], [0.022, 0.033]], 12);
      mesh(alarm, cup, M.frame, 'milano-alarm-cup');
      own.alarm = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 5, 0, TAU, 0, Math.PI / 2), lit('#3A0E0A'));
      own.alarm.position.y = 0.024;
      alarm.add(own.alarm);
    } else {
      const loc = screenAt(center, 0.56, 0.554);
      const [mw, mh] = [0.265, 0.213];
      picture(s.screens, LIVE.comms, SCREENS, loc, facing, mw, mh, 0.004);
      bezel(s.frame, loc, facing, mw, mh, 0.009, 0.01);
      const comms = onFace(g, 'milano-comms', add(loc, facing.n, 0.004), facing);
      target(comms, [mw, mh, 0.008]);
      own.commsLamp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.009, 0.008), lit('#2A3A2E'));
      own.commsLamp.position.set(mw * 0.41, -mh / 2 - 0.013, 0.004);
      comms.add(own.commsLamp);
    }
  }
}

function sideConsoles(g, s, own) {
  for (const side of [PORT, STARBOARD]) {
    const face = facingOf(-side * Math.PI / 2, 0.17);
    const x = SIDE.x[0] + 0.045;
    const base = [side * x, Y + 0.272, 8.54];
    panel(s.frame, base, face, 0.96, 0.47, 0.225, 0.06);
    picture(s.etched, FACES.vent, BOARD, base, face, 0.82, 0.367, 0.002);
    const at = [side * (x - 0.035), Y + 0.65, 9.254];
    instrument(s, at, facingOf(-side * 1.27, 0.32), 0.58, 0.18, FACES.side);
    const bulbs = bin();
    for (let j = 0; j < 2; j += 1) {
      for (let i = 0; i < 6; i += 1) {
        const p = [side * (x + 0.059), Y + 0.516 + j * 0.033, 9.018 + i * 0.091];
        cube(s.dark, p, [0.025, 0.027, 0.069]);
        cube(bulbs, add(p, X, -side * 0.014), [0.01, 0.012, 0.043]);
      }
    }
    const points = mesh(g, bulbs, lit(LAMP.orange), `milano-side-lamps-${side}`);
    own.rows.push({ mesh: points, on: new THREE.Color(LAMP.orange) });
    for (const z of [9.04, 9.24, 9.44]) {
      turning(s.chrome, [side * (x + 0.16), Y + 0.72, z], UP, [[-0.014, 0.018], [0, 0.023], [0.024, 0.019]], 8);
    }
  }
}

export function build({ zones }) {
  const g = zones.cockpit;
  const M = materials();
  const own = { now: 0, jumpAt: null, homeAt: -99, openAt: -99, bank: { on: false, thrown: 0 }, rows: [] };
  M.pale.color.set('#7A8188');
  M.plate.color.set('#5F676D');
  M.frame.color.set('#414A53');
  M.dark.color.set('#282C30');
  M.machinery.color.set('#717C81');
  Object.assign(M.quilt, quilting());
  M.quilt.color.set('#3B4046');
  M.quilt.roughness = 0.78;
  M.leather.color.set('#9D6949');
  M.leather.roughness = 0.52;
  M.harness.color.set('#536883');
  M.chrome.color.set('#AAB9C0');
  M.chrome.roughness = 0.20;
  M.chrome.metalness = 0.55;

  const faceBoard = stillBoard();
  own.board = { texture: canvasTex(SCREENS.w, SCREENS.h, () => {}), shown: {} };
  const fittings = {
    pale: M.pale, plate: M.plate, quilt: M.quilt, dark: M.dark, frame: M.frame, chrome: M.chrome,
    machinery: M.machinery, leather: M.leather, harness: M.harness,
    grip: std('#754A34', { rough: 0.76, flat: false }),
    buckle: lit('#D0DF8B'), square: lit('#E8E9E0'), amber: lit('#EABB79'), cores: lit('#CF8C47'),
    faces: faceBoard,
    etched: new THREE.MeshStandardMaterial({ map: faceBoard.map, roughness: 0.62, metalness: 0.21 }),
    plates: new THREE.MeshStandardMaterial({ map: faceBoard.map, roughness: 0.6, metalness: 0.05 }),
    screens: new THREE.MeshBasicMaterial({ map: own.board.texture, toneMapped: false, fog: false }),
    glassy: std('#9ED3CF', { opacity: 0.26, rough: 0.16, metal: 0.17, flat: false, side: THREE.DoubleSide }),
    visor: basic('#789BA9', { opacity: 0.27, side: THREE.DoubleSide, depthWrite: false }),
    smoke: basic('#7C9B9E', { opacity: 0.16, depthWrite: false }),
  };
  const fixed = Object.fromEntries(Object.keys(fittings).map((key) => [key, bin()]));

  const light = (colour, power, reach, at) => {
    const lamp = new THREE.PointLight(colour, power, reach, 1.55);
    lamp.position.set(...at);
    g.add(lamp);
    return { lamp, colour: new THREE.Color(colour), power };
  };
  own.lights = { fore: light('#EBF2F6', 3.7, 6.5, [0.22, 6.82, 8.2]), aft: light('#FFE9CF', 3.7, 5.5, [-0.34, 6.42, 5.23]) };
  const sky = new THREE.HemisphereLight('#D8E5EF', '#504943', 1.05);
  g.add(sky);
  own.sky = { light: sky, colour: sky.color.clone(), power: sky.intensity };

  fittings.glassy.forceSinglePass = true;
  fittings.glassy.depthWrite = false;
  fittings.visor.forceSinglePass = true;
  canopy(g, fixed);
  floorAndHatch(g, fixed, M);
  aftBulkhead(fixed);

  seat(fixed, SEATS.pilot);
  seat(fixed, SEATS.copilot);
  seatPart(g, HELM.part, SEATS.pilot);
  seatPart(g, 'milano-copilot-seat', SEATS.copilot);
  sideConsoles(g, fixed, own);

  seat(fixed, SEATS.centre, { centre: true });
  seatPart(g, 'milano-centre-seat', SEATS.centre);
  centreStation(fixed);

  const [port, starboard] = SEATS.rear;
  seat(fixed, port, { rear: true });
  seat(fixed, starboard, { rear: true });
  seatPart(g, 'milano-rear-port', port);
  seatPart(g, 'milano-rear-starboard', starboard);
  rearStations(fixed);

  centreConsole(g, fixed, M, own);
  helmPanels(g, fixed, M, own);

  for (const [name, material] of Object.entries(fittings)) mesh(g, fixed[name], material, `milano-cockpit-${name}`);
  // The cockpit's metal and padding are worn (wear.js): grime over the pale shell and the frames, paint
  // chipped here and there to bare metal, the leather a little soiled; and each takes the grain of a
  // photographed surface. Nothing painted glows of itself: the lamps and the fill light it. Glass,
  // screens and lamps are left clean. Then the room's own shade (shade.js), less the levers, the
  // scanner's sweep and the floor hatch, which move.
  const enamel = { set: 'plastic', setScale: 0.5, setStrength: [1, 4, 2] };
  const brushed = { set: 'metal', setScale: 0.35, setStrength: [1.6, 2, 1.8] };
  const steel = { set: 'steel', setScale: 0.8, setStrength: [0.55, 1.2, 1] };
  const hide = { set: 'leather', setScale: 0.3, setStrength: [1, 3.6, 1.8], grime: 0.25, chips: 0, relief: 0.2, spread: 0.15, mirror: 0.25, fill: 1 };
  const cloth = { set: 'canvas', setScale: 0.22, setStrength: [0.8, 1.8, 0.8], grime: 0.25, chips: 0, relief: 0.2, spread: 0.15, mirror: 0 };
  const worn = (material, o = {}) => wear(material, { ship: 'milano', scale: 2.2, grime: 0.8, chips: 0.012, relief: 0.4, bare: '#A9ACAE', dirt: '#2E2A26', contrast: 1.4, mirror: 0.4, fill: 1.8, ...o });
  worn(M.pale, { ...enamel, chips: 0.02, contrast: 1.7 });
  worn(M.plate, { ...steel, scale: 1.6, grime: 0.9, chips: 0.02, relief: 0.5, mirror: 0.5 });
  worn(M.frame, { ...enamel, grime: 0.5, contrast: 1, fill: 2.1, tint: '#F6E8D6' });
  worn(M.dark, { ...enamel, grime: 0.6, fill: 3 });
  worn(M.machinery, { ...brushed, grime: 0.7, fill: 2.4 });
  worn(M.chrome, { ...brushed, setStrength: [0.8, 0.9, 1], grime: 0.35, chips: 0, relief: 0.15, mirror: 0.75 });
  worn(M.quilt, { ...cloth, scale: 1.8, grime: 0.4, tint: '#E8E4DE', ahead: 0.35 });
  // The etched floor plates and their perforations, grimed dark as the deck is.
  fittings.etched.color.set('#8A8E92');
  worn(fittings.etched, { ...steel, scale: 1.6, grime: 0.95, chips: 0.006, mirror: 0.45 });
  worn(fittings.plates, { ...enamel, grime: 0.5, chips: 0.004, fill: 3 });
  for (const material of [M.leather, fittings.grip]) worn(material, hide);
  worn(M.harness, { ...cloth, fill: 1 });
  // The rolls and the quilting cast the shade but do not take it: between them it reads as dark blotches.
  // The quilting is left out too, or its join with the walls reads as smudges.
  const padding = new Set([M.leather, M.harness, fittings.grip, M.quilt]);
  occlude(g, { skip: [own.levers, own.sweep, g.getObjectByName('milano-floor-hatch')].filter(Boolean), only: (part) => !padding.has(part.material), wide: 0.16, strength: 0.75 });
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
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand, fov: 72, compactCard: true },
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
