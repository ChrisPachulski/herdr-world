// The Rocinante's floor plan: how its rooms line up with its hull, where the owner stands outside,
// the doorway of the crew airlock, and every area, hatchway, block, seat, ladder and fitting of the
// inside. Every file in this folder reads its measurements from here and none changes them. The
// areas and hatchways are written here, each under the file that builds it (AREAS.lower,
// DOORWAYS.lower, ...); that file hands them on as its own AREAS and DOORWAYS, and rocinante.js puts
// them together.
//
// The room's coordinates: metres, the airlock deck's floor at y = 0, the ship's long axis at x = 0
// and z = 0, the dorsal face (the cockpit windows) toward +z, the keel toward -z, starboard toward
// +x, as the hull has them. The hull is built at about 0.43 of true size and the rooms at GROW
// times the hull, so a point of the hull is a point of the room once it is moved so ORIGIN (on the
// ship's axis at the airlock's sill) is at the room's origin and grown by GROW (toRoom and toShip).
//
// A facing is a yaw: 0 looks toward -z (the keel), PI toward +z (the dorsal face), -PI / 2 toward
// +x (starboard).
//
// The ship is a tower: its decks are stacked from the drive up to the nose, each 3.5 m over the one
// below, and joined by the ladder in the keel spine, which climbs through a hatch in every deck,
// and by the crew lift beside it. Bottom to top: the airlock deck (the airlock and the suit
// lockers), the galley, the crew deck, the medical bay, ops, and the cockpit in the nose. The
// machine shop, engineering and the reactor lie under the airlock deck and are not built.
import { hullMap } from '../../floorplan.js';
import { SILL, DOOR, GANTRY, stairY, SEAT, WINDOWS, section, onSlope } from './hull.js';

export const GROW = 1.5;                            // room metres to one hull metre
export const ORIGIN = [0, SILL[1], 0];              // the point of the hull that is the room's origin

const PI = Math.PI;

///////////////
// Heights
///////////////

// Each deck's floor, bottom to top, and the order they are climbed in.
export const DECKS = { airlock: 0, galley: 3.5, cabins: 7.0, medbay: 10.5, ops: 14.0, cockpit: 17.5 };
export const ORDER = ['airlock', 'galley', 'cabins', 'medbay', 'ops', 'cockpit'];
export const NAMES = { airlock: 'the airlock deck', galley: 'the galley', cabins: 'the crew deck', medbay: 'the medical bay', ops: 'ops', cockpit: 'the cockpit' };
export const HEADROOM = 3.0;                        // floor to ceiling on every deck; the deck slab under the next is 0.5
export const CEILING = { cockpit: 21.0, airlockChamber: 3.25 };  // the flight deck's flat ceiling, and the airlock chamber's, raised over its doorway
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take
export const OFF = 0.28;                            // how far a floor stops short of a wall across it, so the eye keeps clear of it
export const CLEAR = 0.3;                           // how far a deck's floor stops short of the hull's lining

///////////////
// The doorway, and how the room lines up with the hull
///////////////

