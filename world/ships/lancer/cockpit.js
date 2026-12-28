// The Lancer's cockpit, the one room of the inside, in the hull's own coordinates: the tub sunk in
// the fuselage with its ribbed walls, its floor, the rear bulkhead and the sill rails; the side
// consoles of switches, knobs and lit keys under their lit legends, the throttle on the left with its
// burner gate and the side stick on the right with its arm rest; the yellow-and-black canopy handle on
// the left sill aft; the main panel of three colour screens edged with soft keys (systems in blue,
// the radar in amber, the sessions in green), its standby dials and the gear lever on its left wing;
// the glare shield over it with the HUD and its green symbology; the canopy and windscreen frames seen
// from inside with their two mirrors; the grab handle on the windscreen arch and the handle on the
// sill that the climbs in and out are worked by; and the window round it all that shows the hangar,
// the burn and the planet.
//
// The look is the modern single-seat fighter's (refs/lancer, frames 25 to 28): grey consoles and
// tub, a near-black panel and glare shield, green, amber and blue screen light, black grips, and the
// yellow-and-black striped handles. Every plate is drawn once into one atlas and only its
// lettering is lit from within, so the many small parts draw in a few calls; the screens and the HUD each have a canvas of their own
// that idle paints again when what they show changes.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the areas of the floor plan it builds, and no doorways
//   build({ zones })                builds into zones.cockpit and returns what idle moves
//   controls                        the controls in it
//   idle(t, own, drive)             every frame aboard
//   doors(ajar, own, hull)          the room's canopy follows the hull's
//   cockpit(g, m, hull)             what it adds round the hull while boarding (nothing)
//   outside(g, m)                   what is seen of the cockpit through the shut glass from the deck
import { THREE, std, basic, box, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { between, hinge } from '../stock.js';
import {
  SILL_AREA, SEAT_AREA, HELM, HINGE, OPEN, TIMING, TUB, PIT, CONSOLE, PANEL, GLARE, HUD, THROTTLE, STICK,
  CANOPY_HANDLE, GRAB, HANDLE, STATUS, LANDING, LAMP, GEAR_LEVER, MIRRORS, SILL, CANOPY, LADDER,
} from './plan.js';
import {
  PAL, FACE, STENCIL, CODE, batch, hash, glassShape, canopyRows, screenRows, canopyFrame, screenFrame, hazard, badge,
} from './kit.js';
import { shine, SECONDS } from './burn.js';

export const AREAS = [SILL_AREA, SEAT_AREA];
export const DOORWAYS = [];

const TAU = Math.PI * 2;
const ONE = new THREE.Vector3(1, 1, 1);
const SHELL = { r: 3.2, detail: 2 };               // the window round the eye: 320 triangles
// The cockpit's second lamp, a cool fill high over the hood's lip that lights the hood, the panel and
// the consoles where the warm lamp over the seat reaches them least, and its air: one hemisphere light, the hangar's tone.
const FILL = { at: [0, 3.30, 2.70], color: '#D6E2EE', power: 1.8, reach: 2.0, decay: 1.5 };
const AIR = { sky: '#B8C4D2', ground: '#3E4652', power: 0.9 };
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });

// The cockpit's own tones beside the ship's palette: the consoles' and walls' greys (frames 25 to
// 28), the near-black of the bezels and the glare shield, the grips, the plates' paint.
const TONE = {
  console: '#6A737C',
  wall: '#5C646C',
  rib: '#4B525A',
  floor: '#3C4248',
  bezel: '#1B1F23',
  glare: '#26292E',
  grip: '#1E2124',
  leather: '#2A2C2E',
  plate: '#5A6169',
  face: '#4D545B',
  dark: '#272B30',
  ink: '#ECEFF1',
};

// The screens' colours: their light, their dim tint, and the ground they are drawn on.
const GLOW = {
  blue: { hue: PAL.blue, dim: '#2B5C80', ground: '#020910' },
  amber: { hue: PAL.amber, dim: '#7A5410', ground: '#0D0702' },
  green: { hue: PAL.green, dim: '#1F6B3C', ground: '#020B06' },
};
const PHASE = { docked: 'ON DECK', lift: 'TAKE OFF', jump: 'BURN', vortex: 'BURN', drop: 'CLIMB OUT', land: 'RECOVERY', orbit: 'IN ORBIT' };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };

///////////////
// Measurements
///////////////

const turn = (rx = 0, ry = 0, rz = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn(rx, ry, rz), ONE);

// The main panel's own frame: x as the hull's (+x the pilot's left), y up its face as it leans back,
// z into it. A point `out` metres proud of the face toward the pilot is at z = -out.
const FACE_MID = (PANEL.y[0] + PANEL.y[1]) / 2;
const FACE_AT = at(0, FACE_MID, PANEL.face, PANEL.tilt);
const FACE_HIGH = (PANEL.y[1] - PANEL.y[0]) / 2 / Math.cos(PANEL.tilt) + 0.004;  // half the face's height along it
const onFace = (x, y, out = 0, rx = 0, ry = 0) => FACE_AT.clone().multiply(at(x, y, -out, rx, ry));
const facePoint = (x, y, out = 0) => new THREE.Vector3(x, y, -out).applyMatrix4(FACE_AT);
// A plate laid on top of a console: facing up, its lettering's top toward the nose.
const UP = [-Math.PI / 2, Math.PI];

// The three screens on the panel: the middle of each bezel across the face, and what it shows. The
// right one is the room's monitor (plan.js STATUS); the gear lever stands on the left wing outboard.
const BEZEL = { w: 0.195, h: 0.21, deep: 0.02 };
const DISPLAY = { size: 0.145, rise: 0.012, px: 320 };
// `keys` are the legends of its soft keys, read from the top and from the left: one down the left
// side, one down the right, one along the foot, and so on.
const SCREENS = [
  { id: 'systems', x: 0.2025, glow: GLOW.blue, keys: ['RPM', 'FUL', 'ENG', 'EGT', 'OXY', 'HYD', 'OIL', 'BAT', 'ELE', 'NOZ', 'AIR', 'GER', 'FLT', 'TST', 'CHK'] },
  { id: 'radar', x: 0, glow: GLOW.amber, keys: ['SRC', '10', 'AZ', 'TRK', '20', 'EL', 'ACM', '40', 'STB', 'GND', '80', 'FRZ', 'SIL', '160', 'CLR'] },
  { id: 'sessions', x: -0.2025, glow: GLOW.green, keys: ['1', '6', 'MSG', '2', '7', 'NET', '3', '8', 'LOG', '4', '9', 'ACK', '5', '10', 'ALL'] },
];
const KEY = 0.017;                                  // a soft key's face
const CAP = '#1E2A24';                              // the paint of every key's cap
const PITCH = 0.027;                                // soft keys' spacing

// The throttle's travel along its slot from idle: military power, the burner gate, full burner.
const TRAVEL = { mil: 0.042, gate: 0.056, burner: 0.085 };
// The gear lever's throw about its pivot on the panel, down and up.
const GEAR = { down: -0.5, up: 0.45 };

///////////////
// Drawing
///////////////

const px = (n) => `${Math.max(6, Math.round(n))}px`;

// A dzus fastener: a slotted round head.
function fastener(pen, x, y, r) {
  pen.fillStyle = '#7C838B';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A2E33';
  pen.lineWidth = Math.max(1, r * 0.35);
  pen.beginPath();
  pen.moveTo(x - r * 0.7, y - r * 0.2);
  pen.lineTo(x + r * 0.7, y + r * 0.2);
  pen.stroke();
}

// A plate's face: its paint, a fastener in each corner and its title along the
// top edge, in white lettering that glows as the panel lighting does.
function plateFace(pen, w, h, title = '', tone = TONE.plate, across = 0.5) {
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  const r = Math.max(2.5, Math.min(w, h) * 0.024);
  for (const [x, y] of [[r * 2.2, r * 2.2], [w - r * 2.2, r * 2.2], [r * 2.2, h - r * 2.2], [w - r * 2.2, h - r * 2.2]]) fastener(pen, x, y, r);
  if (title) {
    const size = Math.max(9, Math.min(h * 0.09, w * 0.11));
    const room = (Math.min(across, 1 - across) * 2 * w) - r * 10;
    text(pen, title, w * across, r * 2.2 + size * 0.36, { font: fitFont(pen, title, room, size, STENCIL, 700, 1), color: TONE.ink, align: 'center', base: 'middle', track: '1px' });
  }
}

// A legend centred at x, y, no wider than `room` pixels.
function legend(pen, words, x, y, size, room, color = TONE.ink) {
  text(pen, words, x, y, { font: fitFont(pen, words, room, Math.max(8, Math.round(size)), STENCIL, 700, 0), color, align: 'center', base: 'middle' });
}

// Yellow and black stripes round a guarded switch, a frame w by h centred at x, y.
function guardMark(pen, x, y, w, h) {
  hazard(pen, x - w / 2, y - h / 2, w, h, 5);
  pen.fillStyle = TONE.dark;
  pen.fillRect(x - w * 0.3, y - h * 0.3, w * 0.6, h * 0.6);
}

// A round dial drawn on a plate: its black face, the scale, the needle at `k` of the way round and
// its name.
function dial(pen, x, y, r, name, k = 0.3) {
  pen.fillStyle = '#0E1012';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#E8ECEE';
  for (let i = 0; i <= 10; i += 1) {
    const a = -Math.PI * 1.25 + (i / 10) * Math.PI * 1.5;
    const long = i % 2 === 0 ? 0.22 : 0.12;
    pen.lineWidth = Math.max(1, r * (i % 2 === 0 ? 0.05 : 0.03));
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
    pen.lineTo(x + Math.cos(a) * r * (0.86 - long), y + Math.sin(a) * r * (0.86 - long));
    pen.stroke();
  }
  text(pen, name, x, y + r * 0.42, { font: `700 ${px(r * 0.3)} ${STENCIL}`, color: '#E8ECEE', align: 'center', base: 'middle' });
  const a = -Math.PI * 1.25 + k * Math.PI * 1.5;
  pen.strokeStyle = '#F4F6F2';
  pen.lineWidth = Math.max(1.5, r * 0.07);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74);
  pen.stroke();
}

// The standby attitude: the sky over the ground, the pitch bars, the wings.
function attitude(pen, x, y, r) {
  pen.save();
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.clip();
  pen.fillStyle = '#3F7FC8';
  pen.fillRect(x - r, y - r, r * 2, r);
  pen.fillStyle = '#8A5A34';
  pen.fillRect(x - r, y, r * 2, r);
  pen.strokeStyle = '#F2F2F2';
  pen.lineWidth = Math.max(1, r * 0.05);
  for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const half = k === 0 ? 1 : Math.abs(k) > 0.3 ? 0.35 : 0.2;
    pen.beginPath();
    pen.moveTo(x - r * half, y + k * r);
    pen.lineTo(x + r * half, y + k * r);
    pen.stroke();
  }
  pen.restore();
  pen.strokeStyle = '#FFB627';
  pen.lineWidth = Math.max(2, r * 0.09);
  pen.beginPath();
  pen.moveTo(x - r * 0.6, y);
  pen.lineTo(x - r * 0.18, y);
  pen.lineTo(x, y + r * 0.14);
  pen.lineTo(x + r * 0.18, y);
  pen.lineTo(x + r * 0.6, y);
  pen.stroke();
}

// The Lancer from above, its own shape: the needle nose, the canards, the forward-swept wings with
// the cannon at their tips, the fin's root. Drawn in `color` at x, y, `s` pixels a metre, nose up.
function planform(pen, x, y, s, color) {
  const p = (a, b) => [x - a * s, y - b * s];
  pen.strokeStyle = color;
  pen.lineWidth = Math.max(1, s * 0.12);
  pen.beginPath();
  for (const [a, b] of [[0, 8.8], [0.62, 5.6], [0.8, 2.0], [0.9, -1.6], [5.8, 1.0], [5.8, -0.55], [0.95, -6.3], [0.75, -8.6], [-0.75, -8.6], [-0.95, -6.3], [-5.8, -0.55], [-5.8, 1.0], [-0.9, -1.6], [-0.8, 2.0], [-0.62, 5.6]]) {
    pen.lineTo(...p(a, b));
  }
  pen.closePath();
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(...p(side * 1.0, 1.0));
    pen.lineTo(...p(side * 2.9, -0.15));
    pen.lineTo(...p(side * 2.9, -0.7));
    pen.stroke();
    pen.beginPath();
    pen.moveTo(...p(side * 5.95, 0.9));
    pen.lineTo(...p(side * 5.95, 3.9));
    pen.stroke();
  }
}

// Lines across a screen, as a raster shows them.
function raster(pen, w, h) {
  pen.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// A screen's ground: its colour, a soft bloom, its title bar and the phase on the right.
function screenGround(pen, w, h, glow, title, right) {
  pen.fillStyle = glow.ground;
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.75);
  bloom.addColorStop(0, `${glow.dim}55`);
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  const u = w / 320;
  pen.fillStyle = `${glow.dim}66`;
  pen.fillRect(0, 0, w, 34 * u);
  text(pen, title, 10 * u, 18 * u, { font: `700 ${px(22 * u)} ${FACE}`, color: glow.hue, base: 'middle', track: '2px' });
  if (right) text(pen, right, w - 10 * u, 18 * u, { font: fitFont(pen, right, w * 0.5, Math.round(18 * u), FACE, 700, 1), color: '#EAF4FF', align: 'right', base: 'middle' });
}

