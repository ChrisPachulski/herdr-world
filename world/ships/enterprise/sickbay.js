// Sickbay and the doctor's office, off the deck 6 corridor (plan.js, LAYOUT.sickbay), as the
// series' sickbay set had them. The doors from the corridor open into the examination room: the
// examination table under its lamp, with the surgical frame swung up over its head, the lit
// shelves of glassware along the wall over the counter, and the body-outline viewer over the
// table's head; a plain ceiling with lit panels let into it. Through the doors to one side is the
// ward: four biobeds with their heads to the wall, and over each the readout that watches whoever
// lies there. Here each readout watches a session of the space instead: its name and state across
// the top, the graded scales whose pointers move as the state does, the lamps that blink with its
// pulse, and the pointer on the scale that says how much of its context it has used; each bed can
// be lain on. Through the doors to the other side is the doctor's office, with his desk and its
// viewer of the sessions, his chair, the shelves behind it, and his things. While a session of the
// space is waiting on the owner the alert panel over the doors flashes and the lamps go red.
//
// The rooms lie outboard of the straight corridor that runs aft off the deck's ring on the port
// side (x = LAYOUT.corridors.spur), square to it, their doors on its outer wall level with
// LAYOUT.sickbay. Their floor runs out through the doors to the corridor's middle line, so the
// two floors meet whatever the corridor's width; when turbolift.js has an area whose floor is
// there, the doorway between them is given here by itself. While turbolift.js has no areas at all, a stand-in lift panel
// in the transporter room brings the owner here and one by the doors takes them back, so the
// rooms can be walked to and the check passes; they go as soon as the corridor is built.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones[<zone>] and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
import { THREE, std, basic, box, cyl, glow, sign, text, fitFont } from '../../../storyboard/rig.js';
import { within } from '../../floorplan.js';
import { LAYOUT } from './plan.js';
import { AREAS as LIFT } from './turbolift.js';
import { FACE, hash, pile, quad, tiled, board, keys, placard } from './engineering.js';
import { alarm, alertPanel, flash, hitBox, findable, found } from './kit.js';

const [SX, Y, SZ] = LAYOUT.sickbay.at;
const SIDE = Math.sign(SX);                         // the side of the ship the rooms are on
const BEARING = SIDE * Math.PI / 2;                 // the way the rooms lie from the corridor, outboard
const SPUR = LAYOUT.corridors.spur;                 // the corridor's middle line, its x
const WALL = SPUR + LAYOUT.corridors.half + 0.18;   // the rooms' inboard wall, its outer face just behind the corridor's
const DEEP = 8;                                     // the rooms' depth, out from the corridor
const OUT = WALL + DEEP / 2;                        // how far out the rooms' middle line is
const C = [SIDE * OUT, SZ];                         // the middle of the examination room
const TALL = 3.0;
const EXAM = [-2.5, 2.5];                           // the examination room, across (u), its doors from the corridor at u 0
const WARD = [-10, -2.5];
const OFFICE = [2.5, 6.5];
const V = [-DEEP / 2, DEEP / 2];                    // in (v, toward the corridor) to out
const DOOR = { wide: 1.4, high: 2.3 };
const INNER = { v: -1.6, wide: 1.3, high: 2.3 };    // the doors from the examination room to the ward and the office
const BEDS = [-3.9, -5.6, -7.3, -9.0];              // the biobeds, across the ward, the first nearest the doors
const PANEL = { w: 1.3, h: 0.72, y: 1.95 };         // a biobed's readout, its middle this high over the floor
const BARS = 5;
const FRAME = { shut: 1.15, back: 0.4 };            // where the surgical frame stands along the table: over the patient, drawn back to the foot
// Each biobed's blanket, the first nearest the doors; and the gelled light thrown on the wall
// behind the beds, in turn.
const BLANKETS = ['#6E3A86', '#2C7472', '#A8532E', '#3B5CA0'];
const POOLS = ['rgba(150, 80, 200, 0.62)', 'rgba(50, 175, 170, 0.56)'];
const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };

// A point of the rooms, from across (u) and out (v), to [x, z] on the deck.
const cos = Math.cos(BEARING);
const sin = Math.sin(BEARING);
const at = (u, v) => [C[0] + u * cos + v * sin, C[1] - u * sin + v * cos];
const point = (u, y, v) => {
  const [x, z] = at(u, v);
  return [x, y, z];
};
const rect = (u0, u1, v0, v1, y = Y) => ({ kind: 'rect', at: at((u0 + u1) / 2, (v0 + v1) / 2), half: [(u1 - u0) / 2, (v1 - v0) / 2], turn: BEARING, y });
const block = (u, v, hu, hv) => ({ at: at(u, v), half: [hu, hv], turn: BEARING });
const IN = BEARING + Math.PI;                       // the facing that looks out, away from the corridor
const OUTWARD = BEARING;                            // the facing that looks back toward the corridor

///////////////
// The floor plan
///////////////

const floorOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y ?? 0);
// The corridor's area, if turbolift.js gives one: the one whose floor runs where this floor ends,
// at the corridor's middle line, on this deck.
const REACH = -(OUT - SPUR);                        // v of the corridor's middle line
const MEET = at(0, REACH + 0.3);
const HALL = LIFT.find((area) => area.shapes.some((shape) => within(shape, MEET[0], MEET[1]) && Math.abs(floorOf(shape, MEET[0], MEET[1]) - Y) < 0.5));
const ALONE = LIFT.length === 0;                    // no corridor built yet: the stand-in panels carry the owner
const T = LAYOUT.transporter;
const STAND_IN = { call: [T.at[0] + T.half[0] - 0.09, T.at[1] + 1.4, T.at[2] + 1.6], back: [T.at[0] + 2.6, T.at[1], T.at[2] + 1.4] };
const SPAWN = point(0, Y, V[0] + 0.9);
const M = 0.35;                                     // how near a wall the feet come

export const AREAS = [
  {
    id: 'sickbay',
    name: 'Sickbay',
    zone: 'sickbay',
    origin: point(0, Y, 0),
    budget: 11000,
    lights: 1,
    spawn: { at: SPAWN, facing: IN },
    shapes: [
      rect(EXAM[0] + M, EXAM[1] - M, V[0] + M, V[1] - M),
      rect(-DOOR.wide / 2 + 0.1, DOOR.wide / 2 - 0.1, REACH, V[0] + M + 0.1),     // out through the doors to the corridor's middle
    ],
    blocks: [
      block(0, 0.9, 0.8, 1.1),                      // the examination table but its head, where the eye of whoever lies on it is
      block(0, V[1] - 0.55, EXAM[1] - 0.2, 0.55),   // the cabinets
      block(EXAM[0] + 0.32, 1.6, 0.55, 0.95),       // the tall cabinet
    ],
    anchors: {
      table: { at: point(0, Y, -0.8), facing: IN },
      doors: { at: SPAWN, facing: IN },
    },
  },
  {
    id: 'sickbay-ward',
    name: 'Sickbay ward',
    zone: 'sickbay',
    origin: point((WARD[0] + WARD[1]) / 2, Y, 0),
    budget: 9000,
    lights: 1,
    spawn: { at: point(WARD[1] - 1.4, Y, INNER.v), facing: BEARING + Math.PI / 2 },
    shapes: [
      rect(WARD[0] + M, WARD[1] - M, V[0] + M, V[1] - M),
      rect(WARD[1] - 0.6, WARD[1] + 0.6, INNER.v - INNER.wide / 2 + 0.1, INNER.v + INNER.wide / 2 - 0.1),   // through the doors
    ],
    blocks: BEDS.map((u) => block(u, V[1] - 1.45, 0.72, 0.95)),   // each bed but its head, at the wall, where the eye of whoever lies on it is
    anchors: { beds: { at: point(-6.5, Y, -1.5), facing: IN } },
  },
  {
    id: 'sickbay-office',
    name: "Doctor's office",
    zone: 'sickbay',
    origin: point((OFFICE[0] + OFFICE[1]) / 2, Y, 0),
    budget: 5000,
    lights: 1,
    spawn: { at: point(OFFICE[0] + 1.1, Y, INNER.v), facing: BEARING - Math.PI / 2 },
    shapes: [
      rect(OFFICE[0] + M, OFFICE[1] - M, V[0] + M, V[1] - M),
      rect(OFFICE[0] - 0.6, OFFICE[0] + 0.6, INNER.v - INNER.wide / 2 + 0.1, INNER.v + INNER.wide / 2 - 0.1),
    ],
    blocks: [block(4.6, 0.95, 1.2, 0.55)],          // the desk
    anchors: { desk: { at: point(4.6, Y, -0.6), facing: IN } },
  },
];

