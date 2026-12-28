// The Planet Express ship's floor plan: how its rooms line up with its hull, where the owner stands
// outside, the doorway at the head of the nose stair, and every area, doorway and fixed block of
// the inside. Every file in this folder reads its measurements from here and none changes them;
// each part file gives the areas it builds (AREAS and DOORWAYS, its line in OWN here), and
// planetexpress.js puts them together. design.md beside this file describes the layout choices.
//
// The room's coordinates: metres at true size, the main deck at y = 0, the hull's middle at x = 0,
// the nose toward +z, port toward +x, as the hull has them. The hull is built at three quarters of
// true size (shape.js), so a point in the hull is a point in the room once it is moved so the main
// deck is at y = 0 and grown by 4 / 3 (toRoom and toShip below). A facing is a yaw: 0 looks toward
// -z (aft), PI looks toward +z (forward), -PI / 2 looks to port (+x).
//
// Two decks fit inside the lifting body. The main deck, level with the stripe, carries from the
// nose aft: the bridge under the window strip; the long hall down the starboard side under the
// curved hull with its portholes (16, 30), the galley and the game room off it to port; the hatch
// room round the companionway's well, with the round airlock door in its starboard wall (17, 18);
// the lit passage aft of it (19), the crew quarters off it to starboard (32) and the supply closet
// to port (33); and the engine room across the stern (34, 35). The lower deck, under the fattest
// part of the hull where the belly leaves room for one, is the cargo hold (36, 37). The nose stair
// climbs from the hangar deck into the hold's forward end; the companionway climbs aft out of the
// hold into the hatch room.
//
//    z                  port (+x)  <-  x  ->  starboard (-x)
//   12.4  ----------------------- the window strip -----------------------
//         |                          BRIDGE                              |
//    6.6  ---- bulkhead, open at x 0; the arched door at x 1.15, z 7.3 ---
//         | GALLEY (x 0.8..2.75)   |                                      |
//    3.55 ---------- door z 5.3 ---|   HALL (x -2.6..0.8), the curved     |
//         | GAME ROOM (x 0.8..2.85)|   starboard wall with 4 portholes    |
//         |          door z 2.5 ---|                                      |
//    0.85 ------------------------------------- door at x -1.5 -----------
//         | HATCH ROOM (x +-2.45): the companionway's well; the round     |
//         | airlock door in the starboard wall at z -0.27                 |
//   -3.05 ----------------------- door at x 0 ----------------------------
//         | CLOSET (x 1..2.3) |  PASSAGE (x +-1)  | QUARTERS (x -1..-2.75) |
//   -5.2  ----------------------- door at x 0 ----------------------------
//         |                        ENGINE ROOM                           |
//   -7.85 ----------------------------------------------------------------
//
// Under the hall, the hatch room and the bridge's after end lies the hold, z -1 to 7.07, its floor
// 2.85 m down; the nose stair's doors are in its forward bulkhead.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { MAIN, LOW, STAIR, DOOR, AIRLOCK, FEET, PIVOT, portAt, stairY } from './shape.js';

export { C, R, Z0, NOSE, P, ZN, ZM, ZT, ZB, WIN, BOW, MAIN, LOW, STAIR, OPENING, SHAFT, DOOR, PORTS, AIRLOCK, FEET, STRUTS, TIPS, PIVOT, radius, top, belly, half, stripeY, roofAt, bellyAt, within, angleAt, onNose, onSkin, normalAt, pane, winAt, portAt, stairY } from './shape.js';

export const GROW = 4 / 3;                          // room metres to one hull metre
export const ORIGIN = [0, MAIN, 0];                 // the point of the hull that is the room's origin
export const HOLD_Y = (LOW - MAIN) * GROW;          // the hold's floor, -2.85

