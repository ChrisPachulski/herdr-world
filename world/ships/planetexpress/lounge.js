// The rooms off the hall and the passage, and the four doors into them (design.md, part 5).
//
// The game room (38): blue walls of tall panels in pale mullions under a ceiling that slopes in with
// the hull on struts, two dark grey bench couches facing each other across a low table with a board
// game laid out on it, an OXYGEN SUPPLY box and a switch plate on the forward wall, a camera on a
// bracket in the after corner and crates stacked at the forward bench's end. The two portholes in
// its outer wall are dark glass over a painted view, the hangar's wall while the ship is in it and
// deep space once it is out (live they redrew the hangar for two small discs, design.md). There is
// no television aboard: the TV's control works the board game, whose lit path runs as a game is
// played, the pieces hopping along it, and flashes gold on the last lap; it has no sound.
//
// The galley (39, 40): lime walls, cream wall cupboards with louvred doors, a teal microwave with
// its dials and green buttons over a louvred counter in the forward corner, a pipe along the wall,
// a lit mint panel overhead, and a pale green mess table laid with plates and glasses before a
// bench under its two portholes.
//
// The crew quarters (32): dim blue-grey riveted walls, two rope hammocks slung one over the other
// along the outer wall, a steel ladder up to a hatch in the ceiling, a poster and a MARS U pennant
// on the after wall, a desk by the door and a shirt dropped on the floor.
//
// The supply closet (33): a steel shelf unit packed with cleaning bottles, folded towels, tissue
// boxes, spray cans and stacked toilet rolls, narrow shelves on the forward wall, a mop leant in the
// corner over a bucket, and a dim bare bulb that lights as its door swings open.
//
// The doors (16, 31): single leaves with rounded corners in olive frames with chamfered heads and a
// keypad beside each. The game room's, the galley's and the quarters' slide into the wall as the
// owner comes up to them; the closet's hangs on a hinge and is opened by hand.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the four rooms and their doors (OWN.lounge in plan.js)
//   build({ zones })       builds into their zones and returns what idle moves
//   controls               the board game, the bench, the closet's door
//   idle(t, own, drive)    the game, its glow, the doors and their blocks, the bulb, what is drawn
import { THREE, basic, canvasTex, glow, ball, text, fitFont } from '../../../storyboard/rig.js';
import { SOURCE, FACE, lit, batch, hash, cushion, cel, rivets, roundLeaf, crate as crateKit } from './kit.js';
import { OWN, LAYOUT, DOOR_BLOCKS, GROW, MAIN, PORTS, within, normalAt, angleAt } from './plan.js';

const L = LAYOUT.lounge;
const G = LAYOUT.galley;
const Q = LAYOUT.quarters;
const K = LAYOUT.closet;
const SWING = (100 * Math.PI) / 180;                // how far the closet's door swings in
const GLASS = PORTS.glass * GROW;                   // the portholes' glass, 0.33 m
const REDRAW = 0.1;                                 // the most often the board is drawn, seconds
const OPEN = 0.45;                                  // seconds a sliding door takes to open or shut
const WALL = 0.088;                                 // how far a room's own inner wall stands in from its door's line
const LINE = 0.12;                                  // how far the outer walls stand in from the hull's skin
const JAMB = 0.1;                                   // the door frames' width
// Each room's shell: its ceiling, how far out its outer wall stands where the hull leaves room
// (below that height it follows the skin), and the width of one bay of its wall panels.
const GAME = { ceil: 2.45, vert: 3.38, bay: 0.55, split: 0.42 };
const MESS = { ceil: 2.32, vert: 3.28, bay: 0.6, split: 0.45 };
const BUNK = { ceil: 2.25, vert: 2.75 };
const STORE = { ceil: 2.2 };
// The board game on its table: the table's top, the board on it and where the game's glow hangs.
const TABLE = { x0: 1.62, x1: 2.48, z0: 2.04, z1: 2.68, top: 0.64 };
const BOARD = { at: [(TABLE.x0 + TABLE.x1) / 2, TABLE.top + 0.012, (TABLE.z0 + TABLE.z1) / 2], wide: 0.7, deep: 0.5 };
const CHANNELS = ['off', 'THE RACE IS ON', 'THE LAST LAP'];
const GLOWING = { at: [BOARD.at[0], 1.25, BOARD.at[2]], power: 1.6, reach: 3.2 };
const BULB = { at: [(K.x0 + K.x1) / 2 + 0.05, 1.95, (K.z0 + K.z1) / 2], color: '#FFD58A', power: 0.5, reach: 2.6 };

// What this file gives is the plan's (OWN.lounge).
export const AREAS = OWN.lounge.areas;
export const DOORWAYS = OWN.lounge.doorways;

const smooth = (p) => p * p * (3 - 2 * p);
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// How far out to port the hull's skin is, in the room, at z and y: the widest point of the body
// at that height, found by halving.
function skinX(z, y) {
  const hz = z / GROW;
  const hy = y / GROW + MAIN;
  if (!within([0, hy, hz])) return 0;
  let lo = 0;
  let hi = 4;
  for (let k = 0; k < 28; k += 1) {
    const mid = (lo + hi) / 2;
    if (within([mid, hy, hz])) lo = mid;
    else hi = mid;
  }
  return lo * GROW;
}
// The outer wall's distance from the middle at z and y: upright at `vert` low down, following the
// skin `LINE` inside it higher up.
const wallX = (z, y, vert) => Math.min(skinX(z, y) - LINE, vert);
// The height where the outer wall leaves the upright and follows the skin.
function breakY(z, vert, ceil) {
  if (skinX(z, ceil) - LINE >= vert) return ceil;
  if (skinX(z, 0) - LINE <= vert) return 0;
  let lo = 0;
  let hi = ceil;
  for (let k = 0; k < 24; k += 1) {
    const mid = (lo + hi) / 2;
    if (skinX(z, mid) - LINE > vert) lo = mid;
    else hi = mid;
  }
  return lo;
}

///////////////
// Drawings
///////////////

// The game room's panelling, one bay from the floor (the canvas's foot) to the ceiling: a skirting
// of slats, a tall blue panel framed by a pale mullion, a rail where the wall turns in, and a
// panel up the slope (38).
function gamePanels(pen, w, h) {
  const at = (v) => h * (1 - v);
  pen.fillStyle = '#7A90C2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#566BA3';
  pen.fillRect(0, at(0.07), w, at(0) - at(0.07));
  pen.strokeStyle = '#2A3868';
  pen.lineWidth = 2;
  for (let k = 1; k < 4; k += 1) {
    pen.beginPath();
    pen.moveTo(0, at((0.07 * k) / 4));
    pen.lineTo(w, at((0.07 * k) / 4));
    pen.stroke();
  }
  const panel = (v0, v1, top, foot) => {
    const fill = pen.createLinearGradient(0, at(v1), 0, at(v0));
    fill.addColorStop(0, top);
    fill.addColorStop(1, foot);
    pen.fillStyle = fill;
    pen.fillRect(w * 0.13, at(v1), w * 0.74, at(v0) - at(v1));
    pen.strokeStyle = '#1B2448';
    pen.lineWidth = 3;
    pen.strokeRect(w * 0.13, at(v1), w * 0.74, at(v0) - at(v1));
  };
  panel(0.09, GAME.split - 0.025, '#4467C8', '#34509F');
  panel(GAME.split + 0.035, 0.97, '#3D5DBC', '#2F4A98');
  pen.fillStyle = '#93A7D3';
  pen.fillRect(0, at(GAME.split + 0.02), w, at(GAME.split - 0.01) - at(GAME.split + 0.02));
  pen.strokeStyle = '#1B2448';
  pen.lineWidth = 2;
  pen.strokeRect(1, at(GAME.split + 0.02), w - 2, at(GAME.split - 0.01) - at(GAME.split + 0.02));
}

// The galley's lime wall, one bay: a seam each side and a rail where the wall turns in (40).
function limeWall(pen, w, h) {
  pen.fillStyle = '#A6E07E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8CC866';
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(w - 3, 0, 3, h);
  pen.fillStyle = '#7DB858';
  pen.fillRect(0, h * (1 - MESS.split) - 4, w, 8);
  pen.fillStyle = '#90CC6C';
  pen.fillRect(0, h - h * 0.05, w, h * 0.05);
}

// Grey deck plates with their seams and a rivet at each corner.
function plates(base, seam) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = seam;
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
    pen.fillStyle = seam;
    for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) {
      pen.beginPath();
      pen.arc(x, y, 2.5, 0, Math.PI * 2);
      pen.fill();
    }
  };
}

// A cupboard door's face: cream, louvred across, in a tan rim (40).
function louvres(pen, w, h) {
  pen.fillStyle = '#B9AE80';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#DCD3A6';
  pen.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.88);
  for (let k = 0; k < 9; k += 1) {
    const y = h * (0.1 + k * 0.093);
    pen.fillStyle = '#9C9268';
    pen.fillRect(w * 0.14, y, w * 0.72, h * 0.035);
    pen.fillStyle = '#EEE7C4';
    pen.fillRect(w * 0.14, y + h * 0.035, w * 0.72, h * 0.012);
  }
  pen.strokeStyle = '#4C4630';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.08, h * 0.06, w * 0.84, h * 0.88);
}

// The microwave's front: the door with its window, and the control strip over it with two dials,
// two green buttons and three lamps (40).
function microwave(pen, w, h) {
  pen.fillStyle = '#3E8F80';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4FA898';
  pen.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.24);
  for (const x of [0.12, 0.27]) {
    pen.fillStyle = '#E6DEC0';
    pen.beginPath();
    pen.arc(w * x, h * 0.16, h * 0.08, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#5A4F30';
    pen.lineWidth = 2;
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w * x, h * 0.16);
    pen.lineTo(w * x + h * 0.05, h * 0.1);
    pen.stroke();
  }
  for (const x of [0.42, 0.5]) {
    pen.fillStyle = '#6CF08A';
    pen.fillRect(w * x, h * 0.08, w * 0.05, h * 0.16);
  }
  for (const [x, c] of [[0.66, '#FF5A4A'], [0.73, '#FFB347'], [0.8, '#6CF08A']]) {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(w * x, h * 0.18, h * 0.03, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#D8E8E0';
  pen.fillRect(w * 0.86, h * 0.08, w * 0.09, h * 0.07);
  pen.fillStyle = '#2E6E62';
  pen.fillRect(w * 0.05, h * 0.33, w * 0.9, h * 0.62);
  const pane = pen.createLinearGradient(0, h * 0.4, w, h * 0.9);
  pane.addColorStop(0, '#9FD4E8');
  pane.addColorStop(1, '#5C9EB8');
  pen.fillStyle = pane;
  pen.fillRect(w * 0.1, h * 0.4, w * 0.66, h * 0.48);
  pen.strokeStyle = '#1C3A34';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.1, h * 0.4, w * 0.66, h * 0.48);
  pen.fillStyle = '#1C3A34';
  pen.fillRect(w * 0.84, h * 0.5, w * 0.04, h * 0.26);
}

