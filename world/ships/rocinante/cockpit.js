// Ops and the flight deck. The spine carries the shared floors, lights and transport.
// This part fits the wall stations, plot and couches onto those decks. The pilot's seat,
// throttle and return controls keep the same helm parts while the instrument wall and
// couch fittings follow frames 27 and 30–34 of the reference board.
import { THREE, basic, canvasTex, fitFont, sign, std, text } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS } from './plan.js';
import { DECKS, CEILING, LAYOUT, REBUILD_LAYOUT, FLIGHT_WELL, COMMAND, COPILOT, STATION, HELM, wall } from './plan.js';
import { surfaces, lamps, bin, block, cube, rod, pipe, quad, mesh, meshes, unit, hitBox, crashCouch, buckle, screenFrame, bars, placard, stencil, shell, handhold, grating, hash, FACE, SCREEN as INK, LAMPS, COLOURS } from './kit.js';
import { SECONDS as BURN, stage } from './burn.js';

export const AREAS = ALL.cockpit;
export const DOORWAYS = WAYS.cockpit;

const PI = Math.PI;
const TAU = PI * 2;
const OPS = DECKS.ops;
const FL = DECKS.cockpit;
const TOP = CEILING.cockpit;
const PLOT = LAYOUT.plot;
const PLOT_SIZE = [1.19, 0.65];
const PT = LAYOUT.plotTable;
const ST = LAYOUT.opsStation;
const PDC = LAYOUT.pdcPanel;
const PDC_SIZE = [1.0, 0.65];
const CO = LAYOUT.copilot;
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
const STILL = { push: 0, kick: 0, flip: 0 };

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
  bars(pen, x + w * 0.015, h * 0.4, w * 0.26, h * 0.46, [0.86, 0.72, 0.95, 0.5, 0.66], '#BB6B9B');
  x = col(2, 'COMMS');
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i === 2 ? INK.amber : '#A86095';
    pen.fillRect(x + w * 0.015, h * (0.42 + i * 0.09), w * (0.12 + hash(i + 31) * 0.14), h * 0.035);
  }
}

function stationGlass(draw, name) {
  return (pen, w, h) => {
    pen.fillStyle = '#0B1620';
    pen.fillRect(0, 0, w, h);
    pen.save();
    pen.scale(0.77, 1);
    draw(pen, w, h);
    pen.restore();
    const x = w * 0.77;
    const y = h * 0.12;
    pen.fillStyle = '#22283D';
    pen.fillRect(x, y + h * 0.115, w * 0.19, h * 0.62);
    fittedText(pen, name, w * 0.95, y, w * 0.16, h * 0.072, '#DC8AB8', 'right');
    for (let i = 0; i < 7; i += 1) {
      const row = y + h * (0.17 + i * 0.077);
      pen.fillStyle = i === 4 ? '#D2966F' : '#B3659C';
      pen.fillRect(x + w * 0.022, row, w * (0.065 + 0.086 * hash(i + 24)), h * 0.021);
      pen.fillStyle = '#5E779D';
      pen.fillRect(w * 0.941, row, w * 0.007, h * 0.028);
    }
  };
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
  pen.fillStyle = '#AB537E';
  pen.fillRect(w * 0.055, h * 0.215, w * 0.885, h * 0.011);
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
function plotMarks(pen, w, h, flight = false) {
  pen.clearRect(0, 0, w, h);
  const wash = pen.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, flight ? 'rgba(5,19,38,0.82)' : 'rgba(5,19,38,0.36)');
  wash.addColorStop(0.65, flight ? 'rgba(15,38,63,0.59)' : 'rgba(15,38,63,0.12)');
  wash.addColorStop(1, flight ? 'rgba(8,19,35,0.72)' : 'rgba(8,19,35,0.29)');
  pen.fillStyle = wash;
  pen.fillRect(0, 0, w, h);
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
  fittedText(pen, 'TACTICAL PLOT / FWD SCOPE', w * 0.075, h * 0.105, w * 0.37, h * 0.060);
  pen.lineWidth = Math.max(1.2, h * 0.006);
  for (const [cx, cy, rx, ry, turn, color] of [
    [0.52, 0.58, 0.31, 0.23, -0.15, 'rgba(108,218,248,0.83)'],
    [0.56, 0.48, 0.26, 0.31, 0.40, 'rgba(156,145,250,0.74)'],
    [0.60, 0.55, 0.16, 0.14, 0.25, 'rgba(107,211,235,0.73)'],
  ]) {
    pen.strokeStyle = color;
    pen.beginPath();
    pen.ellipse(w * cx, h * cy, w * rx, h * ry, turn, 0, TAU);
    pen.stroke();
  }
  for (const [x, y, color] of [[0.68, 0.43, '#DDF9FF'], [0.78, 0.64, '#B2AFFF'], [0.45, 0.65, '#91D9F0']]) {
    pen.fillStyle = color;
    pen.fillRect(w * x - 2, h * y - 2, 4, 4);
  }
  pen.strokeStyle = 'rgba(135,221,245,0.66)';
  for (let i = 0; i <= 10; i += 1) {
    const x = w * (0.25 + i * 0.05);
    pen.beginPath();
    pen.moveTo(x, h * 0.93);
    pen.lineTo(x, h * (i % 5 === 0 ? 0.88 : 0.905));
    pen.stroke();
  }
}

function lifeFace(pen, w, h) {
  instruments(pen, w, h, 'LIFE SUPPORT');
  readout(pen, w * 0.06, h * 0.38, w * 0.45, h, [
    ['OXYGEN', '20.8%'], ['PRESSURE', '101 KPA'], ['SCRUBBERS', 'READY', LAMPS.green],
  ], 0.105);
  rings(pen, w * 0.76, h * 0.56, h * 0.29, [[1.1, 0.78, '#9CE1CD'], [4.2, 0.62, '#6FC4EE']]);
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
  fittedText(pen, 'FLIGHT DECK', w * 0.27, h * 0.5, w * 0.65, h * 0.36, '#E8ECEF');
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
function couchAt(zone, mats, bins, live, { at, turn, recline, title = null, seed = 0, face = [0, 0.84, -0.3], secondary = false }) {
  const couch = crashCouch(zone, mats, {
    at,
    turn,
    recline,
    bins,
    live,
    face,
    screens: title ? (arm, side) => sign(arm, 0.32, 0.21, couchFace(side < 0 ? title : 'VITALS', seed + side), { z: 0.0, ppm: 300, fog: false }) : null,
  });
  refitCouch(couch, mats, false, secondary);
  couch.legs.rotation.x = 1.0;
  return couch;
}

// A skin over rings of points, each point with its normal and its place on the map, one ring to the
// next; its triangles are turned to face the way their normals do.
function skin(into, rings, closed = true) {
  for (let i = 1; i < rings.length; i += 1) {
    const [a, b] = [rings[i - 1], rings[i]];
    for (let k = 0; k < (closed ? a.length : a.length - 1); k += 1) {
      const next = (k + 1) % a.length;
      for (const three of [[a[k], b[k], b[next]], [a[k], b[next], a[next]]]) {
        const [p, q, r] = three.map((corner) => corner.p);
        const [e, g] = [add3(q, p, -1), add3(r, p, -1)];
        const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
        if (Math.hypot(...n) < 1e-10) continue;
        const lean = three.reduce((sum, corner) => sum + n[0] * corner.n[0] + n[1] * corner.n[1] + n[2] * corner.n[2], 0);
        for (const corner of lean < 0 ? [three[0], three[2], three[1]] : three) {
          into.position.push(...corner.p);
          into.normal.push(...corner.n);
          into.uv.push(...corner.uv);
        }
      }
    }
  }
}

// An outline [x, y] with each corner turned over `reach` metres either side of it (never past the
// middle of a side) in `steps` steps: its points, each with the way out of the shape there. An
// open one keeps its two ends where they are.
function eased(outline, reach, steps = 2, open = false) {
  const count = outline.length;
  const area = outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % count][1] - y * outline[(i + 1) % count][0], 0);
  const hand = Math.sign(area) || 1;
  const points = [];
  outline.forEach((corner, i) => {
    const way = (from, to) => {
      const [x, y] = [to[0] - from[0], to[1] - from[1]];
      const long = Math.hypot(x, y);
      return { x: x / long, y: y / long, long };
    };
    const [first, last] = [open && i === 0, open && i === count - 1];
    const on = way(corner, outline[(i + 1) % count]);
    const back = way(outline[(i + count - 1) % count], corner);
    const add = (x, y, dx, dy) => {
      const long = Math.hypot(dx, dy) || 1;
      points.push({ x, y, nx: (dy / long) * hand, ny: (-dx / long) * hand });
    };
    if (first || last) {
      const only = first ? on : back;
      add(...corner, only.x, only.y);
      return;
    }
    if (back.x * on.x + back.y * on.y > 0.9999) {
      add(...corner, on.x, on.y);
      return;
    }
    const cut = Math.min(reach, back.long * 0.45, on.long * 0.45);
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      const [u, v] = [(1 - t) ** 2, t ** 2];
      add(corner[0] + cut * (v * on.x - u * back.x), corner[1] + cut * (v * on.y - u * back.y),
        (1 - t) * back.x + t * on.x, (1 - t) * back.y + t * on.y);
    }
  });
  return points;
}

// Armoured frames, console shells and cushions: an outline raised from `back` to `front`, its
// corners turned and its rim rolled over into its face. With `puff`, its whole face is crowned, as
// a stuffed cushion's is, up to the same height; with `closed`, its back is there to be seen too.
function bevel(into, f, outline, back, front, rim = 0.02, puff = false, closed = puff) {
  const width = Math.max(...outline.map(([x]) => Math.abs(x)));
  const height = Math.max(...outline.map(([, y]) => Math.abs(y)));
  const small = Math.min(width, height);
  const points = eased(outline, puff ? 0.05 : Math.min(0.04, small * 0.3), small > 0.12 ? 2 : 1);
  const ring = (s, z, slope) => points.map(({ x, y, nx, ny }) => {
    // The skin's normal where the outline is drawn in to `s` and rises by `slope` as it goes.
    const run = Math.max(0.001, x * nx + y * ny);
    const long = Math.hypot(run, slope);
    const [out, up] = slope < 0 ? [0, -1] : Number.isFinite(slope) ? [slope / long, run / long] : [1, 0];
    // A map runs on down the sides at the size it has over the face.
    const down = slope < 0 ? 0 : front - z;
    return {
      p: f.at(x * s, y * s, z),
      n: [0, 1, 2].map((d) => (nx * f.u[d] + ny * f.v[d]) * out + f.w[d] * up),
      uv: [0.5 + (x * s + nx * down) / (2 * width), 0.5 + (y * s + ny * down) / (2 * height)],
    };
  });
  const rise = puff ? Math.min((front - back) * 0.75, rim * 1.9) : rim;
  const roll = closed ? Math.min(0.02, (front - back - rise) * 0.8) : 0;
  const rings = [ring(1, back + roll, Infinity), ring(1, front - rise, Infinity)];
  if (closed) rings.unshift(ring(0, back, -1), ring(0.93, back, -1));
  if (puff) {
    for (const s of [0.975, 0.91, 0.78, 0.5, 0]) {
      const left = Math.sqrt(1 - s ** 5);
      rings.push(ring(s, front - rise * (1 - left), (rise * 2.5 * s ** 4) / left));
    }
  } else {
    const steps = rim > 0.018 ? 3 : 2;
    for (let i = 1; i <= steps; i += 1) {
      const a = (i / steps) * (PI / 2);
      rings.push(ring(0.93 + 0.07 * Math.cos(a), front - rim + rim * Math.sin(a), i === steps ? 0 : rim / (0.07 * Math.tan(a))));
    }
    rings.push(ring(0, front, 0));
  }
  skin(into, rings);
}

