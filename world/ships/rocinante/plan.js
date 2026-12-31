// The Rocinante's floor plan: how its rooms line up with its hull, where the owner stands outside,
// the doorway of the crew airlock, and every area, hatchway, block, seat, ladder and fitting of the
// inside. Every file in this folder reads its measurements from here and none changes them. The
// areas and hatchways are written here, each under the file that builds it (AREAS.airlock,
// DOORWAYS.airlock, ...); that file hands them on as its own AREAS and DOORWAYS, and rocinante.js puts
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
// The ship is a tower: its decks are stacked from the drive up to the nose. Bottom to top: the
// airlock deck (the lock and the suit store), the galley, the crew deck, the medical bay, ops, and
// the cockpit in the nose; the machine shop, engineering and the reactor lie under the airlock deck.
// Each has its own way to the ladder and the lift: a recess (trunk.js) or the model's own.
//
// The inside follows the show and may be bigger than the hull. All six decks are modelled in
// Blender at the size their frames give them (LOCKERS, GALLEY, CABINS, MEDBAY, OPS, COCKPIT), so
// they stand out past the hull's lining, and the cockpit is over ops' roof, higher than the hull has it.
import { hullMap } from '../../floorplan.js';
import { SILL, DOOR, GANTRY, approachY, section } from './hull.js';
import { landedSite } from './approach.js';

export const GROW = 1.5;                            // room metres to one hull metre
export const ORIGIN = [0, SILL[1], 0];              // the point of the hull that is the room's origin

const PI = Math.PI;

///////////////
// Heights
///////////////

// Each deck's floor, bottom to top, and the order they are climbed in.
export const DECKS = {
  engineering: -9.7, shop: -6.2, landing: -5.02, platform: -4.96, mezzanine: -3.4,
  airlock: 0, galley: 3.5, cabins: 7.0, medbay: 10.9, ops: 14.72, gantry: 17.67, cockpit: 20.5,
};
export const ORDER = ['airlock', 'galley', 'cabins', 'medbay', 'ops', 'cockpit'];
export const NAMES = { airlock: 'the airlock deck', galley: 'the galley', cabins: 'the crew deck', medbay: 'the medical bay', ops: 'ops', cockpit: 'the cockpit' };
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take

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

// The room height of a height in the hull.
export const roomHeight = (y) => (y - ORIGIN[1]) * GROW;

// The inside of the hull at room height y, `inset` hull metres in from its skin, in room metres:
// its half beam, its dorsal and ventral faces and its chamfer.
export function wall(y, inset = 0.12) {
  const s = section(toShip([0, y, 0])[1]);
  return { hw: (s.hw - inset) * GROW, zf: (s.zf - inset) * GROW, zb: (s.zb + inset) * GROW, c: s.c * GROW };
}

// The corners [x, z] of an octagon `w`, going round.
export function octagon({ hw, zf, zb, c }, grow = 0) {
  const [w, f, b] = [hw + grow, zf + grow, zb - grow];
  return [[w - c, f], [w, f - c], [w, b + c], [w - c, b], [-w + c, b], [-w, b + c], [-w, f - c], [-w + c, f]];
}

const round = (v) => Math.round(v * 1000) / 1000;

///////////////
// The modelled decks
///////////////

// Points of a deck modelled in Blender, given in the model's own metres, carried into the room:
// `at` is where the model's origin is there, and the model is turned as it was modelled.
const placedAt = (at) => ([x, y, z]) => [round(x + at[0]), round(y + at[1]), round(z + at[2])];

///////////////
// The airlock deck
///////////////

// The airlock deck as blender/lockers.py models it, turned a quarter so its length, inboard along
// its own +z, runs along the room's +x, past a tube from the hull's doorway, and its own +x is the room's -z.
// The ladder and the lift are in the recess on its keel side. The door at its far end is
// shut for good.
const TUBE = 2.6;                                     // from the hull's doorway to the lock's outer doors, over which the eye comes down to the room's scale
const LOCKERS_AT = [THRESHOLD.room[0] + TUBE, 0, 0];
export const inLockers = ([x, y, z]) => [round(z + LOCKERS_AT[0]), round(y), round(-x)];
export const LOCKERS = {
  at: LOCKERS_AT,
  turn: PI / 2,
  tube: TUBE,
  outer: LOCKERS_AT[0],                                      // the plane of the lock's outer doors
  inner: inLockers([0, 0, 3.55])[0],                         // the plane of the lock's inner doors
  ladder: { at: inLockers([-2.7, 0, 5.875]), facing: 0 },    // out of the recess, looking across the suit store
  guns: [-3.17, 0, 4.38],                                     // the gun locker's back, in the model, on the wall by the recess
  hatch: { at: [-2.066, 5.165], half: [0.501, 0.501] },       // the lid in the deck down to the machine shop, in the model; it is shut but while it is worked, and walked over
  fromShop: { at: inLockers([-1.3, 0, 4.7]), facing: 0, seconds: 1.4, how: 'dip' },   // up out of that hatch, beside it
};

///////////////
// The machine shop and the reactor deck
///////////////