// The doorway at the stair's head, in both coordinates, and how the room lines up with the hull:
// it faces forward, down the stair (`out`, a bearing in the hull). `half` and `high` are the
// opening's half width and height in hull metres; `hollow` is the space behind it, in the hull
// over the belly, that shows the hold from outside. `storey`: the main deck runs on over the
// doorway, so only feet on the hold's floor are at it (world/cabin.js).
export const THRESHOLD = {
  ship: [0, LOW, DOOR.z],
  room: [0, 0, 0],
  out: 0,
  turn: 0,
  scale: GROW,
  half: DOOR.half,
  high: DOOR.high,
  hollow: { wide: 2 * DOOR.half, high: DOOR.high, deep: 3.3 },
  storey: true,
};
THRESHOLD.room = hullMap({ hull: { ship: ORIGIN, room: [0, 0, 0], scale: GROW } }).toRoom(THRESHOLD.ship);
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// Outside, in the hull's coordinates. The deck; the stair's treads; and past the doors, the strip of
// the hold's floor the feet cross while the doors are open. The deck under the stair is fenced, so
// nobody walks in under it; the rails fence the treads; the struts' dish feet and the lower fins'
// tips are blocks. Boarding brings the owner to stand under the nose, before the stair's foot,
// looking up it to the doors.
export const PORCH = {
  stand: [0, 1.7, 9.4],
  look: [0, LOW + 1.0, DOOR.z - 0.3],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= DOOR.half && z < DOOR.z && z >= DOOR.z - 0.3) return open >= 0.6 ? LOW : null;
    if (Math.abs(x) <= STAIR.half && z >= STAIR.head && z <= STAIR.foot) return stairY(z);
    return 0;
  },
  blocks: [
    // under the stair, for feet on the deck
    { kind: 'rect', at: [0, (STAIR.head - 0.3 + STAIR.foot - 0.25) / 2], half: [STAIR.half + 0.12, (STAIR.foot - 0.25 - STAIR.head + 0.3) / 2], high: 0.2 },
    // the rails, for feet on the treads
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * (STAIR.half + 0.1), (STAIR.head + STAIR.foot) / 2], half: [0.04, (STAIR.foot - STAIR.head) / 2], low: 0.3 })),
    ...FEET.map((at) => ({ at, r: 0.7 })),          // the struts' dish feet and the lower fins' tips
  ],
  via: [[-12, 1.7, 14], [-4, 1.7, 13.4]],
  away: 18,
  hint: 'Climb the nose stair, or press F to open the doors',
};

// The seat at the helm: the captain's chair a third of the way into the bridge, the eye 1.3 m over
// the floor, looking out through the window strip ahead of and above it, a little down.
export const HELM = { eye: [0, 1.3, 8.72], look: [0, 1.15, 30.0], stand: [0, 0, 7.85] };
// The left of the two monitors hung over the window, which the room's monitor is.
export const MONITOR = [0.95, 1.95, 10.2];

// The companionway: 15 risers climbing aft from the hold's floor at `foot` to the main deck at
// `head`, between walls `half` either side of the middle. The tread's height at z along it.
export const COMPANION = { foot: 1.5, risers: 15, rise: -HOLD_Y / 15, run: 0.267, half: 0.45 };
// -2.505
COMPANION.head = COMPANION.foot - COMPANION.risers * COMPANION.run;
export const stepY = (z) => HOLD_Y + COMPANION.rise * Math.min(COMPANION.risers, Math.max(0, Math.floor((COMPANION.foot - z) / COMPANION.run)));
// The well in the main deck over it, open from the companionway's head forward, in the hatch room,
// with a rim and a rail on three sides (18); and the hatch room round it.
export const WELL = { kind: 'rect', at: [0, -0.9], half: [0.62, 1.6] };
export const HALL = { kind: 'rect', at: [0, -1.1], half: [2.45, 1.95] };

