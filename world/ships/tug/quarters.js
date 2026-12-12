// The Tug's quarters in the deckhouse behind the cab: the mess, the bunk room and the companionway
// down to the engine room. The deckhouse's inside walls and ceiling, the bulkheads between the
// rooms with their doorways, and the mess's side of the cab's back wall are built here; the cab's
// side of that wall is the cab's, the deckhouse's outside the hull's.
//
// The mess is a crew's kitchen and dining room in one small space (frame 43): a hexagonal table
// on a drum pedestal in the middle, a bench under the round window outboard, two fixed stools,
// walls of beige and white lockers and drawers, the galley strip forward (hot plate, kettle, sink
// and tap, cups on a rail), a triangular-grid ceiling with two lamps. The bunk room is a crew space
// in the least room possible (frame 44): two bunks one over the other along the outboard wall in
// steel pans with wood lips and tubular guard rails, a fold-down table at their foot, a wall lamp
// and a fan, a small square window between the tiers, tall lockers opposite. The companionway is a
// landing with the suit locker outboard, a lifebuoy on the aft wall, a guard rail round the
// floor's well, and a steep stair of open treads with yellow nosings down aft through the well,
// under the aft wall and through the hatch in the working deck to the engine room; the doorway to
// it is a working craft's watertight door (frame 24), its leaf slid open, its levers on the jamb.
//
// Every doorway is 0.8 by 2.0, framed proud of its bulkhead with a raised sill and a chequer
// threshold both sides (frame 24). The hot plate, the fan, the reading lamp, the fold-down table
// and the suit locker work; a stool in the mess and the lower bunk can be sat on.
//
// Everything is in the hull's coordinates (plan.js). Each area is built in a group of its own
// inside its zone and merged by material, so each draws in a few calls and each can be counted
// against its budget.
import { THREE, std, box, cyl, ball, canvasTex } from '../../../storyboard/rig.js';
import { PAL, lit, grating, chequer, chevrons, stencil, bar, tube, rail, lamp, pane, gather, compact } from './kit.js';
import { PORTS } from './hull.js';
import { LEVEL, DECKHOUSE, BULKHEAD, HATCH, LADDER, ladderY, MESS, BUNKS, STAIRHEAD, DOORWAYS as ALL } from './plan.js';

///////////////
// Measurements
///////////////

const FLOOR = LEVEL.upper;                          // the deckhouse's floor
const CEIL = DECKHOUSE.ceiling;                     // its ceiling
const OUT = DECKHOUSE.x0 + DECKHOUSE.wall;          // the outboard wall's inner face
const IN = DECKHOUSE.x1 - DECKHOUSE.wall;           // the inboard wall's inner face
const AFT = DECKHOUSE.z0 + DECKHOUSE.wall;          // the aft wall's inner face
const HALF = BULKHEAD.thick / 2;
const DOWN = LEVEL.lower;                           // the engine room's floor, the companionway's foot

// Each room's run along z, from bulkhead face to bulkhead face.
const ROOM = {
  mess: { z0: BULKHEAD.mess + HALF, z1: BULKHEAD.cab - HALF },
  bunks: { z0: BULKHEAD.bunks + HALF, z1: BULKHEAD.mess - HALF },
  stair: { z0: AFT, z1: BULKHEAD.bunks - HALF },
};

export const DOORWAYS = ALL.filter((doorway) => ['cab-mess', 'mess-bunks', 'bunks-stair'].includes(doorway.id));

// The doorways' opening, all alike, on the inboard side of each bulkhead.
const [GX] = DOORWAYS[0].at;
const GAP = { x0: GX - DOORWAYS[0].span[0] / 2, x1: GX + DOORWAYS[0].span[0] / 2, head: FLOOR + DOORWAYS[0].span[1] };
const JAMB = 0.09;                                  // the doorway frame's width, proud of the bulkhead

// The companionway: its well in the floor, as wide as the hatch, from under the aft wall to the
// stair's head; the head of the opening under the aft wall; the hatch coaming's top on the deck.
const WELL = { x0: HATCH.x0, x1: HATCH.x1, z0: DECKHOUSE.z0, z1: LADDER.top };
const LINTEL = 5.95;
const COAMING = LEVEL.deck + 0.3;

// The furniture along the walls.
const BENCH = { z0: 4.0, z1: 5.5, x1: -4.4, seat: 5.88 };                       // under the round window
const GALLEY = { z0: 5.6, x1: -4.4, top: 6.3 };                                 // the galley strip, outboard forward
const LOCKERS = { z1: 3.95, x1: -4.4 };                                         // the tall lockers outboard aft
const PORT = { z: PORTS.mess.at[2], y: PORTS.mess.at[1], r: PORTS.mess.r };     // the mess's round window, as the hull cuts it
const TABLE = { at: MESS.blocks[0].at, top: 6.16, r: 0.56 };                    // the pedestal table, inside plan.js's block
const STOOLS = [[TABLE.at[0], 5.62], [TABLE.at[0], 3.88]];                      // fixed stools fore and aft of it
const SQUARES = PORTS.bunks.map(({ at: [, y, z], half }) => ({ z, y, half }));  // the bunk room's windows, as the hull cuts them
const BUNK = { x1: -3.88, z0: -0.17, z1: 2.07, low: 5.74, high: 7.04, deep: 0.14 };
const LEAF = { x: -4.35, half: 0.45, y: 6.15, deep: 0.45 };                     // the fold-down table at the bunks' foot
const SUITS = { x1: -4.32, z0: -2.6, z1: -1.4, top: 7.5 };                      // the suit locker on the landing

// The companionway's treads, the lowest first: the run of z each stands over and its height, read
// from ladderY so the steel and the feet agree. The engine room's floor is the step below the
// first, the deckhouse's floor the step above the last.
export const TREADS = Array.from({ length: LADDER.risers - 1 }, (_, i) => {
  const z0 = LADDER.foot + (i + 1) * LADDER.going;
  return { z0, z1: z0 + LADDER.going, y: ladderY(z0 + LADDER.going / 2) };
});
// The line along the treads' front edges.
const nosing = (z) => DOWN + ((z - LADDER.foot) * LADDER.rise) / LADDER.going;

// The areas as plan.js has them, with the furniture the feet go round besides the table and the
// bunks: the lockers, bench and galley along the mess's outboard wall, the fold-down table at the
// bunks' foot and the suit locker on the landing. No floor changes.
const blockOf = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2] });
export const AREAS = [
  { ...MESS, blocks: [...MESS.blocks, blockOf(OUT, BENCH.x1 + 0.27, ROOM.mess.z0, ROOM.mess.z1)] },
  { ...BUNKS, blocks: [...BUNKS.blocks, blockOf(OUT, BUNK.x1 + 0.29, ROOM.bunks.z0, ROOM.bunks.z1)] },
  { ...STAIRHEAD, blocks: [...STAIRHEAD.blocks, blockOf(OUT, SUITS.x1 + 0.26, SUITS.z0 - 0.17, SUITS.z1 + 0.17)] },
];

// The seats: on the forward stool, facing aft over the table to the round window; on the lower
// bunk's edge, facing the doorway to the mess.
const STOOL_SEAT = { eye: [STOOLS[0][0], FLOOR + 1.22, STOOLS[0][1]], look: [OUT, 6.5, 4.3], stand: [-3.0, FLOOR, STOOLS[0][1]] };
const BUNK_SEAT = { eye: [-3.57, FLOOR + 1.24, 0.7], look: [-2.2, 6.45, 2.25], stand: [-3.2, FLOOR, 0.7] };

///////////////
// Pictures
///////////////

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ease = (p) => p * p * (3 - 2 * p);

// A texture repeating every `u` by `v` metres on a surface whose uv runs in metres, its rows
// starting at the floor.
function tiled(px, py, u, v, draw) {
  const map = canvasTex(px, py, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / u, 1 / v);
  map.offset.set(0, -FLOOR / v);
  return map;
}
const mapped = (map, o = {}) => {
  const material = std('#FFFFFF', o);
  material.map = map;
  return material;
};

// Wall panels: seams at the edges with rivets along them, a skirting at the floor.
const panels = (base, seam, skirt) => (pen, w, h) => {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(255,255,255,0.06)');
  shade.addColorStop(1, 'rgba(0,0,0,0.08)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = seam;
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(0, 0, w, 2);
  for (let i = 0; i < 10; i += 1) {
    pen.beginPath();
    pen.arc(7, ((i + 0.5) * h) / 10, 1.8, 0, Math.PI * 2);
    pen.fill();
  }
  if (skirt) {
    pen.fillStyle = skirt;
    pen.fillRect(0, h - h * 0.045, w, h * 0.045);
  }
};

// The mess's ceiling: a triangular grid of light ribs, each with its shadow, over the grey
// structure above it (43).
function isogrid(pen, w, h) {
  pen.fillStyle = '#8E8C86';
  pen.fillRect(0, 0, w, h);
  const lattice = (dx, dy) => {
    pen.beginPath();
    for (const y of [0, h / 2, h]) {
      pen.moveTo(-w, y + dy);
      pen.lineTo(2 * w, y + dy);
    }
    for (let k = -2; k <= 3; k += 1) {
      pen.moveTo(k * w + dx, dy);
      pen.lineTo(k * w + w + dx, h + dy);
      pen.moveTo(k * w + dx, dy);
      pen.lineTo(k * w - w + dx, h + dy);
    }
    pen.stroke();
  };
  pen.lineWidth = w * 0.07;
  pen.strokeStyle = '#55534E';
  lattice(w * 0.03, h * 0.025);
  pen.strokeStyle = '#D6D9DC';
  lattice(0, 0);
  pen.fillStyle = '#EEF0F2';
  for (const [x, y] of [[0, 0], [w, 0], [w / 2, h / 2], [0, h], [w, h]]) {
    pen.beginPath();
    pen.arc(x, y, w * 0.07, 0, Math.PI * 2);
    pen.fill();
  }
}

// Rubber floor tiles, half a metre square, each a little different.
function tiles(pen, w, h) {
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const k = 64 + Math.round(hash(i * 3 + j * 7) * 10);
      pen.fillStyle = `rgb(${k - 6}, ${k}, ${k + 2})`;
      pen.fillRect((i * w) / 2, (j * h) / 2, w / 2, h / 2);
    }
  }
  pen.fillStyle = 'rgba(255,255,255,0.05)';
  for (let n = 0; n < 40; n += 1) pen.fillRect(hash(n) * w, hash(n + 50) * h, 2, 2);
  pen.fillStyle = '#2C2F31';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, h / 2, w, 2);
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(w / 2, 0, 2, h);
}

function bevel(pen, w, h, k = 4) {
  pen.fillStyle = 'rgba(255,255,255,0.4)';
  pen.fillRect(0, 0, w, k);
  pen.fillRect(0, 0, k, h);
  pen.fillStyle = 'rgba(0,0,0,0.3)';
  pen.fillRect(0, h - k, w, k);
  pen.fillRect(w - k, 0, k, h);
}