// A door's keypad: an olive-grey plate, two green lamps, a block of yellow keys and a strip of lit
// cells (31).
function keypad(pen, w, h) {
  pen.fillStyle = '#5C6248';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#23261A';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  for (const x of [0.35, 0.65]) {
    pen.fillStyle = '#7CF08A';
    pen.beginPath();
    pen.arc(w * x, h * 0.13, w * 0.09, 0, Math.PI * 2);
    pen.fill();
  }
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      pen.fillStyle = SOURCE.keypad;
      pen.fillRect(w * (0.18 + c * 0.24), h * (0.27 + r * 0.15), w * 0.17, h * 0.1);
    }
  }
  pen.fillStyle = '#1A2230';
  pen.fillRect(w * 0.14, h * 0.78, w * 0.72, h * 0.1);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = '#7FC8F0';
    pen.fillRect(w * (0.18 + k * 0.17), h * 0.8, w * 0.12, h * 0.06);
  }
}

// A plate of words, fitted to it with a margin so the letters never run past its edge.
function plate(words, ground, ink, edge = null) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    if (edge) {
      pen.strokeStyle = edge;
      pen.lineWidth = Math.max(3, h * 0.06);
      pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    }
    const lines = words.split('\n');
    const size = Math.round((h * 0.62) / lines.length);
    lines.forEach((line, k) => {
      const font = fitFont(pen, line, w * 0.8, size, FACE, 900, 2);
      text(pen, line, w / 2, h * (0.5 + (k - (lines.length - 1) / 2) * (0.78 / lines.length)) + size * 0.36, { font, color: ink, align: 'center', track: '2px' });
    });
  };
}

// The game room's switch plate: a round green lamp over two green bars (38).
function switches(pen, w, h) {
  pen.fillStyle = '#5E6C80';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1B2448';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#7CF0B0';
  pen.beginPath();
  pen.arc(w / 2, h * 0.24, w * 0.2, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#1B2448';
  pen.lineWidth = 2;
  pen.stroke();
  pen.fillStyle = '#7CF0B0';
  pen.fillRect(w * 0.28, h * 0.48, w * 0.14, h * 0.36);
  pen.fillRect(w * 0.58, h * 0.56, w * 0.14, h * 0.28);
  pen.strokeRect(w * 0.28, h * 0.48, w * 0.14, h * 0.36);
  pen.strokeRect(w * 0.58, h * 0.56, w * 0.14, h * 0.28);
}

// A rope net: a diamond mesh of tan cords, clear between them (32).
function net(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#B89A5E';
  pen.lineWidth = w * 0.07;
  const step = w / 3;
  for (let k = -4; k <= 8; k += 1) {
    pen.beginPath();
    pen.moveTo(k * step, 0);
    pen.lineTo(k * step + h, h);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(k * step, h);
    pen.lineTo(k * step + h, 0);
    pen.stroke();
  }
  pen.lineWidth = w * 0.09;
  pen.beginPath();
  pen.moveTo(0, 2);
  pen.lineTo(w, 2);
  pen.moveTo(0, h - 2);
  pen.lineTo(w, h - 2);
  pen.stroke();
}

// The poster on the quarters' after wall: a red figure of bands against pale grey, in a grey
// frame with its corners pinned (32).
function poster(pen, w, h) {
  pen.fillStyle = '#7E8794';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9CED6';
  pen.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.84);
  pen.save();
  pen.translate(w * 0.5, h * 0.47);
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = k % 2 ? '#7A1E2A' : '#D0384A';
    pen.save();
    pen.rotate(Math.sin(k * 0.9) * 0.35);
    pen.fillRect(-w * (0.16 - k * 0.008), -h * 0.36 + k * h * 0.08, w * (0.32 - k * 0.016), h * 0.07);
    pen.restore();
  }
  pen.restore();
  pen.fillStyle = '#4A5260';
  for (const [x, y] of [[0.14, 0.92], [0.86, 0.92]]) pen.fillRect(w * x - 4, h * y - 4, 8, 8);
}

// The MARS U pennant: an olive green triangle, a cord at its staff, red letters (32).
function pennant(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#7E8A3A';
  pen.beginPath();
  pen.moveTo(w * 0.04, h * 0.08);
  pen.lineTo(w * 0.98, h * 0.5);
  pen.lineTo(w * 0.04, h * 0.92);
  pen.closePath();
  pen.fill();
  pen.strokeStyle = '#2A2E14';
  pen.lineWidth = 3;
  pen.stroke();
  pen.fillStyle = '#4A3A1A';
  pen.fillRect(0, 0, w * 0.05, h);
  const font = fitFont(pen, 'MARS U', w * 0.56, Math.round(h * 0.32), FACE, 900, 1);
  pen.save();
  pen.lineWidth = 3;
  pen.strokeStyle = '#2A1408';
  pen.font = font;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.strokeText('MARS U', w * 0.38, h * 0.52);
  pen.fillStyle = '#D8402C';
  pen.fillText('MARS U', w * 0.38, h * 0.52);
  pen.restore();
}

// A bottle's label, a tissue box's face: a band of colour with an oval on it.
function oval(ground, mark) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = mark;
    pen.beginPath();
    pen.ellipse(w / 2, h / 2, w * 0.3, h * 0.32, 0, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    pen.lineWidth = 2;
    pen.stroke();
  };
}

// What the portholes show (painted, not live): in the hangar, its wall across the aisle as the
// world draws it (world/deck.js), dark, its white light bars in pairs, the catwalk and the deck's
// edge; out of it, deep space with a faint violet haze. Both the same every time.
function hangarView(pen, w, h) {
  const air = pen.createLinearGradient(0, 0, 0, h);
  air.addColorStop(0, '#20252D');
  air.addColorStop(0.75, '#333943');
  air.addColorStop(1, '#262A31');
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1A1E24';
  pen.fillRect(0, h * 0.82, w, h * 0.18);
  pen.fillStyle = '#E0B020';
  pen.fillRect(w * 0.1, h * 0.9, w * 0.22, h * 0.02);
  pen.fillRect(w * 0.6, h * 0.9, w * 0.22, h * 0.02);
  pen.fillStyle = '#2A2F37';
  pen.fillRect(0, h * 0.5, w, h * 0.05);
  pen.fillStyle = '#59616C';
  pen.fillRect(0, h * 0.47, w, h * 0.012);
  for (const x of [0.16, 0.62]) {
    const bar = pen.createLinearGradient(w * (x - 0.06), 0, w * (x + 0.1), 0);
    bar.addColorStop(0, 'rgba(220, 232, 255, 0)');
    bar.addColorStop(0.5, 'rgba(220, 232, 255, 0.35)');
    bar.addColorStop(1, 'rgba(220, 232, 255, 0)');
    pen.fillStyle = bar;
    pen.fillRect(w * (x - 0.06), 0, w * 0.16, h * 0.82);
    pen.fillStyle = '#EAF2FF';
    pen.fillRect(w * x, h * 0.04, w * 0.04, h * 0.4);
    pen.fillRect(w * x, h * 0.62, w * 0.04, h * 0.14);
  }
}

function stars(pen, w, h) {
  const deep = pen.createRadialGradient(w * 0.4, h * 0.4, 0, w / 2, h / 2, w * 0.7);
  deep.addColorStop(0, '#141A3A');
  deep.addColorStop(1, '#03050E');
  pen.fillStyle = deep;
  pen.fillRect(0, 0, w, h);
  const haze = pen.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w * 0.35);
  haze.addColorStop(0, 'rgba(143, 91, 214, 0.28)');
  haze.addColorStop(1, 'rgba(143, 91, 214, 0)');
  pen.fillStyle = haze;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k += 1) {
    const r = 0.5 + 1.6 * hash(k + 300) ** 4;
    pen.fillStyle = `rgba(255, ${235 + Math.round(20 * hash(k + 700))}, ${215 + Math.round(40 * hash(k + 900))}, ${0.45 + 0.55 * hash(k + 500)})`;
    pen.beginPath();
    pen.arc(w * hash(k), h * hash(k + 100), r, 0, Math.PI * 2);
    pen.fill();
  }
}

///////////////
// The board game
///////////////

// The board's path: squares snaking from the start at one corner to the finish at the other, in
// board units (0 to 1 across, 0 to 1 deep).
const STEPS = 30;
const PATH = Array.from({ length: STEPS }, (_, k) => {
  const t = k / (STEPS - 1);
  return [0.1 + 0.8 * t, 0.5 + 0.3 * Math.sin(t * Math.PI * 2.5)];
});
const HUES = ['#E8443A', '#F2A03A', '#F2E04A', '#4AC46A', '#3A8EE8', '#9A5AD8'];
// The pieces: their colours (38: blue, red, orange) and the square each stands on, set out.
const PIECES = [{ color: '#4FA8E8', home: 4 }, { color: '#E8443A', home: 20 }, { color: '#F28A2A', home: 0 }];

// The board at t: green, framed, the rainbow path of squares with a star at the start and a
// chequered finish. In play a light runs along the path; on the last lap it flashes gold.
function boardFace(pen, w, h, t, mode) {
  pen.fillStyle = '#2C6A2A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = mode ? '#7AE04A' : '#5FCB3A';
  pen.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.92);
  const run = (t * 9) % STEPS;
  const flash = mode === 2 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  PATH.forEach(([u, v], k) => {
    const near = mode === 1 ? Math.max(0, 1 - Math.abs(k - run) / 3) : 0;
    pen.fillStyle = mode === 2 && flash > 0.5 ? '#FFD84A' : HUES[k % HUES.length];
    const s = w * 0.068;
    pen.fillRect(w * u - s / 2, h * v - s / 2, s, s);
    pen.strokeStyle = '#1E3A1C';
    pen.lineWidth = 2.5;
    pen.strokeRect(w * u - s / 2, h * v - s / 2, s, s);
    if (near > 0) {
      pen.fillStyle = `rgba(255, 255, 240, ${0.85 * near})`;
      pen.fillRect(w * u - s / 2, h * v - s / 2, s, s);
    }
  });
  // the start's star
  const [su, sv] = PATH[0];
  pen.fillStyle = '#FFF2A0';
  pen.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = (k % 2 ? 0.018 : 0.042) * w;
    pen.lineTo(w * su + Math.cos(a) * r, h * (sv - 0.13) + Math.sin(a) * r);
  }
  pen.fill();
  // the finish's chequers
  const [fu, fv] = PATH[STEPS - 1];
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) {
    pen.fillStyle = (i + j) % 2 ? '#111111' : '#F4F4F4';
    pen.fillRect(w * (fu - 0.05) + i * w * 0.025, h * (fv + 0.08) + j * w * 0.025, w * 0.025, w * 0.025);
  }
}

