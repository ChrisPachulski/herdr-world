// The middeck down the starboard hull (plan.js, LAYOUT.middeck), fitted as a shuttle's middeck is
// (frames 36, 37, 24, 22): white walls of light panels with rows of blue hook-and-loop squares, a
// tread floor, red ducting along the ceiling, two cool ceiling lamps.
//
// Outboard: the wall of square locker doors, 11 columns of them in two banks of three rows, each
// door labelled MF-style by its column and row and most carrying a card of what it holds; two of
// them are food trays, navy boards with packets and bottles strapped on (frame 36). The round ports
// run down the flank in a band between the two banks (LAYOUT.ports, matching the hull's cut; each
// pane is a window onto the outside). Aft of the lockers stand the blue avionics boxes with their
// keypads and red display (frame 36), and across the aft outboard corner the galley: two oven doors
// and pantry drawers under a steel counter, the water dispenser on the wall over it, and the food
// trays in the cabinet above.
//
// Inboard: the door through the inner wall to the ramp bay, the fire extinguisher beside it, the
// gold ladder rails with stowage bags strapped between them, the mesh stowage rack (frame 37), a
// switch panel and handrails. On the aft bulkhead beside the galley, the cable patch panel with its
// cables looped down.
//
// Forward: the round airlock hatch in the bulkhead (frame 24), its hub and handle, eight radial
// ribs, its yellow pressure gauge and yellow latch circle, the number 2 beside it, the red duct
// coming down beside it, the white cable run over it, grab rails either side. Worked
// (middeck-airlock), it swings open into the airlock: a shallow chamber, never walked, with the
// inner face of the side hatch (LAYOUT.sideHatch, built outside by the hull) on its outboard wall.
//
// The lamps are kept in parts.lamps; another part may set `lit` false there to put them out.
//
// Everything is in the room's coordinates (plan.js), which are the hull's.
import { THREE, basic, fitFont, wrap } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, MAIN, CEIL, BRIDGE, hullInside } from './plan.js';
import { FACE, COLOURS, LAMPS, bin, quad, block, cube, rod, pipe, disc, mesh, hitBox, painted, surfaces, strip, fill, gate, hash, smooth, blink } from './kit.js';

export const AREAS = ALL.middeck;
export const DOORWAYS = WAYS.middeck;

const TAU = Math.PI * 2;
const UP = [0, 1, 0];

///////////////
// Measures
///////////////

const MD = LAYOUT.middeck;
const OUT = MD.x - hullInside(0);                    // the outboard wall's face
const INB = MD.x + hullInside(0);                    // the inboard wall's face
const WALL = -BRIDGE.inner;                          // the inner wall's bay side, where the door's jambs end
const AFT = MD.aft;
const FORE = MD.fore;
const DOOR = { z0: LAYOUT.doors.z - LAYOUT.doors.half, z1: LAYOUT.doors.z + LAYOUT.doors.half, top: MAIN + LAYOUT.doors.high };
// The lockers: their doors' faces, a little behind the wall's face, 11 columns down the wall in two
// banks of three rows, the ports' band between the banks (design.md section 6).
const LOCK = { x: LAYOUT.lockers2.x, z0: LAYOUT.lockers2.z[0], z1: LAYOUT.lockers2.z[1], cols: 11, rows: 3 };
const PITCH = 0.275;                                 // one row of doors, with its gap
const BANKS = [[MAIN + 0.04, MAIN + 0.04 + 3 * PITCH], [CEIL - 0.04 - 3 * PITCH, CEIL - 0.04]];
const PORT = { y: MAIN + 1.1, r: 0.18 };             // the round ports' middle and radius (design.md section 6; the hull cuts the same)
const AVIONICS = { z0: LOCK.z1 + 0.05, z1: FORE - 0.06, face: OUT + 0.05 };   // forward of the lockers: on their left, facing them (frame 36)
const GALLEY = { x1: LAYOUT.galley.at[0] + LAYOUT.galley.half[0] - 0.02, z0: AFT + 0.02, z1: LAYOUT.galley.at[1] + LAYOUT.galley.half[1], top: MAIN + 0.9 };
const RACK = { x: LAYOUT.rack.at[0] - 0.01, z0: LAYOUT.rack.at[1] - LAYOUT.rack.half[1], z1: LAYOUT.rack.at[1] + LAYOUT.rack.half[1], y0: MAIN + 0.25, y1: MAIN + 1.95 };
const LOCKA = LAYOUT.airlock;
const HATCH = { x: LOCKA.at[0], y: LOCKA.at[1], r: LOCKA.r - 0.02 };
const CHAMBER = { z1: FORE + 1.3, x0: MD.x - hullInside(FORE + 1.3) + 0.02, x1: INB - 0.05 };
const SIDE = { y: LAYOUT.sideHatch.at[1], z: LAYOUT.sideHatch.at[2], r: LAYOUT.sideHatch.r - 0.04 };
const OPEN = 1.62;                                   // how far the airlock hatch swings into the chamber
const POWER = 4.6;                                   // each ceiling lamp's light

///////////////
// The atlas: every face drawn on one canvas
///////////////

// The lockers' doors, the boxes' faces, the hatch's face and the placards, and a swatch of each
// plain colour, all on one canvas, so everything of the middeck that is not a shared surface draws
// in one call with one lit material.
const W = 2048;
const H = 1536;
const PAD = 4;
const REGIONS = [];
let shelf = { x: 0, y: 0, high: 0 };
function region(w, h, draw) {
  if (shelf.x + w > W) shelf = { x: 0, y: shelf.y + shelf.high + PAD, high: 0 };
  const made = { x: shelf.x, y: shelf.y, w, h, draw };
  shelf.x += w + PAD;
  shelf.high = Math.max(shelf.high, h);
  REGIONS.push(made);
  return made;
}

const rrect = (pen, x, y, w, h, r) => {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
};
const ring = (pen, x, y, r, colour, width) => {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.stroke();
};
const dot = (pen, x, y, r, colour) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
};
// Words fitted to `wide` pixels at no more than `size`, centred on [x, y].
function words(pen, string, x, y, wide, size, colour, weight = 700) {
  pen.font = fitFont(pen, string, wide, size, FACE, weight);
  pen.fillStyle = colour;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(string, x, y);
}
// A plate with a black tag of words on it.
function tag(pen, string, x, y, w, h, size) {
  rrect(pen, x - w / 2, y - h / 2, w, h, 3);
  pen.fillStyle = '#16181B';
  pen.fill();
  words(pen, string, x, y + 0.5, w - 8, size, '#FFFFFF');
}
// A placard: black words on white, in a thin black border.
const placard = (string, w = 256, h = 56) => region(w, h, (pen) => {
  pen.fillStyle = '#F1F1EC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 4;
  pen.strokeRect(4, 4, w - 8, h - 8);
  words(pen, string, w / 2, h / 2 + 1, w - 30, h * 0.56, '#1C1F22');
});

// Plain colours, sampled at a swatch's middle.
const TONES = {
  white: '#E9EAE4',
  cream: '#E2DFD3',
  blue: '#86A9CF',
  red: '#C42A20',
  brass: '#B8964A',
  black: '#1D1F22',
  grey: '#8E9399',
  galley: '#CDD0CB',
  beige: '#D6CBAE',
  yellow: '#E6C222',
  orange: '#D9792A',
  amber: '#D9A23A',
  keycap: '#DADDE0',
  rubber: '#2C2F33',
  white2: '#F3F3EF',
  tan: '#C9A56B',
};
const SW = Object.fromEntries(Object.entries(TONES).map(([name, colour]) => [name, region(12, 12, (pen, w, h) => {
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
})]));