// The left screen, the systems: the engine's speed and heat on two arcs, the fuel, the oxygen and the
// battery, and the Lancer from above with its gear.
function drawSystems(pen, w, h, view) {
  const glow = GLOW.blue;
  const u = w / 320;
  screenGround(pen, w, h, glow, 'SYSTEMS', PHASE[view.phase] ?? 'ON DECK');
  const arc = (cx, cy, r, k, name, value) => {
    pen.lineWidth = 10 * u;
    pen.strokeStyle = `${glow.dim}AA`;
    pen.beginPath();
    pen.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
    pen.stroke();
    pen.strokeStyle = k > 0.93 ? '#FFB347' : glow.hue;
    pen.beginPath();
    pen.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.max(0.002, Math.min(1, k))));
    pen.stroke();
    text(pen, value, cx, cy + 2 * u, { font: `700 ${px(26 * u)} ${FACE}`, color: '#EAF4FF', align: 'center', base: 'middle' });
    text(pen, name, cx, cy + r * 0.86, { font: `700 ${px(16 * u)} ${FACE}`, color: glow.hue, align: 'center', base: 'middle', track: '1px' });
  };
  arc(62 * u, 98 * u, 42 * u, view.rpm / 110, 'RPM %', `${Math.round(view.rpm)}`);
  arc(62 * u, 198 * u, 42 * u, view.egt / 950, 'EGT C', `${Math.round(view.egt)}`);
  const bars = [['FUEL', view.fuel, `${(view.fuel * 5.2).toFixed(1)} T`], ['OXY', 0.96, '96 %'], ['BATT', 0.88, '28 V']];
  bars.forEach(([name, k, value], i) => {
    const y = 262 * u + i * 19 * u;
    text(pen, name, 14 * u, y, { font: `700 ${px(15 * u)} ${FACE}`, color: glow.hue, base: 'middle' });
    pen.strokeStyle = glow.dim;
    pen.lineWidth = 1.5 * u;
    pen.strokeRect(62 * u, y - 6 * u, 170 * u, 12 * u);
    pen.fillStyle = k < 0.2 ? '#FFB347' : glow.hue;
    pen.fillRect(62 * u, y - 6 * u, 170 * u * k, 12 * u);
    text(pen, value, w - 10 * u, y, { font: `600 ${px(15 * u)} ${FACE}`, color: '#EAF4FF', align: 'right', base: 'middle' });
  });
  // The Lancer from above, and its three wheels: green down, dark up, amber between.
  planform(pen, 220 * u, 138 * u, 8.2 * u, glow.hue);
  const wheel = view.gear > 0.95 ? '#52FF8A' : view.gear < 0.05 ? '#24323C' : '#FFB627';
  pen.fillStyle = wheel;
  for (const [x, z] of [[0, 5.0], [1.62, -3.4], [-1.62, -3.4]]) pen.fillRect(220 * u - x * 8.2 * u - 4 * u, 138 * u - z * 8.2 * u - 4 * u, 8 * u, 8 * u);
  const word = view.gear > 0.95 ? 'GEAR DN' : view.gear < 0.05 ? 'GEAR UP' : 'GEAR';
  text(pen, word, 220 * u, 228 * u, { font: `700 ${px(16 * u)} ${FACE}`, color: wheel === '#24323C' ? glow.hue : wheel, align: 'center', base: 'middle', track: '1px' });
  raster(pen, w, h);
}

// The middle screen, the radar: a fan of range rings and bearings, the sweep crossing it, and every
// session of the space as a contact on it, blinking red while it waits on the owner.
function drawRadar(pen, w, h, view) {
  const glow = GLOW.amber;
  const u = w / 320;
  screenGround(pen, w, h, glow, 'RDR', view.phase === 'docked' ? 'STBY  40' : 'SRCH  80');
  const cx = w / 2;
  const cy = h - 16 * u;
  const R = h - 58 * u;
  const spread = Math.PI / 3;
  pen.strokeStyle = `${glow.dim}DD`;
  pen.lineWidth = 1.5 * u;
  for (const k of [0.25, 0.5, 0.75, 1]) {
    pen.beginPath();
    pen.arc(cx, cy, R * k, -Math.PI / 2 - spread, -Math.PI / 2 + spread);
    pen.stroke();
  }
  for (const a of [-1, -0.5, 0, 0.5, 1]) {
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.sin(a * spread) * R, cy - Math.cos(a * spread) * R);
    pen.stroke();
  }
  // The sweep and the glow it leaves behind it.
  const sweep = Math.sin(view.t * 1.3) * spread;
  const back = Math.cos(view.t * 1.3) >= 0 ? 1 : -1;
  for (let i = 5; i >= 0; i -= 1) {
    const a = sweep - back * i * 0.04;
    pen.strokeStyle = i === 0 ? glow.hue : `${glow.hue}${(48 - i * 7).toString(16).padStart(2, '0')}`;
    pen.lineWidth = (i === 0 ? 2.6 : 6) * u;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R);
    pen.stroke();
  }
  // The contacts: a session each, at a bearing and range of its own.
  view.sessions.slice(0, 9).forEach((entry, i) => {
    const a = (hash(i * 7 + 3) * 1.6 - 0.8) * spread;
    const r = R * (0.3 + 0.62 * hash(i * 13 + 5));
    const x = cx + Math.sin(a) * r;
    const y = cy - Math.cos(a) * r;
    const waits = entry.status === 'blocked';
    if (waits && Math.floor(view.t * 3) % 2) return;
    pen.fillStyle = waits ? '#FF5A36' : glow.hue;
    pen.fillRect(x - 5 * u, y - 5 * u, 10 * u, 10 * u);
    pen.strokeStyle = pen.fillStyle;
    pen.lineWidth = 1.6 * u;
    pen.beginPath();
    pen.moveTo(x, y - 5 * u);
    pen.lineTo(x, y - 13 * u);
    pen.stroke();
  });
  text(pen, `${view.sessions.length} TRK`, 10 * u, h - 14 * u, { font: `700 ${px(16 * u)} ${FACE}`, color: glow.hue, base: 'middle' });
  raster(pen, w, h);
}

// The right screen, the sessions: each with its state, or how to start a space.
function drawSessions(pen, w, h, view) {
  const glow = GLOW.green;
  const u = w / 320;
  screenGround(pen, w, h, glow, 'SESSIONS', PHASE[view.phase] ?? 'ON DECK');
  if (view.empty) {
    ['No space yet:', 'press Shift N'].forEach((line, i) => text(pen, line, w / 2, h * (0.46 + i * 0.14), { font: fitFont(pen, line, w * 0.86, Math.round(30 * u), FACE, 700, 0), color: '#E8FFF0', align: 'center', base: 'middle' }));
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, h * 0.55, { font: `700 ${px(28 * u)} ${FACE}`, color: glow.hue, align: 'center', base: 'middle', track: '2px' });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - 44 * u) / most;
    shown.forEach((entry, i) => {
      const y = 44 * u + slot * (i + 0.5);
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(16 * u, y, 6 * u, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      const wordFont = fitFont(pen, word, 96 * u, Math.round(17 * u), FACE, 700, 0);
      pen.font = wordFont;
      const room = w - 42 * u - pen.measureText(word).width - 14 * u;
      const name = `${i + 1} ${entry.name ?? ''}`;
      text(pen, name, 28 * u, y, { font: fitFont(pen, name, room, Math.round(22 * u), FACE, 700, 0), color: '#E8FFF0', base: 'middle' });
      text(pen, word, w - 8 * u, y, { font: wordFont, color: hue, align: 'right', base: 'middle' });
    });
    if (view.sessions.length > most) {
      text(pen, `+ ${view.sessions.length - shown.length} MORE`, 28 * u, 44 * u + slot * (most - 0.5), { font: `700 ${px(18 * u)} ${FACE}`, color: glow.hue, base: 'middle', track: '1px' });
    }
  }
  raster(pen, w, h);
}

// The HUD's symbology on its combiner, conformal with the view through it: the horizon and the
// pitch ladder at their true angles, the flight path marker and the waterline, the speed and the
// altitude in their boxes, the mode, and the heading scale along the foot. The combiner's top
// stands about 2 degrees over the eye's level and its foot about 8 under it.
const HUD_SPAN = [2.3, -8.0];                       // degrees over the eye's level at the combiner's top and its foot
function drawHud(pen, w, h, view) {
  pen.clearRect(0, 0, w, h);
  const color = PAL.hud;
  const u = w / 360;
  const deg = h / (HUD_SPAN[0] - HUD_SPAN[1]);
  const level = HUD_SPAN[0] * deg;                  // where the eye's level crosses the glass
  const cx = w / 2;
  pen.strokeStyle = color;
  pen.fillStyle = color;
  pen.lineWidth = 2.4 * u;
  // The pitch ladder: a rung every 5 degrees, the horizon full across with a gap for the marker.
  for (let p = -30; p <= 40; p += 5) {
    const y = level + (view.pitch - p) * deg;
    if (y < 10 * u || y > h - 64 * u) continue;
    const half = p === 0 ? w * 0.46 : w * 0.22;
    const gap = w * 0.08;
    pen.setLineDash(p < 0 ? [8 * u, 6 * u] : []);
    pen.beginPath();
    pen.moveTo(cx - half, y);
    pen.lineTo(cx - gap, y);
    pen.moveTo(cx + gap, y);
    pen.lineTo(cx + half, y);
    if (p !== 0) {
      const tip = p > 0 ? 9 * u : -9 * u;
      pen.moveTo(cx - half, y);
      pen.lineTo(cx - half, y + tip);
      pen.moveTo(cx + half, y);
      pen.lineTo(cx + half, y + tip);
    }
    pen.stroke();
    pen.setLineDash([]);
    if (p !== 0) {
      text(pen, `${Math.abs(p)}`, cx - half - 6 * u, y, { font: `600 ${px(16 * u)} ${FACE}`, color, align: 'right', base: 'middle' });
      text(pen, `${Math.abs(p)}`, cx + half + 6 * u, y, { font: `600 ${px(16 * u)} ${FACE}`, color, base: 'middle' });
    }
  }
  // The flight path marker: a ring with wings and a fin, a little up the ladder on the climb.
  const fy = level + Math.min(4, view.pitch * 0.35) * deg;
  pen.lineWidth = 2.6 * u;
  pen.beginPath();
  pen.arc(cx, fy, 10 * u, 0, TAU);
  pen.moveTo(cx - 10 * u, fy);
  pen.lineTo(cx - 26 * u, fy);
  pen.moveTo(cx + 10 * u, fy);
  pen.lineTo(cx + 26 * u, fy);
  pen.moveTo(cx, fy - 10 * u);
  pen.lineTo(cx, fy - 19 * u);
  pen.stroke();
  // The waterline: where the nose points.
  const wy = level + 1.2 * deg;
  pen.beginPath();
  pen.moveTo(cx - 18 * u, wy);
  pen.lineTo(cx - 9 * u, wy);
  pen.lineTo(cx - 4.5 * u, wy + 7 * u);
  pen.lineTo(cx, wy);
  pen.lineTo(cx + 4.5 * u, wy + 7 * u);
  pen.lineTo(cx + 9 * u, wy);
  pen.lineTo(cx + 18 * u, wy);
  pen.stroke();
  // The speed and the altitude in their boxes, the mode and the load under the speed.
  const boxAt = (x, words, align) => {
    pen.lineWidth = 2 * u;
    pen.strokeRect(x - 36 * u, wy + 22 * u, 72 * u, 28 * u);
    text(pen, words, x + (align === 'right' ? 31 : -31) * u, wy + 37 * u, { font: fitFont(pen, words, 64 * u, Math.round(20 * u), FACE, 700, 0), color, align, base: 'middle' });
  };
  boxAt(50 * u, `${Math.round(view.speed)}`, 'right');
  boxAt(w - 50 * u, view.alt >= 1000 ? `${(view.alt / 1000).toFixed(1)}K` : `${Math.round(view.alt)}`, 'left');
  text(pen, view.mode, 16 * u, wy + 70 * u, { font: `700 ${px(16 * u)} ${FACE}`, color, base: 'middle' });
  text(pen, `G ${view.g.toFixed(1)}`, 16 * u, wy + 90 * u, { font: `600 ${px(15 * u)} ${FACE}`, color, base: 'middle' });
  // The heading scale along the foot, and the caret under it.
  const base = h - 30 * u;
  const spacing = 26 * u;
  for (let k = -6; k <= 6; k += 1) {
    const heading = Math.round(view.heading / 5) * 5 + k * 5;
    const x = cx + ((heading - view.heading) / 5) * spacing;
    if (x < 54 * u || x > w - 54 * u) continue;
    const round = ((heading % 360) + 360) % 360;
    const major = round % 10 === 0;
    pen.lineWidth = 1.8 * u;
    pen.beginPath();
    pen.moveTo(x, base);
    pen.lineTo(x, base - (major ? 11 : 6) * u);
    pen.stroke();
    if (major) text(pen, String(round / 10).padStart(2, '0'), x, base - 20 * u, { font: `600 ${px(14 * u)} ${FACE}`, color, align: 'center', base: 'middle' });
  }
  pen.beginPath();
  pen.moveTo(cx, base + 2 * u);
  pen.lineTo(cx - 6 * u, base + 12 * u);
  pen.lineTo(cx + 6 * u, base + 12 * u);
  pen.closePath();
  pen.fill();
}