// The machine shop as blender/shop.py models it, its origin on the floor in its entry and its length
// along +z: the repair bay, six steps up to the working platform, the steep stair from that to the
// bridge and the mezzanine, and under them the machine hall. Its entry door is shut for good: the way
// up to the suit store is the ladder on the machine hall's wall, straight under that deck's hatch. The plate in the platform, a node of its own over its opening, is the hatch down to the
// reactor deck. It stays shut and is walked over: its pan lies a little under the platform's floor,
// and so does the landing between it and the stair's foot.
const SHOP_AT = [0, DECKS.shop, -6];
export const inShop = placedAt(SHOP_AT);
const SHOP_LADDER = 7.62;                           // along the hall, under the suit store's hatch and clear of the rack on the wall past it
const [LANDING_Y, PLATFORM_Y, BRIDGE_Y] = [DECKS.landing, DECKS.platform, DECKS.mezzanine].map((y) => round(y - DECKS.shop));
export const SHOP = {
  at: SHOP_AT,
  steps: { at: 1.30, half: 0.28, foot: 2.655, tread: 0.25, count: 6, rise: PLATFORM_Y / 6 },   // up to the platform
  hatch: { node: 'hatch', at: [0, PLATFORM_Y, 6.05], half: [0.521, 0.6], pan: 1.15 },
  stand: { at: inShop([0, 0, 0.75]), facing: PI },
  ladder: { at: [3.49, 0, SHOP_LADDER], wall: 3.813, high: 5.7 },    // its rungs, in the model, and the wall and the ceiling it stands to
  foot: { at: inShop([2.8, 0, SHOP_LADDER]), facing: PI * 0.65, seconds: 1.4, how: 'dip' },
  fromBelow: { at: inShop([0, PLATFORM_Y, 4.95]), facing: PI, seconds: 1.4, how: 'dip' },
  climb: {
    up: { at: inShop([0, BRIDGE_Y, 8.4]), from: inShop([0, LANDING_Y, 6.9]), facing: PI, turn: true, pitch: 0, seconds: 1.8, how: 'climb' },
    down: { at: inShop([0, LANDING_Y, 6.9]), from: inShop([0, BRIDGE_Y, 8.3]), facing: PI, turn: true, pitch: 0, seconds: 1.8, how: 'climb' },
  },
};

// The reactor deck as blender/engineering.py models it, its origin at the foot of the ladder, which
// stands under the shop's hatch, and its length along +z past the reactor.
const ENGINEERING_AT = [SHOP_AT[0] + SHOP.hatch.at[0], DECKS.engineering, SHOP_AT[2] + SHOP.hatch.at[2]];
export const inEngineering = placedAt(ENGINEERING_AT);
export const ENGINEERING = {
  at: ENGINEERING_AT,
  stand: { at: inEngineering([-0.8, 0, -0.4]), facing: PI, seconds: 1.4, how: 'dip' },
};

///////////////
// The galley
///////////////

// The galley as blender/galley.py models it, its origin on the floor in the entry at its keel end
// and its length along +z. Before the entry, toward the keel, is the landing with the ladder in its
// well and the lift's door. The dorsal cargo access is a room of its own through the door in the crew
// passage's side wall, built by service.js in its own metres and turned a quarter (inCargo), so that
// its own +z runs on through that door along the room's +x, its doorway a stride past it.
const GALLEY_AT = [-0.1, DECKS.galley, -0.4];
export const inGalley = placedAt(GALLEY_AT);
const CARGO_AT = [2.39, 0, 2.25];
const inCargo = ([x, y, z]) => [round(z + CARGO_AT[0]), round(y), round(-x + CARGO_AT[2])];
export const GALLEY = {
  at: GALLEY_AT,
  seat: { eye: inGalley([0.2, 1.3, 3.9]), look: inGalley([-0.7, 1.25, 8.5]), stand: inGalley([-0.1, 0, 3.25]) },  // the middle stool on the near side of the table
  well: { at: [-0.1, -1.65], half: [0.5, 0.75] },              // the ladder's, through the deck and the ceiling, in the model
  liftDoor: { at: [1.15, -1.3], half: 0.555 },
  cargoDoor: { at: [3.508, 1.7], half: 0.53, ajar: 0 },         // in the side wall, facing -x; `ajar` is how far it is open now (galley.js), and each room shows through it while it is
  stand: { at: inGalley([-0.1, 0, -0.45]), facing: PI },       // on the landing with the well behind, looking in through the entry
  lift: { at: inGalley([1.15, 0, -0.75]), facing: PI * 0.75 }, // out of the lift, turned toward the entry
  // Through the door and back, each from square on to it.
  toCargo: { at: inCargo([1.15, DECKS.galley, 1.85]), from: inGalley([2.95, 0, 1.7]), facing: -PI / 2, turn: true, pitch: 0, seconds: 2.2, how: 'climb' },
  fromCargo: { at: inGalley([2.85, 0, 1.7]), from: inCargo([0.95, DECKS.galley, 1.75]), facing: PI / 2, turn: true, pitch: 0, seconds: 2.2, how: 'climb' },
};

///////////////
// The crew deck
///////////////