// The locker doors (frames 36, 37): off-white faces with a hinge strip along the top, a black tag
// with the door's name, most with a card of what it holds, hook-and-loop squares, a latch, and the
// dark corner fittings of the frame they hang in. Two are food trays.
const CELL = [180, 108];
const COLUMN = [14, 19, 24, 28, 33, 38, 43, 48, 52, 57, 62];
const ROWNAME = ['A', 'C', 'E', 'G', 'K', 'M'];      // top row to bottom
const TRAYS = [[4, 2], [5, 2]];                      // [column, row] of the doors that are food trays
const CARDS = ['IFM TOOLS', 'CAMERA ACCESSORIES', 'FOOD WARMER', 'TV CLAMP ADAPTER', 'AIRLOCK STOWAGE BAG', 'MEDICAL KIT', 'SPARE FILTERS', 'CREW CLOTHING', 'HYGIENE KIT', 'LIGHTNING EXPERIMENT', 'BATTERIES', 'CABLES AND ADAPTERS', 'FLIGHT DATA FILE', 'SLEEP RESTRAINTS', 'GALLEY SPARES', 'EVA TOOLS', 'WATER BAGS', 'MENU A', 'MENU B', 'SNACKS', 'REFERENCE DATA', 'WIPES'];
const isTray = (c, r) => TRAYS.some(([tc, tr]) => tc === c && tr === r);
function drawDoor(pen, c, r, w, h) {
  const k = c * 7 + r * 13;
  pen.fillStyle = hash(k) < 0.5 ? '#E9E8E0' : '#EEEFEA';
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  shade.addColorStop(1, 'rgba(60, 58, 50, 0.12)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(40, 42, 44, 0.45)';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  // The hinge strip along the top, with its knuckles.
  pen.fillStyle = '#C3C4BC';
  pen.fillRect(10, 8, w - 20, 5);
  pen.fillStyle = '#9C9D96';
  for (const x of [18, w / 2 - 8, w - 34]) pen.fillRect(x, 6, 16, 9);
  // The black tag with the door's name.
  tag(pen, `MF${COLUMN[c]}${ROWNAME[r]}`, w / 2, 28, 68, 20, 15);
  // What it holds, on a white card.
  if (hash(k + 3) < 0.72) {
    const card = CARDS[Math.floor(hash(k + 5) * CARDS.length)];
    const [cx, cy, cw, ch] = [w * 0.16 + 30 * hash(k + 9), 46, 76, 40];
    pen.fillStyle = '#FBFBF8';
    pen.fillRect(cx, cy, cw, ch);
    pen.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    pen.lineWidth = 1;
    pen.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
    pen.font = `600 10px ${FACE}`;
    const lines = wrap(pen, card, cw - 10).slice(0, 2);
    lines.forEach((line, i) => words(pen, line, cx + cw / 2, cy + ch / 2 + (i - (lines.length - 1) / 2) * 12, cw - 8, 10.5, '#26292C', 600));
  }
  // Hook-and-loop squares: blue rows, or a beige pair.
  if (hash(k + 11) < 0.6) {
    pen.fillStyle = COLOURS.velcro;
    for (let i = 0; i < 3; i += 1) pen.fillRect(w - 52 + (i % 2) * 22, 48 + Math.floor(i / 2) * 22, 13, 13);
  } else {
    pen.fillStyle = '#B79A82';
    pen.fillRect(w - 44, 54, 16, 16);
    pen.fillStyle = '#CFC6B8';
    pen.fillRect(w - 44, 76, 16, 16);
  }
  // The latch, and the corner fittings of the frame.
  rrect(pen, w / 2 - 14, h - 16, 28, 8, 3);
  pen.fillStyle = '#8D9196';
  pen.fill();
  pen.fillStyle = '#5B5E61';
  for (const [x, y, dx, dy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + dx * 14, y);
    pen.lineTo(x, y + dy * 14);
    pen.fill();
  }
}
function drawTray(pen, w, h, k) {
  pen.fillStyle = '#B9B9B0';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E2A58';
  pen.fillRect(5, 5, w - 10, h - 10);
  pen.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  pen.lineWidth = 1;
  for (let x = 12; x < w - 8; x += 14) {
    pen.beginPath();
    pen.moveTo(x, 6);
    pen.lineTo(x, h - 6);
    pen.stroke();
  }
  // Elastic straps across, and white squares where packets are pressed on.
  pen.fillStyle = 'rgba(235, 235, 228, 0.85)';
  pen.fillRect(5, h * 0.36, w - 10, 3);
  pen.fillRect(5, h * 0.72, w - 10, 3);
  pen.fillStyle = '#F2F2EE';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.1 + i * 0.22) + 8 * hash(k + i), h * 0.5, 9, 9);
  pen.fillStyle = '#D23A26';
  pen.fillRect(w - 30, 12, 8, 8);
  pen.fillRect(14, h - 26, 8, 8);
}
const LOCKERS = region(CELL[0] * LOCK.cols, CELL[1] * 6, (pen) => {
  for (let c = 0; c < LOCK.cols; c += 1) {
    for (let r = 0; r < 6; r += 1) {
      pen.save();
      pen.translate(c * CELL[0], r * CELL[1]);
      if (isTray(c, r)) drawTray(pen, CELL[0], CELL[1], c * 5 + r);
      else drawDoor(pen, c, r, CELL[0], CELL[1]);
      pen.restore();
    }
  }
});

// The airlock hatch's face (frame 24): white, its plates fanning out from the hub, the yellow latch
// circle round the lower actuator with its arrow and words, a warning label, FWD at the top.
const HATCH_FACE = region(512, 512, (pen, w, h) => {
  const [cx, cy] = [w / 2, h / 2];
  pen.fillStyle = '#E4E4DC';
  pen.fillRect(0, 0, w, h);
  dot(pen, cx, cy, 250, '#EBEBE4');
  for (let i = 0; i < 16; i += 1) {
    const a0 = (i / 16) * TAU;
    const a1 = ((i + 1) / 16) * TAU;
    pen.fillStyle = i % 2 ? '#E3E3DA' : '#F0F0EA';
    pen.beginPath();
    pen.arc(cx, cy, 214, a0, a1);
    pen.arc(cx, cy, 64, a1, a0, true);
    pen.closePath();
    pen.fill();
    pen.strokeStyle = 'rgba(120, 120, 110, 0.5)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a0) * 66, cy + Math.sin(a0) * 66);
    pen.lineTo(cx + Math.cos(a0) * 212, cy + Math.sin(a0) * 212);
    pen.stroke();
  }
  ring(pen, cx, cy, 216, 'rgba(110, 110, 100, 0.6)', 3);
  ring(pen, cx, cy, 246, 'rgba(110, 110, 100, 0.5)', 4);
  for (let i = 0; i < 24; i += 1) dot(pen, cx + Math.cos((i / 24) * TAU) * 232, cy + Math.sin((i / 24) * TAU) * 232, 3.2, '#9A9C96');
  // The latch circle and its arrow, straight under the hub. Everything written sits in the middle of
  // a plate, between the ribs, which stand at 22.5 degrees and every 45 from there.
  ring(pen, cx, cy + 132, 50, '#E2B81C', 9);
  pen.fillStyle = '#E2B81C';
  pen.beginPath();
  pen.moveTo(cx - 62, cy + 128);
  pen.lineTo(cx - 38, cy + 128);
  pen.lineTo(cx - 50, cy + 146);
  pen.fill();
  words(pen, 'UNLATCHED', cx - 122, cy + 116, 84, 15, '#3A3C3E');
  words(pen, 'LATCHED', cx - 112, cy + 136, 70, 15, '#3A3C3E');
  // A warning label up to the right, the hatch's name to the right, FWD at the top.
  const [wx, wy] = [cx + 112, cy - 112];
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(wx - 32, wy - 20, 64, 40);
  pen.strokeStyle = '#C42A20';
  pen.lineWidth = 3;
  pen.strokeRect(wx - 30, wy - 18, 60, 36);
  pen.fillStyle = '#6A6C6E';
  for (let i = 0; i < 4; i += 1) pen.fillRect(wx - 24, wy - 11 + i * 7, 46 - 10 * (i % 2), 3);
  words(pen, 'FWD', cx, cy - 228, 60, 18, '#2A2C2E');
  words(pen, 'HATCH A', cx + 150, cy, 84, 17, '#3A3C3E');
});
// The hub's face: a dark ring round a small window.
const HUB = region(96, 96, (pen, w) => {
  pen.fillStyle = '#111316';
  pen.fillRect(0, 0, w, w);
  ring(pen, w / 2, w / 2, 40, '#5E6266', 5);
  const glass = pen.createRadialGradient(w / 2 - 8, w / 2 - 8, 2, w / 2, w / 2, 30);
  glass.addColorStop(0, '#6F8796');
  glass.addColorStop(1, '#0E1418');
  pen.fillStyle = glass;
  pen.beginPath();
  pen.arc(w / 2, w / 2, 28, 0, TAU);
  pen.fill();
});
// The pressure gauge: a yellow bezel round a white dial.
const GAUGE = region(96, 96, (pen, w) => {
  const c = w / 2;
  pen.fillStyle = '#E3BE1F';
  pen.fillRect(0, 0, w, w);
  dot(pen, c, c, 38, '#F6F6F2');
  pen.strokeStyle = '#1C1F22';
  pen.lineWidth = 2;
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * 30, c + Math.sin(a) * 30);
    pen.lineTo(c + Math.cos(a) * 36, c + Math.sin(a) * 36);
    pen.stroke();
  }
  pen.strokeStyle = '#C42A20';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(c, c);
  pen.lineTo(c + Math.cos(-0.5) * 28, c + Math.sin(-0.5) * 28);
  pen.stroke();
  dot(pen, c, c, 4, '#1C1F22');
  words(pen, 'PSI', c, c + 18, 30, 11, '#1C1F22');
});
// The hatch's number on the bulkhead beside it.
const NUMBER = region(96, 128, (pen, w, h) => {
  pen.fillStyle = '#EAEBE6';
  pen.fillRect(0, 0, w, h);
  words(pen, '2', w / 2, h / 2 + 4, w - 16, 118, '#16181B', 800);
});

