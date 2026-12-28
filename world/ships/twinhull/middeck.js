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
import { THREE, basic, canvasTex, fitFont, std, wrap } from '../../../storyboard/rig.js';
import { roundedBox, relief, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, MAIN, CEIL, BRIDGE, hullInside } from './plan.js';
import { FACE, COLOURS, LAMPS, bin, quad, block, cube, rod, pipe, disc, mesh, hitBox, surfaces, strip, fill, gate, hash, smooth, blink, unit } from './kit.js';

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
// from one picture, in a call for each of its finishes (atlasFinishes).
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
  duct: COLOURS.duct,
  slate: '#5C6268',
  sand: '#E0A05A',
  mist: '#B8BEC4',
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

// The atlas's three finishes, made once: `atlas` its moulded enamel, `fabric` the same picture on woven
// cloth (the bags, the straps, the netting, the duct, the padded ring), `bright` on brushed metal (the
// ladder's gold rails, the rack's tubes); `ceil`, the ceiling's panels, smoother than the
// walls; and `deck`, the floor's raised tread plate.
const WORN = { ship: 'twinhull', room: 'room', ahead: 0, grime: 0.16, chips: 0, relief: 0.1, spread: 0.2, dirt: '#3A3A36' };
let finishes = null;
function atlasFinishes() {
  if (finishes) return finishes;
  const paint = (pen) => {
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
  };
  // The picture drawn twice as fine, so its lettering stays sharp with the eye close to it.
  const map = canvasTex(W * 2, H * 2, (pen) => {
    pen.scale(2, 2);
    paint(pen);
  });
  const raised = relief(canvasTex(W, H, paint).image, { strength: 0.8 });
  const finish = (rough, metal, how) => {
    const material = std('#FFFFFF', { rough, metal, flat: false });
    material.map = map;
    if (raised) material.normalMap = raised;
    return wear(material, { ...WORN, ...how });
  };
  finishes = {
    atlas: finish(0.55, 0.06, { set: 'plastic', setScale: 0.45, setStrength: [0.7, 1.8, 1.2], mirror: 0.14 }),
    fabric: finish(0.92, 0, { set: 'canvas', setScale: 0.18, setStrength: [0.8, 2.2, 0.8] }),
    bright: finish(0.36, 0.65, { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.5 }),
    ceil: wear(std(COLOURS.panel, { rough: 0.6, metal: 0.05, flat: false }), { ...WORN, grime: 0.08, fill: 3, set: 'plastic', setScale: 0.6, setStrength: [0.4, 1.2, 0.8] }),
    deck: wear(std(COLOURS.floor, { rough: 0.6, metal: 0.3, flat: false }), { ...WORN, grime: 0.35, fill: 1.4, set: 'plate', setScale: 0.7, setStrength: [0.7, 1.6, 1], mirror: 0.12 }),
  };
  return finishes;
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

// A moulded slab whose front, w by h, is centred on c facing n, running d back from there, its edges
// and corners rounded to `r`. Its front is drawn with `front` (or the `part` of it), its sides in the
// swatch `side`; without either it takes its material's own colour. What faces away is left off.
function slab(into, c, n, w, h, d, r, { front = null, part, side = null, steps = 1 } = {}) {
  const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : rightOf(n);
  const v = cross(n, u);
  const { position: { array: at }, normal: { array: turn } } = roundedBox(w, h, d, Math.min(r, d * 0.45), steps).attributes;
  const plain = side ? uvAt(side, 0.5, 0.5) : [0, 0];
  const [a0, b0, a1, b1] = part ?? [0, 0, 1, 1];
  for (let i = 0; i < at.length; i += 9) {
    const facing = (turn[i + 2] + turn[i + 5] + turn[i + 8]) / 3;
    if (facing < -0.5) continue;
    for (let k = i; k < i + 9; k += 3) {
      into.position.push(...along(c, [u, at[k]], [v, at[k + 1]], [n, at[k + 2] - d / 2]));
      into.normal.push(...along([0, 0, 0], [u, turn[k]], [v, turn[k + 1]], [n, turn[k + 2]]));
      into.uv.push(...(front && facing > 0.5 ? uvAt(front, a0 + (a1 - a0) * (at[k] / w + 0.5), b0 + (b1 - b0) * (at[k + 1] / h + 0.5)) : plain));
    }
  }
}

// A cabinet or a panel: a slab with a drawn front.
const cabinet = (into, c, n, w, h, d, front, side, r = 0.008, steps = 1) => slab(into, c, n, w, h, d, r, { front, side, steps });

// A part turned on a lathe about the axis `n` through c: `profile` is [radius, how far out along n]
// from the axis outward and back, its corners smooth where they turn less than `crease`. Drawn with
// the circle of radius R inscribed in `reg`, or in a swatch; `from` and `to` cut it to an arc.
function turned(into, c, n, profile, { sides = 24, swatch = null, reg = null, R = 1, crease = 0.95, from = 0, to = TAU } = {}) {
  const u = unit(Math.abs(n[1]) > 0.9 ? cross(n, [0, 0, 1]) : cross(UP, n));
  const v = cross(n, u);
  const faces = profile.slice(1).map(([r, o], k) => unit([profile[k][1] - o, r - profile[k][0], 0]));
  const lean = (k, own) => {
    const other = faces[k];
    return other && dotOf(other, faces[own]) > Math.cos(crease) ? unit(along(other, [faces[own], 1])) : faces[own];
  };
  const plain = swatch ? uvAt(swatch, 0.5, 0.5) : [0, 0];
  const put = (i, k, face) => {
    const t = from + ((to - from) * i) / sides;
    const [r, o] = profile[k];
    const [nr, no] = lean(k === face ? face - 1 : face + 1, face);
    const ray = along([0, 0, 0], [u, Math.cos(t)], [v, Math.sin(t)]);
    into.position.push(...along(c, [ray, r], [n, o]));
    into.normal.push(...along([0, 0, 0], [ray, nr], [n, no]));
    into.uv.push(...(reg ? uvAt(reg, 0.5 + (0.5 * r * Math.cos(t)) / R, 0.5 + (0.5 * r * Math.sin(t)) / R) : plain));
  };
  for (let i = 0; i < sides; i += 1) {
    for (let k = 0; k < faces.length; k += 1) {
      if (profile[k + 1][0] > 0) for (const [di, dk] of [[0, 0], [0, 1], [1, 1]]) put(i + di, k + dk, k);
      if (profile[k][0] > 0) for (const [di, dk] of [[0, 0], [1, 1], [1, 0]]) put(i + di, k + dk, k);
    }
  }
}
// Profiles for it: a tube of radius `t` bent round at R, its near half or the whole of it; a dome.
const ringProfile = (R, t, whole = false, steps = whole ? 12 : 6) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = Math.PI - ((whole ? TAU : Math.PI) * i) / steps;
  return [R + t * Math.cos(a), t * Math.sin(a)];
});
const domeProfile = (r, high, foot = 0, steps = 3) => Array.from({ length: steps + 1 }, (_, i) => [r * Math.sin((i / steps) * (Math.PI / 2)), foot + high * Math.cos((i / steps) * (Math.PI / 2))]);