// A locker door as frame 43's: a latch at its top left, a label card beside it.
const lockerFace = (base, label) => (pen, w, h) => {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  bevel(pen, w, h);
  pen.fillStyle = '#2A2D31';
  pen.fillRect(w * 0.13, h * 0.11, w * 0.14, h * 0.22);
  pen.fillStyle = '#AEB4BA';
  pen.fillRect(w * 0.16, h * 0.14, w * 0.08, h * 0.16);
  pen.fillStyle = '#F6F3EA';
  pen.fillRect(w * 0.36, h * 0.12, w * 0.36, h * 0.17);
  pen.strokeStyle = '#7E7B72';
  pen.lineWidth = 1;
  pen.strokeRect(w * 0.36, h * 0.12, w * 0.36, h * 0.17);
  stencil(pen, label, w * 0.54, h * 0.205, h * 0.11, PAL.ink, 'center', w * 0.32);
  pen.fillStyle = 'rgba(60,60,60,0.4)';
  for (let i = 0; i < 2; i += 1) pen.fillRect(w * 0.36, h * (0.34 + i * 0.05), w * 0.3, 2);
};

// A drawer front: a pull slot and a small label.
function drawerFace(pen, w, h) {
  pen.fillStyle = '#E9E4D6';
  pen.fillRect(0, 0, w, h);
  bevel(pen, w, h, 3);
  pen.fillStyle = '#34373B';
  pen.fillRect(w * 0.32, h * 0.22, w * 0.36, h * 0.24);
  pen.fillStyle = '#7A7E83';
  pen.fillRect(w * 0.34, h * 0.24, w * 0.32, h * 0.06);
  pen.fillStyle = '#F7F4EC';
  pen.fillRect(w * 0.74, h * 0.2, w * 0.16, h * 0.3);
}

// A tall steel locker (44): louvres top and bottom, a card holder, a handle.
function tallFace(pen, w, h) {
  pen.fillStyle = '#A5ACB1';
  pen.fillRect(0, 0, w, h);
  bevel(pen, w, h, 3);
  pen.fillStyle = '#3A3F44';
  for (let i = 0; i < 5; i += 1) {
    pen.fillRect(w * 0.2, h * (0.05 + i * 0.025), w * 0.6, h * 0.01);
    pen.fillRect(w * 0.2, h * (0.84 + i * 0.025), w * 0.6, h * 0.01);
  }
  pen.fillStyle = '#E9E6DC';
  pen.fillRect(w * 0.25, h * 0.22, w * 0.5, h * 0.05);
  pen.strokeStyle = '#4A4F55';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.25, h * 0.22, w * 0.5, h * 0.05);
  pen.fillStyle = '#2A2D31';
  pen.fillRect(w * 0.78, h * 0.44, w * 0.08, h * 0.14);
  pen.fillStyle = '#C62E24';
  pen.fillRect(w * 0.22, h * 0.31, w * 0.1, h * 0.012);
}

// The suit locker's doors: louvres, a yellow placard.
function suitFace(pen, w, h) {
  pen.fillStyle = '#87948B';
  pen.fillRect(0, 0, w, h);
  bevel(pen, w, h, 3);
  pen.fillStyle = '#353B37';
  for (let i = 0; i < 6; i += 1) {
    pen.fillRect(w * 0.18, h * (0.05 + i * 0.022), w * 0.64, h * 0.009);
    pen.fillRect(w * 0.18, h * (0.82 + i * 0.022), w * 0.64, h * 0.009);
  }
  pen.fillStyle = PAL.yellow;
  pen.fillRect(w * 0.1, h * 0.3, w * 0.8, h * 0.09);
  stencil(pen, 'SUITS', w * 0.5, h * 0.345, h * 0.05, PAL.hazard, 'center', w * 0.7);
  pen.fillStyle = '#EDEAE0';
  pen.fillRect(w * 0.14, h * 0.42, w * 0.72, h * 0.06);
  stencil(pen, 'HELMETS / BOOTS', w * 0.5, h * 0.45, h * 0.022, PAL.ink, 'center', w * 0.64);
}

// Bedding: a quilted khaki mattress, and a patterned one (44).
function quiltFace(pen, w, h) {
  pen.fillStyle = '#B09658';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(70,55,25,0.45)';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let k = -h; k < w + h; k += 24) {
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k + h, 0);
    pen.lineTo(k, h);
  }
  pen.stroke();
}
function leavesFace(pen, w, h) {
  pen.fillStyle = '#C9C29A';
  pen.fillRect(0, 0, w, h);
  for (let n = 0; n < 140; n += 1) {
    pen.fillStyle = ['#4E6B45', '#6F8A55', '#C9A63A', '#3F5A49'][n % 4];
    pen.beginPath();
    pen.ellipse(hash(n * 2) * w, hash(n * 2 + 1) * h, 4 + hash(n + 9) * 5, 2 + hash(n + 13) * 3, hash(n + 21) * Math.PI, 0, Math.PI * 2);
    pen.fill();
  }
}

// The porthole's bolted flange.
function flangeFace(pen, w, h) {
  pen.fillStyle = '#8F969D';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const x = w / 2 + Math.cos(a) * w * 0.42;
    const y = h / 2 + Math.sin(a) * h * 0.42;
    pen.fillStyle = '#4A5056';
    pen.beginPath();
    pen.arc(x, y, w * 0.022, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#C3C8CD';
    pen.beginPath();
    pen.arc(x - 1, y - 1, w * 0.008, 0, Math.PI * 2);
    pen.fill();
  }
}

// The lifebuoy: orange with four white bands round its ring.
function buoyFace(pen, w, h) {
  pen.fillStyle = '#EF6A1C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F2EFE8';
  for (let i = 0; i < 4; i += 1) pen.fillRect(((i + 0.06) * w) / 4, 0, w * 0.05, h);
}

// A plate over a doorway.
const doorPlate = (words) => (pen, w, h) => {
  pen.fillStyle = '#1E2227';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h * 0.09);
  pen.fillRect(0, h * 0.91, w, h * 0.09);
  stencil(pen, words, w / 2, h * 0.53, h * 0.48, PAL.paper, 'center', w * 0.88);
};

// The watch rota on its cork board.
function rotaFace(pen, w, h) {
  pen.fillStyle = '#5A3B24';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#A57A4E';
  pen.fillRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);
  pen.fillStyle = '#F3F0E6';
  pen.fillRect(w * 0.08, h * 0.1, w * 0.56, h * 0.8);
  stencil(pen, 'WATCH ROTA  TG-16', w * 0.36, h * 0.17, h * 0.07, PAL.ink, 'center', w * 0.5);
  pen.fillStyle = '#5B5F66';
  ['DECK', 'ENGINE', 'GALLEY', 'ARM'].forEach((row, i) => {
    const y = h * (0.3 + i * 0.14);
    pen.fillStyle = '#5B5F66';
    pen.fillRect(w * 0.1, y + h * 0.06, w * 0.52, 1);
    stencil(pen, row, w * 0.17, y + h * 0.025, h * 0.045, PAL.ink, 'center', w * 0.12);
    pen.fillStyle = '#5B5F66';
    for (let c = 0; c < 6; c += 1) if (hash(i * 6 + c) > 0.45) pen.fillRect(w * (0.25 + c * 0.065), y, w * 0.045, h * 0.045);
  });
  pen.fillStyle = '#FFF6B8';
  pen.fillRect(w * 0.68, h * 0.14, w * 0.25, h * 0.28);
  pen.fillStyle = '#DDE8F2';
  pen.fillRect(w * 0.69, h * 0.5, w * 0.24, h * 0.34);
  pen.fillStyle = '#6A6E74';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * 0.71, h * (0.2 + i * 0.05), w * 0.18, 2);
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.71, h * (0.56 + i * 0.05), w * 0.19, 2);
  pen.fillStyle = '#C8281E';
  for (const [x, y] of [[0.36, 0.12], [0.8, 0.16], [0.81, 0.52]]) {
    pen.beginPath();
    pen.arc(w * x, h * y, w * 0.012, 0, Math.PI * 2);
    pen.fill();
  }
}

// A square-cased bulkhead clock at ten past ten.
function clockFace(pen, w, h) {
  pen.fillStyle = '#22262B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F4F1E8';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#1A1C20';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    pen.lineWidth = i % 3 ? 2 : 4;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.sin(a) * w * 0.34, h / 2 - Math.cos(a) * h * 0.34);
    pen.lineTo(w / 2 + Math.sin(a) * w * 0.4, h / 2 - Math.cos(a) * h * 0.4);
    pen.stroke();
  }
  stencil(pen, 'TG-16', w / 2, h * 0.66, h * 0.07, '#6A6E74', 'center', w * 0.3);
  const hand = (a, r, k) => {
    pen.lineWidth = k;
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(w / 2 + Math.sin(a) * r, h / 2 - Math.cos(a) * r);
    pen.stroke();
  };
  hand((10.17 / 12) * Math.PI * 2, w * 0.22, 5);
  hand((2 / 12) * Math.PI * 2, w * 0.33, 3);
  pen.fillStyle = '#C8281E';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.03, 0, Math.PI * 2);
  pen.fill();
}

// Over the companionway's opening: ENGINE ROOM and an arrow down, MIND YOUR HEAD, and chevrons on
// the lintel.
function lintelFace(pen, w, h) {
  pen.fillStyle = '#1E2227';
  pen.fillRect(0, 0, w, h * 0.62);
  stencil(pen, 'ENGINE ROOM', w / 2, h * 0.17, h * 0.15, PAL.paper, 'center', w * 0.86);
  pen.fillStyle = PAL.yellow;
  pen.beginPath();
  pen.moveTo(w * 0.44, h * 0.3);
  pen.lineTo(w * 0.56, h * 0.3);
  pen.lineTo(w * 0.56, h * 0.42);
  pen.lineTo(w * 0.62, h * 0.42);
  pen.lineTo(w * 0.5, h * 0.56);
  pen.lineTo(w * 0.38, h * 0.42);
  pen.lineTo(w * 0.44, h * 0.42);
  pen.closePath();
  pen.fill();
  pen.fillRect(0, h * 0.62, w, h * 0.13);
  stencil(pen, 'MIND YOUR HEAD', w / 2, h * 0.685, h * 0.08, PAL.hazard, 'center', w * 0.86);
  pen.save();
  pen.translate(0, h * 0.75);
  chevrons(pen, w, h * 0.25, { stripe: Math.round(h * 0.12) });
  pen.restore();
}

function firstAidFace(pen, w, h) {
  pen.fillStyle = '#1F7A4A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#F4F4F0';
  pen.fillRect(w * 0.4, h * 0.12, w * 0.2, h * 0.52);
  pen.fillRect(w * 0.22, h * 0.29, w * 0.56, h * 0.18);
  stencil(pen, 'FIRST AID', w / 2, h * 0.82, h * 0.13, '#F4F4F0', 'center', w * 0.84);
}

