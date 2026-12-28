// The Invisible Jet's panel and consoles: what is in front of and between the two seats, in the
// hull's own coordinates (plan.js), as Wonder Woman 1984's cockpit shows them (frames 21, 28-34).
// Built into the cockpit's zone; the cockpit's area is cockpit.js's.
//
// The main panel spans the cockpit's width under the two angular hoods that meet in a zig-zag
// (21, 30), black-grey and crowded with 1960s-70s instruments: black faces, white marks, chrome
// bezels. On the pilot's side (the right seat, -x) a strip of knobs and three square lit buttons
// under the hood's lip, the two round green CRT scopes side by side, the attitude scope and the
// radar, with columns of knobs between and beside them (29), the status screen right of them, and
// below them the instruments behind the stick (33): the compass card, the SPOILER / RUDDER gauge,
// the BOMBING TIMER's two counters and the caution panel. On Diana's side (+x) the attitude
// ball, the vertical tapes and small round gauges (28). The centre console runs back between the
// seats from the panel's foot, rows of knobs on its top, the two chrome throttles with gold
// collars and the yellow-and-black placard beside them (32), the invisibility switch under its red
// guard at its front. Outboard of each seat a dense side console of counters, knobs, toggles and
// small lit buttons (31, 34): on the right the radio and the autopilot's bank of bat-handle
// toggles. The pilot's stick stands between the knees: a black grip with a red button (33).
//
// The static pieces are gathered into one mesh for each material, so the whole panel draws in a
// few dozen calls. What it gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              none: it builds into the cockpit's zone
//   build({ zones })                builds into zones.cockpit and returns what idle moves
//   controls                        the throttles, the autopilot, the radio, the scopes, the
//                                   status screen and the invisibility switch
//   idle(t, own, drive, all)        every frame aboard; all.jet says how the jet stands
// Nothing of it moves with the canopy or is built outside. `own.invisible` is the switch, on as
// the jet stands: the entry (invisiblejet.js) reads it, and thrown off the jet appears solid.
import { THREE, std, box, cyl, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { wear, smoothed, roundedBox } from '../../../storyboard/shipkit.js';
import { PAL, FACE, STENCIL, paint, lit, hoods } from './kit.js';
import { PANEL, panelZ, HOODS, SEATS, FLOOR, CONSOLE, SIDES, THROTTLES, STICK, SWITCH, AUTOPILOT, RADIO, SCOPES, STATUS } from './plan.js';
import { bank, SECONDS } from './flight.js';

export const AREAS = [];
export const DOORWAYS = [];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (k) => k * k * (3 - 2 * k);
const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

// The panel's face, leaning back by PANEL.tilt: a point of it at world x and height y is (u, v)
// on the face, u toward the pilot's right (-x) and v up the face from PANEL.mid; out is toward
// the seats. Sizes on the face are in metres along it. PPM is the face's pixels a metre.
const COS = Math.cos(PANEL.tilt);
const onPanel = (x, y) => [-x, (y - PANEL.mid) / COS];
const FOOT = (PANEL.y0 - PANEL.mid) / COS;
const HEAD = (PANEL.y1 - PANEL.mid) / COS;
const PPM = 1600;

// The pilot's side, round the two scopes (29) and behind the stick (33): [x, y] of each middle.
const SCOPE = { r: 0.074, box: 0.18 };             // each CRT's radius and its square case
const SCREEN = { x: STATUS[0], y: STATUS[1], w: 0.15, h: 0.11, ppm: 1800 };
const COMPASS = { x: -0.45, y: 2.952, r: 0.054, box: 0.138 };
const SPOILER = { x: -0.175, y: 2.935, w: 0.1, h: 0.086 };
const TIMER = { x: -0.305, y: 2.92, w: 0.118, h: 0.076 };
const CAUTION = { x: -0.62, y: 2.935, w: 0.11, h: 0.12 };
const TAPE = { x: -0.075, y: 3.085, w: 0.044, h: 0.19 };
// Diana's side (28): the attitude ball, the two vertical tapes beside it, the small box gauge,
// the fuel gauge.
const BALL = { x: 0.45, y: 3.125, r: 0.058, box: 0.156 };
const TAPES = { x: 0.27, y: 3.12, w: 0.11, h: 0.17 };
const CLOCKBOX = { x: 0.615, y: 3.17, s: 0.08 };
const FUEL = { x: 0.47, y: 2.93, w: 0.08, h: 0.1 };

// Round gauges with chrome bezels: [x, y, r, kind, legend].
const ROUND = [
  [0, 3.15, 0.026, 'g', 'G'],
  [0.175, 2.965, 0.03, 'rpm', 'RPM'],
  [0.26, 2.965, 0.03, 'rpm', 'RPM'],
  [0.345, 2.96, 0.028, 'temp', 'TEMP'],
  [0.175, 2.887, 0.026, 'oil', 'OIL'],
  [0.26, 2.887, 0.026, 'oil', 'OIL'],
  [0.575, 2.94, 0.03, 'clock', ''],
  [-0.735, 2.94, 0.03, 'clock', ''],
  [0.705, 3.1, 0.026, 'hyd', 'HYD'],
];
// The strip of knobs, toggles and lit buttons along the panel's top under the hoods' lips (29,
// 30), the knob columns between and beside the scopes, and the rest: knobs [x, y, r], toggles
// [x, y], lit square buttons [x, y, legend].
const STRIP = 3.255;
const KNOBS = [
  [-0.12, STRIP, 0.011], [-0.165, STRIP, 0.012], [-0.21, STRIP, 0.011], [-0.455, STRIP, 0.013], [-0.6, STRIP, 0.011],
  ...[3.075, 3.113, 3.151, 3.189].map((y) => [-0.325, y, 0.0105]),
  ...[3.08, 3.15].map((y) => [-0.57, y, 0.0095]),
  [-0.65, 3.035, 0.009], [-0.71, 3.035, 0.009],
  [0.13, STRIP, 0.011], [0.18, STRIP, 0.012], [0.4, STRIP, 0.011], [0.45, STRIP, 0.011], [0.53, STRIP, 0.012],
  ...[3.07, 3.13, 3.19].map((y) => [0.165, y, 0.01]),
  [0.7, 3.035, 0.01], [0.7, 3.165, 0.009], [0.545, 3.1, 0.009],
  [-0.53, 2.905, 0.009], [-0.37, 2.865, 0.008], [-0.24, 2.865, 0.008],
];
const TOGGLES = [
  [-0.29, STRIP], [-0.555, STRIP], [-0.57, 3.115], [0.23, STRIP], [0.28, STRIP], [0.33, STRIP], [0.6, STRIP],
  [0.67, 2.93], [0.71, 2.93], [0.75, 2.93], [0.65, 2.88], [0.69, 2.88],
];
const BUTTONS = [
  [-0.25, STRIP, 'ANT'], [-0.335, STRIP, 'LOW'], [-0.37, STRIP, 'MED'], [-0.405, STRIP, 'HIGH'],
  [-0.02, 3.065, ''], [0.02, 3.065, ''],
];
const LEGENDS = [
  [-0.12, 'PRESS FOR CORR'], [-0.165, 'AFCS'], [-0.21, 'AIR'], [-0.29, 'SQL'], [-0.455, 'OFF  ON  TEST'], [-0.555, 'SCAN'], [-0.6, 'BRT'],
  [0.13, 'PANEL'], [0.18, 'FLOOD'], [0.4, 'TACAN'], [0.45, 'VOL'], [0.53, 'CHAN'], [0.23, 'PITOT'], [0.28, 'NAV'], [0.33, 'ANTI-ICE'], [0.6, 'IFF'],
];
const MASTER = [-0.51, STRIP];                     // the master caution lamp, flashing while a session waits

// The centre console's top (CONSOLE): the throttles' quadrant, the rows of knobs ahead of it,
// toggles, and the plate the invisibility switch stands on; [x, z].
const QUADRANT = { z: [3.4, 3.6], slot: 0.012 };   // the throttles' slots along z
const CONSOLE_KNOBS = [[-0.07, 3.7], [0, 3.7], [0.07, 3.7], [-0.07, 3.77], [0.07, 3.77], [-0.075, 3.345], [0.075, 3.345]];
const CONSOLE_WORDS = [[-0.07, 3.726, 'FUEL'], [0, 3.726, 'TRIM'], [0.07, 3.726, 'FLAP'], [-0.07, 3.796, 'L ENG'], [0.07, 3.796, 'R ENG']];
const CONSOLE_TOGGLES = [[-0.08, 3.635], [-0.04, 3.635], [0.04, 3.635], [0.08, 3.635], [-0.08, 3.88], [0.08, 3.88]];

// The side consoles (SIDES): each top's middle across and width, and the riser at the forward
// end of each, toward the panel, whose aft face carries round gauges (34).
const SIDE = { mid: (SIDES.inner + SIDES.outer) / 2, w: SIDES.outer - SIDES.inner };
const RISER = { z: [3.62, SIDES.z[1]], top: SIDES.top + 0.16 };
const SIDE_KNOBS = {
  right: [[-0.66, 2.7], [-0.78, 2.7], [-0.68, 3.14], [-0.78, 3.14], [-0.66, 3.53], [-0.72, 3.53], [-0.78, 3.53]],
  left: [[0.66, 2.7], [0.72, 2.7], [0.78, 2.7], [0.72, 3.06], [0.66, 3.3], [0.74, 3.3], [0.66, 3.5], [0.78, 3.5]],
};
const SIDE_TOGGLES = {
  right: [[-0.7, 2.66], [-0.74, 2.66]],
  left: [[0.66, 2.92], [0.7, 2.92], [0.74, 2.92], [0.78, 2.92], [0.66, 3.06], [0.78, 3.06], [0.7, 3.4], [0.74, 3.4]],
};
const SIDE_BUTTONS = {
  right: [[-0.655, 3.21], [-0.69, 3.21], [-0.725, 3.21], [-0.76, 3.21], [-0.795, 3.21]],
  left: [[0.655, 2.8], [0.69, 2.8], [0.725, 2.8], [0.76, 2.8], [0.795, 2.8], [0.68, 3.2], [0.72, 3.2], [0.76, 3.2]],
};
// The equipment plates let into each side console's top, [z from, z to, fill], and into the centre
// console's, each a panel of its own in a raised rim, held by a screw at each corner.
const SIDE_PLATES = {
  right: [[2.63, 2.78], [2.8, 3.06, '#121615'], [3.08, 3.24], [3.26, 3.43, '#121615'], [3.45, 3.61]],
  left: [[2.63, 2.88], [2.9, 3.12, '#121615'], [3.14, 3.26], [3.28, 3.61, '#121615']],
};
const CONSOLE_PLATES = [[QUADRANT.z[0] - 0.035, QUADRANT.z[1] + 0.015], [3.66, 3.82]];
const BANK = [-0.66, -0.69, -0.72, -0.75, -0.78];  // the autopilot's bat-handle toggles across x; the middle one engages it
const RISER_GAUGES = [[0.03, 0.025], [0.1, 0.022], [0.16, 0.022]];  // [in from the inner edge, r]

// The throttles' throw about their pivot (THROTTLES.at), the tops toward the nose positive.
const THROW = { rest: -0.32, push: 0.36, full: 0.55 };
const FLIP = { off: -0.42, on: 0.42 };             // the invisibility switch's lever, toward the pilot off

// How the panel's own surfaces wear: the photographed set each takes (storyboard/wear/sets), at the
// size its grain shows from the seats, and how strongly. Where a surface gave up a glow of its own it
// takes more of the room's fill.
const WORN = { ship: 'invisiblejet', scale: 2.2, grime: 0.15, chips: 0, relief: 0.08, spread: 0.2, dirt: '#2B2A26' };
const WEAR = {
  chrome: { ...WORN, set: 'metal', setScale: 0.1, setStrength: [1, 0.6, 1], grime: 0.15, mirror: 0.6 },
  brushed: { ...WORN, set: 'metal', setScale: 0.12, setStrength: [1.2, 1, 1.4], mirror: 0.8 },
  moulded: { ...WORN, set: 'plastic', setScale: 0.12, setStrength: [1, 1.2, 1.4], mirror: 0.7 },
  hide: { ...WORN, set: 'leather', setScale: 0.4, setStrength: [1.8, 4, 2.5], mirror: 0.3, fill: 1.5 },
  shell: { ...WORN, set: 'plastic', setScale: 0.35, setStrength: [2.5, 2.5, 1.6], grime: 0.2, chips: 0.006, bare: '#8F979A', mirror: 0.8, fill: 1.4 },
  face: { ...WORN, set: 'plastic', setScale: 0.2, setStrength: [1, 1, 1.4], mirror: 0.5, fill: 1.8 },
  glass: { ...WORN, grime: 0, relief: 0, mirror: 1 },
};

const VIOLET = new THREE.Color(PAL.violet);
const AMBER = new THREE.Color('#FFB43A');

///////////////
// Faces
///////////////

const BLACK = '#0B0D0D';
const PLATE = '#1C2220';
const RIM = '#55605B';
const WHITE = PAL.legend;
const HUE = { blocked: '#FF6A4A', done: '#7DFFB2', unknown: '#FFC24A', working: '#8FDFFF', idle: '#A9C4B6' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const PHASE = { docked: 'HANGAR', lift: 'TAKE-OFF', jump: 'CLIMB', vortex: 'CLIMB', drop: 'APPROACH', land: 'LANDING', orbit: 'ORBIT' };

const ring = (pen, x, y, r) => {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
};
// A line of legend fitted inside `w` pixels, its middle at (x, y).
function say(pen, words, x, y, w, size, o = {}) {
  if (!words) return;
  text(pen, words, x, y, { font: fitFont(pen, words, w, Math.max(8, Math.round(size)), o.family ?? FACE, o.weight ?? 600, 0), color: o.color ?? WHITE, align: o.align ?? 'center', base: 'middle' });
}
// A sub-panel: a dark plate with a lighter rim and a screw in each corner; s is pixels a metre.
function plate(pen, x, y, w, h, s, fill = PLATE) {
  pen.fillStyle = fill;
  pen.fillRect(x - w / 2, y - h / 2, w, h);
  pen.strokeStyle = RIM;
  pen.lineWidth = Math.max(1.5, s * 0.0012);
  pen.strokeRect(x - w / 2, y - h / 2, w, h);
  const inset = s * 0.004;
  pen.fillStyle = '#7C8782';
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ring(pen, x + a * (w / 2 - inset), y + b * (h / 2 - inset), s * 0.0013);
    pen.fill();
  }
}
// Tick marks round an arc from a0 to a1 (canvas radians, clockwise), every `major`th long, with
// numbers at the long marks when `numbers` is given.
function ticks(pen, x, y, r, a0, a1, count, major, numbers = null, size = r * 0.28) {
  pen.strokeStyle = WHITE;
  for (let i = 0; i <= count; i += 1) {
    const a = a0 + ((a1 - a0) * i) / count;
    const long = i % major === 0;
    pen.lineWidth = Math.max(1.2, r * (long ? 0.05 : 0.025));
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * (long ? 0.74 : 0.84), y + Math.sin(a) * r * (long ? 0.74 : 0.84));
    pen.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    pen.stroke();
    if (long && numbers) {
      const word = numbers[i / major];
      if (word) say(pen, String(word), x + Math.cos(a) * r * 0.54, y + Math.sin(a) * r * 0.54, r * 0.5, size);
    }
  }
}
function needle(pen, x, y, r, a, color = WHITE) {
  pen.strokeStyle = color;
  pen.lineCap = 'round';
  pen.lineWidth = Math.max(2, r * 0.07);
  pen.beginPath();
  pen.moveTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  pen.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
  pen.stroke();
  pen.lineCap = 'butt';
  pen.fillStyle = '#9AA4A0';
  ring(pen, x, y, r * 0.09);
  pen.fill();
}
// A round 1960s gauge face: black, white marks and numbers, a needle, its legend.
function dial(pen, x, y, r, kind, words) {
  pen.fillStyle = BLACK;
  ring(pen, x, y, r);
  pen.fill();
  const lo = Math.PI * 0.75;
  const hi = Math.PI * 2.25;
  if (kind === 'clock') {
    ticks(pen, x, y, r, -Math.PI / 2, Math.PI * 1.5, 60, 5, ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], r * 0.24);
    needle(pen, x, y, r * 0.7, -Math.PI / 2 + 0.9);
    needle(pen, x, y, r, -Math.PI / 2 + 4.1);
    return;
  }
  const scale = { rpm: ['0', '2', '4', '6', '8', '10'], temp: ['0', '2', '4', '6', '8', '10'], oil: ['0', '', '50', '', '100'], g: ['-2', '0', '2', '4', '6', '8'], hyd: ['0', '1', '2', '3', '4'] }[kind] ?? ['0', '5', '10'];
  const major = 4;
  ticks(pen, x, y, r, lo, hi, (scale.length - 1) * major, major, scale, r * 0.27);
  if (kind === 'temp') {
    pen.strokeStyle = '#C0221E';
    pen.lineWidth = r * 0.08;
    pen.beginPath();
    pen.arc(x, y, r * 0.88, hi - 0.6, hi);
    pen.stroke();
  }
  say(pen, words, x, y + r * 0.42, r * 0.9, r * 0.24);
  const value = { rpm: 0.12, temp: 0.2, oil: 0.55, g: 0.2, hyd: 0.7 }[kind] ?? 0.3;
  needle(pen, x, y, r, lo + (hi - lo) * value);
}
// A vertical tape: a black window, a white scale running past a fixed red index.
function tape(pen, x, y, w, h, words, at = 0.4) {
  pen.fillStyle = BLACK;
  pen.fillRect(x - w / 2, y - h / 2, w, h);
  pen.strokeStyle = '#8E9894';
  pen.lineWidth = Math.max(1.5, w * 0.04);
  pen.strokeRect(x - w / 2, y - h / 2, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(x - w / 2, y - h / 2 + h * 0.1, w, h * 0.86);
  pen.clip();
  const step = h / 9;
  for (let i = -2; i < 12; i += 1) {
    const ty = y + h / 2 - h * 0.08 - (i - at * 2) * step;
    pen.fillStyle = WHITE;
    pen.fillRect(x - w * 0.42, ty - 1, w * (i % 2 ? 0.18 : 0.32), Math.max(2, h * 0.01));
    if (i % 2 === 0) say(pen, String(i), x + w * 0.12, ty, w * 0.5, w * 0.36);
  }
  pen.restore();
  pen.fillStyle = '#E0322A';
  pen.fillRect(x - w / 2, y - h * 0.02, w * 0.6, h * 0.04);
  say(pen, words, x, y - h / 2 + h * 0.05, w * 0.9, w * 0.26);
}
// The attitude ball (28): a black globe crossed by white meridians and parallels, an N.
function globe(pen, x, y, r) {
  pen.fillStyle = '#111414';
  ring(pen, x, y, r);
  pen.fill();
  pen.save();
  ring(pen, x, y, r);
  pen.clip();
  pen.strokeStyle = WHITE;
  pen.lineWidth = Math.max(1.5, r * 0.025);
  for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) {
    pen.beginPath();
    pen.ellipse(x, y + k * r, r * Math.sqrt(1 - k * k), r * 0.14 * Math.sqrt(1 - k * k), 0, 0, Math.PI);
    pen.stroke();
  }
  for (const k of [0.25, 0.6, 0.9]) {
    pen.beginPath();
    pen.ellipse(x, y, r * k, r, 0, 0, TAU);
    pen.stroke();
  }
  pen.lineWidth = r * 0.05;
  pen.beginPath();
  pen.moveTo(x, y - r);
  pen.lineTo(x, y + r);
  pen.stroke();
  pen.restore();
  pen.fillStyle = '#E8A21E';
  pen.fillRect(x - r * 0.55, y - r * 0.02, r * 0.38, r * 0.05);
  pen.fillRect(x + r * 0.17, y - r * 0.02, r * 0.38, r * 0.05);
  say(pen, 'N', x + r * 0.13, y - r * 0.35, r * 0.3, r * 0.26, { weight: 700 });
}
// The compass card (33): a ring of headings, a white needle and the two boxes of the course bar.
function compass(pen, x, y, r) {
  pen.fillStyle = BLACK;
  ring(pen, x, y, r);
  pen.fill();
  pen.strokeStyle = WHITE;
  pen.lineWidth = r * 0.03;
  ring(pen, x, y, r * 0.96);
  pen.stroke();
  ring(pen, x, y, r * 0.66);
  pen.stroke();
  const marks = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  marks.forEach((word, i) => {
    const a = (i / 12) * TAU + Math.PI * 0.62;
    pen.save();
    pen.translate(x + Math.cos(a) * r * 0.81, y + Math.sin(a) * r * 0.81);
    pen.rotate(a + Math.PI / 2);
    say(pen, word, 0, 0, r * 0.3, r * (word.length > 1 ? 0.17 : 0.2), { weight: 700 });
    pen.restore();
  });
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU;
    pen.lineWidth = r * 0.02;
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    pen.lineTo(x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96);
    pen.stroke();
  }
  pen.lineWidth = r * 0.025;
  pen.strokeRect(x - r * 0.42, y - r * 0.32, r * 0.24, r * 0.5);
  pen.strokeRect(x + r * 0.14, y - r * 0.12, r * 0.3, r * 0.26);
  pen.fillStyle = WHITE;
  pen.fillRect(x - r * 0.02, y - r * 0.62, r * 0.04, r * 1.12);
  pen.beginPath();
  pen.moveTo(x - r * 0.09, y + r * 0.48);
  pen.lineTo(x + r * 0.09, y + r * 0.48);
  pen.lineTo(x, y + r * 0.64);
  pen.fill();
}
// SPOILER / RUDDER (33): a plate with a wide arc scale and a small one, each with its needle.
function spoiler(pen, x, y, w, h, s) {
  plate(pen, x, y, w, h, s, '#121615');
  say(pen, 'SPOILER', x - w * 0.1, y - h * 0.38, w * 0.5, h * 0.13, { weight: 700 });
  say(pen, 'RUDDER', x + w * 0.28, y - h * 0.08, w * 0.36, h * 0.11, { weight: 700 });
  const [ax, ay, ar] = [x - w * 0.16, y + h * 0.1, h * 0.36];
  pen.strokeStyle = WHITE;
  pen.lineWidth = ar * 0.06;
  pen.beginPath();
  pen.arc(ax, ay, ar, Math.PI * 0.55, Math.PI * 1.95);
  pen.stroke();
  ticks(pen, ax, ay, ar * 1.05, Math.PI * 0.6, Math.PI * 1.9, 12, 2, ['0', '10', '20', '30', '40', '50', '60'], ar * 0.24);
  needle(pen, ax, ay, ar * 0.9, Math.PI * 1.85);
  const [bx, by, br] = [x + w * 0.3, y + h * 0.28, h * 0.17];
  pen.lineWidth = br * 0.1;
  pen.beginPath();
  pen.arc(bx, by, br, Math.PI, TAU);
  pen.stroke();
  ticks(pen, bx, by, br * 1.1, Math.PI, TAU, 6, 3, ['L', '0', 'R'], br * 0.45);
  needle(pen, bx, by, br, Math.PI * 1.45);
}
// BOMBING TIMER (33): two counters of three digits, PULL UP and RELEASE, in SECONDS.
function timer(pen, x, y, w, h, s) {
  plate(pen, x, y, w, h, s, '#121615');
  say(pen, 'BOMBING TIMER', x, y - h * 0.36, w * 0.86, h * 0.15, { weight: 700 });
  for (const [side, words] of [[-1, 'PULL UP'], [1, 'RELEASE']]) {
    const cx = x + side * w * 0.24;
    say(pen, words, cx, y - h * 0.16, w * 0.4, h * 0.11, { weight: 700 });
    pen.fillStyle = '#E4E7DF';
    pen.fillRect(cx - w * 0.19, y - h * 0.07, w * 0.38, h * 0.3);
    for (let i = 0; i < 3; i += 1) {
      const dx = cx + (i - 1) * w * 0.115;
      pen.fillStyle = '#0B0D0D';
      pen.fillRect(dx - w * 0.05, y - h * 0.04, w * 0.1, h * 0.24);
      say(pen, '0', dx, y + h * 0.085, w * 0.08, h * 0.2, { weight: 700 });
    }
  }
  say(pen, 'SECONDS', x, y + h * 0.36, w * 0.5, h * 0.12, { weight: 700 });
}
// The caution panel (33): two columns of legends in white rims.
const CAUTIONS = [['L FUEL', 'PRESS'], ['R FUEL', 'PRESS'], ['L ENG', 'SPIKE'], ['R ENG', 'SPIKE'], ['L ENG', 'OIL HOT'], ['R ENG', 'OIL HOT']];
function caution(pen, x, y, w, h, s) {
  plate(pen, x, y, w, h, s, '#0E1110');
  const cw = w * 0.44;
  const ch = h * 0.28;
  CAUTIONS.forEach(([a, b], i) => {
    const cx = x + (i % 2 ? 1 : -1) * w * 0.23;
    const cy = y + (Math.floor(i / 2) - 1) * h * 0.305;
    pen.fillStyle = '#050606';
    pen.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
    pen.strokeStyle = WHITE;
    pen.lineWidth = Math.max(1.5, s * 0.0008);
    pen.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);
    say(pen, a, cx, cy - ch * 0.2, cw * 0.86, ch * 0.32, { weight: 700 });
    say(pen, b, cx, cy + ch * 0.2, cw * 0.86, ch * 0.32, { weight: 700 });
  });
}
// A digit window: white counter digits on black, as on the side consoles (34).
function counter(pen, x, y, w, h, digits) {
  pen.fillStyle = '#050606';
  pen.fillRect(x - w / 2, y - h / 2, w, h);
  pen.strokeStyle = '#6F7A75';
  pen.lineWidth = Math.max(1, h * 0.06);
  pen.strokeRect(x - w / 2, y - h / 2, w, h);
  say(pen, digits, x, y + h * 0.04, w * 0.9, h * 0.78, { weight: 700, family: STENCIL });
}
// A knob's socket: a dark ring under it and a pale scale round it.
function socket(pen, a, b, r) {
  pen.fillStyle = '#0A0C0C';
  ring(pen, a, b, r * 1.35);
  pen.fill();
  pen.strokeStyle = '#9AA39F';
  pen.lineWidth = 1.5;
  ring(pen, a, b, r * 1.6);
  pen.stroke();
}

