// The Trident's floor plan: the hull's datum (the after block, the bridge housing and its survey
// dome, the fork, the engines and the gear), the crew hatch with its porch and ladder, where the
// owner stands outside, and every area, doorway, block, seat, ladder and fitting of the inside.
// Every file in this folder reads its measurements from here and none changes them. The areas and
// doorways are written here, each under the file that builds it (AREAS.dome, DOORWAYS.dome, ...);
// that file hands them on as its own AREAS and DOORWAYS, and trident.js puts them together.
//
// The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z the nose, +y up, the hangar deck at y = 0, the ship centred on
// x = 0. +x is port, the pilot's left: the red lamp, the crew hatch and the airlock are on that
// side. A facing is a yaw: 0 looks toward -z (aft), PI toward +z (forward), PI / 2 toward -x
// (starboard), -PI / 2 toward +x (port).
//
// Two decks. The main deck, in the after block: the airlock behind the crew hatch to port, the
// galley to starboard, the survey bay behind them, and the crew quarters aft. Over it, in the bridge
// housing, the dome deck: the helm under the survey dome, reached by the ladder from the bay's
// forward end through a square hatch in the dome deck's floor.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.6;                           // the highest step the feet take: the ladder at a full stride
export const STRIDE = 0.3;                          // past a frame's longest stride (5.5 m/s for 0.05 s): how far each side's floor runs on through the hatch

const PI = Math.PI;
const round = (v) => Math.round(v * 1000) / 1000;

///////////////
// The hull
///////////////

// The decks: the main deck's floor and ceiling in the after block, the dome deck's floor and the
// bridge housing's ceiling over it.
export const DECK = { ground: 0, main: 1.85, dome: 4.35 };
export const CEILING = { main: 4.05, dome: 6.25 };

// The after block: a box `half` either side of the middle, from its belly to its roof, from its
// front bulkhead (where the prongs and the crew hatch are) to its aft face (where the engines are).
// `lining` is the inner face of its side walls, `fore` and `aft` the inner faces of its end
// bulkheads; `bulkhead` is how thick the front one is (the hatch's hollow).
export const BLOCK = { half: 3.4, belly: 1.55, roof: 4.35, front: -2.3, back: -10.9, lining: 3.1, fore: -2.6, aft: -10.6, bulkhead: 0.4 };

// The bridge housing on the block's roof, forward. Its front face slopes back from `foot` on the
// block's roof to `brow` at its roof, and holds the forward windows from `sill` to `head`, angled
// down toward the ground. `half` is its half width outside, `inner` inside.
export const HOUSING = { half: 1.75, inner: 1.55, foot: -2.55, brow: -3.05, back: -7.0, roof: CEILING.dome, sill: 4.8, head: 6.05 };
// The housing's sloping front face: its z at height y.
export const frontAt = (y) => HOUSING.foot + ((y - BLOCK.roof) / (HOUSING.roof - BLOCK.roof)) * (HOUSING.brow - HOUSING.foot);

// The survey dome on the housing's roof: a low faceted drum of `sides` trapezoid windows round one
// round top window of radius `crown`, each pane in a thick bolted frame with its own shutter hinged
// at its top edge, swung open (frames 29, 32, 33). Seen from the seat it is overhead and ahead.
export const DOME = { at: [0, -4.7], r: 1.5, base: CEILING.dome, top: 7.05, crown: 0.42, sides: 6, frame: 0.09 };

// The fork: three prongs out of the front bulkhead at y, the middle one longest, each tipped in
// blue from `tip`; and the yoke bar across them. [x, w, h, root z, end z]; they taper to `taper`
// of their root's width and height.
export const FORK = {
  y: 3.0,
  prongs: [[0, 1.6, 1.5, -2.4, 9.6], [2.5, 1.3, 1.2, -2.4, 6.6], [-2.5, 1.3, 1.2, -2.4, 6.6]],
  taper: [0.25, 0.3],
  tip: 0.8,                                         // the share of each prong's length before its blue tip begins
  yoke: { z: 1.2, w: 5.6, h: 0.3, d: 0.5 },
};
// A prong's half width and its underside at z.
export function prongAt([x, w, h, z0, z1], z) {
  const k = Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
  const half = (w / 2) * (1 - (1 - FORK.taper[0]) * k);
  const tall = h * (1 - (1 - FORK.taper[1]) * k);
  return { x, half, under: FORK.y - tall / 2, over: FORK.y + tall / 2 };
}