// A rod from a to b with rounded ends: a bottle, a toggle, a lever.
function capped(into, a, b, r, swatch, { dome = r * 0.6, sides = 12 } = {}) {
  const n = sub(b, a);
  const long = Math.hypot(...n);
  const end = domeProfile(r, dome, long - dome);
  turned(into, a, unit(n), [...end, ...domeProfile(r, dome).reverse().map(([x, o]) => [x, dome - o])], { sides, swatch });
}

// A screw's or a bolt's head.
const bolt = (into, c, n, r, swatch = null) => turned(into, c, n, [[0, r * 0.6], [r * 0.7, r * 0.45], [r, 0]], { sides: 8, swatch });

// A rail from a to b standing `off` the wall that faces n, bent round at both ends into the wall, with
// a flange at each foot (made in `foot`, where one is given).
function wallRail(into, a, b, n, off, r, { bend = 0.045, swatch = null, foot = null } = {}) {
  const way = unit(sub(b, a));
  const corner = (p, dir) => [0, 1, 2, 3, 4].map((i) => {
    const t = i / 4;
    return along(p, [n, -bend * (1 - t) ** 2], [dir, bend * t * t]);
  });
  const points = [along(a, [n, -off]), ...corner(a, way), ...corner(b, way.map((x) => -x)).reverse(), along(b, [n, -off])];
  const draw = () => pipe(into, points, r);
  if (swatch) tint(into, swatch, draw);
  else draw();
  if (foot) for (const p of [points[0], points[points.length - 1]]) turned(foot, p, n, [[r, 0.012], [r * 1.9, 0.009], [r * 2.2, 0.004], [r * 2.2, 0]], { sides: 16 });
}