// The main panel's face: the plates and every instrument and legend, a socket under each knob,
// toggle and button.
function drawPanel(pen, w, h) {
  const s = PPM;
  const at = (x, y) => {
    const [u, v] = onPanel(x, y);
    return [(u + PANEL.half) * s, (HEAD - v) * s];
  };
  pen.fillStyle = '#171C1B';
  pen.fillRect(0, 0, w, h);
  // The plates the instruments sit on: the pilot's, the centre's and Diana's, and the two strips
  // under the hoods.
  const zone = (x0, x1, y0, y1) => {
    const [a, b] = at(x0, y1);
    const [c, d] = at(x1, y0);
    plate(pen, (a + c) / 2, (b + d) / 2, Math.abs(c - a), Math.abs(d - b), s, '#1F2624');
  };
  zone(-0.105, -0.79, 2.85, 3.215);
  zone(-0.1, 0.1, 3.0, 3.2);
  zone(0.105, 0.79, 2.85, 3.215);
  zone(-0.09, -0.66, 3.222, 3.292);
  zone(0.09, 0.66, 3.222, 3.292);
  for (const [x, y, r] of KNOBS) socket(pen, ...at(x, y), r * s);
  for (const [x, y] of TOGGLES) {
    const [a, b] = at(x, y);
    say(pen, 'ON', a, b - 0.013 * s, 0.02 * s, 0.006 * s);
    say(pen, 'OFF', a, b + 0.014 * s, 0.02 * s, 0.006 * s);
  }
  for (const [x, y, words] of BUTTONS) {
    const [a, b] = at(x, y);
    pen.fillStyle = '#0A0C0C';
    pen.fillRect(a - 0.017 * s, b - 0.017 * s, 0.034 * s, 0.034 * s);
    say(pen, words, a, b - 0.022 * s, 0.03 * s, 0.006 * s);
  }
  for (const [x, label] of LEGENDS) {
    const [a, b] = at(x, STRIP);
    say(pen, label, a, b + 0.024 * s, 0.045 * s, 0.0065 * s);
  }
  {
    const [a, b] = at(...MASTER);
    pen.fillStyle = '#0A0C0C';
    pen.fillRect(a - 0.024 * s, b - 0.016 * s, 0.048 * s, 0.032 * s);
  }
  // The scopes' cases and the knob columns' legends (29).
  for (const [x, y] of SCOPES) plate(pen, ...at(x, y), SCOPE.box * s, SCOPE.box * s, s, '#0D100F');
  say(pen, 'CURSOR', ...at(-0.325, 3.212), 0.05 * s, 0.006 * s);
  say(pen, 'RANGE', ...at(-0.57, 3.2), 0.045 * s, 0.006 * s);
  'ATTACK'.split('').forEach((letter, i) => say(pen, letter, ...at(-0.588, 3.1 - i * 0.008), 0.008 * s, 0.006 * s, { weight: 700 }));
  // The status screen's case.
  plate(pen, ...at(SCREEN.x, SCREEN.y), (SCREEN.w + 0.02) * s, (SCREEN.h + 0.02) * s, s, '#0D100F');
  say(pen, 'STATUS', ...at(SCREEN.x, SCREEN.y - SCREEN.h / 2 - 0.016), 0.06 * s, 0.0065 * s, { weight: 700 });
  // Behind the stick (33).
  const [ca, cb] = at(COMPASS.x, COMPASS.y);
  plate(pen, ca, cb, COMPASS.box * s, COMPASS.box * s, s, '#262D2B');
  compass(pen, ca, cb, COMPASS.r * s);
  spoiler(pen, ...at(SPOILER.x, SPOILER.y), SPOILER.w * s, SPOILER.h * s, s);
  timer(pen, ...at(TIMER.x, TIMER.y), TIMER.w * s, TIMER.h * s, s);
  caution(pen, ...at(CAUTION.x, CAUTION.y), CAUTION.w * s, CAUTION.h * s, s);
  tape(pen, ...at(TAPE.x, TAPE.y), TAPE.w * s, TAPE.h * s, 'MACH', 0.35);
  // Diana's side (28).
  const [ba, bb] = at(BALL.x, BALL.y);
  plate(pen, ba, bb, BALL.box * s, BALL.box * s, s, '#262D2B');
  globe(pen, ba, bb, BALL.r * s);
  const [ta, tb] = at(TAPES.x, TAPES.y);
  plate(pen, ta, tb, TAPES.w * s, (TAPES.h + 0.014) * s, s, '#2A3230');
  tape(pen, ta - TAPES.w * 0.25 * s, tb, TAPES.w * 0.4 * s, TAPES.h * 0.92 * s, 'ALT', 0.6);
  tape(pen, ta + TAPES.w * 0.25 * s, tb, TAPES.w * 0.4 * s, TAPES.h * 0.92 * s, 'VVI', 0.25);
  const [ka, kb] = at(CLOCKBOX.x, CLOCKBOX.y);
  plate(pen, ka, kb, CLOCKBOX.s * s, CLOCKBOX.s * s, s, '#2A3230');
  dial(pen, ka, kb, CLOCKBOX.s * 0.36 * s, 'g', 'ACCEL');
  const [fa, fb] = at(FUEL.x, FUEL.y);
  plate(pen, fa, fb, FUEL.w * s, FUEL.h * s, s, '#121615');
  say(pen, 'FUEL', fa, fb - FUEL.h * 0.4 * s, FUEL.w * 0.6 * s, 0.008 * s, { weight: 700 });
  for (const side of [-1, 1]) {
    const bx = fa + side * FUEL.w * 0.2 * s;
    pen.fillStyle = BLACK;
    pen.fillRect(bx - 0.008 * s, fb - FUEL.h * 0.3 * s, 0.016 * s, FUEL.h * 0.62 * s);
    pen.fillStyle = WHITE;
    pen.fillRect(bx - 0.006 * s, fb - FUEL.h * 0.02 * s, 0.012 * s, FUEL.h * 0.3 * s);
    say(pen, side < 0 ? 'L' : 'R', bx, fb + FUEL.h * 0.4 * s, 0.01 * s, 0.007 * s);
  }
  for (const [x, y, r, kind, label] of ROUND) dial(pen, ...at(x, y), r * s, kind, label);
}

