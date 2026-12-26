// The console and the time rotor, as the tenth Doctor's console room shows them (frames 16 to 32):
// a fat round console on a mesh-clad pedestal under a dark bowl, its cream ribbed collar slotted
// all round and its paint cracked; six round coral legs lying on it from the floor up outside the
// collar and over the top to the rotor's foot; between them six panels glowing green under dark
// glass and heaped with salvage, the helm's engraved block among them; a cream bolster along the
// rim by the seat; the monitor on its jointed arm; and the rotor, a fat glass column of five tubes
// whose pistons rise and fall, standing on two cracked discs and reaching up into the ringed
// housing in the ceiling, black cables hung round it. Every lever, wheel, switch, button, knob
// and dial can be worked and has a name; a dozen of them do something to the room. The monitor
// rests on blue Gallifreyan and lists the space's sessions once it is worked or the owner is at
// the console, each row a thing to touch; in flight it shows the vortex. The rotor answers
// whatever is touched, and take-off shakes the whole console and throws sparks from its seams.
//
// What the console is made of is in the folder beside this: forge.js casts it, light.js lights it,
// faces.js draws and writes on it, layout.js says where on the panels everything lies, fittings.js has
// the controls' parts and the salvage, and case.js what the panels are set in.
import { THREE, std as rigStd, basic, sign, text, fitFont, wrap, glow, canvasTex } from '../../../storyboard/rig.js';
import { FACE, gallifreyan } from './kit.js';
import { CROWN } from './plan.js';
import { plain } from './worn.js';
import { M, TAU, look, lit, jewel, ribbed, solid, forge, made, rect, circle, rounded, inset, mix as mixed } from './console/forge.js';
import { finishes } from './console/light.js';
import * as faces from './console/faces.js';
import { FIT, CENTRE, SLOPE, FOOT, field, within, onPanel, PLATES, WORDS, OVER, KNOBS, LEVERTAGS, LOADS } from './console/layout.js';
import { shapes, beds, lever, clear, SALVAGE, SMALLS } from './console/fittings.js';
import * as casework from './console/case.js';

// The console's materials are shaded smooth unless one asks for facets: cast and turned metal, not toy blocks (28, 29).
const std = (color, o = {}) => rigStd(color, { flat: false, ...o });

const RIM = 1.25;                                   // the collar's outside, from the console's middle, in the drawing's measure (layout.js FIT)
const LEVEL = 1.08;                                 // the panels' height at their middle
const BASE = 1.46;                                  // the rotor's glass stands on the upper plate (31)
const GLASS_R = 0.33;                               // the glass's radius at its waist: the plates are 1.6 and 2 times its width
const HOUSING = CROWN - 0.75;                       // the glass's head and the foot of the short flared collar into the ceiling (about 2.8 m of glass)
const TRACK = 1.21;                                 // the groove round the drum the monitor's arm rides in
const PARK = -0.78;                                 // where the monitor rests, round the console from the helm
const FACING = 0.5;                                 // how far it is turned toward the helm while it rests
// The monitor's glass as it is drawn, in metres, and where its rows of sessions lie on it, as shares of its height:
// below the header, as many rows as there are sessions to list, up to five, none taller than `most`.
const SCREEN = { wide: 0.32, tall: 0.24, top: 0.145, room: 0.76, most: 0.38, rows: 5 };
const slotOf = (n) => Math.min(SCREEN.most, SCREEN.room / Math.max(n, 2));
const AWAKE = 45;                                   // seconds the monitor lists the sessions after it is worked
const NEAR = 2.6;                                   // and while the owner stands this close to the console's middle
const LIGHTS = [1, 0.35, 1.7];                      // the room's light at each click of the lights knob
const PACE = [1, 0.4, 2.3];                         // the rotor's resting pace at each setting of the regulator
const GLASS = [1, 0.62, 1.4];                       // the monitor's brightness at each place of its slider
const REACH_REST = 6.2;                             // how far the rotor's green reaches docked: over the console to the inner faces of the struts, dying into the amber (16, 23, 19)
const REACH_FLIGHT = 16;                            // and in flight, when the whole room goes green (25)

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
// The old six-sided panel's coordinates, which the fittings were laid out in, on the round one.
const fitted = (x, z) => [x * 0.72, z * 0.62];

///////////////
// Drawing
///////////////

// A note stuck to the monitor's casing: a few pencilled lines on paper, tinted by the instance.
function drawNote(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0,0,0,0.08)';
  pen.fillRect(0, 0, w, h * 0.14);
  gallifreyan(pen, w * 0.5, h * 0.62, h * 0.26, 'rgba(40,40,60,0.8)', 6);
  pen.strokeStyle = 'rgba(40,40,60,0.7)';
  pen.lineWidth = 2;
  for (let i = 0; i < 2; i += 1) {
    const y = h * (0.32 + i * 0.16);
    pen.beginPath();
    pen.moveTo(w * 0.12, y);
    for (let x = 0.12; x < 0.86 - 0.18 * (i % 2); x += 0.06) pen.lineTo(w * x, y + Math.sin(x * 40 + i) * 2.5);
    pen.stroke();
  }
}

// A spark: a white-hot core in an orange fringe.
function drawSpark(pen, w, h) {
  const heat = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  heat.addColorStop(0, 'rgba(255,255,255,1)');
  heat.addColorStop(0.22, 'rgba(255,244,200,1)');
  heat.addColorStop(0.45, 'rgba(255,170,60,0.55)');
  heat.addColorStop(1, 'rgba(255,90,0,0)');
  pen.fillStyle = heat;
  pen.fillRect(0, 0, w, h);
}

// What the monitor shows, in the page's own words for a session's state.
const SAID = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const NOTE = { blocked: '#FF9A86', done: '#BDF5A4', unknown: '#FFE47A', working: '#A6D8FF', idle: '#FFF08A' };
const PHASE = { docked: 'DOCKED', lift: 'DEMATERIALISING', vortex: 'IN THE VORTEX', land: 'MATERIALISING', orbit: 'IN ORBIT' };
const AMBER = '#FFB547';

// Shorten a line, a letter at a time, until it fits.
function clip(pen, words, room) {
  if (pen.measureText(words).width <= room) return words;
  let cut = words;
  while (cut.length > 1 && pen.measureText(`${cut}...`).width > room) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

// The sessions numbered as the page's list numbers them, most urgent first.
const ranked = (sessions) => sessions.map((entry, i) => ({ ...entry, n: i + 1 })).sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || a.n - b.n);

// The sessions the monitor lists, in the order of its rows: while the cloister bell rings, only
// those that need the owner.
const listedOf = (view) => {
  const all = ranked(view.sessions);
  return (view.cloister ? all.filter((entry) => entry.status === 'blocked') : all).slice(0, SCREEN.rows);
};

// The monitor at rest: circles of blue Gallifreyan turning slowly on a dark blue glass (31).
function drawResting(pen, w, h, view) {
  pen.fillStyle = '#050E2C';
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w * 0.42, h * 0.5, 0, w * 0.42, h * 0.5, w * 0.6);
  bloom.addColorStop(0, 'rgba(40,90,200,0.35)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  // The star chart: a circle with a hexagonal figure in it, a six-pointed star, and its spokes (42).
  const cx = w * 0.4;
  const cy = h * 0.5;
  const R = h * 0.4;
  pen.strokeStyle = '#8CC8FF';
  pen.lineWidth = Math.max(1.5, h * 0.006);
  pen.beginPath();
  pen.arc(cx, cy, R, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.arc(cx, cy, R * 0.86, 0, TAU);
  pen.stroke();
  for (const [r, off] of [[0.7, 0], [0.7, Math.PI / 6], [0.42, Math.PI / 6]]) {
    pen.beginPath();
    for (let k = 0; k <= 6; k += 1) {
      const a = off + (k / 6) * TAU;
      pen[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r);
    }
    pen.stroke();
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86);
    pen.stroke();
  }
  pen.fillStyle = '#BFE3FF';
  for (let k = 0; k < 40; k += 1) {
    const a = hash(k * 3.1) * TAU;
    const d = Math.sqrt(hash(k * 7.7)) * R * 0.62;
    pen.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2);
  }
  // The gyroscope: three hoops about a hub, turning slowly, on the right.
  const gx = w * 0.82;
  const gy = h * 0.34;
  for (let k = 0; k < 3; k += 1) {
    pen.save();
    pen.translate(gx, gy);
    pen.rotate(view.spin * (0.6 + 0.3 * k) + k);
    pen.beginPath();
    pen.ellipse(0, 0, h * 0.14, h * (0.05 + 0.04 * k), 0, 0, TAU);
    pen.stroke();
    pen.restore();
  }
  pen.beginPath();
  pen.arc(gx, gy, h * 0.02, 0, TAU);
  pen.fill();
  for (const [x, y, r, seed, turn] of [[0.85, 0.74, 0.12, 13, 2.1], [0.64, 0.86, 0.08, 2, -2.6], [0.16, 0.2, 0.09, 19, 1.4]]) {
    pen.save();
    pen.translate(w * x, h * y);
    pen.rotate(view.spin * turn);
    gallifreyan(pen, 0, 0, h * r, '#7CC4FF', seed);
    pen.restore();
  }
}

// The monitor's screen: one row for each of up to five sessions of the space, most urgent first,
// each one a thing to touch; while the cloister bell rings, only those that need the owner, by
// name across the glass. In flight, the box tumbling through the vortex and how far it has got.
// Over either, the telephone's caller, the reply being typed, or the static after a knock.
// At rest, and when no one has worked it or stands at the console, blue Gallifreyan.
// `view` is { phase, screen, sessions, cloister, flight, spin, blink, flash, call, draft, noise, resting }.
function drawMonitor(pen, w, h, view) {
  const u = w / 680;
  pen.save();
  if (view.resting) {
    drawResting(pen, w, h, view);
    pen.fillStyle = 'rgba(120,200,255,0.05)';
    for (let y = 0; y < h; y += 4 * u) pen.fillRect(0, y, w, u);
    pen.restore();
    return;
  }
  pen.fillStyle = '#04121A';
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.7);
  bloom.addColorStop(0, 'rgba(40,120,140,0.35)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  const phase = view.phase in PHASE ? view.phase : 'docked';
  const flying = view.screen === 'flight' && (phase === 'lift' || phase === 'vortex' || phase === 'land');
  // The scanner's Gallifreyan, faint behind everything, turning while the ship flies.
  pen.save();
  pen.globalAlpha = flying ? 0.55 : 0.16;
  pen.translate(w * 0.8, h * 0.58);
  pen.rotate(view.spin);
  gallifreyan(pen, 0, 0, h * 0.42, AMBER, 3);
  pen.rotate(-view.spin * 2.4);
  gallifreyan(pen, 0, 0, h * 0.2, '#FFCF7A', 11);
  pen.restore();
  // The header: what the ship is doing, or the cloister bell.
  const alarm = view.cloister && !flying;
  const head = h * SCREEN.top - 6 * u;
  pen.fillStyle = alarm ? (view.blink ? '#B0281C' : '#6E160E') : 'rgba(255,181,71,0.16)';
  pen.fillRect(0, 0, w, head);
  const title = alarm ? 'CLOISTER BELL' : `TARDIS  ·  ${PHASE[phase]}`;
  text(pen, title, 22 * u, head * 0.72, { font: fitFont(pen, title, w * 0.6, Math.round(40 * u), FACE, 700, 2), color: alarm ? '#FFF0E0' : AMBER, track: `${Math.round(2 * u)}px` });
  const count = view.sessions.length;
  const blocked = view.sessions.filter((entry) => entry.status === 'blocked').length;
  const tally = alarm ? `${blocked} ${blocked === 1 ? 'NEEDS' : 'NEED'} YOU` : count ? `${count} ${count === 1 ? 'SESSION' : 'SESSIONS'}` : 'NO SESSIONS';
  text(pen, tally, w - 22 * u, head * 0.7, { font: `600 ${Math.round(26 * u)}px ${FACE}`, color: alarm ? '#FFF0E0' : '#FFCF7A', align: 'right', track: `${Math.round(u)}px` });
  if (flying) {
    // The vortex: a tunnel of rings rushing out from the middle, the box tumbling in it.
    const cx = w * 0.36;
    const cy = h * 0.55;
    for (let i = 0; i < 9; i += 1) {
      const k = (i + (view.spin * 1.6) % 1) / 9;
      pen.strokeStyle = i % 2 ? `rgba(255,140,40,${0.15 + 0.6 * k})` : `rgba(90,170,255,${0.15 + 0.6 * k})`;
      pen.lineWidth = 2 + 10 * k * u;
      pen.beginPath();
      pen.ellipse(cx, cy, 12 * u + k * k * 300 * u, 8 * u + k * k * 190 * u, view.spin * 0.6 + i, 0, TAU);
      pen.stroke();
    }
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(view.spin * 3);
    pen.fillStyle = '#173A6C';
    pen.fillRect(-14 * u, -22 * u, 28 * u, 44 * u);
    pen.fillStyle = '#E8F0FF';
    pen.fillRect(-4 * u, -28 * u, 8 * u, 7 * u);
    pen.restore();
    const word = PHASE[phase];
    text(pen, word, w * 0.5, h - 70 * u, { font: fitFont(pen, word, w * 0.9, Math.round(50 * u), FACE, 700, 4), color: '#FFE2B0', align: 'center', track: `${Math.round(4 * u)}px` });
    pen.fillStyle = 'rgba(255,181,71,0.25)';
    pen.fillRect(60 * u, h - 44 * u, w - 120 * u, 14 * u);
    pen.fillStyle = AMBER;
    pen.fillRect(60 * u, h - 44 * u, (w - 120 * u) * Math.min(1, Math.max(0, phase === 'land' ? 1 - view.flight : view.flight)), 14 * u);
  } else {
    const rows = listedOf(view);
    if (!rows.length) {
      const words = phase === 'orbit' ? 'Nothing is running in this space' : 'No session in the spaces berthed here';
      text(pen, words, w / 2, h * 0.5, { font: fitFont(pen, words, w * 0.86, Math.round(38 * u), FACE, 600, 1), color: '#FFE2B0', align: 'center' });
    }
    const slot = slotOf(rows.length);
    rows.forEach((entry, i) => {
      const y = h * (SCREEN.top + i * slot);
      const tall = h * slot - 6 * u;
      const mid = y + tall / 2;
      const roomy = slot >= 0.2;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = alarm ? (view.blink ? 'rgba(176,40,28,0.5)' : 'rgba(110,22,14,0.55)') : entry.status === 'blocked' ? 'rgba(255,90,54,0.22)' : 'rgba(255,255,255,0.05)';
      pen.fillRect(12 * u, y, w - 24 * u, tall);
      if (view.flash.row === i && view.flash.level > 0) {
        pen.fillStyle = `rgba(255,226,176,${0.4 * view.flash.level})`;
        pen.fillRect(12 * u, y, w - 24 * u, tall);
      }
      pen.fillStyle = hue;
      pen.fillRect(12 * u, y, 9 * u, tall);
      const name = String(entry.name ?? '');
      if (alarm) {
        // Under the bell: the name alone, as large as the row allows, right across the glass.
        const size = Math.round(Math.min(roomy ? 52 : 44, (tall / u) * (roomy ? 0.36 : 0.6)) * u);
        pen.font = `700 ${size}px ${FACE}`;
        const lines = wrap(pen, name, w - 72 * u).slice(0, roomy ? 2 : 1);
        lines.forEach((words, k) => text(pen, clip(pen, words, w - 72 * u), 36 * u, mid + size * (0.36 + k - (lines.length - 1) / 2), { font: `700 ${size}px ${FACE}`, color: '#FFF0E0' }));
        return;
      }
      const box = Math.min(46, (tall / u) * 0.5) * u;
      if (entry.n < 10) {
        pen.strokeStyle = 'rgba(255,226,176,0.7)';
        pen.lineWidth = 2 * u;
        pen.strokeRect(32 * u, mid - box / 2, box, box);
        text(pen, String(entry.n), 32 * u + box / 2, mid + box * 0.27, { font: `700 ${Math.round(box * 0.7)}px ${FACE}`, color: '#FFE2B0', align: 'center' });
      }
      const said = SAID[entry.status] ?? SAID.unknown;
      const left = 32 * u + box + 18 * u;
      if (roomy) {
        // Room enough: the name on up to two lines, its state under it.
        const size = Math.round(Math.min(40, (tall / u) * 0.27) * u);
        pen.font = `600 ${size}px ${FACE}`;
        const lines = wrap(pen, name, w - left - 24 * u);
        const kept = lines.slice(0, 2);
        if (lines.length > 2) kept[1] = clip(pen, `${kept[1]} ${lines.slice(2).join(' ')}`, w - left - 24 * u);
        const top = mid - (kept.length * size * 1.1 + 30 * u) / 2 + size * 0.85;
        kept.forEach((words, k) => text(pen, words, left, top + k * size * 1.1, { font: `600 ${size}px ${FACE}`, color: '#F4ECD8' }));
        text(pen, said, left, top + kept.length * size * 1.1 + 6 * u, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, track: `${Math.round(2 * u)}px` });
        return;
      }
      pen.font = `700 ${Math.round(24 * u)}px ${FACE}`;
      const saidWidth = pen.measureText(said).width;
      text(pen, said, w - 26 * u, mid + 9 * u, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right' });
      // The name on one line beside its state, or on two when one would cut it and the row is tall enough.
      const room = w - 26 * u - saidWidth - 24 * u - left;
      pen.font = `600 ${Math.round(36 * u)}px ${FACE}`;
      if (pen.measureText(name).width <= room || tall / u < 70) {
        text(pen, clip(pen, name, room), left, mid + 12 * u, { font: `600 ${Math.round(36 * u)}px ${FACE}`, color: '#F4ECD8' });
        return;
      }
      // Two lines at the largest size, down to 24, that holds the whole name; a longer one is cut on its second line.
      let size = Math.round(Math.min(34, (tall / u) * 0.4) * u);
      pen.font = `600 ${size}px ${FACE}`;
      let lines = wrap(pen, name, room);
      while (lines.length > 2 && size > 24 * u) {
        size -= Math.round(2 * u);
        pen.font = `600 ${size}px ${FACE}`;
        lines = wrap(pen, name, room);
      }
      const kept = lines.length > 1 ? [lines[0], clip(pen, lines.slice(1).join(' '), room)] : lines;
      kept.forEach((words, k) => text(pen, words, left, mid + size * (0.36 + (k - (kept.length - 1) / 2) * 1.05), { font: `600 ${size}px ${FACE}`, color: '#F4ECD8' }));
    });
    const pool = alarm ? blocked : count;
    const hint = pool > rows.length ? `and ${pool - rows.length} more: touch the frame for them all` : rows.length ? 'Touch a name to open it' : '';
    if (hint) text(pen, hint, w / 2, h - 12 * u, { font: fitFont(pen, hint, w * 0.92, Math.round(24 * u), FACE, 600, 1), color: 'rgba(255,207,122,0.85)', align: 'center' });
  }
  // The telephone: whoever is most urgent, calling.
  if (view.call) {
    const hue = HUE[view.call.status] ?? HUE.unknown;
    pen.fillStyle = 'rgba(4,18,26,0.92)';
    pen.fillRect(40 * u, h * 0.3, w - 80 * u, h * 0.42);
    pen.strokeStyle = hue;
    pen.lineWidth = 4 * u;
    pen.strokeRect(40 * u, h * 0.3, w - 80 * u, h * 0.42);
    text(pen, view.blink ? 'INCOMING CALL' : 'INCOMING CALL  ·', w / 2, h * 0.41, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: '#FFCF7A', align: 'center', track: `${Math.round(3 * u)}px` });
    const name = String(view.call.name ?? '');
    text(pen, name, w / 2, h * 0.55, { font: fitFont(pen, name, w - 120 * u, Math.round(50 * u), FACE, 700, 1), color: '#FFF4E0', align: 'center' });
    text(pen, SAID[view.call.status] ?? SAID.unknown, w / 2, h * 0.66, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'center' });
  }
  // The reply as it is typed, under the keys.
  if (typeof view.draft === 'string') {
    pen.fillStyle = 'rgba(2,10,14,0.94)';
    pen.fillRect(14 * u, h * 0.6, w - 28 * u, h * 0.36);
    pen.strokeStyle = AMBER;
    pen.lineWidth = 2 * u;
    pen.strokeRect(14 * u, h * 0.6, w - 28 * u, h * 0.36);
    text(pen, 'TYPING A REPLY', 30 * u, h * 0.68, { font: `700 ${Math.round(20 * u)}px ${FACE}`, color: '#FFCF7A', track: `${Math.round(2 * u)}px` });
    pen.font = `500 ${Math.round(32 * u)}px ${FACE}`;
    let tail = view.draft.replace(/\s+/g, ' ');
    while (tail.length > 1 && pen.measureText(`${tail}_`).width > w - 64 * u) tail = tail.slice(1);
    text(pen, `${tail}${view.blink ? '_' : ' '}`, 30 * u, h * 0.84, { font: `500 ${Math.round(32 * u)}px ${FACE}`, color: '#F4ECD8' });
  }
  // A knock from the mallet: a moment of static.
  if (view.noise > 0) {
    for (let i = 0; i < 900; i += 1) {
      const k = hash(i * 7.13 + view.noise * 131);
      pen.fillStyle = `rgba(${k > 0.5 ? '230,250,255' : '0,0,0'},${0.35 + 0.5 * hash(i + view.noise * 17)})`;
      pen.fillRect(hash(i * 3.7 + view.noise) * w, hash(i * 5.3 + view.noise * 3) * h, 3 + 14 * k * u, 2 * u);
    }
  }
  // Scan lines over the glass.
  pen.fillStyle = 'rgba(120,200,255,0.05)';
  for (let y = 0; y < h; y += 4 * u) pen.fillRect(0, y, w, u);
  pen.strokeStyle = '#2A4A5A';
  pen.lineWidth = 4 * u;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.restore();
}

///////////////
// The console
///////////////

// The panels by name, k from 0 at the helm (toward the doors) round toward +x.
const DECKS = ['helm', 'pump', 'phone', 'back', 'gyro', 'keys'];

