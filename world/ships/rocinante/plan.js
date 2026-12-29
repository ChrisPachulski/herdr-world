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
// below as far as ops, and joined by the ladder in the keel spine, which climbs through a hatch in every deck,
// and by the crew lift beside it. Bottom to top: the airlock deck (the airlock and the suit
// lockers), the galley, the crew deck, the medical bay, ops, and the cockpit in the nose. The
// machine shop, engineering and the reactor lie under the airlock deck.
//
// The inside follows the show and may be bigger than the hull. Ops is modelled in Blender at the
// size its frames give it (OPS): 11 m long, 8.7 m wide and 5 m to the roof over its gantry, so it
// stands out past the hull's lining, and the cockpit over it is RISE higher than the hull has it.
import { hullMap } from '../../floorplan.js';
import { SILL, DOOR, GANTRY, approachY, SEAT, WINDOWS, section, onSlope } from './hull.js';
import { landedSite } from './approach.js';

export const GROW = 1.5;                            // room metres to one hull metre
export const ORIGIN = [0, SILL[1], 0];              // the point of the hull that is the room's origin

const PI = Math.PI;

///////////////
// Heights
///////////////

// Each deck's floor, bottom to top, and the order they are climbed in.
export const DECKS = {
  engineering: -6.8, shop: -3.9, mezzanine: -2.15,
  airlock: 0, galley: 3.5, cabins: 7.0, medbay: 10.5, ops: 14.72, gantry: 17.67, cockpit: 20.5,
};
export const RISE = DECKS.cockpit - 17.5;           // how far the cockpit is lifted off its place in the hull, to clear ops' roof
export const ORDER = ['airlock', 'galley', 'cabins', 'medbay', 'ops', 'cockpit'];
export const NAMES = { airlock: 'the airlock deck', galley: 'the galley', cabins: 'the crew deck', medbay: 'the medical bay', ops: 'ops', cockpit: 'the cockpit' };
export const HEADROOM = 3.0;                        // floor to ceiling on every deck but ops, whose model has its own roof; the deck slab under the next is 0.5
export const CEILING = { cockpit: 21.0 + RISE, airlockChamber: 3.25 };  // the flight deck's flat ceiling, and the airlock chamber's, raised over its doorway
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
export const SILL_OVERLAP = 0.42;                   // one 50 ms stride at the porch's scaled pace

// Room heights and the hull's: from the cockpit's floor up the room is RISE over the hull.
const LIFTED = DECKS.cockpit - 0.3;
export const roomHeight = (y) => {
  const at = (y - ORIGIN[1]) * GROW;
  return at + RISE >= LIFTED ? at + RISE : at;
};
const inCockpit = ([x, y, z]) => [x, y + RISE, z];   // a point of the hull's nose, carried into the room, where the cockpit has it

// The inside of the hull at room height y, `inset` hull metres in from its skin, in room metres:
// its half beam, its dorsal and ventral faces and its chamfer.
export function wall(y, inset = 0.12) {
  const s = section(toShip([0, y >= LIFTED ? y - RISE : y, 0])[1]);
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
  galleyReturn: { at: [-2.66, -1.28], size: [1.35, 0.57] },
  coffee: [-3.55, 4.45, 0.4],                                // the coffee machine on the counter
  // mid.js: the crew deck.
  hall: { z: [-1.1, 0.2] },                                  // the hall across the deck, between the cabin fronts
  holden: { x: [-3.2, -0.1], z: [0.2, 2.6], door: [-2.2, -0.9] },  // Holden and Naomi's cabin, walk-in, its door open
  kamal: { x: [-0.1, 3.2], z: [0.2, 2.6], door: [0.6, 1.5] },      // look in only
  burton: { x: [-3.2, -0.6], z: [-2.6, -1.1], door: [-2.3, -1.4] },
  head: { x: [1.85, 3.2], z: [-2.6, -1.1], door: [2.1, 2.9] },
  bunk: { x: [-3.15, -2.35], z: [0.7, 2.5] },                // Holden's crash-couch bunk along the hull wall
  foldedSeats: { x: [-1.90, -1.28], z: 2.24 },
  // mid.js: the medical bay.
  autodoc: { at: [-0.4, 1.8], half: [1.05, 0.4], top: 0.85, display: [-0.4, 12.3, 2.5] },  // the autodoc bed against the dorsal wall, along x
  medBed: { at: [-2.6, 0.0], half: [0.4, 1.0] },             // the second bed along the port wall
  medRecliners: { x: [-1.74, -0.90, -0.06], z: 1.69 },
  cabinets: { x: [2.75, 3.25], z: [-0.8, 1.6] },             // drawers and the drug dispensers, starboard
  // helm.js and cockpit.js: the cockpit.
  pilot: { at: [0, 0.15], half: [0.42, 0.7], recline: 0.61 },  // Alex's crash couch, leaning back 35 degrees
  dash: { x: [-1.35, 1.35], z: [1.05, 2.6] },                // the dash under the display wall: a centre console and a pod either side
  copilot: { at: [1.27, -1.54], plinth: 0.24, turn: -0.22 },  // the co-pilot's couch, outboard of the primary sightline
  lamps: {},                                                 // each deck's lamps, [x, z] under the ceiling, or [x, z, height] for a warm spill low down
  gratings: {},                                              // each deck's grating, [x0, x1, z0, z1]
};