// A mirror's glass: what lies behind the seat, small: the spine running back to the fin in the
// Lancer's red, the canopy's rear arch, the top of the headbox, and the shine across the glass.
function drawMirror(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#A3B6C6');
  sky.addColorStop(0.55, '#738494');
  sky.addColorStop(1, '#414B55');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8D959C';
  pen.beginPath();
  pen.moveTo(w * 0.2, h);
  pen.lineTo(w * 0.47, h * 0.5);
  pen.lineTo(w * 0.53, h * 0.5);
  pen.lineTo(w * 0.8, h);
  pen.fill();
  pen.fillStyle = PAL.accent;
  pen.beginPath();
  pen.moveTo(w * 0.47, h * 0.52);
  pen.lineTo(w * 0.5, h * 0.12);
  pen.lineTo(w * 0.56, h * 0.12);
  pen.lineTo(w * 0.55, h * 0.52);
  pen.fill();
  pen.strokeStyle = '#22262A';
  pen.lineWidth = h * 0.08;
  pen.beginPath();
  pen.ellipse(w / 2, h * 1.05, w * 0.44, h * 0.9, 0, Math.PI, TAU);
  pen.stroke();
  pen.fillStyle = '#2A2D31';
  pen.fillRect(w * 0.36, h * 0.78, w * 0.28, h * 0.22);
  pen.fillStyle = 'rgba(255,255,255,0.14)';
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(w * 0.3, 0);
  pen.lineTo(w * 0.1, h);
  pen.lineTo(0, h);
  pen.fill();
}

///////////////
// The atlas: every plate of the cockpit drawn on one canvas, its lettering lit from within
///////////////

// Only what is drawn as bright as the lettering glows (linear light: over the stripes' yellow, under
// the ink), so the paint round it is lit by the cockpit's lamps alone.
function inkLit(material) {
  const { onBeforeCompile: worn, customProgramCacheKey: key } = material;
  material.onBeforeCompile = (shader, renderer) => {
    worn.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
  vec3 inked = texture2D(emissiveMap, vEmissiveMapUv).rgb;
  totalEmissiveRadiance *= inked * smoothstep(0.81, 0.84, max(inked.r, max(inked.g, inked.b)));
#endif`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}-lancer-ink`;
}

// Plates are cut from one canvas, WIDTH wide, in rows as they are asked for; each comes back as a
// flat geometry w by h metres whose uv points at its place, measured as if the canvas were TALL
// high; `rim` metres are cut off its edge all round, for the rounded edge of what it lies on to
// show, with the drawing left at its size. paint() draws them all once every plate is known, on a canvas only as tall as they need, and
// stretches the texture's v to match.
const WIDTH = 2048;
const TALL = 2048;
function atlas() {
  const lots = [];
  let x = 2;
  let y = 2;
  let row = 0;
  const material = std('#FFFFFF', { rough: 0.62, metal: 0.08, flat: false });
  material.emissive.set('#FFFFFF');
  material.emissiveIntensity = 0.45;
  wear(material, { ...KEPT, ...ENAMEL, fill: 2.2 });
  inkLit(material);
  function plate(w, h, draw, ppm = 800, rim = 0) {
    let pw = Math.max(4, Math.round(w * ppm));
    let ph = Math.max(4, Math.round(h * ppm));
    if (pw > WIDTH - 4) {
      ph = Math.round((ph * (WIDTH - 4)) / pw);
      pw = WIDTH - 4;
    }
    if (x + pw + 2 > WIDTH) {
      x = 2;
      y += row + 3;
      row = 0;
    }
    const spot = { x, y: Math.min(y, TALL - ph - 2), w: pw, h: ph, draw };
    lots.push(spot);
    x += pw + 3;
    row = Math.max(row, ph);
    const geometry = new THREE.PlaneGeometry(w - rim * 2, h - rim * 2);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      const [s, t] = [0.5 + (uv.getX(i) - 0.5) * (1 - (rim * 2) / w), 0.5 + (uv.getY(i) - 0.5) * (1 - (rim * 2) / h)];
      uv.setXY(i, (spot.x + 0.5 + s * (pw - 1)) / WIDTH, 1 - (spot.y + 0.5 + (1 - t) * (ph - 1)) / TALL);
    }
    return geometry;
  }
  function paint() {
    const high = 2 ** Math.ceil(Math.log2(Math.min(TALL, y + row + 4)));
    const texture = canvasTex(WIDTH, high, (pen) => {
      pen.fillStyle = TONE.plate;
      pen.fillRect(0, 0, WIDTH, high);
      for (const spot of lots) {
        pen.save();
        pen.translate(spot.x, spot.y);
        pen.beginPath();
        pen.rect(0, 0, spot.w, spot.h);
        pen.clip();
        spot.draw(pen, spot.w, spot.h);
        pen.restore();
      }
    });
    texture.repeat.set(1, TALL / high);
    texture.offset.set(0, 1 - TALL / high);
    material.map = texture;
    material.emissiveMap = texture;
    material.needsUpdate = true;
    return high;
  }
  return { plate, paint, material };
}

///////////////
// Building
///////////////

// The photographed grain each surface wears (wear.js) over the colour it has: a fighter in service,
// its enamel rubbed and a little grimed, its hood under matt cloth, its step and heel floor non-slip.
const KEPT = { ship: 'lancer', room: 'room', ahead: 0, scale: 1.2, grime: 0.3, chips: 0, relief: 0.14, spread: 0.16, dirt: '#1B1F26', fill: 1.6 };
const ENAMEL = { set: 'plastic', setScale: 0.32, setStrength: [1.4, 3.2, 1.8] };
const BRUSHED = { set: 'metal', setScale: 0.2, setStrength: [1.5, 1.8, 1.4], mirror: 0.8 };
const GRAIN = {
  wall: { ...ENAMEL, fill: 2.6 },
  rib: { ...ENAMEL, chips: 0.006, mirror: 0.25 },
  console: { ...ENAMEL, chips: 0.004, mirror: 0.2, fill: 2.2 },
  panel: { ...ENAMEL, fill: 2.2 },
  floor: { set: 'plate', setScale: 0.4, setStrength: [1, 2, 1], grime: 0.45 },
  bezel: { ...ENAMEL, mirror: 0.3 },
  glare: { set: 'canvas', setScale: 0.13, setStrength: [3.4, 7, 1], grime: 0.3, fill: 7 },
  deck: { set: 'canvas', setScale: 0.13, setStrength: [3.4, 7, 1], grime: 0.3, fill: 15 },   // the hood's cloth past the arch, out of the lamps' reach
  key: { ...ENAMEL, fill: 2.2 },
  grip: { ...ENAMEL, setScale: 0.12, mirror: 0.35, grime: 0.15 },
  leather: { set: 'leather', setScale: 0.3, setStrength: [1, 5, 2], mirror: 0.2 },
  chrome: BRUSHED,
  step: { ...BRUSHED, chips: 0.01, mirror: 0.35, fill: 1.8 },
  tread: { set: 'grit', setScale: 0.3, setStrength: [0.9, 2.4, 1], grime: 0.4, fill: 1 },
  striped: { ...ENAMEL, grime: 0.35 },
  red: ENAMEL,
  white: ENAMEL,
};

// The materials of the room, made each time it is built, smooth-shaded so an eased edge rolls the light.
function materials() {
  const R = colours();
  for (const [name, grain] of Object.entries(GRAIN)) wear(R[name], { ...KEPT, ...grain });
  return R;
}
function colours() {
  const stripes = canvasTex(64, 64, (pen, w, h) => hazard(pen, 0, 0, w, h, 4));
  const striped = std('#FFFFFF', { rough: 0.55, flat: false });
  striped.map = stripes;
  const glass = basic(PAL.hud, { opacity: 0.07, side: THREE.DoubleSide, fog: false, depthWrite: false });
  return {
    wall: std(TONE.wall, { rough: 0.7, metal: 0.12, flat: false }),
    panel: std(TONE.plate, { rough: 0.62, metal: 0.08, flat: false }),
    step: std(TONE.rib, { rough: 0.55, metal: 0.35, flat: false }),
    tread: std(TONE.floor, { rough: 0.95, flat: false }),
    rib: std(TONE.rib, { rough: 0.6, metal: 0.2, flat: false }),
    console: std(TONE.console, { rough: 0.6, metal: 0.15, flat: false }),
    floor: std(TONE.floor, { rough: 0.92, flat: false }),
    bezel: std(TONE.bezel, { rough: 0.5, metal: 0.25, flat: false }),
    glare: std(TONE.glare, { rough: 0.95, metal: 0.05, flat: false }),
    deck: std(TONE.glare, { rough: 0.95, metal: 0.05, flat: false }),
    grip: std(TONE.grip, { rough: 0.32, metal: 0.15, flat: false }),
    leather: std(TONE.leather, { rough: 0.88, flat: false }),
    chrome: std('#B9C0C6', { rough: 0.25, metal: 0.85, flat: false }),
    knob: std('#141618', { rough: 0.4, metal: 0.1, flat: false }),
    white: std('#E6E9EB', { rough: 0.5, flat: false }),
    red: std(PAL.accent, { rough: 0.5, flat: false }),
    key: std(CAP, { rough: 0.45, metal: 0.1, flat: false }),
    striped,
    glass,
    lenses: new Map(),
  };
}

// A lamp's lens: coloured glass that is dark until lit, brightest where it faces the eye and dimmer
// round its rim, as a bulb behind a moulded cap is.
function glassLamp() {
  const material = std('#000000', { rough: 0.16, flat: false });
  material.fog = false;
  wear(material, { ...KEPT, grime: 0.05, relief: 0, spread: 0.05, mirror: 0.5, fill: 1 });
  const { onBeforeCompile: worn, customProgramCacheKey: key } = material;
  material.onBeforeCompile = (shader, renderer) => {
    worn.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance *= 0.3 + 1.2 * pow(clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 5.0);`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}-lancer-lens`;
  return material;
}

// A lens that stays as it is made: lit in a bright colour, dark glass in a dim one. One to a colour.
function lens(R, color) {
  if (!R.lenses.has(color)) {
    const material = glassLamp();
    const lit = Math.max(...new THREE.Color(color).toArray()) > 0.3;
    material.color.set(color).multiplyScalar(lit ? 0.3 : 1);
    if (lit) material.emissive.set(color);
    R.lenses.set(color, material);
  }
  return R.lenses.get(color);
}

// A lens's glass, w by h with its corners rounded r, its foot at z 0 and domed `rise` toward +z.
function dome(w, h, r, rise) {
  const rim = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], quarter) => [0, 1, 2, 3, 4].map((k) => {
    const angle = (quarter + k / 5) * (Math.PI / 2);
    return [sx * (w / 2 - r) + r * Math.cos(angle), sy * (h / 2 - r) + r * Math.sin(angle)];
  }));
  const rings = [[1, 0], [1, 0.4], [0.9, 0.7], [0.6, 0.94]].map(([size, k]) => rim.map(([x, y]) => [x * size, y * size, rise * k]));
  const points = [];
  rim.forEach((_, i) => {
    const j = (i + 1) % rim.length;
    for (let k = 0; k + 1 < rings.length; k += 1) {
      const [p, q, s, u] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      points.push(...p, ...q, ...s, ...p, ...s, ...u);
    }
    points.push(0, 0, rise, ...rings[3][i], ...rings[3][j]);
  });
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), 1.2);
}

// A small round lamp: its lens and the collar that holds it, both facing +z.
const LENS = 0.0048;
const roundLens = () => dome(LENS * 2, LENS * 2, LENS, 0.0042);
const collar = () => new THREE.LatheGeometry([[0.0072, 0], [0.007, 0.0022], [0.0062, 0.003], [0.0054, 0.0028], [LENS, 0.0014]].map(([r, y]) => new THREE.Vector2(r, y)), 20).rotateX(Math.PI / 2);

// The top of a key's cap: its legend lit in `ink`, or with none a bar across it, lit or dark.
function capFace(words, ink) {
  return (pen, w, h) => {
    pen.fillStyle = CAP;
    pen.fillRect(0, 0, w, h);
    if (words) return legend(pen, words, w / 2, h * 0.54, h * 0.86, w * 0.98, ink);
    pen.fillStyle = ink;
    pen.fillRect(w * 0.14, h * 0.36, w * 0.72, h * 0.26);
    return undefined;
  };
}
const capTop = (A, words, ink) => A.plate(KEY - 0.0018, KEY - 0.0018, capFace(words, ink), 2200);

// A plate from the atlas put into the batch, w by h metres, placed by a matrix.
function laid(b, A, w, h, draw, placed, ppm, rim) {
  b.put(A.plate(w, h, draw, ppm, rim), A.material, placed);
}

// A box with rounded edges that carries a picture: each face takes the whole of it, as a plain box's does.
function pictured(w, h, d, radius) {
  const g = roundedBox(w, h, d, radius, 2);
  const { position, normal } = g.attributes;
  const uv = [];
  for (let i = 0; i < position.count; i += 3) {
    // Each triangle is laid on the side it most nearly faces.
    const way = [0, 1, 2].map((c) => Math.abs([0, 1, 2].reduce((sum, k) => sum + normal.getComponent(i + k, c), 0)));
    const face = way.indexOf(Math.max(...way));
    for (let k = i; k < i + 3; k += 1) {
      const [x, y, z] = [position.getX(k) / w + 0.5, position.getY(k) / h + 0.5, position.getZ(k) / d + 0.5];
      uv.push(...[[z, y], [x, z], [x, y]][face]);
    }
  }
  return g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// A flat outline pushed `long` along z about its middle, its rims rounded to `radius` within that size.
function moulded(points, long, radius, crease = 0.7) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: long - radius * 2, bevelEnabled: true, bevelThickness: radius, bevelSize: radius, bevelOffset: -radius, bevelSegments: 3 });
  return smoothed(g.translate(0, 0, radius - long / 2), crease);
}