// Where each part of the inside goes. These are the joints between the files: what each builds
// and where its walls, doors and fittings stand. Walls are where the floors (below) end, plus the
// feet's margin of 0.1 to 0.3. Ceilings are the hull's (shape.js roofAt, less a lining) wherever
// that is lower than `ceiling`.
export const LAYOUT = {
  ceiling: 2.5,                                     // the rooms' ceilings over the main deck, at most
  holdCeiling: -0.2,                                // the underside of the main deck, over the hold
  bridge: {
    bulkhead: 6.6,                                  // its after wall, with an open arch at x 0
    door: [1.4, 2.4],                               // that arch's width and height, to its top
    // the arched blue door itself (21, 24), at the back left (port) of the room, forward of the
    // bulkhead's arch: its middle and its half width. It slides shut (bridge.js), DOOR_BLOCKS.bridge.
    arch: { x: 1.15, z: 7.3, half: 0.66 },
    front: 12.4,                                    // the hull's lining under the window's sill, at the floor
    walk: 10.2,                                     // how far forward a standing eye clears the nose's top
    chair: [0, 8.6],                                // the captain's chair (helm.js)
    pedestal: [0, 9.35],                            // the control column with its yoke (helm.js)
    throttle: [0.42, 9.35],                         // the throttle's panel, on the column's port side (helm.js)
    // the two side stations, forward and outboard under the low nose: port the radar scope and
    // red key strip (20), starboard the screen, two levers and keyboard (22, 23); each a desk
    // against the lining, its seat before it, turned in toward the middle
    stations: [{ side: 1, at: [2.1, 10.2], half: [0.4, 0.75] }, { side: -1, at: [-2.1, 10.2], half: [0.4, 0.75] }],
    crew: [[1.55, 9.35], [-1.55, 9.35]],            // the crew seats at their stations
    ledge: { z: [10.45, 12.4], top: 0.75 },         // the low ledge under the window, all the way across
    // the side windows beside the crew seats (25): the hull's first two portholes each side
    windows: [0, 1].flatMap((i) => [toRoom(portAt(i, 1)), toRoom(portAt(i, -1))]),
    eye: [-0.95, 6.65],                             // the ship's eye panel beside the door (21, 24)
    tanks: [-2.55, 7.3],                            // the red cylinders on their bracket (21, 26)
    fuse: [-1.75, 6.65],                            // the fuse box with its conduits (21, 25)
    // the console arc the first bridge had, for the file not yet rebuilt
    console: { centre: [0, 9.6], r: 2.2, from: -Math.PI / 3, to: Math.PI / 3, sections: 7, top: 0.8 },
  },
  // The hall: the main corridor (16, 30), from the hatch room's door to the bridge's, under the
  // curved hull on its starboard side with the portholes, tan panels and a low rail on its port
  // wall with the galley's and the game room's doors; maroon deck.
  hall: { x0: -2.6, x1: 0.8, z0: 0.85, z1: 6.6, ports: [2, 3, 4, 5].map((i) => toRoom(portAt(i, -1))) },
  // The passage aft (19): a vault of lit pale-green panels between ribs, from the hatch room to
  // the engine room, the quarters' door to starboard and the closet's to port.
  passage: { half: 1.0, z0: -5.2, z1: -3.05 },
  corridor: {
    half: 1.0,                                      // the passage's walls either side of the middle
    fore: 6.6,                                      // the bridge's door
    aft: -5.2,                                      // the engine room's door
    cabins: [],                                     // no painted doors: every door aboard opens
    painted: [],
    airlock: { side: -1, z: AIRLOCK.z * GROW },     // the round airlock door, in the hatch room's starboard wall
  },
  hatch: {
    x0: -2.45, x1: 2.45, z0: -3.05, z1: 0.85,       // its walls
    fore: [-1.5, 0, 0.85],                          // its door from the hall, round-windowed in a cream wall (16)
    aft: [0, 0, -3.05],                             // its sliding door into the passage (18)
    airlock: [-2.45, 0, AIRLOCK.z * GROW],          // the round airlock door (17), abreast of the hatch panel outside
  },
  lounge: {
    x0: 0.8, x1: 2.85, z0: 0.85, z1: 3.55,          // the game room (38): the hall's wall, the hull's lining, aft and forward
    door: [0.8, 0, 2.5],
    // the hull's last two portholes to port, seen from inside in the outboard banks either side of
    // the passage (lounge.js), in line with the hull's (06, 15)
    portholes: [4, 5].map((i) => toRoom(portAt(i, 1))),
    table: [2.05, 0, 2.36],                         // the low game table, outboard of the way in
    tableSize: [1.13, 0.96],
    benches: [[1.85, 0, 1.25], [1.85, 0, 3.12]],    // the two bench couches facing each other across it
    tv: [1.85, 0, 3.75],                            // for the file not yet rebuilt: there is no television aboard
    couch: { eye: [1.85, 1.15, 1.4], stand: [1.31, 0, 1.86] },
  },
  galley: {
    x0: 0.8, x1: 2.75, z0: 3.55, z1: 6.6,           // the galley (39, 40): its after wall between portholes 3 and 4
    door: [0.8, 0, 5.3],
    portholes: [2, 3].map((i) => toRoom(portAt(i, 1))),  // the hull's two portholes, over its table (lounge.js)
    table: [2.0, 0, 5.0],                           // the mess table under the portholes
  },
  quarters: {
    x0: -2.65, x1: -1.0, z0: -5.2, z1: -3.05,       // the crew quarters (32)
    door: [-1.0, 0, -4.1],
  },
  closet: { x0: 1.0, x1: 2.3, z0: -4.65, z1: -3.55, door: [1.0, 0, -4.1] },
  engine: {
    z0: -7.85, z1: -5.2, half: 2.3,                 // the engine room (34)
    door: [0, 0, -5.2],
    housing: [0, 0, -7.2],                          // the round engine housing on the after wall, its pilot light (35)
  },
  hold: {
    floor: HOLD_Y,
    half: 2.3,                                      // the floor's half width at its widest; the curved walls stand beyond it
    fore: THRESHOLD.room[2],                        // the forward bulkhead with the stair's doors (stair.js)
    aft: -1.0,                                      // the after bulkhead, behind the companionway's foot
    bay: { at: [0, 3.4], half: [1.0, 1.3] },        // the belly's door panel, seen in the floor
    package: [1.25, HOLD_Y, 4.9],                   // the DO NOT OPEN package, on the floor to port
  },
};