// The doorway is the outer airlock door in the port flank. It faces out to port (`out`, a bearing
// in the hull). `half` and `high` are the opening's half width and height in hull metres; `hollow`
// the space behind it that shows the airlock from outside. `storey`: the galley and every deck over
// it run on over the doorway, and none of them is the way out.
export const THRESHOLD = {
  ship: SILL,
  room: [(SILL[0] - ORIGIN[0]) * GROW, 0, 0],
  out: -PI / 2,
  turn: 0,
  scale: GROW,
  half: DOOR.half,
  high: DOOR.y1 - DOOR.y0,
  hollow: { wide: 1.3, high: 2.15, deep: 1.15 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// The inside of the hull at room height y, `inset` hull metres in from its skin, in room metres:
// its half beam, its dorsal and ventral faces and its chamfer.
export function wall(y, inset = 0.12) {
  const s = section(toShip([0, y, 0])[1]);
  return { hw: (s.hw - inset) * GROW, zf: (s.zf - inset) * GROW, zb: (s.zb + inset) * GROW, c: s.c * GROW };
}

// How far a floor at height y may reach: the nearer of the wall just over the floor and the wall
// at the eye, so where the hull leans in over a deck (the shoulder, the cockpit's slope) the eye is
// kept off it too.
export function reach(y) {
  const [a, b] = [wall(y + 0.3), wall(y + EYE + 0.1)];
  return { hw: Math.min(a.hw, b.hw), zf: Math.min(a.zf, b.zf), zb: Math.max(a.zb, b.zb), c: Math.max(a.c, b.c) };
}

// The corners [x, z] of an octagon `w`, going round.
export function octagon({ hw, zf, zb, c }, grow = 0) {
  const [w, f, b] = [hw + grow, zf + grow, zb - grow];
  return [[w - c, f], [w, f - c], [w, b + c], [w - c, b], [-w + c, b], [-w, b + c], [-w, f - c], [-w + c, f]];
}

// A polygon cut to the side of x = `from` toward +x.
export function clipFrom(points, from) {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const [ina, inb] = [a[0] >= from, b[0] >= from];
    if (ina) out.push(a);
    if (ina !== inb) {
      const k = (from - a[0]) / (b[0] - a[0]);
      out.push([from, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return out;
}

const round = (v) => Math.round(v * 1000) / 1000;

// A deck's floor at height y, `clear` off the lining, as a poly; with `from`, only the part of it
// to starboard of x = from.
export function deckOutline(y, clear = CLEAR, from = null) {
  const points = octagon(reach(y), -clear);
  return (from === null ? points : clipFrom(points, from)).map(([x, z]) => [round(x), round(z)]);
}

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
export const LAYOUT = {
  // spine.js: the keel spine on every deck.
  well: { x: [-0.6, 0.4], z: [-2.4, -0.9] },                 // the ladder well, cut in every floor from the galley up
  ladder: { x: -0.1, rungs: -2.38, foot: -1.95, head: -0.55 },  // the rungs on its keel face, where a climb sets off from and steps out
  lift: { x: [0.6, 1.7], z: [-2.4, -1.3], door: 1.15, landing: -0.7, top: 'ops' },  // the crew lift's shaft, its door's middle, where it sets the owner down
  // hatch.js: the airlock chamber and its doors.
  chamber: { x: [-3.94, -2.3], half: 0.95 },                 // the chamber between the outer door and the bulkhead at x = -2.3
  inner: { x: -2.3, half: 0.7, high: 2.4 },                  // the inner door pair in that bulkhead
  cycle: [-2.25, 1.4, 1.85],                                 // the cycle panel on the bulkhead's inner face, past where the open doors' leaves stand
  gauge: [-2.81, 1.75, -0.885],                              // the pressure gauge on the chamber's keel-side wall, facing across it
  // lower.js: the locker room.
  lockers: { x: [-1.6, 2.4], z: 2.9, names: ['HOLDEN', 'NAGATA', 'KAMAL', 'BURTON'] },  // four vac-suit lockers on the dorsal wall, 0.9 x 2.1 each
  gunLocker: { x: 3.85, z: [-0.4, 1.2] },                    // on the starboard wall
  floorHatch: [2.4, 0, -1.9],                                // the sealed hatch down to the machine shop and engineering
  // mid.js: the galley.
  table: { at: [-0.3, 1.35], half: [1.0, 0.4], top: 0.75, benches: [0.75, 1.95] },  // bolted down, a bench along each long side
  counter: { x: [-3.9, -3.3], z: [-1.2, 1.8], top: 0.95 },   // along the port wall
  coffee: [-3.55, 4.45, 0.4],                                // the coffee machine on the counter
  // mid.js: the crew deck.
  hall: { z: [-1.1, 0.2] },                                  // the hall across the deck, between the cabin fronts
  holden: { x: [-3.2, -0.1], z: [0.2, 2.6], door: [-2.2, -0.9] },  // Holden and Naomi's cabin, walk-in, its door open
  kamal: { x: [-0.1, 3.2], z: [0.2, 2.6], door: [0.6, 1.5] },      // look in only
  burton: { x: [-3.2, -0.6], z: [-2.6, -1.1], door: [-2.3, -1.4] },
  head: { x: [1.85, 3.2], z: [-2.6, -1.1], door: [2.1, 2.9] },
  bunk: { x: [-3.15, -2.35], z: [0.7, 2.5] },                // Holden's crash-couch bunk along the hull wall
  // mid.js: the medical bay.
  autodoc: { at: [-0.4, 1.8], half: [1.05, 0.4], top: 0.85, display: [-0.4, 12.3, 2.5] },  // the autodoc bed against the dorsal wall, along x
  medBed: { at: [-2.6, 0.0], half: [0.4, 1.0] },             // the second bed along the port wall
  cabinets: { x: [2.75, 3.25], z: [-0.8, 1.6] },             // drawers and the drug dispensers, starboard
  // cockpit.js: ops. Each of its crew at a station of their own round the deck, the plot in the
  // middle of it, where they gather.
  console: { x: [-2.2, 2.2], z: [2.0, 2.6] },                // the command console along the dorsal wall
  plot: [0, 14.95, 0.2],                                     // the plot table's screen, 1.3 x 0.7, leaning toward the ladder
  plotTable: { x: [-0.72, 0.72], z: [-0.22, 0.62] },         // the plot table
  couches: [                                                 // Holden's at the console, Naomi's at the port wall, the gunner's at the PDC panel
    { id: 'command', at: [0, 1.35], turn: 0 },
    { id: 'station', at: [-2.05, 0.3], turn: -PI / 2 },
    { id: 'tactical', at: [2.05, 0.2], turn: PI / 2 },
  ],
  opsStation: { x: [-3.25, -2.85], z: [-0.35, 0.95] },       // Naomi's desk on the port wall, before her couch
  gunDesk: { x: [2.85, 3.25], z: [-0.45, 0.85] },            // the gunner's desk under the PDC panel
  pdcPanel: [2.95, 15.4, 0.2],                               // the PDC status panel on the starboard wall, 1.0 x 0.65
  // helm.js and cockpit.js: the cockpit.
  pilot: { at: [0, 0.15], half: [0.42, 0.7], recline: 0.61 },  // Alex's crash couch, leaning back 35 degrees
  dash: { x: [-1.35, 1.35], z: [1.05, 2.6] },                // the dash under the display wall: a centre console and a pod either side
  copilot: { at: [0.95, -1.42], plinth: 0.55, turn: -0.12 },  // the co-pilot's couch, behind Alex's and above it on its plinth
  lamps: {},                                                 // each deck's lamps, [x, z] under the ceiling, or [x, z, height] for a warm spill low down
  gratings: {},                                              // each deck's grating, [x0, x1, z0, z1]
};

// Each deck's lamps, let into the ceiling between its beams over where its crew are: the airlock's
// first over the chamber; the galley's over the counter, the table and the hall; the crew deck's
// over the hall and in two cabins; the medical bay's over the autodoc, the second bed and the
// cabinets; ops' over the plot and each station, with the consoles' warm spill; the cockpit's over
// and behind the couches, with the dash's.
LAYOUT.lamps = {
  airlock: [[-3.1, 0], [0.4, 1.3], [2.4, -0.2], [-0.9, -0.3]],
  galley: [[-2.0, 0.4], [-0.3, 1.3], [1.6, 0.9], [0.9, -0.6]],
  cabins: [[0.9, -0.45], [-1.6, -0.45], [-1.65, 1.45], [1.65, 1.45]],
  medbay: [[-0.4, 1.3], [-2.0, 0.0], [2.0, 0.4], [0.5, -0.5]],
  ops: [[0, 0.2], [-2.0, 0.3], [2.0, 0.2], [0, 1.9, 1.05]],
  cockpit: [[0, -0.9], [-1.5, 0.2], [1.6, -0.5], [0, 1.3, 0.95]],
};
// A grating apron at the head of every ladder, and through the airlock chamber.
for (const deck of ORDER) LAYOUT.gratings[deck] = deck === 'airlock' ? [[-3.75, -2.45, -0.55, 0.55]] : [[-0.62, 0.42, -0.79, -0.25]];

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
export const HELM = { eye: toRoom(SEAT.eye), look: toRoom(SEAT.look), stand: [-0.1, DECKS.cockpit, -0.62] };
export const COPILOT = { eye: [0.9, DECKS.cockpit + 2.08, -1.8], look: [0.4, DECKS.cockpit + 3.0, 18.0], stand: [-0.1, DECKS.cockpit, -0.62] };
export const COMMAND = { eye: [0, DECKS.ops + 1.5, 0.95], look: [0, DECKS.ops + 1.2, 12], stand: [0.95, DECKS.ops, 1.3] };
export const STATION = { eye: [-1.72, DECKS.ops + 1.5, 0.3], look: [-12, DECKS.ops + 1.2, 0.3], stand: [-1.1, DECKS.ops, -0.5] };
export const TABLE = { eye: [-0.3, DECKS.galley + 1.15, 0.75], look: [-0.3, DECKS.galley + 0.9, 10] };
export const BUNK = { eye: [-2.45, DECKS.cabins + 0.9, 1.6], look: [2.0, DECKS.cabins + 1.6, 1.6] };
export const MEDBED = { eye: [-0.9, DECKS.medbay + 1.35, 1.8], look: [3, DECKS.medbay + 2.7, 1.8] };

///////////////
// Ladders and the lift
///////////////

// The ladder up from deck y0 to deck y1: in to the foot of the rungs, up through the hatch and out
// onto the deck above; and down the same way. Its head and foot are both well inside the hatch, so
// the eye passes through the opening and never the deck. Both are climbed facing the rungs, the
// way the owner faced them to take hold, and leave them facing the keel. The lift: a short dip to
// the deck at y.
const { ladder: L, lift: F } = LAYOUT;
export const LADDER = (y0, y1) => ({
  up: { at: [L.x, y1, L.head], from: [L.x, y0, L.foot], facing: 0, pitch: 0, seconds: 2.6, how: 'climb' },
  down: { at: [L.x, y0, L.head], from: [L.x, y1, L.foot], facing: 0, pitch: 0, seconds: 2.4, how: 'climb' },
});
export const LIFT = (y) => ({ at: [F.door, y, F.landing], facing: PI, seconds: 1.4, how: 'dip' });

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)] });

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the gap: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.06) {
  return [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}

// What stands on every deck from the airlock to ops: the lift shaft in the keel, with its door frame
// and call panel standing proud of it; the rungs on the well's keel face; and on every deck over the
// airlock, the well's guard rails either side of it and the ladder's rails behind it. Each block
// reaches far enough past what it stands for that the eye stays clear of it.
const WELL = rect(LAYOUT.well.x[0], LAYOUT.well.x[1], LAYOUT.well.z[0], LAYOUT.well.z[1]);
const SHAFT = rect(F.x[0] - 0.33, F.x[1] + 0.25, F.z[0] - 0.5, F.z[1] + 0.3);
const RUNGS = rect(LAYOUT.well.x[0] - 0.25, LAYOUT.well.x[1] + 0.25, -3.0, L.rungs + 0.23);
const GUARD = rect(LAYOUT.well.x[0] - 0.25, LAYOUT.well.x[1] + 0.25, -3.0, LAYOUT.well.z[1] + 0.03);

// A deck's floor across the hull, the well cut from it unless it is the ladder's foot.
const deckFloor = (deck, holes = []) => ({ kind: 'poly', points: deckOutline(DECKS[deck]), y: DECKS[deck], holes: deck === 'airlock' ? holes : [WELL, ...holes] });

const C = LAYOUT.chamber;
const T = LAYOUT.table;
const A = LAYOUT.autodoc;
const P = LAYOUT.pilot;
const CO = LAYOUT.copilot;
const PT = LAYOUT.plotTable;
const { holden: HO, kamal: KA, burton: BU, head: HD } = LAYOUT;

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  lower: [
    {
      id: 'airlock',
      name: 'The airlock and the suit lockers',
      zone: 'airlock',
      budget: 14000,
      lights: 4,
      spawn: { at: [-1.6, DECKS.airlock, 0], facing: -PI / 2 },
      shapes: [
        // The chamber, the strip in the outer doorway walked only while the doors are open, the
        // strip through the inner doors the same, and the locker room aft of the bulkhead.
        { ...rect(C.x[0], -2.55, -(C.half - CLEAR), C.half - CLEAR), y: 0 },
        { ...rect(THRESHOLD.room[0] - 0.005, C.x[0], -0.5, 0.5), y: 0, door: true },
        { ...rect(-2.6, -1.95, -0.45, 0.45), y: 0, door: true },
        { kind: 'poly', points: deckOutline(DECKS.airlock, CLEAR, -1.98), y: 0 },
      ],
      blocks: [
        SHAFT,
        RUNGS,
        rect(-2.1, LAYOUT.lockers.x[1] + 0.35, 2.1, 3.1),                                                   // the suit lockers, their frames and the boot rack under them
        rect(LAYOUT.gunLocker.x - 0.7, 4.2, LAYOUT.gunLocker.z[0] - 0.2, LAYOUT.gunLocker.z[1] + 0.2),      // the gun locker
        rect(-2.2, -1.05, -3.0, -2.35),                                                                     // the panel box on the keel wall by the bulkhead
      ],
      anchors: {
        door: { at: [-3.0, 0, 0], facing: PI / 2 },
        lockers: { at: [0.4, 0, 1.4], facing: PI },
        lift: { at: [F.door, 0, -0.75], facing: 0 },
        ladder: { at: [L.x, 0, -0.6], facing: 0 },
      },
    },
  ],
  mid: [
    {
      id: 'galley',
      name: 'The galley',
      zone: 'galley',
      budget: 15000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.galley, -0.4], facing: PI },
      shapes: [deckFloor('galley')],
      blocks: [
        SHAFT,
        GUARD,
        ...pierced(T.at[0] - T.half[0] - 0.05, T.at[0] + T.half[0] + 0.05, T.benches[0] - 0.2, T.benches[1] + 0.2, [TABLE.eye[0], TABLE.eye[2]]),  // the table and its benches, round where the bench is sat on
        rect(LAYOUT.counter.x[0] - 0.2, LAYOUT.counter.x[1] + 0.05, LAYOUT.counter.z[0] - 0.25, LAYOUT.counter.z[1] + 0.25),                       // the counter and the wall cabinets over it
      ],
      anchors: {
        coffee: { at: [-2.7, DECKS.galley, 0.4], facing: PI / 2 },
        table: { at: [-0.3, DECKS.galley, 0.25], facing: PI },
      },
    },
    {
      id: 'cabins',
      name: 'The crew deck',
      zone: 'cabins',
      budget: 14000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.cabins, -0.5], facing: PI },
      // The hall across the deck and Holden's cabin through its open door; the other cabins and the
      // head are cut out of the floor, looked into and not walked into.
      shapes: [deckFloor('cabins', [
        rect(KA.x[0] - OFF, 3.6, HO.z[0] - OFF, 3.2),
        rect(-3.6, BU.x[1] + OFF, -3.2, BU.z[1] + OFF),
        rect(HD.x[0] - OFF, 3.6, -3.2, HD.z[1] + OFF),
      ])],
      blocks: [
        SHAFT,
        GUARD,
        rect(-3.6, HO.door[0] + OFF, HO.z[0] - OFF, HO.z[0] + OFF),                                                                              // Holden's cabin's front wall, either side of its door
        rect(HO.door[1] - OFF, HO.x[1] + OFF, HO.z[0] - OFF, HO.z[0] + OFF),
        ...pierced(LAYOUT.bunk.x[0] - 0.1, LAYOUT.bunk.x[1] + 0.1, LAYOUT.bunk.z[0] - 0.3, LAYOUT.bunk.z[1] + 0.2, [BUNK.eye[0], BUNK.eye[2]]),  // the bunk, round where it is lain on
        rect(-0.95, HO.x[1] + OFF, 2.05, 3.2),                                                                                                   // the cabin's locker and desk screen at its dorsal end
      ],
      anchors: {
        holden: { at: [-1.55, DECKS.cabins, 1.1], facing: PI },
        kamal: { at: [1.05, DECKS.cabins, -0.4], facing: PI },
        burton: { at: [-1.85, DECKS.cabins, -0.6], facing: 0 },
      },
    },
    {
      id: 'medbay',
      name: 'The medical bay',
      zone: 'medbay',
      budget: 15000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.medbay, -0.5], facing: PI },
      shapes: [deckFloor('medbay')],
      blocks: [
        SHAFT,
        GUARD,
        ...pierced(A.at[0] - A.half[0] - 0.2, A.at[0] + A.half[0] + 0.2, A.at[1] - A.half[1] - 0.2, 3.2, [MEDBED.eye[0], MEDBED.eye[2]]),                                        // the autodoc bed and its canopy's rail, round where it is lain on
        rect(LAYOUT.medBed.at[0] + LAYOUT.medBed.half[0] + 0.15, -3.6, LAYOUT.medBed.at[1] - LAYOUT.medBed.half[1] - 0.15, LAYOUT.medBed.at[1] + LAYOUT.medBed.half[1] + 0.15),  // the second bed, from its open side out to the hull
        rect(LAYOUT.cabinets.x[0] - 0.2, 3.6, LAYOUT.cabinets.z[0] - 0.2, LAYOUT.cabinets.z[1] + 0.2),
      ],
      anchors: { autodoc: { at: [-0.4, DECKS.medbay, 0.9], facing: PI } },
    },
  ],
  cockpit: [
    {
      id: 'ops',
      name: 'Ops',
      zone: 'ops',
      budget: 22000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.ops, -0.5], facing: PI },
      shapes: [deckFloor('ops')],
      // Each couch is its own block, so the way between them is open: from the ladder's head round
      // either side of the plot table to the console, and to each station.
      blocks: [
        SHAFT,
        GUARD,
        rect(LAYOUT.console.x[0] - 0.1, LAYOUT.console.x[1] + 0.1, LAYOUT.console.z[0] - 0.2, 3.2),        // the console and its ends
        rect(PT.x[0] - 0.12, PT.x[1] + 0.12, PT.z[0] - 0.12, PT.z[1] + 0.12),                             // the plot table
        ...pierced(-0.7, 0.7, 0.6, 1.95, [COMMAND.eye[0], COMMAND.eye[2]]),                                // Holden's couch and its arm screens, round where it is sat in
        ...pierced(-3.6, -1.2, -0.45, 1.05, [STATION.eye[0], STATION.eye[2]]),                            // Naomi's couch, its arm screens and her desk, round where it is sat in
        rect(1.2, 3.6, -0.6, 1.0),                                                                         // the gunner's couch, its desk and the PDC panel over it
      ],
      anchors: {
        plot: { at: [L.x, DECKS.ops, -0.55], facing: PI },
        pdc: { at: [1.3, DECKS.ops, -0.7], facing: -PI / 2 },
        station: { at: STATION.stand, facing: PI / 2 },
        command: { at: COMMAND.stand, facing: PI },
      },
    },
    {
      id: 'cockpit',
      name: 'The cockpit',
      zone: 'cockpit',
      budget: 24000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.cockpit, -0.62], facing: PI },
      // The deck, and the top of the co-pilot's plinth, a step too high to climb, that the co-pilot's
      // couch stands on.
      shapes: [deckFloor('cockpit'), { ...rect(CO.at[0] - 0.45, CO.at[0] + 0.45, CO.at[1] - 0.55, CO.at[1] + 0.55), y: DECKS.cockpit + CO.plinth }],
      blocks: [
        GUARD,
        ...pierced(P.at[0] - P.half[0] - 0.43, P.at[0] + P.half[0] + 0.43, -0.45, 1.05, [HELM.eye[0], HELM.eye[2]]),  // Alex's couch and its two sticks, round where it is sat in
        ...[1, -1].map((side) => rect(side * 0.14, side * 0.38, -0.7, -0.4)),                                         // the couch back's two sides, leaning back over the deck behind it
        rect(-1.3, 1.3, 0.45, 1.05),                                                                                  // the wing displays on their arms either side of the couch
        rect(LAYOUT.dash.x[0] - 0.55, LAYOUT.dash.x[1] + 0.55, LAYOUT.dash.z[0] - 0.1, 3.2),                          // the dash and its kick plate
        ...pierced(CO.at[0] - 0.75, 3.0, -3.0, CO.at[1] + 0.68, [COPILOT.eye[0], COPILOT.eye[2]]),                    // the co-pilot's couch on its plinth and its arm screens, out to the hull behind it
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        hatch: { at: [L.x, DECKS.cockpit, -0.6], facing: 0 },
      },
    },
  ],
};