// The avionics boxes (frame 36): light blue cases. The upper one has its fan grille, a red
// connector, the call band, the red display, two keypads (their keys are built on them), the guarded
// power switch and its name plate; the lower one its name plates, a connector and vents.
const KEYPADS = [[0.08, 0.2, 0.46, 0.47], [0.54, 0.2, 0.92, 0.47]];   // [a0, b0, a1, b1] of the face, a from its left, b up
const AV_UPPER = region(280, 432, (pen, w, h) => {
  pen.fillStyle = '#86A9CF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E7EA2';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
  for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) dot(pen, x, y, 4, '#4E6C8E');
  // The fan grille.
  dot(pen, 70, 72, 48, '#2A2E33');
  for (const r of [12, 22, 32, 42]) ring(pen, 70, 72, r, '#59606A', 2);
  pen.strokeStyle = '#59606A';
  pen.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI;
    pen.beginPath();
    pen.moveTo(70 + Math.cos(a) * 46, 72 + Math.sin(a) * 46);
    pen.lineTo(70 - Math.cos(a) * 46, 72 - Math.sin(a) * 46);
    pen.stroke();
  }
  // The red connector, and a name plate.
  dot(pen, 214, 52, 20, '#2B2E32');
  dot(pen, 214, 52, 13, '#D0281E');
  dot(pen, 214, 52, 5, '#5A0E0A');
  tag(pen, 'COMM 2', 206, 99, 112, 30, 18);
  // The call band and the red display.
  pen.fillStyle = '#5A1E22';
  pen.fillRect(10, 138, w - 20, 24);
  words(pen, 'INTERCOM CALL', 82, 150, 130, 14, '#F2E7E7');
  words(pen, 'VOLUME', 214, 150, 80, 13, '#F2E7E7');
  pen.fillStyle = '#121416';
  pen.fillRect(16, 172, w - 32, 34);
  for (let i = 0; i < 34; i += 1) dot(pen, 26 + i * 6.8, 189, 2.1, hash(i + 41) < 0.8 ? '#FF3A24' : '#5A1610');
  // The keypads' wells (their keys stand on them) and their names.
  for (const [a0, b0, a1, b1] of KEYPADS) {
    pen.fillStyle = '#2A2F36';
    pen.fillRect(a0 * w, (1 - b1) * h, (a1 - a0) * w, (b1 - b0) * h);
  }
  words(pen, 'SAMPLE', 75, (1 - KEYPADS[0][3]) * h - 9, 100, 12, '#18233A');
  words(pen, 'SYSTEM', 205, (1 - KEYPADS[1][3]) * h - 9, 100, 12, '#18233A');
  // The guarded power switch, and the name plate.
  const py = (1 - 0.17) * h;
  pen.fillStyle = '#E6C222';
  pen.fillRect(16, py, 62, 50);
  pen.fillStyle = '#1C1F22';
  for (let i = 0; i < 6; i += 1) pen.fillRect(16 + i * 12, py, 5, 8);
  dot(pen, 47, py + 28, 9, '#2B2E32');
  words(pen, 'POWER', 47, py + 60, 70, 11, '#18233A');
  rrect(pen, 92, py, 172, 50, 4);
  pen.fillStyle = '#16181B';
  pen.fill();
  words(pen, 'TWINHULL', 178, py + 16, 150, 17, '#FFFFFF', 800);
  words(pen, 'AVIONICS', 178, py + 36, 150, 13, '#BFD3EA', 600);
});
const AV_LOWER = region(280, 376, (pen, w, h) => {
  pen.fillStyle = '#86A9CF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E7EA2';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
  for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) dot(pen, x, y, 4, '#4E6C8E');
  rrect(pen, 22, 34, 96, 56, 4);
  pen.fillStyle = '#16181B';
  pen.fill();
  words(pen, 'ECLSS', 70, 52, 80, 17, '#FFFFFF');
  words(pen, 'SSM', 70, 74, 80, 15, '#FFFFFF');
  dot(pen, 196, 186, 26, '#3A3E43');
  dot(pen, 196, 186, 15, '#121416');
  ring(pen, 196, 186, 22, '#8A9096', 2);
  tag(pen, 'TWINHULL AVIONICS', 117, h - 54, 190, 40, 15);
  pen.fillStyle = '#5E7EA2';
  for (let i = 0; i < 6; i += 1) pen.fillRect(226, h - 120 + i * 14, 34, 5);
});

// The galley (frames 36, 37): an oven door with its dials and window, a pantry drawer, the water
// dispenser's face, and the food trays in the cabinet over the counter.
const OVEN = region(120, 212, (pen, w, h) => {
  pen.fillStyle = '#CFD2CE';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8E9399';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  for (let i = 0; i < 3; i += 1) {
    dot(pen, 22 + i * 20, 18, 6.5, '#3A3E43');
    dot(pen, 22 + i * 20, 18, 2, '#C9CCC7');
  }
  words(pen, 'OVEN', w - 26, 18, 40, 13, '#2A2C2E');
  const glass = pen.createLinearGradient(0, 50, 0, 180);
  glass.addColorStop(0, '#39444B');
  glass.addColorStop(1, '#14191C');
  rrect(pen, 14, 52, w - 28, 128, 6);
  pen.fillStyle = glass;
  pen.fill();
  pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
  pen.beginPath();
  pen.moveTo(24, 60);
  pen.lineTo(58, 60);
  pen.lineTo(34, 172);
  pen.lineTo(22, 172);
  pen.fill();
  pen.fillStyle = '#2B2E32';
  pen.fillRect(14, h - 22, w - 28, 8);
});
const DRAWER = region(176, 80, (pen, w, h) => {
  pen.fillStyle = '#D2D5D1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8E9399';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  tag(pen, 'PANTRY', w / 2, 21, 70, 20, 13);
  pen.fillStyle = '#7C8187';
  pen.fillRect(w / 2 - 44, h - 24, 88, 7);
});
const DISPENSER = region(120, 144, (pen, w, h) => {
  pen.fillStyle = '#ECEDE8';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8E9399';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'WATER', w / 2, 16, 90, 15, '#1C1F22');
  pen.fillStyle = '#121416';
  pen.fillRect(18, 28, w - 36, 22);
  words(pen, '75 C', w / 2, 40, w - 44, 15, '#6CFF7A');
  [['HOT', '#C42A20'], ['AMB', '#2E6CB8'], ['CHILL', '#6B7177']].forEach(([name, colour], i) => {
    rrect(pen, 12 + i * 34, 62, 28, 20, 3);
    pen.fillStyle = colour;
    pen.fill();
    words(pen, name, 26 + i * 34, 93, 32, 10, '#2A2C2E');
  });
  dot(pen, w / 2, h - 26, 13, '#3A3E43');
  dot(pen, w / 2, h - 26, 5, '#121416');
});
const TRAYFRONT = region(352, 152, (pen, w, h) => {
  pen.fillStyle = '#C9CCC7';
  pen.fillRect(0, 0, w, h);
  tag(pen, 'GALLEY', w / 2, 14, 100, 20, 14);
  for (let i = 0; i < 4; i += 1) {
    for (let k = 0; k < 2; k += 1) {
      pen.save();
      pen.translate(6 + i * 86, 28 + k * 62);
      drawTray(pen, 82, 58, i * 3 + k);
      pen.restore();
    }
  }
});

// The cable patch panel (frame 37): dark grey, rows of round jacks with yellow, red, black and white
// collars, labels over each row, screws in the corners.
const PATCH = region(280, 260, (pen, w, h) => {
  pen.fillStyle = '#4E545A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2B2F33';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
  for (const [x, y] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) dot(pen, x, y, 4.5, '#9AA0A6');
  words(pen, 'PATCH PANEL  A12', w / 2, 20, 200, 15, '#F2F2EE');
  const collars = ['#E3B51C', '#C42A20', '#1A1C1F', '#E3B51C', '#C42A20', '#ECEDE8'];
  for (let r = 0; r < 5; r += 1) {
    words(pen, `J${r * 7 + 1}  -  J${r * 7 + 7}`, w / 2, 44 + r * 42, 120, 10, '#D8DCE0', 600);
    for (let c = 0; c < 7; c += 1) {
      const [x, y] = [34 + c * 35, 62 + r * 42];
      dot(pen, x, y, 12, collars[(r + c * (r % 2 ? 1 : 2)) % collars.length]);
      dot(pen, x, y, 6, '#121416');
      dot(pen, x - 2, y - 2, 1.6, '#8A9096');
    }
  }
});

// The mesh stowage rack (frame 37): three pockets of white-edged netting, packets showing through.
const NET = region(360, 336, (pen, w, h) => {
  pen.fillStyle = '#5C6268';
  pen.fillRect(0, 0, w, h);
  const tier = h / 3;
  const tones = ['#E9E6DC', '#D8CDB0', '#B8BEC4', '#E0A05A', '#F4F4EF', '#C4A27A'];
  for (let t = 0; t < 3; t += 1) {
    const y0 = t * tier;
    for (let i = 0; i < 12; i += 1) {
      const k = t * 17 + i;
      pen.fillStyle = tones[Math.floor(hash(k) * tones.length)];
      const pw = 26 + 22 * hash(k + 1);
      const ph = tier * (0.5 + 0.35 * hash(k + 2));
      rrect(pen, 4 + i * 29 + 6 * hash(k + 3), y0 + tier - ph - 6, pw, ph, 6);
      pen.fill();
      if (hash(k + 4) < 0.5) {
        pen.fillStyle = '#C42A20';
        pen.fillRect(10 + i * 29, y0 + tier - ph + 4, 10, 6);
      }
    }
    pen.strokeStyle = 'rgba(246, 246, 240, 0.92)';
    pen.lineWidth = 2.6;
    for (let x = -tier; x < w + tier; x += 14) {
      pen.beginPath();
      pen.moveTo(x, y0 + 10);
      pen.lineTo(x + tier, y0 + tier);
      pen.moveTo(x + tier, y0 + 10);
      pen.lineTo(x, y0 + tier);
      pen.stroke();
    }
    pen.fillStyle = '#F2F2EC';
    pen.fillRect(0, y0, w, 10);
    pen.fillRect(0, y0, 8, tier);
    pen.fillRect(w - 8, y0, 8, tier);
    pen.fillStyle = '#C9C9C0';
    for (let x = 20; x < w; x += 60) pen.fillRect(x, y0 + 1, 3, 8);
  }
});

