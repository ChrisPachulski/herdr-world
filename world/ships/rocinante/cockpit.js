// Ops and the rest of the flight deck. In ops, each of the crew at a station of their own round the
// deck: Holden's command couch before the command console along the dorsal wall, Naomi's couch
// before her engineering desk and board on the port wall, the gunner's before the PDC panel and its
// desk on the starboard; and in the middle, where they gather, the plot table, its top a tactical
// display leaning toward the ladder (the forward telescope's picture in flight, the berth's plot
// docked, and the sessions' list). In the cockpit: the tactical and life-support wings on arms at
// the ends of the dash, the weapons and comms displays on arms from the ceiling, the co-pilot's
// couch behind Alex's and above it on its plinth, the hatch's lid standing open over the ladder,
// the battle lamp and the FLIGHT DECK placard. Every couch is a crash couch on its gimbal, its
// arm screens round its occupant's face. The decks' shells and their dressing, floors, ceilings,
// ladder, lift and lamps are spine.js's; the display wall, the dash and Alex's couch are helm.js's.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     ops and the cockpit, and the hatchways up to them (plan.js)
//   build({ zones })       builds into zones.ops and zones.cockpit and returns what idle moves
//   controls               the command couch, Naomi's couch, the PDC panel, the plot (every
//                          session) and the nav (home) in ops; the co-pilot's couch and comms
//                          (every session) in the cockpit
//   idle(t, own, drive)    the empty couches on their gimbals through the burn and the flip, their
//                          gel and their juice lamps, the battle lamps, the plot's sweep and its
//                          berth picture, the tactical wing's sweep, comms' lamp, the panels by what
//                          the ship does, and each couch put out of the pointer's reach while it is
//                          sat in
import { THREE, basic, sign, text } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS } from './plan.js';
import { DECKS, HEADROOM, CEILING, LAYOUT, COMMAND, COPILOT, STATION, HELM, wall } from './plan.js';
import { surfaces, lamps, bin, block, cube, rod, quad, mesh, meshes, unit, hitBox, crashCouch, buckle, screenFrame, bars, placard, stencil, hash, FACE, SCREEN as INK, LAMPS, COLOURS } from './kit.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = ALL.cockpit;
export const DOORWAYS = WAYS.cockpit;

const PI = Math.PI;
const TAU = PI * 2;
const OPS = DECKS.ops;
const OPS_TOP = OPS + HEADROOM;
const FL = DECKS.cockpit;
const TOP = CEILING.cockpit;
const PLOT = LAYOUT.plot;
const PLOT_SIZE = [1.2, 0.68];
const PLOT_TILT = 0.35;                             // how far the plot table's top leans toward the ladder
const PT = LAYOUT.plotTable;
const CON = LAYOUT.console;
const ST = LAYOUT.opsStation;
const PDC = LAYOUT.pdcPanel;
const PDC_SIZE = [1.0, 0.65];
const CO = LAYOUT.copilot;
const D = LAYOUT.dash;
const W = LAYOUT.well;
const clamp = (v) => Math.min(1, Math.max(0, v));
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// The co-pilot's couch sits behind Alex's and a little to starboard, turned in toward the middle of
// the display wall, and its seat looks the way it faces, 15 degrees up, over Alex's head.
const CO_TURN = CO.turn;
const CO_LOOK = add3(COPILOT.eye, [Math.sin(CO_TURN), 0.27, Math.cos(CO_TURN)], 20);

const RED = new THREE.Color(LAMPS.battle);
const UNLIT = new THREE.Color('#3A1612');           // a battle lamp's lens while it is dark
const GREEN = new THREE.Color(LAMPS.green);
const AMBER = new THREE.Color(LAMPS.amber);
const STILL = { push: 0, kick: 0, spool: 0, flip: 0, battle: false };

///////////////
// Frames
///////////////

// A frame in the room: an origin, a yaw (0 leaves +z as +z) and a tilt about the turned x (less
// than 0 leans the +z face up), the point at local [x, y, z] and its three axes.
function frame(origin, yaw = 0, tilt = 0) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [st, ct] = [Math.sin(tilt), Math.cos(tilt)];
  const u = [c, 0, -s];
  const v = [s * st, ct, c * st];
  const w = [s * ct, -st, c * ct];
  const at = (x, y, z) => [0, 1, 2].map((d) => origin[d] + x * u[d] + y * v[d] + z * w[d]);
  return { origin, yaw, tilt, u, v, w, at };
}

// A box w by h by d about local [x, y, z] of frame f, into a heap.
const piece = (into, f, w, h, d, x, y, z) => block(into, f.at(x, y, z), [f.u, f.v, f.w], [w / 2, h / 2, d / 2]);

// A group that stands where frame f does, for the displays drawn on it.
function holder(parent, f) {
  const g = new THREE.Group();
  g.position.set(...f.origin);
  g.rotation.set(f.tilt, f.yaw, 0, 'YXZ');
  parent.add(g);
  return g;
}

// The yaw that turns a +z face at `from` toward `to`.
const toward = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

///////////////
// The display wall's slope (as helm.js has it)
///////////////

const face = (y) => {
  const w = wall(y);
  return { half: w.hw - w.c, z: w.zf };
};
const SLOPE_K = (face(FL).z - face(TOP).z) / (TOP - FL);
const OUT = unit([0, SLOPE_K, 1]);                  // out through it
const onFace = (x, y, out = 0) => [x, y + out * OUT[1], face(y).z + out * OUT[2]];

///////////////
// Displays
///////////////

const ink = (h, k, weight = 600) => `${weight} ${Math.round(h * k)}px ${FACE}`;