// A round rod bent smoothly through `points`, its ends closed with a ball.
function bent(b, points, r, material, along = 24, sides = 12) {
  const way = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  b.add(new THREE.TubeGeometry(way, along, r, sides), material);
  for (const end of [points[0], points[points.length - 1]]) b.add(new THREE.SphereGeometry(r, sides, 6), material, ...end);
}

// What stands on a console or a panel, from a plate's items [kind, u, v, colour]: a toggle on its
// bushing, a guarded toggle under its red cover, a knob with its skirt and pointer, a key with a lit or
// a dark bar, a keypad's key with its own legend on it, a small lamp, a striped pull handle. `where(u, v, lift, rx)` places a part `lift` proud of the face, its
// own y standing out of it.
function fittings(b, R, A, items, where) {
  const facing = at(0, 0, 0, ...UP);                // turns a part that faces +z to stand out of the plate
  for (const [kind, u, v, color, name] of items) {
    if (kind === 'toggle' || kind === 'guard') {
      b.put(new THREE.CylinderGeometry(0.0044, 0.0052, 0.006, 14), R.chrome, where(u, v, 0.003));
      b.put(new THREE.CylinderGeometry(0.0017, 0.0024, 0.02, 10), R.chrome, where(u, v, 0.014, 0.35));
      b.put(new THREE.SphereGeometry(0.0028, 10, 6), R.chrome, where(u, v + 0.0035, 0.024));
      if (kind === 'guard') b.put(new THREE.BoxGeometry(0.018, 0.003, 0.03), R.red, where(u, v - 0.006, 0.024, -0.9));
    } else if (kind === 'knob') {
      b.put(new THREE.CylinderGeometry(0.0132, 0.014, 0.003, 24), R.knob, where(u, v, 0.0015));
      b.put(new THREE.CylinderGeometry(0.0085, 0.0095, 0.012, 20), R.knob, where(u, v, 0.0085));
      b.put(new THREE.CylinderGeometry(0.0072, 0.0085, 0.001, 20), R.knob, where(u, v, 0.015));
      b.put(new THREE.BoxGeometry(0.0022, 0.0015, 0.008), R.white, where(u, v + 0.003, 0.0158));
    } else if (kind === 'key' || kind === 'pad') {
      b.put(new THREE.BoxGeometry(KEY, 0.007, KEY), R.key, where(u, v, 0.0035));
      const top = kind === 'pad' ? capTop(A, name, TONE.ink) : capTop(A, '', color === 'dark' ? '#46564D' : PAL.green);
      b.put(top, A.material, where(u, v, 0.0074).multiply(facing));
    } else if (kind === 'lamp') {
      b.put(collar(), R.bezel, where(u, v, 0).multiply(facing));
      b.put(roundLens(), lens(R, color ?? PAL.green), where(u, v, 0.001).multiply(facing));
    } else if (kind === 'stripe') {
      b.put(pictured(0.02, 0.012, 0.05, 0.004), R.striped, where(u, v, 0.006));
    }
  }
}

// What the items draw on the plate beneath them, at a plate's pixel from toPx(u, v), `s` pixels a
// metre: a ring under a toggle, the stripes round a guarded one, a scale round a knob, a well under a
// key, the stripes under a pull handle; and each one's legend over it.
function marks(pen, items, toPx, s) {
  for (const [kind, u, v, , name] of items) {
    const [x, y] = toPx(u, v);
    if (kind === 'guard') guardMark(pen, x, y, 0.034 * s, 0.04 * s);
    if (kind === 'toggle' || kind === 'guard') {
      pen.strokeStyle = '#D9DDE0';
      pen.lineWidth = Math.max(1, 0.0012 * s);
      pen.beginPath();
      pen.arc(x, y, 0.0075 * s, 0, TAU);
      pen.stroke();
    } else if (kind === 'knob') {
      pen.strokeStyle = '#E6E9EB';
      pen.lineWidth = Math.max(1, 0.001 * s);
      for (let i = 0; i <= 6; i += 1) {
        const a = -Math.PI * 1.2 + (i / 6) * Math.PI * 1.4;
        pen.beginPath();
        pen.moveTo(x + Math.cos(a) * 0.016 * s, y + Math.sin(a) * 0.016 * s);
        pen.lineTo(x + Math.cos(a) * 0.019 * s, y + Math.sin(a) * 0.019 * s);
        pen.stroke();
      }
    } else if (kind === 'key' || kind === 'pad') {
      pen.fillStyle = '#16191C';
      pen.fillRect(x - 0.011 * s, y - 0.011 * s, 0.022 * s, 0.022 * s);
    } else if (kind === 'stripe') {
      hazard(pen, x - 0.014 * s, y - 0.03 * s, 0.028 * s, 0.06 * s, 5);
    }
    const above = kind === 'knob' ? 0.026 : kind === 'guard' ? 0.028 : 0.019;
    if (name && kind !== 'pad') legend(pen, name, x, y - above * s, 0.0085 * s, 0.048 * s);
  }
}

// The side consoles' plates: x0 to x1 across (x0 the inboard edge), z0 to z1 along, the title, and
// the items on it, each [kind, x, z, colour, legend] on the console top.
const LEFT = [
  {
    x: [0.245, 0.528], z: [1.86, 2.11], title: 'FUEL',
    items: [['toggle', 0.29, 2.03, null, 'PUMP L'], ['toggle', 0.34, 2.03, null, 'PUMP R'], ['toggle', 0.39, 2.03, null, 'XFEED'], ['knob', 0.465, 2.0, null, 'TRANS'], ['lamp', 0.3, 1.94, PAL.green, 'FLOW'], ['lamp', 0.36, 1.94, '#4A2A10', 'LOW']],
  },
  {
    x: [0.245, 0.528], z: [2.12, 2.48], title: 'THROTTLE', slot: true,
    items: [['toggle', 0.275, 2.42, null, 'SPD BRK'], ['toggle', 0.275, 2.33, null, 'FLAPS'], ['key', 0.275, 2.24, 'dark', 'TRIM'], ['lamp', 0.505, 2.42, PAL.amber, 'BURN'], ['lamp', 0.505, 2.36, PAL.green, 'MIL'], ['knob', 0.495, 2.2, null, 'FRICT']],
  },
  {
    x: [0.245, 0.528], z: [2.49, 2.72], title: 'ENGINE',
    items: [['guard', 0.29, 2.6, null, 'MASTER'], ['guard', 0.345, 2.6, null, 'START'], ['toggle', 0.4, 2.6, null, 'IGN'], ['key', 0.455, 2.61, null, 'APU'], ['key', 0.5, 2.61, null, 'REL'], ['stripe', 0.505, 2.53, null, '']],
  },
];
const RIGHT = [
  {
    x: [-0.245, -0.528], z: [1.86, 2.31], title: 'LIGHTS', across: 0.2,
    items: [['knob', -0.29, 2.22, null, 'PANEL'], ['knob', -0.29, 2.1, null, 'FLOOD'], ['knob', -0.29, 1.98, null, 'CONSOLE'], ['toggle', -0.495, 2.22, null, 'NAV'], ['toggle', -0.495, 2.11, null, 'STROBE'], ['toggle', -0.495, 2.0, null, 'TAXI']],
  },
  {
    x: [-0.245, -0.528], z: [2.32, 2.49], title: '',
    items: [['toggle', -0.28, 2.43, null, 'TRIM'], ['lamp', -0.495, 2.44, PAL.green, 'FCS'], ['lamp', -0.495, 2.38, '#4A1410', 'FAIL']],
  },
  {
    x: [-0.245, -0.528], z: [2.5, 2.72], title: 'COMM',
    items: [['knob', -0.285, 2.58, null, 'VOL'], ['knob', -0.49, 2.58, null, 'CHAN'], ['key', -0.35, 2.555, null, 'PTT'], ['key', -0.39, 2.555, 'dark', 'GUARD'], ['key', -0.43, 2.555, 'dark', 'SQL']],
    readout: [-0.39, 2.645, '243.000'],
  },
];

// One console: its body down to the floor, the lip round its top, its inboard face with a strip of
// breakers, its plates and what stands on them.
function sideConsole(b, R, A, side) {
  const [inner, outer] = [CONSOLE.inner, CONSOLE.outer];
  const long = CONSOLE.z[1] - CONSOLE.z[0];
  const zMid = (CONSOLE.z[0] + CONSOLE.z[1]) / 2;
  b.add(new THREE.BoxGeometry(outer - inner, CONSOLE.top - 0.006 - TUB.under, long), R.console, side * (inner + outer) / 2, (CONSOLE.top - 0.006 + TUB.under) / 2, zMid);
  b.add(new THREE.BoxGeometry(0.012, 0.016, long + 0.01), R.rib, side * (inner + 0.004), CONSOLE.top - 0.004, zMid);
  laid(b, A, long, 0.14, (pen, w, h) => {
    plateFace(pen, w, h, '', TONE.console);
    for (let i = 0; i < 14; i += 1) {
      const x = w * (0.08 + i * 0.065);
      pen.fillStyle = '#DADDE0';
      pen.fillRect(x - h * 0.035, h * 0.62, h * 0.07, h * 0.06);
    }
  }, at(side * (inner - 0.0012), CONSOLE.top - 0.085, zMid, 0, -side * Math.PI / 2), 800, 0.004);
  // The breakers: a collar and a button each, standing out of the strip.
  for (let i = 0; i < 14; i += 1) {
    const spot = at(side * (inner - 0.0012), CONSOLE.top - 0.0738, zMid + side * long * (0.08 + i * 0.065 - 0.5), 0, -side * Math.PI / 2);
    b.put(new THREE.CylinderGeometry(0.0098, 0.0105, 0.003, 18), R.rib, spot.clone().multiply(at(0, 0, 0.0015, Math.PI / 2)));
    b.put(new THREE.CylinderGeometry(0.0058, 0.0066, 0.009, 14), R.knob, spot.multiply(at(0, 0, 0.0045, Math.PI / 2)));
  }
  for (const plate of side > 0 ? LEFT : RIGHT) {
    const [x0, x1] = plate.x;
    const [z0, z1] = plate.z;
    const w = Math.abs(x1 - x0);
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const ppm = 900;
    // A point of the console top on the plate: across from the edge the pilot reads from (toward
    // -x), down from the forward edge.
    const toPx = (x, z) => [((cx - x) / w + 0.5) * w * ppm, (cz + d / 2 - z) * ppm];
    b.put(roundedBox(w, 0.01, d, 0.0035, 2), R.panel, at(cx, CONSOLE.top - 0.0047, cz));
    laid(b, A, w, d, (pen, pw, ph) => {
      plateFace(pen, pw, ph, plate.title, TONE.plate, plate.across);
      if (plate.slot) {
        // The throttle's slot, its stops and the burner gate.
        const [sx] = toPx(THROTTLE[0], 0);
        const [, top] = toPx(0, THROTTLE[2] + TRAVEL.burner + 0.035);
        const [, foot] = toPx(0, THROTTLE[2] - 0.035);
        pen.fillStyle = '#0C0D0F';
        pen.fillRect(sx - 0.007 * ppm, top, 0.014 * ppm, foot - top);
        for (const [name, k] of [['IDLE', 0], ['MIL', TRAVEL.mil], ['BURN', TRAVEL.burner]]) {
          const [, y] = toPx(0, THROTTLE[2] + k);
          pen.fillStyle = TONE.ink;
          pen.fillRect(sx - 0.021 * ppm, y - 1, 0.012 * ppm, 2);
          text(pen, name, sx - 0.024 * ppm, y, { font: `700 ${px(0.009 * ppm)} ${STENCIL}`, color: name === 'BURN' ? PAL.amber : TONE.ink, align: 'right', base: 'middle' });
        }
        const [, gate] = toPx(0, THROTTLE[2] + TRAVEL.gate);
        hazard(pen, sx + 0.009 * ppm, gate - 0.007 * ppm, 0.024 * ppm, 0.014 * ppm, 3);
      }
      if (plate.readout) {
        const [x, y] = toPx(plate.readout[0], plate.readout[1]);
        pen.fillStyle = '#050605';
        pen.fillRect(x - 0.05 * ppm, y - 0.014 * ppm, 0.1 * ppm, 0.028 * ppm);
        text(pen, plate.readout[2], x, y, { font: fitFont(pen, plate.readout[2], 0.092 * ppm, Math.round(0.02 * ppm), FACE, 700, 2), color: PAL.amber, align: 'center', base: 'middle' });
      }
      marks(pen, plate.items, toPx, ppm);
    }, at(cx, CONSOLE.top + 0.0005, cz, ...UP), ppm, 0.0035);
    fittings(b, R, A, plate.items, (x, z, lift = 0, rx = 0) => at(x, CONSOLE.top + lift, z, rx));
  }
}