// A lamp's cover, `w` by `h` about [x, y] of frame f, its corners turned and its face domed over
// from `back` to `front`.
const lampGlass = (into, f, w, h, x, y, back, front) =>
  bevel(into, frame(f.at(x, y, 0), f.yaw, f.tilt), octagon(w, h, Math.min(w, h) * 0.3), back, front, (front - back) * 0.7);

// A moulding run along an outline in one piece, `wide` across it and `deep` through it about
// `z`: its edges rounded, its corners turned, no joint anywhere. An `open` one stops at its ends.
function band(into, f, outline, wide, deep, z = 0, open = false) {
  const [w, d] = [wide / 2, deep / 2];
  const r = Math.min(0.022, w * 0.7, d * 0.7);
  const steps = r > 0.008 ? 2 : 1;
  const section = [];
  for (const [i, [sx, sz]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let k = 0; k <= steps; k += 1) {
      const a = (i + k / steps) * (PI / 2);
      section.push([sx * (w - r) + Math.cos(a) * r, sz * (d - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  }
  const points = eased(outline, Math.max(0.03, wide * 0.42), wide > 0.03 ? 3 : 2, open);
  const rings = points.map(({ x, y, nx, ny }, i) => section.map(([across, up, na, nu], k) => ({
    p: f.at(x + nx * across, y + ny * across, z + up),
    n: [0, 1, 2].map((c) => (nx * f.u[c] + ny * f.v[c]) * na + f.w[c] * nu),
    uv: [i / points.length, k / section.length],
  })));
  skin(into, open ? rings : [...rings, rings[0]]);
}

// A console body or a desk top: a box as piece() lays it, its edges rolled to `radius`.
function slab(into, f, w, h, d, x, y, z, radius = 0.03, steps = 2) {
  const made = roundedBox(w, h, d, radius, steps);
  const at = made.attributes.position.array;
  const n = made.attributes.normal.array;
  const origin = f.at(0, 0, 0);
  for (let i = 0; i < at.length; i += 3) {
    into.position.push(...f.at(x + at[i], y + at[i + 1], z + at[i + 2]));
    into.normal.push(...add3(f.at(n[i], n[i + 1], n[i + 2]), origin, -1));
    into.uv.push(at[i] / w + 0.5, at[i + 1] / h + 0.5);
  }
  made.dispose();
}

function octagon(w, h, corner) {
  const [x, y] = [w / 2, h / 2];
  return [[-x + corner, -y], [x - corner, -y], [x, -y + corner], [x, y - corner],
    [x - corner, y], [-x + corner, y], [-x, y - corner], [-x, -y + corner]];
}

function edge(into, f, a, b, wide, deep, z = 0) {
  const u = unit(add3(f.at(...b, z), f.at(...a, z), -1));
  const v = new THREE.Vector3(...f.w).cross(new THREE.Vector3(...u)).toArray();
  const mid = f.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  block(into, mid, [u, v, f.w], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + wide * 0.12, wide / 2, deep / 2]);
}

function fittedText(pen, words, x, y, fit, size, color = '#CBEEFF', align = 'left') {
  const font = fitFont(pen, words, fit, Math.max(8, Math.round(size)), FACE, 700, 0.6);
  text(pen, words, x, y, { font, color, align, base: 'middle', track: '0.6px' });
}

function buildPlot(zone, bins, mats, own) {
  const [x, y, z] = PLOT;
  const [width, depth] = [PT.x[1] - PT.x[0] + 0.07, PT.z[1] - PT.z[0] + 0.02];
  const head = frame(PLOT, PI, -PI / 2 + 0.035);
  const [pw, ph] = PLOT_SIZE;
  bevel(bins.steel, head, octagon(width, depth, 0.11), -0.185, -0.024, 0.024);
  bevel(bins.dark, head, octagon(width - 0.07, depth - 0.07, 0.10), -0.06, 0.005, 0.022);
  const rim = octagon(width - 0.068, depth - 0.064, 0.10);
  band(bins.wornRed, head, rim, 0.079, 0.064, 0.011);
  for (let i = 0; i < rim.length; i += 1) {
    const a = rim[i];
    const b = rim[(i + 1) % rim.length];
    const seam = a.map((value, d) => value * 0.32 + b[d] * 0.68);
    const inner = [seam[0] * 0.92, seam[1] * 0.86];
    edge(bins.dark, head, seam, inner, 0.009, 0.015, 0.046);
  }
  cube(bins.dark, 0.88, 0.052, 0.56, x, OPS + 0.026, z);
  slab(bins.bulkhead, frame([x, (y + OPS - 0.08) / 2, z]), 0.72, y - OPS - 0.14, 0.45, 0, 0, 0, 0.035);
  bevel(bins.rib, frame([x, OPS + 0.45, z - 0.241], PI), octagon(0.71, 0.67, 0.058), -0.027, 0.028, 0.012);
  bevel(bins.dark, frame([x, OPS + 0.40, z - 0.269], PI), octagon(0.48, 0.40, 0.034), -0.006, 0.019, 0.008);
  const hatch = frame([x, OPS + 0.48, z - 0.291], PI);
  sign(holder(zone, hatch), 0.29, 0.09, (pen, w, h) => placard(pen, w, h, 'PLOT BUS', 'OPTICAL LINK'), { ppm: 410, fog: false });
  for (const side of [-1, 1]) {
    cube(bins.steel, 0.048, 0.58, 0.055, x + side * 0.30, OPS + 0.40, z - 0.22);
    cube(bins.trim, 0.03, 0.21, 0.012, x + side * 0.27, OPS + 0.29, z - 0.26);
    piece(bins.strip, head, 0.44, 0.018, 0.016, side * 0.31, -depth / 2 + 0.005, -0.103);
    for (let i = 0; i < 7; i += 1) piece(bins.black, head, 0.008, 0.012, 0.037, side * (0.12 + i * 0.067), -depth / 2 + 0.003, -0.146);
    for (const t of [-0.22, 0.22]) {
      piece(bins.steel, head, 0.04, 0.045, 0.096, side * 0.71, t, -0.036);
      piece(bins.black, head, 0.016, 0.017, 0.009, side * 0.71, t, 0.017);
    }
    handhold(bins.bareMetal, head.at(side * (width / 2 - 0.015), -0.18, -0.11),
      head.at(side * (width / 2 - 0.015), 0.18, -0.11), head.u.map((v) => v * side), 0.055);
  }
  for (let i = 0; i < 8; i += 1) {
    const at = -0.48 + i * 0.138;
    piece(bins.black, head, 0.047, 0.024, 0.014, at, depth / 2 - 0.065, 0.023);
    piece(i === 4 ? bins.amber : bins.cyan, head, 0.023, 0.010, 0.008, at, depth / 2 - 0.065, 0.033);
  }

  const top = holder(zone, head);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), basic('#101418'));
  screen.name = 'roci-plot-screen';
  screen.userData.outside = 'screen';
  screen.position.z = 0.009;
  top.add(screen);
  own.berth = sign(top, pw, ph, berthFace, { z: 0.012, ppm: 420, fog: false });
  own.plotMarks = sign(top, pw, ph, plotMarks, { z: 0.015, ppm: 420, transparent: true, fog: false });
  own.plotInFlight = false;
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(0.008, ph - 0.06), basic(LAMPS.cyan, { opacity: 0.24, additive: true, fog: false }));
  sweep.position.z = 0.017;
  top.add(sweep);
  own.sweep = sweep;
  hitBox(top, 'roci-plot', pw + 0.10, ph + 0.10, 0.15, 0, 0, 0.055);

  const projection = new THREE.Group();
  projection.name = 'roci-plot-projection';
  projection.position.set(x, y + 0.55, z + 0.10);
  zone.add(projection);
  const constellations = bin();
  for (const [rx, ry, yaw] of [[0.58, 0.45, -0.24], [0.42, 0.33, 0.40], [0.26, 0.21, -0.38]]) {
    const points = Array.from({ length: 73 }, (_, i) => {
      const a = i * TAU / 72;
      return [rx * Math.cos(a) * Math.cos(yaw), ry * Math.sin(a), rx * Math.cos(a) * Math.sin(yaw)];
    });
    pipe(constellations, points, 0.0025, 3);
  }
  mesh(projection, constellations, basic('#75B0EB', { fog: false, opacity: 0.48, additive: true }));
  const bodies = new THREE.SphereGeometry(1, 28, 16);
  for (const [dx, dy, dz, size, color] of [[0.04, 0.02, 0, 0.065, '#8793B6'], [-0.34, 0.20, 0.105, 0.027, '#95CAA9'], [0.32, -0.21, 0.13, 0.018, '#CFB063']]) {
    const material = std(color, { emissive: color, ei: 0.16, rough: 0.95, flat: false });
    material.transparent = true;
    material.opacity = 0.63;
    material.depthWrite = false;
    const planet = new THREE.Mesh(bodies, material);
    planet.scale.setScalar(size);
    planet.position.set(dx, dy, dz);
    projection.add(planet);
  }
}

function frostedFace(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, w, h);
  light.addColorStop(0, '#F0F9FF');
  light.addColorStop(0.54, '#AFC6D6');
  light.addColorStop(1, '#E1F6FF');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(w * 0.045, h * 0.016, w * 0.91, h * 0.968);
  pen.clip();
  pen.filter = `blur(${Math.max(3, w * 0.09)}px)`;
  pen.fillStyle = 'rgba(65,88,108,0.38)';
  pen.fillRect(w * 0.31, h * 0.19, w * 0.45, h * 0.12);
  pen.fillRect(w * 0.15, h * 0.42, w * 0.24, h * 0.23);
  pen.fillRect(w * 0.58, h * 0.64, w * 0.43, h * 0.18);
  pen.fillStyle = 'rgba(253,252,247,0.69)';
  pen.fillRect(w * 0.12, h * 0.03, w * 0.30, h * 0.53);
  pen.fillRect(w * 0.63, h * 0.36, w * 0.38, h * 0.19);
  pen.restore();
  // The lamp behind it falls off toward the frame.
  for (const [x0, y0, x1, y1] of [[0, 0, w * 0.3, 0], [w, 0, w * 0.7, 0], [0, 0, 0, h * 0.12], [0, h, 0, h * 0.88]]) {
    const fall = pen.createLinearGradient(x0, y0, x1, y1);
    fall.addColorStop(0, 'rgba(38,58,76,0.62)');
    fall.addColorStop(0.45, 'rgba(38,58,76,0.20)');
    fall.addColorStop(1, 'rgba(38,58,76,0)');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  }
  pen.strokeStyle = '#748C9D';
  pen.lineWidth = w * 0.024;
  pen.strokeRect(w * 0.035, h * 0.014, w * 0.93, h * 0.972);
}

// The glass behind the honeycombs: brightest over its lamp, falling off to its edges.
function diffuser() {
  const glass = basic('#64CCE8', { fog: false });
  glass.map = canvasTex(128, 128, (pen, w, h) => {
    const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.56);
    light.addColorStop(0, '#FFFFFF');
    light.addColorStop(0.45, '#D2D2D2');
    light.addColorStop(1, '#6A6A6A');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  return glass;
}

function honeycomb(into, f, polygon) {
  const low = Math.min(...polygon.map(([, y]) => y));
  const high = Math.max(...polygon.map(([, y]) => y));
  const wide = Math.max(...polygon.map(([x]) => Math.abs(x)));
  const radius = 0.065;
  const inset = ([x, y]) => polygon.every(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0.015;
  });
  for (let y = low + radius, row = 0; y < high; y += radius * 1.5, row += 1) {
    for (let x = -wide + (row % 2) * radius * 0.87; x < wide; x += radius * Math.sqrt(3)) {
      if (!inset([x, y])) continue;
      const point = (i, r) => f.at(x + Math.cos(PI / 6 + i * TAU / 6) * r, y + Math.sin(PI / 6 + i * TAU / 6) * r, 0.020);
      for (let i = 0; i < 3; i += 1) {
        quad(into, [point(i, radius), point(i + 1, radius), point(i + 1, radius * 0.83), point(i, radius * 0.83)], f.w);
      }
    }
  }
}