// The small fittings that can be worked one by one, panel by panel. Each is [kind, x, z, colour]
// in the old six-sided panel's coordinates (x across it, z down its slope from the rotor (-) to
// the rim (+)), which fitted() brings onto the round console's smaller panels.
const RED = '#B02A1E';
const YELLOW = '#D8A830';
const GREEN = '#3A7A3A';
const CREAM = '#E6DCC0';
const CHROME = '#C8CCD0';
const INK = '#1A1816';
const line = (kind, x0, z, count, step, colors) => Array.from({ length: count }, (_, i) => [kind, x0 + i * step, z, colors[i % colors.length]]);
const LAYOUT = [
  [
    ...line('toggle', -0.16, -0.27, 5, 0.045, [RED, CHROME, YELLOW]),
    ...line('button', 0.0, 0.31, 5, 0.055, [RED, GREEN, YELLOW, CREAM, RED]),
    ['dial', -0.42, 0.1, ''], ['dial', 0.42, 0.04, ''], ['knob', -0.38, 0.31, INK],
  ],
  [
    ...line('toggle', -0.02, -0.25, 4, 0.045, [CHROME]),
    ...line('rocker', -0.46, 0.1, 5, 0.035, [INK, RED]),
    ['knob', -0.5, 0.3, INK], ['knob', -0.4, 0.31, INK], ['knob', 0.05, 0.3, INK], ['dial', -0.24, 0.2, ''],
  ],
  [
    ...line('toggle', -0.44, 0.3, 4, 0.04, [CHROME, RED]),
    ...line('rocker', 0.08, 0.13, 4, 0.035, [RED, INK]),
    ['knob', 0.3, 0.3, INK], ['knob', 0.41, 0.31, INK], ['dial', 0.02, -0.2, ''],
  ],
  [
    ...line('toggle', 0.02, 0.06, 3, 0.04, [RED]),
    ...line('toggle', 0.18, 0.26, 4, 0.045, [CHROME, YELLOW]),
    ...line('button', -0.06, -0.3, 3, 0.04, [GREEN, CREAM, RED]),
    ...line('rocker', -0.36, -0.1, 4, 0.035, [INK, RED]),
    ['knob', 0.38, 0.05, INK], ['knob', 0.46, 0.17, INK], ['knob', -0.42, 0.28, INK],
    ['dial', -0.24, 0.1, ''], ['dial', -0.08, 0.2, ''], ['dial', 0.06, 0.24, ''],
  ],
  [
    ...line('rocker', -0.09, 0.31, 6, 0.035, [RED, INK]),
    ['knob', -0.1, 0.17, INK], ['knob', 0.0, 0.17, INK], ['knob', 0.1, 0.17, INK], ['dial', 0.33, -0.04, ''],
  ],
  [
    ...line('button', -0.46, 0.31, 4, 0.05, [RED, CREAM]),
    ['slider', -0.05, -0.21, ''], ['slider', -0.05, -0.13, ''], ['dial', 0.2, -0.25, ''],
  ],
];
// Fittings moved from where the layout puts them, to keep clear of what eggs.js lays on the panel.
const MOVED = { 'keys-dial-1': [-0.26, -0.08] };
const SMALL = LAYOUT.flatMap((items, k) => {
  const seen = {};
  return items.map(([kind, x0, z0, color], i) => {
    seen[kind] = (seen[kind] ?? 0) + 1;
    const id = `${DECKS[k]}-${kind}-${seen[kind]}`;
    const [x, z] = MOVED[id] ?? fitted(x0, z0);
    return { id, deck: k, kind, x, z, color, seed: k * 7 + i };
  });
});

// What every lever and small fitting is called. Those that do more than move and stir the rotor
// say what they do after the colon.
const NAMED = {
  'helm-lever-1': 'Door control: open or shut the doors',
  'helm-lever-2': 'Vortex loop: turns the rotor the other way',
  'right-lever-1': 'Dimensional stabiliser',
  'right-lever-2': 'Temporal grace circuit',
  'right-lever-3': 'Anti-gravity stabiliser',
  'back-lever-1': 'Fast return switch',
  'back-lever-2': 'Chameleon circuit (stuck)',
  'left-lever-1': 'Shields',
  'left-lever-2': 'Emergency power',
  'helm-toggle-1': 'Co-ordinates: galaxy',
  'helm-toggle-2': 'Co-ordinates: system',
  'helm-toggle-3': 'Co-ordinates: planet',
  'helm-toggle-4': 'Co-ordinates: continent',
  'helm-toggle-5': 'Co-ordinates: street',
  'helm-button-1': 'Date: century',
  'helm-button-2': 'Date: year',
  'helm-button-3': 'Date: day',
  'helm-button-4': 'Date: hour',
  'helm-button-5': 'Date: minute',
  'helm-dial-1': 'Altimeter',
  'helm-dial-2': 'Space-time distance',
  'helm-knob-1': 'Lights: dim, bright, or as they were',
  'pump-toggle-1': 'Atom accelerator',
  'pump-toggle-2': 'Fluid links',
  'pump-toggle-3': 'Mercury feed',
  'pump-toggle-4': 'Circuit breaker',
  'pump-rocker-1': 'Gravity well compensator',
  'pump-rocker-2': 'Hostile action displacement',
  'pump-rocker-3': 'Exterior light',
  'pump-rocker-4': 'Isomorphic lock',
  'pump-rocker-5': 'Air supply',
  'pump-knob-1': 'Vector tracker',
  'pump-knob-2': 'Zigzag plotter',
  'pump-knob-3': 'Directional unit',
  'pump-dial-1': 'Pressure: five strokes of the pump',
  'phone-toggle-1': 'Telepathic circuits',
  'phone-toggle-2': 'Space-time telegraph',
  'phone-toggle-3': 'Signal booster',
  'phone-toggle-4': 'Ringer',
  'phone-rocker-1': 'Line one',
  'phone-rocker-2': 'Line two',
  'phone-rocker-3': 'Hold',
  'phone-rocker-4': 'Do not disturb',
  'phone-knob-1': 'Tuning',
  'phone-knob-2': 'Fine tuning',
  'phone-dial-1': 'Signal strength',
  'back-toggle-1': 'Time-path indicator',
  'back-toggle-2': 'Vortex drift compensator',
  'back-toggle-3': 'Synchronic feedback circuit',
  'back-toggle-4': 'Blue stabilisers',
  'back-toggle-5': 'Atmospheric shell',
  'back-toggle-6': 'Gravity dampers',
  'back-toggle-7': 'Artron flow',
  'back-button-1': 'Space-time throttle',
  'back-button-2': 'Randomiser: every dial jumps',
  'back-button-3': 'Co-ordinate lock',
  'back-rocker-1': 'Power cell one',
  'back-rocker-2': 'Power cell two',
  'back-rocker-3': 'Power cell three',
  'back-rocker-4': 'Reserve cell',
  'back-knob-1': 'Materialisation trim',
  'back-knob-2': 'Drift',
  'back-knob-3': 'Landing angle',
  'back-dial-1': 'Artron energy',
  'back-dial-2': 'Vortex pressure',
  'back-dial-3': 'Temporal drift',
  'gyro-rocker-1': 'Inertial dampers',
  'gyro-rocker-2': 'Gyroscopic stabiliser',
  'gyro-rocker-3': 'Balance',
  'gyro-rocker-4': 'Ballast',
  'gyro-rocker-5': 'Trim',
  'gyro-rocker-6': 'Level',
  'gyro-knob-1': 'Pitch',
  'gyro-knob-2': 'Roll',
  'gyro-knob-3': 'Yaw',
  'gyro-dial-1': 'Horizon',
  'keys-button-1': 'Carriage return',
  'keys-button-2': 'Line feed',
  'keys-button-3': 'Tab stop',
  'keys-button-4': 'Margin release',
  'keys-slider-1': 'Monitor brightness',
  'keys-slider-2': 'Scanner contrast',
  'keys-dial-1': 'Words a minute',
};

// Gather a control's meshes into one group named for it, so it can be pointed at and moved.
function part(parent, name, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// Small fittings of one shape and material, drawn as one instanced mesh wherever on the console
// they sit. Each put() gives back the fitting, whose `at`, `turn` and `size` are set and then
// `place()`d to move it.
function rack(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const kinds = new Map();
  const local = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const turn = new THREE.Euler();
  const spin = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const tint = new THREE.Color();
  function place(item) {
    local.compose(at.set(...item.at), spin.setFromEuler(turn.set(...item.turn)), size.set(...item.size));
    out.multiplyMatrices(item.base, local);
    item.kind.mesh.setMatrixAt(item.index, out);
    item.kind.mesh.instanceMatrix.needsUpdate = true;
  }
  function paint(item, color, power = 1) {
    item.kind.mesh.setColorAt(item.index, tint.set(color).multiplyScalar(power));
    item.kind.mesh.instanceColor.needsUpdate = true;
  }
  return {
    put(geometry, material, holder, where, angle = [0, 0, 0], color = null, scale = [1, 1, 1]) {
      const key = `${geometry.uuid}:${material.uuid}`;
      if (!kinds.has(key)) kinds.set(key, { geometry, material, items: [], mesh: null });
      const kind = kinds.get(key);
      holder.updateWorldMatrix(true, false);
      const item = { kind, index: kind.items.length, base: inverse.clone().multiply(holder.matrixWorld), at: [...where], turn: [...angle], size: [...scale], color };
      item.place = () => place(item);
      item.paint = (hue, power) => paint(item, hue, power);
      kind.items.push(item);
      return item;
    },
    done() {
      for (const kind of kinds.values()) {
        const mesh = new THREE.InstancedMesh(kind.geometry, kind.material, kind.items.length);
        kind.mesh = mesh;
        for (const item of kind.items) {
          place(item);
          if (kind.items.some((each) => each.color)) mesh.setColorAt(item.index, tint.set(item.color ?? '#FFFFFF'));
        }
        mesh.computeBoundingSphere();
        root.add(mesh);
      }
    },
  };
}

// Where a small fitting rests, and where it is after being worked `count` times.
const toggleLean = (fit, on) => (fit.seed % 3 === 1 ? -0.42 : 0.42) * (on ? -1 : 1);
const knobTurn = (fit, count) => (fit.seed % 6) * (Math.PI / 3) + count * (Math.PI / 3);   // it clicks from mark to mark of its scale
const dialRead = (fit, count) => -1.1 + 2.2 * (0.5 + 0.5 * Math.sin(fit.seed * 2.3 + count * 1.9));
const slideAt = (fit, on) => (on ? 0.1 : -0.1) * (fit.seed % 2 ? -1 : 1);
const LIT = { toggle: '#FFB040', rocker: '#5CFFB0' };
const DARK = 0.05;                                  // how much of a jewel's colour is seen with its lamp out

// Put a small fitting where it is after `count` workings, `on` or not, `p` of the way there from
// where it was before. Each kind moves its own way, and answers: a switch snaps over and its jewel
// lights or goes out, a button burns up under the finger, a knob clicks past its mark and back, a
// needle overshoots, a slider leaves a row of lamps alight behind it.
function setFit(fit, p, state) {
  const e = ease(p);
  const { x, z } = fit;
  const [a] = fit.pieces;
  if (fit.kind === 'toggle' || fit.kind === 'rocker') {
    const over = p < 0.28 ? 0.22 * ease(p / 0.28) : p < 0.5 ? mixed(0.22, 1.12, ease((p - 0.28) / 0.22)) : 1 + 0.12 * Math.cos((p - 0.5) * 26) * Math.max(0, 1 - (p - 0.5) * 3.4);
    const lean = mixed(toggleLean(fit, !state.on), toggleLean(fit, state.on), over) * (fit.kind === 'rocker' ? 0.5 : 1);
    a.turn = [lean, 0, 0];
    a.place();
    const lamp = fit.kind === 'rocker' ? (fit.color === RED ? '#FF6A3A' : LIT.rocker) : fit.color === RED ? '#FF4A2A' : LIT.toggle;
    const on = p < 0.4 ? !state.on : state.on;
    fit.pilot?.paint(lamp, on ? 0.95 + 1.6 * Math.max(0, 1 - Math.abs(p - 0.45) * 5) * (p < 1 ? 1 : 0) : DARK);
  } else if (fit.kind === 'button') {
    a.at = [x, fit.y - 0.0062 * Math.min(1, 1.5 * swing(p)), z];
    a.place();
    a.paint(fit.color === INK ? CREAM : fit.color, p < 1 ? 0.3 + 2.4 * swing(Math.min(1, p * 1.15)) : 0.3);
  } else if (fit.kind === 'knob') {
    const click = p < 1 ? 0.09 * Math.sin(p * 20) * p * (1 - p) * 4 : 0;
    a.turn = [0, -mixed(knobTurn(fit, state.count - 1), knobTurn(fit, state.count), e) - click, 0];
    a.place();
  } else if (fit.kind === 'dial') {
    const settle = Math.sin(p * Math.PI * 3) * (1 - p) * 0.35;
    read(fit, mixed(dialRead(fit, state.count - 1), dialRead(fit, state.count), e) + settle);
  } else if (fit.kind === 'slider') {
    const at = mixed(slideAt(fit, !state.on), slideAt(fit, state.on), e);
    a.at = [x + at, fit.y, z];
    a.place();
    fit.row.forEach((lamp, i) => lamp.paint(i > 7 ? '#FF5A30' : '#FFB040', at + 0.004 >= -0.1 + i * 0.0222 ? 0.9 : DARK));
  }
}
// Set a dial's needle, clockwise as its reading climbs.
function read(fit, value) {
  fit.reading = value;
  fit.pieces[0].turn = [0, -value, 0];
  fit.pieces[0].place();
}

// The panel k's own frame in the room: its origin in the middle of the panel's plane, +y out of the
// panel, +z down its slope toward the rim, FIT of a metre to one of it whichever way.
function deckFrame(k) {
  const [s, c] = [Math.sin(SLOPE), Math.cos(SLOPE)];
  const n = new THREE.Vector3(0, FIT * c, s).normalize().multiplyScalar(FIT);
  const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(FIT, 0, 0), n, new THREE.Vector3(0, -s, FIT * c));
  frame.setPosition(0, LEVEL, CENTRE * FIT);
  return new THREE.Matrix4().makeRotationY((k * Math.PI) / 3).multiply(frame);
}

// A panel's glass, cut to its outline, with its place on the panel's pictures.
const PLACE = [-0.62, -0.32, 1.24, 0.76];
function paneGeometry() {
  const f = forge();
  const p = field(-0.02, 18);
  f.sheet(p, 0, M.black);
  const g = f.geometry();
  const at = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < at.count; i += 1) uv.setXY(i, (at.getX(i) - PLACE[0]) / PLACE[2], 1 - (at.getZ(i) - PLACE[1]) / PLACE[3]);
  g.deleteAttribute('ink');
  g.deleteAttribute('trait');
  return g;
}

// What else stands on each panel, as [x, z, reach], so the salvage keeps clear of it.
const PROPS = [
  [[-0.02, 0.02, 0.15], [-0.17, 0.1, 0.09], [0.144, -0.074, 0.05], [0.194, -0.074, 0.05], [0.324, 0.167, 0.075], [0.1, 0.0, 0.03]],
  [[-0.1, -0.012, 0.075], [0.144, -0.099, 0.075], [0.108, 0.155, 0.045], [0.18, 0.155, 0.045], [0.252, 0.155, 0.045], [0.317, 0.031, 0.066]],
  [[-0.173, 0.037, 0.115], [0.216, -0.074, 0.045], [-0.086, -0.167, 0.045], [0.086, -0.167, 0.045]],
  [[0.13, -0.074, 0.085]],
  [[0.036, -0.031, 0.075], [-0.2, -0.031, 0.08], [-0.216, 0.136, 0.05], [0.216, 0.136, 0.05]],
  [[-0.1, 0.02, 0.15], [0.3, 0.34, 0.09]],
];
const REACH = { toggle: 0.026, button: 0.022, rocker: 0.024, knob: 0.037, dial: 0.052, slider: 0.05 };
const Y = 0.0105;                                   // the top of the plates the controls are set in
const inside = (p, x, z) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) { const [[a, b], [c, d]] = [p[i], p[j]]; if ((b > z) !== (d > z) && x < ((c - a) * (z - b)) / (d - b) + a) on = !on; } return on; };
const offLine = (p, x, z) => Math.min(...p.map(([a, b], i) => { const [c, d] = p[(i + 1) % p.length]; const l = (c - a) ** 2 + (d - b) ** 2 || 1; const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - z); }));