// The doors the feet stop at while they are shut. As written they are open, so the plan check
// walks through them; the file that builds each door shuts it on its first frame aboard and opens
// it with the door: `block.low = open ? Infinity : -Infinity` (enterprise/quarters.js).
const across = (x, z, wide) => ({ kind: 'rect', at: [x, z], half: [wide / 2 + 0.05, 0.07], low: Infinity });
const along = (x, z, wide) => ({ kind: 'rect', at: [x, z], half: [0.07, wide / 2 + 0.05], low: Infinity });
export const DOOR_BLOCKS = {
  bridge: { kind: 'rect', at: [LAYOUT.bridge.arch.x, LAYOUT.bridge.arch.z], half: [LAYOUT.bridge.arch.half, 0.08], low: Infinity },
  lounge: along(0.8, 2.5, 1.2),
  galley: along(0.8, 5.3, 1.0),
  hatch: across(-1.5, 0.85, 1.0),
  passage: across(0, -3.05, 1.2),
  quarters: along(-1.0, -4.1, 0.8),
  closet: { kind: 'rect', at: [1.0, -4.1], half: [0.07, 0.45], low: Infinity },
  engine: across(0, -5.2, 1.1),
};

// A seat's blocks: its back, the front of its cushion and its arms round a gap where the seated eye
// is, so the eye is over the floor though the feet cannot walk into the seat. Each is thicker than
// the longest step a slow frame takes (falcon/cockpit.js).
const seatBlocks = ([x, z], wide = 0.42, pad = 0) => [
  { at: [x, z - 0.26], half: [wide, 0.15] },
  { at: [x, z + 0.39], half: [wide, 0.145] },
  { at: [x - 0.27 - pad, z + 0.065], half: [0.15 + pad, 0.215] },
  { at: [x + 0.27 + pad, z + 0.065], half: [0.15 + pad, 0.215] },
];
// A strip of floor across a doorway, laid over both rooms' floors so a stride never falls between.
const sillX = (x, z, wide) => ({ kind: 'rect', at: [x, z], half: [0.45, wide / 2], y: 0, sill: 1 });
const sillZ = (x, z, wide, deep = 0.45) => ({ kind: 'rect', at: [x, z], half: [wide / 2, deep], y: 0, sill: 0 });

///////////////
// The areas
///////////////

const B = LAYOUT.bridge;

export const BRIDGE = {
  id: 'bridge',
  name: 'Bridge',
  zone: 'bridge',
  budget: 68100,
  lights: 2,
  spawn: { at: [0, 0, 7.3], facing: Math.PI },
  shapes: [
    // where a standing eye clears the hull's top: wide aft, narrowing under the nose's fall
    { kind: 'poly', y: 0, points: [[-2.65, 6.88], [-2.5, 7.4], [-2.25, 8.2], [-1.95, 9.0], [-1.78, 9.3], [-1.3, 9.66], [1.3, 9.66], [1.78, 9.3], [1.95, 9.0], [2.25, 8.2], [2.5, 7.4], [2.65, 6.88]] },
    sillZ(0, 6.6, 1.4, 0.55),
    // under each crew seat's gap, where the seated eye is: the walls are further out than the seat
    ...B.crew.map(([x, z]) => ({ kind: 'rect', at: [x + 0.03, z + 0.04], half: [0.07, 0.07], y: 0, fixed: true })),
  ],
  blocks: [
    DOOR_BLOCKS.bridge,
    ...seatBlocks(B.chair),                                    // the captain's chair
    { kind: 'rect', at: [0, 9.5], half: [0.8, 0.3] },          // the control column and the panels about it
    ...B.stations.map(({ at, half }) => ({ at, half })),       // the side stations' desks
    ...B.crew.flatMap((at) => seatBlocks(at, 0.5, 0.14)),           // the crew seats
  ],
  anchors: {
    door: { at: [0, 0, 7.0], facing: Math.PI },
    helm: { at: [0, 0, 7.85], facing: Math.PI },
    window: { at: [0, 0, 10.1], facing: Math.PI },
  },
};

