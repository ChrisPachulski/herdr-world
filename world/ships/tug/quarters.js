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
//
// The merge (kit.js) eases square edges and wears the surfaces. What it cannot make is made here:
// locker doors and signs moulded to round corners with latches, pulls and louvres standing off
// them, stuffed cushions and bedding, turned bottles, cups and rings, the ribs of the mess's
// ceiling, and the relief of what is painted.
import { THREE, std, box, cyl, ball, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { PAL, lit, chequer, chevrons, stencil, bar, tube, lamp, pane, gather, compact } from './kit.js';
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

// Wall panels: seams at the edges with rivets along them, a skirting at the floor. `heights` draws
// the same panel as its relief: the seams cut in, the rivets and the skirting raised.
const panels = (base, seam, skirt, heights = false) => (pen, w, h) => {
  pen.fillStyle = heights ? '#808080' : base;
  pen.fillRect(0, 0, w, h);
  if (!heights) {
    const shade = pen.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(255,255,255,0.06)');
    shade.addColorStop(1, 'rgba(0,0,0,0.08)');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  }
  if (skirt) {
    pen.fillStyle = heights ? '#C8C8C8' : skirt;
    pen.fillRect(0, h - h * 0.045, w, h * 0.045);
  }
  pen.fillStyle = heights ? '#404040' : seam;
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, 0, w, 3);
  for (let i = 0; i < 10; i += 1) {
    const [x, y, r] = [15, ((i + 0.5) * h) / 10, 4];
    const dome = pen.createRadialGradient(x, y, 0, x, y, r);
    dome.addColorStop(0, heights ? '#FFFFFF' : base);
    dome.addColorStop(0.55, heights ? '#E0E0E0' : base);
    dome.addColorStop(1, heights ? '#808080' : seam);
    pen.fillStyle = dome;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  }
};

// Behind the ribs of the mess's ceiling (ribs()): the grey structure, darker along each rib.
const GRID = 0.26;                                  // the grid's triangles, along a side
function isogrid(pen, w, h) {
  pen.fillStyle = '#9A9892';
  pen.fillRect(0, 0, w, h);
  for (const [wide, dark] of [[0.3, 0.12], [0.2, 0.16], [0.12, 0.22]]) {
    pen.lineWidth = w * wide;
    pen.strokeStyle = `rgba(45,43,38,${dark})`;
    pen.beginPath();
    for (const y of [0, h / 2, h]) {
      pen.moveTo(-w, y);
      pen.lineTo(2 * w, y);
    }
    for (let k = -2; k <= 3; k += 1) {
      pen.moveTo(k * w, 0);
      pen.lineTo(k * w + w, h);
      pen.moveTo(k * w, 0);
      pen.lineTo(k * w - w, h);
    }
    pen.stroke();
  }
}

// The seam pressed into a sheet-steel door a little in from its edge.
function pressed(pen, w, h, k = Math.min(w, h) * 0.06) {
  pen.strokeStyle = 'rgba(0,0,0,0.2)';
  pen.lineWidth = Math.max(2, k * 0.3);
  pen.beginPath();
  pen.roundRect?.(k, k, w - 2 * k, h - 2 * k, k);
  pen.stroke();
}

// A locker door as frame 43's: a label card beside the latch at its top left (FRONTS).
const lockerFace = (base, label) => (pen, w, h) => {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pressed(pen, w, h);
  pen.fillStyle = '#F6F3EA';
  pen.fillRect(w * 0.36, h * 0.12, w * 0.36, h * 0.17);
  pen.strokeStyle = '#7E7B72';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.36, h * 0.12, w * 0.36, h * 0.17);
  stencil(pen, label, w * 0.54, h * 0.205, h * 0.11, PAL.ink, 'center', w * 0.32);
  pen.fillStyle = 'rgba(60,60,60,0.4)';
  for (let i = 0; i < 2; i += 1) pen.fillRect(w * 0.36, h * (0.34 + i * 0.05), w * 0.3, 3);
};

// A drawer front: the dark behind its pull and a small label.
function drawerFace(pen, w, h) {
  pen.fillStyle = '#E9E4D6';
  pen.fillRect(0, 0, w, h);
  pressed(pen, w, h, h * 0.09);
  pen.fillStyle = '#34373B';
  pen.fillRect(w * 0.33, h * 0.3, w * 0.34, h * 0.24);
  pen.fillStyle = '#F7F4EC';
  pen.fillRect(w * 0.74, h * 0.24, w * 0.16, h * 0.3);
}

// A tall steel locker (44): a card holder, the dark in its louvres (FRONTS).
function tallFace(pen, w, h) {
  pen.fillStyle = '#A5ACB1';
  pen.fillRect(0, 0, w, h);
  pressed(pen, w, h);
  pen.fillStyle = '#3A3F44';
  for (const y of FRONTS.tall.louvres) pen.fillRect(w * 0.21, h * (y + 0.004), w * 0.58, h * 0.008);
  pen.fillStyle = '#E9E6DC';
  pen.fillRect(w * 0.25, h * 0.22, w * 0.5, h * 0.05);
  pen.strokeStyle = '#4A4F55';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.25, h * 0.22, w * 0.5, h * 0.05);
  pen.fillStyle = '#C62E24';
  pen.fillRect(w * 0.22, h * 0.31, w * 0.1, h * 0.012);
}