// Each deck's lamps, let into the ceiling between its beams over where its crew are: the airlock's
// first over the chamber; the galley's over the counter, the table and the hall; the crew deck's
// over the hall and in two cabins; the medical bay's over the autodoc, the second bed and the
// cabinets; the cockpit's over and behind the couches, with the dash's. Ops has its own (ops.js).
LAYOUT.lamps = {
  airlock: [[-3.1, 0], [0.4, 1.3], [2.4, -0.2], [-0.9, -0.3]],
  galley: [[-2.0, 0.4], [-0.3, 1.3], [1.6, 0.9], [0.9, -0.6]],
  cabins: [[0.9, -0.45], [-1.6, -0.45], [-1.65, 1.45], [1.65, 1.45]],
  medbay: [[-0.4, 1.3], [-2.0, 0.0], [2.0, 0.4], [0.5, -0.5]],
  cockpit: [[0, -0.9], [-1.5, 0.2], [1.6, -0.5], [0, 1.3, 0.95]],
};
// A grating apron at the head of every ladder, and through the airlock chamber.
for (const deck of ORDER.filter((name) => name !== 'ops')) LAYOUT.gratings[deck] = deck === 'airlock' ? [[-3.75, -2.45, -0.55, 0.55]] : [[-0.62, 0.42, -0.79, -0.25]];

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
export const FLIGHT_WELL = { x: [-0.625, 0.625], z: [-1.88, -0.63], ladder: { x: 0, rungs: -1.81, foot: -1.43, head: -0.55 } };
export const HELM = { eye: inCockpit(toRoom(SEAT.eye)), look: inCockpit(toRoom(SEAT.look)), stand: [0, DECKS.cockpit, FLIGHT_WELL.ladder.head] };
export const COPILOT = { eye: [1.24, DECKS.cockpit + 1.77, -1.92], look: [0.4, DECKS.cockpit + 2.7, 18.0], stand: HELM.stand };
export const TABLE = { eye: [-0.3, DECKS.galley + 1.15, 0.75], look: [-0.3, DECKS.galley + 0.9, 10] };
export const BUNK = { eye: [-2.45, DECKS.cabins + 0.9, 1.6], look: [2.0, DECKS.cabins + 1.6, 1.6] };
export const MEDBED = { eye: [-0.9, DECKS.medbay + 1.35, 1.8], look: [3, DECKS.medbay + 2.7, 1.8] };

///////////////
// Ops
///////////////

// Ops as blender/ops.py models it, its origin on the floor in the entry door and its length along
// +z, and where that origin is in the room: turned as it was modelled, so its entry well lies over
// the medical bay's ladder well, its floor high enough that the wells' sides end on that deck's
// ceiling. Everything below is given in the model's own metres, and `inOps` carries it into the room.
const OPS_AT = [-0.1, DECKS.ops, -3.93];
export const inOps = ([x, y, z]) => [round(x + OPS_AT[0]), round(y + OPS_AT[1]), round(z + OPS_AT[2])];
const GANTRY_Y = DECKS.gantry - DECKS.ops;

// A crash couch: the model's node, its side of the aisle (-1 port) and its place along it, its
// control, and where it puts the eye, facing its station on the wall, and stands them up.
const opsCouch = (id, node, side, z, control, label) => ({
  id, node, side, z, control, label,
  seat: { eye: inOps([side * 2.42, 1.30, z]), look: inOps([side * 12, 1.62, z]), stand: inOps([side * 1.15, 0, z]) },
});
export const OPS = {
  at: OPS_AT,
  wells: { entry: { at: [0, 2.28], half: [0.53, 0.88] }, far: { at: [-0.51, 10.11], half: [0.53, 0.64] } },
  couches: [
    opsCouch('command', 'couch_2', -1, 6.62, 'ops-couch', 'Command couch: strap in'),
    opsCouch('station', 'couch_4', -1, 5.20, 'ops-station', "Naomi's couch: strap in at engineering"),
    opsCouch('tactical', 'couch_3', 1, 5.20, 'ops-tactical', "The gunner's couch: strap in at point defence"),
    opsCouch('nav', 'couch_1', 1, 6.62, 'ops-nav', 'Nav couch: strap in'),
  ],
  plot: inOps([-0.22, 0.945, 8.08]),
  lift: { at: inOps([0, 0, 0.72]), facing: PI },
  // The ladders: up the companion ladder to the gantry and back down it; from the gantry's far end
  // through to the cockpit, and back; and down the far well.
  climb: {
    up: { at: inOps([0, GANTRY_Y, 7.2]), from: inOps([0, 0, 4.3]), facing: PI, turn: true, pitch: 0, seconds: 2.4, how: 'climb' },
    down: { at: inOps([0, 0, 4.3]), from: inOps([0, GANTRY_Y, 7.0]), facing: PI, turn: true, pitch: 0, seconds: 2.4, how: 'climb' },
    cockpit: { at: [FLIGHT_WELL.ladder.x, DECKS.cockpit, FLIGHT_WELL.ladder.head], facing: PI, seconds: 1.4, how: 'dip' },
    gantry: { at: inOps([0, GANTRY_Y, 9.0]), facing: 0, seconds: 1.4, how: 'dip' },
    aft: { at: [LAYOUT.ladder.x, DECKS.medbay, LAYOUT.ladder.head], facing: PI, seconds: 1.4, how: 'dip' },
  },
};