function fitOpsWalls(zone, bins, mats, battleLens) {
  const lattice = bin();
  const diffusers = bin();
  for (const side of [-1, 1]) {
    const s = side * -PI / 2;
    const x = side * (wall(OPS + 1.8).hw - 0.045);
    const meshY = OPS + 1.95;
    const slope = -0.48;
    const upper = frame([x - side * 0.24, OPS + 1.96, 0], s, slope);
    const apron = octagon(3.72, 1.87, 0.23);
    bevel(bins.paintedFrame, upper, apron, -0.22, -0.008, 0.036);
    band(bins.bareMetal, upper, apron, 0.070, 0.044, 0.004);
    const vent = frame([x + side * 0.06, OPS + 0.58, -0.48], s, -0.29);
    const grille = octagon(1.15, 0.38, 0.11);
    bevel(bins.rib, vent, grille, -0.08, 0.02, 0.022);
    const pane = frame(vent.at(0, 0, 0.022), s, -0.29);
    bevel(diffusers, pane, octagon(1.07, 0.29, 0.09), -0.015, 0.014, 0.010);
    honeycomb(lattice, pane, octagon(1.01, 0.25, 0.075));
    const diamond = [[0, -0.64], [0.69, 0], [0, 0.64], [-0.69, 0]];
    const triangle = [[-0.28, -0.23], [0.28, -0.23], [0.02, 0.31]];
    for (const [z, y, shape] of [[-0.46, meshY, diamond], [-1.35, meshY - 0.34, triangle]]) {
      const f = frame([x - side * 0.19, y, z], s, slope);
      bevel(bins.rib, f, shape, -0.17, 0.018, 0.047);
      band(bins.steel, f, shape, 0.055, 0.20, 0.109);
      const pane = frame(f.at(0, 0, 0.042), s, slope);
      bevel(diffusers, pane, shape.map(([px, py]) => [px * 0.88, py * 0.88]), -0.022, 0.002, 0.014);
      honeycomb(lattice, pane, shape.map(([px, py]) => [px * 0.91, py * 0.91]));
    }
    for (let i = 0; i < 3; i += 1) {
      const f = frame([x - side * 0.24, OPS + 1.96, 0.60 + i * 0.40], s, slope);
      bevel(bins.rib, f, octagon(0.41, 1.13, 0.055), -0.23, 0.043, 0.023);
      sign(holder(zone, f), 0.34, 1.02, frostedFace, { z: 0.049, ppm: 230, fog: false });
      band(bins.steel, f, octagon(0.352, 1.032, 0.02), 0.022, 0.024, 0.048);
      handhold(bins.steel, f.at(0, -0.34, 0.049), f.at(0, 0.37, 0.049), f.w, 0.07);
      for (const y of [-0.48, 0.48]) for (const u of [-0.14, 0.14]) piece(bins.steel, f, 0.019, 0.021, 0.014, u, y, 0.059);
    }
    const label = frame([x - side * 0.046, OPS + 2.64, 0.58], s, 0.091);
    sign(holder(zone, label), 0.50, 0.182, (pen, w, h) => placard(pen, w, h, side < 0 ? 'FV-386' : 'DL-880', 'X  //  OPS'), { ppm: 315, fog: false });
    for (const z of [-1.38, 0.65]) {
      const cx = side * 1.34;
      cube(bins.rib, 0.11, 0.042, 1.78, cx, OPS + 0.019, z);
      cube(bins.cyan, 0.069, 0.021, 1.72, cx, OPS + 0.048, z);
    }
    const cx = side * 1.94;
    grating(bins, OPS, [cx - 0.39, cx + 0.39, -1.85, -0.64]);
    grating(bins, OPS, [cx - 0.39, cx + 0.39, -0.56, 0.65]);

    const top = frame([x - side * 0.18, OPS + 2.73, -0.38], s, 0.68);
    bevel(bins.rib, top, octagon(0.76, 0.27, 0.075), -0.06, 0.026, 0.032);
    lampGlass(bins.dark, top, 0.65, 0.14, 0, 0, 0.020, 0.042);
    lampGlass(bins.strip, top, 0.58, 0.108, 0, 0, 0.041, 0.0495);
  }
  mesh(zone, diffusers, battleLens, 'roci-ops-mesh-diffusers');
  mesh(zone, lattice, mats.paintedFrame, 'roci-ops-metal-lattice');
  sign(zone, 0.51, 0.09, (pen, w, h) => {
    pen.fillStyle = '#43352A';
    pen.fillRect(0, 0, w, h);
    fittedText(pen, 'CAUTION EDGE', w / 2, h / 2, w * 0.9, h * 0.55, '#FFD55B', 'center');
  }, { x: LAYOUT.ladder.x, y: OPS + 0.013, z: W.z[1] + 0.055, rx: -PI / 2, ppm: 340, fog: false });
}

const BANK_BLUE = '#6BBDEB';
const BANK_VIOLET = '#B38BF0';

function instruments(pen, w, h, name) {
  const bg = pen.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#111F36');
  bg.addColorStop(1, '#061122');
  pen.fillStyle = bg;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#25435A';
  pen.lineWidth = 1.2;
  pen.strokeRect(w * 0.024, h * 0.035, w * 0.952, h * 0.930);
  fittedText(pen, name, w * 0.051, h * 0.095, w * 0.64, h * 0.058);
  fittedText(pen, 'MCRN / F05', w * 0.949, h * 0.095, w * 0.24, h * 0.045, BANK_BLUE, 'right');
}

function lineOnGlass(pen, points, color, width = 1) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.stroke();
}

function corvetteWire(pen, x, y, w, h) {
  const stations = [[0.10, 0.02], [0.16, 0.17], [0.23, 0.32], [0.32, 0.39],
    [0.43, 0.39], [0.47, 0.27], [0.67, 0.27], [0.73, 0.35], [0.90, 0.35],
    [0.94, 0.27], [0.98, 0.32]];
  pen.beginPath();
  const half = stations.map(([t, r]) => [x - r * w, y + t * h]);
  half.forEach(([px, py], i) => i ? pen.lineTo(px, py) : pen.moveTo(px, py));
  for (const [px, py] of half.toReversed()) pen.lineTo(2 * x - px, py);
  pen.closePath();
  const body = pen.createLinearGradient(x - w * 0.4, 0, x + w * 0.4, 0);
  body.addColorStop(0, 'rgba(98,174,245,0.39)');
  body.addColorStop(0.44, 'rgba(183,231,255,0.93)');
  body.addColorStop(1, 'rgba(83,151,227,0.37)');
  pen.fillStyle = body;
  pen.fill();
  pen.strokeStyle = '#A9E2FF';
  pen.lineWidth = 1.3;
  pen.stroke();
  for (const [py, r] of stations) {
    lineOnGlass(pen, [[x - r * w, y + py * h], [x, y + (py + 0.013) * h], [x + r * w, y + py * h]], '#B6EAFF', 1);
  }
  for (const k of [-0.74, -0.33, 0.33, 0.74]) {
    lineOnGlass(pen, stations.map(([py, r]) => [x + k * w * r, y + py * h]), '#70BBEB', 0.9);
  }
  for (const k of [-0.11, 0, 0.10]) lineOnGlass(pen, [[x + k * w, y + h * Math.abs(k)], [x + k * w, y + h * 0.30]], '#C8F1FF', 1.1);
}

function attitudeFace(pen, w, h) {
  instruments(pen, w, h, 'ATTITUDE');
  for (let row = 0; row < 38; row += 1) {
    for (let col = 0; col < 22; col += 1) {
      pen.fillStyle = '#284762';
      pen.fillRect(w * (0.056 + col * 0.042), h * (0.13 + row * 0.014), w * 0.007, w * 0.007);
    }
  }
  const [x, y, r] = [w * 0.5, h * 0.36, w * 0.416];
  pen.strokeStyle = BANK_BLUE;
  pen.lineWidth = 1.4;
  pen.beginPath();
  pen.ellipse(x, y, r, h * 0.204, 0, 0, TAU);
  pen.stroke();
  pen.strokeStyle = BANK_VIOLET;
  pen.beginPath();
  pen.ellipse(x, y, r * 1.035, h * 0.039, -0.037, 0, TAU);
  pen.stroke();
  lineOnGlass(pen, [[x, h * 0.13], [x, h * 0.61]], '#789EC1');
  for (const y of [h * 0.205, h * 0.515]) lineOnGlass(pen, [[w * 0.18, y], [w * 0.82, y]], BANK_VIOLET, 1.6);
  corvetteWire(pen, x, h * 0.175, w * 0.31, h * 0.37);
  fittedText(pen, 'THRUSTER READINESS', w * 0.053, h * 0.635, w * 0.89, h * 0.029);
  lineOnGlass(pen, [[w * 0.052, h * 0.659], [w * 0.947, h * 0.659]], BANK_BLUE, 1.2);
  for (let i = 0; i < 10; i += 1) {
    const at = h * (0.68 + i * 0.024);
    fittedText(pen, 'THR–' + String(i + 1).padStart(2, '0'), w * 0.057, at, w * 0.28, h * 0.019, '#9CB9D0');
    pen.fillStyle = i === 8 ? BANK_VIOLET : BANK_BLUE;
    pen.fillRect(w * 0.34, at - h * 0.004, w * (0.07 + hash(i + 3) * 0.13), h * 0.009);
  }
  pen.strokeStyle = '#315778';
  pen.strokeRect(w * 0.63, h * 0.68, w * 0.27, h * 0.25);
  corvetteWire(pen, w * 0.765, h * 0.688, w * 0.25, h * 0.22);
}

function cameraFace(mode) {
  return (pen, w, h) => {
    const overview = mode === 'overview';
    const live = mode === 'forward';
    instruments(pen, w, h, overview ? 'SYSTEM OPS' : 'EXT. HULL CAM');
    const count = overview || live ? 1 : 3;
    const width = (w * (overview ? 0.75 : 0.898)) / count;
    for (let i = 0; i < count; i += 1) {
      const x = w * 0.049 + i * width;
      pen.clearRect(x, h * 0.177, width - 2, h * 0.48);
      pen.strokeStyle = '#81C7F1';
      pen.lineWidth = 1;
      pen.strokeRect(x, h * 0.177, width - 2, h * 0.48);
      fittedText(pen, count === 1 ? (overview ? 'SITE FEED' : 'LIVE FEED') : ['PORT', 'NADIR', 'STBD'][i], x + width * 0.047, h * 0.225, width * 0.84, h * 0.042);
    }
    if (overview) {
      pen.lineWidth = Math.max(1, w * 0.003);
      pen.strokeStyle = '#15232E';
      pen.strokeRect(w * 0.208, h * 0.248, w * 0.384, h * 0.294);
      pen.strokeStyle = '#B4E8FF';
      pen.strokeRect(w * 0.21, h * 0.25, w * 0.38, h * 0.29);
      fittedText(pen, 'ZOOM 5X', w * 0.067, h * 0.62, w * 0.25, h * 0.045);
      for (let i = 0; i < 3; i += 1) {
        const x = w * (0.056 + i * 0.298);
        pen.clearRect(x, h * 0.73, w * 0.27, h * 0.18);
        pen.strokeStyle = '#6BABC8';
        pen.strokeRect(x, h * 0.73, w * 0.27, h * 0.18);
      }
      for (let i = 0; i < 4; i += 1) {
        fittedText(pen, ['EXT. HULL CAM', '22 MHz', 'AUTO GAIN', 'LANDING'][i], w * 0.93, h * (0.25 + i * 0.09), w * 0.115, h * 0.048, BANK_BLUE, 'right');
      }
    } else {
      for (let i = 0; i < 13; i += 1) {
        pen.fillStyle = i % 3 === 0 ? '#A3E8FC' : '#367D9D';
        pen.fillRect(w * (0.051 + i * 0.070), h * 0.70, w * 0.055, h * (i % 3 ? 0.027 : 0.044));
      }
      readout(pen, w * 0.05, h * 0.80, w * 0.89, h, [['FRAME SYNC', '30 HZ'], ['GUIDANCE LINK', 'READY', BANK_BLUE]], 0.048);
    }
  };
}