// Draw the board as the game stands at t.
function tune(game, t) {
  boardFace(game.pen, game.w, game.h, t, game.channel);
  game.texture.needsUpdate = true;
  game.drawn = t;
  game.draws += 1;
}

// A playing piece standing up: a little figure with a round head and its arms out, cut from a
// board, `thick` deep.
function meeple(size, thick) {
  const s = size;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5 * s, 0);
  shape.lineTo(-0.15 * s, 0.38 * s);
  shape.lineTo(-0.5 * s, 0.5 * s);
  shape.lineTo(-0.42 * s, 0.66 * s);
  shape.lineTo(-0.14 * s, 0.68 * s);
  shape.absarc(0, 0.82 * s, 0.18 * s, -Math.PI * 0.75, Math.PI * 1.75, true);
  shape.lineTo(0.14 * s, 0.68 * s);
  shape.lineTo(0.42 * s, 0.66 * s);
  shape.lineTo(0.5 * s, 0.5 * s);
  shape.lineTo(0.15 * s, 0.38 * s);
  shape.lineTo(0.5 * s, 0);
  shape.lineTo(0.08 * s, 0);
  shape.lineTo(0, 0.18 * s);
  shape.lineTo(-0.08 * s, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 4 });
  geometry.translate(0, 0, -thick / 2);
  return geometry;
}

// Where on the board a square is, in the game's own frame (its middle on the board's top).
const square = (k) => {
  const [u, v] = PATH[((k % STEPS) + STEPS) % STEPS];
  return [(u - 0.5) * BOARD.wide, (v - 0.5) * BOARD.deep];
};

// The board game on its table: the board drawn on a canvas, its pieces, the die and a pile of pink
// cards; its glow on the room while a game is on.
function boardGame(zone, M) {
  const group = new THREE.Group();
  group.name = 'lounge-game';
  group.position.set(...BOARD.at);
  zone.add(group);
  const [w, h] = [320, 224];
  const texture = canvasTex(w, h, (pen, cw, ch) => boardFace(pen, cw, ch, 0, 0));
  const material = new THREE.MeshToonMaterial({ map: texture, emissiveMap: texture, emissive: new THREE.Color(0.55, 0.55, 0.55) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.wide, BOARD.deep).rotateX(-Math.PI / 2), material);
  screen.position.y = 0.006;
  screen.name = 'lounge-game-board';
  group.add(screen);
  const under = new THREE.Mesh(BOX(BOARD.wide + 0.02, 0.012, BOARD.deep + 0.02), M.boardEdge);
  under.position.y = -0.003;                                         // its top a hair under the board's face
  group.add(under);
  const pieces = PIECES.map(({ color, home }, i) => {
    const piece = new THREE.Mesh(meeple(0.05, 0.014), cel(color, { floor: 0.35 }));
    const [x, z] = square(home);
    piece.position.set(x, 0.007, z);
    piece.rotation.y = Math.PI / 2 + i * 0.3;
    group.add(piece);
    return { piece, home, at: home };
  });
  const die = new THREE.Mesh(BOX(0.028, 0.028, 0.028), M.die);
  die.position.set(BOARD.wide * 0.32, 0.02, -BOARD.deep * 0.3);
  group.add(die);
  const cards = new THREE.Mesh(BOX(0.07, 0.016, 0.1), M.cards);
  cards.position.set(BOARD.wide * 0.38, 0.014, BOARD.deep * 0.28);
  cards.rotation.y = 0.2;
  group.add(cards);
  const game = { group, screen, texture, material, pen: texture.image.getContext('2d'), w, h, channel: 0, drawn: -1, draws: 0, shown: false, light: null, pieces, die };
  screen.onBeforeRender = () => {
    game.shown = true;
  };
  const light = new THREE.PointLight('#C8F8A0', 0, GLOWING.reach, 1.5);
  light.position.set(...GLOWING.at);
  zone.add(light);
  game.light = light;
  return game;
}

///////////////
// Shells
///////////////

// The outer wall of a room: the inside of the hull's skin, upright low down and following the
// skin above, from the floor to the ceiling, z0 to z1, on `side` (1 port, -1 starboard). Its uv runs
// a bay of panelling to one across and, up it, to `split` at the turn and 1 at the ceiling; or in
// metres both ways with `metres`.
function shell({ side, z0, z1, vert, ceil, nz = 10, ny = 10, bay = 1, split = 0.5, metres = false }) {
  const at = [];
  const uv = [];
  const index = [];
  const nb = Math.round(ny / 2);
  for (let i = 0; i <= nz; i += 1) {
    const z = z0 + ((z1 - z0) * i) / nz;
    const turn = Math.max(0.05, breakY(z, vert, ceil));
    let run = 0;
    let last = null;
    for (let j = 0; j <= ny; j += 1) {
      const y = j <= nb ? (turn * j) / nb : turn + ((ceil - turn) * (j - nb)) / (ny - nb);
      const x = side * wallX(z, y, vert);
      if (last) run += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      at.push(x, y, z);
      uv.push(metres ? z - z0 : (z - z0) / bay, metres ? run : j <= nb ? (split * j) / nb : split + ((1 - split) * (j - nb)) / (ny - nb));
    }
  }
  for (let i = 0; i < nz; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const a = i * (ny + 1) + j;
      const b = a + ny + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The ceiling of a room: flat at `ceil`, from its inner wall (x = inner) out to the outer wall.
function ceiling({ side, z0, z1, vert, ceil, inner, nz = 8 }) {
  const at = [];
  for (let i = 0; i < nz; i += 1) {
    const [za, zb] = [z0 + ((z1 - z0) * i) / nz, z0 + ((z1 - z0) * (i + 1)) / nz];
    const [xa, xb] = [side * (wallX(za, ceil, vert) + 0.02), side * (wallX(zb, ceil, vert) + 0.02)];
    at.push(inner, ceil, za, xa, ceil, za, xb, ceil, zb, inner, ceil, za, xb, ceil, zb, inner, ceil, zb);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const uv = [];
  for (let k = 0; k < at.length; k += 3) uv.push(at[k + 2], at[k]);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// An end wall of a room, across it at z: from its inner wall out to the outer wall's line, up to
// the ceiling. Its uv: `bay` metres across to one, the height to one (or metres both ways).
function endWall({ side, vert, ceil, inner, z, bay = 1, metres = false }) {
  const outline = new THREE.Shape();
  outline.moveTo(inner, 0);
  const n = 8;
  for (let k = 0; k <= n; k += 1) {
    const y = (ceil * k) / n;
    outline.lineTo(side * (wallX(z, y, vert) + 0.03), y);
  }
  outline.lineTo(inner, ceil);
  outline.closePath();
  const geometry = new THREE.ShapeGeometry(outline);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, metres ? p.getX(i) : p.getX(i) / bay, metres ? p.getY(i) : p.getY(i) / ceil);
  geometry.translate(0, 0, z);
  return geometry;
}

// A flat wall facing along x (at x, from z0 to z1, y0 to y1), its uv as endWall's.
function sideWall(x, z0, z1, y0, y1, { bay = 1, ceil = 1, metres = false } = {}) {
  const geometry = new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(Math.PI / 2);
  geometry.translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, metres ? p.getZ(i) : p.getZ(i) / bay, metres ? p.getY(i) : p.getY(i) / ceil);
  return geometry;
}

// The inner wall of a room on the line x, broken by its doorway (z, wide, high): the wall's ends
// stop inside the door's frame.
function innerWall(kit, material, x, z0, z1, door, ceil, o) {
  const [a, b] = [door.z - door.wide / 2 - 0.02, door.z + door.wide / 2 + 0.02];
  kit.add(sideWall(x, z0, a, 0, ceil, { ...o, ceil }), material);
  kit.add(sideWall(x, b, z1, 0, ceil, { ...o, ceil }), material);
  kit.add(sideWall(x, a, b, door.high + JAMB - 0.02, ceil, { ...o, ceil }), material);
}

// A floor of deck plates from x0 to x1 and z0 to z1, a hair over the deck so it never shares a
// face with the hall's or the hatch room's.
function floor(kit, material, x0, x1, z0, z1) {
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) + (x0 + x1) / 2) / 0.6, (p.getZ(i) + (z0 + z1) / 2) / 0.6);
  kit.add(geometry, material, (x0 + x1) / 2, 0.003, (z0 + z1) / 2);
}

// Ribs up the sloping part of an outer wall at each z, from the turn to the ceiling: the struts of
// the game room's ceiling (38).
function struts(kit, material, { side, vert, ceil }, zs, deep = 0.05, wide = 0.06) {
  for (const z of zs) {
    const turn = breakY(z, vert, ceil);
    const n = 6;
    const pts = [];
    for (let k = 0; k <= n; k += 1) {
      const y = turn + ((ceil - turn) * k) / n;
      pts.push([side * wallX(z, y, vert), y]);
    }
    for (let k = 0; k < n; k += 1) {
      const [[xa, ya], [xb, yb]] = [pts[k], pts[k + 1]];
      kit.bar([xa - side * deep / 2, ya, z], [xb - side * deep / 2, yb, z], deep, wide, material, 0.02);
    }
  }
}

///////////////
// Portholes and doors
///////////////

// A porthole in an outer wall to port, square to the skin at `at`: the painted glass set just
// proud of the lining (which stands `LINE` inside the skin), the rim plate round it and its ring
// with bolts.
function porthole(zone, kit, M, at, view, rim = M.rim) {
  const hz = at[2] / GROW;
  const n = normalAt(hz, angleAt(hz, PORTS.y, 1));
  const inward = new THREE.Vector3(-n.x, -n.y, -n.z).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), inward);
  const spot = new THREE.Vector3(...at);
  const one = new THREE.Vector3(1, 1, 1);
  const placed = (lift, extra = new THREE.Matrix4()) => new THREE.Matrix4().compose(spot.clone().addScaledVector(inward, lift), turn, one).multiply(extra);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(GLASS, 24), view);
  placed(0.15).decompose(glass.position, glass.quaternion, glass.scale);
  glass.userData.views = { hangar: view, space: M.stars };
  zone.add(glass);
  kit.put(new THREE.CircleGeometry(GLASS, 24), M.smoked, placed(0.155));
  kit.put(new THREE.PlaneGeometry(0.035, 0.4).rotateZ(0.7).translate(-0.1, 0.08, 0), M.glint, placed(0.16));
  kit.put(new THREE.RingGeometry(GLASS - 0.01, GLASS + 0.12, 20), rim, placed(0.158));
  kit.put(new THREE.TorusGeometry(GLASS + 0.02, 0.045, 5, 20), rim, placed(0.165));
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    kit.put(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6), M.bolt, placed(0.17, new THREE.Matrix4().makeTranslation(Math.cos(a) * (GLASS + 0.085), Math.sin(a) * (GLASS + 0.085), 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))));
  }
  return glass;
}