// The suit locker's doors: a yellow placard, the dark in the louvres.
function suitFace(pen, w, h) {
  pen.fillStyle = '#87948B';
  pen.fillRect(0, 0, w, h);
  pressed(pen, w, h);
  pen.fillStyle = '#353B37';
  for (const y of FRONTS.suit.louvres) pen.fillRect(w * 0.19, h * (y + 0.004), w * 0.62, h * 0.007);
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
  pen.lineWidth = 4;
  pen.beginPath();
  for (let k = -h; k < w + h; k += 48) {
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
    pen.ellipse(hash(n * 2) * w, hash(n * 2 + 1) * h, 8 + hash(n + 9) * 10, 4 + hash(n + 13) * 6, hash(n + 21) * Math.PI, 0, Math.PI * 2);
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
const PLATE = 0.008;                                // a sign plate's thickness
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
// Where the louvres of the tall doors are pressed, down from the top as shares of the height.
const FRONTS = {
  tall: { louvres: Array.from({ length: 10 }, (_, i) => (i < 5 ? 0.05 + i * 0.025 : 0.84 + (i - 5) * 0.025)) },
  suit: { louvres: Array.from({ length: 12 }, (_, i) => (i < 6 ? 0.05 + i * 0.022 : 0.82 + (i - 6) * 0.022)) },
};
const PICTURES = {
  ...Object.fromEntries(Object.entries(DECALS).map(([key, [w, h, draw]]) => [key, [Math.round(w * PPM), Math.round(h * PPM), draw]])),
  lockerWhite: [256, 256, lockerFace('#ECE9E1', 'T 34')],
  lockerBeige: [256, 256, lockerFace('#CFC5AE', 'F 12')],
  drawer: [256, 128, drawerFace],
  tall: [160, 480, tallFace],
  suit: [192, 576, suitFace],
  quilt: [576, 192, quiltFace],
  leaves: [576, 192, leavesFace],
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

// The turn of a group whose x runs along a face from its left, y up it and z out of it, for each way
// a face may look.
const TURN = {
  '+x': [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0], '+z': [0, 0, 0], '-z': [0, Math.PI, 0], '+y': [-Math.PI / 2, 0, 0], '-y': [Math.PI / 2, 0, 0],
};
function mount(parent, face, at) {
  const group = new THREE.Group();
  group.rotation.set(...TURN[face]);
  group.position.set(...at);
  parent.add(group);
  return group;
}
function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const oblong = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

// A moulded part: the outline `corners` (counter-clockwise, bulging everywhere) standing from z 0 to
// `deep`, its corners turned to `r` in `curve` steps and the edge of its face (and of its `back`,
// where that shows) to `ease` in `turns`, all inside its size. Its uv runs 0 to 1 across it.
function moulded(corners, deep, { r = 0.012, ease = 0.005, curve = 3, turns = 2, back = false } = {}) {
  const round = Math.max(r, ease);
  const line = corners.flatMap((p, i) => {
    const [a, b] = [corners[(i + corners.length - 1) % corners.length], corners[(i + 1) % corners.length]];
    const [n1, n2] = [[a, p], [p, b]].map(([[x0, y0], [x1, y1]]) => {
      const long = Math.hypot(x1 - x0, y1 - y0);
      return [(y1 - y0) / long, (x0 - x1) / long];
    });
    const k = round / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    const c = [0, 1].map((j) => p[j] - (n1[j] + n2[j]) * k);
    return Array.from({ length: curve + 1 }, (_, s) => {
      const n = [0, 1].map((j) => n1[j] + ((n2[j] - n1[j]) * s) / curve);
      const long = Math.hypot(...n);
      return { c, n: n.map((v) => v / long) };
    });
  });
  const row = (a, z) => line.map(({ c, n }) => {
    const out = round - ease * (1 - Math.cos(a));
    return { p: [c[0] + n[0] * out, c[1] + n[1] * out, z], n: [n[0] * Math.cos(a), n[1] * Math.cos(a), Math.sin(a)] };
  });
  const turn = Array.from({ length: turns + 1 }, (_, i) => ((Math.PI / 2) * i) / turns);
  const rows = [
    ...(back ? turn.toReversed().map((a) => row(-a, ease * (1 - Math.sin(a)))) : [row(0, 0)]),
    ...turn.map((a) => row(a, deep - ease * (1 - Math.sin(a)))),
  ];
  const points = [];
  for (let i = 1; i < rows.length; i += 1) {
    line.forEach((_, j) => {
      const next = (j + 1) % line.length;
      points.push(rows[i - 1][j], rows[i - 1][next], rows[i][next], rows[i - 1][j], rows[i][next], rows[i][j]);
    });
  }
  const [low, high] = [rows[0], rows[rows.length - 1]];
  for (let j = 1; j < line.length - 1; j += 1) {
    points.push(high[0], high[j], high[j + 1]);
    if (back) points.push(low[0], low[j + 1], low[j]);
  }
  const [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(({ p }) => p), 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(({ n }) => n), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap(({ p }) => [(p[0] - x) / w, (p[1] - y) / h]), 2));
}

// A moulded board w by h on a face, the middle of its back at `at`; a round knob or bolt head.
const board = (parent, face, at, w, h, deep, material, how) => put(mount(parent, face, at), moulded(oblong(w, h), deep, how), material);
const boss = (parent, face, at, r, deep, material, how = {}) => board(parent, face, at, r * 2, r * 2, deep, material, { r, ease: Math.min(r, deep) * 0.5, curve: r < 0.02 ? 2 : 3, turns: r < 0.02 ? 1 : 2, ...how });

// A box spanning x0..x1, y0..y1, z0..z1 with its edges turned to a radius of r.
const soft = (parent, x0, x1, y0, y1, z0, z1, r, material, steps = 2) => put(parent, roundedBox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r, steps), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

// A part turned on a lathe, from [radius, height] points going up its outside; a pipe bent through
// points; an outline standing `deep` off a face, with its edges turned to r beyond that.
const turned = (parent, material, points, at, sides = 20) => put(parent, smoothed(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), sides), 0.75), material, ...at);
const bent = (parent, material, points, r, segments = 16, sides = 8, closed = false) => put(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), segments, r, sides, closed), material);
// A run of round bar through `points`, lying within them: its corners bent to `bend` (less where
// there is no room for it) and its ends rounded over, but for one said to be `fast` in another part.
function rod(parent, material, points, r, { bend = 0.07, sides = 14, fast = [false, false] } = {}) {
  const run = points.map((p) => new THREE.Vector3(...p));
  const last = run.length - 1;
  const rings = [];                                 // [centre, the way along, the ring's radius, how far its normals lean along]
  const ending = (end, way, from, s) => {
    const turns = fast[from] ? [0] : [0, 0.5, 1.05, Math.PI / 2];
    const back = fast[from] ? 0 : r;
    const made = turns.map((a) => [end.clone().addScaledVector(way, s * (back - r * Math.sin(a))), way, a > 1.5 ? 0 : r * Math.cos(a), -s * Math.sin(a)]);
    return s > 0 ? made.reverse() : made;
  };
  for (let i = 0; i <= last; i += 1) {
    const on = i < last ? run[i + 1].clone().sub(run[i]) : null;
    const by = i > 0 ? run[i].clone().sub(run[i - 1]) : null;
    if (!by) rings.push(...ending(run[i], on.clone().normalize(), 0, 1));
    else if (!on) rings.push(...ending(run[i], by.clone().normalize(), 1, -1));
    else {
      const [a, b] = [by.clone().normalize(), on.clone().normalize()];
      const cut = Math.min(bend * Math.tan(a.angleTo(b) / 2), by.length() * 0.48, on.length() * 0.48);
      const [from, to] = [run[i].clone().addScaledVector(a, -cut), run[i].clone().addScaledVector(b, cut)];
      const steps = Math.max(1, Math.ceil(a.angleTo(b) / 0.26));
      for (let k = 0; k <= steps; k += 1) {
        const t = k / steps;
        const at = from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(run[i], 2 * t * (1 - t)).addScaledVector(to, t * t);
        rings.push([at, a.clone().multiplyScalar(1 - t).addScaledVector(b, t).normalize(), r, 0]);
      }
    }
  }
  const position = [];
  const normal = [];
  const index = [];
  const side = Math.abs(rings[0][1].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  rings.forEach(([at, way, wide, lean], i) => {
    side.addScaledVector(way, -side.dot(way)).normalize();    // carried on square to the way, so the bar never twists
    const up = way.clone().cross(side);
    for (let k = 0; k < sides; k += 1) {
      const a = (k / sides) * Math.PI * 2;
      const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      position.push(...at.clone().addScaledVector(out, wide).toArray());
      normal.push(...out.multiplyScalar(Math.sqrt(1 - lean * lean)).addScaledVector(way, lean).toArray());
      if (i === 0) continue;
      const [p, q] = [i * sides + k, i * sides + ((k + 1) % sides)];
      if (rings[i - 1][2] > 0) index.push(p - sides, q - sides, p);
      if (wide > 0) index.push(q - sides, q, p);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return put(parent, geometry.setIndex(index), material);
}
// The foot a rail stands on or holds to a wall by: a disc round it, its edge eased, on the face it looks from.
const footing = (parent, face, at, r, material) => turned(mount(parent, face, at), material, [[r + 0.026, 0], [r + 0.026, 0.007], [r + 0.021, 0.012], [r - 0.002, 0.012]], [0, 0, 0], 16).rotateX(Math.PI / 2);
const cutOut = (parent, face, at, shape, deep, r, material) => put(mount(parent, face, at), smoothed(new THREE.ExtrudeGeometry(shape, { depth: deep, curveSegments: 3, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 2 }), 0.75), material);

// A stuffed pad w by h, `d` thick at its middle: full nearly to its edges, drawn round to a seam
// there, and drawn in along `seams` (places across it, -1 to 1).
function stuffed(w, h, d, { seams = [], fine = 9, full = 5 } = {}) {
  const spread = Array.from({ length: fine + 1 }, (_, i) => Math.sin(((i / fine) * 2 - 1) * (Math.PI / 2)));
  const across = [...spread.filter((u) => !seams.some((s) => Math.abs(u - s) < 0.08)), ...seams.flatMap((s) => [s - 0.07, s - 0.025, s, s + 0.025, s + 0.07])].sort((a, b) => a - b);
  const deep = (u) => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** full));
  const at = (u, v, side) => [
    (w / 2) * u * (1 - 0.05 * v ** 4), (h / 2) * v * (1 - 0.05 * u ** 4),
    (side * d * deep(u) * deep(v) * seams.reduce((sum, s) => sum * (1 - 0.3 * Math.exp(-(((u - s) / 0.03) ** 2))), 1)) / 2,
  ];
  const position = [];
  for (const side of [1, -1]) {
    for (let j = 1; j < spread.length; j += 1) {
      for (let i = 1; i < across.length; i += 1) {
        const [a, b, c, e] = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([p, q]) => at(across[p], spread[q], side));
        position.push(...(side > 0 ? [a, b, c, a, c, e] : [a, c, b, a, e, c]).flat());
      }
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)), 1.2);
}