// The console: pedestal, bowl, collar and coral; six panels of green glass over cast tracery, with
// plates let into them that carry the controls, and salvage between; the drum round the rotor's
// foot; and the monitor on its jointed arm. Returns every part that moves.
function consoleUnit(root) {
  const book = faces.atlas();
  const skin = finishes(null, faces.works());
  const { works, clear: glazing } = skin;
  const F = shapes();
  const fits = rack(root);
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const cell = new THREE.BoxGeometry(1, 1, 1);
  const ghost = (holder, w, h, d, x = 0, y = 0, z = 0) => { const box = new THREE.Mesh(cell, hidden); box.scale.set(w, h, d); box.position.set(x, y, z); holder.add(box); return box; };
  const twinkle = [];
  // Everything that never moves, in the room's own metres: one mesh of metal and the rest, one of clear glass, one of coral.
  const S = forge(undefined, 'console-metal');
  const G = forge(undefined, 'console-glass');
  const C = forge(undefined, 'console-coral');
  const pierced = forge(undefined, 'console-pierced');
  S.as('console-cast-base', () => { casework.pedestal(S, pierced); casework.bowl(S, plain ? 48 : 72); });
  casework.collar(S, plain ? 72 : 120);
  casework.bolster(S);
  S.as('console-cast-top', () => { casework.drum(S, book); casework.saucers(S); });
  S.as('console-housing', () => casework.housing(S, HOUSING, CROWN, plain ? 48 : 72));
  casework.legs(C, plain);

  // The six panels.
  const decks = [];
  // Each panel's things are a mesh of their own, so that it is drawn lightly from afar (casts).
  const lay = (k, draw) => S.as(`console-panel-${k}`, () => G.as(`console-glass-${k}`, () => S.under(decks[k].matrix, () => G.under(decks[k].matrix, () => draw(S, G)))));
  const spot = (x, y, z, turn, draw) => S.at(x, y, z, turn, 1, () => G.at(x, y, z, turn, 1, () => draw(S, G)));
  for (let k = 0; k < 6; k += 1) {
    const deck = new THREE.Group();
    deck.matrixAutoUpdate = false;
    deck.matrix.copy(deckFrame(k));
    root.add(deck);
    deck.updateMatrixWorld(true);
    decks.push(deck);
    lay(k, (f) => {
      // The bronze frame the glass is held in: a flange with a rolled edge, screwed down all round.
      const edge = field(-0.022);
      f.loft([[edge, -0.02, M.dull, 0.4], [edge, 0.006, M.bronze, 0.7], [field(-0.016), 0.0095, M.edge], [field(0.004), 0.0095, M.bronze], [field(0.0065), 0.0125, M.edge], [field(0.0105), 0.0125, M.brass], [field(0.0135), 0.009, M.edge], [field(0.015), 0.0, M.deep, 0.4]]);
      const mid = field(-0.006);
      for (let i = 0; i < mid.length; i += 1) { const [a, b] = [mid[i], mid[(i + 1) % mid.length]]; const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.085)); for (let q = 0; q < n; q += 1) f.screw(mixed(a[0], b[0], (q + 0.5) / n), mixed(a[1], b[1], (q + 0.5) / n), 0.0095, 0.0042, (i + q) % 9 === 4 ? M.dull : M.brass); }
      // The plates, standing a little over the glass on their feet.
      for (const plate of PLATES[k]) {
        f.plate(plate, 0.0035, Y, M.plate, { bevel: 0.0022, edge: M.edge });
        const rail = inset(plate, 0.0052);
        f.loft([[rail, Y, M.deep, 0.5], [inset(plate, 0.006), Y + 0.0009, M.edge], [inset(plate, 0.0072), Y + 0.0009, M.edge], [inset(plate, 0.008), Y, M.deep, 0.5]]);
      }
    });
  }

  const bulb = (k, x, z, color, y = 0) => {
    const seat = y || (PLATES[k].some((p) => inside(p, x, z)) ? Y : 0.0005);
    lay(k, () => spot(x, seat, z, null, (f) => f.turned([[0.0125, 0, M.dull, 0.5], [0.0125, 0.0016, M.edge], [0.0105, 0.0036, M.brass], [0.0078, 0.0044, M.gilt], [0.0072, 0.0018, M.deep, 0.4]], M.brass, 22)));
    const item = fits.put(F.jewel, works, decks[k], [x, seat + 0.0022, z], [0, 0, 0], color);
    twinkle.push(item);
    return item;
  };
  const pilot = (k, x, y, z, size = 0.62) => {
    lay(k, () => spot(x, y, z, null, (f) => f.turned([[0.0072, 0, M.dull, 0.5], [0.0072, 0.0012, M.gilt], [0.0052, 0.0022, M.brass], [0.0046, 0.0008, M.deep, 0.4]], M.brass, 16)));
    return fits.put(F.jewel, works, decks[k], [x, y + 0.001, z], [0, 0, 0], '#FFB040', [size, size, size]);
  };
  // Where there are words on each panel, so that no lead lies over them.
  const written = decks.map(() => []);
  const overWords = (k, x, z, room = 0.006) => written[k].some(([a, b, w, h, turn]) => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; const [u, v] = [(x - a) * c - (z - b) * s, (x - a) * s + (z - b) * c]; return Math.abs(u) < w / 2 + room && Math.abs(v) < h / 2 + room; });
  const tag = (k, words, x, z, wide, tall, style = 'ivory', turn = 0, y = Y) => {
    const t = faces.tag(book, words, wide, tall, style);
    written[k].push([x, z, wide, tall, turn]);
    lay(k, () => spot(x, y, z, [0, turn, 0], (f) => { f.plate(rect(wide + 0.0024, tall + 0.0024, 0.0014, 2), 0, 0.0016, style === 'brass' ? M.brass : style === 'black' ? M.black : style === 'red' ? M.oxblood : M.ivory, { bevel: 0.0005 }); f.picture(wide, tall, 0.0018, t.shown, t); }));
  };

  // A small salver on a stem over the rim, level, where a wallet or a cup may be put down.
  S.at(-0.661, 0, 0.661, null, 1, () => {
    S.turned([[0.022, 0.98, M.dull, 0.5], [0.022, 0.99, M.edge], [0.0085, 0.996, M.brass], [0.0065, 1.012, M.brass], [0.0095, 1.016, M.gilt], [0.0065, 1.02, M.brass], [0.02, 1.0265, M.brass, 0.6], [0.076, 1.0285, M.brass, 0.7], [0.0815, 1.0315, M.gilt], [0.0805, 1.0333, M.gilt], [0.0765, 1.0316, M.brass], [0.0752, 1.0306, M.brass]], M.brass, 48);
    S.disc(0.0754, 1.0306, faces.engraved(book, 'salver', 0.15, 0.15, [[0.5, 0.5, 0.44, 11]], '#C2A06A', null, 2200), { metal: 0.8, gloss: 0.74 });
  });

  // Every small fitting, in its bed on its plate.
  const fit = {};
  const round = PROPS.map((list) => list.map((each) => [...each]));
  for (const item of SMALL) {
    const { x, z, kind, color, deck: k, id } = item;
    const deck = decks[k];
    round[k].push([x, z, REACH[kind]]);
    if (kind === 'slider') for (const dx of [-0.12, -0.06, 0.06, 0.12]) round[k].push([x + dx, z, 0.035]);
    const row = id.replace(/-\d+$/, '');
    const over = OVER.has(row);
    let pieces = [];
    let size = [0.04, 0.05, 0.05];
    const more = { y: Y };
    if (kind === 'toggle') {
      lay(k, () => spot(x, Y, z, null, (f) => beds.toggle(f)));
      pieces = [fits.put(F.bat, works, deck, [x, Y + 0.0055, z], [0, 0, 0], color)];
      more.pilot = pilot(k, x, Y, z + (over ? 0.0215 : -0.0215));
      tag(k, WORDS[id], x, z + (over ? -0.0395 : 0.0385), 0.044, 0.0122, color === RED ? 'red' : 'ivory', Math.PI / 2);
      size = [0.034, 0.075, 0.07];
    } else if (kind === 'button') {
      lay(k, () => spot(x, Y, z, null, (f) => beds.button(f)));
      more.y = Y + 0.0015;
      pieces = [fits.put(F.cap, works, deck, [x, more.y, z], [0, 0, 0], color)];
      const wide = row === 'back-button' ? 0.0258 : 0.0335;
      tag(k, WORDS[id], x, z + (over ? -0.0275 : 0.0275), wide, 0.0102, 'black');
      size = [0.04, 0.0375, 0.04];
    } else if (kind === 'rocker') {
      lay(k, () => spot(x, Y, z, null, (f) => beds.rocker(f)));
      pieces = [fits.put(F.rocker, works, deck, [x, Y + 0.0026, z], [0, 0, 0], color === INK ? '#26211E' : color)];
      more.pilot = pilot(k, x, Y, z - 0.0265, 0.52);
      tag(k, WORDS[id], x, z + 0.0425, 0.041, 0.0118, 'ivory', Math.PI / 2);
      size = [0.0245, 0.0375, 0.045];
    } else if (kind === 'knob') {
      const [words, marks] = KNOBS[id];
      lay(k, () => spot(x, Y, z, null, (f) => beds.knob(f, faces.scale(book, id, 0.0335, marks))));
      pieces = [fits.put(F.knob, works, deck, [x, Y + 0.0008, z])];
      tag(k, words, x, z + 0.0435, 0.042, 0.0108, 'brass');
      size = [0.05, 0.05, 0.05];
    } else if (kind === 'dial') {
      lay(k, () => spot(x, Y, z, null, (f, g) => beds.dial(f, g, faces.gauge(book, id, 0.038))));
      pieces = [fits.put(F.needle, works, deck, [x, Y + 0.0122, z])];
      size = [0.1, 0.05, 0.1];
    } else if (kind === 'slider') {
      lay(k, () => spot(x, Y, z, null, (f) => {
        f.plate(rect(0.262, 0.022, 0.005), 0, 0.0028, M.black, { bevel: 0.0009 });
        f.sheet(rect(0.236, 0.0042, 0.002, 2), 0.003, M.deep, 0.1);
        f.at(0, 0.003, -0.0165, null, 1, () => f.picture(0.24, 0.0096, 0, faces.ruler(book), { metal: 0.5, gloss: 0.6 }));
        for (const s of [-1, 1]) f.screw(s * 0.1255, 0, 0.0028, 0.0034);
      }));
      more.y = Y - 0.001;
      pieces = [fits.put(F.grip, works, deck, [x, more.y, z])];
      more.row = Array.from({ length: 10 }, (_, i) => fits.put(F.jewel, works, deck, [x - 0.1 + i * 0.0222, Y + 0.0022, z + 0.0142], [0, 0, 0], '#FFB040', [0.4, 0.4, 0.4]));
      tag(k, id === 'keys-slider-1' ? 'BRIGHTNESS' : 'CONTRAST', x - 0.154, z, 0.046, 0.0112, 'ivory');
      size = [0.32, 0.05, 0.05];
    }
    const control = part(deck, `tardis-${id}`, x, 0.025, z);
    ghost(control, ...size);
    fit[id] = { ...item, ...more, pieces, reading: 0 };
  }

  // The levers, each on its quadrant with a jewel that burns while it is thrown.
  const levers = {};
  const throws = (k, id, x, z, length, rest, color, wide) => {
    const control = part(decks[k], `tardis-${id}`, x, Y, z);
    const arm = new THREE.Group();
    arm.position.y = 0.024;
    arm.rotation.x = rest;
    control.add(arm);
    lay(k, () => spot(x, Y, z, null, (f) => made(arm, works, (a) => lever(f, a, length, color, wide))));
    ghost(control, 0.05, 0.036, 0.09, 0, 0.018, 0);
    const lamp = pilot(k, x + (wide ?? 0.021) - 0.0062, Y + 0.0058, z, 0.45);
    levers[`tardis-${id}`] = { arm, rest, at: rest, lamp };
  };
  throws(0, 'helm-lever-1', 0.144, -0.074, 0.15, 0.3, M.yellow);
  throws(0, 'helm-lever-2', 0.194, -0.074, 0.15, -0.3, M.black);
  tag(0, LEVERTAGS['helm-lever-1'], 0.144, -0.018, 0.04, 0.0112, 'brass');
  tag(0, LEVERTAGS['helm-lever-2'], 0.194, -0.018, 0.04, 0.0112, 'brass');
  [[0.108, M.black], [0.18, M.red], [0.252, M.black]].forEach(([x, color], i) => { throws(1, `right-lever-${i + 1}`, x, 0.155, 0.1, 0.4, color); tag(1, LEVERTAGS[`right-lever-${i + 1}`], x, 0.2185, 0.058, 0.0192, 'ivory'); });
  throws(2, 'back-lever-1', -0.086, -0.167, 0.24, 0.25, M.red);
  throws(2, 'back-lever-2', 0.086, -0.167, 0.24, 0.1, M.yellow);
  tag(2, LEVERTAGS['back-lever-1'], -0.09, -0.111, 0.056, 0.0112, 'brass');
  tag(2, LEVERTAGS['back-lever-2'], 0.098, -0.1085, 0.054, 0.018, 'brass');
  throws(4, 'left-lever-1', -0.216, 0.136, 0.2, -0.3, M.yellow);
  throws(4, 'left-lever-2', 0.216, 0.136, 0.2, 0.2, M.red);
  tag(4, LEVERTAGS['left-lever-1'], -0.216, 0.0745, 0.046, 0.0112, 'brass');
  tag(4, LEVERTAGS['left-lever-2'], 0.216, 0.0725, 0.05, 0.0175, 'brass');

  // The helm (28): a cast grey block engraved with circular Gallifreyan, open toward the rotor, two red
  // lamps on its sloping bed, a dial in a square bezel at its front, coiled wires, and on its side the
  // lever with the black ball that takes the ship off.
  const cast = look('#8E9290', 0.8, 0.62);
  const pale = look('#D2D4CE', 0.88, 0.76);
  const [side, bed, brow] = [
    faces.engraved(book, 'flight-side', 0.2, 0.08, [[0.24, 0.5, 0.42, 4], [0.56, 0.42, 0.3, 9], [0.82, 0.58, 0.34, 15]]),
    faces.engraved(book, 'flight-bed', 0.084, 0.15, [[0.5, 0.29, 0.25, 7], [0.32, 0.68, 0.12, 12], [0.7, 0.74, 0.09, 3]], '#96988E', (pen, w, h, color) => { pen.strokeStyle = color; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(w * 0.5, h * 0.54); pen.lineTo(w * 0.36, h * 0.58); pen.moveTo(w * 0.6, h * 0.53); pen.lineTo(w * 0.68, h * 0.65); pen.stroke(); }, 2600),
    faces.engraved(book, 'flight-brow', 0.034, 0.19, [[0.5, 0.12, 0.075, 5], [0.5, 0.34, 0.085, 8], [0.5, 0.58, 0.07, 13], [0.5, 0.82, 0.085, 2]], '#A2A498', null, 2600),
  ];
  const block = part(decks[0], 'tardis-flight', -0.02, Y, 0.02);
  const readyLamp = (k, x, z) => { lay(k, () => spot(x, Y, z, null, (f) => f.turned([[0.0145, 0, M.dull, 0.5], [0.0145, 0.002, M.edge], [0.012, 0.005, M.chrome], [0.009, 0.0062, M.chrome], [0.0084, 0.002, M.deep, 0.4]], M.chrome, 24))); return fits.put(F.jewel, works, decks[k], [x, Y + 0.0032, z], [0, 0, 0], '#1E2A22', [1.15, 1.15, 1.15]); };
  const ready = { flight: readyLamp(0, 0.098, 0.033), handbrake: readyLamp(0, -0.098, 0.186), keyboard: readyLamp(5, 0.032, 0.083) };
  made(block, works, (f) => {
    f.plate(rect(0.152, 0.246, 0.008), 0, 0.01, cast, { bevel: 0.0025, edge: pale });
    for (const [x, z] of [[-0.067, 0.112], [0.067, 0.112]]) f.screw(x, z, 0.01, 0.005, M.steel);
    for (const s of [-1, 1]) {
      // A wall of the casting, highest toward its back, its brow and its outer face engraved.
      const line = [[-0.112, 0], [0.094, 0], [0.098, 0.03], [0.07, 0.062], [0.0, 0.082], [-0.07, 0.092], [-0.1, 0.086], [-0.112, 0.066]];
      f.at(s * 0.056, 0.01, 0, [0, 0, Math.PI / 2], 1, () => { f.plate(rounded(line.map(([z, y]) => [y, z]), 0.008), -0.016, 0.016, cast, { bevel: 0.0028, edge: pale }); f.at(0, -0.016, 0, [Math.PI, 0, 0], 1, () => f.sheet(rounded(line.map(([z, y]) => [y, -z]), 0.008), 0, cast, 0.6)); });
      f.at(s * 0.0724, 0.049, -0.006, [0, s * Math.PI / 2, 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.picture(0.186, 0.066, 0, side, { metal: 0.72, gloss: 0.66 })));
      f.at(s * 0.056, 0.0975, -0.036, [0.138, 0, 0], 1, () => f.picture(0.026, 0.074, 0.0002, { ...brow, v0: mixed(brow.v0, brow.v1, 0.5) }, { metal: 0.72, gloss: 0.7 }));
      f.at(s * 0.056, 0.083, 0.036, [0.295, 0, 0], 1, () => f.picture(0.026, 0.064, 0.0004, { ...brow, v1: mixed(brow.v0, brow.v1, 0.45) }, { metal: 0.72, gloss: 0.7 }));
    }
    // The bed between, its picture cut deep, and a low sill behind so the switches beyond can be seen and reached.
    f.at(0, 0.034, -0.012, [0.17, 0, 0], 1, () => { f.plate(rect(0.084, 0.196, 0.003), -0.022, 0, cast, { bevel: 0.0015, edge: pale }); f.at(0, 0, -0.018, null, 1, () => f.picture(0.078, 0.139, 0.0004, bed, { metal: 0.72, gloss: 0.66 })); });
    f.at(0, 0.01, -0.114, null, 1, () => f.block(0.142, 0.046, 0.016, cast, { r: 0.004, bevel: 0.0025, edge: pale }));
    for (const s of [-1, 1]) f.at(s * 0.026, 0.0215, 0.066, [0.17, 0, 0], 1, () => { f.turned([[0.0135, 0, M.dull], [0.0135, 0.003, M.edge], [0.0112, 0.0062, M.chrome], [0.0092, 0.0062, M.chrome], [0.009, 0.003, M.deep, 0.4]], M.chrome, 24); f.at(0, 0.0035, 0, null, 1, () => f.ball(0.0088, { ...jewel('#FF3418'), ink: jewel('#FF3418').ink.map((v) => v * 0.85) }, 18, { low: 0 })); });
    // The square bezel at its front, its little dial.
    f.at(0, 0.036, 0.107, [1.12, 0, 0], 1, () => {
      f.plate(rect(0.064, 0.056, 0.006), -0.026, 0.004, M.steel, { bevel: 0.003, edge: M.chrome });
      for (const u of [-1, 1]) for (const v of [-1, 1]) f.screw(u * 0.025, v * 0.021, 0.004, 0.0034, M.brass);
      f.turned([[0.0232, 0.004, M.dull, 0.5], [0.0225, 0.0085, M.brass], [0.0205, 0.0098, M.gilt], [0.0188, 0.0085, M.brass], [0.0186, 0.0055, M.deep, 0.5]], M.brass, 32);
      f.disc(0.0188, 0.0058, faces.watch(book), { glow: 0.6 });
    });
    // Coiled wires from the sill into the plate, and a lead to the lever's boss.
    f.coil([-0.05, 0.05, -0.116], [-0.088, 0.004, -0.178], 9, 0.0085, 0.002, M.copper, { per: 11 });
    f.coil([0.04, 0.054, -0.116], [0.062, 0.004, -0.176], 8, 0.0075, 0.0017, M.steel, { per: 11 });
    f.pipe([[-0.076, 0.03, 0.04], [-0.094, 0.034, 0.03], [-0.098, 0.018, -0.02], [-0.092, 0.002, -0.05]], 0.0036, M.cloth, { sides: 8, segs: 18 });
    f.at(0.0745, 0.056, 0, [0, 0, -Math.PI / 2], 1, () => f.turned([[0.03, 0, M.dull, 0.5], [0.03, 0.004, M.edge], [0.0235, 0.0065, M.brass], [0.0235, 0.012, ribbed(M.brass, 0)], [0.0125, 0.0135, M.gilt], [0.0125, 0.022, M.steel]], M.brass, 32));
    f.at(0.0745, 0.056, 0, [0, 0, -Math.PI / 2], 1, () => { for (let i = 0; i < 6; i += 1) f.nut(0.0265 * Math.sin(i * 1.047), 0.0265 * Math.cos(i * 1.047), 0.0045, 0.0034, M.brass, false); });
  });
  const flight = new THREE.Group();
  flight.position.set(0.1, 0.056, 0);
  flight.rotation.x = -0.55;
  block.add(flight);
  made(flight, works, (f) => {
    f.at(0, 0, 0, [0, 0, -Math.PI / 2], 1, () => f.cyl(0.0185, 0.0185, -0.008, 0.012, M.steel, 28, 0.0022));
    f.at(0.012, 0, 0, [0, 0, -Math.PI / 2], 1, () => f.nut(0, 0, 0, 0.0095, M.brass));
    // A flat bar, waisted and drilled, to the black ball.
    f.at(0.003, 0, 0, [0, 0, Math.PI / 2], 1, () => { const l = [[0.012, 0.014], [0.05, 0.0085], [0.16, 0.0068], [0.2, 0.0062]]; f.plate([...l, ...[...l].reverse().map(([y, z]) => [y, -z])], -0.0045, 0.0045, M.chrome, { bevel: 0.0016 }); f.at(0, -0.0045, 0, [Math.PI, 0, 0], 1, () => f.sheet([...l, ...[...l].reverse().map(([y, z]) => [y, -z])], 0, M.chrome, 0.8)); });
    f.at(0.003, 0.196, 0, null, 1, () => f.turned([[0.0092, 0, M.brass], [0.0098, 0.004, M.gilt], [0.0092, 0.0078, M.brass], [0.0105, 0.009, M.black], [0.021, 0.0155, M.black], [0.0288, 0.028, M.black], [0.0302, 0.0385, M.black], [0.0272, 0.0515, M.black], [0.018, 0.062, M.black], [0.007, 0.0668, M.black], [0.0055, 0.0672, M.brass], [0, 0.0676, M.brass]], M.black, 32, { soft: 1 }));
  });
  tag(0, 'DEMATERIALISE', 0.086, 0.062, 0.05, 0.0112, 'red');

  // The handbrake beside it: a chromed bar with a ribbed grip on a toothed quadrant, its red catch at the top.
  const brake = part(decks[0], 'tardis-handbrake', -0.17, Y, 0.1);
  brake.rotation.y = 0.12;
  made(brake, works, (f) => {
    f.plate(rect(0.056, 0.2, 0.007), 0, 0.007, M.bronze, { bevel: 0.0022, edge: M.edge });
    for (const [x, z] of [[-0.02, -0.088], [0.02, -0.088], [-0.02, 0.088], [0.02, 0.088]]) f.nut(x, z, 0.007, 0.0065, M.brass);
    const teeth = [];
    for (let i = 0; i <= 44; i += 1) { const a = 0.05 + (i / 44) * 1.75; const r = 0.088 + (i % 4 < 2 ? 0.006 : 0); teeth.push([Math.sin(a) * r, 0.062 - Math.cos(a) * r]); }
    const arc = [...teeth.map(([y, z]) => [y, z]), ...Array.from({ length: 16 }, (_, i) => { const a = 1.8 - (i / 15) * 1.75; return [Math.sin(a) * 0.066, 0.062 - Math.cos(a) * 0.066]; })];
    f.at(0.014, 0.006, 0, [0, 0, Math.PI / 2], 1, () => { f.plate(arc, -0.0024, 0.0024, M.steel, { bevel: 0.0006, edge: M.chrome }); f.at(0, -0.0024, 0, [Math.PI, 0, 0], 1, () => f.sheet(arc.map(([y, z]) => [y, -z]), 0, M.steel, 0.7)); });
    for (const s of [-1, 1]) f.at(s * 0.0145, 0.006, 0.07, null, 1, () => f.block(0.007, 0.036, 0.032, M.bronze, { r: 0.003, bevel: 0.002, edge: M.edge }));
    f.at(0, 0.027, 0.07, [0, 0, Math.PI / 2], 1, () => { f.cyl(0.0068, 0.0068, -0.024, 0.024, M.steel, 14, 0.001); f.nut(0, 0, 0.024, 0.0085, M.brass, false); });
  });
  const handle = new THREE.Group();
  handle.position.set(0, 0.03, 0.07);
  handle.rotation.x = -0.35;
  brake.add(handle);
  made(handle, works, (f) => {
    f.turned([[0.0125, -0.008, M.steel], [0.0132, 0.014, M.steel], [0.0098, 0.022, M.chrome], [0.0088, 0.17, M.chrome], [0.0125, 0.176, M.brass], [0.0132, 0.181, M.gilt], [0.0125, 0.186, M.brass], [0.0172, 0.189, M.rubber], [0.0186, 0.2, ribbed(M.rubber, 150)], [0.0182, 0.27, ribbed(M.rubber, 150)], [0.0172, 0.279, M.rubber], [0.0128, 0.283, M.brass], [0.0098, 0.2845, M.chrome], [0, 0.285, M.chrome]], M.chrome, 26);
    f.pipe([[0, 0.05, -0.0135], [0, 0.175, -0.0125]], 0.0024, M.steel, { sides: 8 });
    f.at(0, 0.052, -0.008, null, 1, () => f.block(0.0072, 0.012, 0.014, M.brass, { r: 0.002, bevel: 0.0012 }));
  });
  const catchPin = new THREE.Group();
  handle.add(catchPin);
  made(catchPin, works, (f) => f.at(0, 0.283, 0, null, 1, () => f.turned([[0.0076, 0, M.red], [0.0076, 0.011, M.red], [0.006, 0.0138, M.red], [0, 0.0145, M.red]], M.red, 20)));
  tag(0, 'HANDBRAKE', -0.166, 0.2115, 0.052, 0.0125, 'red', 0.12);

  // The crank: a spoked brass wheel on a pillar, its wooden handle, and the two small gears it turns.
  lay(0, () => spot(0.324, Y, 0.167, null, (f) => {
    f.turned([[0.0245, 0, M.dull, 0.5], [0.0245, 0.003, M.edge], [0.0115, 0.0075, M.bronze], [0.0095, 0.012, M.brass], [0.0088, 0.036, M.brass], [0.0125, 0.0385, M.gilt], [0.0125, 0.043, M.brass], [0.0085, 0.046, M.brass]], M.brass, 26);
    for (let i = 0; i < 3; i += 1) f.screw(0.018 * Math.sin(i * 2.09 + 0.5), 0.018 * Math.cos(i * 2.09 + 0.5), 0.0055, 0.0034);
    f.at(0, 0.06, -0.012, [Math.PI / 2, 0, 0], 1, () => f.turned([[0.0135, -0.013, M.bronze], [0.0135, 0.004, M.bronze], [0.011, 0.0065, M.edge], [0.006, 0.0068, M.brass]], M.bronze, 22));
  }));
  const crank = part(decks[0], 'tardis-crank', 0.324, Y + 0.06, 0.167);
  made(crank, works, (f) => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => {
    f.ring(0.042, 0.0048, M.brass, 44, 10);
    f.turned([[0.0098, -0.006, M.brass], [0.0104, 0, M.gilt], [0.0098, 0.0062, M.brass], [0.004, 0.0092, M.gilt], [0, 0.0095, M.gilt]], M.brass, 22);
    for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU + Math.PI * 0.75; f.pipe([[0.008 * Math.sin(a), 0, 0.008 * Math.cos(a)], [0.024 * Math.sin(a + 0.2), 0.0008, 0.024 * Math.cos(a + 0.2)], [0.0395 * Math.sin(a), 0, 0.0395 * Math.cos(a)]], (u) => 0.0032 - 0.0008 * Math.sin(u * Math.PI), M.brass, { sides: 8, segs: 9 }); }
    f.at(0.0297, 0.004, -0.0297, null, 1, () => f.turned([[0.0062, 0, M.brass], [0.0062, 0.003, M.gilt], [0.0044, 0.0042, M.dark], [0.0074, 0.0125, M.dark], [0.0082, 0.0225, M.dark], [0.0064, 0.0325, M.dark], [0.003, 0.0352, M.dark], [0, 0.0356, M.dark]], M.dark, 20, { soft: 1 }));
  }));
  const cogs = [[0.281, 0.114, 18, 0.0185, M.brass], [0.3115, 0.0925, 12, 0.0118, M.copper]].map(([x, z, n, r, m]) => {
    const cog = new THREE.Group();
    cog.position.set(x, Y, z);
    decks[0].add(cog);
    made(cog, works, (f) => {
      const p = [];
      for (let k = 0; k < n; k += 1) for (const [u, d] of [[0.04, 0], [0.3, 0.0034], [0.5, 0.0034], [0.78, 0]]) { const a = ((k + u) / n) * TAU; p.push([(r + d) * Math.sin(a), (r + d) * Math.cos(a)]); }
      f.plate(p, 0.002, 0.0072, m, { bevel: 0.0006, edge: M.gilt });
      f.turned([[r * 0.8, 0.0073, M.gilt], [r * 0.74, 0.0068, M.deep, 0.5], [r * 0.36, 0.0068, M.deep, 0.5], [r * 0.32, 0.0082, M.gilt], [r * 0.16, 0.0084, M.steel], [r * 0.16, 0.0125, M.steel], [0, 0.013, M.steel]], M.brass, 24);
      for (let k = 0; k < 4; k += 1) f.at(0, 0.0068, 0, [0, (k / 4) * TAU, 0], 1, () => f.at(0, 0, r * 0.56, null, 1, () => f.block(r * 0.13, 0.0012, r * 0.42, M.brass, { r: 0.0004, bevel: 0.0003 })));
    });
    return cog;
  });
  for (const [k, x, z, color] of [[0, 0.262, 0.055, '#6CFFB8'], [0, 0.29, 0.055, '#FFD25A'], [0, -0.302, -0.037, '#FFD25A'], [0, -0.266, -0.037, '#6CFFB8'], [1, 0.053, -0.075, '#FF6A3A'], [1, 0.053, -0.1, '#6CFFB8'], [1, 0.216, -0.037, '#FFD25A'], [2, 0.144, 0.0, '#6CFFB8'], [2, 0.18, 0.0, '#FF6A3A'], [2, 0.216, 0.0, '#FFD25A'], [3, 0.274, -0.074, '#FF6A3A'], [3, -0.274, -0.012, '#6CFFB8'], [4, -0.095, 0.03, '#6CFFB8'], [4, -0.062, 0.03, '#FFD25A'], [4, 0.144, 0.037, '#FF6A3A'], [5, -0.302, 0.112, '#FFD25A'], [5, -0.26, 0.112, '#6CFFB8']]) { bulb(k, x, z, color); round[k].push([x, z, 0.016]); }

  // The bicycle pump standing in its clamp, enamelled blue with a gold line, its hose run to its dial.
  const pump = part(decks[1], 'tardis-pump', -0.1, Y, -0.012);
  const enamel = look('#1C3F78', 0.2, 0.86);
  made(pump, works, (f) => {
    f.plate(rounded([[-0.062, -0.026], [0.062, -0.026], [0.062, 0.026], [-0.062, 0.026]], 0.008), 0, 0.007, M.iron, { bevel: 0.002, edge: M.steel });
    for (const s of [-1, 1]) f.nut(s * 0.048, 0, 0.007, 0.0085, M.brass);
    f.turned([[0.031, 0.007, M.dull, 0.5], [0.031, 0.014, M.steel], [0.0282, 0.018, M.chrome], [0.0262, 0.022, enamel], [0.0262, 0.05, enamel], [0.0264, 0.0502, M.gilt], [0.0264, 0.0522, M.gilt], [0.0262, 0.0524, enamel], [0.0262, 0.27, enamel], [0.0264, 0.2702, M.gilt], [0.0264, 0.2722, M.gilt], [0.0262, 0.2724, enamel], [0.0262, 0.294, enamel], [0.0292, 0.297, M.chrome], [0.0302, 0.302, ribbed(M.chrome, 0)], [0.0302, 0.316, M.chrome], [0.027, 0.3215, M.chrome], [0.011, 0.3235, M.chrome], [0.009, 0.3205, M.deep, 0.4]], enamel, 36);
    // The clamp: a strap round it, drawn tight by a wing nut.
    for (const y of [0.105, 0.225]) {
      f.at(0, y, 0, null, 1, () => { f.turned([[0.0268, -0.0072, M.steel], [0.0288, -0.0066, M.chrome], [0.0288, 0.0066, M.chrome], [0.0268, 0.0072, M.steel]], M.steel, 30); });
      f.at(0.034, y, 0, null, 1, () => { f.at(0, -0.0068, 0, null, 1, () => f.block(0.0165, 0.0136, 0.011, M.steel, { r: 0.002, bevel: 0.0015 })); f.at(0, 0, 0.0055, [Math.PI / 2, 0, 0], 1, () => { f.cyl(0.0034, 0.0034, 0, 0.008, M.brass, 10); for (const s of [-1, 1]) f.at(s * 0.0062, 0.0062, 0, [0, 0, s * -0.5], 1, () => f.ball(0.0046, M.brass, 10, { tall: 0.4 })); }); });
    }
    // The strut that holds the clamps off the panel.
    f.pipe([[0.0445, 0.006, -0.004], [0.0445, 0.235, -0.004]], 0.0044, M.steel, { sides: 10 });
    f.at(0.0445, 0.235, -0.004, null, 1, () => f.ball(0.0068, M.brass, 12));
  });
  const plunger = new THREE.Group();
  pump.add(plunger);
  made(plunger, works, (f) => {
    f.cyl(0.0058, 0.0058, 0.27, 0.418, M.chrome, 14);
    f.at(0, 0.418, 0, null, 1, () => f.turned([[0.0105, -0.004, M.brass], [0.0128, 0.002, M.gilt], [0.0128, 0.012, M.brass], [0.0105, 0.0165, M.gilt], [0, 0.0175, M.gilt]], M.brass, 20));
    for (const s of [-1, 1]) f.at(s * 0.0105, 0.424, 0, [0, 0, s * -Math.PI / 2], 1, () => f.turned([[0.0092, 0, M.brass], [0.0092, 0.004, M.gilt], [0.0088, 0.006, M.wood], [0.0122, 0.018, M.wood], [0.0136, 0.036, M.wood], [0.0126, 0.054, M.wood], [0.0142, 0.064, M.wood], [0.0118, 0.0715, M.wood], [0, 0.0735, M.wood]], M.wood, 22, { soft: 1 }));
  });
  lay(1, (f) => {
    const [px, pz] = fitted(-0.24, 0.2);
    f.pipe([[-0.078, 0.024, 0.006], [-0.052, 0.034, 0.03], [-0.05, 0.026, 0.085], [-0.085, 0.022, 0.108], [px + 0.05, 0.02, pz]], 0.0075, ribbed(M.cloth, 330), { sides: 10, segs: 36 });
    for (const [x, y, z, a] of [[-0.078, 0.024, 0.006, 0.8], [px + 0.052, 0.02, pz, Math.PI / 2]]) f.at(x, y, z, [Math.PI / 2, 0, -a], 1, () => f.turned([[0.0095, -0.009, M.brass], [0.0105, -0.004, ribbed(M.brass, 0)], [0.0105, 0.004, M.gilt], [0.0088, 0.009, M.brass]], M.brass, 14));
  });
  tag(1, 'KEEP PRESSED', -0.093, 0.0365, 0.056, 0.0112, 'brass');

  // The ship's bell on its bracket, with the clapper hung in it.
  lay(1, () => spot(0.144, Y, -0.099, null, (f) => {
    for (const s of [-1, 1]) { f.at(s * 0.05, 0, 0, null, 1, () => f.turned([[0.0125, 0, M.dull, 0.5], [0.0125, 0.003, M.edge], [0.0072, 0.007, M.brass], [0.0052, 0.012, M.brass], [0.0048, 0.075, M.brass], [0.0072, 0.078, M.gilt], [0.0072, 0.083, M.gilt], [0.0045, 0.086, M.brass]], M.brass, 16)); }
    f.pipe([[-0.05, 0.09, 0], [-0.044, 0.124, 0], [-0.02, 0.143, 0], [0, 0.148, 0], [0.02, 0.143, 0], [0.044, 0.124, 0], [0.05, 0.09, 0]], 0.0052, M.brass, { sides: 10, segs: 34 });
    for (const s of [-1, 1]) f.coil([s * 0.049, 0.1, 0], [s * 0.026, 0.136, 0], 1.6, 0.0085, 0.0018, M.gilt, { per: 16 });
    f.at(0, 0.148, 0, null, 1, () => f.turned([[0.0085, -0.006, M.brass], [0.0095, 0, M.gilt], [0.0072, 0.006, M.brass], [0.004, 0.0085, M.gilt], [0.0062, 0.0125, M.gilt], [0.004, 0.0165, M.gilt], [0, 0.0175, M.gilt]], M.brass, 18));
  }));
  const bell = part(decks[1], 'tardis-bell', 0.144, Y + 0.142, -0.099);
  made(bell, works, (f) => {
    f.ring(0.0052, 0.0016, M.steel, 14, 6);
    f.turned([[0.0385, -0.072, M.deep, 0.35], [0.0432, -0.0735, M.gilt], [0.0442, -0.071, M.gilt], [0.0402, -0.064, M.brass], [0.0408, -0.0622, M.gilt], [0.0335, -0.049, M.brass], [0.0285, -0.034, M.brass], [0.0268, -0.0225, M.brass], [0.0274, -0.021, M.gilt], [0.0262, -0.0195, M.brass], [0.0225, -0.0125, M.gilt], [0.0125, -0.0072, M.brass], [0.0068, -0.0062, M.gilt], [0.0055, -0.002, M.brass], [0, -0.001, M.brass]], M.brass, 44);
    f.turned([[0.012, -0.0095, M.deep, 0.2], [0.0245, -0.024, M.deep, 0.3], [0.0268, -0.036, M.dull, 0.35], [0.032, -0.05, M.dull, 0.45], [0.0385, -0.0635, M.brass, 0.6], [0.0412, -0.0728, M.brass, 0.8]].reverse(), M.dull, 36);
  });
  const clapper = new THREE.Group();
  clapper.position.y = -0.014;
  bell.add(clapper);
  made(clapper, works, (f) => { f.pipe([[0, 0, 0], [0, -0.05, 0]], 0.0019, M.steel, { sides: 7 }); f.at(0, -0.056, 0, null, 1, () => f.ball(0.0085, M.iron, 16)); f.pipe([[0, -0.062, 0], [0.001, -0.08, 0.001], [-0.001, -0.096, 0]], 0.0017, M.thread, { sides: 6, segs: 8 }); });
  tag(1, 'RING FOR ATTENTION', 0.148, -0.0735, 0.074, 0.0112, 'brass');

  // The valve wheel over its gland, and the fluid it lets up into a glass.
  lay(1, () => spot(0.317, 0.0008, 0.031, null, (f, g) => {
    f.turned([[0.03, 0, M.dull, 0.5], [0.03, 0.004, M.edge], [0.021, 0.007, M.bronze], [0.018, 0.0095, M.edge], [0.018, 0.02, M.bronze], [0.0132, 0.023, M.edge], [0.0092, 0.0245, M.steel], [0.0062, 0.026, M.steel], [0.0062, 0.043, ribbed(M.steel, 700)]], M.bronze, 26);
    for (let i = 0; i < 6; i += 1) f.nut(0.0255 * Math.sin(i * 1.047), 0.0255 * Math.cos(i * 1.047), 0.0042, 0.0042, M.brass);
    const e = clear('#E0F6F0', 0.03, 0.25);
    for (const y of [0, 0.058]) f.at(-0.062, y, 0.03, null, 1, () => f.turned([[0.0125, 0, M.dull, 0.6], [0.0125, 0.0045, M.brass], [0.0105, 0.0065, M.gilt], [0.0088, 0.0066, M.brass]], M.brass, 18));
    f.at(-0.062, 0.0645, 0.03, null, 1, () => f.ball(0.0088, M.brass, 14, { low: 0, tall: 0.7 }));
    g.at(-0.062, 0, 0.03, null, 1, () => g.turned([[0.0085, 0.006], [0.0085, 0.058]], e, 18));
    f.pipe([[-0.05, 0.005, 0.028], [-0.036, 0.008, 0.02], [-0.018, 0.012, 0.004]], 0.0042, M.copper, { sides: 8, segs: 12 });
  }));
  round[1].push([0.255, 0.061, 0.02]);
  const fluid = new THREE.Group();
  fluid.position.set(0.255, 0.0065, 0.061);
  fluid.scale.y = 0.3;
  decks[1].add(fluid);
  made(fluid, works, (f) => f.turned([[0.007, 0], [0.007, 0.05], [0, 0.0502]], solid('#FF8A2C', 5, 0.4, 0.0052), 16));
  const valve = part(decks[1], 'tardis-valve', 0.317, 0.047, 0.031);
  made(valve, works, (f) => {
    // A cast wheel with a scalloped rim, its red enamel gone where hands have been.
    const N = 60;
    f.turned(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU - Math.PI / 2; return [0.05 + 0.0068 * Math.cos(a), 0.0062 * Math.sin(a), Math.sin(a) > 0.75 ? M.oxblood : M.red, 0.75 + 0.25 * Math.sin(a)]; }), M.red, N, { soft: 3 });
    for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU; f.at(0.054 * Math.sin(a), 0, 0.054 * Math.cos(a), null, 1, () => f.ball(0.0062, M.red, 12)); }
    for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU + 0.3; f.pipe([[0.007 * Math.sin(a), 0.002, 0.007 * Math.cos(a)], [0.028 * Math.sin(a + 0.16), -0.002, 0.028 * Math.cos(a + 0.16)], [0.047 * Math.sin(a), 0, 0.047 * Math.cos(a)]], (u) => 0.0046 - 0.0012 * Math.sin(u * Math.PI), M.red, { sides: 8, segs: 10 }); }
    f.turned([[0.0118, -0.006, M.red], [0.0118, 0.0052, M.red], [0.0085, 0.0062, M.steel], [0.005, 0.0062, M.steel]], M.red, 20);
    f.nut(0, 0, 0.006, 0.0068, M.brass);
  });

  // The Trimphone (its slim handset across its top, its dial in its sloping front), its cord, and the spring.
  const phone = new THREE.Group();
  phone.position.set(-0.173, Y, 0.037);
  phone.rotation.y = 0.25;
  decks[2].add(phone);
  const grey = look('#6E7A7C', 0.0, 0.78);
  const shell = look('#EDE6D2', 0.0, 0.84);
  made(phone, works, (f) => {
    f.plate(rounded([[-0.058, -0.092], [0.058, -0.092], [0.062, 0.094], [-0.062, 0.094]], 0.016), 0.002, 0.016, grey, { bevel: 0.005 });
    for (const x of [-0.044, 0.044]) for (const z of [-0.076, 0.076]) f.at(x, 0, z, null, 1, () => f.cyl(0.0062, 0.0062, 0, 0.004, M.rubber, 12));
    // Its wedge of a body, higher at the back, sloped to the dial.
    const O = (w, z0, z1, r = 0.012) => rounded([[-w, z0], [w, z0], [w, z1], [-w, z1]], r, 5);
    f.loft([[O(0.053, -0.086, 0.09), 0.016, shell, 0.6], [O(0.0525, -0.085, 0.086), 0.03, shell], [O(0.05, -0.082, 0.04), 0.05, shell], [O(0.046, -0.078, 0.022, 0.009), 0.055, shell]]);
    f.sheet(O(0.046, -0.078, 0.022, 0.009), 0.055, shell);
    // The rest for the handset, a trough lined with grey.
    f.at(0, 0.055, -0.03, null, 1, () => { f.plate(rounded([[-0.0145, -0.05], [0.0145, -0.05], [0.0145, 0.05], [-0.0145, 0.05]], 0.006), 0, 0.0052, grey, { bevel: 0.0022 }); for (const s of [-1, 1]) f.at(0, 0.004, s * 0.034, null, 1, () => f.block(0.021, 0.0062, 0.01, grey, { r: 0.003, bevel: 0.002 })); });
    f.at(0.05, 0.036, 0.06, null, 1, () => f.ball(0.0042, jewel('#58FFA0'), 12));
  });
  const face = new THREE.Group();
  face.position.set(0, 0.0452, 0.063);
  face.rotation.x = 0.46;
  phone.add(face);
  made(face, works, (f) => { f.turned([[0.0365, -0.012, shell, 0.6], [0.0365, 0, shell], [0.0342, 0.002, shell], [0.0318, 0.0008, grey]], shell, 40); f.disc(0.032, 0.001, faces.phoneDial(book), { glow: 0.8, gloss: 0.6 }); f.at(0, 0.0052, 0, null, 1, () => f.disc(0.0132, 0, faces.phoneNumber(book), { glow: 0.4 })); f.turned([[0.0152, 0.0042, M.chrome], [0.0148, 0.0058, M.chrome], [0.0132, 0.0056, M.chrome]], M.chrome, 26); f.at(0.0235, 0.0022, 0.0205, [0, -0.86, 0], 1, () => f.block(0.0028, 0.0022, 0.013, M.chrome, { r: 0.0008, bevel: 0.0008 })); });
  const fingers = new THREE.Group();
  face.add(fingers);
  made(fingers, works, (f) => {
    // The finger wheel: a ring of clear dark plastic with ten holes, built of the web between them.
    f.turned([[0.0312, 0.0025, grey], [0.0312, 0.0046, grey], [0.0295, 0.0052, grey], [0.0278, 0.005, grey]], grey, 40);
    f.turned([[0.0155, 0.005, grey], [0.0148, 0.0052, grey], [0.0135, 0.0046, grey]], grey, 30);
    for (let k = 0; k < 10; k += 1) { const a = 0.75 - k * 0.5; f.at(0.0214 * Math.sin(a), 0.0044, -0.0214 * Math.cos(a), null, 1, () => f.ring(0.0054, 0.0011, grey, 18, 6)); if (k) { const b = a + 0.25; f.pipe([[0.0145 * Math.sin(b), 0.0044, -0.0145 * Math.cos(b)], [0.0285 * Math.sin(b), 0.0044, -0.0285 * Math.cos(b)]], 0.0012, grey, { sides: 6 }); } }
  });
  const handset = part(phone, 'tardis-phone', 0, 0.072, -0.03);
  made(handset, works, (f) => {
    const line = [[-0.088, 0.0095, 0.018], [-0.07, 0.013, 0.02], [-0.05, 0.0098, 0.0145], [-0.02, 0.008, 0.0118], [0.02, 0.008, 0.0118], [0.05, 0.0098, 0.0145], [0.07, 0.013, 0.02], [0.088, 0.0095, 0.018]];
    f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.loft([[inset(rounded([[-0.018, -0.0095], [0.018, -0.0095], [0.018, 0.0095], [-0.018, 0.0095]], 0.007, 4), 0.004), -0.0905, shell], ...line.map(([z, h, w]) => [rounded([[-w, -h], [w, -h], [w, h], [-w, h]], Math.min(h, w) * 0.75, 4), z, shell]), [inset(rounded([[-0.018, -0.0095], [0.018, -0.0095], [0.018, 0.0095], [-0.018, 0.0095]], 0.007, 4), 0.004), 0.0905, shell]]));
    f.at(0, 0, 0.0905, [Math.PI / 2, 0, 0], 1, () => f.sheet(rect(0.028, 0.011, 0.003), 0, shell));
    for (const s of [-1, 1]) f.at(0, 0.0128, s * 0.07, null, 1, () => { f.turned([[0.0148, 0, grey], [0.0142, 0.0012, grey], [0, 0.0008, grey]], grey, 22); for (let q = 0; q < 7; q += 1) f.at(q ? 0.0075 * Math.sin(q * 1.047) : 0, 0.0012, q ? 0.0075 * Math.cos(q * 1.047) : 0, null, 1, () => f.turned([[0.0013, 0.0001], [0, 0.0002]], M.deep, 8)); });
    ghost(handset, 0.13, 0.13, 0.2, 0, -0.03, 0.02);
  });
  lay(2, (f) => { f.coil([-0.235, 0.026, 0.08], [-0.262, 0.012, 0.13], 9, 0.0075, 0.0021, grey, { per: 12 }); f.coil([-0.262, 0.012, 0.13], [-0.19, 0.009, 0.136], 11, 0.0068, 0.0021, grey, { per: 12 }); });
  tag(2, 'POLICE PUBLIC CALL', -0.142, 0.134, 0.066, 0.0112, 'black', 0.25);
  lay(2, () => spot(0.216, 0.0008, -0.074, null, (f) => { f.turned([[0.0262, 0, M.dull, 0.5], [0.0262, 0.004, M.edge], [0.0215, 0.0075, M.brass], [0.0205, 0.016, ribbed(M.brass, 0)], [0.0185, 0.0185, M.gilt], [0.0148, 0.018, M.deep, 0.4]], M.brass, 28); for (let i = 0; i < 3; i += 1) f.screw(0.0238 * Math.sin(i * 2.09), 0.0238 * Math.cos(i * 2.09), 0.0044, 0.003); }));
  const spring = part(decks[2], 'tardis-spring', 0.216, 0.018, -0.074);
  made(spring, works, (f) => {
    f.coil([0, 0, 0], [0, 0.185, 0], 9, 0.0158, 0.0027, M.chrome, { sides: 8, per: 20, swell: (u) => 1 - 0.28 * u });
    f.at(0, 0.205, 0, null, 1, () => f.turned([[0.012, -0.0235, M.brass], [0.0132, -0.021, M.gilt], [0.0118, -0.0185, M.red], [0.0208, -0.0115, M.red], [0.0238, 0, M.red], [0.0208, 0.0115, M.red], [0.0118, 0.0208, M.red], [0, 0.0238, M.red]], M.red, 28, { soft: 1 }));
  });

  // The helmic regulator standing up on its post, a pointer at its foot saying how fast; the mallet on its
  // string over the collar.
  lay(3, () => spot(0.13, 0.0008, -0.074, null, (f) => {
    f.turned([[0.046, 0, M.dull, 0.5], [0.046, 0.005, M.edge], [0.043, 0.008, M.bronze], [0.0405, 0.0082, M.edge]], M.bronze, 40);
    f.disc(0.0405, 0.0083, faces.scale(book, 'pace', 0.0405, ['AS IT WAS', 'SLOW', 'FAST'], 'ivory'), { gloss: 0.6, glow: 0.3 });
    f.turned([[0.0142, 0.0085, M.dull, 0.6], [0.0142, 0.012, M.edge], [0.0098, 0.018, M.brass], [0.0088, 0.024, M.brass], [0.0112, 0.0275, M.gilt], [0.0085, 0.031, M.brass], [0.0078, 0.118, M.brass], [0.0112, 0.121, M.gilt], [0.0112, 0.126, M.brass]], M.brass, 22);
    f.at(0, 0.14, -0.013, [Math.PI / 2, 0, 0], 1, () => f.turned([[0.0148, -0.015, M.bronze], [0.0148, 0.003, M.bronze], [0.0118, 0.0062, M.edge], [0.006, 0.0065, M.brass]], M.bronze, 24));
  }));
  const pacer = new THREE.Group();
  pacer.position.set(0.13, 0.0095, -0.074);
  decks[3].add(pacer);
  made(pacer, works, (f) => { f.plate([[0, -0.0372], [0.0032, -0.0275], [0.0026, 0], [-0.0026, 0], [-0.0032, -0.0275]], 0, 0.0016, M.red, { bevel: 0.0004 }); f.turned([[0.0165, 0, M.brass], [0.0165, 0.0022, M.gilt], [0.0145, 0.003, M.brass]], M.brass, 22); });
  const wheel = part(decks[3], 'tardis-wheel', 0.13, 0.142, -0.074);
  made(wheel, works, (f) => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => {
    f.turned(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU - Math.PI / 2; return [0.07 + 0.0088 * Math.cos(a), 0.0082 * Math.sin(a), i % 12 > 9 ? M.oxblood : M.red, 0.8 + 0.2 * Math.sin(a)]; }), M.red, 64, { soft: 3 });
    f.at(0, 0.0074, 0, null, 1, () => f.ring(0.07, 0.0016, M.gilt, 56, 6));
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; f.at(0, 0, 0, [0, a, 0], 1, () => f.at(0, 0, 0.012, [Math.PI / 2, 0, 0], 1, () => f.turned([[0.0052, 0, M.brass], [0.0036, 0.01, M.brass], [0.0058, 0.018, M.gilt], [0.0034, 0.026, M.brass], [0.0044, 0.052, M.brass]], M.brass, 12))); }
    // Its king spoke, bound in white cord where it meets the rim, and the ivory knob to spin it by.
    f.at(0, 0, 0.07, [0, 0, Math.PI / 2], 1, () => f.turned([[0.0092, -0.017, M.dark], [0.0104, -0.0155, M.leather], [0.0104, 0.0155, ribbed(M.leather, 420)], [0.0092, 0.017, M.dark]], M.leather, 18));
    f.at(0.0606, 0.0066, -0.035, null, 1, () => f.turned([[0.0058, 0, M.brass], [0.0058, 0.0035, M.gilt], [0.0036, 0.005, M.brass], [0.0062, 0.0135, M.ivory], [0.0088, 0.021, M.ivory], [0.0084, 0.0275, M.ivory], [0.0045, 0.0315, M.ivory], [0, 0.032, M.ivory]], M.ivory, 18, { soft: 1 }));
    f.turned([[0.0175, -0.007, M.brass], [0.0188, 0, M.gilt], [0.0175, 0.0078, M.brass], [0.0142, 0.0105, M.gilt], [0.0125, 0.0098, M.deep, 0.6], [0.0085, 0.0125, jewel('#8E2A18')], [0, 0.0148, jewel('#8E2A18')]], M.brass, 28);
  }));
  const hook = new THREE.Group();
  hook.position.set(-0.113, 0.985, -1.0755);
  hook.rotation.y = Math.PI + 0.104;
  root.add(hook);
  made(hook, works, (f) => {
    f.at(0, 0.004, -0.125, null, 1, () => { f.plate(rect(0.04, 0.05, 0.008), 0, 0.006, M.bronze, { bevel: 0.002, edge: M.edge }); for (const s of [-1, 1]) f.nut(0, s * 0.015, 0.006, 0.0062, M.brass); });
    f.pipe([[0, 0.012, -0.125], [0, 0.03, -0.09], [0, 0.031, -0.03], [0, 0.018, 0.012], [0, 0.002, 0.018], [0, -0.004, 0.03], [0, 0.007, 0.04]], (u) => 0.0055 - 0.0018 * u, M.brass, { sides: 10, segs: 34 });
    f.at(0, 0.008, 0.0405, null, 1, () => f.ball(0.0052, M.gilt, 12));
  });
  const mallet = part(hook, 'tardis-mallet', 0, 0, 0.027);
  made(mallet, works, (f) => {
    // Its string: a loop over the hook, twisted together and whipped to the shaft.
    for (const s of [-1, 1]) f.pipe([[0, 0.003, 0], [s * 0.0075, -0.012, 0.001], [s * 0.0062, -0.034, 0], [s * 0.002, -0.05, s * 0.002], [0, -0.062, 0]], 0.0017, ribbed(M.thread, 420), { sides: 7, segs: 20 });
    f.turned([[0.0098, -0.074, M.thread], [0.0098, -0.056, M.thread]], ribbed(M.thread, 480), 16);
    f.pipe([[0.008, -0.07, 0.004], [0.013, -0.082, 0.006], [0.011, -0.098, 0.007]], 0.0014, M.thread, { sides: 6, segs: 8 });
    f.turned([[0.0132, -0.262, M.wood], [0.0125, -0.2, M.wood], [0.0098, -0.13, M.wood], [0.0106, -0.08, M.wood], [0.0098, -0.05, M.wood], [0.0072, -0.045, M.wood], [0, -0.044, M.wood]], M.wood, 20, { soft: 1 });
    f.at(0, -0.264, 0, [0, 0, Math.PI / 2], 1, () => {
      f.turned([[0, -0.066, M.pale, 0.7], [0.031, -0.066, M.pale], [0.0345, -0.063, M.pale], [0.0372, -0.052, M.pale], [0.0368, -0.0455, M.pale], [0.0385, -0.0452, M.brass], [0.0385, -0.034, M.brass], [0.0366, -0.0338, M.pale], [0.0382, 0, M.pale], [0.0366, 0.0338, M.pale], [0.0385, 0.034, M.brass], [0.0385, 0.0452, M.brass], [0.0368, 0.0455, M.pale], [0.0372, 0.052, M.pale], [0.0345, 0.063, M.pale], [0.031, 0.066, M.pale], [0, 0.0655, M.pale]], M.pale, 32);
    });
  });

  // The gyroscope in its hoops, the glass dome over its glowing works.
  lay(4, () => spot(0.036, 0.0008, -0.031, null, (f) => {
    f.turned([[0.038, 0, M.dark, 0.5], [0.0395, 0.004, M.dark], [0.036, 0.0095, M.dark], [0.0215, 0.0135, M.brass], [0.0225, 0.0165, M.gilt], [0.0142, 0.0205, M.brass], [0.0098, 0.03, M.brass], [0.0078, 0.05, M.brass], [0.0108, 0.056, M.gilt], [0.0078, 0.062, M.brass], [0.0062, 0.082, M.brass]], M.brass, 32);
    // The fork it is held in.
    f.pipe(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12 - 0.5) * Math.PI * 0.98; return [0.0855 * Math.cos(a), 0.17 + 0.0855 * Math.sin(a), 0]; }), 0.0042, M.brass, { sides: 9, segs: 40 });
    for (const s of [-1, 1]) f.at(s * 0.0855, 0.172, 0, null, 1, () => f.ball(0.0078, M.gilt, 14));
  }));
  const gyro = part(decks[4], 'tardis-gyro', 0.036, 0.171, -0.031);
  made(gyro, works, (f) => {
    for (const [r, turn] of [[0.076, [Math.PI / 2, 0, 0]], [0.067, [0, 0, 0]]]) f.at(0, 0, 0, turn, 1, () => f.turned([[r - 0.0022, -0.0042, M.brass], [r + 0.0014, -0.0042, M.gilt], [r + 0.0022, 0, M.brass], [r + 0.0014, 0.0042, M.gilt], [r - 0.0022, 0.0042, M.brass], [r - 0.0022, -0.0042, M.dull, 0.7]], M.brass, 60));
    for (const [x, y, z] of [[0.0715, 0, 0], [-0.0715, 0, 0], [0, 0.0665, 0], [0, -0.0665, 0]]) f.at(x, y, z, null, 1, () => f.ball(0.0048, M.steel, 12));
    f.pipe([[0, -0.066, 0], [0, 0.066, 0]], 0.0022, M.steel, { sides: 8 });
  });
  const flywheel = new THREE.Group();
  gyro.add(flywheel);
  made(flywheel, works, (f) => {
    f.turned([[0.04, -0.0062, M.brass], [0.05, -0.0068, M.gilt], [0.052, 0, ribbed(M.brass, 0)], [0.05, 0.0068, M.gilt], [0.04, 0.0062, M.brass], [0.038, 0.0022, M.dull, 0.7], [0.038, -0.0022, M.dull, 0.7], [0.04, -0.0062, M.brass]], M.brass, 52);
    for (let i = 0; i < 3; i += 1) f.at(0, 0, 0, [0, (i / 3) * TAU, 0], 1, () => f.at(0, -0.0016, 0.0265, null, 1, () => f.block(0.0082, 0.0036, 0.028, M.brass, { r: 0.002, bevel: 0.001 })));
    f.turned([[0.006, -0.012, M.steel], [0.0125, -0.006, M.gilt], [0.0125, 0.006, M.gilt], [0.006, 0.012, M.steel]], M.gilt, 22);
    f.at(0, 0, 0, null, 1, () => f.turned([[0.0128, -0.003], [0.0128, 0.003]], lit('#6CFFC8', 1.5), 22));
  });
  const dome = part(decks[4], 'tardis-dome', -0.2, 0.0008, -0.031);
  made(dome, works, (f) => {
    f.turned([[0.0755, 0, M.dark, 0.5], [0.077, 0.006, M.dark], [0.0725, 0.0125, M.dark], [0.0705, 0.0145, M.gilt], [0.0705, 0.024, M.dark], [0.0675, 0.0285, M.dark], [0.0665, 0.03, M.brass], [0.0585, 0.0315, M.gilt], [0.056, 0.03, M.brass], [0.018, 0.031, M.dull, 0.6]], M.dark, 48);
    for (let i = 0; i < 6; i += 1) { const a = i * 1.047 + 0.3; f.at(0.046 * Math.sin(a), 0.0305, 0.046 * Math.cos(a), null, 1, () => { f.turned([[0.0062, 0, M.brass], [0.0062, 0.003, M.gilt], [0.0036, 0.006, look('#EDE6D2', 0, 0.8)], [0.0036, 0.018, look('#EDE6D2', 0, 0.8)], [0.0044, 0.0195, M.brass], [0.0044, 0.0235, M.gilt], [0, 0.0245, M.gilt]], M.brass, 12); }); f.pipe([[0.046 * Math.sin(a), 0.053, 0.046 * Math.cos(a)], [0.036 * Math.sin(a + 0.2), 0.062, 0.036 * Math.cos(a + 0.2)], [0.016 * Math.sin(a + 0.4), 0.05, 0.016 * Math.cos(a + 0.4)], [0.0115 * Math.sin(a + 0.4), 0.034, 0.0115 * Math.cos(a + 0.4)]], 0.0011, i % 2 ? M.copper : M.red, { sides: 5, segs: 14 }); }
    f.turned([[0.0125, 0.03, M.brass], [0.0125, 0.0375, ribbed(M.brass, 0)], [0.009, 0.0395, M.gilt], [0.0042, 0.0405, M.brass], [0.0036, 0.052, M.brass]], M.brass, 20);
    for (const s of [-1, 1]) f.pipe([[s * 0.0036, 0.05, 0], [s * 0.012, 0.062, 0], [s * 0.012, 0.076, 0]], 0.0012, M.steel, { sides: 6, segs: 10 });
    f.at(0, 0.0315, 0.0665, null, 1, () => {});
  });
  const ember = basic('#FFC060', { fog: false });
  made(dome, ember, (f) => f.coil([-0.012, 0.077, 0], [0.012, 0.077, 0], 6, 0.0055, 0.0011, M.gilt, { per: 12 }));
  const domeGlow = glow(dome, '#FFC060', 0.2, 0, 0.077, 0, 0.5);
  const lid = new THREE.Group();
  lid.position.y = 0.03;
  dome.add(lid);
  const pane = clear('#D6F2FF', 0.02, 0.18);
  made(lid, glazing, (g) => g.turned(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * (Math.PI / 2); return [0.0605 * Math.cos(a) ** 0.72, 0.028 + 0.066 * Math.sin(a), pane]; }).reduce((all, each) => [...all, each], [[0.0605, 0.001, pane]]), pane, 44, { soft: 3 })).renderOrder = 4;
  made(lid, works, (f) => { f.turned([[0.0628, 0, M.brass], [0.0636, 0.0028, M.gilt], [0.0628, 0.0056, M.brass], [0.0606, 0.006, M.brass]], M.brass, 44); f.at(0, 0.0935, 0, null, 1, () => f.turned([[0.0092, 0, M.brass], [0.0098, 0.002, M.gilt], [0.0048, 0.0042, M.brass], [0.0042, 0.007, M.brass], [0.0082, 0.0115, M.gilt], [0.0072, 0.0165, M.gilt], [0, 0.0192, M.gilt]], M.brass, 20, { soft: 1 })); });

  // The keypad in the typewriter's place (29): round glass-topped keys on their stems over a sloping bank,
  // each its own letter; sliders in their tracks behind it.
  const keys = part(decks[5], 'tardis-keyboard', -0.1, Y, 0.02);
  keys.rotation.y = 0.08;
  const keyBed = new THREE.Group();
  keyBed.position.y = 0.014;
  keyBed.rotation.x = 0.13;
  keys.add(keyBed);
  made(keys, works, (f) => {
    f.plate(rounded([[-0.124, -0.079], [0.124, -0.079], [0.124, 0.079], [-0.124, 0.079]], 0.012), 0, 0.009, M.black, { bevel: 0.003 });
    for (const x of [-0.112, 0.112]) for (const z of [-0.067, 0.067]) f.screw(x, z, 0.009, 0.0046);
  });
  made(keyBed, works, (f) => {
    const O = (d) => rounded([[-0.116 + d, -0.072 + d], [0.116 - d, -0.072 + d], [0.116 - d, 0.07 - d], [-0.116 + d, 0.07 - d]], 0.01 - d * 0.5, 5);
    f.loft([[O(0), -0.02, M.black, 0.5], [O(0), 0.016, M.black], [O(0.0025), 0.0188, M.black], [O(0.0075), 0.0188, M.black], [O(0.0085), 0.0175, M.gilt], [O(0.0098), 0.0175, M.gilt], [O(0.0115), 0.012, M.deep, 0.4]]);
    f.sheet(O(0.0115), 0.012, M.deep, 0.35);
    // The bars the keys ride on, stepped up toward the rotor.
    for (let row = 0; row < 5; row += 1) f.at(0, 0.012, -0.054 + row * 0.027, null, 1, () => f.block(0.2, 0.0022, 0.006, M.steel, { r: 0.0015, bevel: 0.0008 }));
  });
  ghost(keys, 0.26, 0.125, 0.17, 0, 0.05, 0);
  const typed = [];
  const LETTERS = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'L', 'O', 'P', ',', '.', '?', '!', '&', '£'];
  const letterDisc = (() => { const f = forge(); f.disc(0.0093, 0, { u0: 0, u1: 1, v0: 0, v1: 1 }, { glow: -1, gloss: 0.86, sides: 20 }); return f.geometry(); })();
  const letters = [];
  const key = (x, y, z, words, dark, scale = [1, 1, 1]) => {
    const cap = fits.put(F.key, works, keyBed, [x, y, z], [0, 0, 0], null, scale);
    const place = faces.cap(book, words, dark);
    const face = fits.put(letterDisc, works, keyBed, [x, y + 0.0106, z], [0, 0, 0], new THREE.Color(place.u0, place.v0, place.u1 - place.u0), scale);
    letters.push([face, place]);
    return { cap, face };
  };
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = -0.0925 + col * 0.0262 + (row % 2 ? 0.0032 : -0.0032);
      const z = -0.027 + row * 0.0262;
      const y = 0.0218 + (3 - row) * 0.0022;
      typed.push({ x, y, z, down: 0, ...key(x, y, z, LETTERS[row * 8 + col], (row * 8 + col) % 13 !== 6) });
    }
  }
  [['SHIFT', -0.078], ['BACK', -0.026], ['TAB', 0.026], ['SEND', 0.078]].forEach(([words, x]) => key(x, 0.031, -0.0545, words, false, [1.18, 1, 1.05]));

  // The salvage: each piece as near as it can lie to where it is wished, clear of everything else and off the plates.
  const flat = PLATES.map((list) => [...list]);
  const WIRED = new Set(['board', 'gears', 'valve', 'terminals', 'fuses', 'bobbin', 'sight', 'level', 'quartz', 'bubbles', 'sea']);
  const live = decks.map(() => []);
  LOADS.forEach((list, k) => {
    list.forEach(([name, wx, wz], n) => {
      const thing = SALVAGE[name];
      let best = null;
      for (let i = 0; i < 700; i += 1) {
        const d = 0.0125 * Math.sqrt(i);
        const a = i * 2.39996;
        const [x, z] = [wx + d * Math.sin(a), wz + d * Math.cos(a)];
        if (!within(x, z, thing.r)) continue;
        if (round[k].some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + thing.r + 0.003)) continue;
        if (flat[k].some((p) => inside(p, x, z) || offLine(p, x, z) < thing.r - 0.002)) continue;
        best = [x, z];
        break;
      }
      if (!best || (plain && n > 6)) return;
      round[k].push([...best, thing.r]);
      if (WIRED.has(name)) live[k].push([...best, thing.r]);
      lay(k, () => spot(best[0], 0.0006, best[1], [0, (hash(k * 7 + n) - 0.5) * 0.9, 0], (f, g) => thing.draw(f, g, hash(k * 13 + n * 3.7), book)));
    });
    // Leads over the glass from the drum and between the plates: cloth, copper and rubber, a plug at each end.
    const mats = [M.cloth, M.rubber, M.copper, M.thread];
    // A short lead from each of the larger pieces to the nearest plate, so that all of it is wired in to something.
    live[k].forEach(([x, z, r], n) => {
      if (plain) return;
      let to = null;
      for (const p of PLATES[k]) for (const [u, v] of inset(p, 0.0135)) { if ([0.55, 0.7, 0.85, 1].some((q) => [-1, 0, 1].some((side) => { const l = Math.hypot(u - x, v - z) || 1; const b = side * 0.022 * 4 * q * (1 - q); return overWords(k, mixed(x, u, q) - ((v - z) / l) * b, mixed(z, v, q) + ((u - x) / l) * b); }))) continue; const d = Math.hypot(u - x, v - z); if (!to || d < to[2]) to = [u, v, d]; }
      if (!to || to[2] > 0.13) return;
      const [dx, dz] = [to[0] - x, to[1] - z];
      const l = Math.hypot(dx, dz);
      const bow = 0.022 * (hash(k * 5 + n * 3) > 0.5 ? 1 : -1);
      const start = [x + (dx / l) * r * 0.86, z + (dz / l) * r * 0.86];
      const mid = [mixed(start[0], to[0], 0.5) - (dz / l) * bow, mixed(start[1], to[1], 0.5) + (dx / l) * bow];
      lay(k, (f) => {
        f.pipe([[start[0], 0.0035, start[1]], [mixed(start[0], mid[0], 0.5), 0.0085, mixed(start[1], mid[1], 0.5)], [mid[0], 0.0115, mid[1]], [mixed(mid[0], to[0], 0.6), Y + 0.0085, mixed(mid[1], to[1], 0.6)], [to[0], Y + 0.004, to[1]]], 0.0019, [M.red, M.thread, M.copper, M.blue, M.rubber][(n + k) % 5], { sides: 6, segs: 16 });
        f.at(to[0], Y, to[1], null, 1, () => f.turned([[0.0052, 0, M.dull], [0.0052, 0.002, M.gilt], [0.0032, 0.0042, M.brass], [0.0024, 0.0065, M.brass]], M.brass, 10));
      });
    });
    for (let c = 0; c < 3; c += 1) {
      const s = c % 2 ? 1 : -1;
      const w = s * (0.3 - 0.07 * c) + 0.05 * (hash(k * 3 + c) - 0.5);
      const from = onPanel(FOOT + 0.022, w);
      const sway = 0.045 * (hash(k * 11 + c * 3) - 0.5) + 0.02 * s;
      // Its far end in a clear piece of the glass, out toward the rim.
      let to = null;
      // Whether the way there would lie across a control.
      const over = (x, z) => [0.3, 0.45, 0.6, 0.75, 0.9].some((u) => { const [a, b] = [mixed(from[0], x, u) + 4 * u * (1 - u) * sway * 0.8, mixed(from[1], z, u)]; return overWords(k, a, b) || round[k].slice(0, PROPS[k].length + SMALL.filter((s) => s.deck === k).length + 6).some(([tx, tz, tr]) => Math.hypot(tx - a, tz - b) < tr + 0.008); });
      for (let i = 0; i < 90 && !to; i += 1) {
        const [x, z] = onPanel(0.72 + 0.4 * hash(k * 5 + c * 1.7 + i * 3.1), w * 1.2 + 0.3 * (hash(k + c * 9 + i * 1.3) - 0.5));
        if (within(x, z, 0.012) && !round[k].some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + 0.014) && !flat[k].some((p) => inside(p, x, z) || offLine(p, x, z) < 0.013) && !over(x, z)) to = [x, z];
      }
      if (!to) continue;
      lay(k, (f) => {
        f.pipe([[from[0], 0.05, from[1] - 0.012], [from[0] + sway * 0.4, 0.052, from[1] + 0.03], [mixed(from[0], to[0], 0.5) + sway, 0.036, mixed(from[1], to[1], 0.5)], [to[0] - sway * 0.3, 0.032, to[1] - 0.03], [to[0], 0.022, to[1]], [to[0], 0.0, to[1] + 0.002]], 0.0036 + 0.0012 * (c % 2), ribbed(mats[(k + c) % 4], c === 1 ? 0 : 420), { sides: 8, segs: plain ? 14 : 34 });
        f.at(to[0], 0, to[1] + 0.002, null, 1, () => f.turned([[0.0105, 0, M.dull, 0.5], [0.0105, 0.004, M.brass], [0.0085, 0.0062, M.gilt], [0.0068, 0.0145, M.black], [0.0055, 0.0175, M.black]], M.brass, 16));
      });
      round[k].push([to[0], to[1], 0.012]);
    }
    // And the small stuff in what is left, never two alike together.
    for (let i = 0, n = 0; i < 900 && n < (plain ? 5 : 22); i += 1) {
      const small = SMALLS[(n * 2 + k + Math.floor(n / 5)) % SMALLS.length];
      const [x, z] = [(hash(i * 3.7 + k * 11) - 0.5) * 1.1, -0.24 + 0.64 * hash(i * 5.9 + k * 17)];
      if (!within(x, z, small.r) || round[k].some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + small.r + 0.002) || flat[k].some((p) => inside(p, x, z) || offLine(p, x, z) < small.r + 0.001)) continue;
      round[k].push([x, z, small.r]);
      lay(k, () => spot(x, 0.0005, z, [0, hash(i) * 6, 0], (f, g) => small.draw(f, g, hash(i * 1.7 + k))));
      n += 1;
    }
  });

  // The glass itself, last: it knows by now what stands on it.
  const paneShape = paneGeometry();
  const panes = decks.map((deck, k) => {
    const material = skin.pane(k + 1, faces.cover(round[k], flat[k], PLACE));
    const mesh = new THREE.Mesh(paneShape, material);
    deck.add(mesh);
    return material;
  });

  fits.done();
  for (const [face, place] of letters) face.kind.mesh.setColorAt(face.index, new THREE.Color(place.u0, place.v0, place.u1 - place.u0));

  // The monitor on its jointed arm (18, 27, 29, 31): a small screen in a chunky pale casing, its
  // arm riding a groove round the drum. It rests over the keypad, turned toward the helm, and
  // swings round to whoever touches it. Its glass is blue Gallifreyan at rest and the list of
  // sessions when worked; a row of the list is touched to open that session.
  S.as('console-cast-top', () => S.at(0, TRACK, 0, null, 1, () => { for (const y of [-0.0085, 0.0085]) S.at(0, y, 0, null, 1, () => S.ring(0.4445, 0.0042, M.steel, 96, 7)); }));
  const swivel = new THREE.Group();
  swivel.rotation.y = PARK;
  root.add(swivel);
  const carriage = part(swivel, 'tardis-scanner', 0, TRACK, 0.48);
  made(carriage, works, (f) => {
    f.at(0, -0.032, 0, null, 1, () => f.block(0.086, 0.062, 0.056, M.bronze, { r: 0.008, bevel: 0.004, edge: M.edge }));
    for (const s of [-1, 1]) f.at(s * 0.03, 0.0305, -0.006, null, 1, () => f.nut(0, 0, 0, 0.0085, M.brass));
    for (const s of [-1, 1]) f.at(s * 0.034, 0, -0.03, [0, 0, 0], 1, () => f.turned([[0.0125, -0.013, M.steel], [0.0125, -0.006, M.chrome], [0.009, -0.003, M.steel], [0.009, 0.003, M.steel], [0.0125, 0.006, M.chrome], [0.0125, 0.013, M.steel], [0, 0.013, M.steel]], M.steel, 20));
    // The scanner's own eye, looking out from it.
    f.at(0, -0.002, 0.028, [Math.PI / 2, 0, 0], 1, () => { f.turned([[0.0265, -0.004, M.dull, 0.6], [0.0265, 0.004, M.edge], [0.0235, 0.012, M.brass], [0.0245, 0.02, ribbed(M.brass, 0)], [0.0225, 0.0235, M.gilt], [0.0192, 0.0225, M.black], [0.0165, 0.013, M.black, 0.5]], M.brass, 34); f.at(0, 0.008, 0, null, 1, () => f.ball(0.0172, solid('#2C6AA0', 3, 0.6, 0.0172), 24, { low: 0, tall: 0.7 })); });
  });
  const small = (holder, x, y, z, r) => { const mat = basic('#1E2A22', { fog: false }); const f = forge(); f.at(x, y, z, null, 1, () => f.ball(r, M.ivory, 14)); f.into(holder, mat); return mat; };
  const scannerLamp = small(carriage, 0, 0.0345, 0.012, 0.0085);
  made(swivel, works, (f) => {
    const joint = (x, y, z, r) => f.at(x, y, z, [0, 0, Math.PI / 2], 1, () => { f.turned([[0, -r * 1.25, M.steel], [r * 0.62, -r * 1.25, M.steel], [r * 0.62, -r * 0.92, M.edge], [r, -r * 0.8, M.brass], [r, r * 0.8, M.brass], [r * 0.62, r * 0.92, M.edge], [r * 0.62, r * 1.25, M.steel], [0, r * 1.25, M.steel]], M.brass, 26); });
    joint(0, TRACK + 0.045, 0.488, 0.019);
    f.at(0, TRACK + 0.028, 0.484, null, 1, () => f.block(0.022, 0.012, 0.03, M.bronze, { r: 0.003, bevel: 0.002 }));
    // Two rods to a joint, a balancing spring between.
    for (const s of [-1, 1]) f.pipe([[s * 0.0105, TRACK + 0.045, 0.488], [s * 0.0105, 1.4, 0.624]], 0.0068, M.steel, { sides: 12 });
    f.coil([0, TRACK + 0.075, 0.503], [0, 1.372, 0.604], 17, 0.0072, 0.0018, M.chrome, { per: 12 });
    joint(0, 1.4, 0.624, 0.022);
    f.pipe([[0, 1.4, 0.624], [0, 1.446, 0.655]], 0.0125, M.bronze, { sides: 14 });
    f.at(0, 1.45, 0.66, null, 1, () => f.ball(0.021, M.steel, 22));
    f.pipe([[0.026, TRACK - 0.01, 0.47], [0.05, 1.27, 0.52], [0.036, 1.36, 0.6], [0.05, 1.41, 0.618], [0.03, 1.44, 0.65]], 0.0055, ribbed(M.rubber, 260), { sides: 9, segs: 44 });
  });
  const [W, H] = [SCREEN.wide * FIT, SCREEN.tall];
  const holder = new THREE.Group();
  holder.position.set(0, 1.46, 0.704);
  holder.rotation.set(-0.16, FACING, 0);
  swivel.add(holder);
  const screen = part(holder, 'tardis-monitor');
  const casing = look('#B9BCB4', 0.12, 0.5);
  made(screen, works, (f) => {
    const O = (d, r = 0.022) => rounded([[-W / 2 - d, -H / 2 - d], [W / 2 + d, -H / 2 - d], [W / 2 + d, H / 2 + d], [-W / 2 - d, H / 2 + d]], Math.max(0.004, r), 6);
    f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => {
      // The front: a deep cast frame, its lip rubbed, sloped in to a black bezel round the glass.
      f.loft([[O(0.034, 0.03), -0.082, casing, 0.5], [O(0.046, 0.034), -0.07, casing, 0.8], [O(0.048, 0.034), -0.012, casing], [O(0.045, 0.032), -0.002, casing], [O(0.042, 0.03), 0.0025, look('#D8DAD2', 0.3, 0.6)], [O(0.027, 0.022), 0.0025, casing], [O(0.024, 0.02), 0.0045, M.brass], [O(0.018, 0.016), 0.0045, M.gilt], [O(0.016, 0.015), 0.001, M.black], [O(0.0, 0.01), -0.002, M.black, 0.6]]);
      f.loft([[O(-0.035, 0.03), -0.172, M.iron, 0.5], [O(-0.02, 0.034), -0.162, casing, 0.7], [O(0.012, 0.034), -0.1, casing, 0.8], [O(0.034, 0.03), -0.082, casing, 0.6]]);
      for (const x of [-1, 1]) for (const z of [-1, 1]) f.screw(x * (W / 2 + 0.034), z * (H / 2 + 0.034), 0.0025, 0.0062, M.brass);
    });
    // Its back: a plate of cooling slots, and the socket its cable goes into.
    f.at(0, 0, -0.172, [-Math.PI / 2, 0, 0], 1, () => {
      f.plate(rounded([[-W / 2 + 0.035, -H / 2 + 0.035], [W / 2 - 0.035, -H / 2 + 0.035], [W / 2 - 0.035, H / 2 - 0.035], [-W / 2 + 0.035, H / 2 - 0.035]], 0.02), -0.002, 0.004, M.iron, { bevel: 0.002, edge: M.dull });
      for (let i = 0; i < 9; i += 1) f.at((i - 4) * 0.0165, 0.0036, -0.018, null, 1, () => f.plate(rect(0.0072, 0.085, 0.003), 0, 0.0036, M.dull, { bevel: 0.0014 }));
      f.at(0.045, 0.004, 0.055, null, 1, () => f.turned([[0.019, 0, M.dull], [0.019, 0.007, ribbed(M.brass, 0)], [0.0145, 0.0095, M.gilt], [0.009, 0.0125, M.rubber], [0.0075, 0.026, M.rubber]], M.brass, 24));
      f.at(-0.03, 0.004, 0.056, null, 1, () => { const t = faces.tag(book, 'TYPE 40|MARK III', 0.05, 0.02, 'brass'); f.picture(0.05, 0.02, 0.0006, t.shown, t); });
    });
    f.at(0, -0.004, -0.044, [0, 0, 0], 1, () => {
      // A handle down each side, its middle bound with leather.
      for (const s of [-1, 1]) {
        const x = s * (W / 2 + 0.048);
        f.pipe([[x - s * 0.004, 0.082, 0], [x + s * 0.018, 0.078, 0], [x + s * 0.026, 0.055, 0], [x + s * 0.026, -0.055, 0], [x + s * 0.018, -0.078, 0], [x - s * 0.004, -0.082, 0]], 0.0058, M.brass, { sides: 11, segs: 44 });
        f.at(x + s * 0.026, 0, 0, null, 1, () => f.turned([[0.0062, -0.042, M.dark], [0.0082, -0.04, M.dark], [0.0082, 0.04, ribbed(M.dark, 230)], [0.0062, 0.042, M.dark]], M.dark, 16));
        for (const y of [-0.082, 0.082]) f.at(x - s * 0.001, y, 0, [0, 0, -s * Math.PI / 2], 1, () => f.turned([[0.0125, 0, M.dull], [0.0125, 0.003, M.edge], [0.0075, 0.0055, M.brass]], M.brass, 18));
      }
    });
    // Three knobs and a maker's plate along the sill, a jack hanging from its lead.
    for (let i = 0; i < 3; i += 1) f.at(0.032 + i * 0.024, -H / 2 - 0.0335, 0.0025, [Math.PI / 2, 0, 0], 1, () => { f.turned([[0.0085, 0, M.black], [0.0082, 0.0085, ribbed(M.black, 0)], [0.0068, 0.0102, M.black], [0.0035, 0.0105, M.brass], [0, 0.0108, M.brass]], M.black, 20); f.at(0, 0.0104, -0.0044, [0, 0, 0], 1, () => f.plate(rect(0.0012, 0.0052, 0.0003, 1), 0, 0.0005, M.ivory, { bevel: 0.0001 })); });
    f.at(-0.045, -H / 2 - 0.0335, 0.0028, [Math.PI / 2, 0, 0], 1, () => { const t = faces.tag(book, 'SCANNER', 0.064, 0.0125, 'brass'); f.picture(0.064, 0.0125, 0.0004, t.shown, t); });
    f.coil([W / 2 + 0.036, -0.105, -0.06], [W / 2 + 0.05, -0.215, -0.085], 13, 0.0075, 0.0018, M.rubber, { per: 11 });
    f.at(W / 2 + 0.051, -0.226, -0.088, [0.15, 0, -0.1], 1, () => f.turned([[0.0009, -0.03, M.chrome], [0.0024, -0.026, M.chrome], [0.0024, -0.014, M.gilt], [0.0065, -0.012, M.brass], [0.0065, 0.0, M.black], [0.0048, 0.01, M.black], [0.002, 0.012, M.black]], M.black, 14));
  });
  const monitorLamp = small(screen, W / 2 - 0.012, -H / 2 - 0.0335, 0.004, 0.0062);
  const shown = { phase: 'docked', screen: 'idle', sessions: [], cloister: false, flight: 0, spin: 0, blink: true, flash: { row: -1, level: 0 }, call: null, draft: null, noise: 0, resting: true };
  const display = sign(screen, SCREEN.wide, SCREEN.tall, (pen, w, h) => drawMonitor(pen, w, h, shown), { z: 0.0012, ppm: 2600, fog: false });
  display.scale.x = FIT;
  // The tube's glass over it, a little domed, so the room lies on it.
  made(screen, glazing, (g) => {
    const N = 10;
    const k = clear('#9CC8E8', 0.0, 0.0);
    const ids = [];
    for (let j = 0; j <= N; j += 1) for (let i = 0; i <= N; i += 1) { const [u, v] = [(i / N) * 2 - 1, (j / N) * 2 - 1]; ids.push(g.vertex([u * W / 2, v * H / 2, 0.003 + 0.0075 * (1 - u * u) * (1 - v * v * 0.8)], [u * 0.13, v * 0.11, 1], [u, v], k)); }
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const a = j * (N + 1) + i; g.tri(ids[a], ids[a + 1], ids[a + N + 1]); g.tri(ids[a + 1], ids[a + N + 2], ids[a + N + 1]); }
  }).renderOrder = 4;
  // A row of glass for each session it can list, each a thing to touch.
  const rows = [];
  for (let i = 0; i < SCREEN.rows; i += 1) {
    const row = part(holder, `tardis-session-${i + 1}`, 0, H / 2 - H * (SCREEN.top + (i + 0.5) * slotOf(SCREEN.rows)), 0.018);
    ghost(row, W - 0.016, H * slotOf(SCREEN.rows) - 0.006, 0.01);
    row.visible = false;
    rows.push(row);
  }
  // Yellow notes stuck round the casing (42), their free ends curling: one always, top right, and one for each
  // session listed, in the colour of its state.
  const noteMaterial = std('#FFFFFF', { rough: 0.9, side: THREE.DoubleSide, emissive: '#FFE060', ei: 0.4 });
  noteMaterial.map = canvasTex(128, 128, drawNote);
  noteMaterial.emissiveMap = noteMaterial.map;
  const leaf = new THREE.PlaneGeometry(0.052, 0.056, 1, 7);
  for (let i = 0; i < leaf.attributes.position.count; i += 1) leaf.attributes.position.setZ(i, 0.016 * Math.max(0, 0.35 - leaf.attributes.position.getY(i) / 0.056) ** 2);
  leaf.computeVertexNormals();
  const notes = new THREE.InstancedMesh(leaf, noteMaterial, SCREEN.rows);
  const pin = new THREE.Object3D();
  [[W / 2 + 0.024, H / 2 + 0.03, -0.12], [-W / 2 - 0.018, H / 2 - 0.02, -0.2], [W / 2 + 0.02, -H / 2 + 0.03, 0.12], [-W / 2 - 0.02, -0.06, 0.16], [-0.09, H / 2 + 0.032, 0.05]].forEach(([x, y, turn], i) => {
    pin.position.set(x, y, 0.006 + 0.0006 * i);
    pin.rotation.set(0, 0, turn);
    pin.updateMatrix();
    notes.setMatrixAt(i, pin.matrix);
    notes.setColorAt(i, new THREE.Color(NOTE.idle));
  });
  notes.count = 1;
  holder.add(notes);

  // Heavy round hoses hung slack from the housing down round the rotor to the plates at its foot
  // (17, 20, 21, 23, 31, 40), one over each coral leg but the monitor's, so that none crosses a panel; a
  // lighter line is strapped to each and sags between its clamps. Each swings on the line between its two ends.
  const slung = [];
  const hanging = new THREE.Group();
  root.add(hanging);
  const upright = new THREE.Vector3(0, 1, 0);
  // Something turned, set on the line at 'at' along 'way'.
  const seated = (f, at, way, draw) => f.under(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(upright, way), new THREE.Vector3(1, 1, 1)), draw);
  const gland = (r) => [[r * 1.02, -r * 2.4, M.deep, 0.5], [r * 1.36, -r * 2.2, M.gilt], [r * 1.36, -r * 0.9, ribbed(M.brass, 0)], [r * 1.7, -r * 0.7, M.edge], [r * 1.95, -r * 0.4, M.bronze], [r * 1.95, r * 0.5, M.bronze, 0.7], [r * 1.5, r * 0.9, M.deep, 0.5]];
  const hang = (a, from, to, slack, sway, girth, metal, mate, wound = null) => {
    const spot = ([r, y], turn = 0) => new THREE.Vector3(r * Math.sin(a + turn), y, r * Math.cos(a + turn));
    const top = spot(from);
    // One curve from end to end: down out of the housing, slack outward, and in to its socket.
    const line = new THREE.CubicBezierCurve3(new THREE.Vector3(), spot(slack[0], sway).sub(top), spot(slack[1], -sway).sub(top), spot(to).sub(top));
    const group = new THREE.Group();
    group.position.copy(top);
    hanging.add(group);
    made(group, works, (f) => {
      const [sides, segs] = plain ? [9, 28] : [13, 46];
      const along = (n, off = null) => Array.from({ length: n + 1 }, (_, i) => { const p = line.getPoint(i / n); return (off ? off(i / n, p) : p).toArray(); });
      f.pipe(along(24), girth, metal, { sides, segs, ends: false });
      // Copper wire wound round it, or a braid of two threads crossing, from gland to gland.
      if (wound && !plain) {
        const [turns, thick, ways] = wound;
        for (const [way, paint] of ways) {
          const n = turns * 7;
          const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
          f.pipe(Array.from({ length: n + 1 }, (_, i) => {
            const u = 0.012 + 0.976 * (i / n);
            const [p, t] = [line.getPoint(u), line.getTangent(u)];
            const across = side.clone().addScaledVector(t, -side.dot(t)).normalize();
            const up = t.clone().cross(across);
            const w = way * (i / 7) * TAU;
            return p.addScaledVector(across, Math.cos(w) * (girth + thick * 0.3)).addScaledVector(up, Math.sin(w) * (girth + thick * 0.3)).toArray();
          }), thick, paint, { sides: 3, segs: n, ends: false });
        }
      }
      const ends = [[0, 1], [1, -1]].map(([t, s]) => [line.getPoint(t), line.getTangent(t).multiplyScalar(s)]);
      for (const [at, way] of ends) seated(f, at, way.clone().negate(), () => f.turned(gland(girth), M.brass, 22, { soft: 0.4 }));
      if (!mate) return;
      const [thin, paint] = mate;
      const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      const CLAMPS = [0.1, 0.42, 0.74, 0.93];
      // How far the lighter line has sagged from the hose at t: not at all at a clamp.
      const sag = (t) => { const k = CLAMPS.findIndex((c) => t < c); if (k < 1) return 0; const u = (t - CLAMPS[k - 1]) / (CLAMPS[k] - CLAMPS[k - 1]); return Math.sin(u * Math.PI) ** 2 * (0.016 + 0.014 * hash(k * 3.1 + a)); };
      f.pipe(along(48, (t, p) => p.addScaledVector(side, girth + thin + 0.001 + sag(t)).add(new THREE.Vector3(0, -0.6 * sag(t), 0))), thin, paint, { sides: plain ? 6 : 9, segs: plain ? 36 : 60 });
      for (const t of CLAMPS) seated(f, line.getPoint(t), line.getTangent(t), () => {
        const w = 0.011;
        f.turned([[girth * 1.01, -w, M.deep, 0.5], [girth + 0.0035, -w, M.edge], [girth + 0.0045, -w * 0.7, M.bronze], [girth + 0.0045, w * 0.7, M.bronze], [girth + 0.0035, w, M.edge], [girth * 1.01, w, M.deep, 0.5]], M.bronze, 22);
        // The smaller loop that holds the line, and the bolt that draws both shut.
        const q = side.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(upright, line.getTangent(t)).invert()).multiplyScalar(girth + thin + 0.001);
        f.at(q.x, 0, q.z, null, 1, () => f.turned([[thin * 1.01, -w * 0.9, M.deep, 0.5], [thin + 0.0032, -w * 0.9, M.edge], [thin + 0.0032, w * 0.9, M.bronze], [thin * 1.01, w * 0.9, M.deep, 0.5]], M.bronze, 14));
        f.at(-q.x * 1.03, 0, -q.z * 1.03, [0, Math.atan2(-q.x, -q.z), 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => f.nut(0, 0, 0, 0.0062, M.steel)));
      });
    });
    slung.push({ cable: group, axis: line.v3.clone().normalize(), seed: slung.length * 1.7 });
  };
  const hose = look('#4A4139', 0.05, 0.66);
  const conduit = ribbed(look('#7C6F5E', 0.7, 0.62), 78);
  const FOOTED = [0.462, 1.316];                    // on the lower plate, within its studs
  const braid = look('#5A2E22', 0, 0.3);
  const COPPERED = [150, 0.0021, [[1, M.copper]]];
  const BRAIDED = [54, 0.0017, [[1, look('#B08A5A', 0, 0.3)], [-1, look('#8A5A38', 0, 0.3)]]];
  [[30, conduit, 0.021], [90, hose, 0.026], [150, braid, 0.0185, BRAIDED], [210, conduit, 0.024], [270, hose, 0.0165, COPPERED]].forEach(([deg, metal, girth, wound], i) => {
    const h = hash(i * 3.1 + 0.4);
    hang((deg * Math.PI) / 180, [0.715, HOUSING + 0.5], FOOTED, [[0.86 + 0.08 * h, 3.0], [0.96 + 0.1 * hash(i * 5.7), 1.74 + 0.08 * h]], (h - 0.5) * 0.36, girth, metal, [0.0085 + 0.002 * (i % 2), [M.oxblood, M.copper, hose, M.oxblood, M.dull][i]], wound);
  });
  // And three lighter ones, closer in, to the upper plate.
  [44, 164, 284].forEach((deg, i) => hang((deg * Math.PI) / 180, [0.535, HOUSING + 0.295], [0.352, 1.462], [[0.6, 2.95], [0.72 + 0.05 * i, 1.95]], 0.16 - 0.13 * i, [0.0125, 0.0105, 0.009][i], [hose, conduit, braid][i], null));

  // The Doctor's hand in its bubbling jar on the floor at the console's foot, lit blue-violet (20, 21).
  const jar = part(root, 'tardis-hand-jar', 1.2 * Math.sin(-1.0), 0, 1.2 * Math.cos(-1.0));
  jar.rotation.y = -1.0;
  const bubbles = handJar(jar, works, glazing, book);

  // Sparks for take-off and landing: glows that fly from the seams and fall, hidden until then.
  const hot = canvasTex(32, 32, drawSpark);
  const sparks = Array.from({ length: 48 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hot, color: '#FFFFFF', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false }));
    root.add(sprite);
    sprite.visible = false;
    return { sprite, at: new THREE.Vector3(), velocity: new THREE.Vector3(), age: 9, life: 0.4 };
  });

  S.into(root, works).name = 'console-cast';
  C.into(root, skin.coral);
  pierced.into(root, skin.pierced);
  G.into(root, glazing);
  for (const child of root.children) if (child.material === glazing) child.renderOrder = 3;
  const atlasPicture = book.texture();
  for (const material of [works, skin.coral, skin.pierced, glazing]) material.uniforms.faces.value = atlasPicture;

  for (const each of Object.values(fit)) setFit(each, 1, { on: false, count: 0 });
  read(fit['pump-dial-1'], -1.2);
  for (const item of Object.values(ready)) item.paint('#1E2A22');
  for (const each of Object.values(levers)) each.lamp.paint('#FF5A30', DARK);
  return {
    gyro, flywheel, flight, handle, catchPin, crank, cogs, plunger, bell, clapper, valve, fluid, keys, wheel, pacer, mallet, handset, fingers, swivel, carriage, screen: holder, face: display, levers,
    fit, typed, twinkle, spring, lid, ember, domeGlow, shown, drawn: '', panes, air: skin.air, ready, scannerLamp, monitorLamp, rows, notes, slung, hanging, sparks, bubbles, root,
  };
}