// The engines on the aft face, their bells reaching back to `lip`; the lift jets in the belly,
// [x, z]; the attitude thruster quads at the block's four top corners, [x, z].
export const ENGINES = { x: 1.9, y: 2.95, r: 0.75, lip: -12.25 };
export const JETS = [[2.3, -3.6], [-2.3, -3.6], [2.3, -9.6], [-2.3, -9.6]];
export const QUADS = [[3.4, -2.6], [-3.4, -2.6], [3.4, -10.6], [-3.4, -10.6]];

// The landing gear: two main legs splayed out aft of the block's middle, their pads outside the
// body, and the nose leg under the middle prong. Each folds into its well (`well`, a point of the
// hull) behind doors. `pad` is a foot pad's radius: a round shallow dish on a ball joint (frame 20).
export const GEAR = {
  main: { x: 4.3, z: -8.6, top: [3.25, 2.3], well: [2.55, BLOCK.belly, -8.6] },  // top: where the strut meets the block, [x, y]
  nose: { z: 4.6, well: [0, 2.6, 4.0] },
  pad: 0.5,
};

// The belly sensor pod under the front of the block, and the floor port the bay's launch tube
// fires through; the sensor dish on its boom and the whip mast on the block's roof, aft of the
// housing.
export const SENSORS = {
  pod: { at: [0, BLOCK.belly, -3.4], r: 0.42 },
  port: [-1.2, BLOCK.belly, -7.9],
  dish: { at: [2.3, BLOCK.roof, -8.3], r: 0.75 },
  mast: { at: [-2.3, BLOCK.roof, -9.4], tall: 2.2 },
};

// The windows along the block's flanks, where the bay's operator stations and the galley sit: small
// round-cornered panes, each centred at [z, y] on both sides (frame 35).
export const PORTS = { w: 0.42, h: 0.5, corner: 0.12, at: [[-3.6, 3.15], [-5.55, 3.05], [-6.6, 3.05], [-9.9, 3.2]] };

///////////////
// The way in
///////////////

// The crew hatch in the front bulkhead, in the slot between the middle and port prongs: its middle
// across, its half width, its sill (level with the main deck) and its height. It hangs on its
// outboard edge and swings out through `swing` until it lies flat against the port prong.
export const HATCH = { x: 1.32, half: 0.43, sill: DECK.main, high: 1.95, corner: 0.16, swing: PI / 2 };

// The porch: a flat landing that slides out of the bulkhead under the sill, between the prongs.
export const PORCH_DECK = { x: [0.92, 1.72], z: [BLOCK.front, -1.55], y: DECK.main };

// The ladder from the porch's front edge down to the deck: two side rails and round rungs, steep as
// the lander's (frames 17, 18). The feet climb it on an even slope, never by the rung: the engine
// checks a whole frame's stride against CLIMB (up to 0.275 m at 20 frames a second), and a stride
// over a stair this steep takes four risers and is refused. Rung k (1 to risers - 1) is drawn just
// under the slope, so the ladder walked up never has a rung over the head.
export const LADDER = { x: [0.97, 1.67], head: PORCH_DECK.z[1], foot: -0.65, risers: 10 };
LADDER.rise = DECK.main / LADDER.risers;                                // 0.185
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;             // 0.09
// The feet's height at z along the ladder: 0 at its foot, the porch's at its head.
export const ladderY = (z) => Math.min(DECK.main, Math.max(0, ((LADDER.foot - z) / LADDER.tread) * LADDER.rise));
// Where rung k is drawn: [z, y of its top].
export const rungAt = (k) => [round(LADDER.foot - (k + 0.25) * LADDER.tread), round(k * LADDER.rise)];

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the hatch unlatches
// and swings out, the porch slides out under the sill, the ladder swings down from the porch's
// front edge to the deck. The porch and the ladder are walkable from `walk`, which the cabin's
// eased ajar reaches a second after it opens the doors, just as it lets the feet through the hatch
// (its PASS): boarding waits on nothing once they are down.
export const TIMING = {
  latch: [0, 0.1],
  swing: [0.04, 0.32],
  porch: [0.2, 0.45],
  ladder: [0.38, 0.7],
  walk: 0.7,
};