// A door's olive frame through the wall on the line x, its room toward `room` along x (1 or -1):
// two jambs, the head with its corners chamfered as the leaf's are, and a keypad beside it on the
// corridor's side (31) and a small one on the room's. Built into a group of its own, which stays
// drawn while the room behind it is hidden.
function frame(zone, M, { x, z, wide, high, room, pad }) {
  const group = new THREE.Group();
  group.name = `${zone.userData.zone ?? 'room'}-door-frame`;
  zone.add(group);
  const kit = batch();
  const out = x - room * 0.083;
  const inn = x + room * (WALL + 0.031);
  const deep = Math.abs(inn - out);
  const mid = (inn + out) / 2;
  for (const s of [-1, 1]) kit.add(BOX(deep, high + JAMB, JAMB), M.olive, mid, (high + JAMB) / 2, z + s * (wide / 2 + JAMB / 2));
  kit.add(BOX(deep, JAMB, wide + 2 * JAMB), M.olive, mid, high + JAMB / 2, z);
  for (const s of [-1, 1]) kit.add(BOX(deep - 0.006, 0.05, 0.26), M.olive, mid, high - 0.05, z + s * (wide / 2 - 0.06), 0, s * Math.PI / 4);
  // the frame's lip round the opening, a shade darker, on each face
  for (const face of [out - room * 0.004, inn + room * 0.004]) {
    for (const s of [-1, 1]) kit.add(BOX(0.008, high + JAMB * 1.6, 0.035), M.oliveDeep, face, (high + JAMB * 1.6) / 2, z + s * (wide / 2 + JAMB + 0.0175));
    kit.add(BOX(0.008, 0.035, wide + 2 * JAMB + 0.07), M.oliveDeep, face, high + JAMB * 1.6 + 0.0175, z);
  }
  // the keypads: a plate standing off the corridor's face, and a smaller one inside
  const side = pad ?? 1;
  const kz = z + side * (wide / 2 + JAMB + 0.17);
  kit.add(BOX(0.03, 0.3, 0.19), M.oliveDeep, out - room * 0.015, 1.25, kz);
  kit.add(new THREE.PlaneGeometry(0.17, 0.28), M.keypad, out - room * 0.031, 1.25, kz, room > 0 ? -Math.PI / 2 : Math.PI / 2);
  const iz = z - side * (wide / 2 + JAMB + 0.1);
  kit.add(BOX(0.02, 0.2, 0.13), M.oliveDeep, inn + room * 0.01, 1.25, iz);
  kit.add(new THREE.PlaneGeometry(0.11, 0.18), M.keypad, inn + room * 0.021, 1.25, iz, room > 0 ? Math.PI / 2 : -Math.PI / 2);
  kit.done(group);
  return group;
}

// A door's leaf, standing in its opening on the line x: a slab with rounded corners, and a
// recessed pull on each face toward its leading edge (`lead`, 1 or -1 along z from its middle).
function leafMesh(M, wide, high, lead) {
  const group = new THREE.Group();
  const kit = batch();
  kit.add(roundLeaf(wide, high, 0.04, 0.16), M.leaf, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    kit.add(BOX(0.012, 0.26, 0.05), M.oliveDeep, s * 0.022, 1.05, lead * (wide / 2 - 0.13));
    kit.add(BOX(0.006, 0.2, 0.022), M.pull, s * 0.028, 1.05, lead * (wide / 2 - 0.13));
    kit.add(BOX(0.006, high - 0.4, wide - 0.26), M.leafInset, s * 0.021, high / 2, 0);
  }
  kit.done(group);
  return group;
}

// A sliding door: its frame and its leaf, which runs `travel` along z toward `run` (1 or -1) into
// the wall's pocket as it opens.
function slidingDoor(zone, M, o) {
  const holder = frame(zone, M, o);
  const leaf = leafMesh(M, o.wide + 0.06, o.high + 0.03, -o.run);
  leaf.name = `${o.name}-leaf`;
  leaf.position.set(o.x + o.room * 0.045, 0, o.z);
  zone.add(leaf);
  return { at: [o.x, 0, o.z], block: o.block, leaves: [{ leaf, k: o.run, base: o.z, travel: o.travel }], frame: holder, ajar: 0, room: o.area };
}

///////////////
// The game room
///////////////

function gameRoom(zone, M) {
  const kit = batch();
  const inner = L.x0 + WALL;
  const shellOf = { side: 1, z0: L.z0, z1: L.z1, vert: GAME.vert, ceil: GAME.ceil };
  const door = { z: L.door[2], wide: 1.2, high: 2.2 };
  // the shell: the floor, the outer wall, the ceiling, the end walls and the hall's wall
  floor(kit, M.gameFloor, inner - 0.01, GAME.vert + 0.02, L.z0, L.z1);
  floor(kit, M.gameFloor, L.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  const outer = new THREE.Mesh(shell({ ...shellOf, nz: 12, ny: 10, bay: GAME.bay, split: GAME.split }), M.gameWall);
  outer.name = 'lounge-lining';
  zone.add(outer);
  kit.add(ceiling({ ...shellOf, inner }), M.gameCeiling);
  kit.add(endWall({ ...shellOf, inner, z: L.z0 + 0.022, bay: GAME.bay }), M.gameWall);
  kit.add(endWall({ ...shellOf, inner, z: L.z1 - 0.022, bay: GAME.bay }), M.gameWall);
  innerWall(kit, M.gameWall, inner, L.z0, L.z1, door, GAME.ceil, { bay: GAME.bay });
  // the struts up the slope, a rail where the wall turns in, the cove along the hall's wall
  const bays = Math.round((L.z1 - L.z0) / GAME.bay);
  struts(kit, M.strut, shellOf, Array.from({ length: bays - 1 }, (_, k) => L.z0 + ((k + 1) * (L.z1 - L.z0)) / bays));
  kit.bar([inner + 0.04, GAME.ceil - 0.04, L.z0 + 0.03], [inner + 0.04, GAME.ceil - 0.04, L.z1 - 0.03], 0.08, 0.08, M.strut);
  // the ceiling's lamp
  kit.add(new THREE.CylinderGeometry(0.26, 0.3, 0.05, 18), M.strut, 1.75, GAME.ceil - 0.025, 2.5);
  kit.add(new THREE.CircleGeometry(0.22, 18).rotateX(Math.PI / 2), lit('#EAF2FF'), 1.75, GAME.ceil - 0.052, 2.5);

  // The bench couches facing each other across the table (38): a plinth, a padded seat and a tall
  // padded back, dark grey, a lighter cap along the back's top; the after one is the seat.
  const benches = [];
  for (const [k, [, , bz]] of L.benches.entries()) {
    const face = k === 0 ? 1 : -1;
    const x0 = k === 0 ? 1.2 : 1.47;
    const x1 = 3.28;
    const g = new THREE.Group();
    g.name = k === 0 ? 'lounge-couch' : 'lounge-bench';
    zone.add(g);
    const b = batch();
    const mx = (x0 + x1) / 2;
    const wx = x1 - x0;
    const back = bz - face * 0.27;
    b.add(BOX(wx, 0.36, 0.44), M.benchBase, mx, 0.18, bz + face * 0.0);
    b.add(cushion(wx, 0.56, 0.13, 0.05, 0.035), M.bench, mx, 0.42, bz + face * 0.06, 0, Math.PI / 2);
    b.add(cushion(wx, 0.8, 0.2, 0.08, 0.045), M.bench, mx, 0.78, back);
    b.add(BOX(wx - 0.04, 0.03, 0.12), M.benchCap, mx, 1.185, back);
    b.add(BOX(0.04, 0.7, 0.18), M.benchCap, x0 + 0.02, 0.76, back);
    b.add(BOX(wx, 0.04, 0.02), M.benchCap, mx, 0.34, bz + face * 0.24);
    b.done(g);
    benches.push(g);
  }
  // The table between them, on one pedestal; its top's lighter edge.
  const tx = (TABLE.x0 + TABLE.x1) / 2;
  const tz = (TABLE.z0 + TABLE.z1) / 2;
  kit.add(BOX(TABLE.x1 - TABLE.x0, 0.05, TABLE.z1 - TABLE.z0), M.table, tx, TABLE.top - 0.025, tz);
  kit.add(BOX(TABLE.x1 - TABLE.x0 + 0.02, 0.02, TABLE.z1 - TABLE.z0 + 0.02), M.benchCap, tx, TABLE.top - 0.055, tz);
  kit.add(new THREE.CylinderGeometry(0.06, 0.08, TABLE.top - 0.06, 10), M.benchBase, tx, (TABLE.top - 0.06) / 2, tz);
  kit.add(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 14), M.benchBase, tx, 0.02, tz);
  // Crates stacked at the forward bench's inboard end (38).
  crateKit(kit, [1.25, 0, 3.14], [0.4, 0.42, 0.5], M.crate, M.batten);
  crateKit(kit, [1.24, 0.42, 3.12], [0.34, 0.3, 0.4], M.crate, M.batten);
  // The OXYGEN SUPPLY box on the forward wall, a pipe up from it, and the switch plate (38).
  const fz = L.z1 - 0.022;
  kit.add(BOX(0.5, 0.34, 0.14), M.o2, 1.95, 1.62, fz - 0.07);
  kit.add(BOX(0.52, 0.04, 0.16), M.strut, 1.95, 1.81, fz - 0.07);
  kit.add(new THREE.PlaneGeometry(0.44, 0.24), M.o2Label, 1.95, 1.6, fz - 0.142, Math.PI);
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, GAME.ceil - 1.83, 8), M.pipe, 1.8, (GAME.ceil + 1.83) / 2, fz - 0.06);
  kit.add(BOX(0.16, 0.3, 0.02), M.strut, 2.62, 1.45, fz - 0.01);
  kit.add(new THREE.PlaneGeometry(0.14, 0.28), M.switches, 2.62, 1.45, fz - 0.021, Math.PI);
  // The camera on its bracket, high in the after corner (38).
  const cam = [2.25, 2.12, L.z0 + 0.03];
  kit.add(BOX(0.12, 0.12, 0.02), M.camera, cam[0], cam[1], cam[2] + 0.01);
  kit.bar([cam[0], cam[1], cam[2] + 0.02], [cam[0], cam[1] - 0.12, cam[2] + 0.18], 0.035, 0.035, M.camera);
  kit.add(BOX(0.13, 0.11, 0.22), M.camera, cam[0], cam[1] - 0.18, cam[2] + 0.24, 0.5, 0.35);
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), M.lens, cam[0] + 0.05, cam[1] - 0.22, cam[2] + 0.34, 0.5, Math.PI / 2 + 0.35);

  const ports = L.portholes.map((at, i) => {
    const glass = porthole(zone, kit, M, at, M.hangarView[i]);
    glass.name = `lounge-porthole-${i + 1}`;
    return glass;
  });
  kit.done(zone);
  const game = boardGame(zone, M);
  const light = new THREE.PointLight('#E4ECFF', 1.5, 6.5, 1.5);
  light.position.set(1.75, GAME.ceil - 0.25, 2.5);
  zone.add(light);
  const doorway = slidingDoor(zone, M, { name: 'lounge-door', x: L.x0, z: door.z, wide: door.wide, high: door.high, room: 1, run: -1, travel: 0.95, pad: 1, block: DOOR_BLOCKS.lounge, area: 'lounge' });
  return { game, ports, doorway, seat: benches[0] };
}