// The centre console's top: the quadrant's slots, the knob rows and their legends, the plates.
// `to(x, z)` is the pixel of a point of the top.
function drawConsole(pen, w, h, to) {
  const s = w / (CONSOLE.half * 2);
  pen.fillStyle = '#161B1A';
  pen.fillRect(0, 0, w, h);
  const block = (z0, z1, fill = '#202725') => {
    const [a, b] = to(CONSOLE.half - 0.01, z1);
    const [c, d] = to(-CONSOLE.half + 0.01, z0);
    plate(pen, (a + c) / 2, (b + d) / 2, c - a, d - b, s, fill);
  };
  for (const span of CONSOLE_PLATES) block(...span);
  for (const side of [-1, 1]) {
    const [a, b] = to(side * THROTTLES.apart / 2, QUADRANT.z[1]);
    const [, d] = to(0, QUADRANT.z[0]);
    pen.fillStyle = '#030404';
    pen.fillRect(a - (QUADRANT.slot * s) / 2, b, QUADRANT.slot * s, d - b);
  }
  for (const [z, words] of [[QUADRANT.z[0] - 0.014, 'OFF'], [QUADRANT.z[0] + 0.06, 'IDLE'], [QUADRANT.z[1] - 0.06, 'MIL'], [QUADRANT.z[1] + 0.004, 'MAX']]) say(pen, words, ...to(0, z), 0.05 * s, 0.009 * s, { weight: 700 });
  for (const [x, z] of CONSOLE_KNOBS) socket(pen, ...to(x, z), 0.012 * s);
  for (const [x, z, words] of CONSOLE_WORDS) say(pen, words, ...to(x, z), 0.05 * s, 0.0075 * s);
  for (const [x, z] of CONSOLE_TOGGLES) {
    pen.fillStyle = '#0A0C0C';
    ring(pen, ...to(x, z), 0.009 * s);
    pen.fill();
  }
  // The invisibility switch's plate (SWITCH), under its guard.
  const [ia, ib] = to(SWITCH[0] + 0.055, SWITCH[2] + 0.045);
  const [ic, id] = to(SWITCH[0] - 0.055, SWITCH[2] - 0.045);
  plate(pen, (ia + ic) / 2, (ib + id) / 2, ic - ia, id - ib, s, '#0E1110');
  say(pen, 'INVISIBLE', ...to(SWITCH[0], SWITCH[2] - 0.034), 0.09 * s, 0.011 * s, { weight: 700, family: STENCIL });
  say(pen, 'ON', ...to(SWITCH[0] - 0.035, SWITCH[2] + 0.03), 0.03 * s, 0.009 * s, { weight: 700 });
  say(pen, 'OFF', ...to(SWITCH[0] - 0.035, SWITCH[2] - 0.012), 0.03 * s, 0.009 * s, { weight: 700 });
}