// Rings round a mark, contacts on them: a plot.
function rings(pen, cx, cy, r, contacts = []) {
  pen.strokeStyle = '#1F5662';
  pen.lineWidth = Math.max(1.5, r * 0.025);
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = INK.cyan;
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.1);
  pen.lineTo(cx + r * 0.07, cy + r * 0.08);
  pen.lineTo(cx - r * 0.07, cy + r * 0.08);
  pen.fill();
  for (const [a, k, color] of contacts) {
    pen.fillStyle = color;
    pen.fillRect(cx + Math.cos(a) * r * k - r * 0.04, cy + Math.sin(a) * r * k - r * 0.04, r * 0.08, r * 0.08);
  }
}

// Lines of a readout: [label, value, colour], from y down.
function readout(pen, x, y, w, h, lines, size = 0.075) {
  lines.forEach(([label, value, color], i) => {
    const at = y + i * h * size * 1.65;
    text(pen, label, x, at, { font: ink(h, size), color: INK.dim, base: 'middle', track: '2px' });
    text(pen, value, x + w, at, { font: ink(h, size), color: color ?? INK.caption, align: 'right', base: 'middle', track: '2px' });
  });
}

// The command console's three panels: the nav to port, the ship's state in the middle, the threat
// board to starboard.
function commandFace(pen, w, h) {
  screenFrame(pen, w, h, 'CIC  ·  ROCINANTE');
  bars(pen, w * 0.05, h * 0.32, w * 0.26, h * 0.56, [0.92, 0.78, 1.0, 0.64], INK.cyan);
  readout(pen, w * 0.38, h * 0.36, w * 0.56, h, [['REACTOR', 'NOMINAL'], ['EPSTEIN', 'STANDBY', INK.amber], ['HULL', '100%'], ['ATMO', '101 KPA'], ['COMMS', 'TIGHTBEAM']], 0.085);
}
function navFace(pen, w, h, lit = 0) {
  screenFrame(pen, w, h, 'NAV  ·  BURN PLOT');
  pen.strokeStyle = INK.cyan;
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.beginPath();
  pen.arc(w * 0.68, h * 0.6, h * 0.24, 0, TAU);
  pen.stroke();
  pen.strokeStyle = lit > 0 ? INK.amber : '#2C6874';
  pen.beginPath();
  pen.moveTo(w * 0.36, h * 0.86);
  pen.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.68 + h * 0.24, h * 0.6);
  pen.stroke();
  text(pen, lit > 0 ? 'COURSE: HOME' : 'COURSE: —', w * 0.05, h * 0.36, { font: ink(h, 0.085), color: lit > 0 ? INK.amber : INK.dim, base: 'middle', track: '2px' });
  text(pen, lit > 0 ? 'FLIP AT MIDPOINT' : 'NO BURN PLOTTED', w * 0.05, h * 0.52, { font: ink(h, 0.07), color: INK.dim, base: 'middle', track: '2px' });
}
function threatFace(pen, w, h) {
  screenFrame(pen, w, h, 'THREAT BOARD');
  rings(pen, w * 0.2, h * 0.6, h * 0.3, [[0.6, 0.8, INK.amber], [2.3, 0.5, '#E8F4F7'], [4.1, 0.9, '#FF5A3C']]);
  readout(pen, w * 0.42, h * 0.36, w * 0.52, h, [['TRACKS', '3'], ['HOSTILE', '0', LAMPS.green], ['PDC', 'SAFE'], ['TORPEDOES', '2 / 2']], 0.085);
}

// A small display on a couch's arm.
function couchFace(title, seed) {
  return (pen, w, h) => {
    screenFrame(pen, w, h, title);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = i === seed % 4 ? INK.amber : '#3D7C88';
      pen.fillRect(w * 0.06, h * (0.34 + i * 0.15), w * (0.3 + hash(seed * 5 + i) * 0.55), h * 0.06);
    }
  };
}

// Naomi's board: the reactor, the ship's power and comms, side by side.
function stationFace(pen, w, h) {
  screenFrame(pen, w, h, 'OPS  ·  ENGINEERING');
  const col = (i, title) => {
    const x = w * (0.05 + i * 0.315);
    pen.strokeStyle = INK.rule;
    pen.lineWidth = 2;
    pen.strokeRect(x, h * 0.25, w * 0.29, h * 0.66);
    text(pen, title, x + w * 0.015, h * 0.32, { font: ink(h, 0.065), color: INK.caption, base: 'middle', track: '2px' });
    return x;
  };
  let x = col(0, 'REACTOR');
  pen.strokeStyle = INK.cyan;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(x + w * 0.145, h * 0.62, h * 0.17, PI * 0.8, PI * 2.2);
  pen.stroke();
  pen.strokeStyle = INK.amber;
  pen.beginPath();
  pen.moveTo(x + w * 0.145, h * 0.62);
  pen.lineTo(x + w * 0.145 + Math.cos(PI * 1.7) * h * 0.15, h * 0.62 + Math.sin(PI * 1.7) * h * 0.15);
  pen.stroke();
  text(pen, 'CORE 1,140 K', x + w * 0.015, h * 0.85, { font: ink(h, 0.055), color: INK.dim, base: 'middle', track: '1px' });
  x = col(1, 'POWER');
  bars(pen, x + w * 0.015, h * 0.4, w * 0.26, h * 0.46, [0.86, 0.72, 0.95, 0.5, 0.66], INK.cyan);
  x = col(2, 'COMMS');
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i === 2 ? INK.amber : '#3D7C88';
    pen.fillRect(x + w * 0.015, h * (0.42 + i * 0.09), w * (0.12 + hash(i + 31) * 0.14), h * 0.035);
  }
}
// The keys and the small displays on the desk in front of it.
function deskFace(pen, w, h) {
  pen.fillStyle = '#0B1014';
  pen.fillRect(0, 0, w, h);
  for (let r = 0; r < 3; r += 1) {
    for (let k = 0; k < 14; k += 1) {
      const lit = hash(r * 14 + k) > 0.8;
      pen.fillStyle = lit ? (hash(k + r) > 0.5 ? INK.amber : INK.cyan) : '#26323A';
      pen.fillRect(w * (0.04 + k * 0.042), h * (0.18 + r * 0.24), w * 0.032, h * 0.16);
    }
  }
  for (const [i, title] of [[0, 'TRIM'], [1, 'POWER BUS']]) {
    const x = w * (0.66 + i * 0.17);
    pen.fillStyle = INK.glass;
    pen.fillRect(x, h * 0.12, w * 0.15, h * 0.76);
    pen.strokeStyle = INK.rule;
    pen.lineWidth = 2;
    pen.strokeRect(x, h * 0.12, w * 0.15, h * 0.76);
    text(pen, title, x + w * 0.01, h * 0.26, { font: ink(h, 0.13), color: INK.caption, base: 'middle', track: '1px' });
    bars(pen, x + w * 0.01, h * 0.42, w * 0.13, h * 0.4, [0.8, 0.55, 0.9], INK.cyan);
  }
}