function leverFace(pen, w, h) {
  pen.fillStyle = PAL.yellow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.hazard;
  for (const [cy, up] of [[0.3, true], [0.72, false]]) {
    pen.beginPath();
    pen.moveTo(w * 0.5, h * (up ? cy - 0.12 : cy + 0.12));
    pen.lineTo(w * 0.8, h * (up ? cy + 0.06 : cy - 0.06));
    pen.lineTo(w * 0.2, h * (up ? cy + 0.06 : cy - 0.06));
    pen.closePath();
    pen.fill();
  }
  stencil(pen, 'OPEN', w / 2, h * 0.06, h * 0.07, PAL.hazard, 'center', w * 0.86);
  stencil(pen, 'SHUT', w / 2, h * 0.94, h * 0.07, PAL.hazard, 'center', w * 0.86);
}

function lifejacketFace(pen, w, h) {
  pen.fillStyle = '#EF6A1C';
  pen.fillRect(0, 0, w, h);
  stencil(pen, 'LIFEJACKETS  4', w / 2, h * 0.54, h * 0.56, PAL.hazard, 'center', w * 0.88);
}

function intercomFace(pen, w, h) {
  pen.fillStyle = '#5C6672';
  pen.fillRect(0, 0, w, h);
  bevel(pen, w, h, 2);
  pen.fillStyle = '#1D2024';
  for (let i = 0; i < 5; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      pen.beginPath();
      pen.arc(w * (0.25 + i * 0.125), h * (0.14 + j * 0.06), w * 0.03, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.fillStyle = '#C8281E';
  pen.fillRect(w * 0.2, h * 0.56, w * 0.24, h * 0.1);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(w * 0.56, h * 0.56, w * 0.24, h * 0.1);
  stencil(pen, 'CAB', w / 2, h * 0.8, h * 0.1, PAL.paper, 'center', w * 0.8);
}

function warningFace(pen, w, h) {
  pen.fillStyle = '#D8D4C8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.hazard;
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.06);
  pen.lineTo(w * 0.96, h * 0.9);
  pen.lineTo(w * 0.04, h * 0.9);
  pen.closePath();
  pen.fill();
  pen.fillStyle = PAL.yellow;
  pen.beginPath();
  pen.moveTo(w / 2, h * 0.17);
  pen.lineTo(w * 0.86, h * 0.84);
  pen.lineTo(w * 0.14, h * 0.84);
  pen.closePath();
  pen.fill();
  pen.fillStyle = PAL.hazard;
  pen.beginPath();
  pen.moveTo(w * 0.54, h * 0.32);
  pen.lineTo(w * 0.4, h * 0.6);
  pen.lineTo(w * 0.52, h * 0.58);
  pen.lineTo(w * 0.44, h * 0.8);
  pen.lineTo(w * 0.62, h * 0.5);
  pen.lineTo(w * 0.5, h * 0.52);
  pen.closePath();
  pen.fill();
}

// Every picture of the quarters on one canvas, so the signs, the locker fronts and the bedding of
// a room draw together. Decals are [width, height in metres, draw], drawn at PPM; the rest are
// [width, height in pixels, draw], stretched over a whole face.
const PPM = 420;
const DECALS = {
  rota: [0.56, 0.42, rotaFace],
  clock: [0.24, 0.24, clockFace],
  cab: [0.6, 0.12, doorPlate('CAB')],
  berths: [0.6, 0.12, doorPlate('BERTHS')],
  mess: [0.6, 0.12, doorPlate('MESS')],
  companion: [0.6, 0.12, doorPlate('COMPANIONWAY')],
  lintel: [WELL.x1 - WELL.x0, 0.66, lintelFace],
  firstAid: [0.28, 0.28, firstAidFace],
  levers: [0.12, 0.46, leverFace],
  lifejackets: [0.6, 0.09, lifejacketFace],
  intercom: [0.14, 0.22, intercomFace],
  warning: [0.12, 0.12, warningFace],
};
const PICTURES = {
  ...Object.fromEntries(Object.entries(DECALS).map(([key, [w, h, draw]]) => [key, [Math.round(w * PPM), Math.round(h * PPM), draw]])),
  lockerWhite: [128, 128, lockerFace('#ECE9E1', 'T 34')],
  lockerBeige: [128, 128, lockerFace('#CFC5AE', 'F 12')],
  drawer: [128, 48, drawerFace],
  tall: [96, 288, tallFace],
  suit: [96, 288, suitFace],
  quilt: [288, 96, quiltFace],
  leaves: [288, 96, leavesFace],
  flange: [192, 192, flangeFace],
  buoy: [256, 32, buoyFace],
};

// Packs the pictures in rows on one canvas; uv(key) gives a picture's corners in it.
function atlas(pictures) {
  const W = 1024;
  const PAD = 6;
  const cells = {};
  let x = PAD;
  let y = PAD;
  let row = 0;
  for (const [key, [w, h]] of Object.entries(pictures).sort((a, b) => b[1][1] - a[1][1])) {
    if (x + w + PAD > W) {
      x = PAD;
      y += row + PAD;
      row = 0;
    }
    cells[key] = { x, y, w, h };
    x += w + PAD;
    row = Math.max(row, h);
  }
  const H = 2 ** Math.ceil(Math.log2(y + row + PAD));
  const map = canvasTex(W, H, (pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, W, H);
    for (const [key, [, , draw]] of Object.entries(pictures)) {
      const c = cells[key];
      pen.save();
      pen.translate(c.x, c.y);
      pen.beginPath();
      pen.rect(0, 0, c.w, c.h);
      pen.clip();
      draw(pen, c.w, c.h);
      pen.restore();
    }
  });
  const uv = (key) => {
    const c = cells[key];
    return { u0: (c.x + 0.5) / W, u1: (c.x + c.w - 0.5) / W, v0: 1 - (c.y + c.h - 0.5) / H, v1: 1 - (c.y + 0.5) / H };
  };
  return { map, uv };
}

///////////////
// Shapes
///////////////

// A box spanning x0..x1, y0..y1, z0..z1.
const slab = (parent, x0, x1, y0, y1, z0, z1, material) => box(parent, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, false);

// A flat quad through four corners, counter-clockwise seen from its face, with a uv at each.
function quad(parent, corners, material, uvs) {
  const order = [0, 1, 2, 0, 2, 3];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => corners[i]), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => uvs[i]), 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Upright rectangles in the planes x = at and z = at, and flat ones at y = at, seen from the side
// `face` (+1: from the plus side). Their uv runs in metres of the hull, so a wall built in pieces
// round an opening tiles as one.
const xRect = (parent, x, z0, z1, y0, y1, face, material, uvs) => {
  const corners = face > 0 ? [[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]] : [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
  return quad(parent, corners, material, uvs ?? corners.map(([, y, z]) => [-face * z, y]));
};
const zRect = (parent, z, x0, x1, y0, y1, face, material, uvs) => {
  const corners = face > 0 ? [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] : [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]];
  return quad(parent, corners, material, uvs ?? corners.map(([x, y]) => [face * x, y]));
};
const yRect = (parent, y, x0, x1, z0, z1, face, material, uvs) => {
  const corners = face > 0 ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]] : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  return quad(parent, corners, material, uvs ?? corners.map(([x, , z]) => [x, -face * z]));
};

// A mesh's uv squeezed into one picture of the atlas.
function fit(mesh, cell) {
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, cell.u0 + uv.getX(i) * (cell.u1 - cell.u0), cell.v0 + uv.getY(i) * (cell.v1 - cell.v0));
  uv.needsUpdate = true;
  return mesh;
}

// One of DECALS on a wall, centred at `at`, facing `face` ('+x', '-x', '+z', '-z').
function decal(parent, kit, key, [x, y, z], face) {
  const [w, h] = DECALS[key];
  const c = kit.sheet.uv(key);
  const uvs = [[c.u0, c.v0], [c.u1, c.v0], [c.u1, c.v1], [c.u0, c.v1]];
  const s = face[0] === '+' ? 1 : -1;
  if (face[1] === 'x') return xRect(parent, x, z - w / 2, z + w / 2, y - h / 2, y + h / 2, s, kit.m.sheet, uvs);
  return zRect(parent, z, x - w / 2, x + w / 2, y - h / 2, y + h / 2, s, kit.m.sheet, uvs);
}

// A bank of locker doors and drawers on a wall: the carcass from the wall (the plane `axis` = `at`)
// out to `deep`, `face` the way its fronts look, from a0 to a1 along the wall in `cols`; `rows`
// are [y0, y1, picture], lockers alternating beige and white by row; a toe kick under the lowest.
function bank(parent, kit, { axis, at, face, a0, a1, rows, cols, deep, kick = true }) {
  const { m, sheet } = kit;
  const front = at + face * deep;
  const y0 = Math.min(...rows.map((r) => r[0]));
  const y1 = Math.max(...rows.map((r) => r[1]));
  const span = (u0, u1, v0, v1, w0, w1, material) => (axis === 'x' ? slab(parent, w0, w1, v0, v1, u0, u1, material) : slab(parent, u0, u1, v0, v1, w0, w1, material));
  span(a0, a1, y0, y1, at, front - face * 0.02, m.carcass);
  if (kick) span(a0, a1, FLOOR, y0, at, front - face * 0.07, m.dark);
  const step = (a1 - a0) / cols;
  rows.forEach(([r0, r1, picture], j) => {
    const key = picture === 'locker' ? (j % 2 ? 'lockerWhite' : 'lockerBeige') : picture;
    for (let i = 0; i < cols; i += 1) fit(span(a0 + i * step + 0.008, a0 + (i + 1) * step - 0.008, r0 + 0.008, r1 - 0.008, front - face * 0.02, front, m.sheet), sheet.uv(key));
  });
}

// A bulkhead's face toward one room (seen from `face`): the doorway's opening cut in it, the frame
// proud round the opening with the bosses of its dogs, and a chequer threshold on this side.
function bulkhead(parent, kit, z, face, wall) {
  const { m } = kit;
  zRect(parent, z, OUT, GAP.x0, FLOOR, CEIL, face, wall);
  zRect(parent, z, GAP.x1, IN, FLOOR, CEIL, face, wall);
  zRect(parent, z, GAP.x0, GAP.x1, GAP.head, CEIL, face, wall);
  const proud = z + face * 0.045;
  slab(parent, GAP.x0 - JAMB, GAP.x0, FLOOR, GAP.head + JAMB, z, proud, m.frame);
  slab(parent, GAP.x1, GAP.x1 + JAMB, FLOOR, GAP.head + JAMB, z, proud, m.frame);
  slab(parent, GAP.x0 - JAMB, GAP.x1 + JAMB, GAP.head, GAP.head + JAMB, z, proud, m.frame);
  for (const y of [5.75, 6.6, 7.2]) {
    for (const x of [GAP.x0 - JAMB / 2, GAP.x1 + JAMB / 2]) slab(parent, x - 0.014, x + 0.014, y - 0.014, y + 0.014, proud, proud + face * 0.014, m.dark);
  }
  slab(parent, GAP.x0 - 0.04, GAP.x1 + 0.04, FLOOR, FLOOR + 0.012, z + face * 0.1, z + face * 0.5, m.threshold);
}