export const DOORWAYS = HALL ? [{ id: 'sickbay-doors', between: [HALL.id, 'sickbay'], at: point(0, Y, V[0]), span: [DOOR.wide, DOOR.high], facing: IN }] : [];

///////////////
// Surfaces
///////////////

// The deck: a blue-grey floor in large squares.
function tiles(pen, w, h) {
  pen.fillStyle = '#5A6872';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A565F';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// The ceiling: plain, a faint seam where its sheets meet.
function ceiling(pen, w, h) {
  pen.fillStyle = '#C3CCD2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B0BAC1';
  pen.fillRect(0, 0, w, 2);
}

// A cabinet's front: two sliding doors with their recessed pulls.
function cabinet(pen, w, h) {
  pen.fillStyle = '#D9DEE0';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#9BA4A9';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w / 2 - 2, h - 4);
  pen.strokeRect(w / 2, 2, w / 2 - 2, h - 4);
  pen.fillStyle = '#7F888E';
  pen.fillRect(w / 2 - 22, h * 0.42, 10, h * 0.16);
  pen.fillRect(w / 2 + 12, h * 0.42, 10, h * 0.16);
}

// The medical viewer: the outline of a body, front on, its organs lit within it, a grid behind
// it, and its readings beside it. `scan`, 0 to 1, is how far a scan has run down the body: a bright
// line at that height, the body lit above it; below 0 there is none.
function viewer(pen, w, h, scan = -1) {
  pen.fillStyle = '#06141C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(109, 211, 232, 0.15)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += w / 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y < h; y += h / 10) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  // The outline, from the crown round the right side and back up the left.
  const cx = w * 0.3;
  const s = h / 100;
  const half = [[0, 4], [5, 5], [7, 10], [6, 15], [4, 18], [4, 21], [13, 24], [17, 28], [19, 42], [21, 56], [22, 60], [19, 61], [16, 47], [14, 36], [13, 46], [14, 56], [12, 76], [11, 94], [13, 97], [5, 97], [5, 78], [3, 60], [0, 58]];
  pen.beginPath();
  half.forEach(([x, y], i) => (i ? pen.lineTo(cx + x * s, y * s) : pen.moveTo(cx + x * s, y * s)));
  [...half].reverse().forEach(([x, y]) => pen.lineTo(cx - x * s, y * s));
  pen.closePath();
  pen.fillStyle = 'rgba(109, 211, 232, 0.08)';
  pen.fill();
  pen.strokeStyle = '#6DD3E8';
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.stroke();
  // The heart, the lungs, and the brain, lit.
  pen.fillStyle = 'rgba(232, 64, 46, 0.75)';
  pen.beginPath();
  pen.arc(cx + 2.5 * s, 33 * s, 3.2 * s, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = 'rgba(79, 195, 107, 0.45)';
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(cx + side * 6.5 * s, 32 * s, 4 * s, 7 * s, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = 'rgba(245, 179, 35, 0.6)';
  pen.beginPath();
  pen.arc(cx, 9 * s, 3.4 * s, 0, Math.PI * 2);
  pen.fill();
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i % 2 ? '#F5B323' : '#4FC36B';
    const reading = scan >= 0 ? 0.5 + 0.5 * Math.sin(scan * 14 + i * 2.1) : 1;
    pen.fillRect(w * 0.56, h * (0.16 + i * 0.15), w * (0.12 + hash(i + 4) * 0.28) * reading, h * 0.07);
  }
  if (scan >= 0) {
    const y = h * scan;
    pen.fillStyle = 'rgba(109, 211, 232, 0.16)';
    pen.fillRect(0, 0, w * 0.52, y);
    pen.fillStyle = '#C8F6FF';
    pen.fillRect(0, y - 2, w * 0.52, 4);
    text(pen, 'SCANNING', w * 0.56, h * 0.95, { font: `700 ${Math.round(h * 0.08)}px ${FACE}`, color: '#6DD3E8', track: '2px' });
  }
}

// The doctor's desk viewer: the sessions of the space, whoever needs the owner first, one to a
// row in the colour of its state; how to start a space when there is none.
function deskSessions(sessions, empty) {
  return (pen, w, h) => {
    pen.fillStyle = '#06141C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#2E6F86';
    pen.fillRect(0, 0, w, h * 0.16);
    text(pen, 'SESSIONS', w * 0.05, h * 0.12, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: '#E6F6FA', track: '2px' });
    if (empty) {
      for (const [line, y] of [['No space yet:', 0.45], ['press Shift N', 0.65]]) text(pen, line, w * 0.05, h * y, { font: fitFont(pen, line, w * 0.9, Math.round(h * 0.14), FACE, 700, 0), color: '#FFD27A' });
      return;
    }
    if (!sessions.length) return text(pen, 'No sessions', w * 0.05, h * 0.5, { font: `700 ${Math.round(h * 0.12)}px ${FACE}`, color: '#9AA4AE' });
    const slot = (h * 0.8) / 4;
    sessions.slice(0, 4).forEach((entry, i) => {
      const y = h * 0.19 + slot * i;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(w * 0.04, y + slot * 0.15, w * 0.025, slot * 0.7);
      text(pen, entry.name, w * 0.1, y + slot * 0.5, { font: fitFont(pen, entry.name, w * 0.86, Math.round(slot * 0.4), FACE, 700, 0), color: '#EDE7D6' });
      text(pen, WORD[entry.status] ?? WORD.unknown, w * 0.1, y + slot * 0.9, { font: `700 ${Math.round(slot * 0.26)}px ${FACE}`, color: hue, track: '1px' });
    });
  };
}

// The ward's wall behind the beds as the set lit it: a soft pool of coloured light behind each
// bed's readout, violet and teal in turn, on the pale blue-grey.
function pools(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const ppm = w / (WARD[1] - WARD[0]);
  BEDS.forEach((u, i) => {
    const x = ((u - WARD[0]) / (WARD[1] - WARD[0])) * w;
    pen.save();
    pen.translate(x, h * 0.55);
    pen.scale(1.25, 1);
    const lit = pen.createRadialGradient(0, 0, 0, 0, 0, ppm * 1.15);
    lit.addColorStop(0, POOLS[i % POOLS.length]);
    lit.addColorStop(0.45, POOLS[i % POOLS.length].replace(/[\d.]+\)$/, '0.32)'));
    lit.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = lit;
    pen.fillRect(-w, -h, w * 2, h * 2);
    pen.restore();
  });
}