// A side console's top (34): plates of counters, knob sockets, legends; on the right the radio
// and the autopilot's bank. `to(x, z)` is the pixel of a point of the top.
function drawSide(side) {
  return (pen, w, h, to) => {
    const s = w / SIDE.w;
    const x = side * SIDE.mid;
    pen.fillStyle = '#161B1A';
    pen.fillRect(0, 0, w, h);
    const block = (z0, z1, fill = '#1F2624') => {
      const [a, b] = to(x + side * SIDE.w * 0.46, z1);
      const [c, d] = to(x - side * SIDE.w * 0.46, z0);
      plate(pen, (a + c) / 2, (b + d) / 2, Math.abs(c - a), Math.abs(d - b), s, fill);
    };
    const words = (wx, z, label, size = 0.008, width = 0.06) => say(pen, label, ...to(wx, z), width * s, size * s, { weight: 700 });
    const digits = (wx, z, value, wide = 0.07) => counter(pen, ...to(wx, z), wide * s, 0.02 * s, value);
    for (const span of SIDE_PLATES[side < 0 ? 'right' : 'left']) block(...span);
    if (side < 0) {
      words(-0.72, 2.755, 'OXYGEN', 0.008, 0.08);
      words(-0.72, 3.04, 'UHF RADIO', 0.009, 0.12);
      digits(-0.71, 3.0, '243.000', 0.1);
      words(-0.775, 2.862, 'VOL', 0.007);
      words(-0.665, 2.862, 'CHAN', 0.007);
      words(-0.72, 3.105, 'TACAN', 0.008, 0.08);
      words(-0.72, 3.415, 'AUTOPILOT', 0.009, 0.14);
      words(-0.72, 3.275, 'ALT   HDG   ENG   NAV   ATT', 0.006, 0.18);
      digits(-0.69, 3.59, '213733');
      digits(-0.755, 3.475, '015732', 0.06);
      words(-0.675, 3.475, 'IFF', 0.007, 0.03);
    } else {
      words(0.72, 2.86, 'LIGHTS', 0.008, 0.08);
      words(0.72, 2.73, 'INST   CONSOLE   FLOOD', 0.006, 0.18);
      words(0.72, 2.985, 'EXT PWR   OFF   BATT', 0.006, 0.18);
      words(0.72, 3.1, 'ELECTRICAL', 0.008, 0.12);
      words(0.72, 3.245, 'ENGINE START', 0.0075, 0.14);
      digits(0.72, 3.58, '003202');
      words(0.72, 3.545, 'NAV COMPUTER', 0.007, 0.14);
      digits(0.69, 3.43, '213733', 0.06);
      digits(0.765, 3.43, '0024', 0.04);
    }
    const where = side < 0 ? 'right' : 'left';
    for (const [kx, kz] of SIDE_KNOBS[where]) socket(pen, ...to(kx, kz), 0.012 * s);
    for (const [bx, bz] of SIDE_BUTTONS[where]) {
      const [a, b] = to(bx, bz);
      pen.fillStyle = '#0A0C0C';
      pen.fillRect(a - 0.016 * s, b - 0.013 * s, 0.032 * s, 0.026 * s);
    }
  };
}

// The aft face of a side console's riser: a grey plate with round gauges (34). The canvas's left
// is the right console's inner edge and the left console's outer one.
function drawRiser(side) {
  return (pen, w, h) => {
    const s = w / SIDE.w;
    pen.fillStyle = '#4C5753';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#6E7A75';
    pen.lineWidth = 3;
    pen.strokeRect(1, 1, w - 2, h - 2);
    for (const [k, r] of RISER_GAUGES) {
      const a = side < 0 ? (k + 0.01) * s : w - (k + 0.01) * s;
      dial(pen, a, h * 0.52, r * s, r > 0.024 ? 'oil' : 'hyd', r > 0.024 ? 'PSI' : 'HYD');
    }
  };
}

// The scopes' faces (29): the attitude scope's arcs and scale, and the radar's rings and grid.
function phosphor(pen, w) {
  const g = pen.createRadialGradient(w / 2, w / 2, w * 0.05, w / 2, w / 2, w * 0.5);
  g.addColorStop(0, '#0E5A34');
  g.addColorStop(0.7, '#06301C');
  g.addColorStop(1, '#021208');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, w);
  pen.strokeStyle = PAL.phosphor;
  pen.fillStyle = PAL.phosphor;
  pen.lineWidth = w * 0.012;
}
function attitudeFace(pen, w) {
  phosphor(pen, w);
  const c = w / 2;
  pen.beginPath();
  pen.arc(c, c, w * 0.47, 0, TAU);
  pen.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * (1.15 + 0.07 * i);
    const r = i % 5 ? 0.42 : 0.38;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * w * 0.47, c + Math.sin(a) * w * 0.47);
    pen.lineTo(c + Math.cos(a) * w * r, c + Math.sin(a) * w * r);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w * 0.14, w * 0.8);
  pen.lineTo(w * 0.86, w * 0.8);
  pen.stroke();
  ['30', '20', '10', '0'].forEach((word, i) => {
    const x = w * (0.24 + 0.17 * i);
    pen.beginPath();
    pen.moveTo(x, w * 0.8);
    pen.lineTo(x, w * 0.76);
    pen.stroke();
    text(pen, word, x, w * 0.74, { font: `600 ${Math.round(w * 0.05)}px ${FACE}`, color: PAL.phosphor, align: 'center' });
  });
  pen.beginPath();
  pen.moveTo(w * 0.44, w * 0.86);
  pen.lineTo(w * 0.5, w * 0.92);
  pen.lineTo(w * 0.56, w * 0.86);
  pen.stroke();
}
// The attitude scope's moving trace: the climb curves and the horizon bars, on a clear canvas.
function attitudeTrace(pen, w) {
  pen.clearRect(0, 0, w, w);
  pen.strokeStyle = PAL.phosphor;
  pen.lineWidth = w * 0.016;
  pen.lineCap = 'round';
  pen.beginPath();
  pen.moveTo(w * 0.26, w * 0.72);
  pen.bezierCurveTo(w * 0.42, w * 0.6, w * 0.5, w * 0.42, w * 0.7, w * 0.28);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.34, w * 0.74);
  pen.bezierCurveTo(w * 0.48, w * 0.62, w * 0.56, w * 0.48, w * 0.74, w * 0.36);
  pen.stroke();
  for (const [x0, x1] of [[0.18, 0.36], [0.64, 0.82]]) {
    pen.beginPath();
    pen.moveTo(w * x0, w * 0.5);
    pen.lineTo(w * x1, w * 0.5);
    pen.stroke();
  }
}
function radarFace(pen, w) {
  phosphor(pen, w);
  const c = w / 2;
  for (const r of [0.47, 0.34, 0.2, 0.08]) {
    pen.beginPath();
    pen.arc(c, c, w * r, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU;
    const r = i % 6 === 0 ? 0.41 : 0.44;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * w * 0.47, c + Math.sin(a) * w * 0.47);
    pen.lineTo(c + Math.cos(a) * w * r, c + Math.sin(a) * w * r);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(c, w * 0.03);
  pen.lineTo(c, w * 0.97);
  pen.moveTo(w * 0.03, c);
  pen.lineTo(w * 0.97, c);
  pen.stroke();
  for (const [x, y, k] of [[0.3, 0.33, 0.07], [0.62, 0.57, 0.07], [0.38, 0.66, 0.06], [0.68, 0.32, 0.05]]) pen.strokeRect(w * x, w * y, w * k, w * k);
}
// The radar's sweep: a fading wedge behind a bright edge, on a clear canvas.
function sweepFace(pen, w) {
  pen.clearRect(0, 0, w, w);
  const c = w / 2;
  const steps = 24;
  for (let i = 0; i < steps; i += 1) {
    pen.fillStyle = `rgba(92, 255, 154, ${(0.5 * (1 - i / steps)) ** 1.6})`;
    pen.beginPath();
    pen.moveTo(c, c);
    pen.arc(c, c, w * 0.47, -(i + 1) * 0.045, -i * 0.045);
    pen.fill();
  }
  pen.strokeStyle = '#B8FFD4';
  pen.lineWidth = w * 0.01;
  pen.beginPath();
  pen.moveTo(c, c);
  pen.lineTo(c + w * 0.47, c);
  pen.stroke();
}

// The status screen: the space's sessions, each with a lamp in its state's colour, green on the
// black glass of a CRT like the scopes beside it.
function drawSessions(pen, w, h, view) {
  pen.fillStyle = '#031008';
  pen.fillRect(0, 0, w, h);
  const u = w / 300;
  pen.fillStyle = 'rgba(92, 255, 154, 0.16)';
  pen.fillRect(0, 0, w, 34 * u);
  text(pen, 'SESSIONS', 10 * u, 24 * u, { font: fitFont(pen, 'SESSIONS', 140 * u, Math.round(20 * u), FACE, 700, 2), color: PAL.phosphor });
  const where = PHASE[view.phase] ?? 'HANGAR';
  text(pen, where, w - 10 * u, 24 * u, { font: fitFont(pen, where, 130 * u, Math.round(17 * u), FACE, 600, 1), color: '#D6FFE6', align: 'right' });
  if (view.empty) {
    const words = 'No space yet: press Shift N';
    text(pen, words, w / 2, h * 0.6, { font: fitFont(pen, words, w * 0.9, Math.round(24 * u), FACE, 700, 1), color: '#D6FFE6', align: 'center' });
    return;
  }
  if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.6, { font: fitFont(pen, 'NO SESSIONS', w * 0.9, Math.round(22 * u), FACE, 700, 2), color: PAL.phosphor, align: 'center' });
    return;
  }
  const most = 5;
  const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
  const slot = (h - 42 * u) / most;
  shown.forEach((entry, i) => {
    const y = 40 * u + slot * (i + 0.66);
    const hue = HUE[entry.status] ?? HUE.unknown;
    pen.fillStyle = hue;
    ring(pen, 16 * u, y - 6 * u, 5.5 * u);
    pen.fill();
    const word = WORD[entry.status] ?? WORD.unknown;
    const tag = fitFont(pen, word, 90 * u, Math.round(14 * u), FACE, 600, 0);
    pen.font = tag;
    const room = w - 40 * u - pen.measureText(word).width - 14 * u;
    const name = `${i + 1}  ${entry.name ?? ''}`;
    text(pen, name, 30 * u, y, { font: fitFont(pen, name, room, Math.round(18 * u), FACE, 700, 0), color: '#D6FFE6' });
    text(pen, word, w - 10 * u, y, { font: tag, color: hue, align: 'right' });
  });
  if (view.sessions.length > most) text(pen, `+ ${view.sessions.length - shown.length} MORE`, 30 * u, 40 * u + slot * (most - 0.34), { font: `600 ${Math.round(14 * u)}px ${FACE}`, color: PAL.phosphor });
}