// The crew deck as blender/cabins.py models it, its origin on the floor at the corridor's near end
// and its length along +z; the ladder stands in the corridor, over the galley's.
const CABINS_AT = [-0.1, DECKS.cabins, -9.75];
export const inCabins = placedAt(CABINS_AT);
export const CABINS = {
  at: CABINS_AT,
  // The rooms behind the doors that open: each one's door by the middle of its doorway on the
  // corridor's wall, its walls [x0, x1, z0, z1], and a place inside to stand. Holden and Naomi's is part of the
  // deck's own model, the others of blender/crewrooms.py's (`node`), in the same metres.
  rooms: {
    kamal: { door: [1.41, 0, 4.9], leaf: 'door_cabin_2', walls: [1.5, 4.2, 3.45, 5.85], node: 'cabin_kamal', stand: inCabins([2.5, 0, 4.65]) },
    burton: { door: [-1.41, 0, 4.9], leaf: 'door_cabin_6', walls: [-4.2, -1.5, 3.7, 6.1], node: 'cabin_burton', stand: inCabins([-2.5, 0, 4.9]) },
    head: { door: [-1.41, 0, 10.13], leaf: 'door_cabin_8', walls: [-3.6, -1.5, 9.32, 10.94], node: 'head', stand: inCabins([-2.3, 0, 10.06]) },
    holden: { door: [1.41, 0, 7.505], leaf: 'door_cabin_3', walls: [1.5, 5.0, 5.9, 10.11], stand: inCabins([2.4, 0, 8.2]) },
  },
  berth: { eye: inCabins([4.3, 1.0, 8.2]), look: inCabins([2.7, 1.05, 6.6]), stand: inCabins([3.3, 0, 7.8]) },
  stand: { at: inCabins([0, 0, 6.6]), facing: PI },          // before the ladder, looking down the corridor past it
  lift: { at: inCabins([0, 0, 11.7]), facing: 0 },
};

///////////////
// The medical bay
///////////////

// The medical bay as blender/medbay.py models it, its origin on the floor in the hatch at its keel
// end and its length along +z; put so the ladder behind that hatch climbs into ops' entry well. The
// owner lies back in the middle one of its three chairs, which face the port wall.
const MEDBAY_AT = [-0.22, DECKS.medbay, -1.09];
export const inMedbay = placedAt(MEDBAY_AT);
export const MEDBAY = {
  at: MEDBAY_AT,
  overhead: { at: [0.12, -0.56], half: [0.36, 0.48] },        // the way on up the ladder
  chair: { node: 'chair_2', eye: inMedbay([1.61, 1.38, 3.66]), look: inMedbay([-2.2, 1.6, 2.4]), stand: inMedbay([-0.4, 0, 3.63]) },
  stand: { at: inMedbay([0, 0, 0.8]), facing: PI },
};

///////////////
// The cockpit
///////////////

// The cockpit as blender/cockpit.py models it, its origin on the floor at the keel edge of the
// hatch it is climbed into by and its length along +z, to the wall of displays. The pilot's left is
// +x. Each couch: its node, its control, the eye in it, what it looks at and where it stands the
// owner up.
const COCKPIT_AT = [0, DECKS.cockpit, -1.75];
export const inCockpit = placedAt(COCKPIT_AT);
export const COCKPIT = {
  at: COCKPIT_AT,
  well: { at: [0, 0.5], half: [0.5, 0.5] },
  overhead: { at: [1.513, 0.724], half: [0.327, 0.416] },     // the hatch in the ceiling the ladder behind the second couch climbs to
  pilot: { node: 'couch_pilot', eye: inCockpit([0, 1.27, 2.74]), look: inCockpit([0, 1.56, 6]), stand: inCockpit([0.55, 0, 2.6]) },
  second: { node: 'couch_second', eye: inCockpit([1.48, 1.27, 2.65]), look: inCockpit([0.5, 1.45, 4.4]), stand: inCockpit([0.6, 0, 2.7]) },
  stand: { at: inCockpit([0, 0, 1.45]), facing: PI },
};
export const HELM = COCKPIT.pilot;

///////////////
// Ops
///////////////

// Ops as blender/ops.py models it, its origin on the floor in the entry door and its length along
// +z, and where that origin is in the room: turned as it was modelled, so its entry well lies over
// the medical bay's ladder well, its floor high enough that the wells' sides end on that deck's
// ceiling. Everything below is given in the model's own metres, and `inOps` carries it into the room.
const OPS_AT = [-0.1, DECKS.ops, -3.93];
export const inOps = placedAt(OPS_AT);
const GANTRY_Y = DECKS.gantry - DECKS.ops;

// A crash couch: the model's node, its side of the aisle (-1 port) and its place along it, its
// control, and where it puts the eye, facing its station on the wall, and stands them up.
const opsCouch = (id, node, side, z, control, label) => ({
  id, node, side, z, control, label,
  seat: { eye: inOps([side * 2.42, 1.30, z]), look: inOps([side * 12, 1.62, z]), stand: inOps([side * 1.15, 0, z]) },
});
export const OPS = {
  at: OPS_AT,
  well: { at: [0, 2.28], half: [0.53, 0.88] },
  couches: [
    opsCouch('command', 'couch_2', -1, 6.62, 'ops-couch', 'Command couch: strap in'),
    opsCouch('station', 'couch_4', -1, 5.20, 'ops-station', "Naomi's couch: strap in at engineering"),
    opsCouch('tactical', 'couch_3', 1, 5.20, 'ops-tactical', "The gunner's couch: strap in at point defence"),
    opsCouch('nav', 'couch_1', 1, 6.62, 'ops-nav', 'Nav couch: strap in'),
  ],
  plot: inOps([-0.22, 0.945, 8.08]),
  lift: { at: inOps([0, 0, 0.72]), facing: PI },
  // The ladders: up the companion ladder to the gantry and back down it; and from the gantry's far
  // end through to the cockpit, and back.
  climb: {
    up: { at: inOps([0, GANTRY_Y, 7.2]), from: inOps([0, 0, 4.3]), facing: PI, turn: true, pitch: 0, seconds: 2.4, how: 'climb' },
    down: { at: inOps([0, 0, 4.3]), from: inOps([0, GANTRY_Y, 7.0]), facing: PI, turn: true, pitch: 0, seconds: 2.4, how: 'climb' },
    cockpit: { ...COCKPIT.stand, seconds: 1.4, how: 'dip' },
    gantry: { at: inOps([0, GANTRY_Y, 9.0]), facing: 0, seconds: 1.4, how: 'dip' },
  },
};