// The tub: the floor at the heels and under the seat, the walls up to the sill rails with their ribs
// and a stringer, the sill rails riveted along their tops, the cable run under each sill, the rear
// bulkhead with the oxygen regulator and the deck behind it under the canopy's rear, the bulkhead
// behind the pedals and the pedals, an eyeball vent each side, the map case and the data plate.
function tub(b, R, A) {
  const long = TUB.front - TUB.rear;
  const mid = (TUB.front + TUB.rear) / 2;
  const step = SEAT_AREA.shapes[0].at[1] + SEAT_AREA.shapes[0].half[1] + 0.03;   // where the seat's well ends and the heel floor begins, a pace past the pad's edge
  b.add(new THREE.BoxGeometry(TUB.wall * 2, 0.04, TUB.front - step), R.floor, 0, TUB.floor - 0.02, (TUB.front + step) / 2);
  // The floor under the seat is open over the well, which sinks to the pad the owner stands on when they climb in.
  const wide = TUB.wall - PIT.half;
  const lap = step - 0.01;
  b.add(new THREE.BoxGeometry(TUB.wall * 2, 0.04, PIT.rear - TUB.rear), R.floor, 0, TUB.under - 0.02, (PIT.rear + TUB.rear) / 2);
  for (const side of [-1, 1]) {
    b.add(new THREE.BoxGeometry(wide, 0.04, step - PIT.rear), R.floor, side * (TUB.wall + PIT.half) / 2, TUB.under - 0.02, (step + PIT.rear) / 2);
    b.add(new THREE.BoxGeometry(0.02, TUB.under - PIT.floor, lap - PIT.rear), R.floor, side * PIT.half, (TUB.under + PIT.floor) / 2, (lap + PIT.rear) / 2);
  }
  b.add(new THREE.BoxGeometry(PIT.half * 2, 0.04, lap - PIT.rear), R.floor, 0, PIT.floor - 0.02, (lap + PIT.rear) / 2);
  b.add(new THREE.BoxGeometry(PIT.half * 2, TUB.under - PIT.floor, 0.02), R.floor, 0, (TUB.under + PIT.floor) / 2, PIT.rear);
  b.add(new THREE.BoxGeometry(PIT.half * 2, TUB.under - PIT.floor, 0.02), R.floor, 0, (TUB.under + PIT.floor) / 2, lap);
  b.add(new THREE.BoxGeometry(TUB.wall * 2, TUB.floor - TUB.under, 0.02), R.floor, 0, (TUB.floor + TUB.under) / 2, step);
  const runs = [CANOPY[0][0] + 0.04, CANOPY[CANOPY.length - 1][0] - 0.02];
  const rail = TUB.rail[1] - TUB.rail[0];
  for (const side of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.03, 2.78 - TUB.under, long), R.wall, side * (TUB.wall + 0.015), (2.78 + TUB.under) / 2, mid);
    for (let z = TUB.rear + 0.16; z < TUB.front - 0.05; z += 0.235) {
      const low = z > CONSOLE.z[0] - 0.02 && z < CONSOLE.z[1] + 0.02 ? CONSOLE.top : TUB.floor;
      b.add(new THREE.BoxGeometry(0.024, 2.77 - low, 0.018), R.rib, side * (TUB.wall - 0.012), (2.77 + low) / 2, z);
      // The wall's lining between this frame and the next: a pressed panel over the stringer and one under it.
      const next = Math.min(z + 0.235, TUB.front);
      for (const [y0, y1] of [[2.656, 2.75], [low + 0.012, 2.624]]) {
        if (next - z > 0.08) b.add(roundedBox(0.012, y1 - y0, next - z - 0.036, 0.004, 2), R.wall, side * (TUB.wall + 0.0015), (y0 + y1) / 2, (z + next) / 2);
      }
    }
    b.add(new THREE.BoxGeometry(0.016, 0.022, long), R.rib, side * (TUB.wall - 0.008), 2.64, mid);
    b.add(new THREE.BoxGeometry(rail, 0.05, runs[1] - runs[0]), R.rib, side * (TUB.rail[0] + TUB.rail[1]) / 2, 2.78, (runs[0] + runs[1]) / 2);
    laid(b, A, runs[1] - runs[0], rail, (pen, w, h) => {
      pen.fillStyle = '#3A4047';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#5F666D';
      for (let x = h * 0.6; x < w; x += h * 0.55) {
        for (const [dx, y] of [[0, 0.3], [0.27, 0.7]]) {
          pen.beginPath();
          pen.arc(x + h * dx, h * y, h * 0.04, 0, TAU);
          pen.fill();
        }
      }
    }, at(side * (TUB.rail[0] + TUB.rail[1]) / 2, 2.8055, (runs[0] + runs[1]) / 2, -Math.PI / 2, side * Math.PI / 2), 800, 0.011);
    b.tube([side * (TUB.wall - 0.02), 2.715, TUB.rear + 0.05], [side * (TUB.wall - 0.02), 2.715, CONSOLE.z[1] + 0.06], 0.009, R.leather, 14);
  }
  b.add(new THREE.BoxGeometry(TUB.wall * 2 + 0.06, SILL - TUB.under, 0.03), R.wall, 0, (SILL + TUB.under) / 2, TUB.rear - 0.015);
  b.add(new THREE.BoxGeometry(TUB.wall * 2 - 0.02, 0.03, TUB.rear - CANOPY[0][0] + 0.02), R.wall, 0, SILL - 0.015, (TUB.rear + CANOPY[0][0]) / 2);
  b.add(new THREE.BoxGeometry(0.1, 0.12, 0.05), R.rib, 0.34, 2.62, TUB.rear + 0.03);
  b.add(new THREE.CylinderGeometry(0.023, 0.025, 0.02, 24), R.knob, 0.34, 2.62, TUB.rear + 0.065, 0, Math.PI / 2);
  b.add(new THREE.BoxGeometry(TUB.wall * 2, PANEL.y[0] - TUB.floor + 0.02, 0.03), R.wall, 0, (PANEL.y[0] + TUB.floor) / 2, TUB.front);
  for (const side of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.085, 0.14, 0.018), R.knob, side * 0.16, TUB.floor + 0.12, 3.14, 0, -0.35);
    b.bar([side * 0.16, TUB.floor + 0.2, 3.17], [side * 0.16, TUB.floor + 0.32, TUB.front - 0.01], 0.018, 0.018, R.chrome);
    b.add(new THREE.CylinderGeometry(0.026, 0.03, 0.03, 28), R.knob, side * 0.47, 2.66, 2.795, 0, Math.PI / 2 - 0.15);
    b.add(new THREE.SphereGeometry(0.019, 24, 16), R.chrome, side * 0.47, 2.66, 2.775);
  }
  b.add(new THREE.BoxGeometry(0.03, 0.11, 0.22), R.leather, -(TUB.wall - 0.016), 2.58, 1.62);
  laid(b, A, 0.16, 0.07, (pen, w, h) => {
    pen.fillStyle = '#B8BEC4';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#2B2F34';
    pen.lineWidth = 2;
    pen.strokeRect(2, 2, w - 4, h - 4);
    const mark = document.createElement('canvas'); // badge() clears its own rect, so it is drawn apart and laid on
    mark.width = Math.round(h - 8);
    mark.height = Math.round(h - 8);
    badge(mark.getContext('2d'), mark.width, mark.height);
    if (mark.width) pen.drawImage(mark, 4, 4);
    for (const [words, k, size] of [[`LANCER ${CODE}`, 0.38, 0.3], ['INTERCEPTOR', 0.72, 0.22]]) {
      text(pen, words, h + 2, h * k, { font: fitFont(pen, words, w - h - 10, Math.round(h * size), STENCIL, 700, 1), color: '#1E2226', base: 'middle' });
    }
  }, at(-(TUB.wall - 0.0055), 2.585, 1.95, 0, Math.PI / 2), 1200);
}

// The forward side panels between the main panel's wings and the walls: on the left the engine's
// arming switch in its stripes, the canopy seal and a pull handle; on the right the oxygen, the
// de-mist and the oxygen's lamp. Each has an eyeball vent over it.
const SIDE = { z: 2.8, top: PANEL.y[1], low: CONSOLE.top - 0.02 };
function sidePanels(b, R, A) {
  for (const side of [-1, 1]) {
    const x0 = PANEL.half + 0.005;
    const x1 = TUB.wall - 0.005;
    const w = x1 - x0;
    const high = SIDE.top - SIDE.low;
    const cx = side * (x0 + x1) / 2;
    b.add(roundedBox(w, high, 0.05, 0.005, 3), R.console, cx, (SIDE.top + SIDE.low) / 2, SIDE.z + 0.025);
    const items = side > 0
      ? [['guard', 0.465, 2.57, null, 'ARM'], ['toggle', 0.42, 2.57, null, 'SEAL'], ['stripe', 0.44, 2.5, null, '']]
      : [['toggle', -0.42, 2.57, null, 'OXY'], ['toggle', -0.47, 2.57, null, 'DEMIST'], ['lamp', -0.445, 2.5, PAL.green, 'O2']];
    const ppm = 900;
    const toPx = (x, y) => [((cx - x) / w + 0.5) * w * ppm, (SIDE.top - y) * ppm];
    laid(b, A, w, high, (pen, pw, ph) => {
      plateFace(pen, pw, ph, side > 0 ? 'ENG' : 'ECS');
      marks(pen, items, toPx, ppm);
    }, at(cx, (SIDE.top + SIDE.low) / 2, SIDE.z - 0.0005, 0, Math.PI), ppm, 0.0045);
    fittings(b, R, A, items, (x, y, lift = 0, rx = 0) => at(x, y, SIDE.z - lift, rx - Math.PI / 2));
  }
}