// A corrugated hose along a curve, a rib every 0.11 m, every eighth one a white strap.
function hose(into, points, r, crest, strap, sides = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  curve.arcLengthDivisions = 400;
  const long = curve.getLength();
  const rings = [[0, r, SW.duct]];
  for (let at = 0.06, rib = 1; at < long - 0.03; at += 0.11, rib += 1) {
    const white = rib % 8 === 0;
    const tone = white ? SW.white2 : SW.duct;
    const high = white ? strap : crest;
    rings.push([at - 0.024, r, SW.duct], [at - 0.011, high, tone], [at + 0.011, high, tone], [at + 0.024, r, tone]);
  }
  rings.push([long, r, SW.duct]);
  let side = null;
  const made = rings.map(([at, radius], i) => {
    const p = curve.getPointAt(Math.min(1, at / long)).toArray();
    const dir = curve.getTangentAt(Math.min(1, at / long)).toArray();
    side ??= cross(dir, UP);
    side = unit(along(side, [dir, -dotOf(side, dir)]));
    const up = cross(dir, side);
    // The slope the skin has here, from the ring before to the ring after.
    const [before, after] = [rings[Math.max(0, i - 1)], rings[Math.min(rings.length - 1, i + 1)]];
    const slope = (after[1] - before[1]) / (after[0] - before[0]);
    return Array.from({ length: sides + 1 }, (_, k) => {
      const t = ((k % sides) / sides) * TAU;
      const out = along([0, 0, 0], [side, Math.cos(t)], [up, Math.sin(t)]);
      return { p: along(p, [out, radius]), n: unit(along(out, [dir, -slope])), out };
    });
  });
  for (let i = 1; i < made.length; i += 1) {
    tint(into, rings[i][2], () => {
      for (let k = 0; k < sides; k += 1) {
        const four = [made[i - 1][k], made[i][k], made[i][k + 1], made[i - 1][k + 1]];
        quad(into, four.map(({ p }) => p), along(four[0].out, [four[2].out, 1]), undefined, four.map(({ n }) => n));
      }
    });
  }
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
  // The joints between the floor's plates.
  for (let z = AFT + 1.2; z < FORE - 0.3; z += 1.2) cube(b.dark, INB - OUT, 0.002, 0.008, MD.x, MAIN + 0.0005, z, ['-v']);
  cube(b.dark, 0.008, 0.002, FORE - AFT, MD.x, MAIN + 0.0005, (AFT + FORE) / 2, ['-v']);
  // The outboard wall, round the lockers' two openings and the six ports.
  const ports = LAYOUT.ports.map((z) => circle([z, PORT.y], PORT.r, 32));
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
  const trim = (y, z, w, h) => slab(b.frame, [INB - 0.02, y, z], [-1, 0, 0], w, h, 0.03, 0.012, { steps: 2 });
  for (const z of [DOOR.z0 - t / 2, DOOR.z1 + t / 2]) trim((MAIN + DOOR.top + t) / 2, z, t, DOOR.top - MAIN + t);
  trim(DOOR.top + t / 2, LAYOUT.doors.z, DOOR.z1 - DOOR.z0, t);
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
  const seams = [];
  for (let z = AFT + 0.6; z < FORE - 0.3; z += 0.75) if (BEAMS.every((q) => Math.abs(q - z) > 0.12)) seams.push(z);
  for (const z of seams) cube(b.dark, INB - OUT - 0.1, 0.006, 0.02, MD.x, CEIL - 0.003, z);
  // The panels between them, each a moulded pan a few millimetres proud of the seams.
  const rows = [[AFT, 0.01], ...seams.map((z) => [z, 0.006]), ...BEAMS.map((z) => [z, 0.05]), [FORE, 0.01]].sort((p, q) => p[0] - q[0]);
  const columns = [OUT, MD.x - 0.7, MD.x + 0.7, INB];
  for (let i = 1; i < rows.length; i += 1) {
    const [z0, z1] = [rows[i - 1][0] + rows[i - 1][1], rows[i][0] - rows[i][1]];
    for (let k = 1; k < columns.length; k += 1) {
      const [xa, xb] = [columns[k - 1] + 0.006, columns[k] - 0.006];
      slab(b.ceil, [(xa + xb) / 2, CEIL - 0.009, (z0 + z1) / 2], [0, -1, 0], xb - xa, z1 - z0, 0.03, 0.01);
    }
  }
  for (const x of [MD.x - 0.7, MD.x + 0.7]) cube(b.dark, 0.02, 0.006, FORE - AFT - 0.2, x, CEIL - 0.003, (AFT + FORE) / 2);
  cube(b.lens, 0.07, 0.016, FORE - AFT - 0.9, MD.x - 0.4, CEIL - 0.008, (AFT + FORE) / 2);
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
        slab(b.atlas, [x, y, z], n, span - 0.022, PITCH - 0.022, 0.028, 0.009, { front: LOCKERS, part: [c / LOCK.cols, 1 - (row + 1) / 6, (c + 1) / LOCK.cols, 1 - row / 6], side: tray ? SW.grey : SW.white });
        if (tray) trayLoad(b, x, y, z, c);
        else {
          // Its hinge pin along the top and its latch at the foot, where the picture draws them.
          rod(b.steel, [x + 0.002, y + PITCH * 0.4, z - span * 0.42], [x + 0.002, y + PITCH * 0.4, z + span * 0.42], 0.007);
          cube(b.steel, 0.016, 0.022, 0.075, x + 0.006, y - PITCH * 0.39, z, ['-u']);
        }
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
      capped(b.atlas, [x + 0.035, yb, z + dz - 0.04], [x + 0.035, yb, z + dz + 0.04], 0.03, tone, { dome: 0.014, sides: 16 });
      capped(b.atlas, [x + 0.035, yb, z + dz + 0.03], [x + 0.035, yb, z + dz + 0.052], 0.016, SW.white2, { dome: 0.004 });
    } else {
      slab(b.atlas, [x + 0.031, y - 0.01, z + dz], [1, 0, 0], 0.07, 0.09 + 0.03 * hash(k + 3), 0.03, 0.013, { side: tone, steps: 2 });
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
    turned(b.frame, c, n, [[PORT.r, -0.09], [PORT.r, 0.004], [PORT.r + 0.003, 0.009], [PORT.r + 0.008, 0.011], [rim - 0.009, 0.011], [rim - 0.003, 0.008], [rim, 0]], { sides: 32 });
    for (let i = 0; i < 8; i += 1) {
      const t = ((i + 0.5) / 8) * TAU;
      bolt(b.steel, [OUT + 0.011, PORT.y + Math.sin(t) * (PORT.r + 0.023), z + Math.cos(t) * (PORT.r + 0.023)], n, 0.009);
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
  cabinet(b.atlas, cu, n, w, hu, deep, AV_UPPER, SW.blue, 0.016, 2);
  cabinet(b.atlas, [AVIONICS.face, (lower[0] + lower[1]) / 2, z], n, w, lower[1] - lower[0], deep, AV_LOWER, SW.blue, 0.016, 2);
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
  // The connector in its collar, the fan's guard rings, the screws, the power toggle.
  turned(b.atlas, on(214, 52), n, [[0.03, 0.006], [0.034, 0.014], [0.044, 0.014], [0.05, 0.006], [0.05, 0]], { swatch: SW.rubber });
  turned(b.atlas, on(214, 52), n, [[0, 0.03], [0.02, 0.03], [0.026, 0.024], [0.026, 0]], { swatch: SW.red, sides: 18 });
  for (const r of [0.036, 0.072, 0.112]) turned(b.bright, on(70, 72, 0.003), n, ringProfile(r, 0.005, false, 4), { swatch: SW.grey, sides: 28 });
  bolt(b.bright, on(70, 72), n, 0.014, SW.grey);
  for (const [px, py] of [[12, 12], [268, 12], [12, 420], [268, 420]]) bolt(b.bright, on(px, py), n, 0.011, SW.grey);
  capped(b.bright, on(47, 0.83 * AV_UPPER.h + 28), on(47, 0.83 * AV_UPPER.h + 18, 0.035), 0.007, SW.grey);
  // The status lamp between the fan and the connector: dark, blinking red while a session waits on
  // the owner.
  const lamp = new THREE.Mesh(roundedBox(0.014, 0.034, 0.05, 0.006), basic('#3A0E0A'));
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
    wallRail(b.atlas, [x + 0.05, handle, a + 0.05], [x + 0.05, handle, c - 0.05], n, 0.034, 0.011, { bend: 0.022, swatch: SW.white2 });
    // The oven's three dials, where the picture draws them; seen from the room, its left is forward.
    for (let i = 0; i < 3; i += 1) turned(b.atlas, [x + 0.018, fy + fh * (0.5 - 18 / OVEN.h), c - ((c - a) * (22 + i * 20)) / OVEN.w], n, [[0, 0.017], [0.013, 0.017], [0.018, 0.013], [0.021, 0.002], [0.024, 0]], { swatch: SW.rubber, sides: 16 });
  }
  const [d0, d1] = [z0 + 0.95, z1 - 0.03];
  for (const dy of [fy + fh / 4, fy - fh / 4]) cabinet(b.atlas, [x + 0.016, dy, (d0 + d1) / 2], n, d1 - d0, fh / 2 - 0.02, 0.018, DRAWER, SW.galley);
  for (const dy of [fy + fh / 4, fy - fh / 4]) wallRail(b.bright, [x + 0.04, dy - fh * 0.11, (d0 + d1) / 2 - 0.19], [x + 0.04, dy - fh * 0.11, (d0 + d1) / 2 + 0.19], n, 0.026, 0.008, { bend: 0.016, swatch: SW.grey });
  // The counter, and its lip.
  cube(b.steel, deep + 0.03, 0.035, z1 - z0 + 0.02, (OUT + x + 0.03) / 2, GALLEY.top + 0.0175, (z0 + z1) / 2);
  cube(b.steel, 0.012, 0.03, z1 - z0 + 0.02, x + 0.03, GALLEY.top + 0.05, (z0 + z1) / 2);
  // The water dispenser on the wall over the counter, its nozzle and its drip tray.
  const wz = z1 - 0.32;
  const wy = GALLEY.top + 0.3;
  cabinet(b.atlas, [OUT + 0.2, wy, wz], n, 0.3, 0.36, 0.2, DISPENSER, SW.white, 0.018, 2);
  for (let i = 0; i < 3; i += 1) {
    // Its three buttons, each drawn with its own piece of the picture.
    const [a0, a1] = [(12 + i * 34) / DISPENSER.w, (40 + i * 34) / DISPENSER.w];
    slab(b.atlas, [OUT + 0.21, wy + 0.18 - (72 / DISPENSER.h) * 0.36, wz - ((a0 + a1) / 2 - 0.5) * 0.3], n, 0.07, 0.05, 0.014, 0.006, { front: DISPENSER, part: [a0 + 0.02, 1 - 80 / DISPENSER.h, a1 - 0.02, 1 - 64 / DISPENSER.h], side: SW.grey });
  }
  capped(b.bright, [OUT + 0.17, wy - 0.17, wz], [OUT + 0.17, wy - 0.23, wz], 0.012, SW.grey, { dome: 0.003 });
  tint(b.atlas, SW.rubber, () => cube(b.atlas, 0.16, 0.015, 0.22, OUT + 0.18, GALLEY.top + 0.043, wz));
  // The cabinet above: its body, its front of food trays, the packets and bottles on them.
  const top = [GALLEY.top + 0.52, CEIL - 0.03];
  const ux = OUT + 0.45;
  const wide = z1 - z0;
  const high = top[1] - top[0];
  const uc = [ux, (top[0] + top[1]) / 2, (z0 + z1) / 2];
  cabinet(b.atlas, uc, n, wide, high, ux - OUT, TRAYFRONT, SW.galley, 0.016, 2);
  const rt = rightOf(n);
  for (let i = 0; i < 4; i += 1) {
    for (let k = 0; k < 2; k += 1) {
      // Tray (i, k) of the front as TRAYFRONT draws it.
      const a = (6 + i * 86 + 41) / TRAYFRONT.w;
      const bb = 1 - (28 + k * 62 + 29) / TRAYFRONT.h;
      const at = along(uc, [rt, (a - 0.5) * wide], [UP, (bb - 0.5) * high]);
      const kk = i * 5 + k * 3;
      const tone = [SW.orange, SW.red, SW.tan, SW.amber, SW.white2][Math.floor(hash(kk) * 5)];
      slab(b.atlas, [at[0] + 0.03, at[1] - 0.01, at[2] - 0.05], n, 0.06, 0.1, 0.03, 0.013, { side: tone, steps: 2 });
      if (hash(kk + 7) < 0.6) capped(b.atlas, [at[0] + 0.03, at[1] - 0.02, at[2] + 0.02], [at[0] + 0.03, at[1] - 0.02, at[2] + 0.11], 0.026, SW.white2, { dome: 0.012, sides: 16 });
    }
  }
}