///////////////
// Ladders and the lift
///////////////

// Where the ladder and the lift set the owner down on each deck, in front of the way they came by.
// The ladder is a short dip to the deck it goes to.
const LANDINGS = {
  airlock: { ladder: LOCKERS.ladder, lift: LOCKERS.ladder },
  galley: { ladder: GALLEY.stand, lift: GALLEY.lift },
  cabins: { ladder: CABINS.stand, lift: CABINS.lift },
  medbay: { ladder: MEDBAY.stand, lift: MEDBAY.stand },
  ops: { ladder: { at: inOps([0, 0, 3.62]), facing: PI }, lift: OPS.lift },
};
export const ladderTo = (deck) => ({ ...LANDINGS[deck].ladder, seconds: 1.4, how: 'dip' });

// The lift, stop by stop from the bottom: the middle of its door on the floor there, the way that
// looks out of it (`out`, a facing), and the deck's name as its signs have it. `hatch`: the opening
// is the ladder's too and stands open, its leaves shut across it only as the car comes and goes.
export const LIFTS = {
  airlock: { door: inLockers([-3.66, 0, 5.875]), out: 0, name: 'AIRLOCK', hatch: true },
  galley: { door: inGalley([GALLEY.liftDoor.at[0], 0, GALLEY.liftDoor.at[1]]), out: PI, name: 'GALLEY' },
  cabins: { door: inCabins([0, 0, 12.6]), out: 0, name: 'CREW DECK' },
  medbay: { door: inMedbay([0, 0, 0]), out: PI, name: 'MEDICAL', hatch: true },
  ops: { door: inOps([0, 0, 0]), out: PI, name: 'OPS' },
};
export const STOPS = Object.keys(LIFTS);
const CAR_IN = 0.76;                                // from a stop's door to the middle of the car standing there
export const carAt = (deck) => {
  const { door: [x, y, z], out } = LIFTS[deck];
  return [round(x + Math.sin(out) * CAR_IN), y, round(z + Math.cos(out) * CAR_IN)];
};
// A ride: into the car, up or down the trunk at 1.2 s a deck, eased at both ends, and out of it on
// the landing. The doors then take DOORS_OPEN more to open (spine.js).
export const DOORS_OPEN = 0.6;
export const rideSeconds = (from, to) => round(1.6 + 1.2 * Math.abs(STOPS.indexOf(to) - STOPS.indexOf(from)));
export const liftTo = (from, to) => ({ ...LANDINGS[to].lift, from: carAt(from), turn: true, pitch: 0, seconds: rideSeconds(from, to), how: 'climb' });

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)] });

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the gap: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.06) {
  return [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}



// A shape in a modelled deck's own metres, carried into the room, its origin there `at`.
const rectIn = (at) => (x0, x1, z0, z1) => rect(x0 + at[0], x1 + at[0], z0 + at[2], z1 + at[2]);
const polyIn = (at) => (points) => ({ kind: 'poly', points: points.map(([x, z]) => [round(x + at[0]), round(z + at[2])]) });
// The floor under an eye sat where the feet cannot walk.
const under = ([x, , z], y) => ({ ...rect(x - 0.06, x + 0.06, z - 0.06, z + 0.06), y });

// The airlock deck's floor: the tube and the outer doorway, walked only while the doors are open;
// the lock beside its cases, and through its inner doors the suit store round the bench and the gun
// locker, with the recess the ladder is in.
const LOCKERS_FLOORS = [
  { ...rect(THRESHOLD.room[0] - SILL_OVERLAP, LOCKERS_AT[0] + 0.185, -0.5, 0.5), y: 0, door: true },
  { kind: 'poly', points: [[-0.65, 0.185], [0.65, 0.185], [0.6, 0.45], [0.28, 0.7], [0.28, 2.95], [0.55, 3.1], [0.62, 3.95], [0.9, 4.15], [1.55, 4.2], [1.6, 6.05], [2.1, 6.15], [2.1, 6.6], [1.85, 6.75], [1.85, 7.3], [-2.75, 7.3],
    [-2.75, 6.42], [-3.45, 6.42], [-3.45, 5.33], [-2.5, 5.25], [-2.5, 4.0], [-1.65, 4.0], [-1.55, 4.3], [-1.0, 4.3], [-0.55, 3.95], [-0.5, 3.1], [-0.85, 2.7], [-0.85, 0.75]].map(([x, z]) => inLockers([x, 0, z])).map(([x, , z]) => [x, z]), y: 0 },
];

// The machine shop's floors: the repair bay, round the steps and along the platform's side to the
// machine hall under the mezzanine; the steps; the platform, with the hatch's pan and the landing
// before the stair's foot let into it; the bridge; and the mezzanine.
const shopPoly = polyIn(SHOP_AT);
const shopRect = rectIn(SHOP_AT);
const HATCH_PAN = shopRect(-0.45, 0.46, 5.5, 6.64);
const STAIR_LANDING = shopRect(-0.54, 0.55, 6.64, 7.3);
const SHOP_FLOORS = [
  { ...shopPoly([[-3.0, 0.4], [3.45, 0.4], [3.45, 4.0], [3.3, 4.2], [3.3, 10.4], [3.05, 10.5], [3.05, 12.2], [-3.05, 12.2], [-3.05, 10.5], [-3.35, 10.4], [-3.35, 8.35], [1.1, 8.35], [1.1, 7.45], [2.45, 7.3],
    [2.45, 4.2], [2.05, 3.95], [2.05, 2.5], [0.45, 2.5], [0.45, 3.7], [-0.95, 3.7], [-0.95, 2.55], [-1.65, 2.45], [-1.65, 1.28], [-3.0, 1.28]]),
    y: DECKS.shop, holes: [shopRect(-0.85, 1.05, 9.7, 12.4)] },                              // round the milling machine
  { ...shopRect(SHOP.steps.at - SHOP.steps.half, SHOP.steps.at + SHOP.steps.half, 2.5, 4.16),
    floor: (_, z) => DECKS.shop + SHOP.steps.rise * Math.min(SHOP.steps.count, Math.max(0, Math.floor((z - SHOP_AT[2] - SHOP.steps.foot) / SHOP.steps.tread + 1e-8) + 1)) },
  { ...shopPoly([[1.02, 4.16], [1.58, 4.16], [1.58, 4.35], [2.1, 4.4], [2.1, 7.0], [-1.45, 7.0], [-1.6, 6.58], [-2.1, 6.58], [-2.1, 4.4], [1.02, 4.35]]), y: DECKS.platform, holes: [HATCH_PAN, STAIR_LANDING] },
  { ...HATCH_PAN, y: round(DECKS.shop + SHOP.hatch.pan) },
  { ...shopRect(-0.54, 0.55, 6.64, 7.0), y: DECKS.landing },
  { ...shopRect(-0.28, 0.28, 8.12, 11.0), y: DECKS.mezzanine },
  { ...shopPoly([[-3.15, 11.0], [3.15, 11.0], [3.15, 11.4], [1.85, 11.4], [1.85, 12.2], [0.97, 12.18], [0.97, 11.38], [-0.95, 11.38], [-0.95, 12.2], [-1.85, 12.2], [-1.85, 11.4], [-3.15, 11.4]]), y: DECKS.mezzanine },
];

// The reactor deck's floor: the landing round the ladder and the case on it, and the walk from it
// round the reactor's near side as far as the pier.
const ENGINEERING_FLOORS = [
  { ...polyIn(ENGINEERING_AT)([[-0.88, -1.25], [0.16, -1.25], [0.16, -0.64], [-0.04, -0.62], [-0.04, -0.2], [-0.7, -0.2], [-0.72, 0.55], [-0.95, 0.88], [-1.9, 0.88], [-2.0, 1.1], [-2.2, 1.5], [-2.25, 1.9], [-2.2, 2.2], [-2.1, 2.45],
    [-2.3, 2.5], [-2.5, 2.1], [-2.5, 1.5], [-2.35, 1.2], [-2.1, 0.85], [-1.85, 0.5], [-1.5, 0.22], [-0.88, 0.2]]),
    y: DECKS.engineering, holes: [rectIn(ENGINEERING_AT)(-0.72, 0.02, -1.25, -0.66), rectIn(ENGINEERING_AT)(-0.62, -0.18, -0.45, -0.15)] },
];

// The galley's floor: the landing before the ladder's well and the lift, in at the entry, the mess and
// the crew passage beside it past the cargo door as far as its arch, round the table and its stools,
// and the kitchen's bay past it. Beyond the arch the passage leads nowhere, and is only looked into.
const GALLEY_FLOORS = [
  { ...polyIn(GALLEY_AT)([[-0.95, -0.72], [0.7, -0.72], [0.7, -1.0], [1.55, -1.0], [1.55, -0.32], [0.4, -0.32], [0.4, 0.5], [-0.4, 0.5], [-0.4, -0.32], [-0.95, -0.32]]), y: DECKS.galley },
  { ...polyIn(GALLEY_AT)([[-3.1, 0.45], [0.75, 0.45], [0.85, 0.8], [1.55, 0.8], [1.6, 0.45], [3.05, 0.45], [3.05, 4.7], [2.08, 4.7], [2.08, 4.6], [1.6, 4.05], [0.95, 3.7], [-0.35, 3.3], [-0.45, 3.15], [-0.95, 3.15],
    [-1.4, 3.4], [-1.8, 4.6], [-1.8, 5.1], [-1.4, 5.6], [-0.6, 5.88], [0.2, 5.88], [0.32, 6.1], [0.51, 6.12], [0.345, 7.1], [-0.2, 7.12], [-0.5, 7.4], [-0.6, 8.25], [-1.5, 8.25], [-2.25, 7.45], [-2.4, 6.2], [-2.58, 5.8],
    [-2.66, 5.5], [-2.7, 4.5], [-3.1, 4.4]]), y: DECKS.galley },
  under(GALLEY.seat.eye, DECKS.galley),
];

// The crew deck's floor: the corridor round the ladder, Holden and Naomi's cabin through its door
// between the seats, the berths and the desk; and through theirs Kamal's cabin, Burton's, and the head
// with its shower, whose grate is a step up.
const CABINS_FLOORS = [
  { ...polyIn(CABINS_AT)([[-0.8, 0.32], [0.8, 0.32], [0.8, 5.98], [0.69, 6.05], [0.69, 6.31], [0.8, 6.38], [0.8, 6.5], [1.0, 6.6], [1.0, 7.26], [2.6, 7.26], [2.9, 7.0], [3.2, 6.7], [3.2, 6.25], [3.6, 6.25], [3.6, 8.6], [3.57, 8.65], [3.57, 9.0], [1.78, 9.0], [1.78, 7.75], [1.0, 7.75],
    [1.0, 8.35], [0.8, 8.42], [0.62, 8.5], [0.55, 8.56], [0.55, 8.94], [0.8, 9.1], [0.8, 12.1], [-0.8, 12.1], [-0.8, 8.6], [-1.0, 8.5], [-1.0, 6.6], [-0.8, 6.5]]), y: DECKS.cabins,
  holes: [rectIn(CABINS_AT)(-0.56, 0.56, 7.5, 8.45), rectIn(CABINS_AT)(-0.4, 0.4, 8.45, 8.7), rectIn(CABINS_AT)(-0.62, 0.62, 7.88, 8.32)] },
  { ...polyIn(CABINS_AT)([[0.7, 4.72], [1.95, 4.72], [1.95, 4.2], [3.02, 4.2], [3.02, 5.05], [1.92, 5.05], [1.92, 5.08], [0.7, 5.08]]), y: DECKS.cabins },
  { ...polyIn(CABINS_AT)([[-0.7, 4.72], [-1.95, 4.72], [-1.95, 4.5], [-3.02, 4.5], [-3.02, 5.3], [-1.95, 5.3], [-1.95, 5.08], [-0.7, 5.08]]), y: DECKS.cabins },
  { ...polyIn(CABINS_AT)([[-0.7, 9.93], [-1.9, 9.93], [-2.0, 9.97], [-2.62, 9.97], [-2.7, 10.05], [-2.78, 10.05], [-2.78, 10.22], [-2.62, 10.22], [-2.42, 10.13], [-2.03, 10.13], [-1.92, 10.25], [-1.8, 10.33], [-0.7, 10.33]]), y: DECKS.cabins },
  { ...polyIn(CABINS_AT)([[-2.74, 10.05], [-3.0, 10.05], [-3.02, 9.92], [-3.12, 9.92], [-3.12, 10.33], [-3.02, 10.33], [-3.0, 10.22], [-2.74, 10.22]]), y: round(DECKS.cabins + 0.05) },
  under(CABINS.berth.eye, DECKS.cabins),
];

// The medical bay's floor: the hatch, the length of the room before the chairs, and the bays between them.
const MEDBAY_FLOORS = [
  { ...rectIn(MEDBAY_AT)(-0.2, 0.2, -0.3, 0.45), y: DECKS.medbay },
  { ...polyIn(MEDBAY_AT)([[-1.7, 0.42], [1.8, 0.42], [1.8, 0.66], [0.9, 0.66], [0, 1.06], [-0.1, 1.85], [0.35, 2.07], [0.8, 2.27], [1.6, 2.3], [1.6, 2.83], [1.0, 2.88], [0.8, 2.98], [0, 3.2], [-0.12, 3.43],
    [-0.12, 3.98], [0.1, 4.18], [0.8, 4.42], [1.9, 4.46], [1.9, 5.1], [1.7, 5.2], [1.7, 5.65], [0.8, 5.7], [0.1, 5.88], [-0.1, 6.1], [-0.1, 6.65], [-1.7, 6.65]]), y: DECKS.medbay },
  under(MEDBAY.chair.eye, DECKS.medbay),
];

// The cockpit's floor: from the hatch through the ring frames, by the gap between the couches to
// the displays, along under them and back down the port side.
const COCKPIT_FLOORS = [
  { ...polyIn(COCKPIT_AT)([[0.32, 1.08], [0.32, 1.28], [0.5, 1.32], [0.5, 1.75], [0.42, 1.85], [0.42, 2.08], [0.605, 2.15], [0.605, 3.2], [0.7, 3.32], [0.92, 3.32], [0.92, 4.0], [1.6, 4.0], [1.6, 4.14],
    [-1.22, 4.14], [-1.24, 3.95], [-1.4, 3.83], [-1.6, 3.55], [-1.6, 1.15], [-1.42, 1.15], [-1.42, 2.22], [-1.24, 2.32], [-1.2, 2.62], [-1.12, 2.74], [-0.94, 2.84], [-0.7, 2.98], [-0.65, 3.2], [-0.65, 3.95], [-0.45, 4.0], [0.5, 4.0], [0.56, 3.0], [0.5, 2.9], [0.5, 2.25], [0.3, 2.12],
    [-0.1, 2.02], [-0.3, 1.8], [-0.5, 1.72], [-0.5, 1.32], [-0.32, 1.28], [-0.32, 1.08]]), y: DECKS.cockpit },
  ...[COCKPIT.pilot, COCKPIT.second].map(({ eye }) => under(eye, DECKS.cockpit)),
];

// Ops' floors: the grated aisle with its well and the open floor panel cut out of it, wide
// between the stations and narrower where the walls lean in at either end; the side deck by the
// couches either side, a step up over the lit strips; and the gantry over the far end, back to the
// bulkhead behind its two seats. `opsRect` takes the model's metres; a block `onDeck` or `onGantry`
// stops only the feet on that floor. Each block reaches far enough past what it stands for that the
// eye stays clear of it.
const opsRect = rectIn(OPS_AT);
const opsPoly = polyIn(OPS_AT);
const onDeck = (block) => ({ ...block, high: DECKS.ops + 1 });
const onGantry = (block) => ({ ...block, low: DECKS.ops + 1 });
const wellOf = ({ at: [x, z], half: [w, l] }) => opsRect(x - w, x + w, z - l, z + l);
const PORT_SIDE = [[-0.24, 6.75], [-0.24, 7.2], [-0.55, 7.35], [-0.66, 7.95], [-0.86, 8.12], [-0.86, 10.45]];
const OPS_FLOORS = [
  { ...opsPoly([[-1.1, 0.45], [1.1, 0.45], [1.1, 3.4], [1.55, 3.95], [1.55, 7.5], [1.1, 8.3], [1.1, 10.75], [-1.1, 10.75], [-1.1, 8.3], [-1.55, 7.5], [-1.55, 3.95], [-1.1, 3.4]]),
    y: DECKS.ops, holes: [wellOf(OPS.well), opsRect(-1.48, -0.58, 0.80, 1.64)] },
  ...[-1, 1].map((side) => ({ ...opsRect(side * 1.55, side * 2.55, 3.95, 7.5), y: DECKS.ops + 0.092 })),
  { ...opsPoly([...PORT_SIDE, ...PORT_SIDE.map(([x, z]) => [-x, z]).reverse()]), y: DECKS.gantry },
];
const couchBlocks = ({ side, z, seat: { eye } }) => pierced(...[1.62, 3.5].map((x) => side * x + OPS_AT[0]).sort((a, b) => a - b), z - 0.48 + OPS_AT[2], z + 0.54 + OPS_AT[2], [eye[0], eye[2]]);
const OPS_BLOCKS = [
  ...OPS.couches.flatMap(couchBlocks),
  ...[-1, 1].map((side) => opsRect(side * 2.15, side * 3.5, 3.5, 4.45)),   // the netted cases by the lens panels
  opsRect(-0.72, 0.72, 1.24, 3.24),                                        // the entry well and its rail
  opsRect(-1.6, -0.46, 0.66, 1.80),                                        // the open floor panel, its lid stood up beside it
  opsRect(-0.88, -0.10, 9.48, 10.0),                                       // the end of the ladder hung from the gantry, at the eye's height; the lid under it is walked over
  opsRect(-0.68, 0.68, 4.72, 6.24),                                        // the companion ladder
  opsRect(-0.90, 0.46, 7.5, 8.62),                                         // the plot table
].map(onDeck).concat([
  opsRect(-0.86, -0.18, 9.80, 10.45), opsRect(0.42, 1.10, 9.80, 10.45),    // the two seats on the gantry, at the desks along its end
].map(onGantry));

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  get service() { return REBUILD_AREAS.service; },
  shop: [
    {
      id: 'shop',
      name: 'Machine shop',
      zone: 'shop',
      budget: 49000,
      lights: 10,
      spawn: SHOP.stand,
      shapes: SHOP_FLOORS,
      blocks: [],
      anchors: {
        entry: SHOP.stand,
        bench: { at: inShop([-2.8, 0, 1.0]), facing: PI / 2 },
        hatch: SHOP.fromBelow,
        mill: { at: inShop([0, 0, 9.2]), facing: PI },
      },
    },
  ],
  engineering: [
    {
      id: 'engineering',
      name: 'Engineering and reactor',
      zone: 'engineering',
      budget: 46000,
      lights: 10,
      spawn: ENGINEERING.stand,
      shapes: ENGINEERING_FLOORS,
      blocks: [],
      anchors: {
        ladder: ENGINEERING.stand,
        reactor: { at: inEngineering([-1.05, 0, 0.8]), facing: -PI / 2 },
      },
    },
  ],
  airlock: [
    {
      id: 'airlock',
      name: 'The airlock and the suit lockers',
      zone: 'airlock',
      budget: 58500,
      lights: 10,
      spawn: { at: inLockers([0, 0, 4.7]), facing: -PI / 2 },
      shapes: LOCKERS_FLOORS,
      blocks: [],
      anchors: {
        door: { at: inLockers([0, 0, 1.0]), facing: PI / 2 },
        lockers: { at: inLockers([1.3, 0, 6.0]), facing: 0 },
        ladder: LOCKERS.ladder,
        store: { at: inLockers([-0.1, 0, 7.1]), facing: -PI / 2 },
      },
    },
  ],
  galley: [
    {
      id: 'galley',
      name: 'The galley',
      zone: 'galley',
      budget: 50000,
      lights: 10,
      spawn: GALLEY.stand,
      shapes: GALLEY_FLOORS,
      blocks: [],
      anchors: {
        coffee: { at: inGalley([-1.3, 0, 7.9]), facing: PI * 0.75 },
        table: { at: GALLEY.seat.stand, facing: PI },
        comms: { at: inGalley([-2.3, 0, 3.6]), facing: PI / 2 },
      },
    },
  ],
  cabins: [
    {
      id: 'cabins',
      name: 'The crew deck',
      zone: 'cabins',
      budget: 80000,
      lights: 10,
      spawn: CABINS.stand,
      shapes: CABINS_FLOORS,
      blocks: [],
      anchors: {
        holden: { at: inCabins([2.4, 0, 8.2]), facing: PI },
        kamal: { at: inCabins([0.6, 0, 4.9]), facing: -PI / 2 },
        burton: { at: inCabins([-0.6, 0, 4.9]), facing: PI / 2 },
        head: { at: inCabins([-0.6, 0, 10.13]), facing: PI / 2 },
      },
    },
  ],
  medbay: [
    {
      id: 'medbay',
      name: 'The medical bay',
      zone: 'medbay',
      budget: 50000,
      lights: 10,
      spawn: MEDBAY.stand,
      shapes: MEDBAY_FLOORS,
      blocks: [],
      anchors: { autodoc: { at: inMedbay([-1.2, 0, 2.1]), facing: PI / 2 } },
    },
  ],
  ops: [
    {
      id: 'ops',
      name: 'Ops',
      zone: 'ops',
      budget: 52000,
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
      budget: 50000,
      lights: 10,
      spawn: COCKPIT.stand,
      shapes: COCKPIT_FLOORS,
      blocks: [],
      anchors: {
        helm: { at: COCKPIT.pilot.stand, facing: PI / 2 },
        hatch: { at: COCKPIT.stand.at, facing: 0 },
      },
    },
  ],
};