// A pressed hood w across and h down, standing `out` at its open lower edge: a louvre, a drawer's
// pull. All of it takes the one point `paint` of a picture.
function hood(w, h, out, paint = [0, 0], turns = 3) {
  const arc = Array.from({ length: turns + 1 }, (_, i) => {
    const a = ((Math.PI / 2) * i) / turns;
    const n = [Math.cos(a) / h, Math.sin(a) / out];
    const long = Math.hypot(...n);
    return { y: h * (Math.cos(a) - 0.5), z: out * Math.sin(a), n: [0, n[0] / long, n[1] / long] };
  });
  const [position, normal] = [[], []];
  const add = (x, { y, z }, n) => {
    position.push(x, y, z);
    normal.push(...n);
  };
  for (let i = 1; i <= turns; i += 1) {
    const [a, b] = [arc[i - 1], arc[i]];
    for (const [x, p] of [[-w / 2, b], [w / 2, b], [w / 2, a], [-w / 2, b], [w / 2, a], [-w / 2, a]]) add(x, p, p.n);
    for (const s of [-1, 1]) for (const p of s < 0 ? [{ y: -h / 2, z: 0 }, b, a] : [{ y: -h / 2, z: 0 }, a, b]) add((s * w) / 2, p, [s, 0, 0]);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: position.length / 3 }, () => paint).flat(), 2));
}

// The uv of a mattress, whose picture lies along it from its head and over its front edge.
function laid(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const p = geometry.attributes.position;
  const across = (i) => (p.getX(i) - min.x + max.y - p.getY(i)) / (max.x - min.x + max.y - min.y);
  return new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [(p.getZ(i) - min.z) / (max.z - min.z), 1 - across(i)]).flat(), 2);
}

// A mesh's uv, or one it is given by `layout`, squeezed into one picture of the atlas.
function fit(mesh, cell, layout) {
  if (layout) mesh.geometry.setAttribute('uv', layout(mesh.geometry));
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, cell.u0 + uv.getX(i) * (cell.u1 - cell.u0), cell.v0 + uv.getY(i) * (cell.v1 - cell.v0));
  uv.needsUpdate = true;
  return mesh;
}

// One of DECALS as a plate on a wall, the middle of its front at `at`, looking `face`.
function decal(parent, kit, key, [x, y, z], face) {
  const [w, h] = DECALS[key];
  const mesh = board(parent, face, [x, y, z], w, h, PLATE, kit.m.sheet, { r: 0.008, ease: 0.003 });
  mesh.position.z = -PLATE + 0.002;
  return fit(mesh, kit.sheet.uv(key));
}

// What stands off a door or a drawer front w by h of the given picture: `at` is a mount at the
// middle of its face.
function furniture(at, kit, picture, w, h) {
  const { m, sheet } = kit;
  const on = (u, v) => [(u - 0.5) * w, (0.5 - v) * h];
  const lever = (x, y, wide, high) => {
    put(at, moulded(oblong(wide, high), 0.004, { r: wide * 0.3, ease: 0.002, curve: 1, turns: 1 }), m.dark, x, y);
    put(at, moulded(oblong(wide * 0.42, high * 0.74), 0.016, { r: wide * 0.2, ease: 0.004, curve: 2, turns: 1 }), m.alu, x, y);
  };
  if (picture === 'drawer') put(at, hood(w * 0.38, h * 0.24, 0.018), m.alu, ...on(0.5, 0.36));
  else if (picture.startsWith('locker')) lever(...on(0.2, 0.22), 0.042, Math.min(0.115, h * 0.24));
  else {
    const cell = sheet.uv(picture);
    const paint = [cell.u0 + (cell.u1 - cell.u0) * 0.5, cell.v0 + (cell.v1 - cell.v0) * 0.3];
    for (const v of FRONTS[picture].louvres) put(at, hood(w * 0.6, h * 0.0085, 0.009, paint, 2), m.sheet, ...on(0.5, v + 0.002));
    if (picture === 'tall') lever(...on(0.82, 0.51), 0.036, 0.2);
  }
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
    for (let i = 0; i < cols; i += 1) {
      const [u, v, w, h] = [a0 + (i + 0.5) * step, (r0 + r1) / 2, Math.abs(step) - 0.016, r1 - r0 - 0.016];
      const door = mount(parent, `${face > 0 ? '+' : '-'}${axis}`, axis === 'x' ? [front, v, u] : [u, v, front]);
      fit(put(door, moulded(oblong(w, h), 0.02, { r: Math.min(0.022, h * 0.12), ease: 0.007, curve: key === 'drawer' ? 2 : 3 }), m.sheet, 0, 0, -0.02), sheet.uv(key));
      furniture(door, kit, key, w, h);
    }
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
  const way = face > 0 ? '+z' : '-z';
  cutOut(parent, way, [GX, 0, z], doorFrame(), 0.045 - 0.012, 0.012, m.frame);
  for (const y of [5.75, 6.5, 7.25]) {
    for (const x of [GAP.x0 - JAMB / 2, GAP.x1 + JAMB / 2]) boss(parent, way, [x, y, proud], 0.014, 0.01, m.darkSteel, { turns: 1 });
  }
  slab(parent, GAP.x0 - 0.04, GAP.x1 + 0.04, FLOOR, FLOOR + 0.012, z + face * 0.1, z + face * 0.5, m.threshold);
}

// The doorway frame's outline about the doorway's middle, its feet a little under the floor.
function doorFrame() {
  const [w, r] = [GAP.x1 - GX, 0.05];
  const [out, top, foot] = [w + JAMB, GAP.head + JAMB, FLOOR - 0.02];
  const shape = new THREE.Shape();
  shape.moveTo(w, foot);
  shape.lineTo(out, foot);
  shape.lineTo(out, top - r);
  shape.absarc(out - r, top - r, r, 0, Math.PI / 2);
  shape.lineTo(r - out, top);
  shape.absarc(r - out, top - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(-out, foot);
  shape.lineTo(-w, foot);
  shape.lineTo(-w, GAP.head - r);
  shape.absarc(r - w, GAP.head - r, r, Math.PI, Math.PI / 2, true);
  shape.lineTo(w - r, GAP.head);
  shape.absarc(w - r, GAP.head - r, r, Math.PI / 2, 0, true);
  shape.closePath();
  return shape;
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
  turned(parent, m.red, [[0, -0.25], [0.066, -0.25], [0.075, -0.24], [0.075, 0.2], [0.07, 0.232], [0.056, 0.262], [0.036, 0.284], [0.024, 0.292], [0.024, 0.31]], [x, 5.78, z], 18);
  for (const y of [5.66, 5.9]) turned(parent, m.dark, [[0.0755, -0.012], [0.0785, -0.009], [0.0785, 0.009], [0.0755, 0.012]], [x, y, z], 18);
  cyl(parent, 0.022, 0.022, 0.08, m.dark, x, 6.12, z, 6, false);
  bar(parent, [x, 6.17, z - 0.02], [x, 6.155, z + 0.1], 0.02, m.dark);
  bar(parent, [x, 6.13, z], [x, 6.115, z + 0.09], 0.014, m.steel);
  bent(parent, m.dark, [[x, 6.12, z - 0.02], [x + s * 0.02, 6.11, z - 0.07], [x + s * 0.05, 5.98, z - 0.1], [x + s * 0.055, 5.75, z - 0.09], [x + s * 0.05, 5.6, z - 0.08]], 0.011, 14, 8);
}

///////////////
// Materials
///////////////

// What this file wears itself, where the kit's own finish does not suit the part: the ship's wear, as
// the kit lays it (kit.js), with a set chosen for it.
const WORN = { ship: 'tug', room: 'room', ahead: 0, dirt: '#3A2E22', bare: '#8E9296', scale: 1.6, contrast: 1.3 };
const wornIn = (color, look, how) => wear(std(color, { ...look, flat: false }), { ...WORN, ...how });

// The relief of a picture, on the material that shows it.
function raised(material, picture, strength) {
  const wrap = material.map.wrapS === THREE.RepeatWrapping;
  const normals = relief(picture.image, { strength, wrap });
  if (!normals) return material;
  for (const key of ['wrapS', 'wrapT']) normals[key] = material.map[key];
  normals.repeat.copy(material.map.repeat);
  normals.offset.copy(material.map.offset);
  material.normalMap = normals;
  return material;
}

// A lamp's diffuser: brightest along its middle, with the prisms pressed across it.
function diffuser(pen, w, h) {
  pen.fillStyle = PAL.warm;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(120,70,20,0.1)';
    pen.fillRect(0, (i * h) / 16, w, h / 16);
  }
  for (const [x0, x1] of [[0, w], [w, 0]]) {
    const shade = pen.createLinearGradient(x0, 0, x1, 0);
    shade.addColorStop(0, 'rgba(110,60,15,0.5)');
    shade.addColorStop(0.4, 'rgba(110,60,15,0)');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
  }
}