// The doorway is across the hatch, its sill on the bulkhead's outer face, facing out along +z.
// `hollow` is the opening through the bulkhead behind it.
export const THRESHOLD = {
  ship: [HATCH.x, DECK.main, BLOCK.front],
  room: [HATCH.x, DECK.main, BLOCK.front],
  out: 0,
  turn: 0,
  scale: 1,
  half: HATCH.half,
  high: HATCH.high,
  hollow: { wide: HATCH.half * 2, high: HATCH.high, deep: BLOCK.bulkhead - 0.05 },
};
export const MAP = hullMap({ threshold: THRESHOLD });

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
export const LAYOUT = {
  // hatch.js: the airlock behind the crew hatch, its inner hatch aft into the bay, the suits on its
  // outboard wall, the bags overhead and the cargo net across the inner hatch's side.
  airlock: { x: [0.4, BLOCK.lining], z: [BLOCK.fore, -4.7] },
  inner: { x: 1.3, half: 0.4, high: 1.9, z: -4.7 },        // the inner hatch, in the bay's forward bulkhead
  suits: { x: [2.5, BLOCK.lining], z: [-2.9, -4.4] },      // two suits stowed upright on the outboard wall
  // quarters.js: the galley to starboard of the airlock, open to the bay; and the crew quarters aft.
  galley: { x: [-BLOCK.lining, 0.25], z: [BLOCK.fore, -4.7] },
  counter: { x: [-BLOCK.lining, -0.7], z: [BLOCK.fore, -3.2], top: DECK.main + 0.92 },
  stool: [-1.6, -3.7],
  galleyDoor: { x: -1.8, half: 0.5, high: 2.0, z: -4.7 },  // the opening from the bay
  lobby: { x: [-0.75, 0.75], z: [-9.05, BLOCK.aft] },      // the quarters' lobby behind the bay's aft hatch
  booths: [                                                // two booths off the lobby; s is the side (+1 port)
    { s: 1, name: 'SURVEYOR', x: [0.8, 3.0], z: [-9.15, -10.5], door: [-9.25, -9.9] },
    { s: -1, name: 'PILOT', x: [-3.0, -0.8], z: [-9.15, -10.5], door: [-9.25, -9.9] },
  ],
  bunk: { z: [-9.95, -10.5], top: DECK.main + 0.6 },        // the bunk along each booth's aft wall
  // bay.js: the survey bay, from the forward bulkhead to the aft one with its hatch.
  bay: { x: [-BLOCK.lining, BLOCK.lining], z: [-4.7, -9.0] },
  aftHatch: { x: 0, half: 0.4, high: 1.9, z: -9.0 },       // the hatch into the quarters' lobby, in a blue surround
  racks: { face: 2.45, z: [-6.25, -8.75] },                // aluminium racks along both walls, their fronts at x +-face
  stations: [                                              // the operator stations by the windows, each with its seat
    { s: 1, z: -5.55, desk: 2.5 },
    { s: -1, z: -5.55, desk: 2.5 },
  ],
  tube: { at: [-1.2, -7.6], r: 0.3, lean: 0.7 },           // the sensor launch tube on its flanged mount, leaning aft about 40 degrees
  tracks: [1.55, -1.55],                                   // the seat tracks along the floor, x
  well: { x: [-0.45, 0.45], z: [-5.3, -6.2] },             // the square hatch in the dome deck's floor, and the well under it
  ladder: { rungs: -6.2, foot: -5.75, head: -5.15 },       // the ladder's rungs on the well's aft face; a climb sets off at foot, steps out at head
  // dome.js: the dome deck.
  dome: { x: [-HOUSING.inner, HOUSING.inner], z: [HOUSING.brow + 0.1, HOUSING.back + 0.15] },
  seat: [0, -4.1],                                         // the helm chair on its pedestal, facing forward
  table: { z: [-3.05, -3.45], top: 4.9 },                  // the chart table under the forward windows, its top under the sight line to the yoke bar
  consoles: { x: 1.05, z: [-3.3, -4.5], top: 5.15 },       // the side consoles at either hand, x +-
  viewsight: [0, DECK.dome, -3.75],                        // the round floor window between the pilot's feet, looking straight down
  // Each zone's lamps, [x, y, z].
  lamps: {
    airlock: [[1.5, 3.85, -3.6]],
    galley: [[-1.6, 3.85, -3.6]],
    bay: [[0, 3.9, -5.6], [0, 3.9, -7.9]],
    bunks: [[1.9, 3.85, -9.8], [-1.9, 3.85, -9.8]],
    dome: [[0, 6.0, -5.6]],
  },
};

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
// The helm looks out over the fork: all three prongs and the yoke bar lie under the line ahead.
export const HELM = { eye: [0, 5.6, -4.1], look: [0, 4.4, 15.9], stand: [0.65, DECK.dome, -4.95] };
export const STATIONS = LAYOUT.stations.map(({ s, z }) => ({ eye: [s * 2.0, DECK.main + 1.2, z], look: [s * 22, DECK.main + 1.0, z], stand: [s * 1.2, DECK.main, z - 0.4] }));
export const BUNKS = LAYOUT.booths.map(({ s }) => ({ eye: [s * 2.6, LAYOUT.bunk.top + 0.25, -10.22], look: [s * -0.5, DECK.main + 2.4, -10.22], stand: [s * 1.6, DECK.main, -9.55] }));
export const STOOL = { eye: [LAYOUT.stool[0], DECK.main + 1.25, LAYOUT.stool[1]], look: [LAYOUT.stool[0], DECK.main + 0.9, 16], stand: [LAYOUT.stool[0], DECK.main, -4.25] };