function landingFace(pen, w, h) {
  instruments(pen, w, h, 'LANDING APPROACH');
  const [cx, cy] = [w * 0.35, h * 0.50];
  pen.strokeStyle = '#3F709D';
  for (let r = 0.13; r <= 0.38; r += 0.08) {
    pen.beginPath();
    pen.ellipse(cx, cy, w * r * 0.77, h * r, 0, 0, TAU);
    pen.stroke();
  }
  for (const angle of [0.35, 2.48, 4.79]) {
    pen.fillStyle = 'rgba(151,102,239,0.45)';
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.ellipse(cx, cy, w * 0.268, h * 0.314, 0, angle, angle + 0.48);
    pen.closePath();
    pen.fill();
  }
  lineOnGlass(pen, [[w * 0.075, cy], [w * 0.60, cy]], '#9CDAF3');
  lineOnGlass(pen, [[cx, h * 0.16], [cx, h * 0.84]], '#9CDAF3');
  pen.strokeStyle = '#487B9F';
  pen.strokeRect(w * 0.655, h * 0.18, w * 0.276, h * 0.63);
  for (let i = 0; i < 6; i += 1) {
    pen.beginPath();
    pen.ellipse(w * 0.78, h * 0.50, w * (0.024 + i * 0.014), h * (0.088 + i * 0.034), 0.38, 0, TAU);
    pen.stroke();
  }
  fittedText(pen, 'DESCENT VECTOR LOCKED', w * 0.05, h * 0.879, w * 0.58, h * 0.059);
  fittedText(pen, 'ALT 000.8', w * 0.94, h * 0.879, w * 0.27, h * 0.054, BANK_BLUE, 'right');
}

function touchFace(pen, w, h) {
  instruments(pen, w, h, 'FLIGHT CONTROL');
  lineOnGlass(pen, [[w * 0.17, h * 0.32], [w * 0.09, h * 0.54], [w * 0.23, h * 0.84], [w * 0.44, h * 0.89]], '#699DC3', 1.6);
  lineOnGlass(pen, [[w * 0.83, h * 0.32], [w * 0.91, h * 0.54], [w * 0.77, h * 0.84], [w * 0.56, h * 0.89]], '#699DC3', 1.6);
  corvetteWire(pen, w * 0.52, h * 0.26, w * 0.17, h * 0.51);
  fittedText(pen, 'VECTOR', w * 0.145, h * 0.22, w * 0.22, h * 0.057, BANK_BLUE);
  fittedText(pen, 'ARMED', w * 0.85, h * 0.22, w * 0.22, h * 0.057, '#84E9AE', 'right');
  for (const x of [0.23, 0.43, 0.57, 0.77]) {
    pen.fillStyle = x < 0.5 ? '#427FBA' : '#78CAA2';
    pen.fillRect(w * x - 2, h * 0.86, w * 0.028, h * 0.018);
  }
}

function curvedGlass(panel, bulge) {
  const w = panel.geometry.parameters.width;
  const h = panel.geometry.parameters.height;
  const bent = new THREE.PlaneGeometry(w, h, 16, 1);
  const pos = bent.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, bulge * (2 * pos.getX(i) / w) ** 2);
  bent.computeVertexNormals();
  panel.geometry.dispose();
  panel.geometry = bent;
}

function glassPanel(zone, bins, f, name, width, height, draw, ppm = 500) {
  bevel(bins.rib, f, octagon(width + 0.07, height + 0.063, 0.051), -0.098, 0.001, 0.025);
  bevel(bins.black, f, octagon(width + 0.032, height + 0.029, 0.027), -0.011, 0.010, 0.011);
  for (const u of [-1, 1]) for (const v of [-1, 1]) {
    piece(bins.bareMetal, f, 0.009, 0.009, 0.006, u * (width / 2 + 0.024), v * (height / 2 - 0.04), 0.014);
  }
  const g = holder(zone, f);
  g.name = name;
  return { g, glass: sign(g, width, height, draw, { z: 0.016, ppm, fog: false }) };
}

function cameraPanel(zone, bins, f, name, width, height, mode) {
  const { g, glass } = glassPanel(zone, bins, f, name, width, height, cameraFace(mode));
  glass.material.transparent = true;
  glass.material.depthWrite = false;
  const cameras = ['port', 'nadir', 'starboard'];
  const tiles = mode === 'overview'
    ? [['landing', 0.049, 0.177, 0.75, 0.48], ...cameras.map((view, i) => [view, 0.056 + i * 0.298, 0.73, 0.27, 0.18])]
    : cameras.map((view, i) => [view, 0.049 + i * 0.898 / 3, 0.177, 0.898 / 3, 0.48]);
  for (const [name, left, top, wide, high] of tiles) {
    const view = new THREE.Mesh(new THREE.PlaneGeometry(width * wide, height * high), basic('#101C29', { fog: false }));
    view.position.set(width * (left + wide / 2 - 0.5), height * (0.5 - top - high / 2), 0.013);
    view.userData.outside = 'screen';
    view.userData.view = name;
    g.add(view);
  }
}

function flightArch(bins, f, width, high, light, detail = false) {
  const opening = octagon(width, high, 0.46);
  // The frame, its rib and its gasket each run round in one piece; the detailed one stands open at
  // the deck.
  const run = detail ? [...opening.slice(1), opening[0]] : opening;
  band(bins.paintedFrame, f, run, 0.22, 0.20, -0.064, detail);
  band(bins.rib, f, run, 0.13, 0.067, 0.050, detail);
  band(bins.black, f, [...opening.slice(1), opening[0]], 0.065, 0.024, 0.087, true);
  if (!detail) band(light, f, opening.slice(3, 7), 0.022, 0.011, 0.103, true);
  for (let i = 0; i < opening.length; i += 1) {
    if (detail && i === 0) continue;
    const a = opening[i];
    const b = opening[(i + 1) % opening.length];
    const scale = (point, t) => point.map((value, d) => value * (1 - t) + b[d] * t);
    if (detail && i !== 0 && i !== 4) {
      for (const start of [0.19, 0.66]) edge(light, f, scale(a, start), scale(a, start + 0.16), 0.048, 0.014, 0.103);
    }
    for (const point of [scale(a, 0.11), scale(a, 0.89)]) piece(bins.steel, f, 0.018, 0.018, 0.01, ...point, 0.093);
  }
}

function fitCockpitBank(zone, helm, bins, mats) {
  const y = FL + 1.86;
  const tilt = Math.atan(SLOPE_K);
  const wallPlate = bin();
  shell(wallPlate, FL, TOP, { inset: -0.08, skip: [0, 1, 2, 3, 4, 5, 6] });
  mesh(zone, wallPlate, mats.lining, 'roci-flight-dorsal-lining');
  const bank = frame([0, y, face(y).z + 0.16], PI, tilt);
  const [width, height] = REBUILD_LAYOUT.cockpit.bank;
  bevel(bins.servicePanel, bank, octagon(width + 0.19, height + 0.13, 0.14), -0.11, -0.092, 0.014);
  flightArch(bins, frame(bank.at(0, 0.07, -0.04), PI, tilt), width + 0.47, height + 0.43, bins.cyan);
  const [outerX, screenWidth, screenHeight, row] = [0.841, 0.962, 0.510, 0.302];
  cameraPanel(zone, bins, frame(bank.at(-outerX, row, 0), PI, tilt), 'roci-landing-cams', screenWidth, screenHeight, 'tiles');
  const forward = glassPanel(zone, bins, frame(bank.at(outerX, row, 0), PI, tilt), 'roci-forward-cam', screenWidth, screenHeight, cameraFace('forward'));
  forward.glass.material.transparent = true;
  forward.glass.material.depthWrite = false;
  glassPanel(zone, bins, frame(bank.at(-outerX, -row, 0), PI, tilt), 'roci-landing-approach', screenWidth, screenHeight, landingFace);
  cameraPanel(zone, bins, frame(bank.at(outerX, -row, 0), PI, tilt), 'roci-hullcam', screenWidth, screenHeight, 'overview');
  glassPanel(zone, bins, frame(bank.at(0, 0, 0.021), PI, tilt), 'roci-attitude', 0.568, 1.38, attitudeFace, 700);

  const scope = zone.getObjectByName('roci-scope');
  const oldDash = scope.parent;
  forward.g.add(scope);
  scope.geometry.dispose();
  scope.geometry = new THREE.PlaneGeometry(screenWidth * 0.925, screenHeight * 0.49);
  scope.position.set(-screenWidth * 0.002, screenHeight * 0.083, 0.014);
  const bracket = helm.signs.bracket;
  forward.g.add(bracket);
  bracket.position.set(0, screenHeight * 0.082, 0.018);
  bracket.scale.setScalar(0.56);

  const lower = frame(bank.at(0, -0.955, 0.165), PI, -0.21);
  bevel(bins.servicePanel, lower, octagon(0.80, 0.58, 0.13), -0.184, 0.005, 0.032);
  const status = holder(zone, lower);
  sign(status, 0.49, 0.14, (pen, w, h) => {
    instruments(pen, w, h, 'THRUSTER BUS');
    for (let row = 0; row < 4; row += 1) for (let k = 0; k < 13; k += 1) {
      pen.fillStyle = (row + k) % 7 ? '#589EBA' : '#86EAB1';
      pen.fillRect(w * (0.08 + k * 0.067), h * (0.28 + row * 0.14), w * 0.055, h * 0.079);
    }
  }, { y: 0.108, z: 0.013, ppm: 600, fog: false });
  status.add(helm.nav);
  helm.nav.position.set(0, -0.096, 0.013);
  helm.nav.scale.set(0.80, 0.49, 1);
  const navHit = oldDash.children.find((child) => child.name === 'roci-nav-cockpit');
  status.add(navHit);
  navHit.position.set(0, -0.096, 0.070);
  navHit.scale.set(0.53, 0.19, 0.10);

  const pedestal = frame([0, FL + 0.38, 1.94], PI);
  bevel(bins.rib, pedestal, octagon(0.75, 0.74, 0.10), -0.16, 0.23, 0.057);
  bevel(bins.dark, pedestal, octagon(0.52, 0.44, 0.047), 0.23, 0.25, 0.011);
  for (const side of [-1, 1]) {
    const kiosk = frame([side * 1.05, FL + 0.43, 1.68], PI + side * 0.16);
    bevel(bins.rib, kiosk, octagon(0.96, 0.82, 0.11), -0.20, 0.16, 0.048);
    bevel(bins.servicePanel, kiosk, octagon(0.78, 0.52, 0.068), 0.15, 0.18, 0.014);
    for (let i = 0; i < 6; i += 1) piece(bins.black, kiosk, 0.48, 0.014, 0.013, 0, -0.14 + 0.038 * i, 0.187);
    const controls = frame(kiosk.at(0, 0.45, 0.05), kiosk.yaw, -1.17);
    glassPanel(zone, bins, controls, side < 0 ? 'roci-helm-life-support' : 'roci-helm-weapons', 0.64, 0.22, side < 0 ? lifeFace : weaponsFace, 560);
    for (let i = 0; i < 7; i += 1) {
      const x = (i - 3) * 0.083;
      piece(bins.black, controls, 0.052, 0.031, 0.019, x, -0.158, 0.02);
      piece(i === 5 ? bins.amber : bins.cyan, controls, 0.020, 0.009, 0.007, x, -0.158, 0.033);
    }
  }
  const survey = frame([-0.93, FL + 1.04, 1.54], PI - 0.28, -0.13);
  cameraPanel(zone, bins, survey, 'roci-survey-monitor', 0.75, 0.45, 'overview');
  pipe(bins.bareMetal, [survey.at(-0.33, 0.126, -0.06), [-0.50, FL + 1.165, 1.66],
    [-0.49, FL + 0.69, 1.76]], 0.022, 8);
  const gauge = holder(zone, frame([0, FL + 0.78, 1.59], PI, -0.9));
  gauge.add(helm.gauge, helm.juice);
  for (const child of oldDash.children) {
    child.geometry.dispose();
    if (child.material.map) {
      child.material.map.dispose();
      child.material.dispose();
    }
  }
  oldDash.removeFromParent();
}