// The hull's six point-defence cannons, by where they sit: the nose pair, the pair amidships, the
// pair aft, as [side, height up the hull].
const TURRETS = [[-1, 0.84], [1, 0.84], [-1, 0.52], [1, 0.52], [-1, 0.2], [1, 0.2]];
const fired = (i, count) => 260 + Math.round(hash(i * 7 + count * 3) * 820);

// The PDC panel: the hull with its six turrets, each turret's glyph with its sweeping arc and its
// round counter, and the status line, by how far through a run it is (`p`, 0 or 1 at rest).
function pdcFace(pen, w, h, { p = 1, count = 0, flight = false } = {}) {
  const running = p > 0 && p < 1;
  const status = !running ? (flight ? 'PDC 1-6 READY' : 'STANDBY') : p < 0.12 ? 'STANDBY' : p < 0.4 ? 'TRACKING' : p < 0.88 ? 'ACTIVE' : 'STANDBY';
  const hot = status === 'ACTIVE' ? '#FF5A3C' : status === 'TRACKING' ? INK.amber : LAMPS.green;
  screenFrame(pen, w, h, 'POINT DEFENCE');
  // The hull, nose up.
  const [sx, sy, sw, sh] = [w * 0.06, h * 0.24, w * 0.14, h * 0.66];
  pen.strokeStyle = '#3D7C88';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(sx + sw * 0.25, sy + sh);
  pen.lineTo(sx, sy + sh * 0.85);
  pen.lineTo(sx, sy + sh * 0.18);
  pen.lineTo(sx + sw * 0.5, sy);
  pen.lineTo(sx + sw, sy + sh * 0.1);
  pen.lineTo(sx + sw, sy + sh * 0.85);
  pen.lineTo(sx + sw * 0.75, sy + sh);
  pen.closePath();
  pen.stroke();
  TURRETS.forEach(([side, up], i) => {
    pen.fillStyle = running && status !== 'STANDBY' ? hot : '#5FD3E8';
    pen.fillRect(sx + sw * (side < 0 ? -0.08 : 1.0) - w * 0.006, sy + sh * (1 - up) - h * 0.02, w * 0.024, h * 0.04);
    text(pen, `${i + 1}`, sx + sw * (side < 0 ? -0.3 : 1.22), sy + sh * (1 - up), { font: ink(h, 0.06), color: INK.dim, align: 'center', base: 'middle' });
  });
  // The six glyphs, in two rows of three.
  const k = clamp((p - 0.4) / 0.48);
  for (let i = 0; i < 6; i += 1) {
    const cx = w * (0.37 + (i % 3) * 0.22);
    const cy = h * (0.4 + Math.floor(i / 3) * 0.25);
    const r = h * 0.085;
    pen.strokeStyle = '#1F5662';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.stroke();
    const swing = running ? Math.sin((p * 7 + i * 0.37) * PI) * 1.1 : 0;
    const a = -PI / 2 + (TURRETS[i][0] < 0 ? -0.5 : 0.5) + swing;
    pen.fillStyle = running ? hot : '#2C6874';
    pen.globalAlpha = 0.7;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, r, a - 0.35, a + 0.35);
    pen.closePath();
    pen.fill();
    pen.globalAlpha = 1;
    const rounds = Math.max(0, 4800 - Math.round(fired(i, count) * (running ? k : count > 0 ? 1 : 0)));
    text(pen, `${i + 1}`, cx - r * 1.5, cy - r * 0.6, { font: ink(h, 0.06, 700), color: INK.caption, align: 'center', base: 'middle' });
    text(pen, rounds.toLocaleString('en-GB'), cx, cy + r * 1.45, { font: ink(h, 0.062), color: INK.caption, align: 'center', base: 'middle', track: '1px' });
  }
  pen.fillStyle = '#0F2229';
  pen.fillRect(w * 0.28, h * 0.86, w * 0.68, h * 0.08);
  text(pen, status, w * 0.3, h * 0.9, { font: ink(h, 0.07, 700), color: hot, base: 'middle', track: '3px' });
}

// What is drawn over the plot's picture: its corner marks, its caption and its range ticks. The
// middle stays clear for the picture.
function plotMarks(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(95, 211, 232, 0.85)';
  pen.lineWidth = Math.max(2, h * 0.012);
  const m = h * 0.05;
  const l = h * 0.12;
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(x, y + dy * l);
    pen.lineTo(x, y);
    pen.lineTo(x + dx * l, y);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(4, 8, 12, 0.7)';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.4, h * 0.09);
  text(pen, 'TACTICAL PLOT  ·  FWD SCOPE', w * 0.075, h * 0.105, { font: ink(h, 0.055), color: INK.caption, base: 'middle', track: '3px' });
  pen.strokeStyle = 'rgba(95, 211, 232, 0.5)';
  for (let i = 0; i <= 10; i += 1) {
    const x = w * (0.25 + i * 0.05);
    pen.beginPath();
    pen.moveTo(x, h * 0.93);
    pen.lineTo(x, h * (i % 5 === 0 ? 0.88 : 0.905));
    pen.stroke();
  }
}