///////////////
// The ladder up to the dome
///////////////

// Up from the bay to the dome deck and back down: in to its foot, up through the hatch and out on
// the deck above, the body coming round from the rungs to face forward as it goes. Both ends lie so
// that the eye passes through the hatch and never the slab.
const L = LAYOUT.ladder;
export const CLIMBS = {
  up: { at: [0, DECK.dome, L.head], from: [0, DECK.main, L.foot], facing: PI, pitch: 0, seconds: 2.6, how: 'climb', turn: true },
  down: { at: [0, DECK.main, -5.5], from: [0, DECK.dome, L.foot], facing: 0, pitch: 0, seconds: 2.4, how: 'climb', turn: true },
};

///////////////
// What changes as the ship flies
///////////////

// The values of the plan that change: whether the ship is off its berth (written by trident.js's
// idle), and whether each booth's folding door stands open (written by quarters.js). A booth's
// doorway has no floor in reach while its door is shut.
export const STATE = { afloat: false, booths: [true, true] };

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1, extra = {}) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)], ...extra });

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated or lying eye at [ex, ez]
// in it, as four blocks round the gap: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.02) {
  return [rect(x0, x1, Math.min(z0, z1), ez - g), rect(x0, x1, ez + g, Math.max(z0, z1)), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}

const W = LAYOUT.well;
export const WELL = rect(W.x[0], W.x[1], W.z[1], W.z[0]);

// Every floor edge keeps the eye at least 0.15 m from any drawn face beside it: the walls stand a
// little inside the layout's measures, so the floor stops PAD short of them.
const PAD = 0.28;
const JAMB = 0.17;                                         // and a doorway's floor stops this short of each jamb
const A = LAYOUT.airlock;
const G = LAYOUT.galley;
const B = LAYOUT.bay;
const I = LAYOUT.inner;
const D = LAYOUT.galleyDoor;
const H = LAYOUT.aftHatch;
const O = LAYOUT.lobby;
const C = LAYOUT.dome;
const DOME_FRONT = -4.4;                                    // the dome deck's floor stops here: forward of it the overhead comes down to the eye

// A doorway's strip through its bulkhead, on past both faces so a stride crosses it.
const strip = (x, half, z, extra = {}) => rect(x - half + JAMB, x + half - JAMB, z - 0.45, z + 0.45, extra);