///////////////
// The galley
///////////////

function galley(zone, M) {
  const kit = batch();
  const inner = G.x0 + WALL;
  const shellOf = { side: 1, z0: G.z0, z1: G.z1, vert: MESS.vert, ceil: MESS.ceil };
  const door = { z: G.door[2], wide: 1.0, high: 2.2 };
  floor(kit, M.messFloor, inner - 0.01, MESS.vert + 0.02, G.z0, G.z1);
  floor(kit, M.messFloor, G.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(shell({ ...shellOf, nz: 10, ny: 10, bay: MESS.bay, split: MESS.split }), M.limeWall);
  kit.add(ceiling({ ...shellOf, inner }), M.messCeiling);
  kit.add(endWall({ ...shellOf, inner, z: G.z0 + 0.022, bay: MESS.bay }), M.limeWall);
  kit.add(endWall({ ...shellOf, inner, z: G.z1 - 0.022, bay: MESS.bay }), M.limeWall);
  innerWall(kit, M.limeWall, inner, G.z0, G.z1, door, MESS.ceil, { bay: MESS.bay });
  // The lit mint panel overhead in its frame (39).
  kit.add(BOX(1.0, 0.04, 1.5), M.cupFrame, 1.75, MESS.ceil - 0.02, 5.35);
  kit.add(new THREE.PlaneGeometry(0.9, 1.4).rotateX(Math.PI / 2), lit('#A8F5CF'), 1.75, MESS.ceil - 0.042, 5.35);

  // The wall cupboards: cream louvred doors in pairs under a tan carcass, an olive handle plate on
  // each with its round pull (40). High on the forward and after walls, the eye passing under them.
  const cupboards = (x0, x1, z, face) => {
    const deep = 0.24;
    const y0 = 1.82;
    const y1 = 2.24;
    const cz = z - face * deep / 2;
    kit.add(BOX(x1 - x0, y1 - y0, deep), M.cupFrame, (x0 + x1) / 2, (y0 + y1) / 2, cz);
    const n = Math.max(1, Math.round((x1 - x0) / 0.36));
    const w = (x1 - x0) / n;
    for (let k = 0; k < n; k += 1) {
      const x = x0 + w * (k + 0.5);
      kit.add(new THREE.PlaneGeometry(w - 0.03, y1 - y0 - 0.04), M.louvre, x, (y0 + y1) / 2, z - face * (deep + 0.002), face > 0 ? Math.PI : 0);
      kit.add(BOX(0.08, 0.08, 0.03), M.handle, x + (k % 2 ? -1 : 1) * (w / 2 - 0.07), y0 + 0.07, z - face * (deep + 0.015));
      kit.add(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), M.cupFrame, x + (k % 2 ? -1 : 1) * (w / 2 - 0.07), y0 + 0.07, z - face * (deep + 0.035), 0, Math.PI / 2);
    }
    kit.add(BOX(x1 - x0 + 0.04, 0.04, deep + 0.05), M.cupFrame, (x0 + x1) / 2, y0 - 0.02, z - face * (deep + 0.05) / 2);
  };
  cupboards(inner + 0.03, 1.96, G.z1 - 0.022, 1);
  cupboards(inner + 0.03, 2.3, G.z0 + 0.022, -1);
  // The counter in the forward outer corner, louvred below, and the microwave hung on the wall
  // under the cupboards on its bracket (40).
  const cx = [2.42, 3.1];
  kit.add(BOX(cx[1] - cx[0], 0.86, 0.5), M.cupFrame, (cx[0] + cx[1]) / 2, 0.43, G.z1 - 0.27);
  kit.add(BOX(cx[1] - cx[0] + 0.04, 0.04, 0.54), M.counterTop, (cx[0] + cx[1]) / 2, 0.88, G.z1 - 0.29);
  for (const x of [cx[0] + 0.17, cx[0] + 0.5]) kit.add(new THREE.PlaneGeometry(0.3, 0.72), M.louvre, x, 0.44, G.z1 - 0.523, Math.PI);
  const mw = { x: 1.5, y: 1.45, z: G.z1 - 0.2, w: 0.48, h: 0.3, d: 0.36 };
  kit.add(BOX(mw.w, mw.h, mw.d), M.microwave, mw.x, mw.y, mw.z);
  kit.add(new THREE.PlaneGeometry(mw.w - 0.01, mw.h - 0.01), M.microFace, mw.x, mw.y, mw.z - mw.d / 2 - 0.002, Math.PI);
  for (const s of [-1, 1]) kit.bar([mw.x + s * 0.18, mw.y - mw.h / 2 - 0.02, G.z1 - 0.03], [mw.x + s * 0.18, mw.y - mw.h / 2 - 0.02, mw.z - mw.d / 2 + 0.02], 0.04, 0.04, M.handle);
  kit.add(BOX(mw.w + 0.04, 0.025, mw.d + 0.02), M.handle, mw.x, mw.y - mw.h / 2 - 0.012, mw.z);
  // The pipe along the forward wall, on its round brackets (40).
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 8), M.pipe, 1.6, 1.0, G.z1 - 0.075, 0, 0, Math.PI / 2);
  for (const x of [1.1, 2.1]) kit.add(new THREE.TorusGeometry(0.048, 0.016, 5, 10), M.handle, x, 1.0, G.z1 - 0.075, Math.PI / 2);

  // The mess table under the portholes, pale green on one leg (39), and the bench along the outer
  // wall that the crew sit on with their backs to the window.
  const [tx, , tz] = G.table;
  const top = 0.74;
  kit.add(BOX(0.9, 0.05, 1.1), M.messTable, tx, top - 0.025, tz);
  kit.add(BOX(0.92, 0.025, 1.12), M.messEdge, tx, top - 0.06, tz);
  kit.add(new THREE.CylinderGeometry(0.07, 0.09, top - 0.07, 10), M.handle, tx, (top - 0.07) / 2, tz);
  kit.add(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 14), M.handle, tx, 0.02, tz);
  const bench = { x0: 2.6, x1: 3.2, z0: 4.38, z1: 5.66 };
  kit.add(BOX(bench.x1 - bench.x0, 0.32, bench.z1 - bench.z0), M.messBench, (bench.x0 + bench.x1) / 2, 0.16, (bench.z0 + bench.z1) / 2);
  kit.add(cushion(bench.z1 - bench.z0, bench.x1 - bench.x0 - 0.15, 0.12, 0.05, 0.035), M.messSeat, (bench.x0 + bench.x1) / 2 - 0.05, 0.38, (bench.z0 + bench.z1) / 2, Math.PI / 2, Math.PI / 2);
  kit.add(cushion(bench.z1 - bench.z0, 0.5, 0.14, 0.06, 0.04), M.messSeat, bench.x1 - 0.06, 0.72, (bench.z0 + bench.z1) / 2, Math.PI / 2, 0, -0.12);
  // Two places laid, facing the bench: a plate of greens with something red, a glass of water,
  // a knife and fork; a third glass at the end (39).
  for (const [k, z] of [4.72, 5.28].entries()) {
    const px = tx + 0.2;
    kit.add(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 16), M.plate, px, top + 0.01, z);
    kit.add(new THREE.IcosahedronGeometry(0.06, 0).scale(1.2, 0.45, 1), M.greens, px + 0.02, top + 0.035, z - 0.02);
    kit.add(new THREE.IcosahedronGeometry(0.045, 0).scale(1.3, 0.5, 0.9), k ? M.roast : M.red, px - 0.03, top + 0.04, z + 0.03);
    kit.add(BOX(0.012, 0.004, 0.17), M.steel, px - 0.17, top + 0.002, z + 0.04);
    kit.add(BOX(0.012, 0.004, 0.17), M.steel, px - 0.17, top + 0.002, z - 0.05);
    kit.add(new THREE.CylinderGeometry(0.04, 0.035, 0.12, 10, 1, true), M.glass, px - 0.12, top + 0.06, z + 0.16);
    kit.add(new THREE.CylinderGeometry(0.036, 0.033, 0.08, 10), M.water, px - 0.12, top + 0.04, z + 0.16);
  }
  kit.add(new THREE.CylinderGeometry(0.04, 0.035, 0.12, 10, 1, true), M.glass, tx + 0.25, top + 0.06, tz + 0.45);
  kit.add(new THREE.CylinderGeometry(0.036, 0.033, 0.08, 10), M.water, tx + 0.25, top + 0.04, tz + 0.45);

  const ports = G.portholes.map((at, i) => {
    const glass = porthole(zone, kit, M, at, M.hangarView[(i + 1) % 2], M.tanRim);
    glass.name = `galley-porthole-${i + 1}`;
    return glass;
  });
  kit.done(zone);
  const light = new THREE.PointLight('#F4FFE8', 0.8, 6, 1.5);
  light.position.set(1.75, MESS.ceil - 0.3, 5.3);
  zone.add(light);
  const doorway = slidingDoor(zone, M, { name: 'galley-door', x: G.x0, z: door.z, wide: door.wide, high: door.high, room: 1, run: 1, travel: 0.78, pad: -1, block: DOOR_BLOCKS.galley, area: 'galley' });
  return { ports, doorway };
}

///////////////
// The crew quarters
///////////////