// The jar: a brass base with its own small gauge and lamps, a thick glass, and in the light the hand, its
// fingers a little curled, with bubbles going up past it. Returns the bubbles.
function handJar(jar, works, glazing, book) {
  const violet = '#8F7BFF';
  made(jar, works, (f) => {
    f.turned([[0.128, 0, M.iron, 0.5], [0.13, 0.006, M.dull], [0.13, 0.036, M.black], [0.126, 0.042, M.edge], [0.112, 0.046, M.brass], [0.112, 0.052, ribbed(M.brass, 0)], [0.103, 0.056, M.gilt], [0.09, 0.056, M.brass], [0.089, 0.05, lit('#5A3AE8', 0.9)], [0, 0.05, lit('#7A5CFF', 1.1)]], M.brass, 48);
    for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU; f.at(0.1295 * Math.sin(a), 0.021, 0.1295 * Math.cos(a), [0, a, 0], 1, () => f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => (i === 0 ? f.disc(0.0125, 0.003, faces.gauge(book, 'pump-dial-1', 0.038), { glow: 0.8 }) : i === 1 || i === 15 ? f.ball(0.0052, { ...jewel(i === 1 ? '#FF5A30' : '#5CFFB0') }, 12, { low: 0 }) : f.screw(0, 0, 0, 0.0052)))); }
    f.at(0, 0.021, 0.13, [Math.PI / 2, 0, 0], 1, () => f.turned([[0.0165, 0, M.dull], [0.0165, 0.004, M.gilt], [0.0128, 0.0045, M.brass], [0.0125, 0.0028, M.deep, 0.5]], M.brass, 24));
    // The head: a brass cap with its valve, and three stays down to the base.
    f.turned([[0.09, 0.345, M.deep, 0.4], [0.104, 0.346, M.brass, 0.7], [0.106, 0.352, M.gilt], [0.106, 0.366, ribbed(M.brass, 0)], [0.101, 0.372, M.gilt], [0.074, 0.378, M.brass], [0.07, 0.386, M.edge], [0.034, 0.392, M.bronze], [0.03, 0.398, M.edge], [0.0125, 0.401, M.brass], [0.0105, 0.418, M.brass], [0.0185, 0.421, M.gilt], [0.0185, 0.427, ribbed(M.brass, 0)], [0, 0.43, M.gilt]], M.brass, 48);
    for (let i = 0; i < 3; i += 1) { const a = 0.55 + (i * TAU) / 3; const [x, z] = [0.1115 * Math.sin(a), 0.1115 * Math.cos(a)]; f.pipe([[x, 0.045, z], [x, 0.366, z]], 0.0042, M.brass, { sides: 10 }); for (const y of [0.046, 0.366]) f.nut(x, z, y, 0.0085, M.brass); }
    f.pipe([[0.03, 0.392, 0.01], [0.06, 0.415, 0.02], [0.1, 0.4, 0.034], [0.128, 0.3, 0.05], [0.134, 0.12, 0.06], [0.125, 0.036, 0.05]], 0.0055, ribbed(M.rubber, 240), { sides: 9, segs: 40 });
    // The wrist, cut clean, the palm, and each finger in its three joints.
    const skin = { ...look('#E6B4AC', 0.0, 0.62), own: 0.34 };
    const O = (w, d, x = 0, z = 0) => rounded([[-w + x, -d + z], [w + x, -d + z], [w + x, d + z], [-w + x, d + z]], Math.min(w, d) * 0.95, 6);
    f.loft([[O(0.0265, 0.019), 0.088, skin, 0.7], [O(0.0258, 0.0185), 0.12, skin, 0.8], [O(0.0285, 0.018), 0.138, skin], [O(0.0365, 0.0178), 0.162, skin], [O(0.0405, 0.0165), 0.188, skin], [O(0.04, 0.0142), 0.208, skin], [O(0.036, 0.009), 0.218, skin]]);
    f.at(0, 0.088, 0, [Math.PI, 0, 0], 1, () => f.sheet(O(0.0265, 0.019), 0, look('#B0483A', 0, 0.6)));
    f.sheet(O(0.036, 0.009), 0.218, skin);
    const finger = (line, r) => { f.pipe(line, (u) => r * (1 - 0.24 * u) * (1 + 0.1 * Math.exp(-(((u - 0.42) / 0.05) ** 2)) + 0.08 * Math.exp(-(((u - 0.72) / 0.05) ** 2))) * (u > 0.94 ? Math.sqrt(Math.max(0.05, 1 - ((u - 0.94) / 0.062) ** 2)) : 1), skin, { sides: 14, segs: 30 }); const [p, q] = [line[line.length - 1], line[line.length - 2]]; f.at(mixed(p[0], q[0], 0.24), mixed(p[1], q[1], 0.24), mixed(p[2], q[2], 0.24) - r * 0.78, [-Math.PI / 2 + 0.2, 0, 0], 1, () => f.plate(rect(r * 0.95, r * 1.25, r * 0.4), 0, r * 0.12, look('#F2D8C8', 0, 0.85), { bevel: r * 0.06 })); };
    finger([[-0.029, 0.205, 0], [-0.034, 0.236, 0.003], [-0.0365, 0.256, 0.01], [-0.036, 0.27, 0.02]], 0.0078);
    finger([[-0.0105, 0.21, 0], [-0.0125, 0.248, 0.002], [-0.0135, 0.274, 0.008], [-0.0135, 0.293, 0.018]], 0.0088);
    finger([[0.0095, 0.21, 0], [0.0105, 0.252, 0.001], [0.0115, 0.281, 0.005], [0.012, 0.302, 0.013]], 0.009);
    finger([[0.029, 0.206, 0], [0.034, 0.242, 0.001], [0.037, 0.267, 0.005], [0.0385, 0.285, 0.013]], 0.0085);
    finger([[0.031, 0.15, 0.004], [0.0485, 0.172, 0.01], [0.0585, 0.194, 0.0155], [0.061, 0.213, 0.021]], 0.0102);
  });
  made(jar, glazing, (g) => { const e = { ...clear('#8A74FF', 0.1, 0.9) }; g.turned([[0.096, 0.055], [0.096, 0.347]], e, 48); }).renderOrder = 4;
  glow(jar, violet, 0.8, 0, 0.2, 0, 0.42);
  const bead = new THREE.SphereGeometry(1, 8, 6);
  const bubbles = new THREE.InstancedMesh(bead, basic('#C8BCFF', { opacity: 0.5, additive: true, fog: false }), 26);
  jar.add(bubbles);
  return bubbles;
}