///////////////
// Ladders and the lift
///////////////

// The ladder up from deck y0 to deck y1: in to the foot of the rungs, up through the hatch and out
// onto the deck above; and down the same way. Its head and foot are both well inside the hatch, so
// the eye passes through the opening and never the deck. Both are climbed facing the rungs, the
// way the owner faced them to take hold, and leave them facing the keel. The lift: a short dip to
// the deck at y.
const { ladder: L, lift: F } = LAYOUT;
export const LADDER = (y0, y1) => {
  const path = L;
  // Into ops, up the back of its deep well and out over the step at its open side; and back.
  if (y1 === DECKS.ops) {
    const hang = [path.x, DECKS.medbay + 3.05, path.foot];
    return {
      up: { at: inOps([0, 0, 3.62]), from: hang, facing: PI, turn: true, pitch: 0, seconds: 3, how: 'climb' },
      down: { at: [path.x, y0, path.head], from: hang, facing: 0, turn: true, pitch: 0, seconds: 2.8, how: 'climb' },
    };
  }
  return {
    up: { at: [path.x, y1, path.head], from: [path.x, y0, path.foot], facing: 0, pitch: 0, seconds: 2.6, how: 'climb' },
    down: { at: [path.x, y0, path.head], from: [path.x, y1, path.foot], facing: 0, pitch: 0, seconds: 2.4, how: 'climb' },
  };
};
export const LIFT = (y) => ({ ...(y === DECKS.ops ? OPS.lift : { at: [F.door, y, F.landing], facing: PI }), seconds: 1.4, how: 'dip' });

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
const FLIGHT_OPENING = rect(...FLIGHT_WELL.x, ...FLIGHT_WELL.z);
const SHAFT = rect(F.x[0] - 0.33, F.x[1] + 0.25, F.z[0] - 0.5, F.z[1] + 0.3);
const RUNGS = rect(LAYOUT.well.x[0] - 0.25, LAYOUT.well.x[1] + 0.25, -3.0, L.rungs + 0.23);
const GUARD = rect(LAYOUT.well.x[0] - 0.25, LAYOUT.well.x[1] + 0.25, -3.0, LAYOUT.well.z[1] + 0.03);

// A deck's floor across the hull, the well cut from it unless it is the ladder's foot.
const deckFloor = (deck, holes = []) => ({ kind: 'poly', points: deckOutline(DECKS[deck]), y: DECKS[deck],
  holes: deck === 'airlock' ? holes : [deck === 'cockpit' ? FLIGHT_OPENING : WELL, ...holes] });

const C = LAYOUT.chamber;
const T = LAYOUT.table;
const A = LAYOUT.autodoc;
const P = LAYOUT.pilot;
const CO = LAYOUT.copilot;
const { holden: HO, kamal: KA, burton: BU, head: HD } = LAYOUT;