// The yellow-and-black placard beside the throttles (32): a plate of stripes rounded at its aft
// top corner, RELEASE across it, on a clear canvas.
function drawPlacard(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.moveTo(0, h);
  pen.lineTo(0, h * 0.25);
  pen.quadraticCurveTo(w * 0.1, 0, w * 0.5, 0);
  pen.lineTo(w, 0);
  pen.lineTo(w, h);
  pen.closePath();
  pen.clip();
  pen.fillStyle = PAL.stripe;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#121212';
  for (let x = -h; x < w + h; x += w * 0.16) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + w * 0.06, h);
    pen.lineTo(x + w * 0.06 + h * 0.6, 0);
    pen.lineTo(x + h * 0.6, 0);
    pen.fill();
  }
  pen.fillStyle = PAL.stripe;
  pen.fillRect(w * 0.18, h * 0.38, w * 0.64, h * 0.3);
  say(pen, 'RELEASE', w / 2, h * 0.54, w * 0.6, h * 0.24, { weight: 700, family: STENCIL, color: '#121212' });
  pen.restore();
}

///////////////
// Building
///////////////

// A group of its own at `place`, turned by `turn` (Euler x, y, z), whose +x is the pilot's right,
// +y up or along a face, and +z out of it.
function frame(parent, place, turn) {
  const g = new THREE.Group();
  g.position.set(...place);
  g.rotation.set(...turn);
  parent.add(g);
  return g;
}
function group(parent, at, name = '') {
  const g = new THREE.Group();
  g.position.set(...at);
  g.name = name;
  parent.add(g);
  return g;
}
// A canvas on moulded enamel, lit like the paint round it, its legends lit a little from behind.
function faceMat(map, glow = 0.2) {
  return wear(new THREE.MeshStandardMaterial({ map, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: glow, roughness: 0.6, metalness: 0.1 }), WEAR.face);
}
// A flat canvas face over u0..u1, v0..v1 of a frame, drawn by draw(pen, w, h, to) where to(u, v)
// is the pixel of a point of the frame.
function canvas(g, [u0, u1], [v0, v1], ppm, draw, glow = 0.2, lift = 0.0006) {
  const w = Math.round((u1 - u0) * ppm);
  const h = Math.round((v1 - v0) * ppm);
  const to = (u, v) => [(u - u0) * ppm, (v1 - v) * ppm];
  const texture = canvasTex(w, h, (pen) => draw(pen, w, h, to));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), faceMat(texture, glow));
  mesh.position.set((u0 + u1) / 2, (v0 + v1) / 2, lift);
  g.add(mesh);
  return mesh;
}

// Lay a cylinder or a lathe along its frame's out (+z).
const out = (mesh) => {
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};
// A box with its edges eased to `r`, placed as rig.js's box places one, with no shadow.
function eased(parent, w, h, d, material, x, y, z, r = 0.002, steps = 1) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, r, steps), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
// A turned part: `section` as [radius, height] pairs from its foot up, round its own y axis.
function turned(parent, section, material, x, y, z, segments = 16) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(section.map(([a, b]) => new THREE.Vector2(a, b)), segments), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
// A pin placed as rig.js's cyl places one, both its rims eased to `r`.
function pin(parent, top, foot, h, material, x, y, z, segments = 14, r = 0.0015) {
  return turned(parent, [[0, -h / 2], [foot - r, -h / 2], [foot, -h / 2 + r], [top, h / 2 - r], [top - r * 0.3, h / 2 - r * 0.3], [top - r, h / 2], [0, h / 2]], material, x, y, z, segments);
}
// A knob on a frame at (u, v), standing out of it: a skirt, a slightly tapered cap with its rim
// rolled over, and its white pointer.
function knob(g, u, v, r, mats, turn = 0) {
  const k = new THREE.Group();
  k.position.set(u, v, 0);
  k.rotation.z = turn;
  g.add(k);
  out(turned(k, [[r, 0], [r, r * 0.16], [r * 0.9, r * 0.28], [r * 0.83, r * 1.1], [r * 0.7, r * 1.25], [0, r * 1.25]], mats.knob, 0, 0, 0, 12));
  box(k, r * 0.16, r * 0.62, 0.0008, mats.mark, 0, r * 0.36, r * 1.25 + 0.0003, false);
  return k;
}
// A bat-handle toggle on a frame at (u, v): its hex nut and its chrome lever, thrown by `lean`
// toward -v. Returns the lever's pivot.
function toggle(g, u, v, mats, lean = 0.35, scale = 1) {
  out(cyl(g, 0.006 * scale, 0.0065 * scale, 0.005 * scale, mats.chrome, u, v, 0.0025 * scale, 6, false));
  const lever = new THREE.Group();
  lever.position.set(u, v, 0.005 * scale);
  lever.rotation.x = -lean;
  g.add(lever);
  out(turned(lever, [[0.0022, 0], [0.0024, 0.01], [0.0038, 0.021], [0.0036, 0.0245], [0.0022, 0.026], [0, 0.0263]].map(([a, b]) => [a * scale, b * scale]), mats.chrome, 0, 0, 0, 10));
  return lever;
}
// A rounded chrome rim of radius r round its own y axis.
function rim(r, material, segments) {
  const section = [[r + 0.0065, 0], [r + 0.0065, 0.004], [r + 0.0048, 0.007], [r + 0.0018, 0.0072], [r - 0.0005, 0.0045], [r - 0.0005, 0]];
  return new THREE.Mesh(new THREE.LatheGeometry(section.map(([a, b]) => new THREE.Vector2(a, b)), segments), material);
}
// A chrome bezel round a round face of radius r on a frame at (u, v).
function bezel(g, u, v, r, mats, segments = 30) {
  const mesh = out(rim(r, mats.chrome, segments));
  mesh.position.set(u, v, 0);
  g.add(mesh);
  return mesh;
}
// A rectangular case's raised edge, w by h, on a frame at (u, v): one moulding carried round its
// four turned corners, rolled over inside and out. It starts `sunk` behind the face.
function edge(g, u, v, [w, h], mats, deep = 0.008, wide = 0.006, material = mats.case, sunk = 0) {
  const roll = Math.min(deep, wide) * 0.36;
  const half = wide / 2;
  const turn = Math.min(wide * 0.9, w / 4, h / 4);
  const rings = [[half, -sunk], [half, deep - roll], [half - roll, deep], [roll - half, deep], [-half, deep - roll], [-half, 0]].map(([off, z]) => {
    const points = [];
    for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
      for (let i = 0; i <= 3; i += 1) {
        const a = (Math.PI / 2) * (from + i / 3);
        points.push([sx * (w / 2 - turn) + (turn + off) * Math.cos(a), sy * (h / 2 - turn) + (turn + off) * Math.sin(a), z]);
      }
    }
    return points;
  });
  const positions = [];
  for (let i = 1; i < rings.length; i += 1) {
    for (let j = 0; j < 16; j += 1) {
      const n = (j + 1) % 16;
      positions.push(...rings[i - 1][j], ...rings[i - 1][n], ...rings[i][n], ...rings[i - 1][j], ...rings[i][n], ...rings[i][j]);
    }
  }
  const mesh = new THREE.Mesh(smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), 1), material);
  mesh.position.set(u, v, 0);
  g.add(mesh);
}
// An equipment plate on a console's top: its raised rim and the screw at each corner.
function fitted(g, u, v, [w, h], mats) {
  edge(g, u, v, [w, h], mats, 0.003, 0.0045);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out(turned(g, [[0.0036, 0], [0.0033, 0.0011], [0.0022, 0.0018], [0, 0.002]], mats.chrome, u + a * (w / 2 - 0.0075), v + b * (h / 2 - 0.0075), 0, 8));
}
// A domed glass over a round face of radius r on a frame at (u, v), its rim at z, its middle `rise`
// further out: it adds only what it mirrors.
function dome(g, u, v, r, mats, z = 0.0035, rise = 0.002) {
  out(turned(g, [[1, 0], [0.8, 0.36], [0.5, 0.75], [0, 1]].map(([a, b]) => [a * r, b * rise]), mats.glass, u, v, z, 20));
}