export const DOORWAYS = {
  airlock: [],
  service: [],
  shop: [],
  engineering: [],
  galley: [{
    id: 'cargo-door', between: ['galley', 'cargo'], at: inGalley([3.66, 0, GALLEY.cargoDoor.at[1]]), span: [1.06, 2.2], facing: PI / 2,
    seen: () => GALLEY.cargoDoor.ajar > 0,
  }],
  cabins: [],
  medbay: [],
  ops: [],
  cockpit: [],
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
// in the cockpit show, on the berth six times a second, since each of its pictures there is the whole
// hangar drawn again. In orbit it looks along the path.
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
  at: [0, 19.75, -1.2], look: [0, 60, -1.2], fov: 38, hangarHz: 6, views: landingViews,
  orbit: { at: [0, 19.0, 0.9], look: [0, 12, 30], fov: 50, views: landingViews },
};

// The ops plot, which shows the sessions; walking further than `reach` from it puts the list away.
export const MONITOR = OPS.plot;

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its hatchways may hold.
export const BUDGET = {
  spine: 13000,    // the lift's car, whose Blender model is 11,924 of them, and its signs and buttons on five decks
  airlock: 58500,  // the airlock and the suit store: its Blender model is 44,632 of them
  galley: 50000,   // the galley: its Blender model is 44,555 of them
  cabins: 80000,   // the crew deck: its Blender models are 44,937 of them and, behind three doors, 29,738
  medbay: 50000,   // the medical bay: its Blender model is 44,915 of them
  ops: 52000,      // ops: its Blender model is 44,797 of them
  cockpit: 50000,  // the cockpit: its Blender model is 44,888 of them
  service: 12000,  // the cargo access
  shop: 49000,     // the machine shop: its Blender model is 44,471 of them
  engineering: 46000,  // the reactor deck: its Blender model is 42,756 of them
  entry: 1500,       // what is hung round the hull outside while boarding
  seen: 186000,
};