function materials() {
  const sheet = atlas(PICTURES);
  const walled = (base, seam, skirt, look, u = 0.6, v = CEIL - FLOOR) => {
    const [px, py] = [256, Math.round((256 * v) / u / 64) * 64];
    const material = raised(mapped(tiled(px, py, u, v, panels(base, seam, skirt)), { ...look, flat: false }), canvasTex(px, py, panels(base, seam, skirt, true)), 1.5);
    // Painted sheet: worn as bare steel, as the kit wears a picture that repeats, it reads as concrete.
    return wear(material, { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [0.8, 2.4, 1.2], grime: 0.3, chips: 0.006, relief: 0.2, mirror: 0.2 });
  };
  const lens = lit('#FFFFFF');
  lens.map = canvasTex(64, 128, diffuser);
  const m = {
    sheet: raised(mapped(sheet.map, { rough: 0.62 }), sheet.map, 0.8),
    messWall: walled('#D9D2C1', '#A49B88', '#5E5A52', { rough: 0.8 }),
    bunkWall: walled('#E6E2D8', '#B8B0A0', '#6E3B22', { rough: 0.7 }),
    landWall: walled('#B9C5BF', '#8E9A94', '#C9A227', { rough: 0.75 }),
    rib: std('#D6D9DC', { rough: 0.55, metal: 0.3 }),
    grid: mapped(tiled(128, 222, GRID, GRID * Math.sqrt(3), isogrid), { rough: 0.55, metal: 0.3 }),
    ceiling: walled('#E9E6DE', '#BDB7AA', null, { rough: 0.85 }, 0.6, 1.2),
    floor: wornIn('#3F4547', { rough: 0.88 }, { set: 'rubber', setScale: 1.8, setStrength: [1.4, 1.6, 0.9], grime: 0.45, chips: 0, relief: 0.1 }),
    chequer: std(PAL.chequer, { rough: 0.55, metal: 0.4 }),
    threshold: std(PAL.chequer, { rough: 0.55, metal: 0.4 }),
    tread: wornIn(PAL.grate, { rough: 0.7, metal: 0.35 }, { set: 'walkway', setScale: 0.5, setStrength: [1.2, 2, 1], grime: 0.4, chips: 0, relief: 0.15, mirror: 0.2 }),
    trunk: std('#8C9792', { rough: 0.85 }),
    frame: std('#7D868F', { rough: 0.55, metal: 0.25 }),
    door: wornIn('#A4ADB4', { rough: 0.5, metal: 0.2 }, { set: 'painted', setScale: 0.9, setStrength: [0.22, 1.6, 1], grime: 0.4, chips: 0.02, relief: 0.3, mirror: 0.2 }),
    flange: std('#8F969D', { rough: 0.6, metal: 0.25 }),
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
    cup: std('#3F5569', { rough: 0.35 }),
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
    lens,
    cool: lit(PAL.cool),
    dim: std('#6D675C', { rough: 0.4 }),
    lampRed: lit(PAL.lampRed),
    lampAmber: lit(PAL.amber),
    under: lit('#FFE7C4'),
    bore: std('#7E858C', { rough: 0.6, metal: 0.3, side: THREE.BackSide }),
  };
  m.chequer.map = chequer(4, 4);
  m.threshold.map = chequer(4, 2);
  return { m, sheet };
}

///////////////
// The mess
///////////////

// The round window outboard: its glass (a window onto outside), the bore through the wall, a frame
// ring, a bolted flange and four dogs.
function porthole(g, kit) {
  const { m } = kit;
  const sides = 40;
  pane(g, Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [OUT - 0.1, PORT.y + Math.sin(a) * PORT.r, PORT.z + Math.cos(a) * PORT.r];
  }));
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(PORT.r, PORT.r, 0.15, sides, 1, true), m.bore);
  bore.rotation.z = Math.PI / 2;
  bore.position.set(OUT - 0.075, PORT.y, PORT.z);
  g.add(bore);
  // The flange and the rolled ring inside it, turned about the window's middle; bolts round the
  // flange and four dogs over it.
  const face = mount(g, '+x', [OUT, PORT.y, PORT.z]);
  const about = (points) => smoothed(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), sides).rotateX(Math.PI / 2), 0.75);
  put(face, about([[PORT.r + 0.19, 0], [PORT.r + 0.19, 0.01], [PORT.r + 0.185, 0.016], [PORT.r + 0.178, 0.018], [PORT.r, 0.018]]), m.flange);
  put(face, new THREE.TorusGeometry(PORT.r + 0.03, 0.04, 10, sides), m.frame, 0, 0, 0.02);
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    put(face, moulded(oblong(0.024, 0.024), 0.01, { r: 0.012, ease: 0.005, curve: 2, turns: 1 }), m.darkSteel, Math.cos(a) * (PORT.r + 0.15), Math.sin(a) * (PORT.r + 0.15), 0.017);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const dog = new THREE.Group();
    dog.position.set(Math.cos(a) * (PORT.r + 0.1), Math.sin(a) * (PORT.r + 0.1), 0.015);
    dog.rotation.z = a;
    face.add(dog);
    put(dog, moulded(oblong(0.1, 0.036), 0.016, { r: 0.016, ease: 0.006 }), m.frame);
    put(dog, moulded(oblong(0.036, 0.036), 0.045, { r: 0.018, ease: 0.008 }), m.steel);
    put(dog, moulded(oblong(0.018, 0.1), 0.012, { r: 0.008, ease: 0.005 }), m.steel, 0, 0, 0.038);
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
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape, 20), material);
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
  soft(fitting, -0.12, 0.12, -0.055, 0.055, -0.33, 0.33, 0.03, m.alu);
  put(mount(fitting, '-y', [0, -0.054, 0]), moulded(oblong(0.18, 0.6), 0.018, { r: 0.03, ease: 0.014, curve: 4, turns: 3 }), m.lens);
  for (let i = -3; i <= 3; i += 1) tube(fitting, [-0.105, -0.078, i * 0.085], [0.105, -0.078, i * 0.085], 0.006, m.alu, 8);
  for (const s of [-1, 1]) slab(fitting, -0.02, 0.02, 0.055, 0.17, s * 0.25 - 0.02, s * 0.25 + 0.02, m.alu);
}