// The opening through the bulkhead at zc: its lining, and the raised sill with a yellow top.
function opening(parent, kit, zc) {
  const { m } = kit;
  xRect(parent, GAP.x0, zc - HALF, zc + HALF, FLOOR, GAP.head, 1, m.frame);
  xRect(parent, GAP.x1, zc - HALF, zc + HALF, FLOOR, GAP.head, -1, m.frame);
  yRect(parent, GAP.head, GAP.x0, GAP.x1, zc - HALF, zc + HALF, -1, m.frame);
  slab(parent, GAP.x0, GAP.x1, FLOOR, FLOOR + 0.035, zc - 0.1, zc + 0.1, m.frame);
  slab(parent, GAP.x0, GAP.x1, FLOOR + 0.035, FLOOR + 0.045, zc - 0.1, zc + 0.1, m.yellow);
}

// A sign plate over a doorway, on the bulkhead face at z.
const overDoor = (parent, kit, key, z, face) => decal(parent, kit, key, [GX, GAP.head + JAMB + 0.075, z + face * 0.006], face > 0 ? '+z' : '-z');

// A fire extinguisher on its bracket on the wall x = wall, standing off it toward `s`.
function extinguisher(parent, kit, wall, z, s) {
  const { m } = kit;
  const x = wall + s * 0.09;
  slab(parent, wall, wall + s * 0.03, 5.6, 5.72, z - 0.05, z + 0.05, m.dark);
  cyl(parent, 0.075, 0.075, 0.5, m.red, x, 5.78, z, 10, false);
  cyl(parent, 0.05, 0.075, 0.06, m.red, x, 6.06, z, 10, false);
  cyl(parent, 0.022, 0.022, 0.08, m.dark, x, 6.12, z, 6, false);
  bar(parent, [x, 6.16, z], [x, 6.15, z + 0.1], 0.02, m.dark);
  tube(parent, [x, 6.1, z - 0.03], [x + s * 0.05, 5.62, z - 0.08], 0.012, m.dark, 5);
}

///////////////
// Materials
///////////////

function materials() {
  const sheet = atlas(PICTURES);
  const wallMap = (base, seam, skirt) => tiled(128, 320, 0.6, CEIL - FLOOR, panels(base, seam, skirt));
  const m = {
    sheet: mapped(sheet.map, { rough: 0.62 }),
    messWall: mapped(wallMap('#D9D2C1', '#A49B88', '#5E5A52'), { rough: 0.8 }),
    bunkWall: mapped(wallMap('#E6E2D8', '#B8B0A0', '#6E3B22'), { rough: 0.7 }),
    landWall: mapped(wallMap('#B9C5BF', '#8E9A94', '#C9A227'), { rough: 0.75 }),
    grid: mapped(tiled(128, 222, 0.26, 0.26 * Math.sqrt(3), isogrid), { rough: 0.55, metal: 0.3 }),
    ceiling: mapped(tiled(128, 256, 0.6, 1.2, panels('#E9E6DE', '#BDB7AA', null)), { rough: 0.85 }),
    floor: mapped(tiled(128, 128, 1.0, 1.0, tiles), { rough: 0.88 }),
    chequer: std(PAL.chequer, { rough: 0.55, metal: 0.4 }),
    threshold: std(PAL.chequer, { rough: 0.55, metal: 0.4 }),
    tread: std('#9AA0A8', { rough: 0.75, metal: 0.3 }),
    trunk: std('#8C9792', { rough: 0.85 }),
    frame: std('#7D868F', { rough: 0.55, metal: 0.25 }),
    door: std('#A4ADB4', { rough: 0.5, metal: 0.2 }),
    carcass: std('#B9B3A3', { rough: 0.8 }),
    steel: std('#C4C9CE', { rough: 0.32, metal: 0.6 }),
    darkSteel: std('#6E757C', { rough: 0.4, metal: 0.55 }),
    alu: std('#B3B9BF', { rough: 0.42, metal: 0.45 }),
    dark: std('#262A2F', { rough: 0.8 }),
    black: std('#141618', { rough: 0.85 }),
    yellow: std(PAL.yellow, { rough: 0.55 }),
    wood: std('#6E3B22', { rough: 0.6 }),
    laminate: std('#E4DAC3', { rough: 0.45 }),
    enamel: std('#EEEBE3', { rough: 0.5 }),
    vinyl: std('#3E5468', { rough: 0.5 }),
    bench: std('#CFC7B2', { rough: 0.8 }),
    tubing: std('#DCE3E6', { rough: 0.45, metal: 0.2 }),
    partition: std('#E2DED3', { rough: 0.7 }),
    blanket: std('#55657A', { rough: 0.95 }),
    pillow: std('#ECE9E0', { rough: 0.95 }),
    orange: std('#E8741F', { rough: 0.8 }),
    silver: std('#D7DADC', { rough: 0.3, metal: 0.4 }),
    red: std(PAL.red, { rough: 0.5 }),
    green: std('#2F4A3A', { rough: 0.6 }),
    white: std('#EDEBE6', { rough: 0.6 }),
    hat: std(PAL.yellow, { rough: 0.45 }),
    bottle: std('#3D5A47', { rough: 0.45, metal: 0.3 }),
    locker: std('#5B625E', { rough: 0.85 }),
    lens: lit(PAL.warm),
    cool: lit(PAL.cool),
    dim: std('#6D675C', { rough: 0.4 }),
    lampRed: lit(PAL.lampRed),
    lampAmber: lit(PAL.amber),
    under: lit('#FFE7C4'),
    bore: std('#7E858C', { rough: 0.6, metal: 0.3, side: THREE.BackSide }),
  };
  m.chequer.map = chequer(4, 4);
  m.threshold.map = chequer(4, 2);
  m.tread.map = grating(3, 1);
  return { m, sheet };
}

///////////////
// The mess
///////////////

// The round window outboard: its glass (a window onto outside), the bore through the wall, a frame
// ring, a bolted flange and four dogs.
function porthole(g, kit) {
  const { m, sheet } = kit;
  const sides = 20;
  pane(g, Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [OUT - 0.1, PORT.y + Math.sin(a) * PORT.r, PORT.z + Math.cos(a) * PORT.r];
  }));
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(PORT.r, PORT.r, 0.15, sides, 1, true), m.bore);
  bore.rotation.z = Math.PI / 2;
  bore.position.set(OUT - 0.075, PORT.y, PORT.z);
  g.add(bore);
  const flange = fit(new THREE.Mesh(new THREE.RingGeometry(PORT.r, PORT.r + 0.19, sides, 1), m.sheet), sheet.uv('flange'));
  flange.rotation.y = Math.PI / 2;
  flange.position.set(OUT + 0.006, PORT.y, PORT.z);
  g.add(flange);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PORT.r + 0.03, 0.04, 6, sides), m.frame);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(OUT + 0.02, PORT.y, PORT.z);
  g.add(ring);
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const y = PORT.y + Math.sin(a) * (PORT.r + 0.1);
    const z = PORT.z + Math.cos(a) * (PORT.r + 0.1);
    slab(g, OUT, OUT + 0.06, y - 0.025, y + 0.025, z - 0.025, z + 0.025, m.dark);
    slab(g, OUT + 0.06, OUT + 0.075, y - 0.05, y + 0.05, z - 0.012, z + 0.012, m.dark);
  }
}

// The outboard wall, the round window's opening cut in it.
function holedWall(g, z0, z1, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-z1, FLOOR);
  shape.lineTo(-z0, FLOOR);
  shape.lineTo(-z0, CEIL);
  shape.lineTo(-z1, CEIL);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(-PORT.z, PORT.y, PORT.r, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), material);
  wall.rotation.y = Math.PI / 2;
  wall.position.x = OUT;
  g.add(wall);
}

// A ceiling lamp of the mess (43): a housing with a lens and guard bars, hung on two hangers and
// tilted toward the table.
function messLamp(g, kit, x, z, tilt) {
  const { m } = kit;
  const fitting = new THREE.Group();
  fitting.position.set(x, CEIL - 0.17, z);
  fitting.rotation.z = tilt;
  g.add(fitting);
  slab(fitting, -0.12, 0.12, -0.055, 0.055, -0.33, 0.33, m.alu);
  slab(fitting, -0.09, 0.09, -0.07, -0.055, -0.3, 0.3, m.lens);
  for (let i = -3; i <= 3; i += 1) slab(fitting, -0.1, 0.1, -0.08, -0.07, i * 0.085 - 0.008, i * 0.085 + 0.008, m.alu);
  for (const s of [-1, 1]) slab(fitting, -0.02, 0.02, 0.055, 0.17, s * 0.25 - 0.02, s * 0.25 + 0.02, m.alu);
}

// The pedestal table (43): a hexagonal laminate top with a metal edge on a white drum with its
// knobs and a strap; a mug and a clipboard left on it.
function table(g, kit) {
  const { m } = kit;
  const [x, z] = TABLE.at;
  cyl(g, 0.36, 0.36, 0.04, m.dark, x, FLOOR + 0.02, z, 6, false);
  cyl(g, 0.3, 0.3, 0.58, m.enamel, x, FLOOR + 0.33, z, 6, false);
  cyl(g, 0.305, 0.305, 0.05, m.dark, x, 5.68, z, 6, false);
  cyl(g, 0.46, 0.3, 0.1, m.enamel, x, 6.06, z, 6, false);
  cyl(g, TABLE.r + 0.015, TABLE.r + 0.015, 0.03, m.alu, x, TABLE.top - 0.03, z, 6, false);
  cyl(g, TABLE.r, TABLE.r, 0.02, m.laminate, x, TABLE.top - 0.01, z, 6, false);
  for (const y of [5.52, 5.86]) {
    const knob = cyl(g, 0.035, 0.035, 0.05, m.dark, x + 0.27, y, z, 8, false);
    knob.rotation.z = Math.PI / 2;
    slab(g, x + 0.255, x + 0.265, y - 0.07, y + 0.07, z - 0.09, z + 0.09, m.alu);
  }
  cyl(g, 0.04, 0.036, 0.09, m.white, x + 0.2, TABLE.top + 0.045, z - 0.18, 8, false);
  slab(g, x + 0.2, x + 0.24, TABLE.top + 0.02, TABLE.top + 0.07, z - 0.185, z - 0.175, m.white);
  slab(g, x - 0.22, x + 0.02, TABLE.top, TABLE.top + 0.008, z + 0.05, z + 0.38, m.wood);
  slab(g, x - 0.2, x, TABLE.top + 0.008, TABLE.top + 0.01, z + 0.07, z + 0.33, m.white);
}