const H = LAYOUT.hall;

export const CORRIDOR = {
  id: 'corridor',
  name: 'Hall',
  zone: 'corridor',
  budget: 19500,
  lights: 2,
  spawn: { at: [-0.9, 0, 3.6], facing: 0 },
  shapes: [
    { kind: 'rect', at: [(H.x0 + 0.2 + H.x1 - 0.1) / 2, (H.z0 + H.z1) / 2], half: [(H.x1 - 0.1 - H.x0 - 0.2) / 2, (H.z1 - H.z0) / 2 - 0.1], y: 0 },
  ],
  blocks: [DOOR_BLOCKS.lounge, DOOR_BLOCKS.galley, DOOR_BLOCKS.hatch],
  anchors: {
    bridge: { at: [0, 0, 6.0], facing: Math.PI },
    aft: { at: [-1.5, 0, 1.4], facing: 0 },
    ports: { at: [-1.9, 0, 3.6], facing: Math.PI / 2 },
  },
};

const A = LAYOUT.hatch;

export const HATCH = {
  id: 'hatch',
  name: 'Hatch room',
  zone: 'hatch',
  budget: 27000,
  lights: 1,
  spawn: { at: [-1.6, 0, -1.1], facing: 0 },
  shapes: [
    { kind: 'rect', at: [0, (A.z0 + A.z1) / 2], half: [A.x1 - 0.15, (A.z1 - A.z0) / 2 - 0.05], y: 0, holes: [WELL] },
    sillZ(A.fore[0], A.fore[2], 1.0),
    sillZ(A.aft[0], A.aft[2] - 0.07, 1.2, 0.4),
  ],
  blocks: [DOOR_BLOCKS.hatch, DOOR_BLOCKS.passage],
  anchors: {
    well: { at: [0, 0, -2.85], facing: Math.PI },
    airlock: { at: [-1.9, 0, A.airlock[2]], facing: Math.PI / 2 },
  },
};

const S = LAYOUT.passage;

export const PASSAGE = {
  id: 'passage',
  name: 'Passage',
  zone: 'passage',
  budget: 11500,
  lights: 1,
  spawn: { at: [0, 0, -4.1], facing: 0 },
  shapes: [
    { kind: 'rect', at: [0, (S.z0 + S.z1) / 2], half: [S.half - 0.1, (S.z1 - S.z0) / 2 - 0.1], y: 0 },
    sillZ(0, LAYOUT.engine.door[2], 1.1),
  ],
  blocks: [DOOR_BLOCKS.passage, DOOR_BLOCKS.quarters, DOOR_BLOCKS.closet, DOOR_BLOCKS.engine],
  anchors: {
    engine: { at: [0, 0, -4.8], facing: 0 },
  },
};

const E = LAYOUT.engine;

export const ENGINE = {
  id: 'engine',
  name: 'Engine room',
  zone: 'engine',
  budget: 21000,
  lights: 1,
  spawn: { at: [0, 0, -5.7], facing: 0 },
  // narrowing aft with the hull, where a standing eye clears its top
  shapes: [{ kind: 'poly', y: 0, points: [[-2.2, E.z1 - 0.1], [-2.0, -6.6], [-1.8, E.z0 + 0.25], [1.8, E.z0 + 0.25], [2.0, -6.6], [2.2, E.z1 - 0.1]] }],
  blocks: [
    DOOR_BLOCKS.engine,
    { at: [E.housing[0], E.housing[2]], r: 1.05 },             // the engine's round housing
    { at: [1.75, -6.6], half: [0.3, 0.25] },                   // the ladder up the port side
  ],
  anchors: {
    pilot: { at: [0, 0, -5.9], facing: 0 },
  },
};

const L = LAYOUT.lounge;