// The crew couches' padding: the wall pads' colour, worn as hide. Made once for all of them.
let hide = null;
function couchHide(mats) {
  if (hide) return hide;
  hide = mats.pad.clone();
  hide.roughness = 0.82;
  return wear(hide, { ...hide.userData.wearWith, ship: 'rocinante', set: 'leather', setScale: 0.45, setStrength: [0.5, 3, 1.6], grime: 0.32, chips: 0 });
}

// The shell of Alex's couch, paler than the others: enamel like theirs, lit by the room alone.
function pilotShell(mats) {
  const made = mats.shell.clone();
  made.color.set('#8291A0');
  made.roughness = 0.6;
  return made;
}

function refitCouch(couch, mats, pilot, secondary = false) {
  const { back, cradle, pad, root } = couch;
  for (const group of [back, pad, cradle.children[0], couch.legs, ...couch.straps]) {
    for (const child of [...group.children]) {
      if (!child.isMesh) continue;
      if (child.material === mats.gel || child.material === mats.shell) {
        child.geometry.dispose();
        child.removeFromParent();
      }
      if (child.material === mats.harness) {
        child.material = mats.pad;
      }
    }
  }
  const shells = bin();
  const cushions = bin();
  const frames = bin();
  const bolts = bin();
  const frameBehind = frame([0, 0.47, -0.057], PI);
  const shape = [[-0.24, -0.48], [0.24, -0.48], [0.31, -0.37], [0.29, -0.21],
    [0.235, -0.05], [0.28, 0.09], [0.242, 0.265], [0.177, 0.32], [0.173, 0.487],
    [0.108, 0.544], [-0.108, 0.544], [-0.173, 0.487], [-0.177, 0.32],
    [-0.242, 0.265], [-0.28, 0.09], [-0.235, -0.05], [-0.29, -0.21], [-0.31, -0.37]];
  bevel(shells, frameBehind, shape, -0.067, pilot ? 0.128 : 0.093, 0.042, false, true);
  bevel(frames, frame([0, 0.43, pilot ? -0.181 : -0.147], PI), octagon(0.285, 0.53, 0.049), -0.014, 0.021, 0.012);
  bevel(bolts, frame([0, 0.52, pilot ? -0.206 : -0.173], PI), octagon(0.155, 0.105, 0.018), -0.005, 0.009, 0.006);
  for (let i = 0; i < 4; i += 1) cube(bolts, 0.15, 0.007, 0.007, 0, 0.32 + i * 0.027, pilot ? -0.205 : -0.171);
  const cushionsAt = [[0.19, 0.39, 0.256, 0.034], [0.47, 0.442, 0.274, 0.053], [0.771, 0.274, 0.315, 0.115]];
  for (const [y, wide, high, front] of cushionsAt) {
    bevel(cushions, frame([0, y, Math.max(front, 0.045)], 0), octagon(wide, high, 0.064), -0.047, 0.012, 0.031, true);
  }
  for (const s of [-1, 1]) {
    const metal = s * 0.27;
    pipe(frames, [[s * 0.23, 0.744, -0.10], [metal, 0.61, -0.19], [s * 0.22, 0.41, -0.21],
      [s * 0.16, 0.25, -0.22], [s * 0.215, 0.13, -0.16]], 0.019, 8);
    for (const y of [0.145, 0.68]) rod(bolts, [s * 0.235, y, -0.065], [s * 0.235, y, -0.148], 0.024, 8);
    const seam = frame([s * 0.115, 0.753, pilot ? -0.187 : -0.151], PI - s * 0.13);
    const channel = [[s * 0.012, -0.204], [s * 0.057, -0.067], [s * 0.038, 0.080], [0, 0.172]];
    for (let i = 1; i < channel.length; i += 1) edge(frames, seam, channel[i - 1], channel[i], 0.012, 0.004);
    for (const y of [-0.13, 0.025, 0.14]) piece(bolts, seam, 0.008, 0.008, 0.007, s * 0.015, y, 0.006);
    bevel(cushions, frame([s * 0.237, 0.30, 0.024], -s * 0.24), octagon(0.106, 0.51, 0.045), -0.053, 0.064, 0.029, true);
    bevel(cushions, frame([s * 0.153, 0.843, 0.071], -s * 0.4), octagon(0.093, 0.234, 0.042), -0.065, 0.057, 0.023, true);
  }
  const foam = pilot ? mats.gel : secondary ? mats.canvas : couchHide(mats);
  const shell = pilot ? pilotShell(mats) : (secondary ? mats.pressureShell : mats.shell);
  meshes(back, { shells, cushions, frames, bolts },
    { shells: shell, cushions: foam, frames: mats.dark, bolts: mats.steel }, 'couch-back');
  const seat = bin();
  bevel(seat, frame([0, 0.009, 0.108], 0, -PI / 2), octagon(0.55, 0.54, 0.082), -0.075, 0.041, 0.033, true);
  mesh(pad, seat, foam);
  const foot = bin();
  for (const n of [0.13, 0.42]) bevel(foot, frame([0, 0.015, n], 0, -PI / 2), octagon(0.51, 0.267, 0.055), -0.051, 0.029, 0.024, true);
  mesh(couch.legs, foot, foam);

  const mount = bin();
  const metal = bin();
  const cables = bin();
  const clips = bin();
  for (const side of [-1, 1]) {
    pipe(mount, [[side * 0.31, 0.06, 0.32], [side * 0.43, 0.24, 0.23], [side * 0.47, 0.61, 0.11],
      [side * 0.42, 0.73, -0.08], [side * 0.26, 0.42, -0.35], [side * 0.31, 0.09, -0.38]], 0.032, 6);
    rod(metal, [side * 0.29, 0.14, 0.27], [side * 0.45, 0.53, 0.14], 0.028, 8);
    rod(mount, [side * 0.43, 0.52, 0.15], [side * 0.47, 0.71, 0.085], 0.047, 8);
    rod(metal, [side * 0.39, 0.64, 0], [side * 0.51, 0.64, 0], 0.066, 12);
    rod(mount, [side * 0.51, 0.64, 0], [side * 0.522, 0.64, 0], 0.045, 10);
    pipe(cables, [[side * 0.29, 0.11, -0.34], [side * 0.43, 0.15, -0.24], [side * 0.47, 0.38, -0.19],
      [side * 0.49, 0.55, -0.055], [side * 0.34, 0.60, 0.13]], 0.013, 5);
    pipe(clips, [[side * 0.345, 0.09, 0.29], [side * 0.46, 0.28, 0.22], [side * 0.40, 0.46, 0.15]], 0.008, 5);
    cube(metal, 0.15, 0.055, 0.66, side * 0.28, 0.044, -0.03);
    for (const z of [-0.28, 0.20]) rod(mount, [side * 0.28, 0.073, z], [side * 0.28, 0.085, z], 0.028, 8);
  }
  meshes(root, { mount, metal, cables, clips }, { mount: mats.paintedFrame, metal: mats.steel, cables: mats.dark, clips: mats.wornRed }, 'couch-gimbal');
  const link = bin();
  for (const side of [-1, 1]) rod(link, [side * 0.26, -0.06, -0.13], [side * 0.47, 0.02, 0.05], 0.03, 8);
  mesh(cradle, link, mats.bareMetal);
}