// The hatchways in the keel spine, under the file that builds the deck above each: there only so
// that a deck is drawn when it is looked at through the hatch from the next. Each stands across the
// hatch with its middle in the deck slab.
const hatchway = (lower, upper) => ({ id: `well-${upper}`, between: [lower, upper], at: [L.x, DECKS[upper] - 0.85, -1.65], span: [1.0, 1.2], facing: PI });
export const DOORWAYS = {
  lower: [],
  mid: [hatchway('airlock', 'galley'), hatchway('galley', 'cabins'), hatchway('cabins', 'medbay')],
  cockpit: [hatchway('medbay', 'ops'), hatchway('ops', 'cockpit')],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; the dock stair's treads and the platform at the sill's
// height; and the strip through the doorway, on past the sill so a stride can cross it, there
// only once the doors are well apart. The hull, its
// legs and the dock's columns stand in the way on the deck. Boarding brings the owner to stand a
// few steps from the stair's foot, looking up it at the airlock and the hull over it.
const { platform: PF } = GANTRY;
export const PORCH = {
  stand: [-6.3, EYE, 9.2],
  look: [-3.6, 4.2, 0.4],
  floor(x, z, open = 0) {
    if (x >= GANTRY.x[0] && x <= GANTRY.x[1] && z > GANTRY.head && z <= GANTRY.foot + 0.34) return stairY(z);
    if (x >= PF.x[0] && x <= PF.x[1] && z >= PF.z[0] && z <= PF.z[1]) return PF.y;
    if (x > PF.x[1] && x <= SILL[0] + 0.4 && Math.abs(z) <= DOOR.half - 0.17) return open >= 0.6 ? PF.y : null;
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, 0.05], half: [2.8, 2.15], high: 3.0 },                                                                // the hull, over the deck
    ...[[-3.3, -2.55], [-3.3, 2.55], [3.3, -2.55], [3.3, 2.55]].map(([x, z]) => ({ at: [x, z], r: 0.6, high: 3.0 })),             // the landing legs' feet
    ...[[GANTRY.x[0], GANTRY.foot + 0.2], [GANTRY.x[1], GANTRY.foot + 0.2]].map(([x, z]) => ({ at: [x, z], r: 0.08, high: 1 })),  // the stair's newel posts
    // Up on the gantry, clear of what stands on its treads and its platform: the stringers and
    // handrail posts either side of the stair, the rail and the lamp posts along the platform's
    // outer side, the rail along its fore edge, and the umbilicals' junction box and hoses along
    // its aft edge.
    ...[GANTRY.x[0] + 0.125, GANTRY.x[1] - 0.125].map((x) => ({ kind: 'rect', at: [x, (GANTRY.head + GANTRY.foot + 0.34) / 2], half: [0.125, (GANTRY.foot + 0.34 - GANTRY.head) / 2], low: 0.1 })),
    { kind: 'rect', at: [PF.x[0] + 0.125, (PF.z[0] + PF.z[1]) / 2], half: [0.125, (PF.z[1] - PF.z[0]) / 2], low: PF.y - 0.3 },
    { kind: 'rect', at: [GANTRY.x[1] + 0.3, PF.z[1] - 0.1], half: [0.5, 0.15], low: PF.y - 0.3 },
    { at: [PF.x[0] + 0.05, PF.z[1]], r: 0.34, low: PF.y - 0.3 },
    { kind: 'rect', at: [(PF.x[0] + PF.x[1]) / 2, PF.z[0] + 0.27], half: [(PF.x[1] - PF.x[0]) / 2, 0.33], low: PF.y - 0.3 },
    // The dock collar round the doorway, standing out of the flank either side of it.
    ...[1, -1].map((side) => ({ kind: 'rect', at: [PF.x[1] - 0.1, side * (DOOR.half - 0.17 + 0.4)], half: [0.1, 0.4], low: PF.y - 0.3 })),
  ],
  via: [[-11, EYE, 9], [-8, EYE, 10]],
  away: 16,
  hint: 'Climb the gantry to the airlock, or press F to cycle it open',
};