export const LOUNGE = {
  id: 'lounge',
  name: 'Game room',
  zone: 'lounge',
  budget: 43000,
  lights: 2,
  spawn: { at: [1.25, 0, 2.5], facing: -Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [(L.x0 + 0.1 + L.x1 - 0.2) / 2, (L.z0 + L.z1) / 2], half: [(L.x1 - 0.2 - L.x0 - 0.1) / 2, (L.z1 - L.z0) / 2 - 0.1], y: 0 },
    sillX(L.door[0], L.door[2], 1.2),
  ],
  blocks: [
    DOOR_BLOCKS.lounge,
    // the bench couches, round the seat the owner sits in on the aft one
    ...seatBlocks([L.couch.eye[0], L.couch.eye[2] - 0.1], 0.75),
    { at: [L.benches[1][0], L.benches[1][2] - 0.04], half: [0.8, 0.36] },
    { at: [L.table[0], L.table[2]], half: L.tableSize.map((size) => size / 2 - 0.035) },
  ],
  anchors: {
    door: { at: [1.2, 0, 2.5], facing: -Math.PI / 2 },
    couch: { at: L.couch.stand, facing: 0 },
  },
};

const G = LAYOUT.galley;

export const GALLEY = {
  id: 'galley',
  name: 'Galley',
  zone: 'galley',
  budget: 17500,
  lights: 1,
  spawn: { at: [1.3, 0, 5.3], facing: -Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [(G.x0 + 0.1 + G.x1 - 0.2) / 2, (G.z0 + G.z1) / 2], half: [(G.x1 - 0.2 - G.x0 - 0.1) / 2, (G.z1 - G.z0) / 2 - 0.1], y: 0 },
    sillX(G.door[0], G.door[2], 1.0),
  ],
  blocks: [
    DOOR_BLOCKS.galley,
    { at: [G.table[0], G.table[2]], half: [0.45, 0.55] },         // the mess table
  ],
  anchors: {
    door: { at: [1.2, 0, 5.3], facing: -Math.PI / 2 },
  },
};

const Q = LAYOUT.quarters;

export const QUARTERS = {
  id: 'quarters',
  name: 'Crew quarters',
  zone: 'quarters',
  budget: 19500,
  lights: 1,
  spawn: { at: [-1.5, 0, -4.1], facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [(Q.x0 + 0.2 + Q.x1 - 0.1) / 2, (Q.z0 + Q.z1) / 2], half: [(Q.x1 - 0.1 - Q.x0 - 0.2) / 2, (Q.z1 - Q.z0) / 2 - 0.12], y: 0 },
    sillX(Q.door[0], Q.door[2], 0.8),
  ],
  blocks: [
    DOOR_BLOCKS.quarters,
    { at: [-1.35, -4.85], half: [0.28, 0.18] },                   // the ladder to the ceiling
    { kind: 'rect', at: [-2.15, -4.1], half: [0.36, 0.42], high: 0.6 },   // the bunk
    { kind: 'rect', at: [-1.8, -3.75], half: [0.15, 0.1], high: 0.6 },    // the mat beside it
  ],
  anchors: {
    door: { at: [-1.4, 0, -4.1], facing: Math.PI / 2 },
  },
};

const K = LAYOUT.closet;

export const CLOSET = {
  id: 'closet',
  name: 'Supply closet',
  zone: 'closet',
  budget: 18000,
  lights: 1,
  spawn: { at: [1.55, 0, -4.1], facing: -Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [(K.x0 + 0.15 + K.x1 - 0.3) / 2, (K.z0 + K.z1) / 2], half: [(K.x1 - 0.3 - K.x0 - 0.15) / 2, (K.z1 - K.z0) / 2 - 0.15], y: 0 },
    // the doorway from the passage
    sillX(K.door[0], K.door[2], 0.8),
  ],
  blocks: [DOOR_BLOCKS.closet],
  anchors: {
    shelves: { at: [1.6, 0, -4.1], facing: -Math.PI / 2 },
  },
};

// The hold's floor: wide amidships, narrowing to each bulkhead with the belly's curve, cut away
// under the companionway where its treads stand 0.2 m or more over it.
const FORE = LAYOUT.hold.fore;
const UNDER = COMPANION.foot - 2 * COMPANION.run;