// The small panels: the switch panel forward of the rack, the airlock's pressure panel, the fire
// extinguisher's label, a stowage bag's card, the placards.
const SWITCHES = region(120, 160, (pen, w, h) => {
  pen.fillStyle = '#6B7177';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3E4348';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'MIDDECK', w / 2, 16, 100, 14, '#F2F2EE');
  ['LTG FWD', 'LTG AFT', 'FAN', 'AIRLK'].forEach((name, i) => {
    const y = 40 + i * 30;
    pen.fillStyle = '#4A5056';
    pen.fillRect(14, y - 9, 22, 18);
    words(pen, name, 76, y, 70, 12, '#F2F2EE');
  });
});
const PRESS = region(200, 140, (pen, w, h) => {
  pen.fillStyle = '#6B7177';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3E4348';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'AIRLOCK PRESS', w / 2, 16, 170, 14, '#F2F2EE');
  for (const [x, name] of [[52, 'EQUAL'], [148, 'DEPRESS']]) {
    dot(pen, x, 66, 26, '#2F3337');
    dot(pen, x, 66, 18, '#9AA0A6');
    pen.fillStyle = '#2F3337';
    pen.fillRect(x - 4, 46, 8, 40);
    words(pen, name, x, 112, 80, 12, '#F2F2EE');
  }
});
const EXTLABEL = region(64, 128, (pen, w, h) => {
  pen.fillStyle = '#F4F4F0';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C42A20';
  pen.fillRect(0, 0, w, 30);
  words(pen, 'FIRE', w / 2, 16, w - 10, 17, '#FFFFFF', 800);
  pen.fillStyle = '#4A4C4E';
  for (let i = 0; i < 7; i += 1) pen.fillRect(8, 42 + i * 11, w - 16 - 14 * (i % 3 === 2), 3);
  words(pen, 'EXT', w / 2, h - 14, w - 10, 15, '#C42A20', 800);
});
const BAGCARD = region(96, 64, (pen, w, h) => {
  pen.fillStyle = '#FBFBF8';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6A6C6E';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  words(pen, 'STOWAGE', w / 2, 16, w - 12, 14, '#1C1F22');
  pen.fillStyle = '#6A6C6E';
  for (let i = 0; i < 3; i += 1) pen.fillRect(12, 30 + i * 9, w - 24 - 16 * (i % 2), 3);
});
const BAY_SIGN = placard('RAMP BAY');
const AIRLOCK_SIGN = placard('AIRLOCK');
const SIDE_SIGN = placard('SIDE HATCH');

// The atlas's material, made once.
let atlas = null;
function atlasMaterial() {
  if (atlas) return atlas;
  atlas = painted((pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, W, H);
    for (const r of REGIONS) {
      pen.save();
      pen.translate(r.x, r.y);
      pen.beginPath();
      pen.rect(0, 0, r.w, r.h);
      pen.clip();
      r.draw(pen, r.w, r.h);
      pen.restore();
    }
  }, [W, H], { rough: 0.62, metal: 0.08 });
  atlas.map.wrapS = atlas.map.wrapT = THREE.ClampToEdgeWrapping;
  return atlas;
}

///////////////
// Geometry
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dotOf = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (c, ...terms) => terms.reduce((p, [v, k]) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k], c);
// The right hand of someone facing a face whose outward normal n is level.
const rightOf = (n) => [n[2], 0, -n[0]];

// The texture's [u, v] at [a, b] of a region, a across from its left and b up from its bottom.
const uvAt = (r, a, b) => [(r.x + 0.5 + a * (r.w - 1)) / W, 1 - (r.y + 0.5 + (1 - b) * (r.h - 1)) / H];
const uvsOf = (r, [a0, b0, a1, b1] = [0, 0, 1, 1]) => [uvAt(r, a0, b0), uvAt(r, a1, b0), uvAt(r, a1, b1), uvAt(r, a0, b1)];

// Everything put in `into` since its uv count was `from`, in the swatch's colour.
function dye(into, from, swatch) {
  const [u, v] = uvAt(swatch, 0.5, 0.5);
  for (let i = from; i < into.uv.length; i += 2) {
    into.uv[i] = u;
    into.uv[i + 1] = v;
  }
}
// What `make` puts in `into`, in a swatch's colour.
function tint(into, swatch, make) {
  const from = into.uv.length;
  make();
  dye(into, from, swatch);
}

// One triangle, facing n.
function tri(into, a, b, c, n, uv) {
  const order = dotOf(cross(sub(b, a), sub(c, a)), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
  const corners = [a, b, c];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...n);
    into.uv.push(...uv[k]);
  }
}

// A flat face w by h centred on c, facing n, drawn with a region (or the part [a0, b0, a1, b1] of
// one).
function face(into, c, n, w, h, r, part) {
  const rt = rightOf(n);
  const at = (a, b) => along(c, [rt, (a - 0.5) * w], [UP, (b - 0.5) * h]);
  quad(into, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], n, uvsOf(r, part));
}

// A box whose front face, w by h, is centred on c facing n and drawn with `front`; it runs d back
// from there, its sides in the swatch `side`, its back left off.
function cabinet(into, c, n, w, h, d, front, side) {
  const rt = rightOf(n);
  tint(into, side, () => block(into, along(c, [n, -d / 2]), [rt, UP, n], [w / 2, h / 2, d / 2], ['+w', '-w']));
  face(into, c, n, w, h, front);
}

// A round face of radius r about c facing n (level), drawn with the circle inscribed in a region.
function roundFace(into, c, n, r, reg, sides = 28) {
  const rt = rightOf(n);
  const at = (i) => {
    const t = (i / sides) * TAU;
    return [along(c, [rt, Math.cos(t) * r], [UP, Math.sin(t) * r]), uvAt(reg, 0.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t))];
  };
  const mid = uvAt(reg, 0.5, 0.5);
  for (let i = 0; i < sides; i += 1) {
    const [p0, u0] = at(i);
    const [p1, u1] = at(i + 1);
    tri(into, c, p0, p1, n, [mid, u0, u1]);
  }
}

// The band round a drum of radius r about c, from its face (facing n) back `deep`, facing out; or,
// `inward`, the lining of a round opening, facing in.
function band(into, c, n, r, deep, sides = 28, inward = false) {
  const rt = rightOf(n);
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const p = (t, back) => along(c, [rt, Math.cos(t) * r], [UP, Math.sin(t) * r], [n, -back]);
    const tm = (t0 + t1) / 2;
    const out = along([0, 0, 0], [rt, Math.cos(tm)], [UP, Math.sin(tm)]);
    quad(into, [p(t0, 0), p(t1, 0), p(t1, deep), p(t0, deep)], inward ? out.map((v) => -v) : out);
  }
}

// A tube of radius `tube` bent round c, R from it, in the plane square to n (level), from angle a0
// to a1 (0 to the viewer's right, a quarter turn up).
function hoop(into, c, n, R, tube, a0 = 0, a1 = TAU, steps = 28, sides = 6) {
  const rt = rightOf(n);
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = a0 + ((a1 - a0) * i) / steps;
    points.push(along(c, [rt, Math.cos(t) * R], [UP, Math.sin(t) * R]));
  }
  pipe(into, points, tube, sides);
}

// A flat sheet on the plane through `at` along `u` and `v`, facing n: `points` [u, v] round its
// edge, with `holes` (each a list of [u, v]) cut out of it. A wall with its ports and its lockers'
// openings, a bulkhead round its hatch.
function sheet(into, at, u, v, n, points, holes = []) {
  const v2 = (list) => list.map(([a, b]) => new THREE.Vector2(a, b));
  const tris = THREE.ShapeUtils.triangulateShape(v2(points), holes.map(v2));
  const all = [...points, ...holes.flat()];
  const to = ([a, b]) => along(at, [u, a], [v, b]);
  for (const [i, j, k] of tris) tri(into, to(all[i]), to(all[j]), to(all[k]), n, [[0, 0], [0, 0], [0, 0]]);
}
const circle = ([a, b], r, steps = 24) => Array.from({ length: steps }, (_, i) => [a + r * Math.cos((i / steps) * TAU), b + r * Math.sin((i / steps) * TAU)]);
const rectOf = (a0, b0, a1, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

// A floor (up 1) or a ceiling (up -1) from [x, z] corners at height y.
function plate(into, points, y, up) {
  const corners = points.map(([x, z]) => [x, z]);
  sheet(into, [0, y, 0], [1, 0, 0], [0, 0, 1], [0, up, 0], corners);
}

// A run of points rounded off: each span cut into `k` pieces along a curve through them.
function smoothPath(points, k) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return curve.getPoints((points.length - 1) * k).map((v) => [v.x, v.y, v.z]);
}

///////////////
// The room
///////////////