// A fixed stool on its post; returns the seat.
function stool(g, kit, x, z) {
  const { m } = kit;
  cyl(g, 0.13, 0.13, 0.015, m.alu, x, FLOOR + 0.008, z, 8, false);
  cyl(g, 0.03, 0.03, 0.42, m.alu, x, FLOOR + 0.21, z, 8, false);
  return cyl(g, 0.17, 0.16, 0.07, m.vinyl, x, FLOOR + 0.455, z, 12, false);
}

// The galley strip (forward, outboard): a base cabinet with a steel worktop, a sink and its tap,
// the hot plate and its kettle, a cup rail on the splashback, wall cupboards over it with a strip
// light under them. Returns the parts that work.
function galley(g, kit, zone) {
  const { m } = kit;
  const { z1 } = ROOM.mess;
  bank(g, kit, { axis: 'x', at: OUT, face: 1, a0: GALLEY.z0, a1: z1, deep: GALLEY.x1 - OUT, cols: 2, rows: [[5.5, 6.04, 'locker'], [6.04, 6.24, 'drawer']] });
  slab(g, OUT, GALLEY.x1 + 0.03, 6.24, GALLEY.top, GALLEY.z0 - 0.02, z1, m.steel);
  xRect(g, OUT + 0.004, GALLEY.z0, z1, GALLEY.top, 6.85, 1, m.steel);
  bank(g, kit, { axis: 'x', at: OUT, face: 1, a0: GALLEY.z0, a1: z1, deep: 0.33, cols: 2, rows: [[6.86, 7.56, 'locker']], kick: false });
  slab(g, OUT + 0.12, OUT + 0.24, 6.845, 6.855, GALLEY.z0 + 0.1, z1 - 0.1, m.under);
  // The sink, its tap and two knobs.
  slab(g, -4.78, -4.5, GALLEY.top, GALLEY.top + 0.004, 6.42, 6.84, m.darkSteel);
  slab(g, -4.74, -4.54, GALLEY.top + 0.004, GALLEY.top + 0.006, 6.46, 6.8, m.black);
  const tap = [[OUT + 0.05, GALLEY.top, 6.63], [OUT + 0.05, 6.56, 6.63], [OUT + 0.2, 6.56, 6.63], [OUT + 0.2, 6.47, 6.63]];
  for (let i = 0; i < tap.length - 1; i += 1) tube(g, tap[i], tap[i + 1], 0.013, m.steel, 6);
  for (const dz of [-0.08, 0.08]) cyl(g, 0.02, 0.02, 0.04, m.steel, OUT + 0.06, GALLEY.top + 0.02, 6.63 + dz, 6, false);
  // The cup rail, four cups on hooks; they swing on it while the ship shakes.
  tube(g, [OUT + 0.06, 6.74, 5.72], [OUT + 0.06, 6.74, 6.36], 0.01, m.steel, 6);
  for (const z of [5.72, 6.36]) slab(g, OUT, OUT + 0.06, 6.73, 6.75, z - 0.01, z + 0.01, m.steel);
  const cups = new THREE.Group();
  cups.position.set(OUT + 0.06, 6.74, 6.04);
  zone.add(cups);
  for (let i = 0; i < 4; i += 1) {
    const z = -0.24 + i * 0.16;
    slab(cups, -0.005, 0.005, -0.04, 0, z - 0.005, z + 0.005, m.steel);
    cyl(cups, 0.036, 0.031, 0.08, i % 2 ? m.white : m.vinyl, 0.03, -0.09, z, 8, false);
    slab(cups, -0.01, 0.0, -0.11, -0.05, z - 0.008, z + 0.008, m.white);
  }
  compact(cups);
  // The hot plate: its body is the control; its rings glow when it is on. A kettle on one.
  const plate = slab(zone, -4.8, -4.47, GALLEY.top, GALLEY.top + 0.035, 5.66, 6.28, m.black);
  plate.name = 'tug-hotplate';
  const ring = std('#2A2C2F', { rough: 0.6 });
  ring.emissive = new THREE.Color('#FF4A12');
  ring.emissiveIntensity = 0;
  const rings = [5.83, 6.12].map((z) => cyl(zone, 0.085, 0.085, 0.008, ring, -4.64, GALLEY.top + 0.039, z, 16, false));
  for (const z of [5.83, 6.12]) cyl(g, 0.018, 0.018, 0.02, m.alu, -4.46, GALLEY.top + 0.017, z, 8, false).rotation.z = Math.PI / 2;
  cyl(g, 0.065, 0.08, 0.17, m.steel, -4.64, GALLEY.top + 0.13, 5.83, 10, false);
  cyl(g, 0.02, 0.03, 0.03, m.black, -4.64, GALLEY.top + 0.23, 5.83, 8, false);
  tube(g, [-4.64, 6.6, 5.77], [-4.64, 6.6, 5.9], 0.012, m.black, 5);
  tube(g, [-4.58, 6.48, 5.87], [-4.52, 6.55, 5.92], 0.012, m.steel, 5);
  return { plate, rings, ring, cups };
}

function messRoom(g, kit, zone) {
  const { m } = kit;
  const { z0, z1 } = ROOM.mess;

  // The shell: floor, the grid ceiling with two beams and a duct, the walls and bulkheads.
  yRect(g, FLOOR, OUT, IN, z0, z1, 1, m.floor);
  yRect(g, CEIL, OUT, IN, z0, z1, -1, m.grid);
  for (const z of [3.7, 5.85]) slab(g, OUT, IN, CEIL - 0.07, CEIL, z - 0.035, z + 0.035, m.alu);
  slab(g, IN - 0.22, IN, CEIL - 0.15, CEIL, z0, z1, m.alu);
  for (const z of [3.2, 4.6, 6.2]) slab(g, IN - 0.2, IN - 0.02, CEIL - 0.152, CEIL - 0.15, z - 0.15, z + 0.15, m.dark);
  holedWall(g, z0, z1, m.messWall);
  xRect(g, IN, z0, z1, FLOOR, CEIL, -1, m.messWall);
  bulkhead(g, kit, z1, -1, m.messWall);
  bulkhead(g, kit, z0, 1, m.messWall);
  opening(g, kit, BULKHEAD.cab);
  opening(g, kit, BULKHEAD.mess);
  overDoor(g, kit, 'cab', z1, -1);
  overDoor(g, kit, 'berths', z0, 1);

  // Lockers and drawers: tall ones outboard aft, flush ones on both bulkheads, a band of drawers
  // along the inboard wall under a shelf.
  bank(g, kit, { axis: 'x', at: OUT, face: 1, a0: z0, a1: LOCKERS.z1, deep: LOCKERS.x1 - OUT, cols: 2, rows: [[5.5, 5.75, 'drawer'], [5.75, 6.0, 'drawer'], [6.0, 6.88, 'locker'], [6.88, 7.58, 'locker']] });
  const flush = [[5.5, 6.0, 'locker'], [6.0, 6.52, 'locker'], [6.52, 7.04, 'locker'], [7.04, 7.58, 'locker']];
  bank(g, kit, { axis: 'z', at: z0, face: 1, a0: LOCKERS.x1, a1: GAP.x0 - JAMB - 0.02, deep: 0.12, cols: 2, rows: flush });
  bank(g, kit, { axis: 'z', at: z1, face: -1, a0: GALLEY.x1, a1: GAP.x0 - JAMB - 0.02, deep: 0.12, cols: 2, rows: flush });
  bank(g, kit, { axis: 'x', at: IN, face: -1, a0: 3.15, a1: 6.45, deep: 0.08, cols: 6, rows: [[5.48, 5.74, 'drawer'], [5.74, 6.0, 'drawer'], [6.0, 6.26, 'drawer']] });
  slab(g, IN - 0.1, IN, 6.26, 6.29, 3.13, 6.47, m.laminate);

  // The bench under the round window, and the window.
  slab(g, OUT, BENCH.x1 - 0.02, FLOOR + 0.07, BENCH.seat - 0.1, BENCH.z0, BENCH.z1, m.bench);
  slab(g, OUT, BENCH.x1 - 0.06, FLOOR, FLOOR + 0.07, BENCH.z0 + 0.02, BENCH.z1 - 0.02, m.dark);
  slab(g, OUT, BENCH.x1 + 0.02, BENCH.seat - 0.1, BENCH.seat, BENCH.z0 + 0.02, BENCH.z1 - 0.02, m.vinyl);
  slab(g, OUT, OUT + 0.09, BENCH.seat + 0.04, 6.16, BENCH.z0 + 0.04, BENCH.z1 - 0.04, m.vinyl);
  for (const z of [4.5, 5.0]) slab(g, OUT + 0.09, OUT + 0.095, BENCH.seat + 0.06, 6.14, z - 0.006, z + 0.006, m.dark);
  porthole(g, kit);

  // The table and its stools; the forward stool is the seat.
  table(g, kit);
  const seat = stool(g, kit, ...STOOLS[0]);
  zone.add(seat);
  seat.name = 'tug-mess-stool';
  stool(g, kit, ...STOOLS[1]);

  // The inboard wall: the watch rota, the clock, the intercom, a grab rail, the extinguisher.
  decal(g, kit, 'rota', [IN - 0.006, 6.86, 5.05], '-x');
  slab(g, IN - 0.035, IN, 7.06, 7.34, 3.56, 3.84, m.dark);
  decal(g, kit, 'clock', [IN - 0.037, 7.2, 3.7], '-x');
  slab(g, IN - 0.05, IN, 6.56, 6.86, 6.12, 6.32, m.dark);
  decal(g, kit, 'intercom', [IN - 0.052, 6.71, 6.22], '-x');
  bar(g, [IN - 0.07, 6.6, 6.38], [IN - 0.07, 6.82, 6.38], 0.035, m.black);
  tube(g, [IN - 0.07, 6.45, 3.2], [IN - 0.07, 6.45, 6.4], 0.018, m.steel, 6);
  for (const z of [3.25, 4.8, 6.35]) slab(g, IN - 0.07, IN, 6.44, 6.46, z - 0.012, z + 0.012, m.steel);
  extinguisher(g, kit, IN, z0 + 0.25, -1);

  // The galley, the two ceiling lamps and their light.
  const works = galley(g, kit, zone);
  for (const z of [3.75, 5.75]) {
    messLamp(g, kit, -3.15, z, -0.28);
    lamp(zone, PAL.warm, 2.6, 6.5, [-3.2, CEIL - 0.32, z]);
  }
  zone.add(new THREE.HemisphereLight('#FFF0DA', '#4E4840', 0.32));
  return { ...works, seat };
}

///////////////
// The bunk room
///////////////