///////////////
// Flight
///////////////

// The forward telescope in the nose tip, in the hull: what the plot in ops and the telescope display
// in the cockpit show. In orbit it looks along the path.
export const SCREEN = { at: [0, 19.75, -1.2], look: [0, 60, -1.2], fov: 38, orbit: { at: [0, 19.0, 0.9], look: [0, 12, 30], fov: 50 } };

// The ops plot, which shows the sessions; walking further than `reach` from it puts the list away.
export const MONITOR = LAYOUT.plot;

///////////////
// The cockpit windows, in the room
///////////////

// The windows as the hull has them (hull.js WINDOWS), carried into the room: `at(x, y, out)` is the
// room point at room x and room height y on the slope, `out` room metres beyond the hull's skin
// (less than 0 inside it). Each pane is [x from, x to, y from, y to] in the room.
const roomY = (y) => (y - ORIGIN[1]) * GROW;
const roomPane = ([x0, x1, y0, y1]) => [x0 * GROW, x1 * GROW, roomY(y0), roomY(y1)];
export const PANES = {
  main: roomPane(WINDOWS.main),
  sides: WINDOWS.sides.map(roomPane),
  slit: roomPane(WINDOWS.slit),
  bar: WINDOWS.bar.map(roomY),
  at: (x, y, out = 0) => toRoom(onSlope(x / GROW, ORIGIN[1] + y / GROW, out / GROW)),
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its hatchways may hold.
export const BUDGET = {
  spine: 26000,    // every deck's shell and its dressing, floor, coffered ceiling, ladder, lift and lamps
  hatch: 1500,     // the airlock chamber and its doors
  helm: 4500,      // the cockpit's display wall, the dash and Alex's couch
  lower: 11000,    // the locker room
  mid: 26000,      // the galley, the crew deck and the medical bay
  cockpit: 22000,  // ops and the rest of the cockpit
  entry: 1500,     // what is hung round the hull outside while boarding
  seen: 90000,
};