function pilotControls(zone, helm, bins, mats, own) {
  const pilot = LAYOUT.pilot;
  const [x, z] = pilot.at;
  for (const side of [-1, 1]) {
    const px = x + side * 0.49;
    rod(bins.bareMetal, [px, FL + 0.08, z + 0.39], [px, FL + 0.81, z + 0.31], 0.035, 8);
    const arm = frame([px, FL + 0.79, z + 0.23], PI, -1.04);
    bevel(bins.rib, arm, octagon(0.16, 0.39, 0.038), -0.062, 0.016, 0.019);
    const glass = helm.couch.screens[side < 0 ? 0 : 1];
    const oldArm = glass.parent;
    holder(zone, arm).add(glass);
    glass.scale.set(0.39, 1.25, 1);
    glass.position.z = 0.025;
    const canvas = glass.material.map.image;
    canvas.width = 124;
    canvas.height = 260;
    redraw(glass, (pen, w, h) => {
      instruments(pen, w, h, side < 0 ? 'ATTITUDE' : 'RCS MASS');
      if (side < 0) rings(pen, w * 0.5, h * 0.45, w * 0.41);
      else bars(pen, w * 0.09, h * 0.29, w * 0.82, h * 0.58, [0.88, 0.71, 0.93], BANK_BLUE);
    });
    for (const child of oldArm.children) child.geometry.dispose();
    oldArm.removeFromParent();
    const joint = [px, FL + 0.82, z + 0.39];
    for (let n = 0; n < 3; n += 1) {
      const y = joint[1] + n * 0.023;
      rod(bins.black, [px, y, joint[2]], [px, y + 0.012, joint[2]], 0.056 - n * 0.008, 10);
    }
    rod(bins.steel, [px, FL + 0.87, z + 0.39], [px, FL + 1.04, z + 0.42], 0.022, 8);
    rod(bins.dark, [px, FL + 0.94, z + 0.405], [px, FL + 1.09, z + 0.43], 0.032, 8);
    rod(bins.rib, [px, FL + 1.09, z + 0.399], [px, FL + 1.089, z + 0.454], 0.036, 8);
    rod(bins.amber, [px, FL + 1.119, z + 0.421], [px, FL + 1.126, z + 0.421], 0.012, 8);
  }
  const touchAt = [x + 0.63, FL + 1.24, z + 0.63];
  const f = frame(touchAt, toward(touchAt, HELM.eye), -0.16);
  const [w, h] = REBUILD_LAYOUT.cockpit.touch;
  const g = holder(zone, f);
  g.name = 'roci-pilot-touch';
  const glass = sign(g, w, h, touchFace, { double: false, ppm: 650, fog: false });
  curvedGlass(glass, 0.047);
  own.touch = glass;
  hitBox(g, 'roci-touch-toggle', w, h, 0.075, 0, 0, 0.044);
  const housing = bin();
  const rear = bin();
  const rim = bin();
  const bend = (u) => 0.047 * (2 * u / w) ** 2;
  for (let i = 0; i < 16; i += 1) {
    const a = w * (i / 16 - 0.5);
    const b = w * ((i + 1) / 16 - 0.5);
    const outer = h / 2 + 0.009;
    quad(rear, [[a, -outer, bend(a) - 0.027], [b, -outer, bend(b) - 0.027], [b, outer, bend(b) - 0.027], [a, outer, bend(a) - 0.027]], [0, 0, -1]);
  }
  // Its casing and the bright bead round the glass, each in one piece and bent as the glass is.
  const along = Array.from({ length: 13 }, (_, i) => w * (i / 12 - 0.5));
  const around = [...along.map((a) => [a, -h / 2 - 0.001]), ...along.toReversed().map((a) => [a, h / 2 + 0.001])];
  for (const [into, wide, deep, z] of [[housing, 0.020, 0.040, -0.011], [rim, 0.010, 0.008, 0.009]]) {
    const from = into.position.length;
    band(into, frame([0, 0, 0]), around, wide, deep, z);
    for (let i = from; i < into.position.length; i += 3) into.position[i + 2] += bend(into.position[i]);
  }
  for (const side of [-1, 1]) {
    rod(rim, [side * 0.237, -0.138, bend(0.237) - 0.031], [side * 0.237, -0.138, bend(0.237) - 0.038], 0.008, 6);
    rod(rim, [side * 0.237, 0.138, bend(0.237) - 0.031], [side * 0.237, 0.138, bend(0.237) - 0.038], 0.008, 6);
  }
  cube(housing, 0.13, 0.13, 0.05, 0, 0, -0.049);
  cube(rim, 0.103, 0.095, 0.014, 0, 0, -0.079);
  cube(rim, 0.071, 0.008, 0.007, 0, -0.116, -0.035);
  meshes(g, { housing, rear, rim }, { housing: mats.paintedFrame, rear: mats.bulkhead, rim: mats.bareMetal }, 'pilot-touch');
  for (const [label, k] of [['PILOT / FLT', 0.155], ['MCRN / F05', -0.155]]) {
    sign(g, 0.143, 0.072, (pen, w, h) => {
      pen.fillStyle = '#24343C';
      pen.fillRect(0, 0, w, h);
      fittedText(pen, label, w / 2, h * 0.32, w * 0.9, h * 0.23, '#A7CEDB', 'center');
      pen.fillStyle = '#8DABB1';
      for (let i = 0; i < 6; i += 1) pen.fillRect(w * (0.12 + 0.127 * i), h * 0.70, w * 0.07, h * 0.065);
    }, { x: k, y: -0.092, z: bend(k) - 0.028, ry: PI + (k < 0 ? 0.15 : -0.15), ppm: 650, fog: false });
  }
  const lower = [x + 0.60, FL + 0.59, z + 0.33];
  const knuckle = f.at(0, -0.17, -0.081);
  pipe(bins.bareMetal, [lower, [lower[0] + 0.056, lower[1] + 0.28, lower[2] + 0.188], knuckle, f.at(0, 0, -0.073)], 0.024, 8);

  const pivot = helm.pivot;
  cube(bins.rib, 0.18, 0.15, 0.24, x - 0.62, FL + 0.74, z + 0.15);
  rod(bins.steel, [x - 0.62, FL + 0.12, z + 0.15], [x - 0.62, FL + 0.71, z + 0.15], 0.048, 10);
  rod(bins.rib, [x - 0.75, FL + 0.78, z + 0.15], [x - 0.50, FL + 0.78, z + 0.15], 0.052, 12);
  const lever = bin();
  rod(lever, [-0.074, 0.246, 0], [0.074, 0.246, 0], 0.039, 10);
  mesh(pivot, lever, mats.pad);
  const gripEnd = bin();
  for (const side of [-1, 1]) rod(gripEnd, [side * 0.065, 0.246, 0], [side * 0.081, 0.246, 0], 0.033, 10);
  mesh(pivot, gripEnd, mats.wornRed);
  const label = frame([x - 0.62, FL + 0.813, z + 0.238], PI, -0.88);
  sign(holder(zone, label), 0.143, 0.048, (pen, w, h) => {
    instruments(pen, w, h, '');
    fittedText(pen, 'THRUST', w * 0.5, h * 0.52, w * 0.92, h * 0.48, '#FCB158', 'center');
  }, { z: 0.027, ppm: 650, fog: false });
}

function fitFlightDeck(zone, helm, lights, bins, mats, live, own) {
  // The pilot controls, moving couch and flight feed are created by the helm piece. Refit their
  // visible housings here and let its existing idle loop continue driving those same objects.
  for (const child of [...zone.children]) {
    if (child.name === 'roci-window' || child.name.startsWith('roci-cockpit-helm-')) {
      child.geometry.dispose();
      child.removeFromParent();
    }
  }
  for (const overlay of helm.signs) {
    overlay.geometry.dispose();
    overlay.material.map.dispose();
    overlay.material.dispose();
    overlay.parent.removeFromParent();
  }
  helm.signs.length = 0;
  fitCockpitBank(zone, helm, bins, mats);
  refitCouch(helm.couch, mats, true);
  pilotControls(zone, helm, bins, mats, own);
  const overlay = sign(zone, 1.08, 0.53, (pen, w, h) => {
    const y = h * 0.48;
    pen.strokeStyle = 'rgba(91,188,244,0.44)';
    pen.lineWidth = 2.5;
    for (const r of [0.19, 0.34]) {
      pen.beginPath();
      pen.arc(w / 2, y, h * r, 0, TAU);
      pen.stroke();
    }
    for (const side of [-1, 1]) {
      const x = w / 2 + side * w * 0.14;
      lineOnGlass(pen, [[x, y], [x + side * w * 0.20, y]], 'rgba(88,189,238,0.56)', 2);
      for (let i = -3; i <= 3; i += 1) {
        const mark = y + i * h * 0.082;
        lineOnGlass(pen, [[x + side * w * 0.01, mark], [x + side * w * 0.045, mark]], 'rgba(121,222,250,0.40)', 1.8);
      }
    }
  }, { x: HELM.eye[0], y: HELM.eye[1] + 0.075, z: HELM.eye[2] + 0.68, ppm: 510, transparent: true, fog: false });
  overlay.name = 'roci-pilot-flight-projection';
  overlay.material.depthWrite = false;
  flightArch(bins, frame([0, FL + 1.49, -2.43]), 4.62, 2.71, bins.strip, true);
  flightArch(bins, frame([0, FL + 1.51, -2.23]), 4.54, 2.74, bins.strip, true);

  const rear = frame([0, FL + 2.18, -2.42]);
  glassPanel(zone, bins, rear, 'roci-aft-flight-station', 1.13, 0.57, landingFace);
  for (const side of [-1, 1]) {
    const f = frame([side * 1.60, FL + 1.45, -2.52]);
    bevel(bins.rib, f, octagon(0.39, 0.93, 0.084), -0.10, 0.022, 0.020);
    piece(bins.black, f, 0.14, 0.74, 0.045, 0, 0, 0.021);
    for (const y of [-0.27, 0, 0.27]) lampGlass(bins.strip, f, 0.079, 0.231, 0, y, 0.043, 0.057);
    for (let i = 0; i < 5; i += 1) piece(bins.steel, f, 0.045, 0.009, 0.012, 0.123, -0.25 + 0.11 * i, 0.044);

    const panel = frame([side * 2.17, FL + 1.588, 1.40], PI + side * 0.30, 0.15);
    const mirrored = (x, y) => [x * side, y];
    const outline = [mirrored(-0.49, -0.73), mirrored(0.30, -0.67), mirrored(0.47, -0.32),
      mirrored(0.40, 0.40), mirrored(0.17, 0.69), mirrored(-0.33, 0.55)];
    bevel(bins.servicePanel, panel, outline, -0.075, 0.014, 0.032);
    band(bins.black, panel, outline, 0.042, 0.024, 0.025);
    band(bins.rose, panel, outline, 0.012, 0.006, 0.041);
    const cover = frame(panel.at(-0.02, 0.04, 0.031), panel.yaw, panel.tilt);
    bevel(bins.paintedFrame, cover, octagon(0.53, 0.61, 0.085), -0.035, 0.018, 0.022);
    bevel(bins.servicePanel, cover, octagon(0.43, 0.49, 0.067), 0.014, 0.027, 0.012);
    for (const y of [-0.16, -0.10, -0.04]) piece(bins.black, cover, 0.32, 0.020, 0.012, 0.004, y, 0.035);
    sign(holder(zone, cover), 0.33, 0.105, (pen, w, h) => placard(pen, w, h, 'F05', 'AUX BUS'), { y: 0.116, z: 0.032, ppm: 410, fog: false });
  }

  const grille = frame([0.12, FL + 2.85, 0.41], 0, PI / 2 + 0.24);
  bevel(bins.rib, grille, octagon(1.22, 0.94, 0.13), -0.12, 0.06, 0.056);
  piece(bins.black, grille, 1.04, 0.78, 0.07, 0, 0, 0.059);
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) {
    lampGlass(bins.strip, grille, 0.215, 0.151, (c - 1.5) * 0.25, (r - 1.5) * 0.181, 0.092, 0.118);
  }
  for (const side of [-1, 1]) {
    const support = grille.at(side * 0.52, 0, -0.11);
    rod(bins.rib, support, [support[0], TOP - 0.04, support[2]], 0.042, 8);
  }

  const commsFrame = frame([1.41, FL + 1.24, 0.86], PI + 0.53, -0.28);
  const comms = glassPanel(zone, bins, commsFrame, 'roci-comms-console', 0.38, 0.27, commsFace);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.013, 0.008), live.amber);
  lamp.position.set(0.15, 0.092, 0.023);
  comms.g.add(lamp);
  own.commsLamp = lamp;
  hitBox(comms.g, 'roci-comms', 0.40, 0.28, 0.08, 0, 0, 0.041);
  pipe(bins.rib, [commsFrame.at(0, -0.102, -0.078), [1.58, FL + 0.94, 1.14], [1.42, FL + 0.82, 1.35]], 0.029, 8);
  if (lights) {
    const [aft, port, starboard, desk] = lights;
    aft.position.set(0, TOP - 0.39, -1.72);
    port.position.set(-1.6, FL + 2.43, 0.42);
    starboard.position.set(1.6, FL + 2.17, 0.05);
    desk.position.set(0, FL + 2.28, 1.42);
    for (const light of [aft, port, starboard]) {
      light.userData.rest.set('#98C9F4');
      light.userData.power *= 1.22;
    }
    desk.userData.rest.set('#7CAEE5');
    desk.userData.power = 4.7;
    desk.userData.spill = false;
  }
}