// The cable patch panel on the aft bulkhead beside the galley, and two cables looped down from it.
function patchPanel(b) {
  const n = [0, 0, 1];
  const c = [-3.38, MAIN + 1.3, AFT + 0.05];
  cabinet(b.atlas, c, n, 0.7, 0.65, 0.05, PATCH, SW.rubber, 0.01, 2);
  const jack = (col, row) => [c[0] + ((34 + col * 35) / PATCH.w - 0.5) * 0.7, c[1] + (0.5 - (62 + row * 42) / PATCH.h) * 0.65, c[2] + 0.01];
  const out = (p) => [p[0], p[1], p[2] + 0.05];
  // A collar round every jack, in the colour the picture gives it.
  const collars = [SW.yellow, SW.red, SW.black, SW.yellow, SW.red, SW.white];
  for (let r = 0; r < 5; r += 1) {
    for (let k = 0; k < 7; k += 1) {
      const [x, y] = jack(k, r);
      turned(b.atlas, [x, y, c[2]], n, [[0.015, 0.002], [0.018, 0.012], [0.027, 0.011], [0.031, 0]], { sides: 14, swatch: collars[(r + k * (r % 2 ? 1 : 2)) % collars.length] });
    }
  }
  const loops = [
    [jack(1, 4), [-3.62, MAIN + 0.55, AFT + 0.16], [-3.36, MAIN + 0.42, AFT + 0.2], jack(4, 4), SW.yellow],
    [jack(2, 3), [-3.18, MAIN + 0.62, AFT + 0.12], [-2.98, MAIN + 0.7, AFT + 0.14], jack(6, 3), SW.white2],
  ];
  for (const [a, m1, m2, e, tone] of loops) {
    tint(b.atlas, tone, () => pipe(b.atlas, smoothPath([a, out(a), m1, m2, out(e), e], 4), 0.008, 6));
    for (const p of [a, e]) capped(b.atlas, p, out(p), 0.014, SW.black, { dome: 0.006 });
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
  const tall = e1 - e0;
  turned(b.atlas, [ex, e0, ez], UP, [[0, tall + 0.012], [0.022, tall + 0.012], [0.036, tall + 0.004], [0.052, tall - 0.012], [0.062, tall - 0.032], [0.065, tall - 0.055], [0.065, 0.016], [0.06, 0.005], [0.05, 0], [0, 0]], { swatch: SW.red, sides: 28 });
  tint(b.atlas, SW.black, () => {
    rod(b.atlas, [ex, e1, ez], [ex, e1 + 0.07, ez], 0.022, 8);
    rod(b.atlas, [ex + 0.01, e1 + 0.07, ez], [ex - 0.08, e1 + 0.06, ez], 0.009, 10);
    pipe(b.atlas, smoothPath([[ex, e1 + 0.06, ez + 0.02], [ex - 0.05, e1 - 0.05, ez + 0.07], [ex - 0.07, e0 + 0.1, ez + 0.06]], 4), 0.009, 6);
  });
  face(b.atlas, [ex - 0.066, (e0 + e1) / 2 - 0.02, ez], n, 0.06, 0.12, EXTLABEL);
  for (const y of [e0 + 0.08, e1 - 0.1]) cube(b.steel, 0.1, 0.03, 0.15, INB - 0.06, y, ez, ['+u']);
  // The gold ladder rails, standing off the wall on brackets, and the bags strapped between them.
  const railX = INB - 0.08;
  const rails = [DOOR.z1 + 0.56, DOOR.z1 + 1.0];
  const [r0, r1] = [MAIN + 0.12, CEIL - 0.28];
  for (const z of rails) {
    wallRail(b.bright, [railX, r0, z], [railX, r1, z], n, INB - railX, 0.019, { swatch: SW.brass, foot: b.steel });
    for (const y of [MAIN + 0.3, MAIN + 1.05, MAIN + 1.75]) cube(b.steel, 0.08, 0.04, 0.03, INB - 0.04, y, z, ['+u']);
  }
  const bz = (rails[0] + rails[1]) / 2;
  for (const [y, h] of [[MAIN + 0.68, 0.3], [MAIN + 1.4, 0.36]]) {
    slab(b.fabric, [INB - 0.15, y, bz], n, 0.34, h, 0.15, 0.055, { side: SW.beige, steps: 4 });
    cabinet(b.atlas, [INB - 0.153, y + 0.02, bz], n, 0.12, 0.08, 0.006, BAGCARD, SW.white2, 0.002);
    webbing(b.fabric, [INB, y + h / 2 - 0.075, bz], n, 0.34, 0.15, 0.055, 0.03, SW.tan);
  }
  // The mesh rack: three pockets of netting, their bellies out, white webbing along their tops, a
  // shelf under each; its end frames, top and legs.
  const rz = (RACK.z0 + RACK.z1) / 2;
  const rw = RACK.z1 - RACK.z0;
  const rh = RACK.y1 - RACK.y0;
  const tier = rh / 3;
  // The dark board at its back.
  tint(b.atlas, SW.slate, () => quad(b.atlas, [[INB - 0.012, RACK.y0, RACK.z0], [INB - 0.012, RACK.y0, RACK.z1], [INB - 0.012, RACK.y1, RACK.z1], [INB - 0.012, RACK.y1, RACK.z0]], [-1, 0, 0]));
  for (let t = 0; t < 3; t += 1) {
    const y0 = RACK.y1 - (t + 1) * tier;
    const [xt, yt] = [RACK.x + 0.06, y0 + tier - 0.02];  // the pocket's top, in against the frame
    const [xb, yb] = [RACK.x, y0 + 0.02];                // its belly, out
    pocket(b, [xb, yb], [xt, yt], [RACK.z0, RACK.z1], t);
    slab(b.fabric, [xt - 0.0225, yt + 0.005, rz], n, rw, 0.035, 0.035, 0.014, { side: SW.white2, steps: 2 });
    tint(b.atlas, SW.rubber, () => cube(b.atlas, INB - xb, 0.025, rw, (INB + xb) / 2, y0, rz));
  }
  // Its ends are netting too, in a frame of tube; the legs, the top.
  const deep = INB - RACK.x;
  for (const [z, nz] of [[RACK.z0, -1], [RACK.z1, 1]]) {
    for (let t = 0; t < 3; t += 1) {
      const y0 = RACK.y1 - (t + 1) * tier;
      const at = (a, v) => [INB + (RACK.x + 0.06 * v - INB) * a, y0 + tier * v, z];
      tint(b.fabric, SW.white2, () => net(b.fabric, at, () => [0, 0, nz], deep, tier));
    }
    tint(b.bright, SW.grey, () => {
      pipe(b.bright, [[INB, RACK.y0, z], [RACK.x, RACK.y0, z], [RACK.x + 0.06, RACK.y1, z], [INB, RACK.y1, z]], 0.014, 12);
      rod(b.bright, [RACK.x + 0.03, MAIN, z], [RACK.x + 0.03, RACK.y0, z], 0.016, 12);
    });
    turned(b.bright, [RACK.x + 0.03, MAIN, z], UP, [[0.016, 0.014], [0.03, 0.01], [0.034, 0.004], [0.034, 0]], { swatch: SW.grey, sides: 16 });
  }
  tint(b.bright, SW.grey, () => {
    cube(b.bright, deep - 0.04, 0.02, rw + 0.02, (INB + RACK.x + 0.04) / 2, RACK.y1 + 0.01, rz);
    for (let t = 1; t < 3; t += 1) rod(b.bright, [RACK.x + 0.06, RACK.y1 - t * tier, RACK.z0], [RACK.x + 0.06, RACK.y1 - t * tier, RACK.z1], 0.012, 6);
  });
  // The switch panel forward of the rack, and its toggles.
  const sc = [INB - 0.02, MAIN + 1.3, RACK.z1 + 0.75];
  cabinet(b.atlas, sc, n, 0.3, 0.4, 0.02, SWITCHES, SW.grey);
  const rt = rightOf(n);
  for (let i = 0; i < 4; i += 1) {
    const at = along(sc, [rt, (25 / SWITCHES.w - 0.5) * 0.3], [UP, (0.5 - (40 + i * 30) / SWITCHES.h) * 0.4]);
    turned(b.bright, at, n, [[0.006, 0.006], [0.011, 0.005], [0.013, 0]], { swatch: SW.grey, sides: 12 });
    capped(b.atlas, at, along(at, [n, 0.035], [UP, 0.01]), 0.006, SW.white2);
  }
  // The handrails along the wall, aft of the door and forward of the rack under the switch panel.
  for (const [z0, z1, y] of [[AFT + 0.35, DOOR.z0 - 0.35, MAIN + 1.2], [RACK.z1 + 0.2, FORE - 0.3, MAIN + 0.9]]) {
    wallRail(b.steel, [INB - 0.07, y, z0], [INB - 0.07, y, z1], n, 0.07, 0.017, { foot: b.steel });
  }
  // The placard for the way to the bay, aft of the door.
  cabinet(b.atlas, [INB - 0.006, MAIN + 1.6, DOOR.z0 - 0.3], n, 0.3, 0.066, 0.01, BAY_SIGN, SW.white2, 0.003);
  // A handrail along the outboard wall under the aft ports, between the galley and the lockers.
  const [h0, h1, hy] = [GALLEY.z1 + 0.3, LOCK.z0 - 0.3, MAIN + 0.75];
  wallRail(b.steel, [OUT + 0.07, hy, h0], [OUT + 0.07, hy, h1], [1, 0, 0], 0.07, 0.017, { foot: b.steel });
  cube(b.steel, 0.07, 0.03, 0.03, OUT + 0.035, hy, (h0 + h1) / 2, ['-u']);
}

// A strap of webbing `high` wide round a bag that stands on the wall at c facing n: over its sides and
// its front, round its rounded corners.
function webbing(into, c, n, w, d, r, high, swatch) {
  const u = rightOf(n);
  const [hw, hd] = [w / 2 + 0.003, d + 0.003];
  const run = [[-hw, 0, -1, 0]];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 5; i += 1) {
      const t = ((side < 0 ? i : 5 - i) / 5) * (Math.PI / 2);
      run.push([side * (hw - r + r * Math.cos(t)), hd - r + r * Math.sin(t), side * Math.cos(t), Math.sin(t)]);
    }
  }
  run.push([hw, 0, 1, 0]);
  const at = ([a, o], y, lift = 0, [, , na, no] = [0, 0, 0, 0]) => along(c, [u, a - na * lift], [n, o - no * lift], [UP, y]);
  tint(into, swatch, () => {
    for (let i = 1; i < run.length; i += 1) {
      const [p, q] = [run[i - 1], run[i]];
      const [np, nq] = [p, q].map(([, , a, o]) => along([0, 0, 0], [u, a], [n, o]));
      quad(into, [at(p, -high / 2), at(q, -high / 2), at(q, high / 2), at(p, high / 2)], along(np, [nq, 1]), undefined, [np, nq, nq, np]);
      for (const s of [-1, 1]) quad(into, [at(p, (s * high) / 2), at(q, (s * high) / 2), at(q, (s * high) / 2, 0.006, q), at(p, (s * high) / 2, 0.006, p)], [0, s, 0]);
    }
  });
}