// The bunks (44): two tiers along the outboard wall, each a mattress in a steel pan with a wood lip
// and a tubular guard rail, aluminium posts at the front corners, a partition at the head, drawers
// under the lower one, a fascia over the top, pillows and blankets, a reading lamp over each.
// Returns the lower mattress (the seat) and the reading lamp that is switched.
function bunks(g, kit, zone) {
  const { m, sheet } = kit;
  const { z0, z1, x1 } = BUNK;
  bank(g, kit, { axis: 'x', at: OUT, face: 1, a0: z0 + 0.02, a1: z1 - 0.02, deep: x1 - OUT, cols: 2, rows: [[5.47, 5.68, 'drawer']] });
  let lower = null;
  for (const [base, picture, rise] of [[BUNK.low, 'quilt', 0.2], [BUNK.high, 'leaves', 0.26]]) {
    const top = base + BUNK.deep;
    slab(g, OUT, x1 - 0.02, base - 0.05, base, z0, z1, m.alu);
    const mattress = fit(slab(g, OUT + 0.02, x1 - 0.07, base, top, z0 + 0.03, z1 - 0.03, m.sheet), sheet.uv(picture));
    if (base === BUNK.low) lower = mattress;
    slab(g, x1 - 0.06, x1, base - 0.08, base + 0.06, z0, z1, m.wood);
    slab(g, OUT + 0.06, -4.08, top, top + 0.09, z0 + 0.06, z0 + 0.42, m.pillow);
    if (base === BUNK.low) slab(g, OUT + 0.03, x1 - 0.08, top, top + 0.02, 0.6, z1 - 0.05, m.blanket);
    else slab(g, OUT + 0.06, -4.02, top, top + 0.07, z1 - 0.5, z1 - 0.08, m.blanket);
    const rail = top + rise - 0.08;
    tube(g, [x1 - 0.03, rail, 0.22], [x1 - 0.03, rail, 1.85], 0.016, m.tubing, 6);
    for (const z of [0.22, 1.03, 1.85]) tube(g, [x1 - 0.03, base + 0.06, z], [x1 - 0.03, rail, z], 0.016, m.tubing, 6);
  }
  zone.add(lower);
  lower.name = 'tug-bunk';
  // The posts, the head partition, the fascia, the trim.
  for (const z of [z0 + 0.005, z1 - 0.005]) slab(g, x1 - 0.01, x1 + 0.04, FLOOR, CEIL, z - 0.025, z + 0.025, m.alu);
  slab(g, OUT, x1, FLOOR, CEIL, z0 - 0.04, z0, m.partition);
  slab(g, x1 - 0.04, x1 + 0.02, 7.4, CEIL, z0, z1, m.partition);
  slab(g, x1 - 0.045, x1 + 0.025, 7.38, 7.41, z0, z1, m.wood);
  slab(g, OUT, OUT + 0.012, 6.3, 6.34, z0, z1, m.wood);
  // The reading lamps on the head partition; the lower one is switched.
  const lamps = [];
  for (const [y, on] of [[6.3, true], [7.33, false]]) {
    const fitting = new THREE.Group();
    (on ? zone : g).add(fitting);
    slab(fitting, -4.48, -4.24, y - 0.05, y + 0.05, z0, z0 + 0.07, m.alu);
    const lens = slab(fitting, -4.45, -4.27, y - 0.065, y - 0.05, z0 + 0.005, z0 + 0.065, on ? m.lens : m.dim);
    lens.userData.on = m.lens;
    lens.userData.off = m.dim;
    slab(fitting, -4.22, -4.2, y - 0.02, y + 0.02, z0, z0 + 0.03, m.dark);
    lamps.push({ fitting, lens });
  }
  lamps[0].fitting.name = 'tug-bunk-lamp';
  const reading = lamp(zone, PAL.warm, 1.4, 2.6, [-4.36, 6.12, z0 + 0.25], 2);
  return { lower, lamp: { lens: lamps[0].lens, light: reading, on: true, click: 0, power: 1.4 } };
}

// The fold-down table at the bunks' foot, hung on the bulkhead: down, or folded flat against it.
function foldTable(zone, kit) {
  const { m } = kit;
  const hung = new THREE.Group();
  hung.position.set(LEAF.x, LEAF.y, ROOM.bunks.z1 - 0.02);
  hung.name = 'tug-bunk-table';
  zone.add(hung);
  slab(hung, -LEAF.half, LEAF.half, -0.03, 0, -LEAF.deep, 0, m.laminate);
  slab(hung, -LEAF.half - 0.015, LEAF.half + 0.015, -0.035, 0.005, -LEAF.deep - 0.02, -LEAF.deep, m.wood);
  for (const s of [-1, 1]) slab(hung, s * LEAF.half, s * (LEAF.half + 0.015), -0.035, 0.005, -LEAF.deep, 0, m.wood);
  for (const s of [-1, 1]) cyl(hung, 0.015, 0.015, 0.12, m.alu, s * 0.3, -0.015, 0.0, 8, false).rotation.z = Math.PI / 2;
  compact(hung);
  return { hinge: hung, target: false, open: 0, click: 0 };
}

// The fan on the forward bulkhead: a motor and a guard on a bracket, three blades that turn.
function fan(zone, kit) {
  const { m } = kit;
  const [x, y, z] = [-3.6, 7.3, ROOM.bunks.z1];
  const mount = new THREE.Group();
  zone.add(mount);
  slab(mount, x - 0.06, x + 0.06, y - 0.08, y + 0.08, z - 0.02, z, m.dark);
  slab(mount, x - 0.015, x + 0.015, y - 0.015, y + 0.015, z - 0.1, z - 0.02, m.dark);
  compact(mount);
  const head = new THREE.Group();
  head.name = 'tug-fan';
  head.position.set(x, y, z - 0.14);
  head.rotation.order = 'YXZ';
  head.rotation.set(0.38, Math.PI + 0.55, 0);
  zone.add(head);
  const body = new THREE.Group();
  head.add(body);
  cyl(body, 0.055, 0.065, 0.1, m.enamel, 0, 0, -0.07, 12, false).rotation.x = Math.PI / 2;
  for (const dz of [0.035, -0.015]) {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.006, 4, 18), m.steel);
    guard.position.z = dz;
    body.add(guard);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 4;
    bar(body, [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.035], [-Math.cos(a) * 0.16, -Math.sin(a) * 0.16, 0.035], 0.006, m.steel);
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    bar(body, [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.035], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.015], 0.006, m.steel);
  }
  compact(body);
  const rotor = new THREE.Group();
  head.add(rotor);
  cyl(rotor, 0.03, 0.03, 0.03, m.dark, 0, 0, 0.012, 8, false).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i += 1) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI * 2) / 3;
    rotor.add(blade);
    box(blade, 0.06, 0.12, 0.006, m.enamel, 0, 0.085, 0.012, false).rotation.y = 0.35;
  }
  compact(rotor);
  return { rotor, target: true, speed: 1, spin: 0, click: 0 };
}

function bunkRoom(g, kit, zone) {
  const { m } = kit;
  const { z0, z1 } = ROOM.bunks;

  // The shell: floor, panelled ceiling with wood trim, an inspection hatch and a vent, the walls
  // (the outboard one round the small window) and both bulkheads.
  yRect(g, FLOOR, OUT, IN, z0, z1, 1, m.floor);
  yRect(g, CEIL, OUT, IN, z0, z1, -1, m.ceiling);
  for (const z of [z0 + 0.03, 1.0, z1 - 0.03]) slab(g, OUT, IN, CEIL - 0.025, CEIL, z - 0.02, z + 0.02, m.wood);
  slab(g, -3.42, -3.38, CEIL - 0.025, CEIL, z0, z1, m.wood);
  for (const [a, b, c, d] of [[-3.15, -2.55, 0.0, 0.04], [-3.15, -2.55, 0.56, 0.6], [-3.15, -3.11, 0.04, 0.56], [-2.59, -2.55, 0.04, 0.56]]) slab(g, a, b, CEIL - 0.02, CEIL, c, d, m.wood);
  cyl(g, 0.012, 0.012, 0.03, m.alu, -2.85, CEIL - 0.035, 0.3, 6, false);
  cyl(g, 0.1, 0.1, 0.018, m.alu, -2.85, CEIL - 0.009, 1.75, 12, false);
  cyl(g, 0.07, 0.07, 0.02, m.dark, -2.85, CEIL - 0.01, 1.75, 12, false);
  let run = z0;
  for (const s of SQUARES) {
    xRect(g, OUT, run, s.z - s.half, FLOOR, CEIL, 1, m.bunkWall);
    xRect(g, OUT, s.z - s.half, s.z + s.half, FLOOR, s.y - s.half, 1, m.bunkWall);
    xRect(g, OUT, s.z - s.half, s.z + s.half, s.y + s.half, CEIL, 1, m.bunkWall);
    run = s.z + s.half;
  }
  xRect(g, OUT, run, z1, FLOOR, CEIL, 1, m.bunkWall);
  xRect(g, IN, z0, z1, FLOOR, CEIL, -1, m.bunkWall);
  bulkhead(g, kit, z1, -1, m.bunkWall);
  bulkhead(g, kit, z0, 1, m.bunkWall);
  opening(g, kit, BULKHEAD.bunks);
  overDoor(g, kit, 'mess', z1, -1);
  overDoor(g, kit, 'companion', z0, 1);

  // The two small square windows over the tiers, seated in the hull's openings: glass, bore, frame
  // and four bolts each.
  for (const s of SQUARES) {
    pane(g, [[OUT - 0.1, s.y - s.half, s.z + s.half], [OUT - 0.1, s.y - s.half, s.z - s.half], [OUT - 0.1, s.y + s.half, s.z - s.half], [OUT - 0.1, s.y + s.half, s.z + s.half]]);
    zRect(g, s.z - s.half, OUT - 0.15, OUT, s.y - s.half, s.y + s.half, 1, m.frame);
    zRect(g, s.z + s.half, OUT - 0.15, OUT, s.y - s.half, s.y + s.half, -1, m.frame);
    yRect(g, s.y - s.half, OUT - 0.15, OUT, s.z - s.half, s.z + s.half, 1, m.frame);
    yRect(g, s.y + s.half, OUT - 0.15, OUT, s.z - s.half, s.z + s.half, -1, m.frame);
    const f = 0.05;
    slab(g, OUT, OUT + 0.035, s.y - s.half - f, s.y - s.half, s.z - s.half - f, s.z + s.half + f, m.frame);
    slab(g, OUT, OUT + 0.035, s.y + s.half, s.y + s.half + f, s.z - s.half - f, s.z + s.half + f, m.frame);
    slab(g, OUT, OUT + 0.035, s.y - s.half, s.y + s.half, s.z - s.half - f, s.z - s.half, m.frame);
    slab(g, OUT, OUT + 0.035, s.y - s.half, s.y + s.half, s.z + s.half, s.z + s.half + f, m.frame);
    for (const dy of [-1, 1]) {
      for (const dz of [-1, 1]) {
        const [by, bz] = [s.y + dy * (s.half + f / 2), s.z + dz * (s.half + f / 2)];
        slab(g, OUT + 0.035, OUT + 0.05, by - 0.012, by + 0.012, bz - 0.012, bz + 0.012, m.dark);
      }
    }
  }

  // The bunks, the fold-down table, the fan, the tall lockers and the lifejacket locker.
  const made = bunks(g, kit, zone);
  const leaf = foldTable(zone, kit);
  for (const sx of [-1, 1]) slab(g, LEAF.x + sx * 0.3 - 0.03, LEAF.x + sx * 0.3 + 0.03, LEAF.y - 0.06, LEAF.y + 0.01, z1 - 0.02, z1, m.alu);
  const blower = fan(zone, kit);
  bank(g, kit, { axis: 'x', at: IN, face: -1, a0: z0 + 0.25, a1: z1 - 0.25, deep: 0.12, cols: 4, rows: [[5.47, 7.0, 'tall']] });
  bank(g, kit, { axis: 'z', at: z0, face: 1, a0: OUT, a1: BUNK.x1, deep: 0.12, cols: 2, rows: [[5.47, 7.42, 'tall']] });
  decal(g, kit, 'lifejackets', [(OUT + BUNK.x1) / 2, 7.52, z0 + 0.006], '+z');

  // The wall lamp over the lockers, a junction box with its warning, and the room's light.
  slab(g, IN - 0.04, IN, 7.3, 7.52, 0.72, 1.18, m.alu);
  slab(g, IN - 0.09, IN - 0.04, 7.33, 7.49, 0.77, 1.13, m.lens);
  for (const z of [0.86, 0.95, 1.04]) slab(g, IN - 0.1, IN - 0.09, 7.32, 7.5, z - 0.006, z + 0.006, m.alu);
  slab(g, -2.33, -2.17, 6.82, 7.02, z1 - 0.07, z1, m.frame);
  decal(g, kit, 'warning', [-2.25, 6.92, z1 - 0.072], '-z');
  lamp(zone, PAL.warm, 2.4, 6.0, [IN - 0.35, 7.25, 0.95]);
  zone.add(new THREE.HemisphereLight('#FFF0DA', '#4E4840', 0.3));
  return { ...made, leaf, fan: blower };
}