// The floor, the ceiling, the walls with their openings, the door's jambs and trim, the kick plates,
// the ceiling's beams and the corner trims.
function shell(b) {
  // The tread floor, on into the doorway; the ceiling.
  plate(b.tread, [[OUT, AFT], [INB, AFT], [INB, FORE], [OUT, FORE]], MAIN, 1);
  plate(b.tread, [[INB, DOOR.z0], [WALL, DOOR.z0], [WALL, DOOR.z1], [INB, DOOR.z1]], MAIN, 1);
  plate(b.plain, [[OUT, AFT], [INB, AFT], [INB, FORE], [OUT, FORE]], CEIL, -1);
  // The outboard wall, round the lockers' two openings and the six ports.
  const ports = LAYOUT.ports.map((z) => circle([z, PORT.y], PORT.r));
  const banks = BANKS.map(([y0, y1]) => rectOf(LOCK.z0, y0, LOCK.z1, y1));
  sheet(b.panel, [OUT, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], rectOf(AFT, MAIN, FORE, CEIL), [...banks, ...ports]);
  // The inboard wall, round the door.
  sheet(b.panel, [INB, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], [[AFT, MAIN], [DOOR.z0, MAIN], [DOOR.z0, DOOR.top], [DOOR.z1, DOOR.top], [DOOR.z1, MAIN], [FORE, MAIN], [FORE, CEIL], [AFT, CEIL]]);
  // The aft bulkhead; the forward bulkhead round the airlock hatch.
  sheet(b.panel, [0, 0, AFT], [1, 0, 0], [0, 1, 0], [0, 0, 1], rectOf(OUT, MAIN, INB, CEIL));
  sheet(b.panel, [0, 0, FORE], [1, 0, 0], [0, 1, 0], [0, 0, -1], rectOf(OUT, MAIN, INB, CEIL), [circle([HATCH.x, HATCH.y], LOCKA.r, 32)]);
  // The door: its jambs and head through the wall, the trim round it, the sill plate.
  const [x0, x1] = [INB, WALL];
  quad(b.frame, [[x0, MAIN, DOOR.z0], [x1, MAIN, DOOR.z0], [x1, DOOR.top, DOOR.z0], [x0, DOOR.top, DOOR.z0]], [0, 0, 1]);
  quad(b.frame, [[x0, MAIN, DOOR.z1], [x1, MAIN, DOOR.z1], [x1, DOOR.top, DOOR.z1], [x0, DOOR.top, DOOR.z1]], [0, 0, -1]);
  quad(b.frame, [[x0, DOOR.top, DOOR.z0], [x1, DOOR.top, DOOR.z0], [x1, DOOR.top, DOOR.z1], [x0, DOOR.top, DOOR.z1]], [0, -1, 0]);
  const t = 0.06;
  cube(b.frame, 0.02, DOOR.top - MAIN + t, t, INB - 0.01, (MAIN + DOOR.top + t) / 2, DOOR.z0 - t / 2, ['+u']);
  cube(b.frame, 0.02, DOOR.top - MAIN + t, t, INB - 0.01, (MAIN + DOOR.top + t) / 2, DOOR.z1 + t / 2, ['+u']);
  cube(b.frame, 0.02, t, DOOR.z1 - DOOR.z0, INB - 0.01, DOOR.top + t / 2, LAYOUT.doors.z, ['+u']);
  cube(b.kick, WALL - INB + 0.02, 0.012, DOOR.z1 - DOOR.z0, (INB + WALL) / 2 - 0.01, MAIN + 0.006, LAYOUT.doors.z);
  // Kick plates along the foot of the walls, where nothing stands against them.
  const kick = (x, z0, z1, side) => cube(b.kick, 0.012, 0.11, z1 - z0, x + side * 0.006, MAIN + 0.055, (z0 + z1) / 2);
  kick(INB, AFT, DOOR.z0 - t, -1);
  kick(INB, DOOR.z1 + t, FORE, -1);
  kick(OUT, GALLEY.z1, LOCK.z0, 1);
  cube(b.kick, INB - GALLEY.x1, 0.11, 0.012, (GALLEY.x1 + INB) / 2, MAIN + 0.055, AFT + 0.006);
  cube(b.kick, INB - OUT, 0.11, 0.012, MD.x, MAIN + 0.055, FORE - 0.006);
  // The ceiling's beams, across between the lamps.
  for (const z of [-5.3, -2.5, -0.2, 3.2]) cube(b.frame, INB - OUT, 0.07, 0.09, MD.x, CEIL - 0.035, z, ['+v']);
  // The ceiling's panel seams, across at the panels' pitch between the beams and two down its length,
  // and the lamp line, a lens strip along the outboard side that goes out with the lamps.
  const BEAMS = [-5.3, -2.5, -0.2, 3.2];
  for (let z = AFT + 0.6; z < FORE - 0.3; z += 0.75) if (BEAMS.every((q) => Math.abs(q - z) > 0.12)) cube(b.dark, INB - OUT - 0.1, 0.006, 0.012, MD.x, CEIL - 0.003, z);
  for (const x of [MD.x - 0.7, MD.x + 0.7]) cube(b.dark, 0.012, 0.006, FORE - AFT - 0.2, x, CEIL - 0.003, (AFT + FORE) / 2);
  cube(b.lens, 0.07, 0.012, FORE - AFT - 0.9, MD.x - 0.4, CEIL - 0.006, (AFT + FORE) / 2);
  // Trims down the corners.
  for (const [x, z] of [[OUT, AFT], [INB, AFT], [OUT, FORE], [INB, FORE]]) cube(b.frame, 0.05, CEIL - MAIN, 0.05, x + Math.sign(MD.x - x) * 0.02, (MAIN + CEIL) / 2, z - Math.sign(z) * 0.02);
}

// The locker wall: each bank's doors, the frame they hang in with a fitting at each crossing, the
// dark behind their gaps, the reveal round each opening; the food trays' bottles and packets.
function lockers(b) {
  const span = (LOCK.z1 - LOCK.z0) / LOCK.cols;
  const n = [1, 0, 0];
  const back = LOCK.x - 0.03;
  BANKS.forEach(([y0, y1], bank) => {
    quad(b.dark, [[back, y0, LOCK.z0], [back, y0, LOCK.z1], [back, y1, LOCK.z1], [back, y1, LOCK.z0]], n);
    quad(b.frame, [[OUT, y0, LOCK.z0], [back, y0, LOCK.z0], [back, y0, LOCK.z1], [OUT, y0, LOCK.z1]], [0, 1, 0]);
    quad(b.frame, [[OUT, y1, LOCK.z0], [back, y1, LOCK.z0], [back, y1, LOCK.z1], [OUT, y1, LOCK.z1]], [0, -1, 0]);
    for (let c = 0; c < LOCK.cols; c += 1) {
      for (let r = 0; r < LOCK.rows; r += 1) {
        const row = bank ? r : LOCK.rows + r;          // the atlas's rows: the upper bank is 0 to 2
        const y = y1 - (r + 0.5) * PITCH;
        const z = LOCK.z0 + (c + 0.5) * span;
        const tray = isTray(c, row);
        const x = LOCK.x - (tray ? 0.025 : 0);
        face(b.atlas, [x, y, z], n, span - 0.008, PITCH - 0.008, LOCKERS, [c / LOCK.cols, 1 - (row + 1) / 6, (c + 1) / LOCK.cols, 1 - row / 6]);
        if (tray) trayLoad(b, x, y, z, c);
      }
    }
    // Rails across between the rows, stiles between the columns, a fitting at each crossing.
    const ends = (i, last) => (i === 0 ? 0.007 : i === last ? -0.007 : 0);
    for (let r = 0; r <= LOCK.rows; r += 1) cube(b.frame, 0.03, 0.014, LOCK.z1 - LOCK.z0, LOCK.x + 0.012, y0 + r * PITCH + ends(r, LOCK.rows), (LOCK.z0 + LOCK.z1) / 2, ['-u']);
    for (let c = 0; c <= LOCK.cols; c += 1) cube(b.frame, 0.03, y1 - y0, 0.014, LOCK.x + 0.012, (y0 + y1) / 2, LOCK.z0 + c * span + ends(c, LOCK.cols), ['-u']);
    for (let r = 0; r <= LOCK.rows; r += 1) {
      for (let c = 0; c <= LOCK.cols; c += 1) cube(b.steel, 0.012, 0.03, 0.03, LOCK.x + 0.03, y0 + r * PITCH + ends(r, LOCK.rows) * 2, LOCK.z0 + c * span + ends(c, LOCK.cols) * 2, ['-u']);
    }
  });
}

// What is strapped to a food tray: bottles and packets (frame 36).
function trayLoad(b, x, y, z, c) {
  const tones = [SW.orange, SW.red, SW.amber, SW.tan, SW.black, SW.yellow];
  for (let i = 0; i < 4; i += 1) {
    const k = c * 11 + i;
    const dz = -0.16 + i * 0.105;
    const tone = tones[Math.floor(hash(k) * tones.length)];
    if (hash(k + 1) < 0.55) {
      // A bottle lying along the tray, its white cap toward the fore.
      const yb = y - 0.07 + 0.11 * hash(k + 2);
      tint(b.atlas, tone, () => rod(b.atlas, [x + 0.035, yb, z + dz - 0.04], [x + 0.035, yb, z + dz + 0.035], 0.03, 8));
      tint(b.atlas, SW.white2, () => rod(b.atlas, [x + 0.035, yb, z + dz + 0.035], [x + 0.035, yb, z + dz + 0.05], 0.016, 6));
    } else {
      tint(b.atlas, tone, () => cube(b.atlas, 0.03, 0.09 + 0.03 * hash(k + 3), 0.07, x + 0.016, y - 0.01, z + dz, ['-u']));
    }
  }
}

// The six ports down the flank: a bezel with its bolts on the wall, the well through the hull, and
// the pane, a window onto what lies outside.
function ports(b, zone) {
  const glass = bin();
  const n = [1, 0, 0];
  const rim = PORT.r + 0.045;
  for (const z of LAYOUT.ports) {
    const c = [OUT, PORT.y, z];
    sheet(b.frame, [OUT + 0.008, 0, 0], [0, 0, 1], [0, 1, 0], n, circle([z, PORT.y], rim, 28), [circle([z, PORT.y], PORT.r, 28)]);
    band(b.frame, along(c, [n, 0.008]), n, rim, 0.008, 28);
    band(b.frame, c, n, PORT.r, 0.09, 24, true);
    for (let i = 0; i < 8; i += 1) {
      const t = ((i + 0.5) / 8) * TAU;
      cube(b.steel, 0.012, 0.016, 0.016, OUT + 0.014, PORT.y + Math.sin(t) * (PORT.r + 0.024), z + Math.cos(t) * (PORT.r + 0.024), ['-u']);
    }
    disc(glass, along(c, [n, -0.07]), n, PORT.r + 0.002, 24);
  }
  const pane = mesh(zone, glass, basic('#BFE6FF', { opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }), 'twinhull-middeck-ports');
  pane.userData.outside = 'window';
  return pane;
}