// A mug standing at `at`, r at its lip and h tall, open, its handle turned to `way` about it.
function mug(g, material, at, r, h, way) {
  turned(g, material, [[0, 0], [r * 0.78, 0], [r * 0.88, h * 0.06], [r, h * 0.96], [r * 0.97, h], [r * 0.91, h * 0.96], [r * 0.8, h * 0.12], [0, h * 0.1]], at, 16);
  const hung = new THREE.Group();
  hung.position.set(at[0], at[1] + h * 0.52, at[2]);
  hung.rotation.y = way - Math.PI / 2;
  g.add(hung);
  put(hung, new THREE.TorusGeometry(h * 0.28, h * 0.06, 5, 8, Math.PI).rotateZ(-Math.PI / 2), material, r * 0.92, 0, 0);
}

// The pedestal table (43): a hexagonal laminate top with a metal edge on a white drum with its
// knobs and a strap; a mug and a clipboard left on it.
function table(g, kit) {
  const { m } = kit;
  const [x, z] = TABLE.at;
  const hexagon = (r) => Array.from({ length: 6 }, (_, i) => [-r * Math.sin((i * Math.PI) / 3), r * Math.cos((i * Math.PI) / 3)]);
  const layer = (r, y0, y1, material, how) => put(mount(g, '+y', [x, y0, z]), moulded(hexagon(r), y1 - y0, how), material);
  layer(0.36, FLOOR, FLOOR + 0.04, m.dark, { r: 0.05, ease: 0.012 });
  layer(0.3, FLOOR + 0.04, 6.0, m.enamel, { r: 0.06, ease: 0.01, curve: 4 });
  layer(0.305, 5.655, 5.705, m.dark, { r: 0.06, ease: 0.004, curve: 4, back: true });
  layer(0.36, 5.99, 6.03, m.enamel, { r: 0.06, ease: 0.02, curve: 4, back: true });
  layer(0.46, 6.02, 6.11, m.enamel, { r: 0.06, ease: 0.035, curve: 3, turns: 3, back: true });
  layer(TABLE.r + 0.015, TABLE.top - 0.045, TABLE.top - 0.008, m.alu, { r: 0.05, ease: 0.01, curve: 4, back: true });
  layer(TABLE.r, TABLE.top - 0.02, TABLE.top, m.laminate, { r: 0.045, ease: 0.006, curve: 4 });
  for (const y of [5.52, 5.86]) {
    board(g, '+x', [x + 0.255, y, z], 0.18, 0.14, 0.012, m.alu, { r: 0.02, ease: 0.005 });
    boss(g, '+x', [x + 0.262, y, z], 0.035, 0.033, m.dark, { ease: 0.01, curve: 4 });
  }
  mug(g, m.white, [x + 0.2, TABLE.top, z - 0.18], 0.04, 0.09, Math.PI / 2);
  soft(g, x - 0.22, x + 0.02, TABLE.top, TABLE.top + 0.008, z + 0.05, z + 0.38, 0.003, m.wood, 1);
  soft(g, x - 0.14, x - 0.06, TABLE.top + 0.008, TABLE.top + 0.02, z + 0.345, z + 0.375, 0.005, m.steel, 1);
  slab(g, x - 0.2, x, TABLE.top + 0.008, TABLE.top + 0.01, z + 0.07, z + 0.33, m.white);
}

// A fixed stool on its post; returns the seat.
function stool(g, kit, x, z) {
  const { m } = kit;
  turned(g, m.alu, [[0.13, 0], [0.13, 0.01], [0.122, 0.017], [0.05, 0.022], [0.034, 0.034], [0.03, 0.06], [0.03, 0.38], [0.05, 0.41], [0.15, 0.42]], [x, FLOOR, z], 20);
  turned(g, m.alu, [[0.158, -0.036], [0.166, -0.032], [0.168, -0.02], [0.163, -0.014]], [x, FLOOR + 0.455, z], 24);
  return turned(g, m.vinyl, [[0, -0.035], [0.15, -0.035], [0.16, -0.028], [0.168, -0.008], [0.166, 0.012], [0.154, 0.026], [0.13, 0.033], [0.08, 0.0345], [0.02, 0.032], [0, 0.03]], [x, FLOOR + 0.455, z], 24);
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
  const rim = new THREE.Shape(oblong(0.42, 0.28).map((p) => new THREE.Vector2(...p)));
  rim.holes.push(new THREE.Path(oblong(0.34, 0.2).map((p) => new THREE.Vector2(...p))));
  cutOut(g, '+y', [-4.64, GALLEY.top, 6.63], rim, 0.008, 0.004, m.steel).rotation.z = Math.PI / 2;
  put(mount(g, '+y', [-4.64, GALLEY.top, 6.63]), moulded(oblong(0.21, 0.35), 0.002, { r: 0.03, ease: 0.001, turns: 1 }), m.darkSteel);
  boss(g, '+y', [-4.64, GALLEY.top + 0.001, 6.63], 0.024, 0.005, m.black);
  bent(g, m.steel, [[OUT + 0.05, GALLEY.top, 6.63], [OUT + 0.05, 6.42, 6.63], [OUT + 0.055, 6.52, 6.63], [OUT + 0.09, 6.565, 6.63], [OUT + 0.15, 6.565, 6.63], [OUT + 0.19, 6.53, 6.63], [OUT + 0.2, 6.47, 6.63]], 0.013, 16, 9);
  boss(g, '+y', [OUT + 0.05, GALLEY.top, 6.63], 0.024, 0.014, m.steel);
  for (const dz of [-0.08, 0.08]) boss(g, '+y', [OUT + 0.06, GALLEY.top, 6.63 + dz], 0.02, 0.04, m.steel, { ease: 0.008 });
  // The cup rail, four cups on hooks; they swing on it while the ship shakes.
  tube(g, [OUT + 0.06, 6.74, 5.72], [OUT + 0.06, 6.74, 6.36], 0.01, m.steel, 6);
  for (const z of [5.72, 6.36]) slab(g, OUT, OUT + 0.06, 6.73, 6.75, z - 0.01, z + 0.01, m.steel);
  const cups = new THREE.Group();
  cups.position.set(OUT + 0.06, 6.74, 6.04);
  zone.add(cups);
  for (let i = 0; i < 4; i += 1) {
    const z = -0.24 + i * 0.16;
    slab(cups, -0.005, 0.005, -0.04, 0, z - 0.005, z + 0.005, m.steel);
    mug(cups, i % 2 ? m.white : m.cup, [0.03, -0.13, z], 0.036, 0.08, -Math.PI / 2);
  }
  compact(cups);
  // The hot plate: its body is the control; its rings glow when it is on. A kettle on one.
  const plate = soft(zone, -4.8, -4.47, GALLEY.top, GALLEY.top + 0.035, 5.66, 6.28, 0.012, m.black);
  plate.name = 'tug-hotplate';
  const ring = std('#2A2C2F', { rough: 0.6 });
  ring.emissive = new THREE.Color('#FF4A12');
  ring.emissiveIntensity = 0;
  for (const z of [5.83, 6.12]) turned(g, m.steel, [[0.1, 0], [0.1, 0.003], [0.096, 0.006], [0.09, 0.003], [0.02, 0.002]], [-4.64, GALLEY.top + 0.035, z], 28);
  const rings = [5.83, 6.12].flatMap((z) => [0.08, 0.057, 0.034].map((r) => put(zone, new THREE.TorusGeometry(r, 0.0075, 5, 20).rotateX(Math.PI / 2), ring, -4.64, GALLEY.top + 0.04, z)));
  for (const z of [5.83, 6.12]) cyl(g, 0.018, 0.018, 0.02, m.alu, -4.46, GALLEY.top + 0.017, z, 8, false).rotation.z = Math.PI / 2;
  turned(g, m.steel, [[0, 0], [0.074, 0], [0.082, 0.01], [0.082, 0.05], [0.076, 0.1], [0.062, 0.138], [0.046, 0.156], [0.042, 0.162], [0.02, 0.17], [0, 0.171]], [-4.64, GALLEY.top + 0.046, 5.83], 20);
  boss(g, '+y', [-4.64, GALLEY.top + 0.215, 5.83], 0.016, 0.026, m.black, { ease: 0.008 });
  bent(g, m.black, [[-4.64, 6.47, 5.765], [-4.64, 6.54, 5.76], [-4.64, 6.6, 5.79], [-4.64, 6.612, 5.83], [-4.64, 6.6, 5.87], [-4.64, 6.54, 5.9], [-4.64, 6.47, 5.895]], 0.009, 14, 6);
  bent(g, m.steel, [[-4.58, 6.42, 5.87], [-4.55, 6.46, 5.892], [-4.53, 6.51, 5.907], [-4.51, 6.53, 5.92]], 0.013, 8, 8);
  return { plate, rings, ring, cups };
}