// A rope hammock slung along z from hooks on the two end walls at height y: the sagging net, a
// wooden spreader bar at each end of it and the cords from the bars to the hooks (32).
function hammock(kit, M, x, y, z0, z1, wide = 0.6) {
  const bed = [z0 + 0.42, z1 - 0.42];
  const nu = 10;
  const nv = 3;
  const at = [];
  const uv = [];
  const sag = 0.24;
  for (let i = 0; i <= nu; i += 1) {
    const u = i / nu;
    const z = bed[0] + (bed[1] - bed[0]) * u;
    for (let j = 0; j <= nv; j += 1) {
      const v = j / nv;
      const dip = sag * Math.sin(Math.PI * u) * (1 - 0.35 * (2 * v - 1) ** 2);
      at.push(x + (v - 0.5) * wide * (0.82 + 0.18 * Math.sin(Math.PI * u)), y - 0.08 - dip, z);
      uv.push(u * 3, v * 1.2);
    }
  }
  const index = [];
  for (let i = 0; i < nu; i += 1) for (let j = 0; j < nv; j += 1) {
    const a = i * (nv + 1) + j;
    const b = a + nv + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  kit.add(geometry, M.net);
  for (const [z, hook] of [[bed[0], z0], [bed[1], z1]]) {
    kit.add(new THREE.CylinderGeometry(0.022, 0.022, wide + 0.08, 8), M.spreader, x, y - 0.08, z, 0, 0, Math.PI / 2);
    for (const s of [-1, 0, 1]) kit.bar([x + s * (wide / 2), y - 0.08, z], [x, y + 0.1, hook], 0.012, 0.012, M.cord);
    kit.add(BOX(0.12, 0.12, 0.02), M.hook, x, y + 0.1, hook);
  }
}

function quarters(zone, M) {
  const kit = batch();
  const inner = Q.x1 - WALL;
  const shellOf = { side: -1, z0: Q.z0, z1: Q.z1, vert: BUNK.vert, ceil: BUNK.ceil };
  const door = { z: Q.door[2], wide: 0.8, high: 2.1 };
  floor(kit, M.bunkFloor, -BUNK.vert - 0.02, inner + 0.01, Q.z0, Q.z1);
  floor(kit, M.bunkFloor, inner - 0.01, Q.x1 + 0.002, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(shell({ ...shellOf, nz: 8, ny: 8, metres: true }), M.rivet);
  kit.add(ceiling({ ...shellOf, inner }), M.bunkCeiling);
  kit.add(endWall({ ...shellOf, inner, z: Q.z0 + 0.022, metres: true }), M.rivet);
  kit.add(endWall({ ...shellOf, inner, z: Q.z1 - 0.022, metres: true }), M.rivet);
  innerWall(kit, M.rivet, inner, Q.z0, Q.z1, door, BUNK.ceil, { metres: true });
  // The riveted frames up the walls, and the frame along the foot of the after wall (32).
  for (const x of [-1.62, -2.46]) kit.add(BOX(0.07, BUNK.ceil, 0.04), M.bunkRib, x, BUNK.ceil / 2, Q.z0 + 0.04);
  kit.add(BOX(1.5, 0.07, 0.04), M.bunkRib, -1.85, 0.1, Q.z0 + 0.04);
  struts(kit, M.bunkRib, shellOf, [-4.6, -3.65], 0.04, 0.07);
  // The two hammocks along the outer wall, one over the other.
  hammock(kit, M, -2.2, 0.72, Q.z0 + 0.022, Q.z1 - 0.022, 0.62);
  hammock(kit, M, -2.08, 2.06, Q.z0 + 0.022, Q.z1 - 0.022, 0.56);
  // The steel ladder up the after wall to the hatch in the ceiling, its rails curled at the foot.
  const lx = -1.35;
  const lz = Q.z0 + 0.2;
  for (const s of [-1, 1]) {
    kit.add(BOX(0.04, BUNK.ceil, 0.04), M.ladder, lx + s * 0.2, BUNK.ceil / 2, lz);
    kit.add(new THREE.TorusGeometry(0.05, 0.02, 5, 8, Math.PI), M.ladder, lx + s * 0.2, 0.05, lz + 0.05, Math.PI / 2, 0, Math.PI / 2);
  }
  for (let k = 0; k < 7; k += 1) kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 6), M.ladder, lx, 0.3 + k * 0.3, lz, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) kit.bar([lx + s * 0.2, 1.6, lz], [lx + s * 0.2, 1.6, Q.z0 + 0.02], 0.03, 0.03, M.ladder);
  kit.add(new THREE.TorusGeometry(0.34, 0.05, 5, 18).rotateX(Math.PI / 2), M.bunkRib, lx, BUNK.ceil - 0.03, lz + 0.12);
  kit.add(new THREE.CircleGeometry(0.3, 18).rotateX(Math.PI / 2), M.hatchDark, lx, BUNK.ceil - 0.01, lz + 0.12);
  // The poster and the pennant on the after wall between the ladder and the hammocks.
  kit.add(new THREE.PlaneGeometry(0.34, 0.56), M.poster, -1.78, 1.62, Q.z0 + 0.03);
  kit.add(new THREE.PlaneGeometry(0.44, 0.17), M.pennant, -1.92, 1.12, Q.z0 + 0.03);
  // The desk by the door: a navy body, a green top, a book and a lamp on it (32).
  const dz = [Q.z1 - 0.58, Q.z1 - 0.05];
  const dx = [inner - 0.42, inner - 0.01];
  kit.add(BOX(dx[1] - dx[0], 0.72, dz[1] - dz[0]), M.desk, (dx[0] + dx[1]) / 2, 0.36, (dz[0] + dz[1]) / 2);
  kit.add(BOX(dx[1] - dx[0] + 0.04, 0.04, dz[1] - dz[0] + 0.03), M.deskTop, (dx[0] + dx[1]) / 2, 0.74, (dz[0] + dz[1]) / 2);
  kit.add(BOX(0.2, 0.04, 0.15), M.red, (dx[0] + dx[1]) / 2, 0.78, dz[0] + 0.15, 0.3);
  kit.add(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10), M.handle, (dx[0] + dx[1]) / 2, 0.77, dz[1] - 0.12);
  kit.bar([(dx[0] + dx[1]) / 2, 0.77, dz[1] - 0.12], [(dx[0] + dx[1]) / 2 - 0.1, 1.05, dz[1] - 0.16], 0.015, 0.015, M.handle);
  kit.add(new THREE.ConeGeometry(0.08, 0.1, 10, 1, true), M.shade, (dx[0] + dx[1]) / 2 - 0.12, 1.02, dz[1] - 0.17);
  // A shirt dropped on the floor.
  kit.add(new THREE.IcosahedronGeometry(0.16, 0).scale(1.3, 0.25, 1), M.shirt, -1.8, 0.04, -3.75, 0.6);
  kit.done(zone);
  const light = new THREE.PointLight('#9DB4E8', 1.5, 4.5, 1.5);
  light.position.set(-1.8, BUNK.ceil - 0.3, -4.1);
  zone.add(light);
  const doorway = slidingDoor(zone, M, { name: 'quarters-door', x: Q.x1, z: door.z, wide: door.wide, high: door.high, room: -1, run: -1, travel: 0.66, pad: 1, block: DOOR_BLOCKS.quarters, area: 'quarters' });
  return { doorway };
}

///////////////
// The supply closet
///////////////

// The closet's hinged door: an olive leaf hung on its after edge, swinging in against the after
// wall (33). Its frame and keypads are a sliding door's.
function closetDoor(zone, M, door) {
  const holder = frame(zone, M, { x: K.x0, z: door.z, wide: door.wide, high: door.high, room: 1, pad: 1 });
  const hinge = new THREE.Group();
  hinge.name = 'closet-door';
  hinge.position.set(K.x0 + WALL + 0.032, 0, door.z - door.wide / 2);
  zone.add(hinge);
  const leaf = leafMesh(M, door.wide + 0.01, door.high + 0.03, 1);
  leaf.position.z = (door.wide + 0.01) / 2;
  hinge.add(leaf);
  return { hinge, holder };
}