///////////////
// The companionway
///////////////

// The stair down: open grating treads with yellow nosings between yellow stringers, a handrail
// and a mid-rail both sides from the head to the engine room's floor.
function stair(g, kit) {
  const { m } = kit;
  const mid = (LADDER.x0 + LADDER.x1) / 2;
  for (const { z0, z1, y } of TREADS) {
    slab(g, LADDER.x0, LADDER.x1, y - 0.04, y, z0, z1 + 0.02, m.tread);
    slab(g, LADDER.x0 - 0.003, LADDER.x1 + 0.003, y - 0.043, y + 0.004, z0 - 0.003, z0 + 0.045, m.yellow);   // proud of the tread on every face it shares
  }
  const foot = LADDER.foot + 0.12;
  const rails = [];
  for (const x of [LADDER.x0 - 0.035, LADDER.x1 + 0.035]) {
    bar(g, [x, nosing(foot) - 0.14, foot], [x, nosing(LADDER.top) - 0.14, LADDER.top], 0.05, m.yellow, 0.28);
    const r = x - Math.sign(mid - x) * 0.015;
    rails.push(r);
    bar(g, [r, nosing(foot) + 0.92, foot], [r, nosing(LADDER.top) + 0.92, LADDER.top], 0.045, m.yellow);
    bar(g, [r, nosing(foot) + 0.48, foot], [r, nosing(LADDER.top) + 0.48, LADDER.top], 0.035, m.yellow);
    for (const z of [foot + 0.05, -2.6, LADDER.top - 0.04]) slab(g, r - 0.022, r + 0.022, nosing(z) - 0.02, nosing(z) + 0.92, z - 0.022, z + 0.022, m.yellow);
  }
  // At the head the inboard handrail turns level into the wall and the outboard one meets the
  // well's guard rail; a yellow nosing on the floor's edge.
  const [outboard, inboard] = rails;
  const top = FLOOR + 0.92;
  bar(g, [inboard, top, LADDER.top], [inboard, top, LADDER.top + 0.22], 0.045, m.yellow);
  bar(g, [inboard, top, LADDER.top + 0.22], [IN, top, LADDER.top + 0.22], 0.045, m.yellow);
  bar(g, [outboard, top, LADDER.top], [WELL.x0 - 0.05, FLOOR + 1.0, LADDER.top], 0.045, m.yellow);
  slab(g, WELL.x0, WELL.x1, FLOOR - 0.04, FLOOR + 0.004, LADDER.top - 0.045, LADDER.top, m.yellow);
}

// The well under the floor the stair goes down through, the aft wall's opening over it and the
// hatch beyond it, open to the sky over its coaming and aft over the deck.
function well(g, kit) {
  const { m } = kit;
  xRect(g, WELL.x0, WELL.z0, WELL.z1, DOWN, FLOOR, 1, m.trunk);
  xRect(g, WELL.x1, WELL.z0, WELL.z1, DOWN, FLOOR, -1, m.trunk);
  zRect(g, WELL.z1, WELL.x0, WELL.x1, DOWN, FLOOR, -1, m.trunk);
  yRect(g, DOWN + 0.002, WELL.x0, WELL.x1, WELL.z0, WELL.z1, 1, m.chequer);
  xRect(g, WELL.x0, DECKHOUSE.z0, AFT, FLOOR, LINTEL, 1, m.frame);
  xRect(g, WELL.x1, DECKHOUSE.z0, AFT, FLOOR, LINTEL, -1, m.frame);
  yRect(g, LINTEL, WELL.x0, WELL.x1, DECKHOUSE.z0, AFT, -1, m.frame);
  xRect(g, WELL.x0, HATCH.z0, DECKHOUSE.z0, LEVEL.ceiling, COAMING, 1, m.trunk);
  xRect(g, WELL.x1, HATCH.z0, DECKHOUSE.z0, LEVEL.ceiling, COAMING, -1, m.trunk);
  zRect(g, HATCH.z0, WELL.x0, WELL.x1, LEVEL.ceiling, COAMING, 1, m.trunk);
  slab(g, WELL.x0, WELL.x1, COAMING - 0.03, COAMING, HATCH.z0, HATCH.z0 + 0.03, m.yellow);
  for (const x of [WELL.x0, WELL.x1 - 0.03]) slab(g, x, x + 0.03, COAMING - 0.03, COAMING, HATCH.z0, DECKHOUSE.z0, m.yellow);
  pane(g, [[WELL.x0, COAMING, DECKHOUSE.z0], [WELL.x1, COAMING, DECKHOUSE.z0], [WELL.x1, COAMING, HATCH.z0], [WELL.x0, COAMING, HATCH.z0]]);
  pane(g, [[WELL.x0, COAMING, DECKHOUSE.z0], [WELL.x1, COAMING, DECKHOUSE.z0], [WELL.x1, LINTEL, DECKHOUSE.z0], [WELL.x0, LINTEL, DECKHOUSE.z0]]);
}

// The suit locker outboard on the landing: its carcass, two doors hung at its ends, and inside a
// rail with two coveralls, a shelf with two helmets, boots and an air bottle.
function suitLocker(g, kit, zone) {
  const { m, sheet } = kit;
  const { x1, z0, z1, top } = SUITS;
  slab(g, OUT, x1, FLOOR, top, z0 - 0.02, z0, m.locker);
  slab(g, OUT, x1, FLOOR, top, z1, z1 + 0.02, m.locker);
  slab(g, OUT, x1, top - 0.02, top, z0 - 0.02, z1 + 0.02, m.locker);
  slab(g, OUT, x1, FLOOR, FLOOR + 0.045, z0, z1, m.locker);
  xRect(g, OUT + 0.004, z0, z1, FLOOR + 0.06, top - 0.02, 1, m.dark);
  tube(g, [OUT + 0.25, 7.06, z0 + 0.04], [OUT + 0.25, 7.06, z1 - 0.04], 0.012, m.alu, 6);
  slab(g, OUT, x1 - 0.03, 7.16, 7.19, z0, z1, m.alu);
  for (const [z, hat] of [[-2.28, m.white], [-1.72, m.hat]]) {
    ball(g, 0.12, hat, OUT + 0.25, 7.3, z, 10, 6, false);
    cyl(g, 0.155, 0.155, 0.012, hat, OUT + 0.25, 7.2, z, 12, false);
  }
  for (const z of [-2.22, -1.78]) {
    bar(g, [OUT + 0.25, 7.0, z - 0.2], [OUT + 0.25, 7.07, z], 0.012, m.dark);
    bar(g, [OUT + 0.25, 7.07, z], [OUT + 0.25, 7.0, z + 0.2], 0.012, m.dark);
    slab(g, OUT + 0.21, OUT + 0.29, 6.0, 6.98, z - 0.2, z + 0.2, m.orange);
    for (const k of [-1, 1]) slab(g, OUT + 0.22, OUT + 0.28, 6.25, 6.96, z + k * 0.2, z + k * 0.27, m.orange);
    for (const y of [6.3, 6.62]) slab(g, OUT + 0.205, OUT + 0.295, y - 0.025, y + 0.025, z - 0.205, z + 0.205, m.silver);
    slab(g, OUT + 0.205, OUT + 0.295, 6.0, 6.42, z - 0.008, z + 0.008, m.dark);
    slab(g, OUT + 0.2, OUT + 0.3, 6.9, 6.98, z - 0.1, z + 0.1, m.dark);
  }
  for (const z of [-2.5, -2.36]) slab(g, OUT + 0.1, OUT + 0.4, FLOOR + 0.06, FLOOR + 0.3, z - 0.055, z + 0.055, m.black);
  cyl(g, 0.085, 0.085, 0.6, m.bottle, OUT + 0.16, FLOOR + 0.36, -1.58, 10, false);
  cyl(g, 0.03, 0.04, 0.08, m.dark, OUT + 0.16, FLOOR + 0.7, -1.58, 8, false);
  // The doors, each hung at its end of the locker, opening out onto the landing.
  const doors = new THREE.Group();
  doors.name = 'tug-suit-locker';
  zone.add(doors);
  const leaves = [[z0, 1], [z1, -1]].map(([z, s]) => {
    const hung = new THREE.Group();
    hung.position.set(x1 + 0.01, 0, z);
    doors.add(hung);
    fit(slab(hung, -0.01, 0.01, FLOOR + 0.02, top - 0.03, s > 0 ? 0.005 : -0.595, s > 0 ? 0.595 : -0.005, m.sheet), sheet.uv('suit'));
    slab(hung, 0.01, 0.04, 6.35, 6.65, s * 0.54 - 0.012, s * 0.54 + 0.012, m.dark);
    compact(hung);
    return { hung, s };
  });
  return { leaves, target: false, open: 0, click: 0 };
}