// The mess's ceiling (43): a triangular grid of light ribs under the grey structure, each a rolled
// section run from wall to wall, on the lines isogrid() darkens behind them.
function ribs(g, material, z0, z1) {
  const [wide, drop, step] = [0.009, 0.02, (GRID * Math.sqrt(3)) / 2];
  const section = [[-1, 0, -1, 0], [-1, -0.5, -0.97, -0.26], [-0.6, -0.92, -0.6, -0.8], [0.6, -0.92, 0.6, -0.8], [1, -0.5, 0.97, -0.26], [1, 0, 1, 0]];
  const [position, normal] = [[], []];
  for (const turn of [0, Math.PI / 3, -Math.PI / 3]) {
    const [along, across] = [[Math.cos(turn), Math.sin(turn)], [-Math.sin(turn), Math.cos(turn)]];
    const far = [OUT, IN].flatMap((x) => [z0, z1].map((z) => x * across[0] + (z - FLOOR) * across[1]));
    for (let k = Math.ceil(Math.min(...far) / step); k * step <= Math.max(...far); k += 1) {
      const from = [across[0] * k * step, across[1] * k * step + FLOOR];
      // The run of the line inside the room.
      let [t0, t1] = [-Infinity, Infinity];
      [[OUT, IN], [z0, z1]].forEach(([low, high], c) => {
        if (Math.abs(along[c]) < 1e-6) return;
        const ends = [(low - from[c]) / along[c], (high - from[c]) / along[c]].sort((a, b) => a - b);
        [t0, t1] = [Math.max(t0, ends[0]), Math.min(t1, ends[1])];
      });
      if (t1 - t0 < 0.03) continue;
      const at = (t, [u, y]) => [from[0] + along[0] * t + across[0] * u * wide, CEIL + y * drop, from[1] + along[1] * t + across[1] * u * wide];
      const out = ([, , nu, ny]) => [across[0] * nu, ny, across[1] * nu];
      for (let i = 1; i < section.length; i += 1) {
        const [a, b] = [section[i - 1], section[i]];
        for (const [t, p] of [[t0, a], [t1, a], [t1, b], [t0, a], [t1, b], [t0, b]]) {
          position.push(...at(t, p));
          normal.push(...out(p));
        }
      }
    }
  }
  put(g, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)), material);
}

function messRoom(g, kit, zone) {
  const { m } = kit;
  const { z0, z1 } = ROOM.mess;

  // The shell: floor, the grid ceiling with two beams and a duct, the walls and bulkheads.
  yRect(g, FLOOR, OUT, IN, z0, z1, 1, m.floor);
  yRect(g, CEIL, OUT, IN, z0, z1, -1, m.grid);
  ribs(g, m.rib, z0, z1);
  for (const z of [3.7, 5.85]) slab(g, OUT, IN, CEIL - 0.07, CEIL, z - 0.035, z + 0.035, m.alu);
  slab(g, IN - 0.22, IN, CEIL - 0.15, CEIL, z0, z1, m.alu);
  for (const z of [3.2, 4.6, 6.2]) {
    slab(g, IN - 0.2, IN - 0.02, CEIL - 0.152, CEIL - 0.15, z - 0.15, z + 0.15, m.dark);
    for (let i = -2; i <= 2; i += 1) bar(g, [IN - 0.2, CEIL - 0.156, z + i * 0.06], [IN - 0.02, CEIL - 0.156, z + i * 0.06], 0.02, m.alu, 0.012);
  }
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
  const pads = 3;
  const run = (BENCH.z1 - BENCH.z0 - 0.04) / pads;
  for (let i = 0; i < pads; i += 1) {
    const z = BENCH.z0 + 0.02 + (i + 0.5) * run;
    const deep = BENCH.x1 + 0.02 - OUT;
    put(mount(g, '+y', [OUT + deep / 2, BENCH.seat - 0.05, z]), stuffed(deep, run - 0.004, 0.1, { full: 8, fine: 8 }), m.vinyl);
    put(mount(g, '+x', [OUT + 0.045, (BENCH.seat + 6.2) / 2, z]), stuffed(run - 0.004, 6.16 - BENCH.seat - 0.02, 0.09, { seams: [-0.33, 0.33], fine: 6 }), m.vinyl);
  }
  porthole(g, kit);

  // The table and its stools; the forward stool is the seat.
  table(g, kit);
  const seat = stool(g, kit, ...STOOLS[0]);
  zone.add(seat);
  seat.name = 'tug-mess-stool';
  stool(g, kit, ...STOOLS[1]);

  // The inboard wall: the watch rota, the clock, the intercom, a grab rail, the extinguisher.
  decal(g, kit, 'rota', [IN - 0.006, 6.86, 5.05], '-x');
  board(g, '-x', [IN, 7.2, 3.7], 0.28, 0.28, 0.035, m.dark, { r: 0.03, ease: 0.01 });
  decal(g, kit, 'clock', [IN - 0.037, 7.2, 3.7], '-x');
  board(g, '-x', [IN, 6.71, 6.22], 0.2, 0.3, 0.05, m.dark, { r: 0.025, ease: 0.012 });
  decal(g, kit, 'intercom', [IN - 0.052, 6.71, 6.22], '-x');
  soft(g, IN - 0.085, IN - 0.055, 6.6, 6.82, 6.365, 6.395, 0.013, m.black, 1);
  for (const y of [6.625, 6.795]) soft(g, IN - 0.105, IN - 0.055, y - 0.027, y + 0.027, 6.355, 6.405, 0.016, m.black, 1);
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
    const mattress = fit(soft(g, OUT + 0.02, x1 - 0.07, base, top, z0 + 0.03, z1 - 0.03, 0.045, m.sheet, 3), sheet.uv(picture), laid);
    if (base === BUNK.low) lower = mattress;
    slab(g, x1 - 0.06, x1, base - 0.08, base + 0.06, z0, z1, m.wood);
    put(mount(g, '+y', [(OUT - 4.08) / 2 + 0.03, top + 0.04, z0 + 0.24]), stuffed(-4.08 - OUT - 0.06, 0.38, 0.12, { full: 2.6, fine: 10 }), m.pillow);
    if (base === BUNK.low) {
      // Tucked in along the wall and over the front edge, the sheet turned back over its head.
      soft(g, OUT + 0.015, x1 - 0.064, base + 0.03, top + 0.02, 0.6, z1 - 0.026, 0.05, m.blanket, 3);
      soft(g, OUT + 0.012, x1 - 0.062, base + 0.05, top + 0.028, 0.56, 0.74, 0.045, m.pillow, 3);
    } else for (const [y, more] of [[top, 0.02], [top + 0.036, 0]]) soft(g, OUT + 0.08 - more, -4.02 + more, y, y + 0.038, z1 - 0.5, z1 - 0.08 + more, 0.018, m.blanket);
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
    soft(fitting, -4.48, -4.24, y - 0.05, y + 0.05, z0, z0 + 0.07, 0.025, m.alu);
    const lens = put(mount(fitting, '-y', [-4.36, y - 0.048, z0 + 0.035]), moulded(oblong(0.18, 0.052), 0.017, { r: 0.02, ease: 0.012 }), on ? m.lens : m.dim);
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
  put(mount(hung, '+y', [0, -0.03, -LEAF.deep / 2]), moulded(oblong(LEAF.half * 2, LEAF.deep), 0.03, { r: 0.004, ease: 0.003, curve: 1, back: true }), m.laminate);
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
    put(body, new THREE.TorusGeometry(0.16, 0.006, 6, 32), m.steel, 0, 0, dz);
  }
  for (const [r, z] of [[0.115, 0.038], [0.07, 0.04]]) put(body, new THREE.TorusGeometry(r, 0.003, 5, 28), m.steel, 0, 0, z);
  boss(body, '+z', [0, 0, 0.034], 0.03, 0.012, m.steel);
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
    put(blade, moulded([[-0.016, -0.06], [0.016, -0.06], [0.044, 0.02], [0.036, 0.064], [-0.03, 0.064], [-0.04, 0.02]], 0.006, { r: 0.012, ease: 0.0025, turns: 1, back: true }), m.enamel, 0, 0.085, 0.009).rotation.y = 0.35;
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
    const frame = new THREE.Shape();
    const [half, r] = [s.half + f, 0.03];
    frame.moveTo(r - half, -half);
    frame.absarc(half - r, r - half, r, -Math.PI / 2, 0);
    frame.absarc(half - r, half - r, r, 0, Math.PI / 2);
    frame.absarc(r - half, half - r, r, Math.PI / 2, Math.PI);
    frame.absarc(r - half, r - half, r, Math.PI, Math.PI * 1.5);
    frame.holes.push(new THREE.Path(oblong(s.half * 2, s.half * 2).map((p) => new THREE.Vector2(...p))));
    cutOut(g, '+x', [OUT, s.y, s.z], frame, 0.035 - 0.008, 0.008, m.frame);
    for (const dy of [-1, 1]) for (const dz of [-1, 1]) boss(g, '+x', [OUT + 0.034, s.y + dy * (s.half + f / 2), s.z + dz * (s.half + f / 2)], 0.013, 0.012, m.darkSteel);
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
  board(g, '-x', [IN, 7.41, 0.95], 0.46, 0.22, 0.045, m.alu, { r: 0.04, ease: 0.014 });
  put(mount(g, '-x', [IN - 0.04, 7.41, 0.95]), moulded(oblong(0.36, 0.16), 0.05, { r: 0.05, ease: 0.034, curve: 5, turns: 4 }), m.lens);
  for (const z of [0.86, 0.95, 1.04]) bent(g, m.alu, [[IN - 0.04, 7.315, z], [IN - 0.08, 7.32, z], [IN - 0.098, 7.36, z], [IN - 0.098, 7.46, z], [IN - 0.08, 7.5, z], [IN - 0.04, 7.505, z]], 0.006, 14, 6);
  board(g, '-z', [-2.25, 6.92, z1], 0.16, 0.2, 0.07, m.frame, { r: 0.016, ease: 0.01 });
  decal(g, kit, 'warning', [-2.25, 6.92, z1 - 0.072], '-z');
  lamp(zone, PAL.warm, 2.4, 6.0, [IN - 0.35, 7.25, 0.95]);
  zone.add(new THREE.HemisphereLight('#FFF0DA', '#4E4840', 0.3));
  return { ...made, leaf, fan: blower };
}