function closet(zone, M) {
  const kit = batch();
  const inner = K.x0 + WALL;
  const door = { z: K.door[2], wide: 0.8, high: 2.1 };
  const back = K.x1;
  const [z0, z1] = [K.z0 - 0.015, K.z1 + 0.01];
  const ceil = STORE.ceil;
  floor(kit, M.storeFloor, inner - 0.01, back + 0.01, z0, z1);
  floor(kit, M.storeFloor, K.x0 - 0.002, inner + 0.01, door.z - door.wide / 2, door.z + door.wide / 2);
  kit.add(new THREE.PlaneGeometry(back - inner + 0.02, z1 - z0).rotateX(Math.PI / 2), M.storeWall, (inner + back) / 2, ceil, (z0 + z1) / 2);
  kit.add(sideWall(back, z0, z1, 0, ceil, { metres: true }), M.storeWall);
  for (const z of [z0, z1]) kit.add(new THREE.PlaneGeometry(back - inner + 0.02, ceil), M.storeWall, (inner + back) / 2, ceil / 2, z);
  innerWall(kit, M.storeWall, inner, z0, z1, door, ceil, { metres: true });

  // The shelf unit on the back wall: four uprights and five shelves (33).
  const sx = [back - 0.32, back - 0.01];
  const mx = (sx[0] + sx[1]) / 2;
  const levels = [0.36, 0.8, 1.24, 1.66, 2.02];
  for (const z of [z0 + 0.03, (z0 + z1) / 2 - 0.12, z1 - 0.03]) for (const x of [sx[0] + 0.02]) kit.add(BOX(0.035, ceil - 0.02, 0.035), M.shelf, x, (ceil - 0.02) / 2, z);
  for (const y of levels) kit.add(BOX(sx[1] - sx[0], 0.025, z1 - z0 - 0.02), M.shelf, mx, y, (z0 + z1) / 2);
  // Narrow shelves on the forward wall, clear of the door's swing.
  const fz = [z1 - 0.15, z1];
  for (const y of [0.95, 1.4, 1.82]) kit.add(BOX(back - 1.55, 0.02, fz[1] - fz[0]), M.shelf, (1.55 + back) / 2, y, (fz[0] + fz[1]) / 2);

  // What is on the shelves. A bottle: a body, a shoulder, a cap and a label band.
  const bottle = (x, y, z, r, h, color, label, spray = false) => {
    kit.add(new THREE.CylinderGeometry(r, r, h, 8), color, x, y + h / 2, z);
    kit.add(new THREE.CylinderGeometry(r * 0.35, r, h * 0.22, 8, 1, true), color, x, y + h * 1.11, z);
    kit.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, h * 0.12, 6), spray ? M.white : M.cap, x, y + h * 1.28, z);
    if (spray) kit.add(BOX(r * 0.6, h * 0.12, r * 1.4), M.white, x, y + h * 1.36, z - r * 0.4);
    kit.add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.42, 8, 1, true), label, x, y + h * 0.42, z);
  };
  const tones = [M.bGreen, M.bYellow, M.bBlue, M.bPink, M.bTeal];
  // the bottom shelf, left: a row of big bottles; right: spray cans under folded towels
  let k = 0;
  for (let z = z0 + 0.1; z < -4.12; z += 0.12, k += 1) bottle(mx - 0.04, levels[0] + 0.013, z, 0.045, 0.2, tones[k % 5], M.label, k % 3 === 2);
  for (let z = -3.98; z < z1 - 0.05; z += 0.085) {
    kit.add(new THREE.CylinderGeometry(0.032, 0.032, 0.17, 8), M.can, mx, levels[0] + 0.1, z);
    kit.add(new THREE.CylinderGeometry(0.022, 0.03, 0.04, 8), M.cap, mx, levels[0] + 0.2, z);
  }
  // the second shelf: tissue boxes and stacked towels
  for (const [n, z] of [[0, z0 + 0.13], [1, z0 + 0.3]]) {
    kit.add(BOX(0.22, 0.13, 0.15), M.tissue, mx, levels[1] + 0.078 + n * 0.0, z);
    kit.add(BOX(0.2, 0.12, 0.14), M.tissue, mx, levels[1] + 0.21, z + 0.02, 0.3);
  }
  for (let n = 0; n < 5; n += 1) kit.add(BOX(0.26, 0.055, 0.32), M.towel, mx + 0.01 * hash(n), levels[1] + 0.04 + n * 0.058, -3.85 + 0.015 * hash(n + 4));
  // the third shelf: toilet rolls stacked three high
  for (let i = 0; i < 6; i += 1) for (let j = 0; j < 2; j += 1) {
    const z = z0 + 0.12 + i * 0.165 + (j % 2) * 0.03;
    const y = levels[2] + 0.013 + j * 0.15;
    kit.add(new THREE.CylinderGeometry(0.07, 0.07, 0.15, 8), M.roll, mx + 0.02 * (j ? 1 : -1), y + 0.075, z);
    kit.add(new THREE.CircleGeometry(0.025, 8).rotateX(-Math.PI / 2), M.core, mx + 0.02 * (j ? 1 : -1), y + 0.152, z);
  }
  // the top shelves: more bottles, a sprayer, towels
  k = 0;
  for (let z = z0 + 0.1; z < z1 - 0.1; z += 0.13, k += 1) bottle(mx, levels[3] + 0.013, z, 0.04, 0.17 + 0.05 * hash(k + 20), tones[(k + 2) % 5], M.label, k % 4 === 1);
  for (let n = 0; n < 4; n += 1) kit.add(BOX(0.26, 0.05, 0.36), M.towel, mx, levels[4] + 0.04 + n * 0.052, (z0 + z1) / 2 + 0.01 * hash(n + 9));
  // the forward wall's shelves: a few small bottles each
  for (const [n, y] of [0.95, 1.4, 1.82].entries()) for (let i = 0; i < 4; i += 1) bottle(1.68 + i * 0.13, y + 0.01, (fz[0] + fz[1]) / 2, 0.035, 0.14, tones[(n + i) % 5], M.label);
  // The mop leant in the after corner, its head on the floor, and the bucket under the shelves.
  kit.bar([2.02, 0.12, z0 + 0.12], [2.2, 1.55, z0 + 0.06], 0.03, 0.03, M.mopStick);
  kit.add(new THREE.CylinderGeometry(0.05, 0.13, 0.14, 10), M.mop, 2.0, 0.07, z0 + 0.14);
  kit.add(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 12, 1, true), M.bucket, 2.05, 0.13, -3.95);
  kit.add(new THREE.CircleGeometry(0.12, 12).rotateX(-Math.PI / 2), M.storeFloor, 2.05, 0.02, -3.95);
  kit.add(new THREE.TorusGeometry(0.15, 0.008, 4, 12, Math.PI), M.steel, 2.05, 0.26, -3.95, Math.PI / 2);
  // The bulb's cord and socket.
  kit.add(new THREE.CylinderGeometry(0.005, 0.005, ceil - BULB.at[1] - 0.06, 4), M.cord, BULB.at[0], (ceil + BULB.at[1] + 0.06) / 2, BULB.at[2]);
  kit.add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), M.cap, BULB.at[0], BULB.at[1] + 0.06, BULB.at[2]);
  kit.done(zone);

  const hung = closetDoor(zone, M, door);
  const bulb = ball(zone, 0.045, basic('#5A5650'), BULB.at[0], BULB.at[1], BULB.at[2], 10, 8, false);
  const halo = glow(zone, BULB.color, 0.55, BULB.at[0], BULB.at[1], BULB.at[2], 0);
  const light = new THREE.PointLight(BULB.color, 0, BULB.reach, 1.5);
  light.position.set(BULB.at[0], BULB.at[1] - 0.05, BULB.at[2]);
  zone.add(light);
  return { door: hung.hinge, frame: hung.holder, bulb, halo, light };
}

///////////////
// Building
///////////////

// A cel material printed from a canvas, its pattern lit as the colour is and never darker than
// `floor` of itself; `repeat` [u, v] for a pattern measured in metres. It always tiles: the walls
// run a bay to one along uv and the nets three across, which a clamped map would smear into its
// edge's colour.
function printed(w, h, draw, { floor = 0.3, side = THREE.DoubleSide, repeat = null, clear = false } = {}) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  if (repeat) map.repeat.set(...repeat);
  const material = cel('#FFFFFF', { floor, side });
  material.map = map;
  material.emissiveMap = map;
  if (clear) {
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    material.alphaTest = 0.5;
    material.transparent = false;
  }
  return material;
}

function materials() {
  const wrap = (draw, w, h, o) => printed(w, h, draw, o);
  const rivetMap = rivets('#353E4C', 32).clone();
  rivetMap.wrapS = THREE.RepeatWrapping;
  rivetMap.wrapT = THREE.RepeatWrapping;
  rivetMap.repeat.set(1.15, 1.15);
  rivetMap.needsUpdate = true;
  const rivet = cel('#FFFFFF', { floor: 0.34, side: THREE.DoubleSide });
  rivet.map = rivetMap;
  rivet.emissiveMap = rivetMap;
  return {
    // the game room
    gameWall: wrap(gamePanels, 128, 512, { floor: 0.32 }),
    gameCeiling: cel('#4B63A8', { floor: 0.35, side: THREE.DoubleSide }),
    gameFloor: wrap(plates('#9A9FA6', '#6E7379'), 128, 128, { floor: 0.3, repeat: [1, 1] }),
    strut: cel('#8EA2CE', { floor: 0.32 }),
    bench: cel('#3E454E', { floor: 0.34 }),
    benchBase: cel('#2C3138', { floor: 0.34 }),
    benchCap: cel('#5E6873', { floor: 0.32 }),
    table: cel('#353B43', { floor: 0.34 }),
    boardEdge: cel('#1E3A1C', { floor: 0.3 }),
    die: cel('#F4F4F0', { floor: 0.4 }),
    cards: cel('#F29AC8', { floor: 0.36 }),
    crate: cel(SOURCE.crate, { floor: 0.3 }),
    batten: cel('#6A4A28', { floor: 0.3 }),
    o2: cel('#C8CDD4', { floor: 0.3 }),
    o2Label: wrap(plate('OXYGEN\nSUPPLY', '#E8C23A', '#1C1C1C', '#1C1C1C'), 256, 140, { floor: 0.4 }),
    switches: wrap(switches, 64, 128, { floor: 0.4 }),
    camera: cel('#4E5866', { floor: 0.32 }),
    lens: lit('#C8302A'),
    pipe: cel('#8A939C', { floor: 0.32 }),
    // the galley
    limeWall: wrap(limeWall, 64, 256, { floor: 0.26 }),
    messCeiling: cel('#C8EEB8', { floor: 0.4, side: THREE.DoubleSide }),
    messFloor: wrap(plates('#B8BFB0', '#8A9184'), 128, 128, { floor: 0.3 }),
    cupFrame: cel('#BFB384', { floor: 0.32 }),
    louvre: wrap(louvres, 128, 160, { floor: 0.34 }),
    handle: cel('#6E7A4E', { floor: 0.3 }),
    counterTop: cel('#8C9A74', { floor: 0.3 }),
    microwave: cel('#3E8F80', { floor: 0.32 }),
    microFace: wrap(microwave, 256, 180, { floor: 0.4 }),
    messTable: cel('#9ED8A4', { floor: 0.34 }),
    messEdge: cel('#6EA878', { floor: 0.3 }),
    messBench: cel('#5E7A4A', { floor: 0.3 }),
    messSeat: cel('#7E9A5C', { floor: 0.32 }),
    plate: cel('#F2F4F0', { floor: 0.4 }),
    greens: cel('#5CC04A', { floor: 0.34 }),
    red: cel('#D8423A', { floor: 0.34 }),
    roast: cel('#6A3E28', { floor: 0.3 }),
    steel: cel('#B8C0C4', { floor: 0.34 }),
    glass: basic('#9FF0E0', { opacity: 0.45 }),
    water: cel('#6FD8C8', { floor: 0.45 }),
    // the quarters
    rivet,
    bunkFloor: wrap(plates('#2A2E36', '#1A1D22'), 128, 128, { floor: 0.36 }),
    bunkCeiling: cel('#3A4250', { floor: 0.36, side: THREE.DoubleSide }),
    bunkRib: cel('#4C5666', { floor: 0.34 }),
    net: printed(128, 128, net, { floor: 0.4, clear: true }),
    spreader: cel('#8A6A3A', { floor: 0.34 }),
    cord: cel('#A8905A', { floor: 0.34 }),
    hook: cel('#5A6270', { floor: 0.32 }),
    ladder: cel('#4E6458', { floor: 0.34 }),
    hatchDark: cel('#1E232A', { floor: 0.3, side: THREE.DoubleSide }),
    poster: wrap(poster, 128, 208, { floor: 0.38 }),
    pennant: wrap(pennant, 256, 100, { floor: 0.4, clear: true }),
    desk: cel('#2E3A5C', { floor: 0.34 }),
    deskTop: cel('#3E7048', { floor: 0.34 }),
    shade: cel('#C8B87A', { floor: 0.4, side: THREE.DoubleSide }),
    shirt: cel('#8E2A36', { floor: 0.34 }),
    // the closet
    storeWall: cel('#3A4350', { floor: 0.36, side: THREE.DoubleSide }),
    storeFloor: cel('#2A2F36', { floor: 0.34, side: THREE.DoubleSide }),
    shelf: cel('#4A5462', { floor: 0.34 }),
    bGreen: cel('#3E8A5A', { floor: 0.36 }),
    bYellow: cel('#C8B03A', { floor: 0.36 }),
    bBlue: cel('#3A5CB8', { floor: 0.36 }),
    bPink: cel('#C8708E', { floor: 0.36 }),
    bTeal: cel('#3E8C90', { floor: 0.36 }),
    label: wrap(oval('#D8D2B8', '#8A3A3A'), 64, 32, { floor: 0.4 }),
    cap: cel('#2A2E34', { floor: 0.34 }),
    white: cel('#C8CED6', { floor: 0.32 }),
    can: cel('#7A4A32', { floor: 0.34 }),
    tissue: wrap(oval('#3E8478', '#B8D8CC'), 64, 48, { floor: 0.38 }),
    towel: cel('#9EA6B6', { floor: 0.3 }),
    roll: cel('#8F95AA', { floor: 0.3 }),
    core: cel('#4E525C', { floor: 0.3, side: THREE.DoubleSide }),
    mopStick: cel('#8A5E34', { floor: 0.34 }),
    mop: cel('#B8B4A4', { floor: 0.36 }),
    bucket: cel('#5A7AA8', { floor: 0.34, side: THREE.DoubleSide }),
    // the doors
    olive: cel(SOURCE.olive, { floor: 0.3 }),
    oliveDeep: cel(SOURCE.oliveDeep, { floor: 0.3 }),
    leaf: cel('#5E5C3E', { floor: 0.32 }),
    leafInset: cel('#545236', { floor: 0.3 }),
    pull: cel('#2A2C1E', { floor: 0.3 }),
    keypad: wrap(keypad, 64, 104, { floor: 0.42 }),
    // the portholes
    rim: cel(SOURCE.rim, { floor: 0.32 }),
    bolt: cel('#8A9088', { floor: 0.3 }),
    tanRim: cel('#A8916A', { floor: 0.3 }),
    stars: new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, stars), fog: false, toneMapped: false }),
    // the hangar's wall, each porthole seeing a different stretch of it
    hangarView: [0, 0.45].map((along) => {
      const map = canvasTex(256, 256, hangarView);
      map.wrapS = THREE.RepeatWrapping;
      map.offset.x = along;
      return new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false });
    }),
    smoked: basic('#0A1420', { opacity: 0.35 }),
    glint: basic('#FFFFFF', { opacity: 0.22 }),
  };
}