// A biobed's readout: its frame, the slots its bars rise in, the scale its pointer moves on, and
// the words. `entry` is the session it watches, or null for an empty bed; `line` is what an empty
// bed says instead, if anything; `tag` is the small line under the bars.
function readout(entry, line, tag) {
  return (pen, w, h) => {
    pen.fillStyle = '#0A0C0F';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3B4148';
    pen.lineWidth = Math.max(3, w * 0.008);
    pen.strokeRect(4, 4, w - 8, h - 8);
    const hue = entry ? HUE[entry.status] ?? HUE.unknown : '#4B535B';
    // Across the top: the session's name, and its state.
    pen.fillStyle = entry ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0)';
    pen.fillRect(8, 8, w - 16, h * 0.2);
    const name = entry ? entry.name : line ? '' : 'VACANT';
    text(pen, name, w * 0.04, h * 0.175, { font: fitFont(pen, name || '-', w * 0.6, Math.round(h * 0.16), FACE, 700, 1), color: entry ? '#EDE7D6' : '#5D666F', track: '1px' });
    if (entry) {
      const word = WORD[entry.status] ?? WORD.unknown;
      text(pen, word, w * 0.96, h * 0.155, { font: fitFont(pen, word, w * 0.36, Math.round(h * 0.09), FACE, 700, 2), color: hue, align: 'right', track: '2px' });
    }
    // The slots of the bars.
    for (let i = 0; i < BARS; i += 1) {
      const x = w * (0.06 + i * 0.105);
      pen.fillStyle = '#16191E';
      pen.fillRect(x, h * 0.3, w * 0.07, h * 0.52);
      // Its graded scale beside it: a long mark every fifth, short ones between, the top in red.
      for (let k = 0; k <= 10; k += 1) {
        const y = h * (0.82 - k * 0.052);
        pen.fillStyle = k >= 8 ? '#C8352B' : '#59636C';
        pen.fillRect(x + w * 0.072, y - 1, w * (k % 5 ? 0.012 : 0.024), 2);
      }
    }
    text(pen, tag, w * 0.06, h * 0.93, { font: `600 ${Math.round(h * 0.065)}px ${FACE}`, color: '#7D8790', track: '1px' });
    // The scale of the context used, 0 at the foot to 100 at the head.
    const sx = w * 0.7;
    pen.fillStyle = '#16191E';
    pen.fillRect(sx, h * 0.3, w * 0.05, h * 0.52);
    for (let k = 0; k <= 10; k += 1) {
      const y = h * (0.82 - k * 0.052);
      pen.fillStyle = k >= 8 ? '#C8352B' : k >= 6 ? '#F5B323' : '#4FC36B';
      pen.fillRect(sx + w * 0.055, y - 1.5, w * (k % 5 ? 0.025 : 0.045), 3);
    }
    const ctx = entry && Number.isFinite(entry.ctx) ? entry.ctx : null;
    text(pen, 'CONTEXT', w * 0.725, h * 0.93, { font: `700 ${Math.round(h * 0.065)}px ${FACE}`, color: '#9AA4AE', align: 'center', track: '1px' });
    const reading = entry ? (ctx === null ? 'NO READING' : `${Math.round(ctx)}%`) : '';
    if (ctx === null && entry) {
      text(pen, 'NO', w * 0.895, h * 0.52, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#7D8790', align: 'center' });
      text(pen, 'READING', w * 0.895, h * 0.61, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#7D8790', align: 'center' });
    } else if (reading) {
      text(pen, reading, w * 0.96, h * 0.6, { font: `700 ${Math.round(h * 0.13)}px ${FACE}`, color: '#EDE7D6', align: 'right' });
    }
    keys(entry ? 3 + (RANK[entry.status] ?? 2) : 1, 1, 6, '#0A0C0F')(pen, w * 0.5, h * 0.1);
    // An empty ship's line, across the middle of the readout over its dark slots.
    if (!entry && line) {
      pen.fillStyle = 'rgba(10,12,15,0.82)';
      pen.fillRect(w * 0.03, h * 0.32, w * 0.94, h * 0.44);
      const [first, second] = line.includes(':') ? line.split(/:\s*/) : [line, ''];
      text(pen, second ? `${first}:` : first, w / 2, h * (second ? 0.5 : 0.58), { font: fitFont(pen, `${first}:`, w * 0.86, Math.round(h * 0.13), FACE, 700, 1), color: '#FFD27A', align: 'center', track: '1px' });
      if (second) text(pen, second, w / 2, h * 0.68, { font: fitFont(pen, second, w * 0.86, Math.round(h * 0.13), FACE, 700, 1), color: '#FFD27A', align: 'center', track: '1px' });
    }
  };
}

///////////////
// Building
///////////////

// The rooms' shell: deck, ceiling with its lit panels, the outer walls and the two partitions,
// each with its doorway, and the lower band of darker blue that runs round them.
function shell(room) {
  const heap = pile(room);
  const deck = std('#FFFFFF', { rough: 0.85 });
  deck.map = tiled(128, tiles, (OFFICE[1] - WARD[0]) / 1.5, DEEP / 1.5);
  const wall = std('#A9BDC9', { rough: 0.9 });
  const dado = std('#4F6D86', { rough: 0.8 });
  const trim = std('#2F3D4A', { rough: 0.7 });
  const roof = basic('#FFFFFF');
  roof.map = tiled(64, ceiling, (OFFICE[1] - WARD[0]) / 1.2, DEEP / 1.2);
  const span = OFFICE[1] - WARD[0];
  const mid = (OFFICE[1] + WARD[0]) / 2;
  box(room, span, 0.1, DEEP, deck, mid, -0.05, 0, false);
  heap.put(roof, new THREE.PlaneGeometry(span, DEEP), [mid, TALL, 0], [Math.PI / 2, 0, 0]);
  // Lit panels let into the ceiling, two in each room, in dark frames.
  const panel = basic('#F4F8FA');
  for (const [u0, u1] of [WARD, EXAM, OFFICE]) {
    for (const v of [-1.6, 1.4]) {
      const u = (u0 + u1) / 2;
      const wide = Math.min(2.2, u1 - u0 - 1.4);
      heap.box(trim, wide + 0.12, 0.02, 1.02, [u, TALL - 0.01, v]);
      heap.box(panel, wide, 0.02, 0.9, [u, TALL - 0.02, v]);
    }
  }
  const skin = 0.16;
  const run = (u0, u1, v, h = TALL, y = 0) => heap.box(wall, u1 - u0, h, skin, [(u0 + u1) / 2, y + h / 2, v]);
  const cross = (v0, v1, u, h = TALL, y = 0) => heap.box(wall, skin, h, v1 - v0, [u, y + h / 2, (v0 + v1) / 2]);
  // The outer wall, the end walls and the corridor wall with the doors from the corridor.
  run(WARD[0], OFFICE[1], V[1] + skin / 2);
  cross(V[0], V[1], WARD[0] - skin / 2);
  cross(V[0], V[1], OFFICE[1] + skin / 2);
  for (const face of [-0.1, 0.1]) {
    heap.box(wall, -DOOR.wide / 2 - WARD[0], TALL, 0.06, [(WARD[0] - DOOR.wide / 2) / 2, TALL / 2, V[0] + face]);
    heap.box(wall, OFFICE[1] - DOOR.wide / 2, TALL, 0.06, [(OFFICE[1] + DOOR.wide / 2) / 2, TALL / 2, V[0] + face]);
    heap.box(wall, DOOR.wide, TALL - DOOR.high, 0.06, [0, (TALL + DOOR.high) / 2, V[0] + face]);
  }
  // The partitions, each with its doors near the corridor side.
  for (const u of [EXAM[0], EXAM[1]]) {
    const d0 = INNER.v - INNER.wide / 2;
    const d1 = INNER.v + INNER.wide / 2;
    for (const face of [-0.08, 0.08]) {
      heap.box(wall, 0.06, TALL, d0 - V[0], [u + face, TALL / 2, (V[0] + d0) / 2]);
      heap.box(wall, 0.06, TALL, V[1] - d1, [u + face, TALL / 2, (d1 + V[1]) / 2]);
      heap.box(wall, 0.06, TALL - INNER.high, INNER.wide, [u + face, (TALL + INNER.high) / 2, INNER.v]);
    }
    for (const s of [-1, 1]) heap.box(trim, 0.24, INNER.high, 0.06, [u, INNER.high / 2, INNER.v + s * (INNER.wide / 2 - 0.03)]);
    heap.box(trim, 0.24, 0.08, INNER.wide, [u, INNER.high - 0.04, INNER.v]);
  }
  for (const s of [-1, 1]) heap.box(trim, 0.06, DOOR.high, 0.26, [s * (DOOR.wide / 2 - 0.03), DOOR.high / 2, V[0]]);
  heap.box(trim, DOOR.wide, 0.08, 0.26, [0, DOOR.high - 0.04, V[0]]);
  // The dark band low round the walls, and the line of trim over it.
  const low = 0.9;
  heap.box(dado, span, low, 0.03, [mid, low / 2, V[1] - 0.015]);
  for (const [u0, u1] of [[WARD[0], -DOOR.wide / 2 - 0.1], [DOOR.wide / 2 + 0.1, OFFICE[1]]]) heap.box(dado, u1 - u0, low, 0.03, [(u0 + u1) / 2, low / 2, V[0] + 0.145]);
  for (const u of [WARD[0] + 0.015, OFFICE[1] - 0.015]) heap.box(dado, 0.03, low, DEEP, [u, low / 2, 0]);
  heap.box(trim, span, 0.05, 0.05, [mid, low, V[1] - 0.03]);
  heap.done();
}

// The sliding doors: the pair from the corridor and one pair at each partition. Each leaf is
// kept with the way it slides open.
function doors(room, own) {
  const blue = std('#6F8FAE', { rough: 0.55 });
  const pale = std('#8EA8BE', { rough: 0.55 });
  own.doors = [];
  const pair = (at, open, wide, high, material, across) => {
    const leaves = [-1, 1].map((s) => {
      const leaf = across
        ? box(room, wide / 2, high, 0.05, material, at[0] + s * (wide / 4), high / 2, at[1], false)
        : box(room, 0.05, high, wide / 2, material, at[0], high / 2, at[1] + s * (wide / 4), false);
      leaf.userData.home = across ? leaf.position.x : leaf.position.z;
      leaf.userData.side = s;
      return leaf;
    });
    own.doors.push({ leaves, across, wide, centre: point(at[0], Y, at[1]), open: 0, ...open });
  };
  pair([0, V[0]], {}, DOOR.wide, DOOR.high, blue, true);
  pair([EXAM[0], INNER.v], {}, INNER.wide, INNER.high, pale, false);
  pair([EXAM[1], INNER.v], {}, INNER.wide, INNER.high, pale, false);
}

// The examination room: the table on its pedestal, the surgical frame swung up beside its head,
// the lamp over it, and the cabinets with their counter along the outer wall.
function examination(room, own) {
  const heap = pile(room);
  const white = std('#E3E7E9', { rough: 0.6 });
  const grey = std('#8A949B', { rough: 0.5, metal: 0.3 });
  const pad = std('#5E7FA6', { rough: 0.8 });
  const dark = std('#2C343B', { rough: 0.6 });
  const steel = std('#B9C1C6', { rough: 0.3, metal: 0.7 });
  heap.box(grey, 0.5, 0.75, 1.3, [0, 0.375, 1.25]);
  heap.box(white, 0.86, 0.12, 2.1, [0, 0.8, 1.25]);
  heap.box(pad, 0.8, 0.08, 2.0, [0, 0.9, 1.25]);
  // The surgical frame: a curved shell over the middle of the table, on rails along its sides, that
  // is drawn back along them toward the table's foot and closed again over the patient.
  for (const s of [-1, 1]) heap.box(grey, 0.06, 0.06, 1.9, [s * 0.44, 1.0, 1.25]);
  const frame = new THREE.Group();
  frame.position.set(0, 0, FRAME.shut);
  room.add(frame);
  const hood = std('#E9EDEF', { rough: 0.5, side: THREE.DoubleSide });
  const shell = pile(frame);
  shell.put(hood, new THREE.CylinderGeometry(0.42, 0.42, 0.95, 18, 1, true, Math.PI / 2, Math.PI), [0, 1.12, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) shell.box(grey, 0.05, 0.22, 0.05, [s * 0.44, 1.02, 0]);
  shell.box(grey, 0.92, 0.04, 0.06, [0, 1.56, 0]);
  // Its lamps along the crown, lit while it is closed over the table.
  const frameLamps = basic('#6DD3E8');
  for (const k of [-0.3, 0, 0.3]) shell.box(frameLamps, 0.1, 0.02, 0.04, [0, 1.585, k]);
  shell.done();
  own.frame = frame;
  own.frameLamps = frameLamps;
  hitBox(frame, 'sickbay-frame', 0.95, 0.6, 0.95, 0, 1.25, 0);
  hitBox(room, 'sickbay-table', 0.8, 0.3, 0.6, 0, 1.05, 2.0);
  // The lamp.
  heap.cyl(grey, 0.04, 0.04, 0.5, [0, TALL - 0.25, 1.25], [0, 0, 0], 6);
  heap.cyl(white, 0.45, 0.6, 0.18, [0, TALL - 0.55, 1.25], [0, 0, 0], 20);
  // The cabinets: a counter on lower cupboards, and cupboards on the wall over it.
  const span = EXAM[1] - EXAM[0] - 0.4;
  heap.box(white, span, 0.88, 0.55, [0, 0.44, V[1] - 0.3]);
  heap.box(dark, span + 0.04, 0.05, 0.6, [0, 0.9, V[1] - 0.3]);
  heap.box(std('#4F6D86', { rough: 0.8 }), span - 0.1, 0.7, 0.01, [0, 0.45, V[1] - 0.58]);
  // Over the counter, the glassware: a lit panel let into the wall, three glass shelves across it,
  // and flasks, beakers and bottles on them, in a steel frame.
  const lit = basic('#DDEFF5');
  heap.box(lit, span - 0.2, 1.0, 0.02, [0, 1.75, V[1] - 0.03]);
  for (const s of [-1, 1]) heap.box(steel, 0.05, 1.08, 0.3, [s * (span / 2 - 0.08), 1.75, V[1] - 0.16]);
  heap.box(steel, span - 0.1, 0.05, 0.3, [0, 2.3, V[1] - 0.16]);
  const shelfGlass = std('#CFE6EE', { rough: 0.1, opacity: 0.5, transparent: true });
  for (const h of [1.33, 1.66, 1.99]) heap.box(shelfGlass, span - 0.22, 0.02, 0.26, [0, h, V[1] - 0.16]);
  heap.done();
  const glassware = [std('#3E9C7A', { rough: 0.15, emissive: '#1E5A44', ei: 0.4 }), std('#C2603A', { rough: 0.15, emissive: '#6A2A14', ei: 0.4 }), std('#5C7FD0', { rough: 0.15, emissive: '#22386E', ei: 0.4 }), std('#E7EEF2', { rough: 0.1, emissive: '#7A8A92', ei: 0.3 })];
  const jars = pile(room);
  for (let i = 0; i < 27; i += 1) {
    const row = i % 3;
    const x = -span / 2 + 0.25 + (Math.floor(i / 3) / 9) * (span - 0.5) + hash(i + 3) * 0.1;
    const kind = Math.floor(hash(i + 11) * 3);
    const tall = 0.1 + hash(i + 21) * 0.14;
    const glass = glassware[Math.floor(hash(i + 31) * glassware.length)];
    const base = 1.34 + row * 0.33;
    if (kind === 0) jars.cyl(glass, 0.025, 0.06, tall, [x, base + tall / 2, V[1] - 0.16], [0, 0, 0], 10);
    else if (kind === 1) jars.cyl(glass, 0.04, 0.04, tall * 0.8, [x, base + tall * 0.4, V[1] - 0.16], [0, 0, 0], 10);
    else {
      jars.cyl(glass, 0.035, 0.035, tall * 0.7, [x, base + tall * 0.35, V[1] - 0.16], [0, 0, 0], 8);
      jars.cyl(glass, 0.012, 0.012, tall * 0.4, [x, base + tall * 0.9, V[1] - 0.16], [0, 0, 0], 6);
    }
  }
  jars.done();
  // On the counter: a tray of instruments and the hand scanner.
  box(room, 0.5, 0.03, 0.32, steel, -1.0, 0.94, V[1] - 0.32, false);
  for (let i = 0; i < 4; i += 1) box(room, 0.03, 0.02, 0.24, steel, -1.18 + i * 0.12, 0.965, V[1] - 0.32, false);
  box(room, 0.16, 0.1, 0.24, dark, 0.9, 0.98, V[1] - 0.32, false);
  const face = cyl(room, 0.42, 0.42, 0.02, basic('#FFF6E6'), 0, TALL - 0.65, 1.25, 20, false);
  face.name = 'sickbay-lamp';
  const lamp = glow(room, '#FFF4DE', 0.9, 0, TALL - 0.7, 1.25, 0.6);
  own.lamp = lamp;
  sign(room, 1.6, 0.24, placard('SICKBAY'), { x: 0, y: DOOR.high + 0.32, z: V[0] - 0.14, ry: Math.PI, ppm: 300 });
  // On the side walls: a diagnostic board over the table's head, which scans, and a tall cabinet.
  own.scanner = board(room, 1.1, 0.75, viewer, { x: EXAM[1] - 0.12, y: 1.75, z: 1.6, ry: -Math.PI / 2, ppm: 220 });
  own.scanner.name = 'sickbay-scanner';
  // The hypospray on the counter: a silver barrel, its nozzle and the vial behind it.
  const hypo = findable(room, 'find:sickbay-hypospray', [0.35, 0.925, V[1] - 0.34], [0.24, 0.12, 0.16], Math.PI / 2);
  const silver = std('#C9D0D6', { rough: 0.25, metal: 0.8 });
  cyl(hypo, 0.022, 0.022, 0.14, silver, 0, 0.03, 0, 10, false).rotation.z = Math.PI / 2;
  cyl(hypo, 0.01, 0.016, 0.04, silver, -0.09, 0.03, 0, 8, false).rotation.z = Math.PI / 2;
  cyl(hypo, 0.016, 0.016, 0.05, std('#4FA8D8', { rough: 0.2, emissive: '#1E4A66', ei: 0.4 }), 0.095, 0.03, 0, 8, false).rotation.z = Math.PI / 2;
  own.hiss = box(hypo, 0.012, 0.012, 0.012, basic('#E8F6FF'), -0.115, 0.03, 0, false);
  own.hiss.visible = false;
  const tall = pile(room);
  tall.box(white, 0.4, 2.0, 1.2, [EXAM[0] + 0.32, 1.0, 1.6]);
  tall.done();
  const door = std('#FFFFFF', { rough: 0.6 });
  door.map = tiled(256, cabinet, 1, 1);
  const leaf = pile(room);
  leaf.put(door, new THREE.PlaneGeometry(1.2, 1.9), [EXAM[0] + 0.525, 1.0, 1.6], [0, Math.PI / 2, 0]);
  leaf.done();
  // The intercoms by the doors: a small box with its grille and its key.
  const box2 = std('#3A434B', { rough: 0.6 });
  for (const [u, v, turn] of [[0.95, V[0] + 0.17, 0], [EXAM[0] + 0.14, INNER.v + 1.0, Math.PI / 2], [EXAM[1] - 0.14, INNER.v + 1.0, -Math.PI / 2]]) {
    const unit = new THREE.Group();
    unit.position.set(u, 1.45, v);
    unit.rotation.y = turn;
    room.add(unit);
    box(unit, 0.2, 0.26, 0.05, box2, 0, 0, 0, false);
    sign(unit, 0.14, 0.12, keys(5, 3, 4, '#151A1F'), { y: 0.04, z: 0.027, ppm: 300 });
    box(unit, 0.05, 0.04, 0.02, basic('#E8402E'), 0, -0.08, 0.03, false);
  }
}

// A small triangle, pointing in +x, for the pointers on the readouts' scales.
const TRIANGLE = (() => {
  const arrow = new THREE.Shape();
  arrow.moveTo(0.06, 0);
  arrow.lineTo(0, 0.03);
  arrow.lineTo(0, -0.03);
  arrow.lineTo(0.06, 0);
  return new THREE.ShapeGeometry(arrow);
})();

// The ward: four biobeds with their heads to the outer wall, a readout over each, and a cabinet
// on the end wall.
function ward(room, own) {
  const heap = pile(room);
  const frame = std('#C9CED2', { rough: 0.55 });
  const pad = std('#2C3036', { rough: 0.85 });
  const pillow = std('#D6DADC', { rough: 0.9 });
  const base = std('#56616A', { rough: 0.6 });
  const dark = std('#24292E', { rough: 0.6 });
  const blankets = BLANKETS.map((color) => std(color, { rough: 0.95 }));
  const folds = BLANKETS.map((color) => std(new THREE.Color(color).lerp(new THREE.Color('#FFFFFF'), 0.25), { rough: 0.95 }));
  own.beds = [];
  BEDS.forEach((u, i) => {
    const v = V[1] - 1.12;
    heap.box(base, 0.42, 0.55, 1.2, [u, 0.275, v]);
    heap.box(frame, 0.92, 0.14, 2.06, [u, 0.62, v]);
    heap.box(pad, 0.76, 0.12, 1.96, [u, 0.75, v]);
    for (const s of [-1, 1]) heap.cyl(pad, 0.06, 0.06, 1.96, [u + s * 0.38, 0.75, v], [Math.PI / 2, 0, 0], 10);
    heap.box(base, 0.6, 0.06, 0.06, [u, 0.42, v - 0.64]);
    heap.box(pillow, 0.7, 0.08, 0.36, [u, 0.83, V[1] - 0.36]);
    // The blanket over the foot of the bed, hanging down its sides, its top turned down in a paler
    // band.
    const foot = V[1] - 2.13;
    const fold = V[1] - 0.82;
    heap.box(blankets[i], 0.97, 0.04, fold - foot + 0.04, [u, 0.83, (foot + fold) / 2 - 0.02]);
    for (const s of [-1, 1]) heap.box(blankets[i], 0.02, 0.26, fold - foot + 0.04, [u + s * 0.475, 0.71, (foot + fold) / 2 - 0.02]);
    heap.box(blankets[i], 0.97, 0.26, 0.02, [u, 0.71, foot - 0.05]);
    heap.box(folds[i], 0.99, 0.05, 0.16, [u, 0.85, fold - 0.06]);
    heap.box(frame, 0.96, 0.62, 0.06, [u, 0.9, V[1] - 0.06]);
    // The readout over the bed: its frame, its face, its bars and its pointer.
    const y = PANEL.y;
    heap.box(dark, PANEL.w + 0.12, PANEL.h + 0.12, 0.06, [u, y, V[1] - 0.03]);
    const face = board(room, PANEL.w, PANEL.h, readout(null, '', `BED ${i + 1}`), { x: u, y, z: V[1] - 0.065, ry: Math.PI, ppm: 340 });
    face.name = `sickbay-readout-${i + 1}`;
    const bars = [];
    const tint = basic(HUE.idle);
    const marks = [];
    for (let k = 0; k < BARS; k += 1) {
      const g = new THREE.BoxGeometry(PANEL.w * 0.07, 1, 0.01);
      g.translate(0, 0.5, 0);
      const bar = new THREE.Mesh(g, tint);
      bar.position.set(u + (0.5 - (0.095 + k * 0.105)) * PANEL.w, y + (0.5 - 0.82) * PANEL.h, V[1] - 0.075);
      bar.scale.y = 0.001;
      room.add(bar);
      bars.push(bar);
      // The triangle that points at the bar's reading on its scale.
      const mark = new THREE.Mesh(TRIANGLE, basic('#FFFFFF', { side: THREE.DoubleSide }));
      mark.position.set(u + (0.5 - (0.095 + k * 0.105) - 0.05) * PANEL.w, bar.position.y, V[1] - 0.078);
      mark.scale.setScalar(0.5);
      room.add(mark);
      marks.push(mark);
    }
    // The pulse lamps along the top of the frame.
    const pulse = [0, 1, 2].map((k) => box(room, 0.07, 0.035, 0.02, basic('#3A1410'), u - 0.12 + k * 0.12, y + PANEL.h / 2 + 0.035, V[1] - 0.07, false));
    // The bed, to lie on.
    hitBox(room, `sickbay-bed-${i + 1}-lie`, 0.8, 0.4, 1.9, u, 0.8, v);
    const arrow = new THREE.Shape();
    arrow.moveTo(0, 0);
    arrow.lineTo(0.06, 0.03);
    arrow.lineTo(0.06, -0.03);
    arrow.lineTo(0, 0);
    const pointer = new THREE.Mesh(new THREE.ShapeGeometry(arrow), basic('#FFFFFF', { side: THREE.DoubleSide }));
    pointer.position.set(u + (0.5 - 0.697) * PANEL.w, y + (0.5 - 0.82) * PANEL.h, V[1] - 0.075);
    room.add(pointer);
    own.beds.push({ face, bars, marks, pulse, tint, pointer, foot: y + (0.5 - 0.82) * PANEL.h, span: 0.52 * PANEL.h, level: 0, aim: 0, entry: null });
  });
  // The pools of coloured light on the wall behind the beds, over the paint and under the readouts.
  sign(room, WARD[1] - WARD[0], TALL - 0.92, pools, { x: (WARD[0] + WARD[1]) / 2, y: 0.92 + (TALL - 0.92) / 2, z: V[1] - 0.012, ry: Math.PI, ppm: 40, transparent: true });
  // The cabinet on the end wall, and the readings board over it: the ward's monitor, rows of lit
  // keys either side of a sweep that runs while any bed has a session.
  heap.box(frame, 0.5, 1.9, 2.2, [WARD[0] + 0.26, 0.95, -0.5]);
  heap.box(dark, 0.06, 0.62, 2.12, [WARD[0] + 0.03, 2.35, -0.5]);
  heap.done();
  sign(room, 2.0, 0.5, keys(17, 4, 16, '#0A0C0F'), { x: WARD[0] + 0.065, y: 2.35, z: -0.5, ry: Math.PI / 2, ppm: 200 });
  const sweep = box(room, 0.01, 0.46, 0.03, basic('#7CFFA8'), WARD[0] + 0.07, 2.35, -0.5, false);
  own.sweep = sweep;
  const front = std('#FFFFFF', { rough: 0.6 });
  front.map = tiled(256, cabinet, 1.6, 1);
  const p = pile(room);
  p.put(front, new THREE.PlaneGeometry(2.2, 1.8), [WARD[0] + 0.515, 0.95, -0.5], [0, Math.PI / 2, 0]);
  p.done();
}

// The doctor's office: the desk with its viewer, his chair behind it and one before it, the
// shelves on the wall behind him with their bottles, and a picture on the end wall.
function office(room, own) {
  const heap = pile(room);
  const top = std('#3A4149', { rough: 0.35, metal: 0.2 });
  const side = std('#7B8892', { rough: 0.6 });
  const seat = std('#8E3B2E', { rough: 0.8 });
  const shelf = std('#C9CED2', { rough: 0.6 });
  const u = 4.6;
  heap.box(top, 2.2, 0.06, 0.95, [u, 0.76, 0.95]);
  for (const s of [-1, 1]) heap.box(side, 0.08, 0.73, 0.85, [u + s * 1.0, 0.365, 0.95]);
  heap.box(side, 1.9, 0.5, 0.05, [u, 0.45, 1.35]);
  // The chair for whoever comes to see him, and the doctor's own, which can be sat in.
  const chair = new THREE.Group();
  chair.name = 'sickbay-chair';
  chair.position.set(u, 0, 2.0);
  room.add(chair);
  for (const [group, v, back] of [[room, -0.25, -0.26], [chair, 0, 0.26]]) {
    const x = group === room ? u : 0;
    const sit = pile(group);
    sit.cyl(side, 0.04, 0.2, 0.42, [x, 0.21, v], [0, 0, 0], 8);
    sit.box(seat, 0.55, 0.1, 0.52, [x, 0.46, v]);
    sit.box(seat, 0.55, 0.6, 0.08, [x, 0.8, v + back]);
    sit.done();
  }
  // Shelves on the outer wall, with bottles and jars along them.
  for (const y of [1.0, 1.45, 1.9]) heap.box(shelf, 3.4, 0.04, 0.32, [u, y, V[1] - 0.18]);
  heap.done();
  const steel = std('#B9C1C6', { rough: 0.3, metal: 0.7 });
  const glass = [std('#3E7C5A', { rough: 0.2, opacity: 0.85 }), std('#8A4A2A', { rough: 0.2, opacity: 0.85 }), std('#5C6FA0', { rough: 0.2, opacity: 0.85 })];
  const jars = pile(room);
  for (let i = 0; i < 18; i += 1) {
    const row = i % 3;
    const x = u - 1.5 + (i / 18) * 3.1 + hash(i) * 0.08;
    const h = 0.14 + hash(i + 40) * 0.16;
    jars.cyl(glass[Math.floor(hash(i + 7) * 3)], 0.04, 0.05, h, [x, 1.02 + row * 0.45 + h / 2, V[1] - 0.18], [0, 0, 0], 8);
  }
  jars.done();
  // The viewer on the desk, which shows every session.
  const screen = new THREE.Group();
  screen.name = 'sickbay-viewer';
  screen.position.set(u - 0.65, 0.99, 1.15);
  screen.rotation.x = -0.2;
  room.add(screen);
  box(screen, 0.46, 0.34, 0.08, top, 0, 0, 0, false);
  own.desk = board(screen, 0.4, 0.28, deskSessions([], false), { z: 0.045, ppm: 600 });
  // His things: a lamp on the desk, his bag, a model of a molecule, a plant, and his diploma.
  const brass = std('#B08A3C', { rough: 0.35, metal: 0.7 });
  const things = pile(room);
  things.cyl(brass, 0.08, 0.1, 0.03, [u + 0.75, 0.805, 1.2], [0, 0, 0], 12);
  things.cyl(brass, 0.012, 0.012, 0.36, [u + 0.75, 0.98, 1.2], [0, 0, 0], 6);
  things.cyl(std('#2E5A3A', { rough: 0.6 }), 0.13, 0.07, 0.12, [u + 0.75, 1.16, 1.15], [0.4, 0, 0], 12);
  things.box(std('#3A2A1E', { rough: 0.8 }), 0.42, 0.24, 0.2, [u + 0.25, 0.91, 0.75]);
  things.box(brass, 0.3, 0.02, 0.02, [u + 0.25, 1.04, 0.75]);
  for (let i = 0; i < 7; i += 1) things.cyl(i % 2 ? steel : brass, 0.03, 0.03, 0.06, [u - 0.1 + Math.cos(i * 0.9) * 0.08, 0.86 + i * 0.05, 1.2 + Math.sin(i * 0.9) * 0.08], [0, 0, 0], 8);
  things.cyl(std('#6A4A2E', { rough: 0.8 }), 0.16, 0.12, 0.34, [OFFICE[1] - 0.35, 0.17, V[1] - 0.45], [0, 0, 0], 12);
  for (let i = 0; i < 6; i += 1) things.box(std('#3E7C4A', { rough: 0.8 }), 0.05, 0.5, 0.18, [OFFICE[1] - 0.35, 0.55, V[1] - 0.45], [0.35 * Math.cos(i), (i / 6) * Math.PI, 0.35 * Math.sin(i)]);
  things.box(brass, 0.56, 0.42, 0.03, [OFFICE[0] + 0.12, 1.75, 0.9], [0, Math.PI / 2, 0]);
  things.done();
  sign(room, 0.48, 0.34, placard('MEDICAL DEGREE', '#3A2A1E', '#EDE3C8'), { x: OFFICE[0] + 0.14, y: 1.75, z: 0.9, ry: Math.PI / 2, ppm: 300 });
  // Over the door to the examination room, his name plate; on the end wall, a chart.
  sign(room, 0.9, 0.16, placard("DOCTOR'S OFFICE"), { x: OFFICE[0] - 0.14, y: INNER.high + 0.3, z: INNER.v, ry: -Math.PI / 2, ppm: 320 });
  sign(room, 1.2, 0.9, viewer, { x: OFFICE[1] - 0.02, y: 1.7, z: 0.6, ry: -Math.PI / 2, ppm: 200 });
}

// Until the corridor is built: a lift panel on the transporter room's wall that brings the owner
// here, and one beside these doors that takes them back.
function standIn(zones, room) {
  const plate = std('#2C3238', { rough: 0.6 });
  const lamp = basic('#6FB0E8');
  const call = box(zones.transporter, 0.06, 0.5, 0.36, plate, STAND_IN.call[0], STAND_IN.call[1], STAND_IN.call[2], false);
  call.name = 'sickbay-standin-call';
  box(call, 0.02, 0.16, 0.16, lamp, -0.04, 0.08, 0, false);
  const back = box(room, 0.36, 0.5, 0.06, plate, -DOOR.wide / 2 - 0.55, 1.3, V[0] + 0.16, false);
  back.name = 'sickbay-standin-back';
  box(back, 0.16, 0.16, 0.02, lamp, 0, 0.08, 0.04, false);
}

export function build({ zones }) {
  const zone = zones.sickbay;
  const room = new THREE.Group();
  room.position.set(C[0], Y, C[1]);
  room.rotation.y = BEARING;
  zone.add(room);
  const own = { key: null, last: null };
  shell(room);
  doors(room, own);
  examination(room, own);
  ward(room, own);
  office(room, own);
  if (ALONE) standIn(zones, room);
  const lamps = [WARD, EXAM, OFFICE].map(([u0, u1]) => {
    const lamp = new THREE.PointLight('#F4F1EA', 12, 9, 1.4);
    lamp.position.set((u0 + u1) / 2, TALL - 0.4, -0.5);
    room.add(lamp);
    return lamp;
  });
  own.alert = alarm(lamps);
  alertPanel(room, own.alert, 0.9, 0.08, 0, DOOR.high + 0.6, V[0] + 0.12);
  alertPanel(room, own.alert, 0.6, 0.08, WARD[1] - 0.12, INNER.high + 0.3, INNER.v, Math.PI / 2);
  zone.add(new THREE.HemisphereLight('#DCE8F0', '#4A4640', 0.9));
  return own;
}

///////////////
// Controls
///////////////

const seat = point(4.6, Y + 1.15, 2.0);
const across = point(4.6, Y + 1.3, -3.6);

export const controls = [
  ...[1, 2, 3, 4].map((n) => ({
    id: `sickbay-bed-${n}`,
    part: `sickbay-readout-${n}`,
    kind: 'screen',
    act: 'sessions',
    label: `Biobed ${n}: every session`,
    seconds: 0.4,
  })),
  ...[1, 2, 3, 4].map((n) => {
    const u = BEDS[n - 1];
    const v = V[1] - 0.42;
    return {
      id: `sickbay-bed-${n}-lie`,
      part: `sickbay-bed-${n}-lie`,
      kind: 'seat',
      act: 'sit',
      label: `Biobed ${n}: lie down`,
      seat: { eye: point(u, Y + 1.0, v), look: point(u, Y + 2.2, V[1] - 3.2), stand: point(u, Y, V[1] - 2.7) },
    };
  }),
  { id: 'sickbay-viewer', part: 'sickbay-viewer', kind: 'screen', act: 'sessions', label: "Doctor's viewer: every session", seconds: 0.4 },
  {
    id: 'sickbay-frame',
    part: 'sickbay-frame',
    kind: 'lever',
    label: 'Surgical frame: draw it back, or close it over the table',
    seconds: 1.4,
    move: (p, own, state) => {
      if (!own?.frame) return;
      const back = state?.on ? ease(p) : 1 - ease(p);
      own.frame.position.z = FRAME.shut + (FRAME.back - FRAME.shut) * back;
      own.frameLamps.color.set(back < 0.05 ? '#6DD3E8' : '#24343A');
    },
  },
  {
    id: 'sickbay-table',
    part: 'sickbay-table',
    kind: 'seat',
    act: 'sit',
    label: 'Examination table: lie down',
    seat: { eye: point(0, Y + 1.25, 2.1), look: point(0, Y + 2.5, 0.1), stand: point(1.3, Y, 1.25) },
  },
  {
    id: 'sickbay-scan',
    part: 'sickbay-scanner',
    kind: 'screen',
    label: 'Medical viewer: scan',
    seconds: 2.6,
    move: (p, own) => {
      own?.scanner?.userData.redraw((pen, w, h) => viewer(pen, w, h, p < 1 ? p : -1));
    },
  },
  {
    id: 'sickbay-hypospray',
    part: 'find:sickbay-hypospray',
    kind: 'find',
    label: 'Hypospray: a quick hiss, and it is done',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.hiss) return;
      own.hiss.visible = p > 0.15 && p < 0.65;
      own.hiss.scale.setScalar(1 + 5 * p);
      if (p >= 1) found('hypospray');
    },
  },
  { id: 'sickbay-chair', part: 'sickbay-chair', kind: 'seat', act: 'sit', label: "Doctor's chair: sit", seat: { eye: seat, look: across, stand: point(OFFICE[0] + 0.9, Y, 2.2) } },
  ...(ALONE ? [
    {
      id: 'sickbay-standin-in',
      part: 'sickbay-standin-call',
      kind: 'panel',
      act: 'go',
      label: 'Lift to sickbay (until the corridor is built)',
      to: { at: SPAWN, facing: IN, seconds: 1.4, how: 'dip' },
    },
    {
      id: 'sickbay-standin-out',
      part: 'sickbay-standin-back',
      kind: 'panel',
      act: 'go',
      label: 'Lift to the transporter room (until the corridor is built)',
      to: { at: STAND_IN.back, facing: Math.PI, seconds: 1.4, how: 'dip' },
    },
  ] : []),
];