// Gather every mesh under `root` into one mesh for each material, in root's own coordinates.
function bake(root) {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const lots = new Map();
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const o of meshes) {
    const local = new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld);
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(local);
    if (!lots.has(o.material)) lots.set(o.material, []);
    lots.get(o.material).push(g);
    o.geometry.dispose();
  }
  root.clear();
  for (const [material, list] of lots) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const g of list) {
      pos.set(g.attributes.position.array, at * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    root.add(new THREE.Mesh(merged, material));
  }
}

// Something to point at, unseen: a box of [w, h, d] at [x, y, z] in a group.
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
function pick(parent, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A screen of w by h metres with its own canvas, repainted when what it shows changes.
function display(parent, name, w, h, ppm) {
  const texture = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, color: '#CCCCCC', toneMapped: false, fog: false }));
  screen.name = name;
  parent.add(screen);
  return { screen, texture, shown: '' };
}
function repaint(item, key, draw, view) {
  if (item.shown === key) return;
  item.shown = key;
  const board = item.texture.image;
  const pen = board?.width ? board.getContext('2d') : null;
  if (!pen) return;
  draw(pen, board.width, board.height, view);
  item.texture.needsUpdate = true;
}

// The hoods' underside over the panel at x, at z between the lip and the front edge of the flat
// tops (kit.hoods' shape), so that the panel's top edge keeps under it.
export function hoodAt(x, z) {
  const [lipZ, lipY] = HOODS.lip;
  const [frontZ, topY] = HOODS.front;
  const drop = topY - lipY;
  const ax = Math.abs(x);
  const run = [[0.004, HOODS.notch], [SEATS.x - HOODS.flat, topY], [SEATS.x + HOODS.flat, topY], [SEATS.x + 0.44, HOODS.side]];
  let i = 0;
  while (i < run.length - 2 && ax > run[i + 1][0]) i += 1;
  const [[xa, ya], [xb, yb]] = [run[i], run[i + 1]];
  const k = clamp((ax - xa) / (xb - xa));
  const sink = (y) => y - drop * (y >= topY - 1e-6 ? 1 : 0.4);
  const front = ya + (yb - ya) * k;
  const lip = sink(ya) + (sink(yb) - sink(ya)) * k;
  return lip + (front - lip) * clamp((z - lipZ) / (frontZ - lipZ));
}
// The panel's top edge at x: PANEL.y1, or lower where the hoods come down over it.
export const panelTop = (x) => Math.min(PANEL.y1, hoodAt(x, panelZ(PANEL.y1)) - 0.012);

// The main panel: a slab leaning back under the hoods, its top edge following their underside,
// the whole face drawn on its front.
function slab(g, mats) {
  const shape = new THREE.Shape();
  shape.moveTo(-PANEL.half, FOOT);
  shape.lineTo(PANEL.half, FOOT);
  const steps = 64;
  for (let i = 0; i <= steps; i += 1) {
    const x = -PANEL.half + (2 * PANEL.half * i) / steps;
    shape.lineTo(-x, onPanel(x, panelTop(x))[1]);
  }
  const deep = 0.05;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -deep);
  const texture = canvasTex(Math.round(2 * PANEL.half * PPM), Math.round((HEAD - FOOT) * PPM), drawPanel);
  texture.repeat.set(1 / (2 * PANEL.half), 1 / (HEAD - FOOT));
  texture.offset.set(0.5, -FOOT / (HEAD - FOOT));
  const mesh = new THREE.Mesh(geometry, [faceMat(texture, 0.25), mats.side]);
  g.add(mesh);
  return mesh;
}