// A booth's doorway: a floor while its door stands open, none in reach while it is shut.
const boothDoor = (booth, i) => {
  const x = booth.s > 0 ? booth.x[0] : booth.x[1];
  return { ...rect(x - 0.4, x + 0.4, booth.door[1] + JAMB, booth.door[0] - JAMB), floor: () => (STATE.booths[i] ? DECK.main : 1e6) };
};

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  hatch: [
    {
      id: 'airlock',
      name: 'Airlock',
      zone: 'airlock',
      budget: 13500,
      lights: 1,
      // Where boarding may set the owner straight down, with the hatch shut: a step in, looking aft
      // through the inner hatch into the bay. The first area's, and nothing may stand on it.
      spawn: { at: [1.32, DECK.main, -3.4], facing: 0 },
      // The deck between the suits and the galley wall; the strip through the crew hatch, walked
      // only while it is open, on past the sill by a stride so the longest step out crosses it.
      shapes: [
        { ...rect(A.x[0] + PAD, LAYOUT.suits.x[0] - PAD, A.z[1] + 0.4, A.z[0] - PAD), y: DECK.main },
        { ...rect(HATCH.x - HATCH.half + JAMB, HATCH.x + 0.255, A.z[0] - 0.5, BLOCK.front + STRIDE), y: DECK.main, door: true },
      ],
      blocks: [],
      anchors: {
        hatch: { at: [HATCH.x, DECK.main, -2.9], facing: PI },
        suits: { at: [1.7, DECK.main, -3.65], facing: -PI / 2 },
      },
    },
  ],
  bay: [
    {
      id: 'bay',
      name: 'Survey bay',
      zone: 'bay',
      budget: 29500,
      lights: 3,
      spawn: { at: [0.9, DECK.main, -7.0], facing: 0 },
      // The bay's floor between the racks and the stations, the strip through the inner hatch from
      // the airlock, and the one through the aft hatch to the quarters.
      shapes: [
        { ...rect(-LAYOUT.racks.face + PAD, LAYOUT.racks.face - PAD, B.z[1] + 0.33, B.z[0] - PAD), y: DECK.main },
        { ...strip(I.x, I.half, I.z), y: DECK.main },
        { ...strip(H.x, H.half, H.z), y: DECK.main },
      ],
      blocks: [
        ...STATIONS.flatMap(({ eye }, i) => {                                                    // the station seats and desks, the whole chair to its legs on the track, round each seated eye
          const s = LAYOUT.stations[i].s;
          const z = LAYOUT.stations[i].z;
          return pierced(Math.min(s * 1.45, s * 2.5), Math.max(s * 1.45, s * 2.5), z - 0.45, z + 0.45, [eye[0], eye[2]]);
        }),
        { at: LAYOUT.tube.at, r: LAYOUT.tube.r + 0.3 },                                         // the launch tube
        { at: [LAYOUT.tube.at[0], LAYOUT.tube.at[1] - 0.6], r: 0.45 },                          // and the length it leans out aft over, with its handle
        rect(W.x[0] - 0.4, W.x[1] + 0.4, L.rungs - 0.16, L.rungs + 0.26),                     // the ladder's rungs and rails
      ],
      anchors: {
        ladder: { at: [0, DECK.main, L.foot], facing: 0 },
        tube: { at: [-0.6, DECK.main, -7.6], facing: PI / 2 },
        racks: { at: [1.2, DECK.main, -7.5], facing: -PI / 2 },
      },
    },
  ],
  quarters: [
    {
      id: 'galley',
      name: 'Galley',
      zone: 'galley',
      budget: 8500,
      lights: 1,
      spawn: { at: [-1.6, DECK.main, -4.2], facing: PI },
      shapes: [
        { ...rect(G.x[0] + PAD, G.x[1] - PAD, G.z[1] + PAD, G.z[0] - PAD), y: DECK.main },
        { ...strip(D.x, D.half, D.z), y: DECK.main },
      ],
      blocks: [
        rect(LAYOUT.counter.x[0], LAYOUT.counter.x[1] + 0.18, LAYOUT.counter.z[1] - 0.12, G.z[0]),  // the counter, an eye's reach from its front
        ...pierced(STOOL.eye[0] - 0.24, STOOL.eye[0] + 0.24, LAYOUT.stool[1] - 0.24, LAYOUT.stool[1] + 0.24, [STOOL.eye[0], STOOL.eye[2]]),
      ],
      anchors: { counter: { at: [-1.6, DECK.main, -4.2], facing: PI } },
    },
    {
      id: 'bunks',
      name: 'Crew quarters',
      zone: 'bunks',
      budget: 12600,
      lights: 2,
      spawn: { at: [0, DECK.main, -9.6], facing: 0 },
      // The lobby, both booths' standing room in front of their bunks, and their doorways.
      shapes: [
        { ...rect(O.x[0] + PAD, O.x[1] - PAD, O.z[1] + PAD, O.z[0] - PAD), y: DECK.main },
        ...LAYOUT.booths.map((b) => ({ ...rect(b.x[0] + PAD, b.x[1] - PAD, b.z[1] + PAD, b.z[0] - PAD), y: DECK.main })),
        ...LAYOUT.booths.map(boothDoor),
        ...BUNKS.map(({ eye }) => ({ ...rect(eye[0] - 0.1, eye[0] + 0.1, eye[2] - 0.1, eye[2] + 0.1), y: DECK.main })),  // under each lain eye, closed in by the bunk's blocks
      ],
      // Each bunk, round where it is lain on.
      blocks: LAYOUT.booths.flatMap((b, i) => pierced(b.x[0], b.x[1], LAYOUT.bunk.z[0] + 0.1, b.z[1], [BUNKS[i].eye[0], BUNKS[i].eye[2]])),
      anchors: {
        lobby: { at: [0, DECK.main, -9.6], facing: 0 },
        surveyor: { at: BUNKS[0].stand, facing: -PI / 2 },
        pilot: { at: BUNKS[1].stand, facing: PI / 2 },
      },
    },
  ],
  dome: [
    {
      id: 'dome',
      name: 'Survey dome',
      zone: 'dome',
      budget: 83000,
      lights: 2,
      spawn: { at: HELM.stand, facing: PI },
      shapes: [
        { ...rect(C.x[0] + PAD, C.x[1] - PAD, C.z[1] + PAD, DOME_FRONT), y: DECK.dome, holes: [WELL] },
        { ...rect(HELM.eye[0] - 0.1, HELM.eye[0] + 0.1, HELM.eye[2] - 0.1, HELM.eye[2] + 0.1), y: DECK.dome },  // under the seated eye, closed in by the chair's blocks
      ],
      blocks: [
        rect(-0.7, 0.7, LAYOUT.table.z[1] - 0.15, C.z[0]),                                                  // the chart table, an eye's reach from its near edge
        ...[-1, 1].map((s) => rect(s * LAYOUT.consoles.x, s * HOUSING.inner, LAYOUT.consoles.z[1] - 0.18, LAYOUT.consoles.z[0])),  // the side consoles, an eye's reach from their aft plinth
        ...pierced(-0.36, 0.36, HELM.eye[2] - 0.6, HELM.eye[2] + 0.36, [HELM.eye[0], HELM.eye[2]]),         // the helm chair round the seated eye, its back an eye's reach clear
        rect(W.x[0] - 0.12, W.x[0], W.z[1] - 0.12, W.z[0]),                                                // the hatch's guard rails: port, starboard and aft;
        rect(W.x[1], W.x[1] + 0.12, W.z[1] - 0.12, W.z[0]),                                                // its forward side is open, where the climb steps out
        rect(W.x[0] - 0.12, W.x[1] + 0.12, W.z[1] - 0.12, W.z[1]),
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        hatch: { at: [0, DECK.dome, L.head], facing: 0 },
        dome: { at: [0, DECK.dome, -4.7], facing: PI },
      },
    },
  ],
};