// The time rotor (19, 20, 21, 31, 32): the clear pale-green glass flaring at its foot with six tubes and
// their tiers plainly inside it, the pistons rising and falling in them, hooped in brass at each tier;
// the plates it stands on and the housing it goes up into are case.js's. At rest the glass is pale; in
// flight it burns cyan. Returns the moving parts and its green light.
function rotorColumn(root, fit, works) {
  const shell = std('#8AE8D4', { rough: 0.05, metal: 0, opacity: 0.08, flat: false, emissive: '#1C8468', ei: 0.3 });  // clear green-cyan, never a pale mint sleeve (31, 12)
  shell.depthWrite = false;
  shell.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));\n  totalEmissiveRadiance *= 0.3 + 1.6 * rim * rim * rim + 2.6 * pow(rim, 14.0);\n  diffuseColor.a = min(1.0, diffuseColor.a + 0.5 * rim * rim * rim + 0.35 * pow(rim, 14.0));');
  };
  shell.customProgramCacheKey = () => 'tardis-rotor-glass-clear';
  const flare = [[0.375, BASE], [0.365, BASE + 0.03], [0.352, BASE + 0.06], [0.341, BASE + 0.1], [0.334, BASE + 0.14], [GLASS_R, BASE + 0.18], [GLASS_R, HOUSING + 0.02]];
  const glass = new THREE.Mesh(new THREE.LatheGeometry(flare.map(([r, y]) => new THREE.Vector2(r, y)), plain ? 40 : 96), shell);
  glass.renderOrder = 3;
  fit.add(glass);
  // The tiers: thin clear trays across the glass, each hooped outside in brass with six small clamps and
  // a bright cut edge within.
  const tray = basic('#CFFFF0', { opacity: 0.12, fog: false, depthWrite: false, side: THREE.DoubleSide });  // faint, so from above they never read as pale dots in the glass (23, 24)
  const brim = basic('#DFFFF4', { opacity: 0.7, fog: false, depthWrite: false });
  const R = GLASS_R * FIT;
  const tiers = [0.42, 0.9, 1.4];
  for (const h of tiers) {
    const plate = new THREE.Mesh(new THREE.CircleGeometry(GLASS_R - 0.01, 64).rotateX(-Math.PI / 2), tray);
    plate.position.y = BASE + h;
    plate.renderOrder = 2;
    fit.add(plate);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(GLASS_R - 0.012, 0.0035, 6, 72).rotateX(Math.PI / 2), brim);
    lip.position.y = BASE + h;
    lip.renderOrder = 2;
    fit.add(lip);
  }
  made(root, works, (f) => {
    for (const h of [...tiers, 1.88]) f.at(0, BASE + h, 0, null, 1, () => {
      f.turned([[R + 0.0012, -0.0075, M.dull, 0.7], [R + 0.0048, -0.0068, M.gilt], [R + 0.0062, -0.002, M.brass], [R + 0.0062, 0.002, M.brass], [R + 0.0048, 0.0068, M.gilt], [R + 0.0012, 0.0075, M.brass]], M.brass, 96);
      for (let i = 0; i < 6; i += 1) { const a = ((i + 0.5) / 6) * TAU; f.at(Math.sin(a) * (R + 0.006), 0, Math.cos(a) * (R + 0.006), [0, a, 0], 1, () => { f.at(0, 0, 0, [Math.PI / 2, 0, 0], 1, () => { f.plate(rect(0.022, 0.024, 0.004), -0.003, 0.0045, M.bronze, { bevel: 0.0015, edge: M.edge }); f.nut(0, 0, 0.0045, 0.0058, M.brass); }); }); }
    });
  });
  // Inside: six glass tubes round a bright core, each with its pistons, all turning slowly; the
  // lower pistons fall as the upper ones rise.
  const VIEW = 'varying vec3 vNormal; varying vec3 vView; varying vec3 vOwn; void main() { vOwn = position; vec4 q = vec4(position, 1.0);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvec4 p = modelViewMatrix * q; vNormal = normalMatrix * normal; vView = -p.xyz; gl_Position = projectionMatrix * p; }';
  const time = { value: 0 };
  // The discs: cut crystal, clear in the middle and bright at the bevel, ringed as a lens is.
  const crystalTint = { value: new THREE.Color('#43F2BE') };
  const crystal = new THREE.ShaderMaterial({
    uniforms: { tint: crystalTint }, vertexShader: VIEW,
    fragmentShader: 'uniform vec3 tint; varying vec3 vNormal; varying vec3 vView; varying vec3 vOwn; void main() { float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView))); float r = length(vOwn.xz) / 0.085; float ring = 0.5 + 0.5 * cos(r * 38.0); float spoke = pow(0.5 + 0.5 * cos(atan(vOwn.x, vOwn.z) * 12.0), 12.0) * step(0.34, r) * step(r, 0.8); float edge = smoothstep(0.8, 1.0, r); vec3 c = tint * (0.55 + 0.3 * ring * (1.0 - edge) + 0.4 * spoke + 0.95 * edge) + vec3(0.7, 0.9, 0.8) * pow(rim, 3.0) * 0.5; gl_FragColor = vec4(c, 0.5 + 0.4 * edge + 0.25 * rim); }',
    transparent: true, depthWrite: false,
  });
  // The tubes green-cyan glass lit from within, unlit by the room so the amber never pales them:
  // glowing face on and brighter and denser at their edges, so each of the six reads as its own
  // tube and the column still burns cyan, never one solid block (20, 31, 32).
  const tubeGlass = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color('#25C096') } }, vertexShader: VIEW,
    fragmentShader: 'uniform vec3 tint; varying vec3 vNormal; varying vec3 vView; void main() { float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView))); float edge = rim * rim * rim; float line = pow(rim, 22.0); gl_FragColor = vec4(tint * (0.7 + 3.2 * edge) + vec3(0.5, 0.8, 0.7) * line, 0.24 + 0.6 * edge); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const frost = basic('#4FD8B0', { opacity: 0.12, fog: false, depthWrite: false });
  const tubeEdge = basic('#E8FFF8', { opacity: 0.8, fog: false, depthWrite: false });
  const spin = new THREE.Group();
  const low = new THREE.Group();
  const high = new THREE.Group();
  fit.add(spin);
  spin.add(low, high);
  const tall = HOUSING - BASE;
  // The core and its bloom: a soft column of light brightest through its middle, with slow knots of it going up (the target).
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, tall, 14, 1, true), basic('#E8FFF8', { opacity: 0.6, fog: false, depthWrite: false }));
  core.position.y = BASE + tall / 2;
  core.renderOrder = 1;
  spin.add(core);
  const helix = made(spin, basic('#B4FFE6', { opacity: 0.8, fog: false, depthWrite: false }), (f) => { for (const s of [0, 1]) f.at(0, 0, 0, [0, s * Math.PI, 0], 1, () => f.coil([0, BASE + 0.03, 0], [0, HOUSING - 0.02, 0], 11, 0.045, 0.0028, M.ivory, { sides: 5, per: plain ? 10 : 20 })); });
  helix.renderOrder = 1;
  const bloom = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, tall, 24, 1, true), new THREE.ShaderMaterial({
    uniforms: { time }, vertexShader: VIEW,
    fragmentShader: 'uniform float time; varying vec3 vNormal; varying vec3 vView; varying vec3 vOwn; void main() { vec2 n = normalize(normalize(vNormal).xz); vec2 v = normalize(vView.xz); float f = max(dot(n, v), 0.0); float knot = 0.82 + 0.3 * pow(0.5 + 0.5 * sin(vOwn.y * 7.0 - time * 1.3), 6.0) + 0.18 * pow(0.5 + 0.5 * sin(vOwn.y * 17.0 - time * 2.1), 8.0); gl_FragColor = vec4(vec3(0.25, 1.0, 0.74) * (0.24 * f * f + 0.75 * pow(f, 24.0)) * knot, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  bloom.position.y = BASE + tall / 2;
  bloom.renderOrder = 3;
  spin.add(bloom);
  // A thin bright rod down the middle of each tube, which its discs ride on (the target).
  const rods = made(spin, basic('#8CFFDC', { opacity: 0.9, fog: false, depthWrite: false }), (f) => { for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; const [x, z] = [0.2 * Math.sin(a), 0.2 * Math.cos(a)]; f.pipe([[x, BASE + 0.04, z], [x, HOUSING - 0.04, z]], 0.0075, M.ivory, { sides: 8 }); for (const y of [BASE + 0.04, HOUSING - 0.052]) f.at(x, y, z, null, 1, () => f.cyl(0.02, 0.02, 0, 0.012, M.ivory, 16)); } });
  rods.renderOrder = 1;
  const piston = new THREE.LatheGeometry([[0, -0.013], [0.074, -0.013], [0.085, -0.006], [0.085, 0.006], [0.074, 0.013], [0.028, 0.013], [0.024, 0.026], [0.012, 0.03], [0, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), plain ? 16 : 32);
  const spare = new THREE.LatheGeometry([[0, -0.013], [0.085, -0.008], [0.085, 0.008], [0, 0.016]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  spare.computeBoundingSphere();
  piston.computeBoundingSphere();
  piston.userData.far = [piston, spare];
  const discs = [new THREE.InstancedMesh(piston, crystal, 12), new THREE.InstancedMesh(piston, crystal, 12)];
  const at = new THREE.Matrix4();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const [x, z] = [0.2 * Math.sin(a), 0.2 * Math.cos(a)];
    // Fat tubes packed shoulder to shoulder round the core, filling the glass (31).
    const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, tall - 0.08, plain ? 18 : 40, 1, true), tubeGlass);
    tubeMesh.renderOrder = 2;
    tubeMesh.position.set(x, BASE + tall / 2, z);
    spin.add(tubeMesh);
    // Each tube's cut ends are bright rims and its foot is frosted white, as the pack stands in the glass (31).
    for (const end of [0.04, 0.062, tall - 0.04]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, end === 0.062 ? 0.002 : 0.004, 6, plain ? 18 : 40).rotateX(Math.PI / 2), tubeEdge);
      rim.position.set(x, BASE + end, z);
      rim.renderOrder = 2;
      spin.add(rim);
    }
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.099, 0.099, 0.3, 24, 1, true), frost);
    fill.position.set(x, BASE + 0.19, z);
    fill.renderOrder = 2;
    spin.add(fill);
    [[0, BASE + 0.45], [0, BASE + 0.9], [1, BASE + 1.15], [1, BASE + 1.4]].forEach(([half, h], j) => discs[half].setMatrixAt(i * 2 + (j % 2), at.makeTranslation(x, h + 0.03 * i, z)));
  }
  low.add(discs[0]);
  high.add(discs[1]);
  const glows = [glow(fit, '#58FFD0', 1.5, 0, BASE + 0.6, 0, 0.16), glow(fit, '#58FFD0', 1.3, 0, BASE + 1.3, 0, 0.12), glow(fit, '#9CFFE6', 1.6, 0, HOUSING - 0.1, 0, 0.4)];
  const light = new THREE.PointLight('#86EECC', 2, REACH_REST, 1);
  light.position.set(0, 2.2, 0);
  fit.add(light);
  return { low, high, spin, light, crystal: { color: crystalTint.value }, shell, rotorTime: time, glows: glows.map((sprite) => ({ sprite, rest: sprite.material.opacity })) };
}