export const HOLD = {
  id: 'hold',
  name: 'Cargo hold',
  zone: 'hold',
  budget: 37500,
  lights: 2,
  spawn: { at: [0, HOLD_Y, 5.6], facing: 0 },
  shapes: [
    {
      kind: 'poly',
      y: HOLD_Y,
      points: [[-1.8, -0.9], [-2.05, 0.0], [-2.3, 2.0], [-2.3, 4.6], [-2.0, FORE - 0.18], [2.0, FORE - 0.18], [2.3, 4.6], [2.3, 2.0], [2.05, 0.0], [1.8, -0.9]],
      holes: [{ kind: 'rect', at: [0, (UNDER - 1.0) / 2], half: [COMPANION.half + 0.25, (UNDER + 1.0) / 2] }],
    },
    // the way up to the doors and through them, between the jambs: for the feet while the doors are open,
    // on 0.3 m past the doorway over the stair's top tread outside, where a stride out is set down to
    // cross: whole, or cut just past the doorway (walkThrough in world/floorplan.js)
    { kind: 'rect', at: [0, FORE - 0.165], half: [DOOR.half * GROW - 0.15, 0.465], y: HOLD_Y, door: true, sill: 0 },
    // the companionway
    { kind: 'rect', at: [0, (COMPANION.foot + COMPANION.head - 0.02) / 2], half: [COMPANION.half, (COMPANION.foot - COMPANION.head + 0.02) / 2], floor: (x, z) => stepY(z) },
  ],
  blocks: [
    // the companionway's rails, for feet on its treads
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * (COMPANION.half + 0.06), (UNDER + COMPANION.head) / 2], half: [0.04, (UNDER - COMPANION.head) / 2], low: HOLD_Y + 0.3 })),
  ],
  anchors: {
    door: { at: [0, HOLD_Y, FORE - 0.6], facing: 0 },
    foot: { at: [0, HOLD_Y, 1.6], facing: 0 },
  },
};

///////////////
// Clear of the drawn walls
///////////////

// The drawn walls and the hull's lining stand a little further into the rooms than the margins
// above allow for, and a standing eye 0.15 m or less from a drawn face is inside it (the camera's
// near plane is 0.1). Every floor but a doorway's sill, a stair and a stripe of the hold's doors is
// drawn in this far from its edge, so the eye stops short of every wall; planetexpress.test.mjs
// probes the built rooms for it.
export const CLEAR_OF_WALLS = 0.2;
const HOLD_CLEAR = 0.32;                            // the hold's ribs stand out of its lining at the floor
const PASSAGE_CLEAR = 0.3;                          // the passage's ribs stand out of its walls

// A polygon with each edge moved `d` inward: every corner moves along the bisector of its two edges.
function drawnIn(points, d) {
  const n = points.length;
  const turn = points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % n][1] - points[(i + 1) % n][0] * z, 0) > 0 ? 1 : -1;
  const unit = (a, b) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  return points.map((p, i) => {
    const [ax, az] = unit(points[(i + n - 1) % n], p);
    const [bx, bz] = unit(p, points[(i + 1) % n]);
    // the inward normals of the two edges, and the corner's move that gives each the distance d
    const n1 = [-az * turn, ax * turn];
    const n2 = [-bz * turn, bx * turn];
    const k = 1 + (n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + ((n1[0] + n2[0]) * d) / k, p[1] + ((n1[1] + n2[1]) * d) / k];
  });
}

function drawnInShape(shape, d) {
  if (shape.sill !== undefined) return { ...shape, half: shape.half.map((h, i) => (i === shape.sill ? h - CLEAR_OF_WALLS : h)) };
  if (shape.floor || shape.fixed) return shape;
  if (shape.kind === 'poly') return { ...shape, points: drawnIn(shape.points, d) };
  return { ...shape, half: [shape.half[0] - d, shape.half[1] - d] };
}

for (const area of [BRIDGE, CORRIDOR, HATCH, PASSAGE, ENGINE, LOUNGE, GALLEY, QUARTERS, CLOSET, HOLD]) {
  area.shapes = area.shapes.map((shape) => drawnInShape(shape, area === HOLD ? HOLD_CLEAR : area === PASSAGE ? PASSAGE_CLEAR : CLEAR_OF_WALLS));
}

///////////////
// The doorways
///////////////