// The doorways, each in its bulkhead with its middle at mid height, there so that a zone is drawn
// when it is looked at through the opening from the next; the well's across its hatch in the slab.
export const DOORWAYS = {
  hatch: [{ id: 'inner', between: ['airlock', 'bay'], at: [I.x, DECK.main + 1, I.z], span: [I.half * 2, I.high], facing: 0 }],
  bay: [{ id: 'aft', between: ['bay', 'bunks'], at: [H.x, DECK.main + 1, H.z], span: [H.half * 2, H.high], facing: 0 }],
  quarters: [{ id: 'galley', between: ['galley', 'bay'], at: [D.x, DECK.main + 1, D.z], span: [D.half * 2, D.high], facing: 0 }],
  dome: [{ id: 'well', between: ['bay', 'dome'], at: [0, DECK.dome - 0.15, (W.z[0] + W.z[1]) / 2], span: [0.9, 1.2], facing: 0 }],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; the porch and the ladder once they are down; none under the
// after block, whose belly is lower than the eye. The gear's pads stand in the way; the prongs are
// walked under. The ladder's ground is never deck, down, moving or stowed: the owner walking on as
// boarding sets them down waits at its foot. Were it deck they would be under the porch when the
// ladder came down, its slope out of their step's reach, and could go neither on nor back.
const underLadder = (x, z) => x >= LADDER.x[0] && x <= LADDER.x[1] && z > LADDER.head && z <= LADDER.foot;
const onLadder = (x) => x >= LADDER.x[0] + 0.05 && x <= LADDER.x[1] - 0.05;
const onPorch = (x, z) => x >= PORCH_DECK.x[0] && x <= PORCH_DECK.x[1] && z >= PORCH_DECK.z[0] && z <= PORCH_DECK.z[1];
const throughHatch = (x, z) => Math.abs(x - HATCH.x) <= HATCH.half - 0.06 && z < BLOCK.front && z >= BLOCK.front - STRIDE;
const BODY = { x: BLOCK.half + 0.15, z: [BLOCK.back - 0.15, BLOCK.front + 0.15] };
const underBody = (x, z) => Math.abs(x) <= BODY.x && z >= BODY.z[0] && z <= BODY.z[1];

// Boarding is one move and asks nothing. It brings the owner straight up the slot between the
// middle and port prongs to 4 m before the hatch, near enough and square enough to it that the
// cabin opens it unasked (under its 4.2 m), looking along the way in and not up at the hull. The
// ladder is down by the time a walk on from there reaches it or a moment after, and W held the
// whole way boards. It gives no hint: nothing is put up on the way in, and nothing is asked.
// `look` is level with the sill, as the feet's pitch is carried through the hatch into the airlock.
// `away` is just past the fork and the block's corners: beyond it the owner is simply on the deck
// again, and F boards what they look at. `exit` is where getting out sets the owner down under a
// cabin that takes it (boarding then is straight in at the airlock's spawn): just off the port
// prong's tip in the slot's line, where no prong fills the view whichever way they face.
export const PORCH = {
  stand: [HATCH.x, EYE, 1.7],
  look: [HATCH.x, DECK.main, BLOCK.front],
  floor(x, z, open = 0) {
    if (underLadder(x, z)) return open >= TIMING.walk && onLadder(x) ? ladderY(z) : null;
    if (onPorch(x, z) || throughHatch(x, z)) return open >= TIMING.walk ? DECK.main : null;
    if (underBody(x, z)) return null;
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, (BODY.z[0] + BODY.z[1]) / 2], half: [BODY.x, (BODY.z[1] - BODY.z[0]) / 2], high: 1 },    // the after block, its belly under the eye
    ...[-1, 1].map((s) => ({ at: [s * GEAR.main.x, GEAR.main.z], r: GEAR.pad + 0.15, high: 1 })),                  // the main gear's pads
    { at: [0, GEAR.nose.z], r: GEAR.pad + 0.1, high: 1 },                                                         // the nose gear's pad
    ...LADDER.x.map((x) => ({ kind: 'rect', at: [x, (LADDER.head + LADDER.foot) / 2], half: [0.03, (LADDER.foot - LADDER.head) / 2 + 0.03], high: 1 })),  // the ladder's rails, deck feet only
  ],
  via: [[HATCH.x, EYE, 6.4]],
  away: 12,
  exit: [HATCH.x, EYE, 8.4],
};

///////////////
// Flight
///////////////

// The camera the bay's screens and the chart table show: in the belly sensor pod, looking ahead and
// down past the fork; in orbit, straight down at the ground being surveyed.
export const SCREEN = {
  at: [0, 1.25, -3.0],
  look: [0, -8, 30],
  fov: 58,
  orbit: { at: [0, 1.25, -3.0], look: [0, -60, 8], fov: 50 },
};

// The chart table, which shows the sessions; walking further than `reach` from it puts the list away.
export const MONITOR = [0, LAYOUT.table.top, -3.25];

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  hatch: 13800,    // the airlock and its inner hatch
  bay: 29500,      // the survey bay, its aft hatch and the ladder up to the slab
  quarters: 21100, // the galley (8,500) and the crew quarters (12,600)
  dome: 83000,     // the dome deck: the helm, the panels, the dome, the floor hatch and the ladder's head
  entry: 2000,     // what is built round the hull outside while boarding
  seen: 147000,
};