function fitOpsEquipment(zone, bins, liftLeaves) {
  for (const leaf of liftLeaves ?? []) {
    const side = leaf.userData.side;
    const painted = sign(leaf, 0.451, 2.203, (pen, w, h) => {
      pen.fillStyle = '#647782';
      pen.fillRect(0, 0, w, h);
      const run = (x, y) => [(side < 0 ? x : 1 - x) * w, y * h];
      const panel = (points, color) => {
        pen.fillStyle = color;
        pen.beginPath();
        points.forEach(([x, y], i) => i ? pen.lineTo(...run(x, y)) : pen.moveTo(...run(x, y)));
        pen.closePath();
        pen.fill();
      };
      for (const shape of [
        [[0.1, 0.035], [0.9, 0.035], [0.9, 0.33], [0.68, 0.41], [0.1, 0.23]],
        [[0.1, 0.30], [0.57, 0.47], [0.10, 0.50]],
        [[0.1, 0.57], [0.53, 0.56], [0.10, 0.72]],
        [[0.1, 0.80], [0.69, 0.59], [0.90, 0.65], [0.91, 0.96], [0.1, 0.96]],
      ]) panel(shape, '#182632');
      for (let i = 0; i < 7; i += 1) {
        const y = 0.055 + i * 0.031;
        panel([[0.79, y], [0.88, y + 0.008], [0.88, y + 0.024], [0.79, y + 0.014]], '#967238');
      }
      fittedText(pen, side < 0 ? '36-A' : 'A3', w * 0.36, h * 0.405, w * 0.46, h * 0.024, '#9CB7C7', 'center');
    }, { z: 0.024, ppm: 380, fog: false });
    // Paint on a steel door, lit by the deck's lamps.
    const paint = std('#FFFFFF', { rough: 0.62, metal: 0.25, flat: false });
    paint.map = painted.material.map;
    painted.material.dispose();
    painted.material = wear(paint, { ship: 'rocinante', room: 'room', ahead: 0, dirt: '#2A2622', scale: 1.3, grime: 0.3, chips: 0.002, relief: 0.2, mirror: 0.25, set: 'steel', setScale: 1.1, setStrength: [0.45, 1.1, 0.8] });
  }
  for (const [s, label] of [[-1, 'STATION A1'], [1, 'STATION A2']]) {
    const f = frame([s * (wall(OPS + 2.40).hw - 0.10), OPS + 2.41, 0.23], -s * PI / 2);
    bevel(bins.rib, f, octagon(0.62, 0.17, 0.04), -0.027, 0.013, 0.012);
    sign(holder(zone, f), 0.52, 0.105, (pen, w, h) => placard(pen, w, h, label, 'OPS'), { z: 0.019, ppm: 480, fog: false });
  }
  for (const [i, z] of [0.63, 0.12].entries()) {
    const x = 2.90;
    const y = OPS + 0.22;
    const f = frame([x, y, z], -PI / 2);
    bevel(bins.wornRed, f, octagon(0.475, 0.40, 0.051), -0.21, 0.17, 0.033);
    bevel(bins.rib, f, octagon(0.45, 0.34, 0.043), 0.16, 0.176, 0.011);
    for (const u of [-0.155, 0.155]) piece(bins.steel, f, 0.038, 0.074, 0.015, u, 0.088, 0.182);
    for (const u of [-0.188, -0.07, 0.065, 0.182]) {
      for (const slope of [-1, 1]) edge(bins.harness, f, [u - slope * 0.05, -0.176], [u + slope * 0.05, 0.177], 0.014, 0.010, 0.192);
    }
    sign(holder(zone, f), 0.12, 0.050, (pen, w, h) => placard(pen, w, h, `OP-0${i + 1}`), { z: 0.195, ppm: 520, fog: false });
  }
  const { x, rungs } = FLIGHT_WELL.ladder;
  for (const side of [-1, 1]) {
    const rail = x + side * 0.267;
    cube(bins.bareMetal, 0.058, FL - OPS, 0.062, rail, (OPS + FL) / 2, rungs + 0.038);
    cube(bins.paintedFrame, 0.021, FL - OPS - 0.12, 0.007, rail + side * 0.006, (OPS + FL) / 2, rungs + 0.071);
    for (const y of [OPS + 0.22, OPS + 1.34, OPS + 2.46, FL - 0.19]) {
      cube(bins.steel, 0.079, 0.069, 0.068, rail, y, rungs + 0.045);
      cube(bins.black, 0.021, 0.024, 0.016, rail, y, rungs + 0.087);
    }
    const guard = LAYOUT.ladder.x + side * 0.55;
    pipe(bins.bareMetal, [[guard, OPS, W.z[0] + 0.12], [guard, OPS + 0.93, W.z[0] + 0.12],
      [guard, OPS + 1.0, W.z[0] + 0.20], [guard, OPS + 1.0, W.z[1] - 0.29],
      [guard, OPS + 0.93, W.z[1] - 0.20], [guard, OPS, W.z[1] - 0.20]], 0.028, 7);
    const wellWall = side < 0 ? W.x[0] : W.x[1];
    cube(bins.rib, 0.037, 0.07, 0.71, wellWall - side * 0.012, OPS - 0.18, -1.62);
    cube(bins.strip, 0.016, 0.032, 0.62, wellWall - side * 0.037, OPS - 0.18, -1.62);
  }
  for (let y = OPS + 0.3; y < FL - 0.05; y += 0.33) {
    cube(bins.bareMetal, 0.509, 0.043, 0.094, x, y + 0.013, rungs + 0.058);
    for (const dx of [-0.16, -0.08, 0, 0.08, 0.16]) cube(bins.dark, 0.021, 0.003, 0.044, x + dx, y + 0.031, rungs + 0.065);
  }
  rod(bins.bareMetal, [W.x[0] - 0.05, OPS + 1, W.z[0] + 0.20], [W.x[1] + 0.05, OPS + 1, W.z[0] + 0.20], 0.028, 7);
  const sill = frame([x, FL - 0.40, FLIGHT_WELL.z[1] + 0.038]);
  piece(bins.rib, sill, 1.84, 0.22, 0.18, 0, 0, 0);
  piece(bins.bareMetal, sill, 1.70, 0.047, 0.02, 0, -0.074, 0.092);
  for (const side of [-1, 1]) {
    const cx = side * 0.64;
    piece(bins.black, sill, 0.41, 0.083, 0.017, cx, 0.018, 0.093);
    for (let i = 0; i < 7; i += 1) piece(bins.steel, sill, 0.01, 0.060, 0.01, cx + (i - 3) * 0.048, 0.018, 0.105);
  }
  sign(holder(zone, sill), 0.52, 0.095, (pen, w, h) => placard(pen, w, h, 'ACCESS', 'FLIGHT DECK'), { y: 0.025, z: 0.106, ppm: 475, fog: false });
  for (const side of [-1, 1]) {
    const x = side * 0.88;
    const z = FLIGHT_WELL.z[1] - 0.42;
    const left = x - 0.24, right = x + 0.24, back = z - 0.47, front = z + 0.51;
    const level = FL - 0.52;
    quad(bins.grate, [[left, level, back], [right, level, back], [right, level, front], [left, level, front]],
      [0, -1, 0], [[left, back], [right, back], [right, front], [left, front]]);
    cube(bins.rib, 0.47, 0.12, 0.065, x, level - 0.01, front);
    cube(bins.cyan, 0.40, 0.027, 0.011, x, level + 0.007, front + 0.037);
    for (const railX of [left + 0.039, right - 0.039]) {
      cube(bins.bareMetal, 0.033, 0.36, 0.036, railX, level + 0.16, front - 0.008);
    }
    cube(bins.bareMetal, 0.46, 0.047, 0.039, x, level + 0.35, front - 0.008);
    for (const post of [-0.43, 0.43]) {
      cube(bins.bareMetal, 0.032, 0.47, 0.035, x + side * 0.23, FL - 0.025, z + post);
    }
    cube(bins.bareMetal, 0.037, 0.041, 0.93, x + side * 0.23, FL + 0.20, z);
    cube(bins.cyan, 0.013, 0.016, 0.75, x + side * 0.21, FL + 0.199, z);
  }
  const camera = frame([-1.32, OPS + 1.91, wall(OPS + 1.91).zf - 0.074], PI, 0.09);
  cameraPanel(zone, bins, camera, 'roci-ops-hullcam', 0.84, 0.58, 'overview');
}