// Netting over a surface: `at` gives its point and `lean` its normal at [a, v], both 0 to 1 along its
// `long` metres and up its `high`; the strands cross in diamonds `cell` wide, in a woven border.
function net(into, at, lean, long, high, cell = 0.07, wide = 0.0065) {
  // A ribbon from [s0, t0] to [s1, t1], in metres along the surface.
  const ribbon = ([s0, t0], [s1, t1], w, steps) => {
    const upright = Math.abs(t1 - t0) > 1e-6;
    const [ds, dt] = upright ? [w / 2, 0] : [0, w / 2];
    const clip = (x) => Math.min(1, Math.max(0, x));
    for (let i = 0; i < steps; i += 1) {
      const [p, q] = [i / steps, (i + 1) / steps].map((f) => [s0 + (s1 - s0) * f, t0 + (t1 - t0) * f]);
      const four = [[p, -1], [p, 1], [q, 1], [q, -1]].map(([[x, y], k]) => [clip((x + k * ds) / long), clip((y + k * dt) / high)]);
      const ns = four.map((f) => lean(...f));
      quad(into, four.map((f) => at(...f)), ns[0], undefined, ns);
    }
  };
  for (let k = cell / 2; k < long + high; k += cell) {
    // One strand leaning each way: s from k down to k less the height, cut to the surface.
    const [t0, t1] = [Math.max(0, k - long), Math.min(high, k)];
    if (t1 - t0 < 0.01) continue;
    const steps = Math.max(1, Math.round((t1 - t0) / 0.1));
    ribbon([k - t0, t0], [k - t1, t1], wide, steps);
    ribbon([long - k + t0, t0], [long - k + t1, t1], wide, steps);
  }
  for (const edge of [0.008, long - 0.008]) ribbon([edge, 0], [edge, high], 0.018, 8);
  ribbon([0, 0.008], [long, 0.008], 0.018, 12);
}