export function build({ zones }) {
  const M = materials();
  const game = gameRoom(zones.lounge, M);
  const mess = galley(zones.galley, M);
  const bunk = quarters(zones.quarters, M);
  const den = closet(zones.closet, M);
  tune(game.game, 0);
  return {
    tv: game.game,
    seat: game.seat,
    ports: game.ports,
    galleyPorts: mess.ports,
    doors: [game.doorway, mess.doorway, bunk.doorway],
    zone: zones.lounge,
    zones,
    hidden: null,
    closet: { door: den.door, frame: den.frame, bulb: den.bulb, halo: den.halo, light: den.light, block: DOOR_BLOCKS.closet, ajar: 0, from: 0, count: 0 },
    started: false,
    last: null,
  };
}

///////////////
// Controls
///////////////

// What the game holds now, for its tip to read.
let current = null;

export const controls = [
  {
    id: 'lounge-tv',
    part: 'lounge-game',
    kind: 'button',
    label: 'Board game: deal a game',
    tip: () => {
      const on = current?.tv?.channel ?? 0;
      return on === 0 ? 'Board game: deal a game' : on === 1 ? `Board game: ${CHANNELS[1].toLowerCase()}. Play the last lap` : `Board game: ${CHANNELS[2].toLowerCase()}. Pack it away`;
    },
    seconds: 0.5,
    // A click steps the game on: dealt, the last lap, packed away; the die tumbles with it.
    move: (p, own, state) => {
      const game = own?.tv;
      if (!game) return;
      const channel = (state?.count ?? 0) % CHANNELS.length;
      if (channel !== game.channel) {
        game.channel = channel;
        tune(game, game.drawn < 0 ? 0 : game.drawn);
        if (!channel) rest(game);
      }
      const roll = ((state?.count ?? 0) - 1 + smooth(p)) * Math.PI;
      game.die.rotation.set(roll, roll * 0.5, 0);
      game.die.position.y = 0.02 + 0.1 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'lounge-couch',
    part: 'lounge-couch',
    kind: 'seat',
    act: 'sit',
    label: 'Bench: sit at the game',
    seat: { eye: L.couch.eye, look: [BOARD.at[0], BOARD.at[1], BOARD.at[2] + 0.1], stand: [L.couch.at[0], 0, 2.0] },
  },
  {
    id: 'closet-door',
    part: 'closet-door',
    kind: 'button',
    label: 'Supply closet: open the door',
    tip: () => ((current?.closet?.ajar ?? 0) > 0.5 ? 'Supply closet: shut the door' : 'Supply closet: open the door'),
    seconds: 0.9,
    // It swings from wherever it is toward open or shut.
    move: (p, own, state) => {
      const door = own?.closet;
      if (!door) return;
      if (door.count !== state?.count) {
        door.count = state?.count;
        door.from = door.ajar;
      }
      door.ajar = door.from + ((state?.on ? 1 : 0) - door.from) * smooth(p);
      hang(door);
    },
  },
];

// The closet's door at how far it is open, its block, and the bulb, lit as it opens.
function hang(door) {
  door.door.rotation.y = SWING * door.ajar;
  door.block.low = door.ajar > 0.5 ? Infinity : -Infinity;
  const on = Math.min(1, door.ajar * 3);
  door.light.intensity = BULB.power * on;
  door.halo.material.opacity = 0.7 * on;
  door.bulb.material.color.set(on > 0.05 ? '#FFF0C4' : '#5A5650');
}

// The pieces back on their squares, the game packed away.
function rest(game) {
  for (const p of game.pieces) {
    const [x, z] = square(p.home);
    p.piece.position.set(x, 0.007, z);
    p.at = p.home;
  }
}

///////////////
// Every frame
///////////////

// The sliding doors open while the owner comes up to one facing it, or stands in its doorway while
// it is open, and shut otherwise; a block stops the feet until its door is more than half open
// (enterprise/quarters.js).
function slide(doors, feet, dt) {
  for (const door of doors) {
    let want = 0;
    if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
      const dx = door.at[0] - feet.x;
      const dz = door.at[2] - feet.z;
      const far = Math.hypot(dx, dz);
      const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
      const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
      want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
    }
    door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
    door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
    const k = smooth(door.ajar);
    for (const { leaf, k: run, base, travel } of door.leaves) leaf.position.z = base + run * travel * k;
  }
}

// The game's glow on the room while it is on: the board's green-white, flickering with the light
// running along the path; gold, pulsing, on the last lap.
const GREEN = new THREE.Color('#C8F8A0');
const GOLD = new THREE.Color('#FFD84A');
function shine(game, t) {
  if (!game.channel) {
    game.light.intensity = 0;
    game.material.emissive.setScalar(0.55);
    return;
  }
  const flicker = game.channel === 1 ? 0.85 + 0.15 * hash(Math.floor(t * 9)) : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 9));
  game.light.color.copy(game.channel === 1 ? GREEN : GOLD);
  game.light.intensity = GLOWING.power * flicker;
  game.material.emissive.setScalar(0.9);
}

// The pieces in play: each hops a square at a time round the path at its own pace; on the last
// lap they gather at the finish and turn on the spot.
function play(game, t) {
  if (!game.channel) return;
  game.pieces.forEach((p, i) => {
    if (game.channel === 2) {
      const [x, z] = square(STEPS - 2 + (i % 2));
      p.piece.position.set(x + (i - 1) * 0.03, 0.007 + 0.015 * Math.abs(Math.sin(t * 6 + i)), z);
      p.piece.rotation.y = t * 2 + i;
      return;
    }
    const pace = 1.1 + 0.35 * i;
    const go = t * pace + i * 0.37;
    const step = Math.floor(go);
    const f = go - step;
    const [ax, az] = square(p.home + step);
    const [bx, bz] = square(p.home + step + 1);
    const e = smooth(Math.min(1, f * 2.5));
    p.piece.position.set(ax + (bx - ax) * e, 0.007 + 0.03 * Math.sin(Math.PI * Math.min(1, f * 2.5)), az + (bz - az) * e);
  });
}

// The rooms and the boxes they stand in, for telling whether the owner is in one.
const BOUNDS = {
  lounge: [L.x0, 3.5, L.z0, L.z1],
  galley: [G.x0, 3.5, G.z0, G.z1],
  quarters: [-3.2, Q.x1, Q.z0, Q.z1],
  closet: [K.x0, K.x1, K.z0, K.z1],
};
const inRoom = (feet, id) => {
  const [x0, x1, z0, z1] = BOUNDS[id];
  return !!feet && Math.abs(feet.y ?? 0) < 1.4 && feet.x > x0 && feet.x < x1 && feet.z > z0 && feet.z < z1;
};

// What of each room lies behind its door: every part but the door itself and the lamps (which the
// cabin pools and lights by itself). A room hides these while its door is shut and the owner is
// outside it, so that from the hall or the passage a shut door costs no more than its frame and
// leaf.
function behind(zone, keep) {
  return zone.children.filter((child) => !keep.includes(child) && !child.isPointLight);
}

export function idle(t, own, drive = {}) {
  if (!own?.tv) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  current = own;
  // Aboard, the closet's door is shut until it is worked.
  if (!own.started) {
    own.started = true;
    hang(own.closet);
  }
  slide(own.doors, drive.feet, dt);
  if (!own.hidden) {
    const [game, mess, bunk] = own.doors;
    const keep = (door) => [door.frame, ...door.leaves.map(({ leaf }) => leaf)];
    own.hidden = behind(own.zones.lounge, keep(game));
    own.rooms = [
      { id: 'lounge', door: game, parts: own.hidden },
      { id: 'galley', door: mess, parts: behind(own.zones.galley, keep(mess)) },
      { id: 'quarters', door: bunk, parts: behind(own.zones.quarters, keep(bunk)) },
      { id: 'closet', door: own.closet, parts: behind(own.zones.closet, [own.closet.frame, own.closet.door]) },
    ];
  }
  // A room is drawn only while it can be seen: from inside it, or through its door while the door
  // is open. Until the owner is placed on the plan it is all drawn.
  for (const room of own.rooms) {
    const seen = !drive.zone || drive.zone === room.id || room.door.ajar > 0 || inRoom(drive.feet, room.id);
    for (const part of room.parts) part.visible = seen;
  }
  // The portholes show the hangar while the ship is in it, and space once it is out.
  const hangar = (drive.outside ?? 'hangar') === 'hangar';
  for (const port of [...own.ports, ...own.galleyPorts]) port.material = hangar ? port.userData.views.hangar : port.userData.views.space;
  // The board is drawn only while a game is on and it was seen in the last picture, ten times a
  // second at most.
  const game = own.tv;
  if (game.channel && game.shown && t - game.drawn >= REDRAW) tune(game, t);
  game.shown = false;
  shine(game, t);
  play(game, t);
}