///////////////
// Every frame
///////////////

const ease = (p) => p * p * (3 - 2 * p);

// The sessions on the beds, most urgent first, each with its number in the page's list.
const ranked = (sessions) => sessions.map((entry, i) => ({ ...entry, n: i + 1 })).sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || a.n - b.n);

// How high each bar stands, 0 to 1, for a session in this state at time t: working sessions'
// bars rise and fall, one needing the owner holds them high and throbbing, a finished one holds
// them level, one standing by lets them settle low, and an unsure one leaves them low. Whatever
// the state, each bar wanders a little about its reading, as a live instrument's does.
function levels(status, t, i) {
  const wander = 0.035 * Math.sin(t * 0.9 + i * 1.7) + 0.02 * Math.sin(t * 2.3 + i * 0.6);
  if (status === 'working') return 0.45 + 0.35 * Math.sin(t * 2.4 + i * 1.3) * Math.sin(t * 0.7 + i * 0.4);
  if (status === 'blocked') return 0.85 + 0.12 * Math.sin(t * 5 + i * 0.5);
  if (status === 'done') return 0.62 + wander;
  if (status === 'idle') return 0.18 + 0.05 * Math.sin(t * 0.8 + i) + wander;
  return 0.1 + wander;
}

// The readouts are drawn again only when the sessions change; the bars and the pointers move
// every frame. The sliding doors open as the owner comes to them.
export function idle(t, own, drive = {}) {
  if (!own?.beds) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const sessions = drive.sessions ?? [];
  const key = JSON.stringify([!!drive.empty, sessions.map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);
  if (key !== own.key) {
    own.key = key;
    const list = ranked(sessions);
    own.beds.forEach((bed, i) => {
      const entry = drive.empty ? null : list[i] ?? null;
      bed.entry = entry;
      const more = i === own.beds.length - 1 && list.length > own.beds.length ? ` · ${list.length - own.beds.length} MORE` : '';
      const tag = entry ? `BED ${i + 1} · SESSION ${entry.n}${more}` : `BED ${i + 1}`;
      const line = drive.empty ? 'No space yet: press Shift N' : !sessions.length && i === 0 ? 'NO SESSIONS IN THIS SPACE' : '';
      bed.face.userData.redraw(readout(entry, line, tag));
      bed.tint.color.set(entry ? HUE[entry.status] ?? HUE.unknown : '#2A3036');
      bed.aim = entry && Number.isFinite(entry.ctx) ? Math.max(0, Math.min(100, entry.ctx)) / 100 : 0;
    });
    own.desk?.userData.redraw(deskSessions(drive.empty ? [] : list, !!drive.empty));
  }
  own.beds.forEach((bed, n) => {
    const status = bed.entry?.status;
    bed.bars.forEach((bar, i) => {
      bar.scale.y = Math.max(0.001, (bed.entry ? Math.max(0.02, levels(status, t, i + n * 5)) : 0) * bed.span);
      bed.marks[i].position.y = bar.position.y + bar.scale.y;
      bed.marks[i].visible = !!bed.entry;
    });
    // The pulse: the lamps blink in turn, quick while it works, quicker and red while it needs the
    // owner, slow while it stands by.
    const rate = { working: 2.4, blocked: 4, done: 0.8, idle: 0.6, unknown: 0.3 }[status] ?? 0;
    const beat = bed.entry ? Math.floor(t * rate * 3) % 3 : -1;
    bed.pulse.forEach((lamp, k) => lamp.material.color.set(k === beat ? (status === 'blocked' ? '#FF3A24' : HUE[status] ?? HUE.unknown) : '#2A1A16'));
    bed.level += (bed.aim - bed.level) * Math.min(1, dt * 3);
    // The context pointer drifts a little about its reading, and shivers while the session works.
    const drift = 0.012 * Math.sin(t * 0.7 + n * 2.1) + 0.006 * Math.sin(t * 1.9 + n);
    const shiver = bed.entry && status === 'working' ? 0.008 * Math.sin(t * 9) : 0;
    bed.pointer.position.y = bed.foot + Math.max(0, Math.min(1, bed.level + drift)) * bed.span + shiver;
    bed.pointer.visible = !!bed.entry && Number.isFinite(bed.entry.ctx);
  });
  // The ward's monitor sweeps across while any bed holds a session.
  const watching = own.beds.some((bed) => bed.entry);
  own.sweep.visible = watching;
  if (watching) own.sweep.position.z = -1.45 + 1.9 * ((t * 0.35) % 1);
  // The doors.
  const feet = drive.feet;
  for (const door of own.doors) {
    const near = feet && Math.abs(feet.y - Y) < 1.5 && Math.hypot(feet.x - door.centre[0], feet.z - door.centre[2]) < 2.4;
    const step = dt / 0.35;
    door.open += Math.max(-step, Math.min(step, (near ? 1 : 0) - door.open));
    for (const leaf of door.leaves) {
      const shift = leaf.userData.side * (door.wide / 2) * ease(door.open);
      if (door.across) leaf.position.x = leaf.userData.home + shift;
      else leaf.position.z = leaf.userData.home + shift;
    }
  }
  own.lamp.material.opacity = 0.55 + 0.05 * Math.sin(t * 0.5);
  flash(own.alert, t, !!drive.cloister);
}