// The main panel: its body and its face, drawn with the keypad's readout, the HUD's window, the
// standby attitude and dials and the gear's slot; the three bezels with their soft keys; the dials'
// rims; the keypad, the HUD's knobs, the centre keys, the warning keys and the emergency handles;
// the pedestal under it down to the floor.
function mainPanel(b, R, A) {
  const w = PANEL.half * 2;
  const high = FACE_HIGH * 2;
  const ppm = 800;
  const toPx = (x, y) => [(0.5 - x / w) * w * ppm, (FACE_HIGH - y) * ppm];
  b.put(new THREE.BoxGeometry(w + 0.02, high + 0.01, 0.06), R.bezel, onFace(0, 0, -0.031));
  const top = [
    ...['1', '2', '3', 'ENT', '4', '5', '6', 'CLR', '7', '8', '9', '0'].map((name, i) => ['pad', 0.32 - (i % 4) * 0.025, 0.2 - Math.floor(i / 4) * 0.032, null, name]),
    ['knob', 0.07, 0.165, null, 'HUD'], ['knob', -0.07, 0.165, null, 'BARO'],
    ['lamp', -0.36, 0.2, '#FF3B2E', ''], ['lamp', -0.36, 0.175, PAL.green, ''],
  ];
  const low = [
    ['key', 0.03, -0.14, null, 'NAV'], ['key', 0, -0.14, null, 'A/P'], ['key', -0.03, -0.14, null, 'ALT'],
    ['key', 0.03, -0.18, null, 'HDG'], ['key', 0, -0.18, null, 'SPD'], ['key', -0.03, -0.18, null, 'TCN'],
    ['knob', -0.17, -0.165, null, 'TEMP'], ['knob', -0.24, -0.165, null, 'FLOW'], ['toggle', -0.3, -0.165, null, 'RAM'],
    ['stripe', 0.355, -0.15, null, ''], ['stripe', -0.355, -0.15, null, ''],
    ['guard', -0.35, -0.035, null, 'FIRE'], ['key', -0.35, 0.03, 'dark', 'WARN'],
  ];
  const dials = [[0.26, -0.165, 'IAS', 0.08], [0.16, -0.165, 'ALT', 0.02]];
  b.put(A.plate(w, high, (pen, pw, ph) => {
    plateFace(pen, pw, ph, '', TONE.face);
    const [rx, ry] = toPx(0.165, 0.19);
    pen.fillStyle = '#030604';
    pen.fillRect(rx - 0.04 * ppm, ry - 0.016 * ppm, 0.08 * ppm, 0.032 * ppm);
    text(pen, 'WPT 03', rx, ry, { font: fitFont(pen, 'WPT 03', 0.072 * ppm, Math.round(0.018 * ppm), FACE, 700, 1), color: PAL.green, align: 'center', base: 'middle' });
    const [hx, hy] = toPx(0, 0.2);
    pen.fillStyle = '#030604';
    pen.fillRect(hx - 0.04 * ppm, hy - 0.012 * ppm, 0.08 * ppm, 0.024 * ppm);
    text(pen, 'NAV 29.92', hx, hy, { font: fitFont(pen, 'NAV 29.92', 0.072 * ppm, Math.round(0.015 * ppm), FACE, 700, 0), color: PAL.green, align: 'center', base: 'middle' });
    const [ax, ay] = toPx(-0.255, 0.165);
    attitude(pen, ax, ay, 0.04 * ppm);
    for (const [x, y, name, k] of dials) {
      const [dx, dy] = toPx(x, y);
      dial(pen, dx, dy, 0.038 * ppm, name, k);
    }
    // The gear: its lever's slot with UP and DN, its name over it.
    const [gx, gy] = toPx(GEAR_LEVER[0], 0.045);
    pen.fillStyle = '#0B0C0E';
    pen.fillRect(gx - 0.006 * ppm, gy - 0.05 * ppm, 0.012 * ppm, 0.1 * ppm);
    legend(pen, 'UP', gx - 0.02 * ppm, gy - 0.04 * ppm, 0.008 * ppm, 0.02 * ppm);
    legend(pen, 'DN', gx - 0.02 * ppm, gy + 0.04 * ppm, 0.008 * ppm, 0.02 * ppm);
    legend(pen, 'GEAR', gx, gy - 0.072 * ppm, 0.011 * ppm, 0.055 * ppm);
    const [mx, my] = toPx(-0.35, 0.115);
    legend(pen, 'MASTER', mx, my - 0.011 * ppm, 0.0085 * ppm, 0.07 * ppm);
    legend(pen, 'CAUTION', mx, my, 0.0085 * ppm, 0.07 * ppm);
    marks(pen, [...top, ...low], toPx, ppm);
  }, ppm, 0.004), A.material, onFace(0, 0, 0.0005, 0, Math.PI));
  fittings(b, R, A, [...top, ...low], (x, y, lift = 0, rx = 0) => onFace(x, y, lift, rx - Math.PI / 2));
  for (const [x, y] of [...dials, [-0.255, 0.165]]) b.put(new THREE.TorusGeometry(0.0415, 0.0042, 10, 36), R.bezel, onFace(x, y, 0.002));
  // The three bezels, their faces with the keys' wells and the screen's name, and the keys.
  for (const screen of SCREENS) {
    b.put(roundedBox(BEZEL.w, BEZEL.h, BEZEL.deep, 0.0045, 3), R.bezel, onFace(screen.x, 0, BEZEL.deep / 2));
    for (const side of [-1, 1]) {                   // the moulded lip round the glass
      const reach = DISPLAY.size / 2 + 0.0015;
      b.put(roundedBox(0.0035, DISPLAY.size + 0.0065, 0.005, 0.0015), R.bezel, onFace(screen.x + side * reach, DISPLAY.rise, BEZEL.deep + 0.001));
      b.put(roundedBox(DISPLAY.size + 0.0065, 0.0035, 0.005, 0.0015), R.bezel, onFace(screen.x, DISPLAY.rise + side * reach, BEZEL.deep + 0.001));
    }
    const keys = [];
    for (let k = -2; k <= 2; k += 1) {
      keys.push([screen.x + DISPLAY.size / 2 + 0.0125, DISPLAY.rise - k * PITCH]);
      keys.push([screen.x - DISPLAY.size / 2 - 0.0125, DISPLAY.rise - k * PITCH]);
      keys.push([screen.x - k * PITCH, DISPLAY.rise - DISPLAY.size / 2 - 0.0125]);
    }
    const bppm = 1000;
    b.put(A.plate(BEZEL.w, BEZEL.h, (pen, pw, ph) => {
      pen.fillStyle = TONE.bezel;
      pen.fillRect(0, 0, pw, ph);
      const toB = (x, y) => [((screen.x - x) / BEZEL.w + 0.5) * pw, (BEZEL.h / 2 - y) * bppm];
      const [sx, sy] = toB(screen.x + DISPLAY.size / 2 + 0.002, DISPLAY.rise + DISPLAY.size / 2 + 0.002);
      pen.fillStyle = '#050607';
      pen.fillRect(sx, sy, (DISPLAY.size + 0.004) * bppm, (DISPLAY.size + 0.004) * bppm);
      for (const [x, y] of keys) {
        const [kx, ky] = toB(x, y);
        pen.fillStyle = '#0A0B0C';
        pen.fillRect(kx - 0.0105 * bppm, ky - 0.0105 * bppm, 0.021 * bppm, 0.021 * bppm);
      }
      const [lx, ly] = toB(screen.x, BEZEL.h / 2 - 0.011);
      pen.fillStyle = '#3A4046';
      for (const dx of [-0.075, 0.075]) {
        pen.beginPath();
        pen.arc(toB(screen.x + dx, 0)[0], ly, 0.0045 * bppm, 0, TAU);
        pen.fill();
      }
      legend(pen, screen.id.toUpperCase(), lx, ly, 0.0085 * bppm, 0.09 * bppm, '#AEB6BD');
    }, bppm, 0.004), A.material, onFace(screen.x, 0, BEZEL.deep + 0.0004, 0, Math.PI));
    keys.forEach(([x, y], i) => {
      b.put(new THREE.BoxGeometry(KEY, KEY, 0.007), R.key, onFace(x, y, BEZEL.deep + 0.0035));
      b.put(capTop(A, screen.keys[i], '#B0FFC4'), A.material, onFace(x, y, BEZEL.deep + 0.0074, 0, Math.PI));
    });
  }
  // The pedestal under the middle screen, between the knees down to the floor, its face of keys.
  const ped = { half: 0.08, top: PANEL.y[0] + 0.01, z: PANEL.face - 0.02, high: 0.16 };
  b.add(roundedBox(ped.half * 2, ped.top - TUB.floor, 0.16, 0.005, 3), R.console, 0, (ped.top + TUB.floor) / 2, ped.z + 0.08);
  const pedItems = [['key', 0.035, 2.25, null, 'IFF'], ['key', 0, 2.25, null, 'TAC'], ['key', -0.035, 2.25, null, 'DL'], ['key', 0.035, 2.195, 'dark', 'ECM'], ['key', 0, 2.195, 'dark', 'CHF'], ['key', -0.035, 2.195, 'dark', 'FLR']];
  const toP = (x, y) => [(0.5 - x / (ped.half * 2)) * ped.half * 2 * 900, (ped.top - y) * 900];
  laid(b, A, ped.half * 2, ped.high, (pen, pw, ph) => {
    plateFace(pen, pw, ph, 'DEFENSIVE');
    marks(pen, pedItems, toP, 900);
  }, at(0, ped.top - ped.high / 2, ped.z - 0.0005, 0, Math.PI), 900, 0.0045);
  fittings(b, R, A, pedItems, (x, y, lift = 0, rx = 0) => at(x, y, ped.z - lift, rx - Math.PI / 2));
}

// The glare shield: the hood over the panel, its face under the padded lip with the annunciators, the
// cheeks down to the sill rails, and the deck forward of it under the windscreen.
const LIP = { low: 2.79 };                         // the hood's face reaches down to here, clear of the line from the eye to the panel's top
function glareShield(b, R, A) {
  const deep = GLARE.front - GLARE.lip;
  const mid = (GLARE.front + GLARE.lip) / 2;
  // The hood in one moulding, level over the panel and rolling down at each side onto the sill rail.
  const reach = TUB.rail[0] + 0.02;
  const level = 0.35;
  const over = (x) => GLARE.top - (GLARE.top - SILL - 0.01) * (Math.max(0, Math.abs(x) - level) / (reach - level)) ** 1.7;
  const across = [...Array.from({ length: 9 }, (_, i) => -reach + ((reach - level) * i) / 8), ...Array.from({ length: 9 }, (_, i) => level + ((reach - level) * i) / 8)];
  b.add(moulded([...across.map((x) => [x, over(x) - 0.025]), ...across.reverse().map((x) => [x, over(x)])], deep, 0.008), R.glare, 0, 0, mid);
  b.add(new THREE.BoxGeometry(GLARE.half * 2, GLARE.top - LIP.low, 0.02), R.glare, 0, (GLARE.top + LIP.low) / 2, GLARE.lip + 0.01);
  bent(b, across.map((x) => [x, over(x) - 0.008, GLARE.lip + 0.004]), 0.016, R.leather, 56, 14);
  // The seams the hood's cloth is sewn along, corded: two over the panel, one where each side begins
  // to roll down and one half way down it.
  for (const x of [0.19, level, 0.455]) {
    for (const side of [-1, 1]) b.tube([side * x, over(x) + 0.0005, GLARE.lip + 0.012], [side * x, over(x) + 0.0005, GLARE.front - 0.006], 0.0028, R.leather, 10);
  }
  const lamps = ['FUEL', 'HYD', 'OXY', 'GEN', 'FCS', 'CANOPY', 'BURN', 'READY'];
  lamps.forEach((name, i) => {
    const on = name === 'READY';
    const [x, y, wide] = [0.26 - (0.52 * (i + 0.5)) / lamps.length, (LIP.low + GLARE.top - 0.016) / 2, 0.52 / lamps.length - 0.003];
    b.add(roundedBox(wide, 0.029, 0.012, 0.0035, 2), R.bezel, x, y, GLARE.lip + 0.001);
    laid(b, A, wide, 0.029, (pen, w, h) => {
      pen.fillStyle = on ? '#0D3A1E' : '#1C1F22';
      pen.fillRect(0, 0, w, h);
      legend(pen, name, w / 2, h / 2, h * 0.52, w - 14, on ? '#7CFFA0' : '#7C848C');
    }, at(x, y, GLARE.lip - 0.0055, 0, Math.PI), 1400, 0.0035);
  });
  // The deck under the windscreen, from the hood's front edge down to the windscreen's foot.
  const edge = [{ z: GLARE.front, half: GLARE.half, y: GLARE.top - 0.03 }, ...screenRows(1).map((row) => ({ z: row.z, half: row.half * 0.96, y: row.base - 0.006 }))];
  const pts = [];
  for (let i = 0; i + 1 < edge.length; i += 1) {
    const [a, c] = [edge[i], edge[i + 1]];
    const p = [[-a.half, a.y, a.z], [a.half, a.y, a.z], [-c.half, c.y, c.z], [c.half, c.y, c.z]];
    pts.push(...p[0], ...p[2], ...p[1], ...p[1], ...p[2], ...p[3]);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  deck.computeVertexNormals();
  b.put(deck, R.deck, new THREE.Matrix4());
}

// The HUD on the glare shield: the projector's housing, the combiner's posts and top bar, the glass,
// and the symbology on it. Returns the symbology's canvas to paint.
function headUp(zone, b, R) {
  const [x, y, z] = HUD.at;
  b.add(new THREE.BoxGeometry(HUD.w + 0.03, 0.05, 0.24), R.bezel, x, GLARE.top + 0.022, z + 0.03);
  b.add(new THREE.BoxGeometry(HUD.w - 0.03, 0.03, 0.02), R.knob, x, GLARE.top + 0.012, z - 0.095);
  const foot = (side) => [x + side * (HUD.w / 2 + 0.006), y + 0.004, z];
  const tip = (side) => [x + side * (HUD.w / 2 + 0.006), y + HUD.h * Math.cos(HUD.tilt), z - HUD.h * Math.sin(HUD.tilt)];
  for (const side of [-1, 1]) b.bar(foot(side), tip(side), 0.012, 0.014, R.bezel, 0.01);
  b.bar(tip(-1), tip(1), 0.012, 0.012, R.bezel, 0.012);
  const centre = [x, y + (HUD.h / 2) * Math.cos(HUD.tilt), z - (HUD.h / 2) * Math.sin(HUD.tilt)];
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HUD.w, HUD.h), R.glass);
  glass.position.set(...centre);
  glass.rotation.set(HUD.tilt, Math.PI, 0, 'YXZ');
  glass.renderOrder = 2;
  glass.name = 'lancer-hud';
  zone.add(glass);
  const texture = canvasTex(360, 400, () => {});
  const symbols = new THREE.Mesh(new THREE.PlaneGeometry(HUD.w, HUD.h), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, opacity: 0.9,
  }));
  symbols.position.set(centre[0], centre[1] - 0.0015 * Math.sin(HUD.tilt), centre[2] - 0.0015 * Math.cos(HUD.tilt));
  symbols.rotation.set(HUD.tilt, Math.PI, 0, 'YXZ');
  symbols.renderOrder = 3;
  zone.add(symbols);
  return { texture, shown: '' };
}

// The sill step: a board hinged on the port wall at the sill, out across the left console while the
// ladder is on the sill, where the feet stand (plan.js SILL_AREA); it folds down flat into the wall
// as the ladder goes, so with the canopy shut nothing hangs over the throttle. Shut at the start.
function sillStep(zone, R) {
  const fold = new THREE.Group();
  fold.position.set(TUB.wall, SILL, LADDER.mid);
  fold.rotation.z = Math.PI / 2;
  // The tread, pressed from one sheet: its top flat out to a rolled nose, its two free corners turned
  // round, its underside drawn in to a shallow pan so no edge of it stands thick.
  const outline = (w, d, r, inset = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([sx, sy], quarter) => {
    const c = Math.max(0.003, (sx < 0 ? r : 0.008) - inset);
    return [0, 1, 2, 3, 4, 5].map((k) => {
      const angle = Math.PI + (quarter + k / 5) * (Math.PI / 2);
      return [sx * (w / 2 - inset - c) + c * Math.cos(angle), sy * (d / 2 - inset - c) + c * Math.sin(angle)];
    });
  });
  const rings = [[0.009, 0], [0.0045, -0.001], [0.0015, -0.0035], [0, -0.007], [0.0015, -0.0105], [0.006, -0.0135], [0.03, -0.024], [0.045, -0.03]]
    .map(([inset, y]) => outline(0.44, 0.24, 0.032, inset).map(([x, z]) => [x, y, z]));
  const points = [];
  const last = rings.length - 1;
  rings[0].forEach((_, i) => {
    const j = (i + 1) % rings[0].length;
    points.push(0, 0, 0, ...rings[0][j], ...rings[0][i], 0, -0.03, 0, ...rings[last][i], ...rings[last][j]);
    for (let k = 0; k < last; k += 1) {
      const [p, q, s, u] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      points.push(...p, ...q, ...s, ...p, ...s, ...u);
    }
  });
  const tread = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), 0.8);
  // The non-slip pad let into its top, the screws round it and the two knuckles it hinges on.
  const b = batch();
  b.add(tread, R.step, -0.22);
  b.add(moulded(outline(0.37, 0.19, 0.022), 0.006, 0.0014).rotateX(Math.PI / 2), R.tread, -0.22, -0.0016);
  for (const x of [-0.42, -0.22, -0.02]) {
    for (const z of [-0.106, 0.106]) b.add(new THREE.CylinderGeometry(0.0034, 0.0042, 0.0016, 14), R.rib, x, 0.0002, z * (x === -0.22 ? 1 : 0.94));
  }
  for (const z of [-0.075, 0.075]) b.add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.05, 16), R.chrome, -0.002, -0.011, z, 0, Math.PI / 2);
  b.done(fold, false);
  zone.add(fold);
  return fold;
}

// A screen of the panel with its own canvas.
function display(zone, screen) {
  const texture = canvasTex(DISPLAY.px, DISPLAY.px, () => {});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(DISPLAY.size, DISPLAY.size), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  onFace(screen.x, DISPLAY.rise, BEZEL.deep + 0.0012, 0, Math.PI).decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.name = `lancer-screen-${screen.id}`;
  zone.add(mesh);
  return { texture, shown: '' };
}