// A pocket of netting that bellies out from its foot [x, y] to its top, between z0 and z1, and the soft
// packs stowed in it, a few with a red tag.
function pocket(b, [xb, yb], [xt, yt], [z0, z1], seed) {
  const at = (a, v) => {
    const belly = v < 0.25 ? 0.55 + 0.45 * Math.sin((v / 0.25) * (Math.PI / 2)) : Math.max(0, Math.cos(((v - 0.25) / 0.75) * (Math.PI / 2))) ** 0.8;
    const swell = belly * (0.62 + 0.38 * Math.sqrt(Math.max(0, Math.sin(Math.PI * a)))) * (0.94 + 0.06 * Math.cos(a * TAU * 4));
    return [xt + (xb - xt) * swell, yb + (yt - yb) * v, z0 + (z1 - z0) * a];
  };
  const lean = (a, v) => {
    const e = 0.02;
    const n = unit(cross(sub(at(Math.min(1, a + e), v), at(Math.max(0, a - e), v)), sub(at(a, Math.min(1, v + e)), at(a, Math.max(0, v - e)))));
    return n[0] > 0 ? n.map((x) => -x) : n;
  };
  tint(b.fabric, SW.white2, () => net(b.fabric, at, lean, z1 - z0, yt - yb));
  const tones = [SW.cream, SW.beige, SW.mist, SW.sand, SW.white2, SW.tan];
  const packs = 8;
  const each = (z1 - z0 - 0.06) / packs;
  for (let i = 0; i < packs; i += 1) {
    const k = seed * 17 + i;
    const high = (yt - yb) * (0.56 + 0.32 * hash(k + 2));
    const wide = each * (0.86 + 0.12 * hash(k + 1));
    const front = xt + 0.004 + 0.03 * hash(k + 5);
    const z = z0 + 0.03 + (i + 0.5) * each;
    slab(b.fabric, [front, yb + 0.012 + high / 2, z], [-1, 0, 0], wide, high, 0.17, 0.035, { side: tones[Math.floor(hash(k) * tones.length)], steps: 2 });
    if (hash(k + 4) < 0.5) tint(b.atlas, SW.red, () => face(b.atlas, [front - 0.001, yb + high * 0.72, z + 0.02], [-1, 0, 0], 0.05, 0.028, SW.red));
  }
}