// The watertight door (24) between the bunk room and the landing, slid open outboard on its track,
// its levers and arrow labels on the jamb, its red and amber lamps over it.
function watertight(g, kit) {
  const { m } = kit;
  const at = (d) => ROOM.stair.z1 - d;
  slab(g, -4.18, GAP.x0 - 0.04, FLOOR + 0.03, GAP.head + 0.02, at(0.06), at(0.12), m.door);
  for (const y of [5.75, 6.2, 6.65, 7.1]) slab(g, -4.16, GAP.x0 - 0.06, y - 0.03, y + 0.03, at(0.12), at(0.15), m.door);
  slab(g, -4.0, -3.7, 6.85, 6.95, at(0.12), at(0.122), m.dark);
  slab(g, GAP.x0 - 0.08, GAP.x0 - 0.05, 6.2, 6.6, at(0.13), at(0.17), m.dark);
  slab(g, -4.3, GAP.x1 + 0.12, GAP.head + JAMB + 0.005, GAP.head + JAMB + 0.06, at(0.05), at(0.13), m.dark);
  for (const x of [-4.05, -3.45]) cyl(g, 0.025, 0.025, 0.04, m.alu, x, GAP.head + 0.07, at(0.09), 8, false).rotation.x = Math.PI / 2;
  decal(g, kit, 'levers', [-2.255, 6.45, at(0.006)], '-z');
  for (const [y, dy] of [[6.55, 0.18], [6.35, -0.18]]) {
    bar(g, [-2.255, y, at(0.02)], [-2.21, y + dy, at(0.06)], 0.02, m.steel);
    ball(g, 0.022, m.red, -2.21, y + dy, at(0.06), 8, 6, false);
  }
  slab(g, GX - 0.17, GX - 0.09, 7.565, 7.63, at(0.0), at(0.045), m.lampRed);
  slab(g, GX + 0.09, GX + 0.17, 7.565, 7.63, at(0.0), at(0.045), m.lampAmber);
}

// The lifebuoy on the aft wall, ringed in white, on its bracket with its line.
function lifebuoy(g, kit) {
  const { m, sheet } = kit;
  const [x, y] = [-4.06, 6.72];
  slab(g, x - 0.04, x + 0.04, y + 0.18, y + 0.34, AFT, AFT + 0.06, m.dark);
  const ring = fit(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 6, 18), m.sheet), sheet.uv('buoy'));
  ring.position.set(x, y, AFT + 0.075);
  g.add(ring);
  tube(g, [x - 0.33, y, AFT + 0.075], [x - 0.33, y - 0.45, AFT + 0.075], 0.008, m.white, 4);
}

function companionway(g, kit, zone) {
  const { m } = kit;
  const { z0, z1 } = ROOM.stair;

  // The shell: the chequer floor round the well with a yellow edge, the ceiling, the walls, the
  // aft wall over the stair's opening with its sign, the bulkhead to the bunk room.
  yRect(g, FLOOR, OUT, WELL.x0, z0, z1, 1, m.chequer);
  yRect(g, FLOOR, WELL.x0, IN, WELL.z1, z1, 1, m.chequer);
  yRect(g, FLOOR, WELL.x1, IN, z0, WELL.z1, 1, m.chequer);
  slab(g, WELL.x0 - 0.1, WELL.x0, FLOOR, FLOOR + 0.004, z0, WELL.z1, m.yellow);
  yRect(g, CEIL, OUT, IN, z0, z1, -1, m.ceiling);
  xRect(g, OUT, z0, z1, FLOOR, CEIL, 1, m.landWall);
  xRect(g, IN, z0, z1, FLOOR, CEIL, -1, m.landWall);
  zRect(g, z0, OUT, WELL.x0, FLOOR, CEIL, 1, m.landWall);
  zRect(g, z0, WELL.x1, IN, FLOOR, CEIL, 1, m.landWall);
  zRect(g, z0, WELL.x0, WELL.x1, LINTEL, CEIL, 1, m.landWall);
  decal(g, kit, 'lintel', [(WELL.x0 + WELL.x1) / 2, LINTEL + DECALS.lintel[1] / 2, z0 + 0.006], '+z');
  bulkhead(g, kit, z1, -1, m.landWall);

  // The stair, its well and hatch, the guard rail round the well, a handrail on the inboard wall.
  stair(g, kit);
  well(g, kit);
  rail(g, [[WELL.x0 - 0.05, FLOOR, z0 + 0.03], [WELL.x0 - 0.05, FLOOR, WELL.z1]], m.yellow, { high: 1.0, mid: 0.5, every: 0.9, toe: m.yellow });
  tube(g, [IN - 0.07, 6.4, z0 + 0.12], [IN - 0.07, 6.4, WELL.z1 + 0.05], 0.02, m.yellow, 6);
  for (const z of [z0 + 0.15, -2.2, WELL.z1 + 0.02]) slab(g, IN - 0.07, IN, 6.39, 6.41, z - 0.012, z + 0.012, m.yellow);

  // The suit locker, the watertight door, the lifebuoy, first aid and an extinguisher.
  const locker = suitLocker(g, kit, zone);
  watertight(g, kit);
  lifebuoy(g, kit);
  slab(g, OUT, OUT + 0.12, 6.6, 6.92, -1.17, -0.85, m.green);
  decal(g, kit, 'firstAid', [OUT + 0.122, 6.76, -1.01], '+x');
  extinguisher(g, kit, OUT, -1.0, 1);

  // The caged lamp over the head of the stair, and its light.
  cyl(g, 0.12, 0.12, 0.03, m.alu, -3.1, CEIL - 0.015, -1.9, 12, false);
  cyl(g, 0.085, 0.07, 0.09, m.cool, -3.1, CEIL - 0.075, -1.9, 10, false);
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    bar(g, [-3.1 + Math.cos(a) * 0.1, CEIL - 0.03, -1.9 + Math.sin(a) * 0.1], [-3.1 + Math.cos(a) * 0.09, CEIL - 0.13, -1.9 + Math.sin(a) * 0.09], 0.01, m.dark);
  }
  lamp(zone, '#FFF3DE', 2.4, 6.5, [-3.0, CEIL - 0.3, -2.0]);
  return { locker };
}

///////////////
// The part
///////////////

// Builds each area in a group of its own in its zone and merges it by material; returns what
// works, and the areas' groups for counting.
export function build({ zones }) {
  const kit = materials();
  const area = (zone, id, fill) => {
    const into = new THREE.Group();
    into.name = `quarters:${id}`;
    zone.add(into);
    const loose = new THREE.Group();
    into.add(loose);
    const made = fill(loose, kit, into);
    gather(loose, into);
    return { group: into, ...made };
  };
  const mess = area(zones.mess, 'mess', messRoom);
  const bunk = area(zones.bunks, 'bunks', bunkRoom);
  const stairs = area(zones.bunks, 'stair', companionway);
  return {
    areas: { mess: mess.group, bunks: bunk.group, stair: stairs.group },
    hot: { on: false, level: 0, click: 0, ring: mess.ring },
    cups: mess.cups,
    lamp: bunk.lamp,
    leaf: bunk.leaf,
    fan: bunk.fan,
    locker: stairs.locker,
    treads: TREADS,
    last: null,
  };
}

///////////////
// Controls
///////////////

// A click flips a part's target; its `open` follows it over the control's seconds.
function toggle(state, part, p) {
  if (state.count !== part.click) {
    part.click = state.count;
    part.target = !part.target;
  }
  const e = ease(p);
  part.open = part.target ? Math.max(part.open, e) : Math.min(part.open, 1 - e);
}
// A click flips a switch once; true when it did.
function flip(state, part, key = 'on') {
  if (!state || state.count === part.click) return false;
  part.click = state.count;
  part[key] = !part[key];
  return true;
}

export const controls = [
  {
    id: 'tug-mess-stool',
    part: 'tug-mess-stool',
    kind: 'seat',
    act: 'sit',
    label: 'Mess stool: sit at the table',
    seat: STOOL_SEAT,
  },
  {
    id: 'tug-hotplate',
    part: 'tug-hotplate',
    kind: 'switch',
    label: 'Galley hot plate',
    tip: (own) => `Galley hot plate: ${own?.hot?.on ? 'on, turn it off' : 'off, turn it on'}`,
    seconds: 0.3,
    move: (p, own, state) => {
      if (own?.hot) flip(state, own.hot);
    },
  },
  {
    id: 'tug-bunk',
    part: 'tug-bunk',
    kind: 'seat',
    act: 'sit',
    label: 'Lower bunk: sit on its edge',
    seat: BUNK_SEAT,
  },
  {
    id: 'tug-bunk-lamp',
    part: 'tug-bunk-lamp',
    kind: 'switch',
    label: 'Reading lamp: on or off',
    seconds: 0.2,
    move: (p, own, state) => {
      const reading = own?.lamp;
      if (!reading || !flip(state, reading)) return;
      reading.light.intensity = reading.on ? reading.power : 0;
      reading.lens.material = reading.on ? reading.lens.userData.on : reading.lens.userData.off;
    },
  },
  {
    id: 'tug-bunk-table',
    part: 'tug-bunk-table',
    kind: 'lever',
    label: 'Fold-down table',
    tip: (own) => `Fold-down table: ${own?.leaf?.target ? 'folded, let it down' : 'down, fold it up'}`,
    seconds: 0.9,
    move: (p, own, state) => {
      const leaf = own?.leaf;
      if (!leaf) return;
      toggle(state, leaf, p);
      leaf.hinge.rotation.x = (-Math.PI / 2) * ease(leaf.open);
    },
  },
  {
    id: 'tug-fan',
    part: 'tug-fan',
    kind: 'switch',
    label: 'Fan',
    tip: (own) => `Fan: ${own?.fan?.target ? 'on, turn it off' : 'off, turn it on'}`,
    seconds: 0.2,
    move: (p, own, state) => {
      if (own?.fan) flip(state, own.fan, 'target');
    },
  },
  {
    id: 'tug-suit-locker',
    part: 'tug-suit-locker',
    kind: 'door',
    label: 'Suit locker',
    seconds: 0.9,
    move: (p, own, state) => {
      const locker = own?.locker;
      if (!locker) return;
      toggle(state, locker, p);
      for (const { hung, s } of locker.leaves) hung.rotation.y = s * 1.75 * ease(locker.open);
    },
  },
];

///////////////
// Every frame
///////////////

// The fan spins up and down, the hot plate's rings warm and cool, the cups swing on their hooks
// while the ship shakes.
export function idle(t, own, drive = {}) {
  if (!own?.fan) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const fan = own.fan;
  fan.speed += ((fan.target ? 1 : 0) - fan.speed) * Math.min(1, dt * 1.5);
  fan.spin += dt * fan.speed * 22;
  fan.rotor.rotation.z = fan.spin;
  const hot = own.hot;
  hot.level += ((hot.on ? 1 : 0) - hot.level) * Math.min(1, dt * 0.8);
  hot.ring.emissiveIntensity = 1.6 * hot.level;
  own.cups.rotation.z = (drive.shake ?? 0) * 0.12 * Math.sin(t * 9.0);
}

export function cockpit() {
  return {};
}