// Paint a canvas again, only when what it shows has changed.
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// The throttle: its carriage in the slot, the lever up out of it and the grip, black, rounded over
// its top, with its finger lift, the red button, the thumb hat, the speed brake slider and the
// leather strap on its outboard side; built about its own point, to slide along z. The burner gate
// stands beside the slot on the console.
function throttle(zone, R) {
  const group = new THREE.Group();
  group.position.set(...THROTTLE);
  zone.add(group);
  const b = batch();
  const base = CONSOLE.top - THROTTLE[1];
  b.add(new THREE.BoxGeometry(0.03, 0.01, 0.05), R.chrome, 0, base + 0.005, 0);
  b.add(new THREE.BoxGeometry(0.016, 0.07, 0.022), R.grip, 0, base + 0.04, 0);
  b.add(roundedBox(0.047, 0.054, 0.1, 0.021, 5), R.grip, 0.004, 0.0615, 0.014);
  b.add(new THREE.SphereGeometry(0.0255, 24, 16), R.grip, 0.004, 0.064, 0.044);
  b.add(roundedBox(0.014, 0.034, 0.026, 0.006, 3), R.grip, -0.02, 0.06, 0.05, 0, 0, 0.25);
  b.add(new THREE.CylinderGeometry(0.0055, 0.0062, 0.012, 18), R.red, -0.009, 0.0875, 0.034, 0, 0, 0.5);
  b.add(new THREE.CylinderGeometry(0.0048, 0.0055, 0.012, 18), R.chrome, -0.02, 0.066, -0.012, 0, 0, Math.PI / 2);
  b.add(new THREE.BoxGeometry(0.012, 0.018, 0.006), R.white, -0.0225, 0.078, 0.022);
  b.add(new THREE.BoxGeometry(0.004, 0.03, 0.06), R.leather, 0.031, 0.065, 0.006);
  b.done(group, false);
  box(zone, 0.016, 0.014, 0.012, R.striped, THROTTLE[0] - 0.024, CONSOLE.top + 0.007, THROTTLE[2] + TRAVEL.gate, false);
  return group;
}

// The side stick: its boot on the console, the grip leaning forward with its hat, trigger and red
// pickle button; the arm rest behind it on its post. Returns the grip, which rocks in flight.
function stick(zone, R) {
  const group = new THREE.Group();
  group.position.set(STICK[0], CONSOLE.top, STICK[2]);
  zone.add(group);
  const b = batch();
  // The boot, folded as a bellows.
  const folds = Array.from({ length: 17 }, (_, i) => new THREE.Vector2(0.038 - 0.013 * (i / 16) + 0.0022 * Math.cos((i / 16) * TAU * 4), 0.042 * (i / 16)));
  b.add(new THREE.LatheGeometry([...folds, new THREE.Vector2(0.008, 0.044)], 28), R.leather);
  b.add(new THREE.BoxGeometry(0.016, 0.07, 0.016), R.rib, -0.02, 0.035, -0.26);
  b.add(new THREE.BoxGeometry(0.09, 0.008, 0.28), R.rib, -0.02, 0.066, -0.25, 0, 0.06);
  b.add(roundedBox(0.086, 0.04, 0.274, 0.018, 5), R.leather, -0.02, 0.089, -0.25, 0, 0.06);
  b.done(group, false);
  const grip = new THREE.Group();
  grip.position.y = 0.035;
  group.add(grip);
  const g = batch();
  g.add(new THREE.CylinderGeometry(0.011, 0.013, 0.04, 20), R.chrome, 0, 0.02, 0);
  // The grip, waisted for the fingers, on its hand rest.
  const waist = [[0.0165, 0.04], [0.0185, 0.052], [0.0168, 0.066], [0.0186, 0.08], [0.017, 0.094], [0.019, 0.108], [0.0182, 0.124], [0.0205, 0.14]];
  g.add(new THREE.LatheGeometry(new THREE.SplineCurve(waist.map(([r, y]) => new THREE.Vector2(r, y - 0.09))).getPoints(21), 24), R.grip, 0, 0.09, 0.004, 0, 0.12);
  g.add(roundedBox(0.044, 0.012, 0.05, 0.005, 3), R.grip, -0.008, 0.048, -0.004);
  g.add(new THREE.SphereGeometry(0.022, 24, 16), R.grip, 0, 0.142, 0.012);
  g.add(roundedBox(0.018, 0.026, 0.024, 0.006, 3), R.grip, 0, 0.152, 0.024, 0, 0.3);
  g.add(new THREE.CylinderGeometry(0.0048, 0.0055, 0.008, 18), R.chrome, 0, 0.168, 0.004);
  g.add(new THREE.CylinderGeometry(0.0045, 0.005, 0.008, 18), R.red, -0.012, 0.16, -0.006, 0, 0, 0.4);
  g.add(new THREE.BoxGeometry(0.008, 0.02, 0.01), R.knob, 0, 0.11, 0.03, 0, -0.3);
  g.done(grip, false);
  return grip;
}

// The canopy handle on the left wall aft: its bracket and the yellow-and-black lever that is thrown
// as the canopy opens, built about its pivot to turn about x.
function canopyHandle(zone, R) {
  const [x, y, z] = CANOPY_HANDLE;
  const bracket = new THREE.Mesh(roundedBox(0.03, 0.07, 0.06, 0.008, 3), R.rib);
  bracket.position.set(TUB.wall - 0.015, y, z + 0.03);
  zone.add(bracket);
  const lever = new THREE.Group();
  lever.position.set(x, y, z + 0.04);
  zone.add(lever);
  const b = batch();
  b.add(new THREE.BoxGeometry(0.03, 0.022, 0.03), R.chrome, 0.015, 0, 0);
  b.add(pictured(0.03, 0.03, 0.12, 0.009), R.striped, 0, 0, -0.07);
  b.add(pictured(0.06, 0.034, 0.03, 0.01), R.striped, -0.02, 0, -0.135);
  b.done(lever, false);
  return lever;
}

// The gear lever on the panel's left wing: its pivot, the arm out from the face and the wheel-shaped
// knob with the red lamp in it; the three gear lamps beside it and the master caution on the right
// wing, whose colours idle sets.
function gearLever(zone, R) {
  const holder = new THREE.Group();
  onFace(GEAR_LEVER[0], 0.045, 0.006).decompose(holder.position, holder.quaternion, holder.scale);
  zone.add(holder);
  const pivot = new THREE.Group();
  holder.add(pivot);
  const b = batch();
  b.add(new THREE.BoxGeometry(0.01, 0.01, 0.05), R.chrome, 0, 0, -0.025);
  const wheel = [[0.006, -0.006], [0.013, -0.006], [0.0156, -0.0048], [0.0165, -0.002], [0.0165, 0.002], [0.0156, 0.0048], [0.013, 0.006], [0.006, 0.006]];
  b.add(new THREE.LatheGeometry(wheel.map(([r, y]) => new THREE.Vector2(r, y)), 28), R.white, 0, 0, -0.055, 0, Math.PI / 2);
  b.add(dome(0.0124, 0.0124, 0.0062, 0.0045), lens(R, '#FF3B2E'), 0, 0, -0.0595, Math.PI);
  b.done(pivot, false);
  // The lamps on the panel: each a lens in its collar, the three wheels' alike.
  const fixed = batch();
  const lamp = glassLamp();
  for (const y of [0.11, 0.087, 0.064]) {
    fixed.put(collar(), R.bezel, onFace(GEAR_LEVER[0] + 0.045, y, 0, 0, Math.PI));
    fixed.put(roundLens(), lamp, onFace(GEAR_LEVER[0] + 0.045, y, 0.001, 0, Math.PI));
  }
  const caution = glassLamp();
  fixed.put(roundedBox(0.036, 0.028, 0.006, 0.002, 2), R.bezel, onFace(-0.35, 0.09, 0.003));
  fixed.put(dome(0.03, 0.022, 0.004, 0.0034), caution, onFace(-0.35, 0.09, 0.0052, 0, Math.PI));
  fixed.done(zone, false);
  return { pivot, lamp, caution };
}

// The two mirrors on the windscreen arch: each a frame with its glass turned toward the eye, on a
// stalk up to the arch.
function mirrors(b, R, A) {
  const eye = new THREE.Vector3(...HELM.eye);
  for (const spot of MIRRORS) {
    const holder = new THREE.Object3D();
    holder.position.set(...spot);
    holder.lookAt(eye.clone().add(new THREE.Vector3(-spot[0] * 0.6, 0.15, -0.5)));
    holder.updateMatrix();
    const m = holder.matrix;
    b.put(roundedBox(0.142, 0.062, 0.018, 0.007, 3), R.bezel, m.clone().multiply(at(0, 0, -0.006)));
    b.put(A.plate(0.128, 0.05, drawMirror, 1100), A.material, m.clone().multiply(at(0, 0, 0.0035)));
    const top = new THREE.Vector3(0, 0.03, -0.004).applyMatrix4(m);
    b.bar([top.x, top.y, top.z], [spot[0] * 1.08, spot[1] + 0.055, spot[2] + 0.02], 0.012, 0.012, R.bezel);
  }
}

// The grab handle on the windscreen arch's port foot, black with a striped grip band, on its two
// standoffs; the handle along the port sill rail on its two posts.
function handles(b, R) {
  const [x, y, z] = GRAB;
  for (const dy of [-0.08, 0.1]) b.bar([x + 0.035, y + dy, z + 0.03], [x - 0.012, y + dy, z], 0.016, 0.016, R.chrome);
  bent(b, [[x - 0.012, y - 0.09, z], [x - 0.012, y + 0.11, z]], 0.011, R.knob, 2, 18);
  b.tube([x - 0.012, y - 0.02, z], [x - 0.012, y + 0.05, z], 0.0125, R.striped, 18);
  const [hx, hy, hz] = HANDLE;
  const sx = hx + 0.03;
  const bow = [[-0.075, 0], [-0.075, 0.55], [-0.071, 0.88], [-0.056, 1], [0, 1], [0.056, 1], [0.071, 0.88], [0.075, 0.55], [0.075, 0]];
  bent(b, bow.map(([dz, k]) => [sx, SILL + 0.006 + (hy - SILL - 0.006) * k, hz + dz]), 0.009, R.chrome, 40, 14);
  for (const dz of [-0.075, 0.075]) b.add(new THREE.CylinderGeometry(0.014, 0.016, 0.006, 20), R.chrome, sx, SILL + 0.0085, hz + dz);
}