// Ops' floors: the grated aisle with its two wells and the open floor panel cut out of it, wide
// between the stations and narrower where the walls lean in at either end; the side deck by the
// couches either side, a step up over the lit strips; and the gantry over the far end, back to the
// bulkhead behind its two seats. `opsRect` takes the model's metres; a block `onDeck` or `onGantry`
// stops only the feet on that floor. Each block reaches far enough past what it stands for that the
// eye stays clear of it.
const opsRect = (x0, x1, z0, z1) => rect(x0 + OPS_AT[0], x1 + OPS_AT[0], z0 + OPS_AT[2], z1 + OPS_AT[2]);
const opsPoly = (points) => ({ kind: 'poly', points: points.map(([x, z]) => [round(x + OPS_AT[0]), round(z + OPS_AT[2])]) });
const onDeck = (block) => ({ ...block, high: DECKS.ops + 1 });
const onGantry = (block) => ({ ...block, low: DECKS.ops + 1 });
const wellOf = ({ at: [x, z], half: [w, l] }) => opsRect(x - w, x + w, z - l, z + l);
const PORT_SIDE = [[-0.24, 6.75], [-0.24, 7.2], [-0.55, 7.35], [-0.66, 7.95], [-0.86, 8.12], [-0.86, 11.05]];
const OPS_FLOORS = [
  { ...opsPoly([[-1.2, 0.45], [1.2, 0.45], [1.2, 3.4], [1.55, 3.95], [1.55, 7.5], [1.2, 8.3], [1.2, 10.75], [-1.2, 10.75], [-1.2, 8.3], [-1.55, 7.5], [-1.55, 3.95], [-1.2, 3.4]]),
    y: DECKS.ops, holes: [wellOf(OPS.wells.entry), wellOf(OPS.wells.far), opsRect(-1.48, -0.58, 0.80, 1.64)] },
  ...[-1, 1].map((side) => ({ ...opsRect(side * 1.55, side * 2.68, 3.95, 7.5), y: DECKS.ops + 0.092 })),
  { ...opsPoly([...PORT_SIDE, ...PORT_SIDE.map(([x, z]) => [-x, z]).reverse()]), y: DECKS.gantry },
];
const couchBlocks = ({ side, z, seat: { eye } }) => pierced(...[1.62, 3.5].map((x) => side * x + OPS_AT[0]).sort((a, b) => a - b), z - 0.48 + OPS_AT[2], z + 0.54 + OPS_AT[2], [eye[0], eye[2]]);
const OPS_BLOCKS = [
  ...OPS.couches.flatMap(couchBlocks),
  ...[-1, 1].map((side) => opsRect(side * 2.15, side * 3.5, 3.5, 4.45)),   // the netted cases by the lens panels
  opsRect(-0.72, 0.72, 1.24, 3.24),                                        // the entry well and its rail
  opsRect(-1.6, -0.46, 0.66, 1.80),                                        // the open floor panel, its lid stood up beside it
  opsRect(-1.24, 0.22, 9.32, 10.9),                                        // the far well, its rail and the ladder hung over it
  opsRect(-0.68, 0.68, 4.72, 6.24),                                        // the companion ladder
  opsRect(-1.02, 0.60, 7.5, 8.62),                                         // the plot table
].map(onDeck).concat([
  opsRect(-0.86, -0.12, 9.72, 10.28), opsRect(0.27, 0.99, 9.72, 10.28),    // the two seats on the gantry
].map(onGantry));

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  get service() { return REBUILD_AREAS.service; },
  lower: [
    {
      id: 'airlock',
      name: 'The airlock and the suit lockers',
      zone: 'airlock',
      budget: 89000,
      lights: 4,
      spawn: { at: [-1.6, DECKS.airlock, 0], facing: -PI / 2 },
      shapes: [
        // The chamber, the strip in the outer doorway walked only while the doors are open, the
        // strip through the inner doors the same, and the locker room aft of the bulkhead.
        { ...rect(C.x[0], -2.55, -(C.half - CLEAR), C.half - CLEAR), y: 0 },
        { ...rect(THRESHOLD.room[0] - SILL_OVERLAP, C.x[0], -0.5, 0.5), y: 0, door: true },
        { ...rect(-2.6, -1.95, -0.45, 0.45), y: 0 },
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
      budget: 40000,
      lights: 4,
      spawn: { at: [-0.1, DECKS.galley, -0.4], facing: PI },
      shapes: [deckFloor('galley')],
      blocks: [
        SHAFT,
        GUARD,
        ...pierced(T.at[0] - T.half[0] - 0.05, T.at[0] + T.half[0] + 0.05, T.benches[0] - 0.2, T.benches[1] + 0.2, [TABLE.eye[0], TABLE.eye[2]]),  // the table and its benches, round where the bench is sat on
        rect(-2.21, -1.33, 0.53, 2.17),                                                                                                         // the table and bench ends beside the service entrance
        rect(-3.51, -1.82, -2.06, -1.08),                                                                                                         // the counter return
        rect(-1.95, -0.03, 2.48, 3.1),                                                                                                         // the comms display and its planted recess
        rect(3.51, 4.1, 0.24, 1.47),                                                                                                          // the watch rota on its bracket
        rect(-0.27, 0.58, 1.18, 2.76),                                                                                                         // the port side of the dorsal cargo entrance
        rect(1.33, 2.57, 1.18, 2.77),                                                                                                          // the starboard side of the dorsal cargo entrance
        rect(0.51, 1.39, 2.50, 3.07),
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
      budget: 50000,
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
        rect(LAYOUT.foldedSeats.x[0] - 0.47, LAYOUT.foldedSeats.x[1] + 0.35, LAYOUT.foldedSeats.z - 0.31, 2.60),                                   // the two folded restraint seats
        rect(-3.62, -2.76, -1.25, 0.40),
        rect(-3.47, -2.01, 0.44, 0.68),
        rect(-1.10, -0.33, 0.44, 0.68),
        rect(-2.35, -2.16, 0.45, 2.22),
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
      budget: 41500,
      lights: 4,
      spawn: { at: [-0.1, DECKS.medbay, -0.5], facing: PI },
      shapes: [deckFloor('medbay')],
      blocks: [
        SHAFT,
        GUARD,
        ...pierced(A.at[0] - A.half[0] - 0.2, A.at[0] + A.half[0] + 0.2, A.at[1] - A.half[1] - 0.2, 3.2, [MEDBED.eye[0], MEDBED.eye[2]]),                                        // the autodoc bed and its canopy's rail, round where it is lain on
        rect(LAYOUT.medBed.at[0] + LAYOUT.medBed.half[0] + 0.15, -3.6, LAYOUT.medBed.at[1] - LAYOUT.medBed.half[1] - 0.15, LAYOUT.medBed.at[1] + LAYOUT.medBed.half[1] + 0.15),  // the second bed, from its open side out to the hull
        rect(LAYOUT.cabinets.x[0] - 0.2, 3.6, LAYOUT.cabinets.z[0] - 0.2, LAYOUT.cabinets.z[1] + 0.2),
        rect(-2.20, -1.35, 0.97, 2.60),
        rect(-1.35, 0.40, 0.97, 1.27),
        rect(-1.87, -0.77, -1.62, -1.03),
        rect(-3.50, -2.14, -1.24, -1.02),
        rect(1.30, 1.62, -1.46, -1.03),
        rect(0.70, 1.75, 1.85, 2.70),
      ],
      anchors: { autodoc: { at: [-0.4, DECKS.medbay, 0.9], facing: PI } },
    },
  ],
  ops: [
    {
      id: 'ops',
      name: 'Ops',
      zone: 'ops',
      budget: 40000,
      lights: 10,
      spawn: { at: inOps([0, 0, 3.75]), facing: PI },
      shapes: OPS_FLOORS,
      blocks: OPS_BLOCKS,
      anchors: {
        plot: { at: inOps([-0.22, 0, 7.45]), facing: PI },
        pdc: { at: inOps([1.15, 0, 5.32]), facing: -PI / 2 },
        nav: { at: inOps([1.15, 0, 6.92]), facing: -PI / 2 },
        lift: OPS.lift,
        gantry: { at: inOps([0, GANTRY_Y, 7.2]), facing: PI },
      },
    },
  ],
  cockpit: [
    {
      id: 'cockpit',
      name: 'The cockpit',
      zone: 'cockpit',
      budget: 54000,
      lights: 4,
      spawn: { at: HELM.stand, facing: PI },
      // The deck, and the top of the co-pilot's plinth, a step too high to climb, that the co-pilot's
      // couch stands on.
      shapes: [deckFloor('cockpit'), { ...rect(CO.at[0] - 0.45, CO.at[0] + 0.45, CO.at[1] - 0.55, CO.at[1] + 0.55), y: DECKS.cockpit + CO.plinth }],
      blocks: [
        rect(-0.87, 0.87, -2.30, -0.59),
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
  get service() {
    const suitDeck = AREAS.lower.some(({ id }) => id === 'suits') ? 'suits' : 'airlock';
    return REBUILD_DOORWAYS.service.map((way) => ({
      ...way,
      between: way.between.map((id) => id === 'suits' ? suitDeck : id),
    }));
  },
  mid: [hatchway('airlock', 'galley'), hatchway('galley', 'cabins'), hatchway('cabins', 'medbay')],
  ops: [hatchway('medbay', 'ops')],
  cockpit: [
    // Down the cockpit's hatch lies ops' roof; from under it nothing of the cockpit shows.
    { id: 'well-cockpit', between: ['ops', 'cockpit'], at: [0, DECKS.cockpit - 0.5, -1.23], span: [1.25, 1.4], facing: PI, seen: (from) => from === 'cockpit' },
  ],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, the berth ramp and the platform at the sill's
// height; and the strip through the doorway, on past the sill so a stride can cross it, there
// only once the doors are well apart. The hull, its
// legs and the dock's columns stand in the way on the deck. The porch's own spot (`stand`) is on
// the gangway, 3 m before the outer doors and square on to them, as the contract has it: the
// doors are 3.3 m up at the head of a 9 m ramp that runs beside the hull, and from the deck at
// its foot they are 11 m off, behind the ramp's rails. Getting out sets the owner down on the
// deck (`exit`), a few steps from the ramp's foot.
const { platform: PF } = GANTRY;
export const PORCH = {
  stand: [SILL[0] - 3.0, PF.y + EYE, 0],
  look: [SILL[0], DOOR.y0 + 1.25, 0],
  exit: [GANTRY.x[0] - 0.7, EYE, GANTRY.foot + 0.7],
  floor(x, z, open = 0) {
    if (x >= GANTRY.x[0] && x <= GANTRY.x[1] && z > GANTRY.head && z <= GANTRY.foot + 0.34) return approachY(z);
    if (x >= PF.x[0] && x <= GANTRY.x[1] && z >= 0.74 && z <= PF.z[1]) return PF.y;
    if (x >= PF.x[0] && x <= PF.x[1] && Math.abs(z) <= 0.76) return PF.y;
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
    { kind: 'rect', at: [PF.x[0] + 0.08, 0.24], half: [0.16, 1.02], low: PF.y - 0.3 },
    { kind: 'rect', at: [GANTRY.x[1], 1.00], half: [0.18, 0.31], low: PF.y - 0.3 },
    { kind: 'rect', at: [(PF.x[0] + PF.x[1]) / 2, -0.77], half: [(PF.x[1] - PF.x[0]) / 2, 0.09], low: PF.y - 0.3 },
    { kind: 'rect', at: [(GANTRY.x[1] + PF.x[1]) / 2, 0.77], half: [(PF.x[1] - GANTRY.x[1]) / 2, 0.09], low: PF.y - 0.3 },
    // The dock collar round the doorway, standing out of the flank either side of it.
    ...[1, -1].map((side) => ({ kind: 'rect', at: [PF.x[1] - 0.1, side * (DOOR.half - 0.17 + 0.4)], half: [0.1, 0.4], low: PF.y - 0.3 })),
  ],
  via: [[-11, EYE, 9], [-8, EYE, 10]],
  away: 19,
  hint: 'Cross the gangway to the airlock',
};

///////////////
// Flight
///////////////

// The forward telescope in the nose tip, in the hull: what the plot in ops and the telescope display
// in the cockpit show. In orbit it looks along the path.
const landingViews = {
  landing: {
    at: [-1.9, 12.7, 1.60], look: [-2, 2.6, 34], fov: 41, size: [456, 180], interval: 97, samples: 0,
    docked: { at: [-2.2, 19, 1.60], look: [0, 11.7, 39], fov: 42, recording: landedSite },
  },
  port: {
    at: [-2.7, 9.1, -0.48], look: [-33, -10, -24], fov: 48, size: [160, 126], interval: 127, samples: 0,
    docked: { at: [-2.75, 11.3, -0.48], look: [-31, 1.5, -21], fov: 49, recording: landedSite },
  },
  nadir: {
    at: [0, 8.4, -1.90], look: [4, -23, -12], up: [0, 0, -1], fov: 64, size: [160, 126], interval: 139, samples: 0,
    docked: { at: [-0.6, 17.6, -2.25], look: [4, -4, -12], up: [0, 0, -1], fov: 64, recording: landedSite },
  },
  starboard: {
    at: [2.7, 11.3, 0.73], look: [32, 2.4, 14], fov: 49, size: [160, 126], interval: 151, samples: 0,
    docked: { at: [2.7, 16.5, 0.73], look: [33, 11.0, 16.5], fov: 49, recording: landedSite },
  },
};
export const SCREEN = {
  at: [0, 19.75, -1.2], look: [0, 60, -1.2], fov: 38, views: landingViews,
  orbit: { at: [0, 19.0, 0.9], look: [0, 12, 30], fov: 50, views: landingViews },
};

// The ops plot, which shows the sessions; walking further than `reach` from it puts the list away.
export const MONITOR = OPS.plot;

///////////////
// The cockpit windows, in the room
///////////////

// The windows as the hull has them (hull.js WINDOWS), carried into the room: `at(x, y, out)` is the
// room point at room x and room height y on the slope, `out` room metres beyond the hull's skin
// (less than 0 inside it). Each pane is [x from, x to, y from, y to] in the room.
const roomY = (y) => (y - ORIGIN[1]) * GROW + RISE;
const roomPane = ([x0, x1, y0, y1]) => [x0 * GROW, x1 * GROW, roomY(y0), roomY(y1)];
export const PANES = {
  main: roomPane(WINDOWS.main),
  sides: WINDOWS.sides.map(roomPane),
  slit: roomPane(WINDOWS.slit),
  bar: WINDOWS.bar.map(roomY),
  at: (x, y, out = 0) => inCockpit(toRoom(onSlope(x / GROW, ORIGIN[1] + (y - RISE) / GROW, out / GROW))),
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its hatchways may hold.
export const BUDGET = {
  spine: 63000,    // every deck's shell but ops' and its dressing, floor, coffered ceiling, ladder, lift and lamps
  hatch: 6900,     // the airlock chamber and its doors
  helm: 12500,     // the cockpit's display wall, the dash and Alex's couch
  lower: 30600,    // the locker room
  mid: 95000,      // the galley, the crew deck and the medical bay
  ops: 40000,      // ops: its Blender model is 34,709 of them
  cockpit: 54000,  // the rest of the cockpit
  service: 97000, // the crate store, cargo chamber, shop and engineering
  entry: 1500,       // what is hung round the hull outside while boarding
  seen: 186000,
};

// Rebuild geometry. Each owner wires its target areas into AREAS and DOORWAYS when the matching
// shell, floors and controls exist. The live floors above remain aligned to their live meshes.
const serviceDecks = { shop: DECKS.shop, mezzanine: DECKS.mezzanine, engineering: DECKS.engineering };
const shopStair = { x: [-2.05, -1.05], z: [-1.48, 0.72], bottom: serviceDecks.shop, rise: 0.175, steps: 10 };
const shopTread = (shopStair.z[1] - shopStair.z[0]) / shopStair.steps;
const shopStairY = (z) => shopStair.bottom + shopStair.rise * Math.min(shopStair.steps, Math.floor((z - shopStair.z[0]) / shopTread + 1e-8) + 1);
const landing = { at: [2.4, serviceDecks.mezzanine, -1.48], facing: 0 };
const serviceHatch = { at: LAYOUT.floorHatch, half: [0.44, 0.45], deckFoot: [2.4, 0, -1.30] };
const reactorHatch = { at: [1.10, serviceDecks.shop, -1.40], half: [0.40, 0.40] };
const reactor = { at: [-0.35, 0.38], radius: 0.69, high: 1.45 };
const chamberExit = { at: [-2.3, 1.2, 0], span: [1.4, 2.4], facing: PI / 2 };
const lockerEntry = { at: [-0.95, 1.15, 0], span: [1.4, 2.3], facing: PI / 2 };
const storesEntry = { at: [2.43, 1.06, 1.85], span: [1.02, 2.12], facing: 0 };
const cargoEntry = { at: [0.95, DECKS.galley + 1.1, 1.40], span: [1.05, 2.2], facing: 0 };
const medEntry = { at: [0.75, DECKS.medbay + 1.10, -1.10], span: [1.0, 2.2], facing: 0 };
const cargoFloor = rect(0.10, 2.15, 1.40, 2.50);
const storeFloor = rect(1.90, 3.14, 1.83, 2.52);
const medChairs = [-1.44, -0.20, 1.04].map((x) => [x, DECKS.medbay, 1.25]);

export const REBUILD_LAYOUT = {
  airlock: { chamber: LAYOUT.chamber, inner: chamberExit, passage: lockerEntry, store: storesEntry },
  suitRack: { x: [-0.99, 1.57], z: 2.02, count: 5, bay: [0.66, 2.12], bench: [0.27, 1.34] },
  cargo: { entry: cargoEntry, lid: { at: [0.85, DECKS.galley + 1.8, 3.15], width: 2.05, reach: 1.7 } },
  shop: { decks: serviceDecks, stairs: shopStair, landing, hatch: serviceHatch, bench: [0.63, serviceDecks.shop + 0.94, 1.43] },
  engineering: { reactor, ladder: [reactorHatch.at[0], serviceDecks.engineering, -1.72], hatch: reactorHatch },
  cockpit: { ladder: [0, DECKS.cockpit, -1.17], pilot: HELM, secondary: COPILOT, bank: [2.72, 1.48], touch: [0.56, 0.36] },
  galley: { table: { at: [-1.05, 1.32], size: [2.2, 0.85], top: 0.77 }, counter: LAYOUT.counter, cargoEntry },
  cabins: { corridor: { z: [-1.10, 0.25], x: [-2.35, 2.45] }, ends: [-2.35, 2.45], bunk: LAYOUT.bunk },
  medbay: { entry: medEntry, chairs: medChairs },
};

const targetArea = (id, name, budget, lights, spawn, shapes, blocks = [], zone = id) => ({
  id, name, zone, budget, lights, spawn: { at: spawn, facing: 0 }, shapes, blocks,
});
const floor = (y, x0, x1, z0, z1) => ({ ...rect(x0, x1, z0, z1), y });
const portal = (id, a, b, shape) => ({ id, between: [a, b], ...shape });

const targetDeck = (deck, holes = []) => ({ kind: 'poly', points: deckOutline(DECKS[deck]), y: DECKS[deck], holes });
const apertureRect = ({ at: [x, , z], half }) => ({ kind: 'rect', at: [x, z], half });

// Keep the source decks' collision and the service deck's portals in agreement. The cutouts
// also make an entrant switch to the service zone, even when both floors have the same height.
const shopOpening = apertureRect(serviceHatch);
const cutServiceFloor = (area, ...holes) => ({
  ...area,
  shapes: area.shapes.map((shape) => ({ ...shape, holes: [...shape.holes ?? [], ...holes] })),
});
Object.assign(AREAS.lower[0], cutServiceFloor(AREAS.lower[0], storeFloor, shopOpening));
// The locker fronts and bench stop short of the route to the starboard store.
AREAS.lower[0].blocks = AREAS.lower[0].blocks.filter((b) => !(b.at[0] === 0.325 && b.at[1] === 2.6));
AREAS.lower[0].blocks.push(rect(-0.51, 1.05, 1.14, 1.56), rect(-2.10, 1.98, 1.60, 3.10), rect(1.70, 2.16, 1.50, 1.96),
  rect(-1.67, -1.18, 1.46, 1.68), rect(2.66, 3.60, 1.50, 3.10), rect(2.80, 3.70, -2.60, -1.30));
// The two locker columns each side of the passage, one block a side that reaches the west wall and
// stands 0.07 m proud of the drawn faces, so the eye never rests nearer than the near plane to one.
AREAS.lower[0].blocks.push(rect(-2.05, -0.74, -1.31, -0.70), rect(-2.05, -0.74, 0.70, 1.31));
Object.assign(AREAS.mid[0], cutServiceFloor(AREAS.mid[0], cargoFloor));
// The galley's cargo-side counter and its drawn faces: held 0.15 m off by the block.
AREAS.mid[0].blocks.push(rect(1.18, 2.57, 1.03, 2.77));
// The dorsal wall just left of the cargo bay: held 0.15 m off by a block, so the eye keeps its distance.
AREAS.mid[0].blocks.push(rect(-0.75, 0.10, 2.30, 3.10));

// Each room takes on its target floor and aperture coordinates when its geometry is rebuilt.
export const REBUILD_AREAS = {
  lower: [
    targetArea('airlock', 'Port airlock', 3800, 2, [-3.22, 0, 0], AREAS.lower[0].shapes.slice(0, 2)),
    targetArea('entry-passage', 'Lit airlock passage', 1200, 0, [-1.55, 0, 0], [
      { ...floor(0, -2.6, -2.14, -0.54, 0.54), door: true },
      floor(0, -2.15, -0.9, -0.7, 0.7),
    ], [], 'airlock'),
    { ...AREAS.lower[0], id: 'suits', name: 'Suit deck', zone: 'suits', spawn: { at: [0, 0, 0.6], facing: PI },
      budget: 12000, lights: 4, shapes: [targetDeck('airlock', [rect(-4, -0.95, -3, 3), storeFloor, shopOpening])],
      blocks: [SHAFT, RUNGS, rect(-0.21, 3.55, 2.05, 3.1), rect(-0.25, 1.35, 1.19, 1.55), AREAS.lower[0].blocks[3]] },
  ],
  service: [
    targetArea('crate-store', 'Crate store', 4200, 1, [2.43, 0, 2.12], [{ ...storeFloor, y: 0 }], [
      rect(1.90, 2.14, 1.80, 2.52), rect(2.66, 3.14, 1.80, 2.52), rect(1.90, 3.14, 2.18, 2.52),
    ]),
    targetArea('cargo', 'Dorsal cargo access', 4500, 2, [1.10, DECKS.galley, 1.87], [{ ...cargoFloor, y: DECKS.galley }], [
      rect(1.7, 2.16, 1.75, 2.52), rect(0.10, 2.16, 2.20, 2.52), rect(0.10, 0.66, 1.40, 2.52), rect(1.24, 2.16, 1.40, 1.75),
    ]),
    targetArea('shop', 'Machine shop', 26000, 3, [0, serviceDecks.shop, -0.85], [
      { ...floor(serviceDecks.shop, -2.40, 2.55, -1.9, 1.90), holes: [
        rect(...shopStair.x, ...shopStair.z),
        apertureRect(reactorHatch),
      ] },
      { ...rect(...shopStair.x, ...shopStair.z), floor: (_, z) => shopStairY(z) },
      floor(serviceDecks.mezzanine, -2.14, 2.70, 0.72, 1.80),
      floor(serviceDecks.mezzanine, 1.63, 2.70, -1.52, 0.72),
    ], [
      { ...rect(-2.14, 2.70, shopStair.z[1] - 0.25, 1.90), high: serviceDecks.shop + 0.2 },
      { ...rect(1.36, 2.70, -1.52, shopStair.z[1]), high: serviceDecks.shop + 0.2 },
      { ...rect(-0.35, 1.56, 1.03, 1.9), high: serviceDecks.shop + 0.2 },
      { ...rect(-2.30, -1.82, 0.71, 1.80), low: serviceDecks.shop + 0.5 },     // the mezzanine's west rail
      { ...rect(-1.20, -0.85, shopStair.z[0], shopStair.z[1]), low: serviceDecks.shop - 0.05 }, // the stair's east rail
      { ...rect(-2.60, 2.70, -1.95, -1.74), high: serviceDecks.shop + 0.5 },     // the shop's north wall
      { ...rect(-2.60, -2.10, -1.95, 1.95), high: serviceDecks.shop + 0.5 },     // the shop's west wall
      { ...rect(2.40, 2.70, -1.95, 1.95), high: serviceDecks.shop + 0.5 },      // its east wall
      { ...rect(-2.30, 2.80, 1.65, 1.95), low: serviceDecks.shop + 0.5 },
      { ...rect(1.95, 2.80, 1.18, 1.95), low: serviceDecks.shop + 0.5 },
      { ...rect(1.63, 1.84, -1.52, 0.91), low: serviceDecks.mezzanine },
      { ...rect(-1.20, 1.84, 0.72, 0.91), low: serviceDecks.mezzanine },
      { ...rect(1.63, 2.20, -1.52, -1.28), low: serviceDecks.mezzanine },
      { ...rect(-2.30, -1.50, 1.10, 1.75), low: serviceDecks.shop + 0.5 },       // the planted rack
      { ...rect(-1.20, 1.55, 0.60, 0.88), low: serviceDecks.shop + 0.5 },        // the drop's rail
      { ...rect(0.55, 1.65, -1.95, -0.96), low: serviceDecks.shop - 0.05, high: serviceDecks.shop + 0.5 }, // the reactor hatch's rail
       // the mezzanine's south rail
      { ...rect(2.46, 2.80, -1.60, 1.95), low: serviceDecks.shop + 0.5 },       // its east rail
      { ...rect(-2.10, -1.90, shopStair.z[0], shopStair.z[1]), low: serviceDecks.shop - 0.05 }, // the stair's west rail
    ]),
    targetArea('engineering', 'Engineering and reactor', 24000, 3, [reactorHatch.at[0], serviceDecks.engineering, -0.91], [
      floor(serviceDecks.engineering, -2.38, 2.55, -1.85, 1.95),
    ], [
      { at: reactor.at, r: reactor.radius + 0.38 },
      rect(-2.6, 2.7, -2.0, -1.63),
      rect(0.58, 1.62, -1.76, -1.43),
      rect(-2.6, 2.7, 1.60, 2.1),
      rect(-2.6, -1.54, 1.49, 2.1),
      rect(-2.6, -2.12, -1.92, 2.1),
      rect(2.21, 2.70, -1.92, 2.1),
    ]),
  ],
  mid: [
    { ...AREAS.mid[0], shapes: [targetDeck('galley', [WELL, cargoFloor])],
      blocks: [SHAFT, GUARD, rect(-2.16, 0.04, 0.58, 2.10), AREAS.mid[0].blocks.at(-1)] },
    AREAS.mid[1],
    { ...AREAS.mid[2], shapes: [targetDeck('medbay', [WELL])],
      blocks: [GUARD, rect(-3.1, 0.24, -1.20, -1.0), rect(1.26, 3.10, -1.20, -1.0),
        ...medChairs.map(([x, , z]) => rect(x - 0.40, x + 0.40, z - 0.56, z + 0.83))] },
  ],
};

export const REBUILD_DOORWAYS = {
  lower: [
    portal('inner-airlock', 'airlock', 'entry-passage', chamberExit),
    portal('suit-entry', 'entry-passage', 'suits', lockerEntry),
  ],
  mid: [
    hatchway('suits', 'galley'),
    DOORWAYS.mid[1],
    { ...DOORWAYS.mid[2], id: 'medbay-rear', ...medEntry },
  ],
  service: [
    portal('store-entry', 'suits', 'crate-store', storesEntry),
    portal('cargo-entry', 'galley', 'cargo', cargoEntry),
    portal('shop-access', 'suits', 'shop', { at: [serviceHatch.at[0], -0.25, serviceHatch.at[2]], span: [0.88, 0.90], facing: PI }),
    portal('reactor-access', 'shop', 'engineering', { at: [reactorHatch.at[0], serviceDecks.shop - 0.25, reactorHatch.at[2]], span: [0.80, 0.72], facing: PI }),
  ],
};