// Fill the console room's zone with the console and the rotor. Returns what idle moves, and what
// the room reads from it: the lights knob, the bell, the pump's pressure and the rotor's beat.
export function build({ zones }) {
  const root = new THREE.Group();
  root.name = 'console';
  zones.console.add(root);
  const unit = consoleUnit(root);
  // The rotor's glass is laid out in the drawing's own metres, 1.25 to the collar, and the fit brings it
  // to the set's size across (y stays as drawn).
  const fit = new THREE.Group();
  fit.name = 'console-fit';
  fit.scale.set(FIT, 1, FIT);
  root.add(fit);
  const rotor = rotorColumn(root, fit, root.getObjectByName('console-cast').material);
  return {
    ...rotor, ...unit, casts: castsOf(root),
    twirl: 0, whirl: 0, nudge: 0.6, feet: null, last: null, beat: 0, now: 0, tick: null, woke: -99,
    thrown: 0, braked: 1, push: 0, pull: 0, hang: 0, ring: 0, lifted: 0, plunge: 0, whip: [0, 0, 0], puff: false, alarm: 0,
    level: 0, pace: 0, loop: 1, glass: 0, pressure: 0, vented: -9, rang: -9, whacked: -9, called: -9, flash: { row: -1, at: -9 },
    keyed: null, sparked: 0, spark: 0, seen: {}, listed: [], worked: [], spread: 0,
    monitor: { at: PARK, turn: FACING, from: PARK, to: PARK, fromTurn: FACING, toTurn: FACING, count: 0 },
  };
}