export const BRIDGE_DOOR = { id: 'bridge-door', between: ['corridor', 'bridge'], at: [0, 0, 6.6], span: [1.4, 2.4], facing: 0 };
export const LOUNGE_DOOR = { id: 'lounge-door', between: ['corridor', 'lounge'], at: [0.8, 0, 2.5], span: [1.2, 2.2], facing: Math.PI / 2 };
export const GALLEY_DOOR = { id: 'galley-door', between: ['corridor', 'galley'], at: [0.8, 0, 5.3], span: [1.0, 2.2], facing: Math.PI / 2 };
export const HATCH_DOOR = { id: 'hatch-door', between: ['corridor', 'hatch'], at: [-1.5, 0, 0.85], span: [1.0, 2.2], facing: Math.PI };
export const PASSAGE_DOOR = { id: 'passage-door', between: ['hatch', 'passage'], at: [0, 0, -3.05], span: [1.2, 2.2], facing: Math.PI };
export const QUARTERS_DOOR = { id: 'quarters-door', between: ['passage', 'quarters'], at: [-1.0, 0, -4.1], span: [0.8, 2.1], facing: -Math.PI / 2 };
export const CLOSET_DOOR = { id: 'closet-door', between: ['passage', 'closet'], at: [1.0, 0, -4.1], span: [0.8, 2.1], facing: Math.PI / 2 };
export const ENGINE_DOOR = { id: 'engine-door', between: ['passage', 'engine'], at: [0, 0, -5.2], span: [1.1, 2.2], facing: Math.PI };
export const COMPANIONWAY = { id: 'companionway', between: ['hatch', 'hold'], at: [0, -1.4, -0.9], span: [1.1, 3.0], facing: Math.PI };

// What each part file builds: its areas and the doorways it gives (each doorway is given once, by
// the file that builds its door). A file's AREAS and DOORWAYS are its line here.
export const OWN = {
  stair: { areas: [], doorways: [] },
  helm: { areas: [], doorways: [] },
  bridge: { areas: [BRIDGE], doorways: [BRIDGE_DOOR] },
  hold: { areas: [HOLD, HATCH], doorways: [COMPANIONWAY, PASSAGE_DOOR] },
  corridor: { areas: [CORRIDOR, PASSAGE, ENGINE], doorways: [HATCH_DOOR, ENGINE_DOOR] },
  lounge: { areas: [LOUNGE, GALLEY, QUARTERS, CLOSET], doorways: [LOUNGE_DOOR, GALLEY_DOOR, QUARTERS_DOOR, CLOSET_DOOR] },
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  stair: 2500,                                      // stair.js: the hold's forward bulkhead, the doors and their button
  helm: 2000,                                       // helm.js: what moves, lights or answers a hand at the helm; bridge.js builds the chair, column and yoke round it
  bridge: 66600,                                    // bridge.js: the rest of the bridge
  hold: 63000,                                      // hold.js: the cargo hold, the companionway and the hatch room
  corridor: 51000,                                  // corridor.js: the hall, the passage and the engine room
  lounge: 97000,                                    // lounge.js: the game room, the galley, the crew quarters and the supply closet
  entry: 1500,                                      // what is built round the hull outside while boarding
  seen: 174000,
};

export const ROOM_PLAN = { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };

// Frame 42's ramp is ground equipment. Its pitch center, rails and deflector all use hull metres.
export const CRADLE = {
  pivot: PIVOT,
  pitch: 50 * Math.PI / 180,
  contact: 0.34,
  radius: 4.56,
  tracks: [-0.76, 0.76],
  deflector: { at: [0, 0.47, -9.35], wide: 3.2, deep: 2.4, tilt: -0.25 },
};

// Reference dimensions for the room builders. The existing walls and their walk joins move
// together when the part that builds them adopts these coordinates.
export const REFIT = {
  bridge: { hallReturn: 5.9, visor: [4.3, 0.6], chair: [0.85, 1.35] },
  hatch: { well: { at: [-1.65, -1.9], r: 0.675 }, portal: { ...PASSAGE_DOOR, span: [1.45, 2.18] }, sleeve: { at: LAYOUT.hatch.airlock, radius: 1, depth: 0.75 } },
  lounge: { recess: { at: [2.62, 0, 2.2], depth: 0.66 }, bench: [1.34, 0.76] },
  engine: { housing: [0.85, 0, -7.0], radius: 0.9 },
  hold: { tray: [0.85, 0.6], ribWeb: [0.45, 0.6] },
  quarters: { ladder: [2.2, 0.29], hammock: [1.8, 0.7, 0.26] },
};

// Seen from the seat in the hull, for the view before anyone is inside.
export const HULL_SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), light: { color: '#FFE4BC', intensity: 1.1 } };