// The red duct along the ceiling's inboard corner and down the forward bulkhead beside the airlock
// hatch (frame 24): ribbed, strapped in white, hung on brackets.
function duct(b) {
  const x = INB - 0.12;
  const y = CEIL - 0.15;
  const path = [
    [x, y, AFT],
    [x, y, FORE - 0.6],
    [x - 0.01, y - 0.05, FORE - 0.22],
    [x - 0.03, y - 0.35, FORE - 0.11],
    [x - 0.05, MAIN + 1.1, FORE - 0.1],
    [x - 0.1, MAIN + 0.62, FORE - 0.1],
    [x - 0.22, MAIN + 0.42, FORE - 0.06],
  ];
  hose(b.fabric, path, 0.06, 0.068, 0.071);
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
  turned(b.frame, c, n, [[LOCKA.r, -0.1], [LOCKA.r, 0.02]], { sides: 32 });
  turned(b.frame, along(c, [n, 0.02]), n, ringProfile(LOCKA.r + 0.03, 0.03, false, 8), { sides: 64 });
  const pad = along(c, [n, 0.045]);
  turned(b.fabric, pad, n, ringProfile(LOCKA.r + 0.16, 0.045, true, 14), { sides: 72, swatch: SW.white2 });
  for (const a of [0.35, 1.2, 2.1, 3.6, 4.4, 5.3]) turned(b.fabric, pad, n, ringProfile(LOCKA.r + 0.16, 0.048, true, 14), { sides: 3, swatch: SW.duct, from: a, to: a + 0.12 });
  // The white cable run over the top, clipped to the bulkhead.
  const R = LOCKA.r + 0.32;
  const cable = along(c, [n, 0.05]);
  turned(b.atlas, cable, n, ringProfile(R, 0.04, true, 14), { sides: 28, swatch: SW.white2, from: 0.4, to: Math.PI - 0.4 });
  for (const [a, way] of [[0.4, -1], [Math.PI - 0.4, 1]]) {
    const end = along(cable, [rightOf(n), Math.cos(a) * R], [UP, Math.sin(a) * R]);
    turned(b.atlas, end, along([0, 0, 0], [rightOf(n), -Math.sin(a) * way], [UP, Math.cos(a) * way]), domeProfile(0.04, 0.025), { sides: 14, swatch: SW.white2 });
  }
  for (const a of [0.55, 1.15, 1.95, 2.6]) {
    const at = along(c, [rightOf(n), Math.cos(a) * R], [UP, Math.sin(a) * R]);
    cube(b.steel, 0.05, 0.05, 0.05, at[0], at[1], FORE - 0.025);
  }
  // Grab rails either side, raked outward, on their feet.
  for (const side of [-1, 1]) {
    const lo = [HATCH.x + side * 0.74, MAIN + 0.35, FORE - 0.09];
    const hi = [HATCH.x + side * 0.92, MAIN + 1.3, FORE - 0.09];
    wallRail(b.steel, lo, hi, n, 0.09, 0.022, { bend: 0.055, foot: b.steel });
  }
  // The number 2 up to the right of the hatch, and the placard over it.
  cabinet(b.atlas, [HATCH.x - 0.9, HATCH.y + 0.64, FORE - 0.006], n, 0.12, 0.16, 0.01, NUMBER, SW.white, 0.003);
  cabinet(b.atlas, [HATCH.x, CEIL - 0.16, FORE - 0.006], n, 0.34, 0.075, 0.01, AIRLOCK_SIGN, SW.white2, 0.003);
}