// The cockpit's displays: the tactical wing (the pilot's right), the life-support wing (the
// pilot's left, kept dim, under where the list of sessions is drawn), the weapons and comms
// displays high on their arms.
function tacticalFace(pen, w, h) {
  screenFrame(pen, w, h, 'TACTICAL');
  rings(pen, w * 0.5, h * 0.58, h * 0.32, [[0.6, 0.8, INK.amber], [2.3, 0.5, '#E8F4F7'], [4.1, 0.9, '#FF5A3C'], [5.2, 0.35, '#E8F4F7']]);
}
function lifeFace(pen, w, h) {
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#123038';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.02, h * 0.04, w * 0.96, h * 0.92);
  text(pen, 'LIFE SUPPORT', w * 0.05, h * 0.15, { font: ink(h, 0.09), color: '#4E6A72', base: 'middle', track: '3px' });
  bars(pen, w * 0.05, h * 0.3, w * 0.5, h * 0.56, [0.82, 0.9, 0.64, 0.75], '#2A5A62');
  pen.strokeStyle = '#24505A';
  pen.strokeRect(w * 0.66, h * 0.26, w * 0.24, h * 0.64);
}
function weaponsFace(pen, w, h) {
  screenFrame(pen, w, h, 'PDC 1-6  ·  TORPS');
  for (let i = 0; i < 6; i += 1) {
    const x = w * (0.06 + (i % 3) * 0.3);
    const y = h * (0.3 + Math.floor(i / 3) * 0.3);
    pen.strokeStyle = INK.cyan;
    pen.lineWidth = Math.max(2, h * 0.012);
    pen.strokeRect(x, y, w * 0.25, h * 0.22);
    pen.fillStyle = LAMPS.green;
    pen.fillRect(x + w * 0.03, y + h * 0.07, w * 0.06, h * 0.08);
    text(pen, `${i + 1}`, x + w * 0.17, y + h * 0.12, { font: ink(h, 0.1, 700), color: '#E8F4F7', align: 'center', base: 'middle' });
  }
}
function commsFace(pen, w, h) {
  screenFrame(pen, w, h, 'COMMS');
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i === 1 ? INK.amber : '#3D7C88';
    pen.fillRect(w * 0.06, h * (0.32 + i * 0.12), w * (0.4 + hash(i + 11) * 0.4), h * 0.045);
  }
}
// A stencil with an arrow up: the way to the flight deck from ops.
function upFace(pen, w, h) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.yellow;
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.2);
  pen.lineTo(w * 0.2, h * 0.5);
  pen.lineTo(w * 0.04, h * 0.5);
  pen.fill();
  pen.fillRect(w * 0.1, h * 0.5, w * 0.04, h * 0.32);
  text(pen, 'FLIGHT DECK', w * 0.27, h * 0.5, { font: ink(h, 0.36, 700), color: '#E8ECEF', base: 'middle', track: '3px' });
}

// The plot's picture while the ship is on her berth, where the telescope sees only the dock's
// wall: the berth from over it, the ship in her clamps, the dock's traffic round her.
function berthFace(pen, w, h) {
  pen.fillStyle = '#05090D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#123540';
  pen.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y <= h; y += h / 9) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  const [cx, cy] = [w * 0.5, h * 0.55];
  rings(pen, cx, cy, h * 0.34, [[0.4, 0.75, INK.amber], [2.0, 0.55, '#E8F4F7'], [3.6, 0.85, '#E8F4F7'], [5.0, 0.4, LAMPS.green]]);
  pen.strokeStyle = INK.amber;
  pen.lineWidth = Math.max(2, h * 0.008);
  pen.strokeRect(cx - h * 0.06, cy - h * 0.12, h * 0.12, h * 0.24);
  pen.fillStyle = 'rgba(4, 8, 12, 0.75)';
  pen.fillRect(w * 0.05, h * 0.2, w * 0.3, h * 0.42);
  text(pen, 'BERTHED', w * 0.07, h * 0.26, { font: ink(h, 0.06), color: INK.amber, base: 'middle', track: '3px' });
  readout(pen, w * 0.07, h * 0.36, w * 0.24, h, [['CLAMPS', 'ON'], ['UMBILICAL', 'LIVE', LAMPS.green], ['TRAFFIC', '4'], ['REACTOR', 'IDLE']], 0.05);
}

///////////////
// Building
///////////////

// A crash couch for a station, its leg rest folded down out of the way: on its gimbal, the pedestal
// joined into the deck's heaps, and with `title`, its arm screens turned to whoever lies in it.
function couchAt(zone, mats, bins, live, { at, turn, recline, title = null, seed = 0, face = [0, 0.84, -0.3] }) {
  const couch = crashCouch(zone, mats, {
    at,
    turn,
    recline,
    bins,
    live,
    face,
    screens: title ? (arm, side) => sign(arm, 0.32, 0.21, couchFace(side < 0 ? title : 'VITALS', seed + side), { z: 0.0, ppm: 300, fog: false }) : null,
  });
  couch.legs.rotation.x = 1.0;
  return couch;
}