// The blue avionics boxes, set into the wall aft of the lockers: their faces, the keys on the upper
// one's keypads, its connector cap and power toggle, and its status lamp.
function avionics(b, zone) {
  const n = [1, 0, 0];
  const z = (AVIONICS.z0 + AVIONICS.z1) / 2;
  const w = AVIONICS.z1 - AVIONICS.z0;
  const upper = [MAIN + 1.02, CEIL - 0.06];
  const lower = [MAIN + 0.04, MAIN + 0.98];
  const deep = AVIONICS.face - OUT + 0.02;
  const hu = upper[1] - upper[0];
  const cu = [AVIONICS.face, (upper[0] + upper[1]) / 2, z];
  cabinet(b.atlas, cu, n, w, hu, deep, AV_UPPER, SW.blue);
  cabinet(b.atlas, [AVIONICS.face, (lower[0] + lower[1]) / 2, z], n, w, lower[1] - lower[0], deep, AV_LOWER, SW.blue);
  // A point of the upper face, [px, py] in AV_UPPER's pixels, `off` out from it.
  const rt = rightOf(n);
  const on = (px, py, off = 0) => along(cu, [rt, (px / AV_UPPER.w - 0.5) * w], [UP, (0.5 - py / AV_UPPER.h) * hu], [n, off]);
  // The keys: three across and four down on each pad.
  for (const [a0, b0, a1, b1] of KEYPADS) {
    for (let i = 0; i < 3; i += 1) {
      for (let k = 0; k < 4; k += 1) {
        const px = (a0 + ((a1 - a0) * (i + 0.5)) / 3) * AV_UPPER.w;
        const py = (1 - (b0 + ((b1 - b0) * (k + 0.5)) / 4)) * AV_UPPER.h;
        const at = on(px, py, 0.009);
        tint(b.atlas, (i + k) % 5 ? SW.keycap : SW.yellow, () => cube(b.atlas, 0.018, ((b1 - b0) * hu) / 4 - 0.016, (w * (a1 - a0)) / 3 - 0.014, ...at, ['-u']));
      }
    }
  }
  tint(b.atlas, SW.red, () => rod(b.atlas, on(214, 52), on(214, 52, 0.03), 0.026, 10));
  tint(b.atlas, SW.grey, () => rod(b.atlas, on(47, 0.83 * AV_UPPER.h + 28), on(47, 0.83 * AV_UPPER.h + 18, 0.035), 0.006, 6));
  // The status lamp between the fan and the connector: dark, blinking red while a session waits on
  // the owner.
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.05), basic('#3A0E0A'));
  lamp.position.set(...on(144, 52, 0.008));
  lamp.name = 'twinhull-middeck-status';
  zone.add(lamp);
  return lamp;
}

// The galley across the aft outboard corner: the cabinet under the counter with its two ovens and
// pantry drawers, the counter, the water dispenser on the wall over it, and the cabinet above with
// the food trays and their packets.
function galley(b) {
  const n = [1, 0, 0];
  const x = GALLEY.x1;
  const [z0, z1] = [GALLEY.z0, GALLEY.z1];
  const deep = x - OUT;
  // The cabinet under the counter and its toe kick.
  tint(b.atlas, SW.galley, () => cube(b.atlas, deep - 0.02, GALLEY.top - MAIN - 0.1, z1 - z0, (OUT + x - 0.02) / 2, (MAIN + 0.1 + GALLEY.top) / 2, (z0 + z1) / 2, ['-u']));
  cube(b.kick, deep - 0.08, 0.1, z1 - z0 - 0.04, (OUT + x - 0.08) / 2, MAIN + 0.05, (z0 + z1) / 2, ['-u', '-v']);
  // Two ovens aft, then the drawers.
  const fy = (MAIN + 0.1 + GALLEY.top) / 2;
  const fh = GALLEY.top - MAIN - 0.14;
  const handle = fy + fh / 2 - 0.075;
  for (const [a, c] of [[z0 + 0.03, z0 + 0.46], [z0 + 0.49, z0 + 0.92]]) {
    cabinet(b.atlas, [x + 0.018, fy, (a + c) / 2], n, c - a, fh, 0.02, OVEN, SW.galley);
    tint(b.atlas, SW.white2, () => {
      rod(b.atlas, [x + 0.05, handle, a + 0.05], [x + 0.05, handle, c - 0.05], 0.011, 8);
      for (const zz of [a + 0.05, c - 0.05]) rod(b.atlas, [x + 0.018, handle, zz], [x + 0.05, handle, zz], 0.008, 6);
    });
  }
  const [d0, d1] = [z0 + 0.95, z1 - 0.03];
  for (const dy of [fy + fh / 4, fy - fh / 4]) cabinet(b.atlas, [x + 0.016, dy, (d0 + d1) / 2], n, d1 - d0, fh / 2 - 0.02, 0.018, DRAWER, SW.galley);
  // The counter, and its lip.
  cube(b.steel, deep + 0.03, 0.035, z1 - z0 + 0.02, (OUT + x + 0.03) / 2, GALLEY.top + 0.0175, (z0 + z1) / 2);
  cube(b.steel, 0.012, 0.03, z1 - z0 + 0.02, x + 0.03, GALLEY.top + 0.05, (z0 + z1) / 2);
  // The water dispenser on the wall over the counter, its nozzle and its drip tray.
  const wz = z1 - 0.32;
  const wy = GALLEY.top + 0.3;
  cabinet(b.atlas, [OUT + 0.2, wy, wz], n, 0.3, 0.36, 0.2, DISPENSER, SW.white);
  tint(b.atlas, SW.grey, () => rod(b.atlas, [OUT + 0.17, wy - 0.18, wz], [OUT + 0.17, wy - 0.23, wz], 0.012, 8));
  tint(b.atlas, SW.rubber, () => cube(b.atlas, 0.16, 0.015, 0.22, OUT + 0.18, GALLEY.top + 0.043, wz));
  // The cabinet above: its body, its front of food trays, the packets and bottles on them.
  const top = [GALLEY.top + 0.52, CEIL - 0.03];
  const ux = OUT + 0.45;
  const wide = z1 - z0;
  const high = top[1] - top[0];
  const uc = [ux, (top[0] + top[1]) / 2, (z0 + z1) / 2];
  cabinet(b.atlas, uc, n, wide, high, ux - OUT, TRAYFRONT, SW.galley);
  const rt = rightOf(n);
  for (let i = 0; i < 4; i += 1) {
    for (let k = 0; k < 2; k += 1) {
      // Tray (i, k) of the front as TRAYFRONT draws it.
      const a = (6 + i * 86 + 41) / TRAYFRONT.w;
      const bb = 1 - (28 + k * 62 + 29) / TRAYFRONT.h;
      const at = along(uc, [rt, (a - 0.5) * wide], [UP, (bb - 0.5) * high]);
      const kk = i * 5 + k * 3;
      const tone = [SW.orange, SW.red, SW.tan, SW.amber, SW.white2][Math.floor(hash(kk) * 5)];
      tint(b.atlas, tone, () => cube(b.atlas, 0.03, 0.1, 0.06, at[0] + 0.015, at[1] - 0.01, at[2] - 0.05, ['-u']));
      if (hash(kk + 7) < 0.6) tint(b.atlas, SW.white2, () => rod(b.atlas, [at[0] + 0.03, at[1] - 0.02, at[2] + 0.02], [at[0] + 0.03, at[1] - 0.02, at[2] + 0.11], 0.026, 8));
    }
  }
}

// The cable patch panel on the aft bulkhead beside the galley, and two cables looped down from it.
function patchPanel(b) {
  const n = [0, 0, 1];
  const c = [-3.38, MAIN + 1.3, AFT + 0.05];
  cabinet(b.atlas, c, n, 0.7, 0.65, 0.05, PATCH, SW.rubber);
  const jack = (col, row) => [c[0] + ((34 + col * 35) / PATCH.w - 0.5) * 0.7, c[1] + (0.5 - (62 + row * 42) / PATCH.h) * 0.65, c[2] + 0.01];
  const out = (p) => [p[0], p[1], p[2] + 0.05];
  const loops = [
    [jack(1, 4), [-3.62, MAIN + 0.55, AFT + 0.16], [-3.36, MAIN + 0.42, AFT + 0.2], jack(4, 4), SW.yellow],
    [jack(2, 3), [-3.18, MAIN + 0.62, AFT + 0.12], [-2.98, MAIN + 0.7, AFT + 0.14], jack(6, 3), SW.white2],
  ];
  for (const [a, m1, m2, e, tone] of loops) {
    tint(b.atlas, tone, () => pipe(b.atlas, smoothPath([a, out(a), m1, m2, out(e), e], 4), 0.008, 6));
    for (const p of [a, e]) tint(b.atlas, SW.black, () => rod(b.atlas, p, out(p), 0.014, 8));
  }
}