// A round hatch of radius r, built about its own middle facing -z: its face drawn with HATCH_FACE,
// its rim, its back, eight radial ribs, the hub with its window, the yellow handle over it, the
// actuator lever down to the latch circle, and (on the airlock's) the gauge to the left.
function hatchBody(into, r, gauge = true) {
  const n = [0, 0, -1];
  // Its plates stand a little proud of its rim, as the picture draws them, and the rim rolls over.
  turned(into, [0, 0, 0], n, [[0, 0.008], [r * 0.81, 0.008], [r * 0.828, 0.006], [r * 0.846, 0], [r - 0.014, 0]], { reg: HATCH_FACE, R: r, sides: 48 });
  turned(into, [0, 0, 0], n, [[r - 0.014, 0], [r - 0.004, -0.004], [r, -0.014], [r, -0.08]], { swatch: SW.white, sides: 48 });
  turned(into, [0, 0, 0.08], [0, 0, 1], [[0, 0.02], [r * 0.6, 0.016], [r * 0.85, 0], [r, 0]], { swatch: SW.cream, sides: 36 });
  for (let i = 0; i < 24; i += 1) {
    const t = (i / 24) * TAU;
    bolt(into, [Math.cos(t) * r * 0.906, Math.sin(t) * r * 0.906, 0], n, 0.009, SW.grey);
  }
  tint(into, SW.cream, () => {
    for (let i = 0; i < 8; i += 1) {
      const t = ((i + 0.5) / 8) * TAU;
      const [cx, cy] = [Math.cos(t), Math.sin(t)];
      const mid = (0.13 + r * 0.82) / 2;
      block(into, [cx * mid, cy * mid, -0.014], [[cx, cy, 0], [-cy, cx, 0], [0, 0, 1]], [(r * 0.82 - 0.13) / 2, 0.014, 0.014], ['+w']);
    }
  });
  turned(into, [0, 0, 0], n, [[0.078, 0.052], [0.082, 0.06], [0.086, 0.062], [0.096, 0.062], [0.102, 0.059], [0.105, 0.052], [0.105, 0]], { swatch: SW.rubber, sides: 32 });
  turned(into, [0, 0, 0], n, [[0, 0.056], [0.05, 0.054], [0.08, 0.05]], { reg: HUB, R: 0.105, sides: 32 });
  wallRail(into, [-0.11, 0.2, -0.065], [0.11, 0.2, -0.065], n, 0.065, 0.016, { bend: 0.035, swatch: SW.yellow });
  capped(into, [0, -0.06, -0.07], [0, -r * 0.52, -0.06], 0.014, SW.rubber);
  turned(into, [0, -r * 0.52, 0], n, [[0, 0.08], [0.022, 0.08], [0.028, 0.074], [0.028, 0.008], [0.036, 0]], { swatch: SW.grey, sides: 20 });
  if (!gauge) return;
  const g = [r * 0.34, r * 0.34, 0];
  turned(into, g, n, [[0.041, 0.028], [0.044, 0.034], [0.05, 0.034], [0.054, 0.028], [0.054, 0]], { swatch: SW.yellow });
  turned(into, g, n, [[0, 0.029], [0.043, 0.029]], { reg: GAUGE, R: 0.052 });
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
  turned(b.frame, [x0 + 0.02, SIDE.y, SIDE.z], [1, 0, 0], ringProfile(SIDE.r + 0.03, 0.03), { sides: 40 });
  cabinet(b.atlas, [x0 + 0.006, CEIL - 0.13, SIDE.z], [1, 0, 0], 0.34, 0.075, 0.01, SIDE_SIGN, SW.white2, 0.003);
  // A grab rail on the inboard wall, the pressure panel on the forward wall.
  wallRail(b.steel, [x1 - 0.07, MAIN + 0.5, z0 + 0.3], [x1 - 0.07, MAIN + 1.7, z0 + 0.3], [-1, 0, 0], 0.07, 0.02, { foot: b.steel });
  cabinet(b.atlas, [-3.5, MAIN + 1.35, z1 - 0.02], [0, 0, -1], 0.4, 0.28, 0.02, PRESS, SW.grey);
  return { part, hinge, leaf, angle: 0, from: 0, count: 0, open: false };
}

// The ceiling lamps: a housing, the lens, the light; and the chamber's lens, unlit.
function lamps(b, zone) {
  const lights = LAYOUT.middeckLamps.map(([x, y, z]) => {
    slab(b.frame, [x, CEIL - 0.04, z], [0, -1, 0], 0.26, 1.34, 0.06, 0.018, { steps: 3 });
    return strip(zone, b.lens, [x, y, z - 0.6], [x, y, z + 0.6], LAMPS.middeck, { power: POWER, reach: 9, decay: 1.4 });
  });
  cube(b.lens, 0.5, 0.02, 0.1, (CHAMBER.x0 + CHAMBER.x1) / 2, CEIL - 0.02, (FORE + CHAMBER.z1) / 2);
  return lights;
}

export function build({ zones }) {
  const zone = zones.middeck;
  const s = surfaces();
  const { atlas: mat, fabric, bright, ceil, deck } = atlasFinishes();
  const lens = basic('#F4F8FF');
  const b = { panel: bin(), tread: bin(), plain: bin(), frame: bin(), kick: bin(), steel: bin(), dark: bin(), atlas: bin(), fabric: bin(), bright: bin(), ceil: bin(), lens: bin() };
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
  const materials = { ...s, tread: deck, atlas: mat, fabric, bright, ceil, lens };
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