export function build({ zones }) {
  const mats = surfaces();
  const live = lamps();
  const beacon = basic(UNLIT.getStyle(), { fog: false });
  const own = { couches: {}, boxes: {}, lean: 0, straps: {}, sat: null, satAt: -Infinity, now: 0, burnAt: null, navLit: 0, pdc: { p: 1, count: 0, flight: false, running: false }, beacon };

  ///////////////
  // Ops
  ///////////////
  {
    const zone = zones.ops;
    const bins = { rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), bulkhead: bin(), amber: bin(), green: bin(), cyan: bin(), stencil: bin() };

    // The command console along the dorsal wall: three panels, the middle one square to the room,
    // the two either side turned in toward the command couch; each a desk with a hooded panel
    // leaning back on it and a row of lit keys on its lip.
    const segments = [
      { at: [0, OPS, 2.3], yaw: PI, wide: 1.4, draw: commandFace, name: null },
      { at: [-1.5, OPS, 2.22], yaw: PI - 0.3, wide: 1.32, draw: (pen, w, h) => navFace(pen, w, h, 0), name: 'nav' },
      { at: [1.5, OPS, 2.22], yaw: PI + 0.3, wide: 1.32, draw: threatFace, name: null },
    ];
    for (const s of segments) {
      const f = frame(s.at, s.yaw);
      piece(bins.dark, f, s.wide, 0.8, 0.46, 0, 0.4, 0);
      piece(bins.rib, f, s.wide + 0.04, 0.04, 0.5, 0, 0.82, 0);
      piece(bins.orange, f, s.wide, 0.03, 0.02, 0, 0.12, 0.235);
      const tilt = frame(f.at(0, 1.0, 0.0), s.yaw, -0.62);
      piece(bins.dark, tilt, s.wide - 0.04, 0.42, 0.06, 0, 0, -0.035);
      piece(bins.rib, tilt, s.wide - 0.02, 0.04, 0.12, 0, 0.23, -0.02);
      const face = sign(holder(zone, tilt), s.wide - 0.14, 0.36, s.draw, { z: 0.0, ppm: 300, fog: false });
      if (s.name === 'nav') {
        own.nav = face;
        hitBox(holder(zone, tilt), 'roci-nav', s.wide - 0.1, 0.42, 0.14, 0, 0, 0.04);
      }
      for (let k = 0; k < 9; k += 1) {
        const lit = ['amber', 'cyan', 'green'][Math.floor(hash(k + s.at[0] * 3) * 3)];
        piece(bins[hash(k * 2 + s.at[0]) > 0.45 ? lit : 'black'], f, 0.07, 0.02, 0.04, -s.wide / 2 + 0.15 + k * ((s.wide - 0.3) / 8), 0.85, 0.18);
      }
    }

    // Battle lamps high on the dorsal wall over the console, dark until the drive pushes.
    for (const x of [-1.25, 1.25]) {
      const z = wall(OPS + 2.4).zf - 0.08;
      cube(bins.rib, 0.2, 0.1, 0.12, x, OPS + 2.4, z);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), beacon);
      lens.position.set(x, OPS + 2.4, z - 0.07);
      zone.add(lens);
    }

    // The plot table in the middle of the deck: a pedestal, a top in its rim with a rail round it
    // to hold on by, and the display let into the top, leaning toward the ladder: the forward
    // telescope's picture (the drive's way in flight, the planet in orbit), the berth's plot over it
    // while she is docked, the marks drawn over both, and a sweep that crosses it.
    const [pw, ph] = PLOT_SIZE;
    const [tx, tz] = [(PT.x[0] + PT.x[1]) / 2, (PT.z[0] + PT.z[1]) / 2];
    const [tw, td] = [PT.x[1] - PT.x[0], PT.z[1] - PT.z[0]];
    cube(bins.dark, tw - 0.4, 0.72, td - 0.36, tx, OPS + 0.36, tz);
    cube(bins.black, tw - 0.3, 0.06, td - 0.26, tx, OPS + 0.03, tz);
    cube(bins.orange, tw - 0.38, 0.03, 0.012, tx, OPS + 0.12, tz - (td - 0.36) / 2 - 0.006);
    const top = frame([tx, PLOT[1], tz], PI, -(PI / 2 - PLOT_TILT));
    piece(bins.dark, top, tw, td / Math.cos(PLOT_TILT) * 0.9, 0.08, 0, 0, -0.045);
    piece(bins.rib, top, tw + 0.04, 0.05, 0.1, 0, (td / Math.cos(PLOT_TILT) * 0.9) / 2, -0.03);
    piece(bins.rib, top, tw + 0.04, 0.05, 0.1, 0, -(td / Math.cos(PLOT_TILT) * 0.9) / 2, -0.03);
    for (const dx of [-1, 1]) piece(bins.rib, top, 0.05, td / Math.cos(PLOT_TILT) * 0.9, 0.1, dx * (tw / 2), 0, -0.03);
    for (const dx of [-1, 1]) rod(bins.yellow, [tx + dx * (tw / 2 + 0.06), OPS + 0.8, PT.z[0] + 0.05], [tx + dx * (tw / 2 + 0.06), OPS + 0.8, PT.z[1] - 0.05], 0.02, 6);
    for (const dx of [-1, 1]) for (const z of [PT.z[0] + 0.05, PT.z[1] - 0.05]) rod(bins.yellow, [tx + dx * (tw / 2 + 0.06), OPS + 0.8, z], [tx + dx * (tw / 2 - 0.02), OPS + 0.8, z], 0.016, 5);
    const g = holder(zone, top);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), basic('#101418'));
    screen.position.z = 0.001;
    screen.name = 'roci-plot-screen';
    screen.userData.outside = 'screen';
    g.add(screen);
    own.berth = sign(g, pw, ph, berthFace, { z: 0.004, ppm: 300, fog: false });
    sign(g, pw, ph, plotMarks, { z: 0.007, ppm: 300, transparent: true, fog: false });
    const sweep = new THREE.Mesh(new THREE.PlaneGeometry(0.012, ph - 0.05), basic(LAMPS.cyan, { opacity: 0.45, additive: true, fog: false }));
    sweep.position.z = 0.01;
    g.add(sweep);
    own.sweep = sweep;
    hitBox(g, 'roci-plot', pw + 0.1, ph + 0.1, 0.2, 0, 0, 0.05);
    stencil(bins.stencil, 11, [tx, OPS + 0.48, PT.z[0] + 0.179], [0, 0, -1], [0, 1, 0], 0.62);

    // Holden's couch before the console, its arm screens round him; the gunner's facing the PDC
    // panel; Naomi's facing her desk.
    const [command, station, tactical] = LAYOUT.couches;
    own.couches.command = couchAt(zone, mats, bins, live, { at: [command.at[0], OPS, command.at[1]], turn: command.turn, recline: 0.32, title: 'COMMAND', seed: 1 });
    own.couches.station = couchAt(zone, mats, bins, live, { at: [station.at[0], OPS, station.at[1]], turn: station.turn, recline: 0.32, title: 'ENGINEERING', seed: 4 });
    own.couches.tactical = couchAt(zone, mats, bins, live, { at: [tactical.at[0], OPS, tactical.at[1]], turn: tactical.turn, recline: 0.32 });
    own.boxes.command = hitBox(zone, 'roci-couch-command', 0.8, 0.8, 1.0, command.at[0], OPS + 0.55, command.at[1] + 0.05);
    own.boxes.station = hitBox(zone, 'roci-couch-station', 1.0, 0.8, 0.8, station.at[0] - 0.05, OPS + 0.55, station.at[1]);

    // Naomi's station on the port wall: a desk before her couch, its keys and small displays on a
    // sloped face, the engineering board on the wall over it, and a rail along its edge.
    const sx = (ST.x[0] + ST.x[1]) / 2;
    const sz = (ST.z[0] + ST.z[1]) / 2;
    const sl = ST.z[1] - ST.z[0];
    const desk = frame([sx, OPS, sz], PI / 2);
    piece(bins.dark, desk, sl, 0.76, ST.x[1] - ST.x[0], 0, 0.38, 0);
    piece(bins.rib, desk, sl + 0.04, 0.04, ST.x[1] - ST.x[0] + 0.04, 0, 0.78, 0);
    const slope = frame(desk.at(0, 0.88, 0.04), PI / 2, -0.55);
    piece(bins.dark, slope, sl - 0.06, 0.3, 0.06, 0, 0, -0.035);
    sign(holder(zone, slope), sl - 0.12, 0.26, deskFace, { z: 0.0, ppm: 300, fog: false });
    const board = frame([wall(OPS + 1.6).hw * -1 + 0.1, OPS + 1.65, sz], PI / 2);
    piece(bins.rib, board, 1.62, 0.92, 0.06, 0, 0, -0.04);
    sign(holder(zone, board), 1.54, 0.84, stationFace, { z: 0.0, ppm: 260, fog: false });
    rod(bins.trim, desk.at(-sl / 2 + 0.05, 0.7, 0.23), desk.at(sl / 2 - 0.05, 0.7, 0.23), 0.022, 6);
    for (const k of [-1, 1]) rod(bins.trim, desk.at(k * (sl / 2 - 0.05), 0.7, 0.23), desk.at(k * (sl / 2 - 0.05), 0.7, 0.15), 0.02, 5);

    // The PDC panel on the starboard wall, its frame lamp round it, the gunner's desk under it with
    // two grips, and the turrets' fire keys.
    const pdc = frame(PDC, -PI / 2);
    const back = wall(PDC[1]).hw - PDC[0];
    piece(bins.rib, pdc, PDC_SIZE[0] + 0.14, PDC_SIZE[1] + 0.14, back, 0, 0, -back / 2 - 0.01);
    const lampHeap = bin();
    for (const dy of [-1, 1]) piece(lampHeap, pdc, PDC_SIZE[0] + 0.06, 0.025, 0.02, 0, dy * (PDC_SIZE[1] / 2 + 0.03), 0.005);
    for (const dx of [-1, 1]) piece(lampHeap, pdc, 0.025, PDC_SIZE[1] + 0.06, 0.02, dx * (PDC_SIZE[0] / 2 + 0.03), 0, 0.005);
    own.pdcLamp = mesh(zone, lampHeap, basic(LAMPS.green, { fog: false }), 'roci-pdc-lamp');
    own.pdcFace = sign(holder(zone, pdc), PDC_SIZE[0], PDC_SIZE[1], (pen, w, h) => pdcFace(pen, w, h), { z: 0.004, ppm: 320, fog: false });
    hitBox(holder(zone, pdc), 'roci-pdc-panel', PDC_SIZE[0] + 0.1, PDC_SIZE[1] + 0.1, 0.16, 0, 0, 0.04);
    const shelfDeep = wall(OPS + 0.9).hw - 2.86;
    piece(bins.dark, pdc, 1.0, 0.76, shelfDeep, 0, -(PDC[1] - OPS) + 0.38, 0.06 - shelfDeep / 2 + (PDC[0] - 2.86));
    piece(bins.rib, pdc, 1.04, 0.04, shelfDeep + 0.04, 0, -(PDC[1] - OPS) + 0.78, 0.06 - shelfDeep / 2 + (PDC[0] - 2.86));
    for (const dx of [-0.3, 0.3]) {
      piece(bins.black, pdc, 0.07, 0.16, 0.07, dx, -(PDC[1] - OPS) + 0.88, 0.02);
      piece(bins.trim, pdc, 0.03, 0.03, 0.05, dx, -(PDC[1] - OPS) + 0.94, 0.05);
    }
    for (let k = 0; k < 6; k += 1) piece(bins[k === 4 ? 'amber' : 'green'], pdc, 0.06, 0.02, 0.04, -0.15 + k * 0.06, -(PDC[1] - OPS) + 0.81, 0.0);

    // Grab bars by the console's ends, and the stencil over the ladder up to the flight deck.
    for (const x of [-2.15, 2.15]) rod(bins.orange, [x, OPS + 1.5, 2.5], [x, OPS + 2.1, 2.5], 0.022, 5);
    sign(zone, 0.7, 0.2, upFace, { x: LAYOUT.ladder.x, y: OPS + 2.55, z: wall(OPS + 2.5).zb + 0.03, ppm: 260, fog: false });

    meshes(zone, bins, { ...mats, amber: live.amber, green: live.green, cyan: live.cyan }, 'ops-fit');
  }

  ///////////////
  // The cockpit
  ///////////////
  {
    const zone = zones.cockpit;
    const bins = { rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), caution: bin(), amber: bin(), green: bin() };

    // The wing displays on arms off the dash's pods, either side of the couch and turned to the
    // pilot: the tactical plot to the right with its sweep, life support to the left, dim.
    const eye = HELM.eye;
    for (const side of [-1, 1]) {
      const at = [side * 1.08, FL + 1.0, D.z[0] + 0.02];
      const f = frame(at, toward(at, eye), -0.18);
      piece(bins.dark, f, 0.5, 0.36, 0.05, 0, 0, -0.03);
      rod(bins.rib, f.at(0, -0.12, -0.06), [side * 1.05, FL + 0.7, D.z[0] + 0.3], 0.03, 6);
      const g = holder(zone, f);
      sign(g, 0.46, 0.32, side < 0 ? tacticalFace : lifeFace, { z: 0.0, ppm: 340, fog: false });
      if (side < 0) {
        const hub = new THREE.Group();
        hub.position.set(0, -0.32 * 0.08 + 0.32 * (0.5 - 0.58), 0.003);
        g.add(hub);
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.004), basic('#9FF0FF', { fog: false }));
        line.position.x = 0.05;
        hub.add(line);
        own.tactical = hub;
      }
    }

    // The wrap-around displays high on arms dropped from the ceiling, either side of the pilot's
    // head: weapons to the right, comms to the left with its lamp. The arms come down from over
    // them, so nothing crosses the co-pilot's line to the display wall.
    for (const side of [-1, 1]) {
      const at = [side * 0.92, FL + 1.9, 0.86];
      const f = frame(at, toward(at, eye), 0.28);
      piece(bins.dark, f, 0.46, 0.33, 0.05, 0, 0, -0.03);
      const knuckle = f.at(0, 0.12, -0.08);
      rod(bins.rib, f.at(0, 0.02, -0.06), knuckle, 0.03, 6);
      rod(bins.rib, knuckle, [knuckle[0], TOP, knuckle[2]], 0.03, 6);
      cube(bins.rib, 0.14, 0.04, 0.14, knuckle[0], TOP - 0.02, knuckle[2]);
      const g = holder(zone, f);
      sign(g, 0.42, 0.29, side < 0 ? weaponsFace : commsFace, { z: 0.0, ppm: 340, fog: false });
      if (side > 0) {
        own.commsLamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.01), live.amber);
        own.commsLamp.position.set(0.16, 0.11, 0.006);
        g.add(own.commsLamp);
        hitBox(g, 'roci-comms', 0.5, 0.38, 0.14, 0, 0, 0.04);
      }
    }

    // The co-pilot's couch on its plinth behind Alex's and above it, a handhold up its side and
    // caution stripes along its edge, the couch's arm screens round its occupant.
    const plinth = [CO.at[0], FL, CO.at[1]];
    cube(bins.dark, 0.9, CO.plinth, 1.1, plinth[0], FL + CO.plinth / 2, plinth[2]);
    cube(bins.rib, 0.94, 0.03, 1.14, plinth[0], FL + CO.plinth, plinth[2]);
    quad(bins.caution, [[plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47], [plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47]], [0, 1, 0], [[0, 0], [3.6, 0], [3.6, 1], [0, 1]]);
    for (const dz of [-0.3, 0.3]) cube(bins.steel, 0.02, 0.06, 0.24, plinth[0] - 0.46, FL + 0.2 + (dz + 0.3) * 0.4, plinth[2] + dz);
    own.couches.copilot = couchAt(zone, mats, bins, live, { at: [plinth[0], FL + CO.plinth, plinth[2]], turn: CO_TURN, recline: 0.32, title: 'CO-PILOT', seed: 7 });
    own.boxes.copilot = hitBox(zone, 'roci-couch-copilot', 0.8, 0.8, 1.0, plinth[0], FL + CO.plinth + 0.55, plinth[2] + 0.1);

    // The hatch's lid, swung up on its hinge at the well's keel edge and standing against the
    // back wall, with its hand wheel and its striped edge.
    const [lx0, lx1] = W.x;
    const lid = frame([(lx0 + lx1) / 2, FL, W.z[0] - 0.04], 0);
    const tall = W.z[1] - W.z[0];
    piece(bins.rib, lid, lx1 - lx0, tall, 0.06, 0, tall / 2, 0);
    for (const dx of [-1, 1]) piece(bins.caution, lid, 0.06, tall - 0.04, 0.004, dx * ((lx1 - lx0) / 2 - 0.04), tall / 2, 0.032);
    const hub = lid.at(0, tall * 0.55, 0.05);
    const spokes = 8;
    const ringAt = (k) => add3(hub, [Math.cos((k / spokes) * TAU), Math.sin((k / spokes) * TAU), 0], 0.17);
    for (let k = 0; k < spokes; k += 1) rod(bins.steel, ringAt(k), ringAt(k + 1), 0.016, 5);
    for (const k of [0, 2, 4, 6]) rod(bins.steel, hub, ringAt(k), 0.012, 4);
    for (const dx of [-0.35, 0.35]) cube(bins.dark, 0.1, 0.06, 0.08, (lx0 + lx1) / 2 + dx, FL + 0.03, W.z[0] - 0.02);

    // The FLIGHT DECK placard on the port wall, and a grab bar under the ceiling over the hatch.
    const port = wall(FL + 1.85);
    sign(zone, 0.95, 0.42, (pen, w, h) => placard(pen, w, h, 'FLIGHT DECK', 'ECF 270  ·  ROCINANTE'), { x: -port.hw + 0.05, y: FL + 1.85, z: -0.95, ry: PI / 2, ppm: 300, fog: false });
    rod(bins.orange, [-0.6, TOP, -1.8], [-0.6, TOP - 0.16, -1.8], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -1.8], [-0.6, TOP - 0.16, -0.5], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -0.5], [-0.6, TOP, -0.5], 0.022, 6);

    // A battle lamp over the display wall, dark until the drive pushes.
    const lampAt = onFace(0, TOP - 0.18, -0.08);
    cube(bins.rib, 0.3, 0.08, 0.1, lampAt[0], lampAt[1] + 0.02, lampAt[2] - 0.05);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.03), beacon);
    lens.position.set(lampAt[0], lampAt[1] - 0.03, lampAt[2] - 0.1);
    zone.add(lens);

    meshes(zone, bins, { ...mats, caution: live.caution, amber: live.amber, green: live.green }, 'cockpit-fit');
  }
  return own;
}