// The small room service.js builds, in its own metres and stood `shift` away, turned by `turn`: the
// opening it is come in by, and its floor.
const cargoEntry = { at: [0.95, DECKS.galley + 1.1, 1.40], span: [1.05, 2.2], facing: 0 };
const cargoFloor = rect(0.10, 2.15, 1.40, 2.50);

export const REBUILD_LAYOUT = {
  cargo: { entry: cargoEntry, floor: { ...cargoFloor, y: DECKS.galley }, shift: CARGO_AT, turn: PI / 2 },
};
const cargoRect = (x0, x1, z0, z1) => {
  const [a, b] = [inCargo([x0, 0, z0]), inCargo([x1, 0, z1])];
  return rect(a[0], b[0], a[2], b[2]);
};

const targetArea = (id, name, budget, lights, spawn, shapes, blocks = [], zone = id, facing = 0) => ({
  id, name, zone, budget, lights, spawn: { at: spawn, facing }, shapes, blocks,
});

export const REBUILD_AREAS = {
  service: [
    targetArea('cargo', 'Dorsal cargo access', 4500, 2, GALLEY.toCargo.at, [{ ...cargoRect(0.10, 2.15, 1.62, 2.50), y: DECKS.galley }], [
      [1.7, 2.16, 1.75, 2.52], [0.10, 2.16, 2.20, 2.52], [0.10, 0.90, 1.40, 2.52], [1.24, 2.16, 1.40, 1.75],
    ].map((block) => cargoRect(...block)), 'cargo', PI / 2),
  ],
};