// The inboard wall's fittings: the fire extinguisher by the door, the gold ladder rails with the
// stowage bags strapped between them, the mesh rack, the switch panel, the handrails and the
// placard for the way to the bay.
function inboard(b) {
  const n = [-1, 0, 0];
  // The fire extinguisher in its straps, forward of the door (frame 37).
  const ez = DOOR.z1 + 0.22;
  const ex = INB - 0.09;
  const [e0, e1] = [MAIN + 0.62, MAIN + 1.06];
  tint(b.atlas, SW.red, () => {
    rod(b.atlas, [ex, e0, ez], [ex, e1, ez], 0.065, 12);
    disc(b.atlas, [ex, e1, ez], UP, 0.065, 12);
  });
  tint(b.atlas, SW.black, () => {
    rod(b.atlas, [ex, e1, ez], [ex, e1 + 0.07, ez], 0.022, 8);
    rod(b.atlas, [ex, e1 + 0.07, ez], [ex - 0.08, e1 + 0.06, ez], 0.008, 6);
    pipe(b.atlas, smoothPath([[ex, e1 + 0.06, ez + 0.02], [ex - 0.05, e1 - 0.05, ez + 0.07], [ex - 0.07, e0 + 0.1, ez + 0.06]], 4), 0.009, 6);
  });
  face(b.atlas, [ex - 0.066, (e0 + e1) / 2 - 0.02, ez], n, 0.06, 0.12, EXTLABEL);
  for (const y of [e0 + 0.08, e1 - 0.1]) cube(b.steel, 0.1, 0.03, 0.15, INB - 0.06, y, ez, ['+u']);
  // The gold ladder rails, standing off the wall on brackets, and the bags strapped between them.
  const railX = INB - 0.08;
  const rails = [DOOR.z1 + 0.56, DOOR.z1 + 1.0];
  const [r0, r1] = [MAIN + 0.12, CEIL - 0.28];
  for (const z of rails) {
    tint(b.atlas, SW.brass, () => rod(b.atlas, [railX, r0, z], [railX, r1, z], 0.019, 10));
    for (const y of [MAIN + 0.3, MAIN + 1.05, MAIN + 1.75]) cube(b.steel, 0.08, 0.04, 0.03, INB - 0.04, y, z, ['+u']);
    for (const y of [r0, r1]) cube(b.steel, 0.09, 0.03, 0.06, INB - 0.045, y, z, ['+u']);
  }
  const bz = (rails[0] + rails[1]) / 2;
  for (const [y, h] of [[MAIN + 0.68, 0.3], [MAIN + 1.4, 0.36]]) {
    tint(b.atlas, SW.beige, () => block(b.atlas, [INB - 0.075, y, bz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.075, h / 2, 0.17], ['+u']));
    face(b.atlas, [INB - 0.152, y + 0.02, bz], n, 0.12, 0.08, BAGCARD);
    tint(b.atlas, SW.tan, () => cube(b.atlas, 0.16, 0.025, 0.36, INB - 0.078, y + h / 2 - 0.05, bz, ['+u']));
  }
  // The mesh rack: three pockets of netting, their bellies out, white webbing along their tops, a
  // shelf under each; its end frames, top and legs.
  const rz = (RACK.z0 + RACK.z1) / 2;
  const rw = RACK.z1 - RACK.z0;
  const rh = RACK.y1 - RACK.y0;
  const tier = rh / 3;
  for (let t = 0; t < 3; t += 1) {
    const y0 = RACK.y1 - (t + 1) * tier;
    const [xt, yt] = [RACK.x + 0.06, y0 + tier - 0.02];  // the pocket's top, in against the frame
    const [xb, yb] = [RACK.x, y0 + 0.02];                // its belly, out
    quad(b.atlas, [[xb, yb, RACK.z0], [xb, yb, RACK.z1], [xt, yt, RACK.z1], [xt, yt, RACK.z0]], [-1, 0.25, 0], uvsOf(NET, [0, 1 - (t + 1) / 3, 1, 1 - t / 3]));
    cube(b.plain, 0.035, 0.035, rw, xt - 0.005, yt + 0.005, rz);
    tint(b.atlas, SW.rubber, () => cube(b.atlas, INB - xb, 0.025, rw, (INB + xb) / 2, y0, rz));
  }
  // Its ends are netting too, in a frame of tube; the legs, the top.
  const deep = INB - RACK.x;
  for (const [z, nz] of [[RACK.z0, -1], [RACK.z1, 1]]) {
    for (let t = 0; t < 3; t += 1) {
      const y0 = RACK.y1 - (t + 1) * tier;
      const corners = [[INB, y0, z], [RACK.x, y0, z], [RACK.x + 0.06, y0 + tier, z], [INB, y0 + tier, z]];
      quad(b.atlas, nz < 0 ? corners : [corners[1], corners[0], corners[3], corners[2]], [0, 0, nz], uvsOf(NET, [0.1, 1 - (t + 1) / 3, 0.1 + deep / rw, 1 - t / 3]));
    }
    tint(b.atlas, SW.grey, () => {
      pipe(b.atlas, [[INB, RACK.y0, z], [RACK.x, RACK.y0, z], [RACK.x + 0.06, RACK.y1, z], [INB, RACK.y1, z]], 0.014, 6);
      rod(b.atlas, [RACK.x + 0.03, MAIN, z], [RACK.x + 0.03, RACK.y0, z], 0.016, 6);
    });
  }
  tint(b.atlas, SW.grey, () => {
    cube(b.atlas, deep - 0.04, 0.02, rw + 0.02, (INB + RACK.x + 0.04) / 2, RACK.y1 + 0.01, rz);
    for (let t = 1; t < 3; t += 1) rod(b.atlas, [RACK.x + 0.06, RACK.y1 - t * tier, RACK.z0], [RACK.x + 0.06, RACK.y1 - t * tier, RACK.z1], 0.012, 6);
  });
  // The switch panel forward of the rack, and its toggles.
  const sc = [INB - 0.02, MAIN + 1.3, RACK.z1 + 0.75];
  cabinet(b.atlas, sc, n, 0.3, 0.4, 0.02, SWITCHES, SW.grey);
  const rt = rightOf(n);
  for (let i = 0; i < 4; i += 1) {
    const at = along(sc, [rt, (25 / SWITCHES.w - 0.5) * 0.3], [UP, (0.5 - (40 + i * 30) / SWITCHES.h) * 0.4]);
    tint(b.atlas, SW.white2, () => rod(b.atlas, at, along(at, [n, 0.035], [UP, 0.01]), 0.005, 6));
  }
  // The handrails along the wall, aft of the door and forward of the rack under the switch panel.
  for (const [z0, z1, y] of [[AFT + 0.35, DOOR.z0 - 0.35, MAIN + 1.2], [RACK.z1 + 0.2, FORE - 0.3, MAIN + 0.9]]) {
    pipe(b.steel, [[INB - 0.07, y, z0], [INB - 0.07, y, z1]], 0.017, 8);
    for (const z of [z0 + 0.05, z1 - 0.05]) cube(b.steel, 0.07, 0.03, 0.03, INB - 0.035, y, z, ['+u']);
  }
  // The placard for the way to the bay, aft of the door.
  face(b.atlas, [INB - 0.004, MAIN + 1.6, DOOR.z0 - 0.3], n, 0.3, 0.066, BAY_SIGN);
  // A handrail along the outboard wall under the aft ports, between the galley and the lockers.
  const [h0, h1, hy] = [GALLEY.z1 + 0.3, LOCK.z0 - 0.3, MAIN + 0.75];
  pipe(b.steel, [[OUT + 0.07, hy, h0], [OUT + 0.07, hy, h1]], 0.017, 8);
  for (const z of [h0 + 0.05, (h0 + h1) / 2, h1 - 0.05]) cube(b.steel, 0.07, 0.03, 0.03, OUT + 0.035, hy, z, ['-u']);
}

// The red duct along the ceiling's inboard corner and down the forward bulkhead beside the airlock
// hatch (frame 24): ribbed, strapped in white, hung on brackets.
function duct(b) {
  const x = INB - 0.12;
  const y = CEIL - 0.15;
  const path = smoothPath([
    [x, y, AFT + 0.02],
    [x, y, FORE - 0.6],
    [x - 0.01, y - 0.05, FORE - 0.22],
    [x - 0.03, y - 0.35, FORE - 0.11],
    [x - 0.05, MAIN + 1.1, FORE - 0.1],
    [x - 0.1, MAIN + 0.62, FORE - 0.1],
    [x - 0.22, MAIN + 0.42, FORE - 0.06],
  ], 6);
  pipe(b.duct, path, 0.062, 10);
  // A rib every 0.11 m along it, every eighth a white strap.
  let walked = 0;
  let next = 0.06;
  let ribs = 0;
  for (let i = 1; i < path.length; i += 1) {
    const [a, c] = [path[i - 1], path[i]];
    const len = Math.hypot(...sub(c, a));
    while (len > 0 && next <= walked + len) {
      const p = along(a, [sub(c, a), (next - walked) / len]);
      const dir = sub(c, a).map((v) => (v / len) * 0.014);
      ribs += 1;
      const strap = ribs % 8 === 0;
      rod(strap ? b.plain : b.duct, sub(p, dir), along(p, [dir, 1]), strap ? 0.071 : 0.068, 10);
      next += 0.11;
    }
    walked += len;
  }
  // Hangers from the ceiling, and the collar where it goes into the bulkhead.
  for (let z = AFT + 0.5; z < FORE - 0.6; z += 1.8) cube(b.steel, 0.03, 0.1, 0.05, x, CEIL - 0.05, z);
  const end = path[path.length - 1];
  cube(b.plain, 0.18, 0.18, 0.06, end[0], end[1], FORE - 0.03);
}

// The forward bulkhead round the airlock hatch: the coaming through it, the padded ring round it
// with its red bands, the white cable run over it, the grab rails either side, its number and its
// placard.
function bulkhead(b) {
  const n = [0, 0, -1];
  const c = [HATCH.x, HATCH.y, FORE];
  band(b.frame, c, n, LOCKA.r, 0.1, 32, true);
  hoop(b.frame, along(c, [n, 0.02]), n, LOCKA.r + 0.03, 0.03, 0, TAU, 44, 8);
  hoop(b.plain, along(c, [n, 0.045]), n, LOCKA.r + 0.16, 0.045, 0, TAU, 48, 10);
  for (const a of [0.35, 1.2, 2.1, 3.6, 4.4, 5.3]) hoop(b.duct, along(c, [n, 0.045]), n, LOCKA.r + 0.16, 0.05, a, a + 0.12, 3, 10);
  // The white cable run over the top, clipped to the bulkhead.
  const R = LOCKA.r + 0.32;
  tint(b.atlas, SW.white2, () => hoop(b.atlas, along(c, [n, 0.05]), n, R, 0.04, 0.4, Math.PI - 0.4, 18, 8));
  for (const a of [0.55, 1.15, 1.95, 2.6]) {
    const at = along(c, [rightOf(n), Math.cos(a) * R], [UP, Math.sin(a) * R]);
    cube(b.steel, 0.05, 0.05, 0.05, at[0], at[1], FORE - 0.025);
  }
  // Grab rails either side, raked outward, on their feet.
  for (const side of [-1, 1]) {
    const lo = [HATCH.x + side * 0.74, MAIN + 0.35, FORE - 0.09];
    const hi = [HATCH.x + side * 0.92, MAIN + 1.3, FORE - 0.09];
    pipe(b.steel, [lo, hi], 0.022, 8);
    for (const p of [lo, hi]) cube(b.steel, 0.05, 0.05, 0.09, p[0], p[1], FORE - 0.045);
  }
  // The number 2 up to the right of the hatch, and the placard over it.
  face(b.atlas, [HATCH.x - 0.9, HATCH.y + 0.64, FORE - 0.004], n, 0.12, 0.16, NUMBER);
  face(b.atlas, [HATCH.x, CEIL - 0.16, FORE - 0.004], n, 0.34, 0.075, AIRLOCK_SIGN);
}