///////////////
// Moving parts
///////////////

// Redraw a sign's canvas with `draw`.
function redraw(sign, draw) {
  const map = sign?.material?.map;
  if (!map?.image?.getContext) return;
  draw(map.image.getContext('2d'), map.image.width, map.image.height);
  map.needsUpdate = true;
}

const sitIn = (key) => (p, own) => {
  if (!own) return;
  own.sat = key;
  own.satAt = own.now;
};

export const controls = [
  {
    id: 'ops-couch',
    part: 'roci-couch-command',
    kind: 'seat',
    act: 'sit',
    label: 'Command couch: strap in',
    seconds: 0.6,
    seat: { eye: COMMAND.eye, look: COMMAND.look, stand: COMMAND.stand },
    move: sitIn('command'),
  },
  {
    id: 'ops-station',
    part: 'roci-couch-station',
    kind: 'seat',
    act: 'sit',
    label: "Naomi's couch: strap in at engineering",
    seconds: 0.6,
    seat: { eye: STATION.eye, look: STATION.look, stand: STATION.stand },
    move: sitIn('station'),
  },
  {
    id: 'ops-pdc',
    part: 'roci-pdc-panel',
    kind: 'screen',
    label: 'PDC panel: run the point defence',
    seconds: 4,
    move: (p, own, state = {}) => {
      if (!own?.pdc) return;
      own.pdc.p = p;
      own.pdc.count = state.count ?? own.pdc.count;
      own.pdc.running = p < 1;
      redraw(own.pdcFace, (pen, w, h) => pdcFace(pen, w, h, own.pdc));
      own.pdcLamp?.material.color.copy(state.on ? AMBER : GREEN);
    },
  },
  {
    id: 'ops-plot',
    part: 'roci-plot',
    kind: 'screen',
    act: 'sessions',
    label: 'Plot table: every session',
  },
  {
    id: 'ops-home',
    part: 'roci-nav',
    kind: 'screen',
    act: 'home',
    label: 'Nav: plot the burn home',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p >= 1 && !own.navLit) {
        own.navLit = 1;
        redraw(own.nav, (pen, w, h) => navFace(pen, w, h, 1));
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
    seat: { eye: COPILOT.eye, look: CO_LOOK, stand: COPILOT.stand },
    move: sitIn('copilot'),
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

// The empty couches lean back on their gimbals as the drive spools and through the burn, swing
// through the flip and settle in orbit; their gel gives under the push and their juice lamps go
// amber; the straps of the couch the owner lies in come across, and that couch is put out of the
// pointer's reach. The battle lamps light while the drive pushes. The plot's sweep and the tactical
// wing's go round, the plot shows the berth while she is docked, comms' lamp blinks, and the panels
// show what the ship is doing.
export function idle(t, own, drive = {}) {
  if (!own?.couches) return;
  const dt = Math.min(0.1, Math.max(0, t - own.now));
  own.now = t;
  const phase = drive.phase ?? 'docked';
  if (phase === 'jump' && own.burnAt === null) own.burnAt = t;
  if (phase !== 'jump') own.burnAt = null;
  const p = own.burnAt === null ? 0 : clamp((t - own.burnAt) / BURN);
  const now = phase === 'jump' ? stage(p) : STILL;
  const braced = phase === 'lift' || phase === 'jump';
  own.lean += ((braced ? 1 : 0) - own.lean) * Math.min(1, dt * 1.6);
  if (own.sat && !drive.seated && t - own.satAt > 0.8) own.sat = null;
  const swing = 0.35 * Math.sin(now.flip);
  const shudder = (0.02 * now.kick + 0.006 * now.push) * Math.sin(t * 41);
  const blink = now.push > 0.2 && Math.floor(t * 4) % 2 === 1;
  for (const [key, couch] of Object.entries(own.couches)) {
    const strap = own.straps[key] ?? 0;
    own.straps[key] = strap + ((own.sat === key ? 1 : 0) - strap) * Math.min(1, dt * 5);
    buckle(couch, own.straps[key]);
    couch.cradle.rotation.x = (own.sat === key ? 0 : -0.21 * own.lean - swing) + shudder;
    couch.pad.scale.y = 1 - 0.3 * now.push;
    couch.juice.material.color.copy(braced ? AMBER : GREEN);
    couch.juice.visible = !blink;
  }
  for (const [key, box] of Object.entries(own.boxes ?? {})) box.visible = !(drive.seated && own.sat === key);
  own.beacon.color.copy(now.battle ? RED : UNLIT);
  if (now.battle) own.beacon.color.multiplyScalar(0.75 + 0.25 * Math.abs(Math.sin(t * 5)));
  if (own.sweep) own.sweep.position.x = (PLOT_SIZE[0] / 2 - 0.04) * (1 - 2 * ((t / 3.5) % 1));
  if (own.berth) own.berth.visible = phase === 'docked';
  if (own.tactical) own.tactical.rotation.z = -t * 1.4;
  if (own.commsLamp) own.commsLamp.visible = t % 1.6 < 0.8;
  const flight = phase !== 'docked';
  if (own.pdc && !own.pdc.running && own.pdc.flight !== flight) {
    own.pdc.flight = flight;
    redraw(own.pdcFace, (pen, w, h) => pdcFace(pen, w, h, own.pdc));
  }
  if (phase === 'docked' && own.navLit) {
    own.navLit = 0;
    redraw(own.nav, (pen, w, h) => navFace(pen, w, h, 0));
  }
}