///////////////
// The controls
///////////////

const swing = (p) => Math.sin(p * Math.PI);           // out and back again
// Turned past where it stops, and back to it.
const over = (p) => ease(Math.min(1, p / 0.8)) + 0.1 * Math.sin(Math.max(0, (p - 0.62) / 0.38) * Math.PI);
const ease = (p) => p * p * (3 - 2 * p);
const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// How hard the rotor answers a control: the levers that fly the ship most, a switch least.
const answer = (parts, weight) => {
  parts.nudge = weight;
};

// Whether this working of control `id` is a new one, so what it does is done once, not every frame.
const fresh = (parts, id, state) => {
  if (parts.seen[id] === state.count) return false;
  parts.seen[id] = state.count;
  return true;
};

// A two-way lever: thrown one way on one click and back the next, staying where it is put.
const throwLever = (name, by) => (p, parts, state) => {
  const lever = parts.levers[name];
  if (!lever) return;
  const at = (on) => lever.rest + (on ? by : 0);
  // It is heavy to start, goes over its detent, and settles in the notch beyond.
  const go = p < 0.62 ? ease(p / 0.62) * 1.07 : 1 + 0.07 * Math.cos((p - 0.62) * 24) * (1 - (p - 0.62) / 0.38);
  lever.at = mixed(at(!state.on), at(state.on), go);
  lever.lamp?.paint('#FF5A30', (p < 0.6 ? !state.on : state.on) ? 1 + 1.8 * Math.max(0, 1 - Math.abs(p - 0.62) * 6) * (p < 1 ? 1 : 0) : DARK);
  answer(parts, 0.7);
};

// What a lever does beyond being thrown.
const LEVERS = {
  'helm-lever-1': { by: 0.6, act: 'doors' },
  'helm-lever-2': { by: 0.6, also: (parts, state) => { parts.loop = state.on ? -1 : 1; } },
  'right-lever-1': { by: -0.8 },
  'right-lever-2': { by: -0.8 },
  'right-lever-3': { by: -0.8 },
  'back-lever-1': { by: -0.55 },
  'back-lever-2': { by: -0.5 },
  'left-lever-1': { by: 0.6 },
  'left-lever-2': { by: -0.5 },
};

// What a small fitting does beyond moving, by its id: done once, as it is worked.
const FITTINGS = {
  'helm-knob-1': (parts, state) => { parts.level = state.count % LIGHTS.length; },
  'keys-slider-1': (parts, state) => { parts.glass = state.count % GLASS.length; },
  'back-button-2': (parts) => {
    // The randomiser: every dial on the console jumps to a new reading.
    parts.shuffle = (parts.shuffle ?? 0) + 1;
    for (const fit of Object.values(parts.fit)) if (fit.kind === 'dial' && fit.id !== 'pump-dial-1') fit.jump = { from: fit.reading, to: -1.1 + 2.2 * hash(fit.seed * 3.3 + parts.shuffle * 7.7), at: parts.now };
  },
};

// The session listed in row i of the monitor, as last drawn.
const sessionAt = (parts, i) => parts?.listed?.[i] ?? null;

// Every control on the console that can be worked: what it is called, what it does when it is
// (see contract.md, "Controls"), and how it moves, p from 0 to 1 over `seconds`. `parts` is
// what build() returned.
const WORKED = [
  { id: 'flight', part: 'tardis-flight', kind: 'lever', act: 'depart', label: 'Dematerialisation lever: take off', seconds: 1.1, move: (p, parts) => {
    parts.push = swing(p);
    answer(parts, 1);
  } },
  { id: 'handbrake', part: 'tardis-handbrake', kind: 'lever', act: 'home', label: 'Handbrake: fly home', seconds: 1.0, move: (p, parts) => {
    parts.pull = swing(p);
    parts.catchPin.position.y = -0.007 * Math.min(1, 3 * swing(p));   // the catch goes down under the thumb first
    answer(parts, 1);
  } },
  { id: 'monitor', part: 'tardis-monitor', kind: 'screen', act: 'sessions', label: 'Monitor: every session', seconds: 1.0, move: (p, parts, state) => {
    // A new touch: swing round the ring to face whoever touched it, by the shorter way.
    const m = parts.monitor;
    if (m.count !== state.count) {
      m.count = state.count;
      parts.woke = parts.now;
      m.from = m.at;
      m.fromTurn = m.turn;
      const feet = parts.feet;
      const toward = feet && Math.hypot(feet.x, feet.z) > 0.5 ? Math.atan2(feet.x, feet.z) : PARK;
      m.to = m.from + wrapped(toward - m.from);
      m.toTurn = feet ? 0 : FACING;
    }
    m.at = mixed(m.from, m.to, ease(p));
    m.turn = mixed(m.fromTurn, m.toTurn, ease(p));
    parts.swivel.rotation.y = m.at;
    parts.screen.rotation.y = m.turn;
    parts.screen.rotation.x = -0.16 - 0.08 * swing(p);
    answer(parts, 0.5);
  } },
  // The rows of the monitor: each opens the window of the session drawn in it. Until the page
  // opens a row's session itself (by `session()`), a row opens the page's list, as the frame does.
  ...Array.from({ length: SCREEN.rows }, (_, i) => ({
    id: `session-${i + 1}`,
    part: `tardis-session-${i + 1}`,
    kind: 'screen',
    act: 'sessions',
    label: 'Monitor: open this session',
    seconds: 0.6,
    session: () => sessionAt(current, i),
    move: (p, parts) => {
      parts.flash = { row: i, at: parts.now };
      parts.woke = parts.now;
      answer(parts, 0.3);
    },
  })),
  { id: 'scanner', part: 'tardis-scanner', kind: 'switch', act: 'scanner', label: 'Scanner: look outside', seconds: 0.6, move: (p, parts) => {
    parts.carriage.position.y = TRACK - 0.02 * swing(p);
    answer(parts, 0.5);
  } },
  { id: 'keyboard', part: 'tardis-keyboard', kind: 'keys', act: 'reply', label: 'Keypad: write a reply', seconds: 1.2, move: (p, parts) => {
    // The keys go down one after another, as if typed.
    const count = parts.typed.length;
    parts.typed.forEach((key, i) => {
      const at = ((i * 17) % count) / count;
      key.down = Math.max(0, 1 - Math.abs(p * 1.1 - at) * 14) * (p < 1 ? 1 : 0);
    });
    parts.keyed = parts.now;
    answer(parts, 0.4);
  } },
  { id: 'pump', part: 'tardis-pump', kind: 'pump', label: 'Bicycle pump: five strokes, then it vents', seconds: 1.4, move: (p, parts, state) => {
    parts.plunge = -0.08 * swing((p * 2) % 1);
    // Its dial climbs with each stroke and the green under the console with it; the fifth stroke
    // vents it all.
    const n = state.count;
    const level = (k) => -1.2 + 0.6 * k;
    if (fresh(parts, 'pump', state)) parts.full = n % 5 === 0;
    parts.pressure = p < 1 ? ((n - 1) % 5) + ease(p) : n % 5;
    const dial = parts.fit['pump-dial-1'];
    if (dial) read(dial, p < 1 ? level(parts.pressure) : level(n % 5));
    if (p === 1 && parts.full) {
      parts.full = false;
      parts.vented = parts.now;
      parts.puff = true;
    }
    answer(parts, 0.6);
  } },
  { id: 'bell', part: 'tardis-bell', kind: 'bell', label: 'Bell: rings round the walls in light', seconds: 1.2, move: (p, parts, state) => {
    parts.ring = 0.5 * Math.sin(p * Math.PI * 4) * (1 - p);
    parts.clapper.rotation.z = -0.62 * Math.sin(p * Math.PI * 4 - 1.1) * (1 - p) * Math.min(1, p * 8);   // the clapper comes after the bell
    if (fresh(parts, 'bell', state)) parts.rang = parts.now;
    answer(parts, 0.5);
  } },
  { id: 'valve', part: 'tardis-valve', kind: 'wheel', label: 'Vortex fluid valve', seconds: 1.2, move: (p, parts, state) => {
    parts.valve.rotation.y = (state.count - 1 + ease(p)) * Math.PI;
    // The fluid in the glass beside it goes to a new height, and rocks there.
    const height = (n) => 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(n * 2.1 - 1.2));
    parts.fluid.scale.y = mixed(height(state.count - 1), height(state.count), ease(p)) + 0.05 * Math.sin(p * 22) * p * (1 - p) * 4;
    answer(parts, 0.6);
  } },
  { id: 'wheel', part: 'tardis-wheel', kind: 'wheel', label: 'Helmic regulator: the rotor\'s pace', seconds: 1.2, move: (p, parts, state) => {
    parts.wheel.rotation.z = -(state.count - 1 + over(p)) * TAU * 0.8;
    parts.pacer.rotation.y = -(state.count - 1 + ease(p) + 0.05 * Math.sin(p * 25) * (1 - p)) * (TAU / 3);
    parts.pace = state.count % PACE.length;
    answer(parts, 0.7);
  } },
  { id: 'crank', part: 'tardis-crank', kind: 'wheel', label: 'Crank', seconds: 1.0, move: (p, parts, state) => {
    // Twice and a third round, so that its handle is never where it was; the two gears go with it, and it shakes on its pillar.
    const turned = (state.count - 1 + over(p)) * TAU * (7 / 3);
    parts.crank.rotation.z = -turned;
    parts.crank.rotation.y = 0.09 * Math.sin(p * Math.PI * 9) * (1 - p);
    parts.cogs[0].rotation.y = turned * 0.5;
    parts.cogs[1].rotation.y = -turned * 0.75 + 0.1;
    answer(parts, 0.5);
  } },
  { id: 'mallet', part: 'tardis-mallet', kind: 'mallet', label: 'Mallet: give it a whack', seconds: 1.6, move: (p, parts, state) => {
    // Lifted out from the console, brought back against it with a knock, left swinging on its hook.
    // The knock puts every lamp out; they come back in a ripple, and the monitor sees static.
    const out = p < 0.35 ? -1.5 * ease(p / 0.35) : p < 0.45 ? mixed(-1.5, 0.14, ease((p - 0.35) / 0.1)) : 0.14 * Math.cos((p - 0.45) * 30) * (1 - (p - 0.45) / 0.55);
    parts.hang = out;
    if (p >= 0.45 && fresh(parts, 'mallet', state)) parts.whacked = parts.now;
    answer(parts, p > 0.4 ? 0.9 : 0.3);
  } },
  { id: 'phone', part: 'tardis-phone', kind: 'phone', label: 'Telephone: who is calling', seconds: 1.6, move: (p, parts, state) => {
    parts.lifted = Math.min(1, 1.6 * swing(p));
    parts.fingers.rotation.y = p < 0.35 ? -3.4 * ease(p / 0.35) : -3.4 * (1 - Math.min(1, (p - 0.35) / 0.5));   // drawn round to the stop, and back at its governor's pace
    if (fresh(parts, 'phone', state)) parts.called = parts.now;
    answer(parts, 0.4);
  } },
  { id: 'gyro', part: 'tardis-gyro', kind: 'dial', label: 'Gyroscope', seconds: 2, move: (p, parts) => {
    parts.twirl = 6 * swing(p);
    parts.whirl = Math.max(parts.whirl, 26 * (1 - p * 0.3));
    answer(parts, 0.5);
  } },
  { id: 'dome', part: 'tardis-dome', kind: 'switch', label: 'Glass dome', seconds: 1.4, move: (p, parts) => {
    parts.lid.position.y = 0.03 + 0.05 * swing(p);
    parts.lid.rotation.y = 0.5 * swing(p);
    parts.ember.color.setRGB(1, 0.75 + 0.25 * swing(p), 0.38 + 0.6 * swing(p));
    parts.domeGlow.material.opacity = 0.5 + 0.5 * swing(p);
    answer(parts, 0.6);
  } },
  { id: 'spring', part: 'tardis-spring', kind: 'switch', label: 'Spring', seconds: 1.4, move: (p, parts) => {
    // Pulled up and let go: it bobs its own length again by a third, and whips about as it does.
    const fade = (1 - p) ** 1.5;
    parts.whip = [0.62 * Math.sin(p * Math.PI * 6) * fade, 0.4 * Math.sin(p * Math.PI * 5) * fade, 0.36 * Math.sin(p * Math.PI * 9) * fade];
    answer(parts, 0.4);
  } },
  ...Object.entries(LEVERS).map(([id, { by, act, also }]) => ({
    id,
    part: `tardis-${id}`,
    kind: 'lever',
    act,
    label: NAMED[id],
    seconds: 0.8,
    move: (p, parts, state) => {
      throwLever(`tardis-${id}`, by)(p, parts, state);
      if (also && fresh(parts, id, state)) also(parts, state);
    },
  })),
  ...SMALL.map((item) => ({
    id: item.id,
    part: `tardis-${item.id}`,
    kind: item.kind,
    label: NAMED[item.id],
    seconds: item.kind === 'dial' ? 1.2 : 0.4,
    move: (p, parts, state) => {
      const fit = parts.fit[item.id];
      if (fit) setFit(fit, p, state);
      if (FITTINGS[item.id] && fresh(parts, item.id, state)) FITTINGS[item.id](parts, state);
      answer(parts, 0.3);
    },
  })),
];