// A round hatch of radius r, built about its own middle facing -z: its face drawn with HATCH_FACE,
// its rim, its back, eight radial ribs, the hub with its window, the yellow handle over it, the
// actuator lever down to the latch circle, and (on the airlock's) the gauge to the left.
function hatchBody(into, r, gauge = true) {
  const n = [0, 0, -1];
  roundFace(into, [0, 0, 0], n, r, HATCH_FACE, 36);
  tint(into, SW.white, () => band(into, [0, 0, 0], n, r, 0.08, 36));
  tint(into, SW.cream, () => roundFace(into, [0, 0, 0.08], [0, 0, 1], r, HATCH_FACE, 20));
  tint(into, SW.cream, () => {
    for (let i = 0; i < 8; i += 1) {
      const t = ((i + 0.5) / 8) * TAU;
      const [cx, cy] = [Math.cos(t), Math.sin(t)];
      const mid = (0.13 + r * 0.82) / 2;
      block(into, [cx * mid, cy * mid, -0.014], [[cx, cy, 0], [-cy, cx, 0], [0, 0, 1]], [(r * 0.82 - 0.13) / 2, 0.014, 0.014], ['+w']);
    }
  });
  tint(into, SW.rubber, () => band(into, [0, 0, -0.06], n, 0.105, 0.06, 20));
  roundFace(into, [0, 0, -0.06], n, 0.105, HUB, 20);
  tint(into, SW.yellow, () => {
    rod(into, [-0.11, 0.2, -0.065], [0.11, 0.2, -0.065], 0.016, 8);
    for (const x of [-0.1, 0.1]) rod(into, [x, 0.2, -0.065], [x, 0.2, 0], 0.012, 6);
  });
  tint(into, SW.rubber, () => rod(into, [0, -0.06, -0.07], [0, -r * 0.52, -0.06], 0.014, 8));
  tint(into, SW.grey, () => rod(into, [0, -r * 0.52, -0.08], [0, -r * 0.52, -0.02], 0.028, 10));
  if (!gauge) return;
  const g = [r * 0.34, r * 0.34, -0.03];
  tint(into, SW.yellow, () => band(into, g, n, 0.052, 0.03, 16));
  roundFace(into, g, n, 0.052, GAUGE, 16);
}

// The airlock: its hatch on a hinge at its inboard edge, swinging into the chamber; the chamber
// behind it, with the side hatch's inner face, a grab rail and the pressure panel. Returns what the
// control moves.
function airlock(b, zone, mat) {
  // The part sits at the hatch's middle, so it is pointed at there.
  const part = new THREE.Group();
  part.name = 'twinhull-airlock';
  part.position.set(HATCH.x, HATCH.y, FORE);
  zone.add(part);
  const hinge = new THREE.Group();
  hinge.position.set(LOCKA.r + 0.04, 0, -0.01);
  part.add(hinge);
  const body = bin();
  hatchBody(body, HATCH.r);
  const leaf = mesh(hinge, body, mat, 'twinhull-airlock-hatch');
  leaf.position.set(-(LOCKA.r + 0.04), 0, 0);
  // An unseen box over the opening, so the hatch is easy to point at, shut or open.
  hitBox(part, 'twinhull-airlock-reach', 2 * LOCKA.r, 2 * LOCKA.r, 0.12, 0, 0, -0.06);
  // The chamber: its floor, ceiling and walls, and the back of the bulkhead.
  const [x0, x1, z0, z1] = [CHAMBER.x0, CHAMBER.x1, FORE, CHAMBER.z1];
  plate(b.tread, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], MAIN, 1);
  plate(b.plain, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], CEIL, -1);
  sheet(b.panel, [x0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], rectOf(z0, MAIN, z1, CEIL));
  sheet(b.panel, [x1, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], rectOf(z0, MAIN, z1, CEIL));
  sheet(b.panel, [0, 0, z1], [1, 0, 0], [0, 1, 0], [0, 0, -1], rectOf(x0, MAIN, x1, CEIL));
  sheet(b.panel, [0, 0, FORE + 0.1], [1, 0, 0], [0, 1, 0], [0, 0, 1], rectOf(x0, MAIN, x1, CEIL), [circle([HATCH.x, HATCH.y], LOCKA.r, 32)]);
  // The side hatch's inner face on the outboard wall, shut, turned to face into the chamber; its
  // coaming and its placard.
  const side = bin();
  hatchBody(side, SIDE.r, false);
  const sx = x0 + 0.092;
  for (let i = 0; i < side.position.length; i += 3) {
    const [x, y, z] = side.position.slice(i, i + 3);
    const [nx, ny, nz] = side.normal.slice(i, i + 3);
    b.atlas.position.push(sx - z, SIDE.y + y, SIDE.z + x);
    b.atlas.normal.push(-nz, ny, nx);
  }
  b.atlas.uv.push(...side.uv);
  hoop(b.frame, [x0 + 0.02, SIDE.y, SIDE.z], [1, 0, 0], SIDE.r + 0.03, 0.03, 0, TAU, 32, 6);
  face(b.atlas, [x0 + 0.004, CEIL - 0.13, SIDE.z], [1, 0, 0], 0.34, 0.075, SIDE_SIGN);
  // A grab rail on the inboard wall, the pressure panel on the forward wall.
  pipe(b.steel, [[x1 - 0.07, MAIN + 0.5, z0 + 0.3], [x1 - 0.07, MAIN + 1.7, z0 + 0.3]], 0.02, 8);
  for (const y of [MAIN + 0.55, MAIN + 1.65]) cube(b.steel, 0.07, 0.03, 0.03, x1 - 0.035, y, z0 + 0.3);
  cabinet(b.atlas, [-3.5, MAIN + 1.35, z1 - 0.02], [0, 0, -1], 0.4, 0.28, 0.02, PRESS, SW.grey);
  return { part, hinge, leaf, angle: 0, from: 0, count: 0, open: false };
}

// The ceiling lamps: a housing, the lens, the light; and the chamber's lens, unlit.
function lamps(b, zone) {
  const lights = LAYOUT.middeckLamps.map(([x, y, z]) => {
    cube(b.frame, 0.26, 0.04, 1.34, x, CEIL - 0.02, z);
    return strip(zone, b.lens, [x, y, z - 0.6], [x, y, z + 0.6], LAMPS.middeck, { power: POWER, reach: 9, decay: 1.4 });
  });
  cube(b.lens, 0.5, 0.02, 0.1, (CHAMBER.x0 + CHAMBER.x1) / 2, CEIL - 0.02, (FORE + CHAMBER.z1) / 2);
  return lights;
}

export function build({ zones }) {
  const zone = zones.middeck;
  const s = surfaces();
  const mat = atlasMaterial();
  const lens = basic('#F4F8FF');
  const b = { panel: bin(), tread: bin(), plain: bin(), frame: bin(), kick: bin(), steel: bin(), duct: bin(), dark: bin(), atlas: bin(), lens: bin() };
  shell(b);
  lockers(b);
  const glass = ports(b, zone);
  const status = avionics(b, zone);
  galley(b);
  patchPanel(b);
  inboard(b);
  duct(b);
  bulkhead(b);
  const airlockParts = airlock(b, zone, mat);
  const lights = lamps(b, zone);
  const materials = { ...s, atlas: mat, lens };
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `twinhull-middeck-${name}`);
  return { airlock: airlockParts, lamps: { lights, lens, lit: true }, status, glass, fill: fill(zone, 0.35) };
}

///////////////
// Controls
///////////////

// The airlock hatch swung from where it is to open (state.on) or shut, over the control's seconds.
function swing(own, p, state) {
  const lock = own?.airlock;
  if (!lock) return;
  const count = state?.count ?? 0;
  if (count !== lock.count) {
    lock.count = count;
    lock.from = lock.angle;
  }
  const to = state?.on ? OPEN : 0;
  lock.angle = lock.from + (to - lock.from) * smooth(Math.min(1, Math.max(0, p)));
  lock.hinge.rotation.y = lock.angle;
  lock.open = to > 0;
}

export const controls = [
  {
    id: 'middeck-airlock',
    part: 'twinhull-airlock',
    kind: 'hatch',
    label: 'Airlock hatch: swing it open onto the airlock',
    tip: (own) => (own?.airlock?.open ? 'Airlock hatch: swing it shut' : 'Airlock hatch: swing it open onto the airlock'),
    seconds: 1.8,
    move: (p, own, state) => swing(own, p, state),
  },
];

const LIT = new THREE.Color('#F4F8FF');
const DIM = new THREE.Color('#5A5E66');
const ALARM = new THREE.Color('#FF2A1A');
const QUIET = new THREE.Color('#3A0E0A');

// The fill on only while the owner is in the middeck; the lamps lit unless put out; the avionics'
// status lamp blinking while a session waits on the owner.
export function idle(t, own, drive = {}) {
  if (!own) return;
  gate({ middeck: own.fill }, drive);
  const lit = own.lamps?.lit !== false;
  for (const light of own.lamps?.lights ?? []) light.intensity = lit ? POWER : 0;
  own.lamps?.lens.color.copy(lit ? LIT : DIM);
  own.status?.material.color.copy(blink(t, drive.cloister, 0.3) ? ALARM : QUIET);
}

export function cockpit() {
  return {};
}

export { OPEN as AIRLOCK_OPEN };