export function build({ zones, parts }) {
  const mats = surfaces();
  const live = lamps();
  const beacon = basic(UNLIT.getStyle(), { fog: false });
  const own = {
    couches: {}, boxes: {}, lean: 0, straps: {}, sat: null, satAt: -Infinity, now: 0, burnAt: null, navLit: 0,
    pdc: { p: 1, count: 0, flight: false, running: false },
    beacon, battleLens: diffuser(),
    opsLights: parts.spine?.lights.ops ?? [],
  };

  ///////////////
  // Ops
  ///////////////
  {
    const zone = zones.ops;
    const bins = { rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), bulkhead: bin(), amber: bin(), green: bin(), cyan: bin(), stencil: bin(), wornRed: bin(), strip: bin(), grate: bin(), harness: bin(), bareMetal: bin(), paintedFrame: bin() };

    // The command console along the dorsal wall: three panels, the middle one square to the room,
    // the two either side turned in toward the command couch; each a desk with a hooded panel
    // leaning back on it and a row of lit keys on its lip.
    const segments = [
      { at: [0, OPS, 2.3], yaw: PI, wide: 1.4, draw: commandFace, name: null },
      { at: [-1.5, OPS, 2.22], yaw: PI - 0.3, wide: 1.32, draw: (pen, w, h) => navFace(pen, w, h, 0), name: 'nav' },
      { at: [1.5, OPS, 2.22], yaw: PI + 0.3, wide: 1.32, draw: stationGlass(threatFace, 'TACTICAL'), name: null },
    ];
    for (const s of segments) {
      const f = frame(s.at, s.yaw);
      slab(bins.dark, f, s.wide, 0.8, 0.46, 0, 0.4, 0);
      slab(bins.rib, f, s.wide + 0.04, 0.04, 0.5, 0, 0.82, 0, 0.017);
      piece(bins.orange, f, s.wide, 0.03, 0.02, 0, 0.12, 0.235);
      const tilt = frame(f.at(0, 1.0, 0.0), s.yaw, -0.62);
      slab(bins.dark, tilt, s.wide - 0.04, 0.42, 0.06, 0, 0, -0.035, 0.022);
      slab(bins.rib, tilt, s.wide - 0.02, 0.04, 0.12, 0, 0.23, -0.02, 0.018);
      const face = sign(holder(zone, tilt), s.wide - 0.14, 0.36, s.draw, { z: 0.0, ppm: 300, fog: false });
      piece(bins.trim, f, s.wide - 0.12, 0.035, 0.013, 0, 0.61, 0.239);
      for (const x of [-0.42, 0.42]) piece(bins.steel, f, 0.028, 0.25, 0.018, x, 0.37, 0.24);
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
      const lens = new THREE.Mesh(roundedBox(0.16, 0.06, 0.03, 0.013, 2), beacon);
      lens.position.set(x, OPS + 2.4, z - 0.07);
      zone.add(lens);
    }

    buildPlot(zone, bins, mats, own);
    fitOpsWalls(zone, bins, mats, own.battleLens);
    fitOpsEquipment(zone, bins, parts.spine?.lifts.ops);
    if (own.opsLights.length) {
      const [centre, port, starboard, console] = own.opsLights;
      centre.position.set(0, OPS + 0.68, -0.68);
      port.position.set(-2.15, OPS + 1.93, -0.41);
      starboard.position.set(2.15, OPS + 1.93, -0.41);
      console.position.set(0.25, OPS + 2.18, 1.55);
      centre.userData.rest.set('#93CEDF');
      centre.userData.power = 4.3;
      centre.distance = 2.85;
      for (const light of [port, starboard]) {
        light.userData.rest.set('#70C9F3');
        light.userData.power = 5.8;
        light.distance = 2.7;
      }
      console.userData.rest.set('#A1BDD5');
      console.userData.power = 3.3;
    }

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
    slab(bins.dark, desk, sl, 0.76, ST.x[1] - ST.x[0], 0, 0.38, 0);
    slab(bins.rib, desk, sl + 0.04, 0.04, ST.x[1] - ST.x[0] + 0.04, 0, 0.78, 0, 0.017);
    const slope = frame(desk.at(0, 0.88, 0.04), PI / 2, -0.55);
    slab(bins.dark, slope, sl - 0.06, 0.3, 0.06, 0, 0, -0.035, 0.022);
    sign(holder(zone, slope), sl - 0.12, 0.26, deskFace, { z: 0.0, ppm: 300, fog: false });
    const board = frame([-2.66, OPS + 1.54, sz], PI / 2, -0.28);
    slab(bins.rib, board, 1.18, 0.62, 0.071, 0, 0, -0.021, 0.02);
    piece(bins.black, board, 1.14, 0.58, 0.036, 0, 0, 0.019);
    const stationScreen = sign(holder(zone, board), 1.10, 0.54, stationGlass(stationFace, 'A2'), { z: 0.041, ppm: 460, fog: false });
    curvedGlass(stationScreen, 0.021);
    for (const side of [-1, 1]) rod(bins.steel, board.at(side * 0.43, -0.27, -0.055),
      [-2.90, OPS + 0.77, sz + side * 0.43], 0.025, 6);
    rod(bins.trim, desk.at(-sl / 2 + 0.05, 0.7, 0.23), desk.at(sl / 2 - 0.05, 0.7, 0.23), 0.022, 6);
    for (const k of [-1, 1]) rod(bins.trim, desk.at(k * (sl / 2 - 0.05), 0.7, 0.23), desk.at(k * (sl / 2 - 0.05), 0.7, 0.15), 0.02, 5);

    // The PDC panel on the starboard wall, its frame lamp round it, the gunner's desk under it with
    // two grips, and the turrets' fire keys.
    const pdc = frame(PDC, -PI / 2);
    const back = wall(PDC[1]).hw - PDC[0];
    slab(bins.rib, pdc, PDC_SIZE[0] + 0.14, PDC_SIZE[1] + 0.14, back, 0, 0, -back / 2 - 0.01, 0.028);
    const lampHeap = bin();
    for (const dy of [-1, 1]) piece(lampHeap, pdc, PDC_SIZE[0] + 0.06, 0.025, 0.02, 0, dy * (PDC_SIZE[1] / 2 + 0.03), 0.005);
    for (const dx of [-1, 1]) piece(lampHeap, pdc, 0.025, PDC_SIZE[1] + 0.06, 0.02, dx * (PDC_SIZE[0] / 2 + 0.03), 0, 0.005);
    own.pdcLamp = mesh(zone, lampHeap, basic(LAMPS.green, { fog: false }), 'roci-pdc-lamp');
    own.pdcFace = sign(holder(zone, pdc), PDC_SIZE[0], PDC_SIZE[1], (pen, w, h) => pdcFace(pen, w, h), { z: 0.004, ppm: 320, fog: false });
    hitBox(holder(zone, pdc), 'roci-pdc-panel', PDC_SIZE[0] + 0.1, PDC_SIZE[1] + 0.1, 0.16, 0, 0, 0.04);
    const shelfDeep = wall(OPS + 0.9).hw - 2.86;
    slab(bins.dark, pdc, 1.0, 0.76, shelfDeep, 0, -(PDC[1] - OPS) + 0.38, 0.06 - shelfDeep / 2 + (PDC[0] - 2.86));
    slab(bins.rib, pdc, 1.04, 0.04, shelfDeep + 0.04, 0, -(PDC[1] - OPS) + 0.78, 0.06 - shelfDeep / 2 + (PDC[0] - 2.86), 0.017);
    for (const dx of [-0.3, 0.3]) {
      piece(bins.black, pdc, 0.07, 0.16, 0.07, dx, -(PDC[1] - OPS) + 0.88, 0.02);
      piece(bins.trim, pdc, 0.03, 0.03, 0.05, dx, -(PDC[1] - OPS) + 0.94, 0.05);
    }
    for (let k = 0; k < 6; k += 1) piece(bins[k === 4 ? 'amber' : 'green'], pdc, 0.06, 0.02, 0.04, -0.15 + k * 0.06, -(PDC[1] - OPS) + 0.81, 0.0);

    // Grab bars by the console's ends, and the stencil over the ladder up to the flight deck.
    for (const x of [-2.15, 2.15]) rod(bins.orange, [x, OPS + 1.5, 2.5], [x, OPS + 2.1, 2.5], 0.022, 5);
    sign(zone, 0.7, 0.2, upFace, { x: LAYOUT.ladder.x, y: OPS + 2.55, z: wall(OPS + 2.5).zb + 0.03, ppm: 260, fog: false });

    meshes(zone, bins, { ...mats, amber: live.amber, green: live.green, cyan: live.cyan, strip: live.strip }, 'ops-fit');
  }

  ///////////////
  // The cockpit
  ///////////////
  {
    const zone = zones.cockpit;
    const bins = { rib: bin(), dark: bin(), black: bin(), steel: bin(), trim: bin(), orange: bin(), yellow: bin(), caution: bin(), amber: bin(), green: bin(), bareMetal: bin(), servicePanel: bin(), paintedFrame: bin(), strip: bin(), cyan: bin(), rose: bin(), grate: bin() };

    fitFlightDeck(zone, parts.helm, parts.spine?.lights.cockpit, bins, mats, live, own);

    // The co-pilot's couch on its plinth behind Alex's and above it, a handhold up its side and
    // caution stripes along its edge, the couch's arm screens round its occupant.
    const plinth = [CO.at[0], FL, CO.at[1]];
    slab(bins.dark, frame(plinth), 0.9, CO.plinth, 1.1, 0, CO.plinth / 2, 0, 0.022);
    cube(bins.rib, 0.94, 0.03, 1.14, plinth[0], FL + CO.plinth, plinth[2]);
    quad(bins.caution, [[plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.55], [plinth[0] + 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47], [plinth[0] - 0.45, FL + CO.plinth + 0.002, plinth[2] + 0.47]], [0, 1, 0], [[0, 0], [3.6, 0], [3.6, 1], [0, 1]]);
    for (const dz of [-0.3, 0.3]) cube(bins.steel, 0.02, 0.06, 0.24, plinth[0] - 0.46, FL + 0.2 + (dz + 0.3) * 0.4, plinth[2] + dz);
    own.couches.copilot = couchAt(zone, mats, bins, live, { at: [plinth[0], FL + CO.plinth, plinth[2]], turn: CO_TURN, recline: 0.67, title: 'CO-PILOT', seed: 7, secondary: true });
    own.boxes.copilot = hitBox(zone, 'roci-couch-copilot', 0.8, 0.8, 1.0, plinth[0], FL + CO.plinth + 0.55, plinth[2] + 0.1);

    // The hatch's lid, swung up on its hinge at the well's keel edge and standing against the
    // back wall, with its hand wheel and its striped edge.
    const [lx0, lx1] = FLIGHT_WELL.x;
    const [back, front] = FLIGHT_WELL.z;
    const lid = frame([0, FL, back - 0.04], 0);
    const tall = front - back;
    slab(bins.rib, lid, lx1 - lx0, tall, 0.06, 0, tall / 2, 0, 0.024);
    for (const dx of [-1, 1]) piece(bins.caution, lid, 0.06, tall - 0.04, 0.004, dx * ((lx1 - lx0) / 2 - 0.04), tall / 2, 0.032);
    const hub = lid.at(0, tall * 0.55, 0.05);
    const spokes = 24;
    const ringAt = (k) => add3(hub, [Math.cos((k / spokes) * TAU), Math.sin((k / spokes) * TAU), 0], 0.17);
    pipe(bins.steel, Array.from({ length: spokes + 1 }, (_, k) => ringAt(k)), 0.016, 8);
    for (const k of [0, 6, 12, 18]) rod(bins.steel, hub, ringAt(k), 0.012, 4);
    for (const dx of [-0.35, 0.35]) cube(bins.dark, 0.1, 0.06, 0.08, dx, FL + 0.03, back - 0.02);
    for (const x of [lx0 - 0.05, lx1 + 0.05]) {
      grating(bins, FL, [x - 0.054, x + 0.054, back + 0.16, front + 0.04]);
      rod(bins.bareMetal, [x, FL + 0.05, front - 0.30], [x, FL + 0.97, front - 0.30], 0.025, 6);
      rod(bins.bareMetal, [x, FL + 0.97, front - 0.30], [x, FL + 0.97, back + 0.11], 0.025, 6);
      rod(bins.bareMetal, [x, FL + 0.02, back + 0.11], [x, FL + 0.97, back + 0.11], 0.025, 6);
      cube(bins.cyan, 0.028, 0.014, front - back - 0.20, x, FL + 0.031, (back + front) / 2);
    }
    rod(bins.bareMetal, [lx0 - 0.05, FL + 0.97, back + 0.11], [lx1 + 0.05, FL + 0.97, back + 0.11], 0.025, 6);
    for (const x of [-0.266, 0.266]) {
      rod(bins.bareMetal, [x, FL - 0.18, FLIGHT_WELL.ladder.rungs + 0.035], [x, FL + 0.79, FLIGHT_WELL.ladder.rungs + 0.035], 0.026, 6);
      cube(bins.rose, 0.028, 0.57, 0.022, x * 2.8, FL + 0.64, back - 0.01);
    }

    // The FLIGHT DECK placard on the port wall, and a grab bar under the ceiling over the hatch.
    const port = wall(FL + 1.85);
    sign(zone, 0.95, 0.42, (pen, w, h) => placard(pen, w, h, 'FLIGHT DECK', 'ECF 270  ·  ROCINANTE'), { x: -port.hw + 0.05, y: FL + 1.85, z: -0.95, ry: PI / 2, ppm: 300, fog: false });
    rod(bins.orange, [-0.6, TOP, -1.8], [-0.6, TOP - 0.16, -1.8], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -1.8], [-0.6, TOP - 0.16, -0.5], 0.022, 6);
    rod(bins.orange, [-0.6, TOP - 0.16, -0.5], [-0.6, TOP, -0.5], 0.022, 6);

    // A battle lamp over the display wall, dark until the drive pushes.
    const lampAt = onFace(0, TOP - 0.18, -0.08);
    cube(bins.rib, 0.3, 0.08, 0.1, lampAt[0], lampAt[1] + 0.02, lampAt[2] - 0.05);
    const lens = new THREE.Mesh(roundedBox(0.24, 0.04, 0.03, 0.012, 2), beacon);
    lens.position.set(lampAt[0], lampAt[1] - 0.03, lampAt[2] - 0.1);
    zone.add(lens);

    meshes(zone, bins, { ...mats, caution: live.caution, amber: live.amber, green: live.green, cyan: live.cyan, strip: live.strip, rose: basic('#C52863', { fog: false }) }, 'cockpit-fit');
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
    id: 'cockpit-touch',
    part: 'roci-touch-toggle',
    kind: 'screen',
    label: 'Pilot display: switch flight view',
    seconds: 0.18,
    move: (p, own, state) => {
      if (p >= 1) redraw(own?.touch, state?.on ? landingFace : touchFace);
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
  const battle = phase === 'jump' && (p >= 0.08 || (drive.shake ?? 0) > 0.55);
  own.beacon.color.copy(battle ? RED : UNLIT);
  own.battleLens.color.set(battle ? '#FF335C' : '#64CCE8');
  if (battle) {
    own.beacon.color.multiplyScalar(0.75 + 0.25 * Math.abs(Math.sin(t * 5)));
    for (const light of own.opsLights) {
      light.color.lerp(RED, 0.76);
      light.intensity *= 0.90;
    }
  }
  if (own.sweep) own.sweep.position.x = (PLOT_SIZE[0] / 2 - 0.04) * (1 - 2 * ((t / 3.5) % 1));
  if (own.berth) own.berth.visible = phase === 'docked';
  if (own.projection) {
    own.projection.visible = phase !== 'lift' && phase !== 'land';
    own.projection.rotation.y = 0.16 * Math.sin(t * 0.28);
  }
  if (own.commsLamp) own.commsLamp.visible = t % 1.6 < 0.8;
  const flight = phase !== 'docked';
  if (own.plotInFlight !== flight) {
    own.plotInFlight = flight;
    redraw(own.plotMarks, (pen, w, h) => plotMarks(pen, w, h, flight));
  }
  if (own.pdc && !own.pdc.running && own.pdc.flight !== flight) {
    own.pdc.flight = flight;
    redraw(own.pdcFace, (pen, w, h) => pdcFace(pen, w, h, own.pdc));
  }
  if (phase === 'docked' && own.navLit) {
    own.navLit = 0;
    redraw(own.nav, (pen, w, h) => navFace(pen, w, h, 0));
  }
}