// Each working of a control sends a ring of light out through the glass from under it, as well as what it does itself.
export const controls = WORKED.map((control) => ({
  ...control,
  move: (p, parts, state) => {
    if (fresh(parts, `${control.id}:light`, state)) spread(parts, control.part);
    control.move(p, parts, state);
  },
}));
const from = new THREE.Vector3();
function spread(parts, name) {
  const part = parts.root.getObjectByName(name);
  if (!part) return;
  part.getWorldPosition(from);
  parts.worked[parts.spread % 4] = { at: parts.now, spot: from.toArray() };
  parts.spread += 1;
}

// The console's parts as last idled, so a row of the monitor can say which session it holds. It keeps
// that one room and no more. (A WeakRef here kept every room a test built until its file's run turned.)
let current = null;

///////////////
// Every frame
///////////////
///////////////
// Every frame
///////////////

const FLYING = new Set(['lift', 'vortex', 'land', 'orbit']);
// A point along buttress i where it lies over the top, s from the drum (0) to the collar (1).
const SEAM = (i, s) => {
  const a = (i / 6) * TAU + Math.PI / 6;
  const r = mixed(0.62, RIM, s);
  return [r * Math.sin(a), mixed(1.28, 1.08, s), r * Math.cos(a)];
};

// Throw a burst of sparks from a point on a buttress where it crosses the panels.
function burst(parts, n) {
  const [x, y, z] = SEAM(Math.floor(hash(n * 5.1) * 6), 0.2 + 0.7 * hash(n * 2.7));
  for (let k = 0; k < 8; k += 1) {
    const spark = parts.sparks[parts.spark % parts.sparks.length];
    parts.spark += 1;
    const a = hash(n * 9 + k * 3.3) * TAU;
    spark.at.set(x, y, z);
    spark.velocity.set(Math.sin(a) * 0.9 + x * 0.6, 1.1 + 1.4 * hash(n + k * 1.9), Math.cos(a) * 0.9 + z * 0.6);
    spark.age = 0;
    spark.life = 0.3 + 0.25 * hash(n * 4 + k);
    spark.sprite.material.color.set(k % 3 ? '#FFFFFF' : '#FFC070');
    spark.sprite.visible = true;
  }
}

// A puff of vented air from the pump.
function vent(parts) {
  for (let k = 0; k < 5; k += 1) {
    const spark = parts.sparks[parts.spark % parts.sparks.length];
    parts.spark += 1;
    parts.plunger.parent.getWorldPosition(spark.at);
    spark.sprite.parent.worldToLocal(spark.at);
    spark.at.y += 0.3;
    const a = k * 1.3;
    spark.velocity.set(Math.sin(a) * 0.35, 0.5 + 0.15 * k, Math.cos(a) * 0.35);
    spark.age = 0;
    spark.life = 0.9;
    spark.sprite.material.color.set('#7FBFB4');
    spark.sprite.visible = true;
  }
}

// The rotor's crystal columns rise and fall and its rings of light turn, its glow breathing with
// them: barely while docked, steadily in orbit, heaving in flight, and for a moment after any
// control is worked, as hard as that control asks; at the pace the regulator sets. The levers at
// the helm stand as the flight does; the monitor lists the sessions or shows the flight; the
// panels glow; the lamps twinkle. Take-off and landing shake every loose part and throw sparks.
const COLUMN = new THREE.Color('#86EECC');
const LAMP = new THREE.Color('#FFDDB8').multiplyScalar(0.5);
const WALLS = new THREE.Color('#FFA850').multiplyScalar(1.0);
const FLOOD = new THREE.Color('#0C8466').multiplyScalar(0.7);
const GLOW = new THREE.Color('#4FE0AC').multiplyScalar(0.5);
const BELL = new THREE.Color('#FF2A14').multiplyScalar(0.7);
const bead = new THREE.Matrix4();

// What is drawn in full near the eye and lightly further off (forge.js): every mesh that has both casts.
const FULL = 1.7;                                   // how near the eye comes before a thing is drawn in full, in metres from about its edge
const ACROSS = 0.7;                                 // and on any panel but the one or two before the feet, which is turned aside or away
const LIGHT = 4.6;                                  // and how far off it is drawn more lightly still
const EYE = 1.7;
function castsOf(root) {
  const casts = [];
  root.traverse((mesh) => { if (mesh.isMesh && mesh.geometry.userData.far) casts.push({ mesh, casts: [mesh.geometry, ...mesh.geometry.userData.far], at: 0 }); });
  return { root, all: casts, stood: null };
}
const eye = new THREE.Vector3();
const middle = new THREE.Vector3();
const inward = new THREE.Matrix4();
function castBy(parts, feet) {
  const { casts } = parts;
  if (feet && casts.stood && Math.hypot(feet.x - casts.stood.x, feet.y - casts.stood.y, feet.z - casts.stood.z) < 0.2) return;
  if (!feet && casts.stood === null) return;
  casts.stood = feet && { x: feet.x, y: feet.y, z: feet.z };
  casts.root.updateWorldMatrix(true, false);
  inward.copy(casts.root.matrixWorld).invert();
  if (feet) eye.set(feet.x, feet.y + EYE, feet.z);
  const out = feet ? Math.hypot(feet.x, feet.z) : 0;
  for (const cast of casts.all) {
    const { mesh, casts: [full] } = cast;
    let way = 0;
    if (feet) {
      const { center, radius } = mesh.boundingSphere ?? full.boundingSphere;
      middle.copy(center).applyMatrix4(mesh.matrixWorld).applyMatrix4(inward);
      const r = Math.hypot(middle.x, middle.z);
      const away = out > 0.9 && r > 0.25 && r < 1.1 && middle.y < 1.6 && middle.x * feet.x + middle.z * feet.z < 0.6 * r * out;
      const off = eye.distanceTo(middle) - radius * 0.6;
      way = off < (away ? ACROSS : FULL) + (cast.at < 1 ? 0.25 : 0) ? 0 : off < LIGHT + (cast.at < 2 ? 0.4 : 0) ? 1 : 2;
    }
    cast.at = way;
    mesh.geometry = cast.casts[way];
  }
}
export function idle(t, parts, drive = {}, all = {}) {
  current = parts;
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  parts.now = t;
  parts.feet = drive.feet ?? null;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const shake = drive.shake ?? 0;
  const touched = Math.max(0, 1 - (drive.kick ?? Infinity) / 1.6) * parts.nudge;
  const pace = PACE[parts.pace] ?? 1;
  const calm = (phase === 'orbit' ? 0.12 : 0.05) * Math.min(1.6, pace);
  const heave = calm + 0.33 * flight + 0.2 * touched;
  parts.beat += dt * (0.7 * pace + 1.6 * flight + 1.4 * touched + (phase === 'orbit' ? 0.4 : 0));
  const s = Math.sin(parts.beat);
  parts.low.position.y = 0.5 * heave * s;                 // the tubes are shorter than the heave is wide
  parts.high.position.y = -0.5 * heave * s;
  parts.spin.rotation.y += dt * (0.4 * pace + 2.2 * flight + 1.5 * touched) * parts.loop;
  parts.light.intensity = 2.7 + 0.4 * s + 3.3 * flight + 2.4 * touched;
  parts.light.distance = REACH_REST + (REACH_FLIGHT - REACH_REST) * Math.min(1, flight + touched);
  const lit = Math.min(1, flight + touched);
  parts.crystal.color.setRGB(0.5 + 0.12 * lit, 0.94 + 0.06 * lit, 0.78 + 0.08 * lit);  // pale discs that catch the light in the dark glass
  parts.shell.color.setRGB(0.75 - 0.55 * lit, 0.95, 0.88 + 0.1 * lit);              // pale green at rest, cyan in flight
  parts.shell.emissive.setRGB(0.08 + 0.02 * lit, 0.42 + 0.56 * lit, 0.32 + 0.63 * lit);
  parts.shell.emissiveIntensity = 0.3 + 0.9 * lit;
  parts.shell.opacity = 0.07 + 0.42 * lit;
  for (const { sprite, rest } of parts.glows) sprite.material.opacity = Math.min(1, rest * (0.85 + 0.15 * s + 0.8 * flight + 0.7 * touched));

  // Every loose part answers the shaking: the gyroscope tumbles, the bell and the spring swing, the
  // handset rattles in its cradle, the pump chatters, the monitor sways on its ring, levers tremble.
  parts.whirl += (3 + 8 * flight - parts.whirl) * Math.min(1, dt * 0.5);
  parts.flywheel.rotation.y += dt * parts.whirl;
  parts.gyro.rotation.set(Math.sin(t * 0.5) * 0.3 + shake * 2.2 * Math.sin(t * 3.1), t * 0.9 + parts.twirl, shake * 1.8 * Math.sin(t * 2.3 + 1));
  parts.bell.rotation.z = parts.ring + shake * 0.45 * Math.sin(t * 9.7);
  parts.bell.rotation.x = shake * 0.25 * Math.sin(t * 7.1 + 2);
  parts.spring.rotation.x = parts.whip[0] + shake * 0.5 * Math.sin(t * 15.3);
  parts.spring.rotation.z = parts.whip[1] + shake * 0.35 * Math.sin(t * 12.1 + 1);
  parts.spring.scale.y = 1 + parts.whip[2];
  castBy(parts, parts.feet);
  parts.handset.position.y = 0.072 + 0.075 * parts.lifted + shake * Math.abs(Math.sin(t * 31)) * 0.012;
  parts.handset.rotation.z = 0.5 * parts.lifted + shake * 0.08 * Math.sin(t * 37);
  parts.plunger.position.y = parts.plunge * 1.2 - 0.04 * shake * Math.abs(Math.sin(t * 21));
  parts.swivel.rotation.y = parts.monitor.at + 0.15 * shake * Math.sin(t * 2.7);
  Object.values(parts.levers).forEach((lever, i) => {
    lever.arm.rotation.x = lever.at + shake * 0.07 * Math.sin(t * 23 + i * 1.7);
  });

  // The dematerialisation lever stays thrown while the ship is away; the handbrake stays on at home.
  const away = FLYING.has(phase);
  parts.thrown += ((away ? 1 : 0) - parts.thrown) * Math.min(1, dt * 5);
  parts.braked += ((away ? 0 : 1) - parts.braked) * Math.min(1, dt * 4);
  parts.flight.rotation.x = -0.55 + 1.35 * parts.thrown + 0.3 * parts.push + shake * 0.04 * Math.sin(t * 29);
  parts.handle.rotation.x = -1.45 + 1.1 * parts.braked + 0.3 * parts.pull + shake * 0.04 * Math.sin(t * 27);
  parts.mallet.rotation.x = parts.hang + shake * 0.25 * Math.sin(t * 7.3);
  for (const { cable, axis, seed } of parts.slung) cable.quaternion.setFromAxisAngle(axis, 0.05 * Math.sin(t * 0.6 + seed) + shake * 0.16 * Math.sin(t * 4.3 + seed));

  // Sparks from the seams, six to eight bursts through take-off and again through landing.
  if (phase === 'lift' || phase === 'land') {
    const every = phase === 'lift' ? 0.42 : 0.26;
    parts.sparked += dt;
    if (parts.sparked > every) {
      parts.sparked -= every;
      burst(parts, Math.floor(t * 10));
    }
  } else {
    parts.sparked = 0.3;
  }
  if (parts.puff) {
    parts.puff = false;
    vent(parts);
  }
  for (const spark of parts.sparks) {
    if (!spark.sprite.visible) continue;
    spark.age += dt;
    if (spark.age >= spark.life) {
      spark.sprite.visible = false;
      continue;
    }
    spark.velocity.y -= dt * (spark.life > 0.8 ? 0.3 : 6);
    spark.at.addScaledVector(spark.velocity, dt);
    spark.sprite.position.copy(spark.at);
    const fade = 1 - spark.age / spark.life;
    spark.sprite.material.opacity = fade;
    spark.sprite.scale.setScalar(spark.life > 0.8 ? 0.12 + 0.3 * (1 - fade) : 0.05 + 0.07 * fade);
  }

  // The keypad follows the owner's own typing, a key going down for each letter written.
  const written = Number.isFinite(drive.typed) ? drive.typed : null;
  if (written !== null && parts.written !== undefined && written > parts.written) {
    for (let n = parts.written; n < Math.min(written, parts.written + 4); n += 1) parts.typed[(n * 37 + 11) % parts.typed.length].down = 1;
    parts.keyed = t;
  }
  parts.written = written ?? parts.written;
  if (parts.keyed !== null) {
    let busy = false;
    for (const key of parts.typed) {
      if (t - parts.keyed > 0.05) key.down = Math.max(0, key.down - dt * 9);
      busy ||= key.down > 0;
      key.cap.at = [key.x, key.y - 0.006 * key.down, key.z];
      key.cap.place();
      key.face.at = [key.x, key.y + 0.0106 - 0.006 * key.down, key.z];
      key.face.place();
    }
    if (!busy && t - parts.keyed > 1.4) parts.keyed = null;
  }

  // The randomiser's dials, swinging to their new readings.
  for (const fit of Object.values(parts.fit)) {
    if (!fit.jump) continue;
    const p = Math.min(1, (t - fit.jump.at) / 1.2);
    read(fit, mixed(fit.jump.from, fit.jump.to, ease(p)) + Math.sin(p * Math.PI * 3) * (1 - p) * 0.4);
    if (p === 1) fit.jump = null;
  }

  // The panels glow from under their glass: brighter in flight and when touched, low and reddened
  // while the cloister bell rings; out at the mallet's knock and back.
  const knocked = t - parts.whacked;
  const back = knocked < 0 ? 1 : Math.min(1, Math.max(0, (knocked - 0.15) / 0.6));
  const shine = all?.room?.shine ?? LIGHTS[parts.level] ?? 1;
  const wash = all?.room?.wash ?? Math.min(1, flight);
  parts.alarm += ((drive.cloister ? 1 : 0) - parts.alarm) * Math.min(1, dt * 2);
  const glowing = (0.78 + 0.05 * s + 0.75 * flight + 0.3 * touched) * (1 - 0.35 * parts.alarm) * shine ** 0.35;
  let mean = 0;
  parts.panes.forEach((pane, k) => {
    const ripple = Math.min(1, Math.max(0, back * 1.6 - k * 0.12));
    const level = glowing * (knocked < 0.15 ? 0.1 : 0.1 + 0.9 * ripple);
    pane.uniforms.level.value = level;
    pane.uniforms.alarm.value = parts.alarm;
    mean += level / 6;
  });
  // What the metal and the glass are lit by: the column, the lamps under its housing, the walls, the panels.
  const air = parts.air;
  air.time.value = t;
  parts.rotorTime.value = parts.beat * 1.4;
  air.rotor.value.copy(COLUMN).multiplyScalar(0.95 + 0.14 * s + 1.15 * flight + 0.7 * touched);
  air.lamps.value.copy(LAMP).multiplyScalar((knocked < 0.15 ? 0.15 : 0.25 + 0.75 * back) * Math.min(1.5, shine) * (1 - 0.86 * wash) * (1 - 0.4 * parts.alarm));
  air.walls.value.copy(WALLS).multiplyScalar(Math.min(1.4, shine) * (1 - 0.35 * parts.alarm)).lerp(FLOOD, 0.92 * wash);
  air.under.value.copy(GLOW).lerp(BELL, parts.alarm).multiplyScalar(mean);
  const fog = all?.room?.fog;
  if (fog) { air.fogColor.value.copy(fog.color); air.fogDensity.value = fog.density; }
  parts.worked.forEach((each, i) => air.ripple.value[i].set(...each.spot, Math.max(0, t - each.at)));
  // Bubbles going up past the hand, each at its own pace.
  if (parts.bubbles) {
    for (let i = 0; i < parts.bubbles.count; i += 1) {
      const u = (t * (0.1 + 0.09 * hash(i * 3.3)) + hash(i * 7.1)) % 1;
      const a = i * 2.4 + Math.sin(t * 1.3 + i) * 0.25;
      const r = 0.03 + 0.055 * hash(i * 1.9);
      const size = (0.0018 + 0.0036 * hash(i * 5.3)) * (0.7 + 0.5 * u);
      bead.makeScale(size, size, size).setPosition(r * Math.sin(a), 0.058 + 0.283 * u, r * Math.cos(a));
      parts.bubbles.setMatrixAt(i, bead);
    }
    parts.bubbles.instanceMatrix.needsUpdate = true;
  }

  // The lamps on the panels: most steady, a few blinking, all of them quicker in flight. After the
  // mallet's knock they are out, and light again in a ripple round the console.
  const tick = Math.floor(t * (away ? 7 : 2.5)) + (knocked < 1.2 ? Math.floor(t * 30) * 1000 : 0);
  if (tick !== parts.tick) {
    parts.tick = tick;
    parts.twinkle.forEach((lamp, i) => {
      const out = knocked < 1.2 && i / parts.twinkle.length > (knocked - 0.2) / 0.9;
      const dim = out || (i * 7 + tick) % (away ? 3 : 6) === 0;
      lamp.paint(lamp.color, dim ? 0.12 : 0.95);
    });
  }

  // The lamps by the controls that reach beyond the console: green when worked they will do it.
  const sessions = drive.sessions ?? [];
  const can = {
    flight: phase === 'docked' && sessions.length > 0,
    handbrake: phase === 'orbit',
    keyboard: sessions.length > 0 && !(phase === 'lift' || phase === 'vortex' || phase === 'land'),
    scanner: phase === 'orbit',
    monitor: sessions.length > 0,
  };
  const readyKey = Object.values(can).join();
  if (readyKey !== parts.readyKey) {
    parts.readyKey = readyKey;
    for (const [id, item] of Object.entries(parts.ready)) item.paint('#62FF96', can[id] ? 1.1 : 0.05);
    parts.scannerLamp.color.set(can.scanner ? '#62FF96' : '#1E2A22');
    parts.monitorLamp.color.set(can.monitor ? '#62FF96' : '#1E2A22');
  }

  // The monitor: redrawn when what it shows changes, and often while the ship flies, a call
  // comes, a row is touched or static crackles.
  const shown = parts.shown;
  shown.phase = phase;
  shown.screen = drive.screen ?? 'idle';
  shown.sessions = sessions;
  shown.cloister = !!drive.cloister;
  shown.flight = flight;
  shown.spin = t * (away && phase !== 'orbit' ? 1.4 : 0.15);
  shown.blink = Math.floor(t * 2) % 2 === 0;
  const flash = Math.max(0, 1 - (t - parts.flash.at) / 0.6);
  shown.flash = { row: parts.flash.row, level: Math.round(flash * 8) / 8 };
  const calling = t - parts.called < 3 && sessions.length ? ranked(sessions)[0] : null;
  shown.call = calling ? { name: calling.name, status: calling.status } : null;
  shown.draft = typeof drive.draft === 'string' ? drive.draft : null;
  shown.noise = knocked >= 0 && knocked < 0.4 ? Math.floor(t * 30) : 0;
  const flying = shown.screen === 'flight' && (phase === 'lift' || phase === 'vortex' || phase === 'land');
  // Awake while it has been worked lately, the owner stands at the console, the bell rings, a call
  // comes or a reply is being written; at rest, blue Gallifreyan and no rows to touch.
  const feet = parts.feet;
  const near = feet ? Math.hypot(feet.x, feet.z) < NEAR : false;
  shown.resting = !(flying || near || t - parts.woke < AWAKE || shown.cloister || shown.call || shown.draft !== null || shown.noise);
  const listed = flying || shown.resting ? [] : listedOf(shown);
  parts.listed = listed.map((entry) => entry.key);
  const slot = slotOf(listed.length);
  parts.rows.forEach((row, i) => {
    row.visible = i < listed.length;
    row.position.y = SCREEN.tall / 2 - SCREEN.tall * (SCREEN.top + (i + 0.5) * slot);
    row.scale.y = slot / slotOf(SCREEN.rows);
  });
  const key = JSON.stringify([phase, shown.screen, shown.cloister, (shown.cloister || shown.call || shown.draft !== null) && shown.blink, sessions.map((entry) => [entry.key, entry.name, entry.status]), flying ? Math.floor(t * 12) : shown.resting ? Math.floor(t * 2) : Math.floor(t / 4), shown.resting, shown.flash, shown.call?.name, shown.draft, shown.noise]);
  if (key !== parts.drawn) {
    parts.drawn = key;
    const texture = parts.face.material.map;
    const canvas = texture?.image;
    const pen = canvas?.width ? canvas.getContext('2d') : null;
    if (pen) {
      drawMonitor(pen, canvas.width, canvas.height, shown);
      texture.needsUpdate = true;
    }
    // The one yellow note always on the casing, and one for each session listed, in its state's colour.
    parts.notes.count = Math.max(1, listed.length);
    for (let i = 0; i < SCREEN.rows; i += 1) parts.notes.setColorAt(i, new THREE.Color(i < listed.length ? NOTE[listed[i].status] ?? NOTE.unknown : NOTE.idle));
    if (parts.notes.instanceColor) parts.notes.instanceColor.needsUpdate = true;
  }
  parts.face.material.color.setScalar(GLASS[parts.glass] ?? 1);
}