// A part to point at: an unseen box, named for its control, over what the hand works.
function pick(parent, name, w, h, d, spot, tilt = 0) {
  const mesh = box(parent, w, h, d, HIDDEN, ...spot, false);
  mesh.rotation.x = tilt;
  mesh.name = name;
  return mesh;
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const frame = wear(std(PAL.frame, { rough: 0.5, metal: 0.4, flat: false }), { ...KEPT, ...ENAMEL, grime: 0.15, mirror: 0.12, fill: 1 });
  const R = materials();
  const A = atlas();

  // The window: a sphere round the eye that shows what lies outside wherever nothing of the room
  // stands in front of it (the canopy, the windscreen, the hull seen through them).
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, SHELL.detail), std('#0B1118', { side: THREE.BackSide }));
  shell.name = 'lancer-shell';
  shell.userData.outside = 'window';
  shell.position.set(...HELM.eye);
  zone.add(shell);

  // The canopy as the room has it, on the same hinge as the hull's: its frame a little thicker and
  // a faint tint on the inside of the glass. The windscreen's frame and tint, fixed.
  const canopy = hinge(zone, ...HINGE);
  const c = batch();
  canopyFrame(c, frame, 0.012);
  c.done(canopy, false);
  canopy.add(new THREE.Mesh(glassShape(canopyRows(3, 0.99), HINGE, 12), basic(PAL.glass, { opacity: 0.06, side: THREE.BackSide, fog: false })));
  const s = batch();
  screenFrame(s, frame, 0.012);
  s.done(zone, false);
  zone.add(new THREE.Mesh(glassShape(screenRows(3, 0.99), [0, 0, 0], 12), basic(PAL.glass, { opacity: 0.06, side: THREE.BackSide, fog: false })));

  // Everything that stands still, gathered by material.
  const b = batch();
  tub(b, R, A);
  for (const side of [1, -1]) sideConsole(b, R, A, side);
  sidePanels(b, R, A);
  mainPanel(b, R, A);
  glareShield(b, R, A);
  const hud = headUp(zone, b, R);
  mirrors(b, R, A);
  handles(b, R);
  A.paint();
  b.done(zone, false);

  // The screens, the parts that move, and what the hands work, each with an unseen part to point at
  // over it.
  const screens = Object.fromEntries(SCREENS.map((screen) => [screen.id, display(zone, screen)]));
  const lever = throttle(zone, R);
  const grip = stick(zone, R);
  const handle = canopyHandle(zone, R);
  const gear = gearLever(zone, R);
  const step = sillStep(zone, R);
  pick(zone, 'lancer-grab', 0.14, 0.26, 0.2, GRAB);
  pick(zone, 'lancer-rail-handle', 0.12, 0.12, 0.24, HANDLE);
  pick(zone, 'lancer-throttle', 0.09, 0.14, 0.2, [THROTTLE[0], THROTTLE[1] + 0.06, THROTTLE[2] + 0.03]);
  pick(zone, 'lancer-canopy-handle', 0.12, 0.08, 0.2, [CANOPY_HANDLE[0] - 0.01, CANOPY_HANDLE[1], CANOPY_HANDLE[2] - 0.05]);
  pick(zone, 'lancer-nav', 0.06, 0.1, 0.08, facePoint(GEAR_LEVER[0], 0.045, 0.05).toArray(), PANEL.tilt);
  pick(zone, 'lancer-status', 0.18, 0.18, 0.04, STATUS, PANEL.tilt);
  pick(zone, 'lancer-radar', 0.18, 0.18, 0.04, facePoint(0, DISPLAY.rise, 0.022).toArray(), PANEL.tilt);
  pick(zone, 'lancer-comm', 0.2, 0.06, 0.16, [-0.39, CONSOLE.top + 0.02, 2.6]);

  // The lamps: a warm flood under the canopy's crown, a cool fill over the panel, and the air.
  const light = new THREE.PointLight(LAMP.color, LAMP.power, LAMP.reach, LAMP.decay);
  light.position.set(...LAMP.at);
  zone.add(light);
  const fill = new THREE.PointLight(FILL.color, FILL.power, FILL.reach, FILL.decay);
  fill.position.set(...FILL.at);
  zone.add(fill);
  const air = new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power);
  air.name = 'lancer-air';
  zone.add(air);
  return {
    canopy, step, throttle: lever, stick: grip, handle, gear, screens, hud, light, air,
    base: new THREE.Color(LAMP.color), tint: new THREE.Color(), push: 0, pitch: 0, gearDown: 1, last: null, phase: null, settled: 'docked', jumpAt: null, homeward: false,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'lancer-climb-in',
    part: 'lancer-grab',
    kind: 'ladder',
    act: 'go',
    label: 'Grab handle: climb down into the seat',
    seconds: 2.6,
    to: { at: LANDING.seat, from: LANDING.over, facing: Math.PI, pitch: -0.05, seconds: 2.6, how: 'climb' },
  },
  {
    id: 'lancer-climb-out',
    part: 'lancer-rail-handle',
    kind: 'ladder',
    act: 'go',
    label: 'Sill handle: climb out onto the sill',
    seconds: 3.0,
    to: { at: LANDING.sill, from: LANDING.over, facing: -Math.PI / 2, seconds: 3.0, how: 'climb' },
  },
  {
    id: 'lancer-throttle',
    part: 'lancer-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttle: through the gate to burner, take off',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.throttle) return;
      own.push = Math.max(own.push ?? 0, p);
      own.throttle.position.z = Math.max(own.throttle.position.z, THROTTLE[2] + TRAVEL.burner * p);
    },
  },
  { id: 'lancer-nav', part: 'lancer-nav', kind: 'switch', act: 'home', label: 'Recall: fly home to the hangar', seconds: 0.5 },
  { id: 'lancer-canopy', part: 'lancer-canopy-handle', kind: 'lever', act: 'doors', label: 'Canopy: open or shut', seconds: 0.6 },
  { id: 'lancer-status', part: 'lancer-status', kind: 'screen', act: 'sessions', label: 'Right screen: every session', seconds: 0.4 },
  { id: 'lancer-radar', part: 'lancer-radar', kind: 'screen', act: 'scanner', label: 'Radar: look outside', seconds: 0.4 },
  { id: 'lancer-comm', part: 'lancer-comm', kind: 'switch', act: 'reply', label: 'Comm: answer the session', seconds: 0.4 },
];

///////////////
// Every frame aboard
///////////////

// What the ship is doing as the HUD and the screens show it, for each phase: the nose's pitch in
// degrees, the speed in knots, the altitude in feet, the engine's speed and heat, the throttle's
// place, whether the gear is down, the HUD's mode and the load.
function state(phase, flight, t) {
  const early = Math.min(1, flight * 3);
  if (phase === 'lift') return { pitch: 4 + 16 * flight, speed: 140 + 380 * flight, alt: 40 + 9000 * flight * flight, rpm: 72 + 32 * early, egt: 520 + 380 * early, throttle: 1, gear: flight < 0.3 ? 1 : 0, mode: 'TO', g: 1.4 + flight };
  if (phase === 'jump' || phase === 'vortex') return { pitch: 26, speed: 1240, alt: 64000, rpm: 104, egt: 905, throttle: 1, gear: 0, mode: 'BURN', g: 2.6 };
  if (phase === 'drop') return { pitch: 8, speed: 980, alt: 210000, rpm: 96, egt: 840, throttle: 0.85, gear: 0, mode: 'CLB', g: 1.2 };
  if (phase === 'orbit') return { pitch: 2 * Math.sin(t * 0.2), speed: 15200, alt: 1320000, rpm: 64, egt: 480, throttle: 0.3, gear: 0, mode: 'ORB', g: 0 };
  if (phase === 'land') return { pitch: 2 - 4 * flight, speed: 140 + 500 * flight, alt: 9000 * flight * flight, rpm: 60 + 30 * flight, egt: 420 + 300 * flight, throttle: 0.4 * flight, gear: flight < 0.35 ? 1 : 0, mode: 'APP', g: 1.0 };
  return { pitch: 0, speed: 0, alt: 0, rpm: 0, egt: 24, throttle: 0, gear: 1, mode: 'NAV', g: 1.0 };
}

// Give a lens (glassLamp) its light, black for none, and the colour of its glass.
function shineLamp(material, glow, glass) {
  material.emissive.set(glow);
  material.color.set(glass);
}

export function idle(t, own, drive = {}) {
  if (!own?.throttle) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const now = state(phase, flight, t);

  // The way out and the way back: a lift from orbit is the start of the way home.
  if (phase !== own.phase) {
    if (phase === 'lift') own.homeward = own.settled === 'orbit';
    if (phase === 'docked' || phase === 'orbit') own.settled = phase;
    if (phase === 'jump') own.jumpAt = t;
    own.phase = phase;
  }

  // The throttle: pushed through the gate by the hand, held at burner as the ship flies, and back to
  // idle on the deck once nothing has been worked for a while.
  if (phase === 'docked' && (drive.kick ?? 99) > 4) own.push = 0;
  const want = Math.max(own.push ?? 0, now.throttle);
  const z = THROTTLE[2] + (want >= 1 ? TRAVEL.burner : (want * TRAVEL.mil) / 0.85);
  own.throttle.position.z += (z - own.throttle.position.z) * Math.min(1, dt * 6);

  // The stick: still on the deck, small corrections in flight, back on the climb out.
  const fly = phase === 'docked' ? 0 : 1;
  own.stick.rotation.x = fly * (0.05 * Math.sin(t * 0.9) + 0.03 * Math.sin(t * 2.3)) - (phase === 'lift' ? 0.12 * flight : 0);
  own.stick.rotation.z = fly * 0.06 * Math.sin(t * 0.7 + 1.3);

  // The gear lever up once the wheels are, and its lamps: green down, red moving, dark up. The master
  // caution flashes while a session waits on the owner.
  own.gearDown += (now.gear - own.gearDown) * Math.min(1, dt * 1.6);
  own.gear.pivot.rotation.x = GEAR.up + (GEAR.down - GEAR.up) * own.gearDown;
  shineLamp(own.gear.lamp, own.gearDown > 0.97 ? '#3CFF7A' : own.gearDown < 0.03 ? '#000000' : '#FF3B2E', '#163A20');
  const waits = !!drive.cloister;
  shineLamp(own.gear.caution, waits && (t * 2.4) % 1 < 0.55 ? '#FFB627' : waits ? '#3A2608' : '#000000', '#4A3208');

  // The pitch the HUD shows eases toward the phase's.
  own.pitch += (now.pitch - own.pitch) * Math.min(1, dt * 1.2);

  // The lamp: warm on the deck; the burner's orange and then starlight as the burn goes on, the
  // planet's blue in orbit.
  let glow = { amount: 0, color: LAMP.color };
  if (phase === 'jump' && own.jumpAt !== null) glow = shine((t - own.jumpAt) / (own.homeward ? SECONDS.home : SECONDS.out), !own.homeward);
  else if (phase === 'orbit') glow = shine(1, true);
  own.light.color.copy(own.base).lerp(own.tint.set(glow.color), Math.min(1, glow.amount * 1.6));
  own.light.intensity = LAMP.power * (1 + 2 * glow.amount);
  own.air.color.set(AIR.sky).lerp(own.tint, Math.min(1, glow.amount));

  // The screens and the HUD, painted again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const view = { t, phase, sessions, empty: !!drive.empty, gear: own.gearDown, fuel: 0.86 - (phase === 'docked' ? 0 : 0.3 * flight), ...now, pitch: own.pitch };
  view.heading = phase === 'orbit' ? (t * 3) % 360 : phase === 'docked' ? 0 : 20 * flight;
  const list = JSON.stringify(sessions.map((entry) => [entry.key, entry.name, entry.status]));
  repaint(own.screens.sessions, [phase, view.empty, list].join('|'), drawSessions, view);
  repaint(own.screens.radar, [Math.floor(t * 12), phase, list].join('|'), drawRadar, view);
  repaint(own.screens.systems, [phase, Math.round(view.rpm), Math.round(view.egt / 5), Math.round(view.gear * 20), Math.round(view.fuel * 50)].join('|'), drawSystems, view);
  repaint(own.hud, [phase, Math.round(own.pitch * 4), Math.round(view.speed / 10), Math.round(view.alt / 100), Math.round(view.heading * 2)].join('|'), drawHud, view);
}

// The room's canopy swings up with the hull's, about the same hinge, and the canopy handle is thrown
// as it goes.
export function doors(ajar, own) {
  if (own?.canopy) own.canopy.rotation.z = OPEN * between(ajar, ...TIMING.canopy);
  if (own?.step) own.step.rotation.z = (Math.PI / 2) * (1 - between(ajar, ...TIMING.reach));
  if (own?.handle) own.handle.rotation.x = -0.7 * between(ajar, 0, 0.25);
}

export function cockpit() {
  return {};
}

///////////////
// From outside
///////////////

// Seen through the shut glass from the deck: the tub's dark lining, so the eye meets the inside of
// a cockpit and not the deck through the hull; the deck under the windscreen; the glare shield with
// the HUD and its green glass on it; the consoles' tops; the panel's dim glow under the hood.
export function outside(g) {
  const lining = std(PAL.tub, { rough: 0.85, side: THREE.BackSide });
  const dark = std(TONE.glare, { rough: 0.95 });
  const grey = std(TONE.console, { rough: 0.7 });
  const run = [CANOPY[0][0] + 0.03, 3.36];
  // The lining is open over the well under the seat, so what lies between the seat and the pad is not a floor.
  const hold = [PIT.rear, SEAT_AREA.shapes[0].at[1] + SEAT_AREA.shapes[0].half[1] + 0.02];
  const tall = [SILL - TUB.floor, (SILL + TUB.floor) / 2 - 0.01];
  box(g, TUB.wall * 2 + 0.04, tall[0], hold[0] - run[0], lining, 0, tall[1], (run[0] + hold[0]) / 2, false);
  box(g, TUB.wall * 2 + 0.04, tall[0], run[1] - hold[1], lining, 0, tall[1], (hold[1] + run[1]) / 2, false);
  for (const side of [-1, 1]) box(g, TUB.wall + 0.02 - PIT.half, tall[0], hold[1] - hold[0], lining, side * (TUB.wall + 0.02 + PIT.half) / 2, tall[1], (hold[0] + hold[1]) / 2, false);
  const rows = screenRows(1);
  const pts = [];
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [a, c] = [rows[i], rows[i + 1]];
    const p = [[-a.half * 0.96, a.base - 0.01, a.z], [a.half * 0.96, a.base - 0.01, a.z], [-c.half * 0.96, c.base - 0.01, c.z], [c.half * 0.96, c.base - 0.01, c.z]];
    pts.push(...p[0], ...p[2], ...p[1], ...p[1], ...p[2], ...p[3]);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  deck.computeVertexNormals();
  g.add(new THREE.Mesh(deck, dark));
  box(g, GLARE.half * 2, 0.03, GLARE.front - GLARE.lip, dark, 0, GLARE.top - 0.015, (GLARE.front + GLARE.lip) / 2, false);
  box(g, HUD.w + 0.03, 0.05, 0.24, dark, HUD.at[0], GLARE.top + 0.022, HUD.at[2] + 0.03, false);
  const combiner = new THREE.Mesh(new THREE.PlaneGeometry(HUD.w, HUD.h), basic(PAL.hud, { opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  combiner.position.set(HUD.at[0], HUD.at[1] + (HUD.h / 2) * Math.cos(HUD.tilt), HUD.at[2] - (HUD.h / 2) * Math.sin(HUD.tilt));
  combiner.rotation.set(HUD.tilt, Math.PI, 0, 'YXZ');
  g.add(combiner);
  for (const side of [-1, 1]) box(g, CONSOLE.outer - CONSOLE.inner, 0.03, CONSOLE.z[1] - CONSOLE.z[0], grey, side * (CONSOLE.inner + CONSOLE.outer) / 2, CONSOLE.top - 0.015, (CONSOLE.z[0] + CONSOLE.z[1]) / 2, false);
  sign(g, PANEL.half * 2, PANEL.y[1] - PANEL.y[0], (pen, w, h) => {
    pen.fillStyle = '#121518';
    pen.fillRect(0, 0, w, h);
    SCREENS.forEach((screen) => {
      pen.fillStyle = screen.glow.dim;
      pen.fillRect((0.5 - screen.x / (PANEL.half * 2)) * w - w * 0.09, h * 0.3, w * 0.18, h * 0.4);
    });
  }, { x: 0, y: FACE_MID, z: PANEL.face - 0.01, rx: PANEL.tilt, ry: Math.PI, ppm: 120 });
  return {};
}