///////////////
// The companionway
///////////////

// The stair down: open grating treads with yellow nosings between yellow stringers, a round handrail
// and mid-rail both sides from the head to the engine room's floor, and round the well at the head
// the guard rail, which is one bar with the outboard handrail.
function stair(g, kit) {
  const { m } = kit;
  const mid = (LADDER.x0 + LADDER.x1) / 2;
  for (const { z0, z1, y } of TREADS) {
    slab(g, LADDER.x0, LADDER.x1, y - 0.04, y, z0, z1 + 0.02, m.tread);
    slab(g, LADDER.x0 - 0.003, LADDER.x1 + 0.003, y - 0.043, y + 0.004, z0 - 0.003, z0 + 0.045, m.yellow);   // proud of the tread on every face it shares
  }
  const foot = LADDER.foot + 0.12;
  const [HAND, POST, MIDDLE] = [0.0225, 0.02, 0.0175];              // the bars' radii
  const rails = [];
  for (const x of [LADDER.x0 - 0.035, LADDER.x1 + 0.035]) {
    bar(g, [x, nosing(foot) - 0.14, foot], [x, nosing(LADDER.top) - 0.14, LADDER.top], 0.05, m.yellow, 0.28);
    const r = x - Math.sign(mid - x) * 0.015;
    rails.push(r);
    rod(g, m.yellow, [[r, nosing(foot) + 0.48, foot], [r, nosing(LADDER.top) + 0.48, LADDER.top]], MIDDLE);
    for (const z of [foot + 0.05, -2.6, LADDER.top - 0.04]) rod(g, m.yellow, [[r, nosing(z) - 0.1, z], [r, nosing(z) + 0.92, z]], POST, { fast: [false, true] });
  }
  // At the head the inboard handrail turns level into the wall, and the outboard one turns back
  // over the well's edge as its guard rail and down to the floor by the aft wall; a yellow nosing on
  // the floor's edge.
  const [outboard, inboard] = rails;
  const top = FLOOR + 0.92;
  const low = nosing(foot) + 0.92;
  rod(g, m.yellow, [[inboard, low, foot], [inboard, top, LADDER.top], [inboard, top, LADDER.top + 0.22], [IN, top, LADDER.top + 0.22]], HAND, { fast: [false, true] });
  footing(g, '-x', [IN, top, LADDER.top + 0.22], HAND, m.yellow);
  const edge = WELL.x0 - 0.05;
  const [aft, fore] = [ROOM.stair.z0 + 0.05, WELL.z1 - 0.08];
  rod(g, m.yellow, [[outboard, low, foot], [outboard, top, LADDER.top], [edge, FLOOR + 1.0, LADDER.top], [edge, FLOOR + 1.0, aft], [edge, FLOOR, aft]], HAND, { fast: [false, true] });
  for (const z of [(aft + fore) / 2, fore]) rod(g, m.yellow, [[edge, FLOOR, z], [edge, FLOOR + 1.0, z]], HAND, { fast: [true, true] });
  for (const z of [aft, (aft + fore) / 2, fore]) footing(g, '+y', [edge, FLOOR, z], HAND, m.yellow);
  rod(g, m.yellow, [[edge, FLOOR + 0.5, aft], [edge, FLOOR + 0.5, fore]], MIDDLE, { fast: [true, true] });
  bar(g, [edge, FLOOR + 0.05, ROOM.stair.z0 + 0.03], [edge, FLOOR + 0.05, WELL.z1], 0.012, m.yellow, 0.1);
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
    ball(g, 0.12, hat, OUT + 0.25, 7.3, z, 20, 12, false);
    cyl(g, 0.155, 0.155, 0.012, hat, OUT + 0.25, 7.2, z, 12, false);
  }
  for (const z of [-2.22, -1.78]) {
    bar(g, [OUT + 0.25, 7.0, z - 0.2], [OUT + 0.25, 7.07, z], 0.012, m.dark);
    bar(g, [OUT + 0.25, 7.07, z], [OUT + 0.25, 7.0, z + 0.2], 0.012, m.dark);
    soft(g, OUT + 0.21, OUT + 0.29, 6.0, 6.98, z - 0.2, z + 0.2, 0.038, m.orange);
    for (const k of [-1, 1]) soft(g, OUT + 0.215, OUT + 0.285, 6.25, 6.96, z + k * 0.19, z + k * 0.27, 0.034, m.orange, 1);
    for (const y of [6.3, 6.62]) slab(g, OUT + 0.205, OUT + 0.295, y - 0.025, y + 0.025, z - 0.205, z + 0.205, m.silver);
    slab(g, OUT + 0.205, OUT + 0.295, 6.0, 6.42, z - 0.008, z + 0.008, m.dark);
    slab(g, OUT + 0.2, OUT + 0.3, 6.9, 6.98, z - 0.1, z + 0.1, m.dark);
  }
  for (const z of [-2.5, -2.36]) {
    soft(g, OUT + 0.1, OUT + 0.4, FLOOR + 0.06, FLOOR + 0.16, z - 0.055, z + 0.055, 0.045, m.black);
    soft(g, OUT + 0.1, OUT + 0.24, FLOOR + 0.06, FLOOR + 0.3, z - 0.055, z + 0.055, 0.04, m.black);
  }
  turned(g, m.bottle, [[0, -0.3], [0.07, -0.3], [0.085, -0.285], [0.085, 0.22], [0.078, 0.258], [0.06, 0.286], [0.036, 0.3], [0, 0.302]], [OUT + 0.16, FLOOR + 0.36, -1.58], 22);
  cyl(g, 0.03, 0.04, 0.08, m.dark, OUT + 0.16, FLOOR + 0.7, -1.58, 8, false);
  // The doors, each hung at its end of the locker, opening out onto the landing.
  const doors = new THREE.Group();
  doors.name = 'tug-suit-locker';
  zone.add(doors);
  const leaves = [[z0, 1], [z1, -1]].map(([z, s]) => {
    const hung = new THREE.Group();
    hung.position.set(x1 + 0.01, 0, z);
    doors.add(hung);
    const [w, h] = [0.59, top - 0.05 - FLOOR];
    const face = mount(hung, '+x', [0.01, FLOOR + 0.02 + h / 2, s * 0.3]);
    const leaf = fit(put(face, moulded(oblong(w, h), 0.02, { r: 0.025, ease: 0.007, back: true }), m.sheet, 0, 0, -0.02), sheet.uv('suit'));
    // Its inside is plain paint.
    const { normal, uv } = leaf.geometry.attributes;
    const cell = sheet.uv('suit');
    for (let i = 0; i < uv.count; i += 1) if (normal.getZ(i) < -0.5) uv.setXY(i, (cell.u0 + cell.u1) / 2, cell.v0 + (cell.v1 - cell.v0) * 0.3);
    furniture(face, kit, 'suit', w, h);
    const x = -s * 0.24;
    for (const y of [-0.13, 0.13]) put(face, moulded(oblong(0.026, 0.026), 0.024, { r: 0.012, ease: 0.004 }), m.dark, x, y + 6.5 - FLOOR - 0.02 - h / 2);
    put(face, roundedBox(0.024, 0.3, 0.014, 0.006, 2), m.dark, x, 6.5 - FLOOR - 0.02 - h / 2, 0.024);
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
  const [left, right, foot, head] = [-4.18, GAP.x0 - 0.04, FLOOR + 0.03, GAP.head + 0.02];
  const middle = (left + right) / 2;
  board(g, '-z', [middle, (foot + head) / 2, at(0.05)], right - left, head - foot, 0.07, m.door, { r: 0.1, ease: 0.016, curve: 6, turns: 3, back: true });
  for (const y of [5.75, 6.2, 6.65, 7.1]) board(g, '-z', [middle, y, at(0.115)], right - left - 0.06, 0.06, 0.035, m.door, { r: 0.028, ease: 0.016, curve: 4, turns: 3 });
  board(g, '-z', [-3.85, 6.9, at(0.118)], 0.3, 0.1, 0.007, m.dark, { r: 0.01, ease: 0.003 });
  board(g, '-z', [GAP.x0 - 0.065, 6.4, at(0.145)], 0.03, 0.4, 0.025, m.steel, { r: 0.014, ease: 0.01, back: true });
  for (const y of [6.24, 6.56]) boss(g, '-z', [GAP.x0 - 0.065, y, at(0.115)], 0.014, 0.04, m.steel);
  slab(g, -4.3, GAP.x1 + 0.12, GAP.head + JAMB + 0.005, GAP.head + JAMB + 0.06, at(0.05), at(0.13), m.dark);
  for (const x of [-4.05, -3.45]) cyl(g, 0.025, 0.025, 0.04, m.alu, x, GAP.head + 0.07, at(0.09), 8, false).rotation.x = Math.PI / 2;
  decal(g, kit, 'levers', [-2.255, 6.45, at(0.006)], '-z');
  for (const [y, dy] of [[6.55, 0.18], [6.35, -0.18]]) {
    bar(g, [-2.255, y, at(0.02)], [-2.21, y + dy, at(0.06)], 0.02, m.steel);
    ball(g, 0.022, m.red, -2.21, y + dy, at(0.06), 14, 10, false);
  }
  for (const [x, lens] of [[GX - 0.13, m.lampRed], [GX + 0.13, m.lampAmber]]) {
    board(g, '-z', [x, 7.5975, at(0)], 0.1, 0.075, 0.018, m.dark, { r: 0.02, ease: 0.006 });
    board(g, '-z', [x, 7.5975, at(0.012)], 0.08, 0.055, 0.033, lens, { r: 0.024, ease: 0.02, curve: 4, turns: 3 });
  }
}

// The lifebuoy on the aft wall, ringed in white, on its bracket with its line.
function lifebuoy(g, kit) {
  const { m, sheet } = kit;
  const [x, y] = [-4.06, 6.72];
  slab(g, x - 0.04, x + 0.04, y + 0.18, y + 0.34, AFT, AFT + 0.06, m.dark);
  fit(put(g, new THREE.TorusGeometry(0.27, 0.065, 12, 36), m.sheet, x, y, AFT + 0.075), sheet.uv('buoy'));
  // The grab line, seized to the ring at each white band and slack between.
  bent(g, m.white, Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    const r = 0.339 + 0.022 * Math.abs(Math.sin(2 * (a - 0.13)));
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, AFT + 0.075];
  }), 0.007, 64, 5, true);
  bent(g, m.white, [[x - 0.33, y, AFT + 0.075], [x - 0.35, y - 0.12, AFT + 0.07], [x - 0.335, y - 0.3, AFT + 0.06], [x - 0.33, y - 0.45, AFT + 0.075]], 0.008, 12, 6);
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

  // The stair with its rails, its well and hatch, and a handrail on the inboard wall, turned in to
  // the wall at both ends and held by an arm at its middle.
  stair(g, kit);
  well(g, kit);
  const [from, to] = [z0 + 0.12, WELL.z1 + 0.05];
  rod(g, m.yellow, [[IN, 6.4, from], [IN - 0.07, 6.4, from], [IN - 0.07, 6.4, to], [IN, 6.4, to]], 0.02, { bend: 0.045, fast: [true, true] });
  rod(g, m.yellow, [[IN, 6.35, -2.2], [IN - 0.07, 6.35, -2.2], [IN - 0.07, 6.39, -2.2]], 0.009, { bend: 0.03, sides: 10, fast: [true, true] });
  for (const [y, z, r] of [[6.4, from, 0.02], [6.4, to, 0.02], [6.35, -2.2, 0.012]]) footing(g, '-x', [IN, y, z], r, m.yellow);

  // The suit locker, the watertight door, the lifebuoy, first aid and an extinguisher.
  const locker = suitLocker(g, kit, zone);
  watertight(g, kit);
  lifebuoy(g, kit);
  board(g, '+x', [OUT, 6.76, -1.01], 0.32, 0.32, 0.12, m.green, { r: 0.03, ease: 0.014 });
  decal(g, kit, 'firstAid', [OUT + 0.122, 6.76, -1.01], '+x');
  extinguisher(g, kit, OUT, -1.0, 1);

  // The caged lamp over the head of the stair, and its light.
  cyl(g, 0.12, 0.12, 0.03, m.alu, -3.1, CEIL - 0.015, -1.9, 12, false);
  turned(g, m.cool, [[0, -0.05], [0.03, -0.047], [0.055, -0.036], [0.07, -0.016], [0.078, 0.01], [0.082, 0.045]], [-3.1, CEIL - 0.075, -1.9], 20);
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