// The hoods' trim (30): a lighter edge along each lip and along the front edge of each flat top,
// and a screw head on each top.
function trim(g, mats) {
  const [lipZ, lipY] = HOODS.lip;
  const [frontZ, topY] = HOODS.front;
  const drop = topY - lipY;
  const strip = (a, b) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const mesh = eased(g, 0.012, 0.012, from.distanceTo(to) + 0.004, mats.lip, 0, 0, 0, 0.0045);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.lookAt(to);
  };
  for (const side of [-1, 1]) {
    const cx = side * SEATS.x;
    const section = [[side * (SEATS.x + 0.44), HOODS.side], [cx + side * HOODS.flat, topY], [cx - side * HOODS.flat, topY], [side * 0.004, HOODS.notch]];
    const lip = section.map(([x, y]) => [x, y - drop * (y >= topY - 1e-6 ? 1 : 0.4) - 0.004, lipZ]);
    const front = section.map(([x, y]) => [x, y + 0.004, frontZ]);
    for (let i = 0; i < 3; i += 1) {
      strip(lip[i], lip[i + 1]);
      strip(front[i], front[i + 1]);
    }
    const head = pin(g, 0.006, 0.007, 0.004, mats.chrome, cx, lipY + (topY - lipY) * 0.35 + 0.004, lipZ + (frontZ - lipZ) * 0.35, 14, 0.0012);
    head.rotation.x = -Math.atan2(topY - lipY, frontZ - lipZ);
  }
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const mats = {
    side: paint(PAL.panel, 0.75),
    hood: wear(std(PAL.hood, { rough: 0.66, flat: false }), WEAR.hide),              // the glareshields' leathercloth
    lip: paint('#56665E', 0.5),
    body: wear(std(PAL.tub, { rough: 0.62, metal: 0.15, flat: false }), WEAR.shell),
    chrome: wear(std(PAL.chrome, { rough: 0.3, metal: 0.88, flat: false }), WEAR.chrome),
    knob: wear(std('#8F9894', { rough: 0.42, metal: 0.2, flat: false }), WEAR.moulded),
    black: wear(std('#2B3134', { rough: 0.42, metal: 0.05, flat: false }), WEAR.moulded),
    boot: wear(std('#24292B', { rough: 0.7, flat: false }), WEAR.hide),
    case: wear(std('#3A4441', { rough: 0.5, metal: 0.35, flat: false }), WEAR.brushed),
    collar: wear(std(PAL.collar, { rough: 0.3, metal: 0.6, flat: false }), WEAR.brushed),
    red: wear(std('#C8201C', { rough: 0.35, flat: false }), WEAR.moulded),
    glass: wear(new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.08, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), WEAR.glass),
    mark: wear(std('#E9ECE4', { rough: 0.6, flat: false }), WEAR.moulded),
    button: wear(std('#AEBBB4', { rough: 0.38, flat: false, emissive: '#BFCBC4', ei: 0.3 }), WEAR.moulded),   // lit caps, moulded
  };
  mats.hood.side = THREE.DoubleSide;

  // Everything that never moves goes in `fixed`, gathered at the end; what moves and what is
  // worked stands apart.
  const fixed = group(zone, [0, 0, 0]);

  // ---- the hoods (21, 30) ----
  hoods(fixed, mats.hood);
  trim(fixed, mats);

  // ---- the main panel: its slab and face, then what stands out of it ----
  const deck = frame(zone, [0, PANEL.mid, PANEL.z], [PANEL.tilt, Math.PI, 0]);
  slab(deck, mats);
  const studs = frame(fixed, [0, PANEL.mid, PANEL.z], [PANEL.tilt, Math.PI, 0]);
  for (const [x, y, r] of KNOBS) knob(studs, ...onPanel(x, y), r, mats, (Math.abs(x * 37 + y * 11) % 1) * 1.6 - 0.8);
  for (const [x, y] of TOGGLES) toggle(studs, ...onPanel(x, y), mats, Math.abs(x * 53) % 1 > 0.5 ? 0.35 : -0.35);
  for (const [x, y] of BUTTONS) eased(studs, 0.026, 0.026, 0.008, mats.button, ...onPanel(x, y), 0.004, 0.003);
  for (const [x, y, r] of ROUND) {
    bezel(studs, ...onPanel(x, y), r, mats, 24);
    dome(studs, ...onPanel(x, y), r, mats);
  }
  edge(studs, ...onPanel(COMPASS.x, COMPASS.y), [COMPASS.box, COMPASS.box], mats);
  bezel(studs, ...onPanel(COMPASS.x, COMPASS.y), COMPASS.r, mats, 40);
  dome(studs, ...onPanel(COMPASS.x, COMPASS.y), COMPASS.r, mats, 0.0035, 0.004);
  knob(studs, ...onPanel(COMPASS.x + COMPASS.box / 2 - 0.012, COMPASS.y - COMPASS.box / 2 + 0.012), 0.008, mats);
  edge(studs, ...onPanel(BALL.x, BALL.y), [BALL.box, BALL.box], mats);
  bezel(studs, ...onPanel(BALL.x, BALL.y), BALL.r, mats, 40);
  dome(studs, ...onPanel(BALL.x, BALL.y), BALL.r, mats, 0.0035, 0.008);
  edge(studs, ...onPanel(TAPES.x, TAPES.y), [TAPES.w, TAPES.h + 0.014], mats, 0.006, 0.005);
  edge(studs, ...onPanel(CLOCKBOX.x, CLOCKBOX.y), [CLOCKBOX.s, CLOCKBOX.s], mats, 0.006, 0.005);
  edge(studs, ...onPanel(TAPE.x, TAPE.y), [TAPE.w, TAPE.h], mats, 0.005, 0.004);
  for (const { x, y, w, h } of [SPOILER, TIMER, CAUTION, FUEL]) edge(studs, ...onPanel(x, y), [w, h], mats, 0.004, 0.004);
  // The master caution lamp: an amber lens in a chrome rim, lit while a session waits on the owner.
  const master = eased(deck, 0.04, 0.024, 0.006, lit('#3A2A0E'), ...onPanel(...MASTER), 0.003, 0.002);
  edge(studs, ...onPanel(...MASTER), [0.044, 0.028], mats, 0.005, 0.004, mats.chrome);

  // ---- the scopes (29) ----
  // Each a green CRT in a black hood, in a square case, its trace or its sweep moving over it.
  const scopes = group(deck, [0, 0, 0], 'ij-scope');
  const crt = (x, y, draw, moving) => {
    const [u, v] = onPanel(x, y);
    const face = new THREE.Mesh(new THREE.CircleGeometry(SCOPE.r, 48), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (pen, w) => draw(pen, w)), toneMapped: false, fog: false }));
    face.position.set(u, v, 0.0015);
    scopes.add(face);
    const hood = out(new THREE.Mesh(new THREE.LatheGeometry([[SCOPE.r - 0.001, 0], [SCOPE.r, 0.009], [SCOPE.r + 0.002, 0.0125], [SCOPE.r + 0.006, 0.014], [SCOPE.r + 0.011, 0.0132], [SCOPE.r + 0.0142, 0.01], [SCOPE.r + 0.015, 0]].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 48), mats.black));
    hood.position.set(u, v, 0);
    scopes.add(hood);
    edge(studs, u, v, [SCOPE.box, SCOPE.box], mats, 0.01, 0.007);
    dome(studs, u, v, SCOPE.r, mats, 0.0045, 0.006);
    const over = new THREE.Mesh(new THREE.PlaneGeometry(SCOPE.r * 2, SCOPE.r * 2), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (pen, w) => moving(pen, w)), transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }));
    over.position.set(u, v, 0.003);
    scopes.add(over);
    pick(scopes, SCOPE.box, SCOPE.box, 0.03, u, v, 0.01);
    return { face, over };
  };
  const attitude = crt(...SCOPES[0], attitudeFace, attitudeTrace);
  const radar = crt(...SCOPES[1], radarFace, sweepFace);

  // ---- the status screen, the room's monitor ----
  const status = display(deck, 'ij-screen', SCREEN.w, SCREEN.h, SCREEN.ppm);
  const [su, sv] = onPanel(SCREEN.x, SCREEN.y);
  status.screen.position.set(su, sv, 0.0015);
  edge(studs, su, sv, [SCREEN.w + 0.012, SCREEN.h + 0.012], mats, 0.008, 0.006);
  pick(status.screen, SCREEN.w, SCREEN.h, 0.02, 0, 0, 0.01);

  // ---- the centre console (CONSOLE) ----
  const [cz0, cz1] = CONSOLE.z;
  const cz = (cz0 + cz1) / 2;
  eased(fixed, CONSOLE.half * 2, CONSOLE.top - FLOOR, cz1 - cz0, mats.body, 0, (CONSOLE.top + FLOOR) / 2, cz, 0.016, 3);
  const ctop = frame(zone, [0, CONSOLE.top, cz], [-Math.PI / 2, 0, Math.PI]);
  canvas(ctop, [-CONSOLE.half, CONSOLE.half], [cz0 - cz, cz1 - cz], 1400, (pen, w, h, to) => drawConsole(pen, w, h, (x, z) => to(-x, z - cz)));
  const cstuds = frame(fixed, [0, CONSOLE.top, cz], [-Math.PI / 2, 0, Math.PI]);
  for (const [x, z] of CONSOLE_KNOBS) knob(cstuds, -x, z - cz, 0.012, mats, x * 9);
  for (const [x, z] of CONSOLE_TOGGLES) toggle(cstuds, -x, z - cz, mats, 0.35);
  edge(cstuds, 0, 0, [CONSOLE.half * 2 - 0.009, cz1 - cz0 - 0.009], mats, 0.012, 0.009, mats.case, 0.016);
  for (const [z0, z1] of CONSOLE_PLATES) fitted(cstuds, 0, (z0 + z1) / 2 - cz, [CONSOLE.half * 2 - 0.022, z1 - z0], mats);

  // The two chrome throttles with gold collars (32), in their slots, on one pivot across.
  const throttle = group(zone, THROTTLES.at, 'ij-throttle');
  throttle.rotation.x = THROW.rest;
  pin(throttle, 0.012, 0.012, THROTTLES.apart + 0.04, mats.case, 0, 0, 0, 18).rotation.z = Math.PI / 2;
  const long = THROTTLES.long;
  for (const side of [-1, 1]) {
    const x = (side * THROTTLES.apart) / 2;
    cyl(throttle, 0.0105, 0.0105, long - 0.04, mats.chrome, x, (long - 0.04) / 2, 0, 18, false);
    pin(throttle, 0.0125, 0.0125, 0.032, mats.collar, x, 0.035, 0, 20, 0.002);
    if (side > 0) {
      // The port lever's chunky ribbed grip with its catch (32).
      eased(throttle, 0.032, 0.05, 0.052, mats.chrome, x + 0.006, long - 0.02, 0.006, 0.009, 3);
      for (const k of [-1, 0, 1]) eased(throttle, 0.036, 0.006, 0.054, mats.chrome, x + 0.006, long - 0.008 + k * 0.012, 0.006, 0.0029, 2);
      eased(throttle, 0.012, 0.014, 0.01, mats.black, x + 0.024, long - 0.024, 0.02, 0.003, 2);
    } else {
      eased(throttle, 0.026, 0.04, 0.03, mats.chrome, x, long - 0.022, 0, 0.007, 3);
      eased(throttle, 0.028, 0.008, 0.032, mats.case, x, long - 0.004, 0, 0.0035, 2);
    }
  }
  pick(throttle, THROTTLES.apart + 0.08, long + 0.04, 0.09, 0, long / 2, 0);
  // The yellow-and-black placard, standing on the pilot's side of the slots, facing him.
  const placard = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.075), wear(new THREE.MeshStandardMaterial({ map: canvasTex(400, 150, drawPlacard), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 }), { ...WEAR.face, fill: 3 }));
  placard.position.set(-THROTTLES.apart / 2 - 0.035, CONSOLE.top + 0.0375, (QUADRANT.z[0] + QUADRANT.z[1]) / 2);
  placard.rotation.y = -Math.PI / 2;
  fixed.add(placard);

  // The invisibility switch (SWITCH): a chrome bat lever under a red flip guard, its lamp beside.
  const vis = group(zone, [SWITCH[0], CONSOLE.top, SWITCH[2]], 'ij-visibility');
  eased(vis, 0.03, 0.012, 0.03, mats.black, 0, 0.006, 0.006, 0.003, 2);
  const lever = group(vis, [0, 0.012, 0.006]);
  turned(lever, [[0.0035, 0], [0.0038, 0.015], [0.0055, 0.03], [0.0065, 0.034], [0.0064, 0.037], [0.0048, 0.0395], [0, 0.0402]], mats.chrome, 0, 0, 0, 18);
  lever.rotation.x = FLIP.on;                      // on as the jet stands: it is invisible
  const guard = group(vis, [0, 0.012, -0.012]);
  eased(guard, 0.04, 0.004, 0.046, mats.red, 0, 0.048, 0.023, 0.0019, 2);
  for (const s of [-1, 1]) eased(guard, 0.004, 0.048, 0.046, mats.red, s * 0.018, 0.0245, 0.023, 0.0019, 2);
  guard.rotation.x = -1.6;                         // and its guard up
  const visLamp = pin(vis, 0.008, 0.008, 0.008, lit('#2A2440'), 0.035, 0.004, 0.03, 18, 0.003);
  const lens = rim(0.008, mats.chrome, 20);
  lens.position.set(0.035, 0, 0.03);
  vis.add(lens);
  pick(vis, 0.12, 0.08, 0.1, 0, 0.03, 0);

  // ---- the side consoles (SIDES, 31, 34) ----
  const [sz0, sz1] = SIDES.z;
  const sz = (sz0 + sz1) / 2;
  const [rz0, rz1] = RISER.z;
  const rh = RISER.top - SIDES.top;
  for (const side of [-1, 1]) {
    const cx = side * SIDE.mid;
    const where = side < 0 ? 'right' : 'left';
    const across = (x) => -(x - cx);
    eased(fixed, SIDE.w, SIDES.top - FLOOR, sz1 - sz0, mats.body, cx, (SIDES.top + FLOOR) / 2, sz, 0.016, 3);
    const top = frame(zone, [cx, SIDES.top, sz], [-Math.PI / 2, 0, Math.PI]);
    canvas(top, [-SIDE.w / 2, SIDE.w / 2], [sz0 - sz, rz0 - sz], 1400, (pen, w, h, to) => drawSide(side)(pen, w, h, (x, z) => to(across(x), z - sz)));
    const st = frame(fixed, [cx, SIDES.top, sz], [-Math.PI / 2, 0, Math.PI]);
    for (const [x, z] of SIDE_KNOBS[where]) knob(st, across(x), z - sz, 0.012, mats, x * 13);
    for (const [x, z] of SIDE_TOGGLES[where]) toggle(st, across(x), z - sz, mats, Math.abs(x * 71) % 1 > 0.5 ? 0.35 : -0.35);
    for (const [x, z] of SIDE_BUTTONS[where]) eased(st, 0.026, 0.02, 0.007, mats.button, across(x), z - sz, 0.0035, 0.0028);
    edge(st, 0, (sz0 + rz0) / 2 - sz, [SIDE.w - 0.009, rz0 - sz0 - 0.009], mats, 0.012, 0.009, mats.case, 0.016);
    for (const [z0, z1] of SIDE_PLATES[where]) fitted(st, 0, (z0 + z1) / 2 - sz, [SIDE.w * 0.92, z1 - z0], mats);
    // The riser at the forward end, its grey gauge plate facing the seat.
    eased(fixed, SIDE.w, rh, rz1 - rz0, mats.body, cx, SIDES.top + rh / 2, (rz0 + rz1) / 2, 0.016, 3);
    const face = frame(zone, [cx, SIDES.top + rh / 2, rz0 - 0.0006], [0, Math.PI, 0]);
    canvas(face, [-SIDE.w / 2, SIDE.w / 2], [-rh / 2, rh / 2], 1400, drawRiser(side), 0.2, 0);
    const rs = frame(fixed, [cx, SIDES.top + rh / 2, rz0 - 0.0006], [0, Math.PI, 0]);
    edge(rs, 0, 0, [SIDE.w - 0.009, rh - 0.009], mats, 0.007, 0.009, mats.body, 0.016);
    for (const [k, r] of RISER_GAUGES) {
      bezel(rs, side * (SIDE.w / 2 - k - 0.01), -0.02 * rh, r, mats, 24);
      dome(rs, side * (SIDE.w / 2 - k - 0.01), -0.02 * rh, r, mats);
    }
  }

  // The radio (RADIO) on the right console: its two knobs and its transmit lamp.
  const radio = group(zone, [RADIO[0], SIDES.top, RADIO[2]], 'ij-radio');
  const tuner = pin(radio, 0.014, 0.016, 0.014, mats.knob, -0.055, 0.007, -0.03, 20, 0.002);
  box(tuner, 0.0024, 0.001, 0.009, mats.mark, 0, 0.0072, 0.0055, false);
  pin(radio, 0.012, 0.014, 0.014, mats.knob, 0.055, 0.007, -0.03, 20, 0.002);
  const talk = eased(radio, 0.02, 0.006, 0.014, lit('#2A1C0C'), 0, 0.003, -0.035, 0.0025);
  pick(radio, SIDE.w, 0.05, 0.25, 0, 0.02, 0);

  // The autopilot's bank of bat-handle toggles (AUTOPILOT): the middle one engages it, its lamp
  // at the bank's inboard end.
  const autopilot = group(zone, [AUTOPILOT[0], SIDES.top, AUTOPILOT[2]], 'ij-autopilot');
  const row = frame(autopilot, [0, 0, 0], [-Math.PI / 2, 0, Math.PI]);
  let engage = null;
  for (const x of BANK) {
    const handle = toggle(row, -(x - AUTOPILOT[0]), 0, mats, -0.35, 1.25);
    if (x === AUTOPILOT[0]) engage = handle;
  }
  const apLamp = eased(autopilot, 0.014, 0.006, 0.02, lit('#2A2410'), 0.09, 0.003, 0, 0.0025);
  pick(autopilot, SIDE.w, 0.06, 0.16, 0, 0.02, 0);

  // ---- the stick (STICK, 33): a black grip with a red button, on a boot between the knees ----
  turned(fixed, [[0.07, 0], [0.07, 0.006], [0.064, 0.012], [0.057, 0.016], [0.062, 0.024], [0.06, 0.032], [0.049, 0.038], [0.052, 0.046], [0.05, 0.054], [0.039, 0.061], [0.041, 0.069], [0.038, 0.077], [0.028, 0.085], [0.03, 0.093], [0.027, 0.101], [0.02, 0.108], [0.018, 0.12]], mats.boot, ...STICK, 24);
  const stick = group(zone, STICK, 'ij-stick');
  const stem = 0.44;                                                                   // the grip's head stands level with the instruments behind it (33)
  cyl(stick, 0.013, 0.016, stem, mats.black, 0, stem / 2, 0, 18, false);
  const grip = group(stick, [0, stem, 0]);
  grip.rotation.x = 0.22;
  turned(grip, [[0.014, 0], [0.02, 0.002], [0.023, 0.007], [0.021, 0.014], [0.0205, 0.026], [0.0225, 0.036], [0.0215, 0.046], [0.0235, 0.056], [0.0225, 0.066], [0.0245, 0.076], [0.024, 0.1], [0.02, 0.112]], mats.black, 0, 0, 0, 22);   // swelling between the fingers
  eased(grip, 0.054, 0.046, 0.072, mats.black, 0, 0.118, 0.014, 0.018, 4).rotation.x = -0.12;
  pin(grip, 0.0095, 0.0095, 0.008, mats.red, 0.004, 0.143, 0.022, 20, 0.0025);         // the red button
  pin(grip, 0.0065, 0.0065, 0.012, mats.black, -0.016, 0.144, -0.008, 14, 0.002);      // the hat switch
  pin(grip, 0.005, 0.005, 0.01, mats.chrome, 0.014, 0.144, -0.012, 14, 0.002);         // the trim button
  eased(grip, 0.012, 0.03, 0.012, mats.chrome, 0, 0.06, 0.032, 0.004, 2).rotation.x = 0.3;  // the trigger
  eased(grip, 0.008, 0.012, 0.05, mats.chrome, -0.028, 0.03, -0.01, 0.0035, 2);        // the paddle

  bake(fixed);

  return {
    deck, throttle, lever, guard, visLamp, master, status, stick,
    trace: attitude.over, sweep: radar.over, crts: [attitude.face.material, radar.face.material],
    tuner, talk, engage, apLamp,
    invisible: true,
    flips: 0,
    now: 0,
    last: null,
    pushedAt: -Infinity,
    angle: THROW.rest,
    flip: FLIP.on,
    homing: false,
    outbound: true,
    jumpAt: null,
    phase: 'docked',
    sweepAngle: 0,
    scopeAt: -Infinity,
    screenAt: -Infinity,
    radioAt: -Infinity,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'ij-throttle',
    part: 'ij-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 0.4,
    // The push only gives: the rest of their throw comes as the jet lifts (idle).
    move: (p, own) => {
      if (!own?.throttle) return;
      own.pushedAt = own.now;
      own.angle = THROW.rest + THROW.push * (1 - (1 - p) ** 2);
      own.throttle.rotation.x = own.angle;
    },
  },
  {
    id: 'ij-autopilot',
    part: 'ij-autopilot',
    kind: 'switch',
    act: 'home',
    label: 'Autopilot: fly home to the hangar',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.engage) return;
      own.engage.rotation.x = 0.35 - 0.7 * smooth(p);
      if (p === 1) own.homing = true;
    },
  },
  {
    id: 'ij-radio',
    part: 'ij-radio',
    kind: 'switch',
    act: 'reply',
    label: 'Radio: answer the session',
    seconds: 0.6,
    move: (p, own) => {
      if (!own?.tuner) return;
      if (p === 0) own.radioAt = own.now;
      own.tuner.rotation.y = 1.2 * smooth(p);
    },
  },
  {
    id: 'ij-scope',
    part: 'ij-scope',
    kind: 'screen',
    act: 'scanner',
    label: 'Radar scopes: look outside',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p === 0) own.scopeAt = own.now;
    },
  },
  {
    id: 'ij-screen',
    part: 'ij-screen',
    kind: 'screen',
    act: 'sessions',
    label: 'Status screen: every session',
    seconds: 0.4,
    move: (p, own) => {
      if (own && p === 0) own.screenAt = own.now;
    },
  },
  {
    id: 'ij-visibility',
    part: 'ij-visibility',
    kind: 'switch',
    label: 'Invisibility: make the jet seen, or vanish again',
    tip: (own) => (own?.invisible ? 'Invisibility on: make the jet seen again' : 'Invisibility off: make the jet vanish'),
    seconds: 0.5,
    // Each click throws the switch once: the jet goes, or comes back (the entry's visibility()).
    move: (p, own, state) => {
      if (!own?.lever) return;
      const count = state?.count ?? 0;
      if (count !== own.flips) {
        own.flips = count;
        own.invisible = !own.invisible;
      }
    },
  },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}, all = {}) {
  if (!own?.deck) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const flying = ['lift', 'jump', 'vortex', 'drop', 'land'].includes(phase);
  const ease = (k) => Math.min(1, dt * k);

  // Which way the jet is flying: a lift from the berth goes out, a lift from orbit comes home.
  if (phase !== own.phase) {
    if (phase === 'lift') own.outbound = own.phase === 'docked';
    if (phase === 'jump' || phase === 'vortex') own.jumpAt = t;
    if (phase === 'docked') {
      own.homing = false;
      own.engage.rotation.x = 0.35;
    }
    own.phase = phase;
  }
  const p = own.jumpAt === null || !(phase === 'jump' || phase === 'vortex') ? 0 : clamp((t - own.jumpAt) / (own.outbound ? SECONDS.out : SECONDS.home));
  const roll = bank(p);

  // The scopes: the attitude trace rolls and climbs with the jet, the radar's sweep turns, spun
  // up for a moment and brighter when the scopes are worked.
  own.trace.rotation.z = -(0.9 * roll + 0.05 * Math.sin(t * 0.47));
  own.trace.position.y = onPanel(...SCOPES[0])[1] + (flying ? 0.012 * Math.sin(t * 0.3) : 0.004 * Math.sin(t * 0.6));
  const worked = Math.max(0, 1 - (t - own.scopeAt) / 1.5);
  own.sweepAngle += dt * (1.9 + 5 * worked);
  own.sweep.rotation.z = -own.sweepAngle;
  for (const material of own.crts) material.color.setScalar(0.86 + 0.3 * worked + 0.04 * Math.sin(t * 7.3));

  // The invisibility switch: the lever thrown toward the nose and the guard up while it is on;
  // its lamp violet as the jet goes, flickering while it breaks up or comes back.
  const jet = all?.jet ?? { hidden: own.invisible, gone: own.invisible ? 1 : 0 };
  own.flip += ((own.invisible ? FLIP.on : FLIP.off) - own.flip) * ease(10);
  own.lever.rotation.x = own.flip;
  own.guard.rotation.x = -1.6 * smooth(clamp((own.flip - FLIP.off) / (FLIP.on - FLIP.off)));
  const gone = jet.gone ?? 0;
  const flicker = gone > 0.002 && gone < 0.998 ? ((t * 11) % 1 < 0.5 ? 1 : 0.55) : 1;
  own.visLamp.material.color.set('#2A2440').lerp(VIOLET, (jet.hidden ? 0.35 + 0.65 * gone : gone) * flicker);

  // The throttles: given while the push holds, run to full through the lift and the climb, eased
  // back in orbit, closed on the berth.
  if (t - own.pushedAt > 0.4 || phase !== 'docked') {
    const span = THROW.full - THROW.rest;
    const give = THROW.push / span;
    let want = 0;
    if (phase === 'lift') want = give + (1 - give) * flight;
    else if (phase === 'jump' || phase === 'vortex') want = 1;
    else if (phase === 'drop' || phase === 'land') want = 0.35 + 0.65 * flight;
    else if (phase === 'orbit') want = 0.4;
    else if (t - own.pushedAt < 4) want = give;
    own.angle += (THROW.rest + span * want - own.angle) * ease(4);
    own.throttle.rotation.x = own.angle;
  }

  // The stick: a resting hand's drift, and the roll into the turn through the climb.
  const rock = flying ? 1.6 : 1;
  own.stick.rotation.x = rock * 0.025 * Math.sin(t * 0.8);
  own.stick.rotation.z = rock * 0.035 * Math.sin(t * 0.53) - 0.5 * roll;

  // The lamps: the master caution flashing while a session waits on the owner; the autopilot's
  // while it flies the jet home; the radio's while it talks.
  own.master.material.color.set(drive.cloister && (t * 2.4) % 1 < 0.55 ? '#FFB020' : '#3A2A0E');
  own.apLamp.material.color.set(own.homing ? '#FFC23A' : phase === 'orbit' ? PAL.phosphor : '#2A2410');
  const speak = Math.max(0, 1 - (t - own.radioAt) / 2.5);
  own.talk.material.color.set('#2A1C0C').lerp(AMBER, speak * (0.6 + 0.4 * Math.sin(t * 9)));

  // The status screen, brighter for a moment when worked, repainted when the sessions change.
  const bright = Math.max(0, 1 - (t - own.screenAt) / 1.2);
  own.status.screen.material.color.setScalar(0.82 + 0.4 * bright);
  const sessions = drive.sessions ?? [];
  repaint(own.status, JSON.stringify([phase, !!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status])]), drawSessions, { phase, sessions, empty: !!drive.empty });
}
