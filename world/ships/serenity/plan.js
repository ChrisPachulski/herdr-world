// Serenity's floor plan: how her rooms line up with her hull, where the owner stands outside, the
// doorway at the top of the cargo ramp, and every area, doorway, block and fitting of the inside.
// Every file in this folder reads its measurements from here and none changes them. The areas and
// doorways are written here, each under the file that builds it (AREAS.cargo, DOORWAYS.cargo, ...);
// serenity.js puts them together from here. The frame-by-frame design is in design.md.
//
// The room's coordinates: metres, the cargo bay's floor at y = 0, the middle of the cargo door's
// sill at the origin, the nose toward +z, port toward +x, as the hull has them. The hull is built at
// a little under a third of true size and the rooms at GROW times the hull, so a point in the hull
// is a point in the room once it is moved so the sill is at the origin and grown by GROW (toRoom and
// toShip below).
//
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), -PI / 2 toward +x.
//
// The ship as the show has her, fore to aft. Upper: the bridge in the head (BRIDGE), three steps up
// from the foredeck hall down the neck (HALL), the crew's hatches in its walls, the captain's bunk
// under it (BUNK); at the hall's aft end five steps down through an oval door into the galley
// (GALLEY), which sits over the cargo bay; from the galley's aft door a stair down to the aft hall
// (UP), which runs aft to the engine room in the round rear section. The cargo bay is two storeys
// in the belly: its floor (BAY) and the catwalks round it (UP), whose aft door opens on the aft
// hall. Under the aft hall, through the small oval door under the aft catwalk, the lower deck: the
// common area, the infirmary behind its angled window, the passenger dorms, and the steep stair up
// the port wall to the aft hall.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { SILL, DOOR, RAMP, rampY, SEAT, WINDOWS, onHead, hullHalf, GROW, stairSteps } from './lines.js';

export { GROW };
export const ORIGIN = SILL;  // the point of the hull that is the room's origin

///////////////
// Heights
///////////////

export const BAY = 0;        // the cargo bay's floor and the lower deck
export const UP = 4.2;       // the bay's catwalks, the aft hall and the engine room
export const GALLEY = 7.0;   // the galley, over the cargo bay
export const HALL = 8.0;     // the foredeck hall down the neck, five steps up from the galley
export const BRIDGE = 8.45;  // the bridge, three steps up from the hall
export const BUNK = 5.5;     // the captain's bunk, under the hall
export const EYE = 1.7;      // the owner's eye over the floor
export const CLIMB = 0.45;   // the highest step the feet take
export const OFF = 0.28;     // how far a floor stops short of a wall across it, so the eye keeps clear of it

///////////////
// The doorway at the top of the ramp, and how the room lines up with the hull
///////////////

// The doorway is the cargo door, its sill the ramp's hinge line. It faces forward, down the ramp
// (`out`, a bearing in the hull). `half` and `high` are the opening's half width and height in hull
// metres; `hollow` the space behind it that shows the bay from outside, kept inside the belly.
// `storey`: the bunk and the hall run over the doorway and are not the way out.
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, 0],
  out: 0,
  turn: 0,
  scale: GROW,
  half: 1.35,
  high: DOOR.high,
  hollow: { wide: 3.8, high: 4.0, deep: 5.8 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// How far the inside of the hull reaches either side of the middle at room z and height y, `inset`
// hull metres inside its skin: the half width of a room there, before its own walls.
export const wall = (z, y, inset = 0.12) => {
  const [, hy, hz] = toShip([0, y, z]);
  return hullHalf(hz, hy, inset) * GROW;
};

// The ramp's tread in the room, past the sill: falling forward as it does in the hull.
export const rampFloor = (z) => -RAMP.slope * z;

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the belly, too low to walk under, the rear section and its skid, and the engine pods on
// their pylons, which the feet go round; where boarding brings the owner to stand, under the neck
// a few paces past the ramp's foot, looking up it into the cargo door with the head overhead; the
// way round to there from the aisle, past the starboard bow; and how far away walking gets them out.
const STAND = [0, EYE, 7.0];
export const PORCH = {
  stand: STAND,
  look: [0, 2.2, 3.5],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= RAMP.half && z >= SILL[2] - 0.3 && z <= RAMP.foot) {
      if (open >= 0.97) return rampY(z);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (rampY(z) > CLIMB || z < SILL[2]) return null;
    }
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, -1.3], half: [4.0, 4.65] },   // the belly, sitting low on the deck
    { at: [0, -8.0], r: 4.5 },                            // the rear bulb and the skid under it
    { kind: 'rect', at: [6.6, -7.6], half: [2.4, 2.8] },  // the engine pods on their pylons, level
    { kind: 'rect', at: [-6.6, -7.6], half: [2.4, 2.8] },
  ],
  via: [[-11, EYE, 9], [-4, EYE, 9.5]],
  away: 18,
  hint: 'Walk up the ramp, or press F to lower it',
};

///////////////
// The helm
///////////////

// The pilot's seat, in the room: the right-hand (starboard) one of the two at the front of the
// bridge, each behind its own horseshoe of console, its eye 1.2 m over the bridge's floor, looking
// out through the glass.
export const HELM = {
  eye: toRoom(SEAT.eye),
  look: toRoom(SEAT.look),
  stand: [-0.95, BRIDGE, 12.15],
};
export const COPILOT = { eye: [0.95, BRIDGE + 1.2, HELM.eye[2]], look: [0.95, HELM.look[1], HELM.look[2]], stand: [0.95, BRIDGE, 12.15] };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the eye
// is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; `facing`
// 1 for a seat looking forward, -1 for one looking aft.
export const seatBlocks = ([x, z], wide = 0.6, facing = 1) => [
  { at: [x, z - facing * 0.2], half: [wide / 2 + 0.1, 0.15] },
  { at: [x, z + facing * 0.195], half: [wide / 2 + 0.1, 0.145] },
  { at: [x - wide / 2 + 0.03 + 0.02, z], half: [wide / 2 - 0.09, 0.07] },  // the arms, in to the eye's gap
  { at: [x + wide / 2 - 0.03 - 0.02, z], half: [wide / 2 - 0.09, 0.07] },
];

///////////////
// The bridge's windows, in the room
///////////////

// The old band of windows, as lines.js keeps it (WINDOWS), in the room's coordinates, for the bridge
// as first built: `at(bearing, y, out)` is the point at room height y on the bearing, `out` room
// metres beyond the hull's skin. The glass as the show has it is lines.js GLASS: panes set in the
// head's upper slope, found with onSkin and brought into the room with toRoom.
const roomY = (y) => (y - SILL[1]) * GROW;
export const BAND = {
  from: toRoom([0, 0, WINDOWS.from])[2],
  posts: WINDOWS.posts,
  sill: roomY(WINDOWS.sill),
  head: roomY(WINDOWS.head),
  upper: { low: roomY(WINDOWS.upper.low), high: roomY(WINDOWS.upper.high), panes: WINDOWS.upper.panes },
  at: (bearing, y, out = 0) => toRoom(onHead(bearing, SILL[1] + y / GROW, out / GROW)),
};

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers. [x, y, z] unless said; `at` of a block is [x, z].
export const LAYOUT = {
  // cargo.js: the cargo bay, its catwalks and the way in.
  door: [0, 0, 0],                                                         // the middle of the sill, inside
  bay: { fore: -0.15, aft: -8.8, clear: 0.5, walls: 4.55, ceiling: 6.7 },  // its front wall (the cargo door's), its aft wall, the lattice walls' half width and the ceiling under the galley
  innerDoors: { z: -0.45, half: 1.95, high: 3.9 },                         // the two leaves inside the ramp, sliding apart into the walls
  rampControl: [2.6, 1.3, -0.7],                                           // the ramp's panel, on the port side of the inner doors
  aftStation: [-1.38, 0, -2.53],                                           // the bay's loading console beside the aft runner
  stairs: { x: [3.0, 3.8], foot: -3.0, head: -7.4 },                       // a stair down each side wall from the aft catwalk, its foot forward; x is the port one's, mirrored to starboard
  catwalk: { fore: -0.15 - OFF, inner: 3.9, outer: 4.64, side: [-1.6, -7.4], aft: [-7.4, -8.55], landing: [-7.4, -8.55], clear: 0.3 },
  runner: { edges: [0.2, 0.72], landing: -0.65 },                           // the two grates across the bay and the outer ramp
  airlock: { at: [4.5, 0, -5.6], facing: -Math.PI / 2, r: 1.0 },           // the 7G oval airlock door in the port wall, its rim proud of the lattice
  lowerDoor: { at: [0, BAY, -8.95], half: 0.6, high: 2.2 },                // the small oval door under the aft catwalk, to the lower deck
  aftDoor: { at: [0, UP, -8.95], half: 0.6, high: 2.1 },                   // the oval door off the aft catwalk into the aft hall
  mule: { at: [-2.2, 0, -4.4], half: [0.75, 1.35], facing: Math.PI },      // the crew's hover-mule, starboard, nose forward
  crates: [{ at: [3.87, -1.22], half: [0.42, 0.51] }, { at: [-3.7, -1.9], half: [0.45, 0.6] }, { at: [-1.4, -8.0], half: [0.6, 0.4] }],
  bench: { at: [1.6, 0, -7.6], half: [0.35, 0.9] },                        // Jayne's weight bench, port, along the bay
  hoop: { rim: [0, 3.05, -7.2], spot: [0, 0, -3.4], ball: [1.0, -3.9] },   // the tub hoop on chains from the aft catwalk's rail, facing forward, the free-throw spot, and where the ball lies
  shuttles: { z: -3.5, high: UP, names: ['SHUTTLE 1', 'SHUTTLE 2'] },      // a hatch in each side catwalk's wall, port then starboard
  bayLamps: [[0, 6.4, -2.0], [0, 6.4, -6.5], [0, 3.6, -1.2], [0, 2.6, -8.4]],
  // galley.js: the foredeck hall, the captain's bunk and the galley.
  hall: { half: 1.3, walk: 0.95, aft: 0.3, fore: 10.0, steps: [10.0, 10.2, 10.4, 10.6], ceiling: 10.4 },  // the hall down the neck (its louvred walls, and where the feet keep), its aft end at the galley's steps, and its three steps up to the bridge
  hatches: {                                                                                               // the crew's hatches, low in the hall's walls
    captain: { at: [-1.3, HALL, 2.0], name: 'CAPTAIN' },
    washZoe: { at: [1.3, HALL, 2.0], name: 'WASH & ZOE' },
    kaylee: { at: [1.3, HALL, 6.0], name: 'KAYLEE' },
    jayne: { at: [-1.3, HALL, 6.0], name: 'JAYNE' },
  },
  hallLamps: [[0, 10.2, 3.0], [0, 10.2, 7.5]],
  bunk: { x: [-2.55, -0.25], z: [0.6, 3.4], bed: { at: [-2.0, 2.2], half: [0.5, 1.05], sit: [-1.65, 2.25] }, desk: { at: [-0.6, 3.0], half: [0.3, 0.35] }, ladder: [-0.6, 1.3], lamp: [-1.4, 7.3, 1.2] },
  galley: { fore: -1.0, aft: -8.8, half: 3.4, clear: 0.5, ceiling: 9.5, steps: [-1.0, 0.3] },  // fore and aft walls, the floor's half width, and the five steps rising forward from its fore door to the hall
  table: { at: [0, -4.4], half: [0.55, 1.45], chairs: 0.6 },                                   // the long wooden table, and how far its chairs stand out from it
  headChair: [0, -2.55],                                                                       // the chair at the table's forward end, looking aft down it
  kitchen: { at: [-2.95, -4.6], half: [0.4, 2.0] },                                            // the kitchen run on the starboard wall
  lockers: { at: [3.05, -4.6], half: [0.3, 1.8] },                                             // the lockers on the port wall
  pillar: [-0.75, GALLEY, -8.35],                                                              // the pillar beside the aft door, painted with flowers
  corner: { at: [1.6, -7.9], half: [1.3, 0.4] },                                               // the sitting corner at the aft end: a padded bench round a low table
  galleyLamps: [[0, 9.2, -3.4], [0, 9.2, -5.6]],
  galleyStair: { x: [-2.3, -1.3], top: -10.0, foot: -13.4 },                                   // from the landing past the galley's aft door, level with the galley, down to the aft hall, starboard
  // infirmary.js: the lower deck, the aft hall and the engine room.
  lower: { fore: -8.95, aft: -15.0, clear: 0.35, ceiling: 3.9 },
  infirmary: { x: [-4.0, -1.1], z: [-9.3, -12.4], gap: [-10.2, -11.2] },     // behind its angled window at x = -0.9, its door the gap
  medBed: { at: [-2.6, -10.9], half: [0.45, 1.0] },
  medMonitor: [-3.4, 1.6, -9.6],
  couch: { at: [1.0, -12.0], half: [0.8, 0.35] },
  lowTable: { at: [0.78, -11.01], half: [0.46, 0.41] },
  dormHall: { x: [-0.65, 1.35], z: [-12.6, -14.7] },
  dorm: { x: [-3.3, -1.35], z: [-13.05, -14.6], door: [-13.4, -14.2] },     // the one passenger dorm walked into, starboard
  dorms: [[1.55, 0, -13.2], [1.55, 0, -14.3], [-1.3, 0, -13.8]],            // the dorms' amber-paned doors: two shut on the port side, the open one starboard
  lowerLamps: [[-2.5, 3.4, -10.8], [0.9, 3.4, -11.0]],
  stair: { x: [2.2, 3.2], foot: -10.0, head: -13.6 },                       // the steep port stair, rising aft from the lower deck to the aft hall; its foot far enough aft of the bay's bulkhead for a floor before the door in its partition
  aftHall: { fore: -8.95, aft: -14.32, x: [-2.4, 3.3] },
  engine: { fore: -14.4, aft: -20.5, clear: 0.35 },
  core: { at: [0, 5.7, -19.7], r: 1.4, long: 0.5, rail: [1.8, 0.6] },       // the dark spoked core turning before the aft wall's disc, about the ship's long axis
  hammock: { at: [-3.1, 5.3, -17.2], ends: [-16.2, -18.2] },                // Kaylee's hammock, slung fore and aft on the starboard side
  workbench: { at: [3.10, -17.35], half: [0.4, 0.9] },
  lever: [1.3, 5.3, -15.0],                                                 // the engine's panel and its lever, by the door
  engineLamps: [[0, 7.6, -17.0], [1.8, 7.0, -15.2]],
  // bridge.js: the bridge.
  bridge: { aft: 10.6, fore: 13.75, clear: 0.3 },                                                    // the floor stops short of the nose, where the glass comes down to the consoles
  pilot: [HELM.eye[0], HELM.eye[2]],                                                                 // the pilot's seat, [x, z] of the seated eye
  copilot: [COPILOT.eye[0], COPILOT.eye[2]],
  consoles: [{ at: [-0.95, 13.72], half: [0.8, 0.42] }, { at: [0.95, 13.72], half: [0.8, 0.42] }],  // the two horseshoes, one before each seat
  throttle: { at: [0, 13.25], half: [0.18, 0.3] },                                                   // the pedestal between the seats
  stations: [{ at: [1.75, 11.3], half: [0.3, 0.55] }, { at: [-1.75, 11.3], half: [0.3, 0.55] }],
  monitor: [0, 9.0, 14.2],
  dinos: [-0.75, 9.32, 13.62],                                                                       // Wash's dinosaurs, on the pilot's console
  bridgeLamps: [[0, 10.4, 11.6], [0, 9.0, 13.9]],
};

///////////////
// Floors
///////////////

const PI = Math.PI;
const box = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2] });
const rect = (at, half) => ({ kind: 'rect', at, half });
const round = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// A block from x0 to x1 and z0 to z1 with a hole `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the hole: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.06) {
  const [xa, xb, za, zb] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)];
  return [box(xa, xb, za, ez - g), box(xa, xb, ez + g, zb), box(xa, ex - g, ez - g, ez + g), box(ex + g, xb, ez - g, ez + g)];
}

// How far a floor at height y may reach either side at z before `clear` is taken off: the nearer of
// the wall just over the floor and the wall at the eye, so where the hull leans in over the floor the
// eye is kept off it too.
const reach = (z, y) => Math.min(wall(z, y + 0.3), wall(z, y + EYE + 0.1));

// A floor across the hull from z0 to z1 (z0 the forward), at height y, kept `clear` off its walls
// and never wider than `cap` either side of the middle.
function across(z0, z1, y, clear, cap = Infinity, steps = 8) {
  const side = [];
  for (let i = 0; i <= steps; i += 1) {
    const z = z0 + ((z1 - z0) * i) / steps;
    side.push([round(Math.max(0.3, Math.min(cap, reach(z, y) - clear))), round(z)]);
  }
  return { kind: 'poly', points: [...side, ...side.slice().reverse().map(([x, z]) => [-x, z])] };
}

// One side catwalk, along the wall from `inner` out to it.
function sideWalk(side, inner, [z0, z1], clear) {
  const outer = [z0, (z0 + z1) / 2, z1].map((z) => [round(side * Math.min(LAYOUT.catwalk.outer, reach(z, UP) - clear)), round(z)]);
  return { kind: 'poly', points: [[side * inner, z0], ...outer, [side * inner, z1]], y: UP };
}

// A flight of `n` steps from y0 at z0 to y1 at z1, its treads level: the height at z.
function flight(z, z0, z1, y0, y1, n) {
  const k = clamp(Math.floor(((z - z0) / (z1 - z0)) * (n + 1)), 0, n);
  return y0 + ((y1 - y0) * k) / n;
}
// A stair as one slope, from y0 at z0 to y1 at z1: the height at z.
const slope = (z, z0, z1, y0, y1) => y0 + (y1 - y0) * clamp((z - z0) / (z1 - z0), 0, 1);

// The bay's stairs, down each side wall from the aft catwalk to their foot forward on the bay floor.
const { stairs: S, catwalk: C, bay: BY } = LAYOUT;
const treadAt = (z, z0, z1, y0, y1) => {  // a stair's floor: the top of the tread the feet are over (kit.js stair)
  const n = stairSteps(y1 - y0);
  return y0 + ((y1 - y0) * clamp(Math.round(clamp((z - z0) / (z1 - z0), 0, 1) * n), 0, n - 1)) / n;
};
const treadStart = (z0, z1, y0, y1) => z0 + ((z1 - z0) * 0.5) / stairSteps(y1 - y0);  // the front edge of the first tread
const bayStair = (z) => treadAt(z, S.foot, S.head, BAY, UP);
const underStair = treadStart(S.foot, S.head, BAY, UP);

// The port stair from the lower deck, rising aft to the aft hall.
const { stair: P } = LAYOUT;
const lowerStair = (z) => treadAt(z - 0.005, P.foot, P.head, BAY, UP);  // a hair toward the head, so a tread starts at its drawn front edge and never on the floor before it
const underLower = treadStart(P.foot, P.head, BAY, UP) + 0.02;

// The galley's stair down to the aft hall, and its five steps up to the hall.
const { galleyStair: GS, galley: G } = LAYOUT;
const galleyStair = (z) => treadAt(z, GS.foot, GS.top, UP, GALLEY);
const galleySteps = (z) => flight(z, G.steps[0], G.steps[1], GALLEY, HALL, 5);

// The hall's three steps up to the bridge.
const hallSteps = (z) => flight(z, LAYOUT.hall.steps[0], LAYOUT.hall.steps[3], HALL, BRIDGE, 3);

// Where the floors either side of a bulkhead across the room stop.
const INNER_FACE = LAYOUT.innerDoors.z - 0.15;
const shuttleStep = Math.min(wall(LAYOUT.shuttles.z, UP + 0.05), wall(LAYOUT.shuttles.z, UP + 2.25)) - 0.14;
const AFT_WALL = LAYOUT.lowerDoor.at[2];  // the bay's aft bulkhead, the doors through it on both its decks
const AH = LAYOUT.aftHall;
const E = LAYOUT.engine;
const L = LAYOUT.lower;
const galleyConnector = [
  { ...box(GS.x[0] + 0.1, GS.x[1] - 0.15, G.aft, GS.top), y: GALLEY },
  { ...box(GS.x[0] + 0.1, GS.x[1] - 0.15, GS.top, GS.foot), floor: (x, z) => galleyStair(z) },
];
const shuttleStops = [-1, 1].map((side) => rect([side * shuttleStep, LAYOUT.shuttles.z], [0.2, 0.8]));
const aftSillLights = [-1, 1].map((side) => rect([side * 0.95, AH.aft + 0.3], [0.22, 0.22]));
const galleyWellEdge = box(GS.x[1] - 0.02, GS.x[1] + 0.14, AH.fore + 0.2, GS.foot + 0.12);
export const AFT_SCREEN = { x: 2.06, fore: -9.28, aft: -13.05, returnX: 1.78, returnZ: -13.48 };

// The engine room's hammock and workbench, the captain's bed and the galley's table.
const { hammock: H, workbench: W, table: T } = LAYOUT;
const B = LAYOUT.bunk.bed;
const tableBlock = rect(T.at, [T.half[0] + T.chairs, T.half[1] + 0.35]);

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  cargo: [
    {
      id: 'bay',
      name: 'The cargo bay',
      zone: 'bay',
      budget: 96100,
      lights: 4,
      spawn: { at: [0, BAY, -2.2], facing: 0 },
      shapes: [
        // The bay floor, cut away under the stairs, and inside the cargo door the vestibule between
        // the inner doors and the sill, walked only while the doors are open; past the sill the top
        // of the ramp; aft, the way to the small door down to the lower deck.
        { ...across(INNER_FACE - OFF, BY.aft + OFF, BAY, BY.clear, BY.walls - 0.3), y: BAY, holes: [-1, 1].map((side) => box(side * (S.x[0] - 0.15), side * (S.x[1] + 0.02), underStair, BY.aft + OFF - 0.1)) },  // under each stair, aft to the drums
        { ...box(-LAYOUT.innerDoors.half + 0.1, LAYOUT.innerDoors.half - 0.1, INNER_FACE - OFF - 0.02, 0), y: BAY, door: true },
        { ...box(-0.34, 0.34, BY.aft + OFF + 0.02, AFT_WALL - 0.001), y: BAY },
        { ...box(-1.85, 1.85, 0, 0.45), floor: (x, z) => rampFloor(z), door: true },
      ],
      blocks: [
        rect([LAYOUT.mule.at[0], LAYOUT.mule.at[2]], LAYOUT.mule.half),
        box(4.16, 4.56, -1.94, -2.24),
        box(4.16, 4.56, -3.00, -3.31),
        ...LAYOUT.crates.map((crate) => rect(crate.at, crate.half.map((h) => h + 0.2))),
        rect([LAYOUT.bench.at[0], LAYOUT.bench.at[2]], LAYOUT.bench.half.map((h) => h + 0.1)),
        rect([LAYOUT.rampControl[0], LAYOUT.rampControl[2] - 0.15], [0.22, 0.22]),                                    // the ramp panel's pedestal
        rect([LAYOUT.aftStation[0], LAYOUT.aftStation[2]], [0.22, 0.21]),
        ...[-1, 1].map((side) => box(side * (S.x[1] + 0.02), side * (BY.walls + 0.2), underStair, BY.aft + OFF - 0.1)),  // outboard of each stair, out to the wall: the floor goes on under it, not walked
        ...[-1, 1].map((side) => box(side * (LAYOUT.innerDoors.half - 0.4), side * LAYOUT.innerDoors.half, INNER_FACE - OFF - 0.02, 0)),  // the inner doors' pockets
        rect(LAYOUT.hoop.ball, [0.2, 0.2]),  // the ball, where it lies
      ],
      anchors: {
        door: { at: LAYOUT.door, facing: PI },
        rampControl: { at: [LAYOUT.rampControl[0] - 0.6, BAY, LAYOUT.rampControl[2] - 0.6], facing: -PI / 2 },
        spot: { at: LAYOUT.hoop.spot, facing: 0 },
        stairFoot: { at: [-(S.x[0] + S.x[1]) / 2, BAY, S.foot + 0.3], facing: 0 },
        lowerDoor: { at: [0, BAY, BY.aft + 0.6], facing: 0 },
      },
    },
    {
      id: 'catwalk',
      name: 'The catwalks',
      zone: 'bay',
      budget: 6000,
      lights: 0,
      spawn: { at: [0, UP, -0.9], facing: 0 },
      shapes: [
        { ...across(C.fore, C.side[0] + 0.06, UP, C.clear, C.outer), y: UP },
        sideWalk(1, C.inner, [C.side[0] + 0.08, C.side[1]], C.clear),
        sideWalk(-1, C.inner, [C.side[0] + 0.08, C.side[1]], C.clear),
        { ...across(C.aft[0], C.aft[1], UP, C.clear, C.outer), y: UP },
        { ...box(-0.34, 0.34, C.aft[1] + 0.02, AFT_WALL - 0.001), y: UP },
        ...[-1, 1].map((side) => ({ ...box(side * (S.x[0] + 0.1), side * (S.x[1] - 0.1), S.foot, S.head), floor: (x, z) => bayStair(z) })),
        ...[-1, 1].map((side) => ({ ...box(side * (S.x[1] - 0.15), side * (C.inner + 0.05), S.head + 0.45, S.head), y: UP })),
      ],
      blocks: [
        ...shuttleStops,
        ...[-1, 1].map((side) => box(side * (S.x[1] - 0.15), side * (C.inner + 0.05), S.head + 0.45, S.head)),  // the gap between each stair's head and its side catwalk
      ],
      anchors: {
        fore: { at: [0, UP, -0.9], facing: 0 },
        aft: { at: [0, UP, -8.0], facing: 0 },
        starboardStair: { at: [-(S.x[0] + S.x[1]) / 2, UP, S.head - 0.3], facing: PI },
        portShuttle: { at: [wall(LAYOUT.shuttles.z, UP + 1) - 0.8, UP, LAYOUT.shuttles.z], facing: -PI / 2 },
        starboardShuttle: { at: [-(wall(LAYOUT.shuttles.z, UP + 1) - 0.8), UP, LAYOUT.shuttles.z], facing: PI / 2 },
      },
    },
  ],
  galley: [
    {
      id: 'hall',
      name: 'The foredeck hall',
      zone: 'hall',
      budget: 19300,
      lights: 2,
      spawn: { at: [0, HALL, 4.5], facing: PI },
      shapes: [
        { ...box(-LAYOUT.hall.walk, LAYOUT.hall.walk, LAYOUT.hall.aft + 0.25, LAYOUT.hall.fore), y: HALL },
        { ...box(-0.37, 0.37, LAYOUT.hall.aft, LAYOUT.hall.aft + 0.27), y: HALL },  // through the door's rim
        { ...box(-0.55, 0.55, LAYOUT.hall.steps[0], LAYOUT.hall.steps[3]), floor: (x, z) => hallSteps(z) },
      ],
      anchors: {
        bridge: { at: [0, HALL, 9.6], facing: PI },
        galley: { at: [0, HALL, 0.7], facing: 0 },
        captain: { at: [-0.4, HALL, LAYOUT.hatches.captain.at[2]], facing: PI / 2 },
      },
    },
    {
      id: 'bunk',
      name: "The captain's bunk",
      zone: 'bunk',
      budget: 9500,
      lights: 1,
      spawn: { at: [-1.15, BUNK, 2.0], facing: PI / 2 },
      shapes: [{ ...box(LAYOUT.bunk.x[0] + 0.1, LAYOUT.bunk.x[1] - 0.2, LAYOUT.bunk.z[0] + 0.3, LAYOUT.bunk.z[1] - 0.15), y: BUNK }],
      blocks: [
        ...pierced(B.at[0] - B.half[0], B.at[0] + B.half[0], B.at[1] - B.half[1], B.at[1] + B.half[1], B.sit, 0.03),  // the bed, round where its edge is sat on
        rect(LAYOUT.bunk.desk.at, LAYOUT.bunk.desk.half),
        rect(LAYOUT.bunk.ladder, [0.3, 0.22]),  // the ladder's foot
        rect([-1.45, 1.8], [0.22, 0.42]),       // the ladder's rails, down the well (galley.js RUNG)
        box(-1.29, -0.93, 3.07, 3.29),         // under the hanging coat
      ],
      anchors: { ladder: { at: [-1.15, BUNK, 2.0], facing: PI / 2 } },
    },
    {
      id: 'galley',
      name: 'The galley',
      zone: 'galley',
      budget: 67500,
      lights: 2,
      spawn: { at: [1.1, GALLEY, -2.0], facing: 0 },
      shapes: [
        { ...box(-0.37, 0.37, G.fore - OFF - 0.02, G.steps[1]), floor: (x, z) => galleySteps(z) },  // through the fore door and up the five steps to the hall
        { ...across(G.fore - OFF, G.aft + 0.22, GALLEY, G.clear, G.half - 0.2), y: GALLEY },
        { ...box(GS.x[0] + 0.07, GS.x[1] + 0.25, G.aft + 0.24, G.aft), y: GALLEY },                      // to the aft door
      ],
      blocks: [
        tableBlock,
        rect([LAYOUT.kitchen.at[0], LAYOUT.kitchen.at[1] + 0.12], [LAYOUT.kitchen.half[0], LAYOUT.kitchen.half[1] + 0.12]),  // with the shelves over it
        rect([LAYOUT.lockers.at[0], LAYOUT.lockers.at[1] + 0.12], [LAYOUT.lockers.half[0], LAYOUT.lockers.half[1] + 0.12]),
        rect([LAYOUT.corner.at[0] + 0.15, LAYOUT.corner.at[1] - 0.25], [LAYOUT.corner.half[0] + 0.15, LAYOUT.corner.half[1] + 0.25]),  // out to the aft wall and the cushion's end
        { at: [LAYOUT.pillar[0], LAYOUT.pillar[2]], r: 0.4 },
        ...pierced(-0.35, 0.35, LAYOUT.headChair[1] - 0.2, LAYOUT.headChair[1] + 0.4, LAYOUT.headChair, 0.03),  // the head chair, its seat and back, round its seated eye
        box(GS.x[1] - 0.15, GS.x[1] + 0.32, G.aft + 0.26, G.aft),             // beside the aft door, its rim
        rect([-2.6, -2.6], [0.25, 0.15]),                                    // the kitchen shelves' forward end
      ],
      anchors: {
        table: { at: [0, GALLEY, LAYOUT.headChair[1] + 0.5], facing: 0 },
        fore: { at: [0, GALLEY, G.fore - 0.6], facing: PI },
        aft: { at: [(GS.x[0] + GS.x[1]) / 2, GALLEY, G.aft + 0.6], facing: 0 },
      },
    },
  ],
  infirmary: [
    // First of these, so the port stair both it and the lower deck have a floor on counts as the hall's.
    {
      id: 'afthall',
      name: 'The aft hall',
      zone: 'aft',
      budget: 9900,
      lights: 0,
      spawn: { at: [0.1, UP, -11.0], facing: 0 },
      shapes: [
        {
          ...box(AH.x[0] + 0.1, AH.x[1], AH.fore - OFF - 0.1, AH.aft + OFF),
          y: UP,
          holes: [box(P.x[0] + 0.14, P.x[1] - 0.14, P.foot + 0.2, P.head + 0.15), box(GS.x[0] - 0.12, GS.x[1], AH.fore + 0.2, GS.foot + 0.12)],
        },
        { ...box(-0.4, 0.4, AH.fore - OFF - 0.12, AH.fore), y: UP },  // through the wall's thickness at the oval door
        galleyConnector[0],
        { ...box(P.x[0] + 0.1, P.x[1] - 0.1, P.foot, P.head + 0.15), floor: (x, z) => lowerStair(z) },
        galleyConnector[1],
      ],
      blocks: [
        ...aftSillLights,
        box(P.x[0] - 0.02, P.x[0] + 0.14, P.foot + 0.2, P.head + 0.15),     // either side of the port stair's well, the floor not walked
        box(P.x[1] - 0.14, P.x[1] + 0.12, P.foot + 0.2, P.head + 0.15),
        galleyWellEdge,
        rect([P.x[1] - 0.1, P.foot - 0.1], [0.12, 0.12]),                    // the port stair's foot, by its door's jamb
      ],
      anchors: {
        stairHead: { at: [(P.x[0] + P.x[1]) / 2, UP, P.head - 0.3], facing: PI },
        galleyStair: { at: [(GS.x[0] + GS.x[1]) / 2, UP, GS.foot - 0.4], facing: PI },
        engine: { at: [0, UP, AH.aft + 0.6], facing: 0 },
      },
    },
    {
      id: 'lower',
      name: 'The common area',
      zone: 'lower',
      budget: 30700,
      lights: 1,
      spawn: { at: [0.6, BAY, -10.0], facing: 0 },
      shapes: [
        { ...box(-0.65, P.x[1] + 0.1, L.fore - OFF - 0.1, LAYOUT.dormHall.z[0]), y: BAY, holes: [box(P.x[0], P.x[1] + 0.2, underLower, LAYOUT.dormHall.z[0] - 0.2)] },
        { ...box(-0.3, 0.3, L.fore - OFF - 0.12, L.fore), y: BAY },  // through the wall's thickness at the small door
        // The port stair over again, the aft hall's to walk on: it is drawn with this deck, whose door
        // at its foot is behind the eye on the way up, and what the feet stand on must stay on show.
        { ...box(P.x[0] + 0.14, P.x[1] - 0.14, P.foot, P.head + 0.15), floor: (x, z) => lowerStair(z) },
      ],
      blocks: [
        rect(LAYOUT.couch.at, LAYOUT.couch.half),
        rect(LAYOUT.lowTable.at, LAYOUT.lowTable.half),
        { at: [1.98, -12.3], r: 0.32 },                                                                           // the red stool
        box(LAYOUT.dormHall.x[1], P.x[1] + 0.1, LAYOUT.dormHall.z[0] + 0.2, LAYOUT.dormHall.z[0]),                // along the dorm hall's wall
        box(P.x[0] - 0.15, P.x[0], underLower, LAYOUT.dormHall.z[0] - 0.2),                                       // beside the port stair's rail
        box(1.65, P.x[0] + 0.12, P.foot + 0.1 + OFF, P.foot - 0.18),                                              // the partition at the port stair's foot, either side of its door, OFF short of its face
        box(P.x[1] - 0.12, P.x[1] + 0.15, P.foot + 0.1 + OFF, P.foot - 0.18),
      ],
      anchors: {
        infirmary: { at: [-0.4, BAY, (LAYOUT.infirmary.gap[0] + LAYOUT.infirmary.gap[1]) / 2], facing: PI / 2 },
        stair: { at: [(P.x[0] + P.x[1]) / 2, BAY, P.foot + 0.4], facing: 0 },
      },
    },
    {
      id: 'infirmary',
      name: 'The infirmary',
      zone: 'lower',
      budget: 12000,
      lights: 1,
      spawn: { at: [-1.7, BAY, -10.6], facing: PI / 2 },
      shapes: [
        { ...box(LAYOUT.infirmary.x[0] + 0.15, LAYOUT.infirmary.x[1] - 0.05, LAYOUT.infirmary.z[0] - 0.4, LAYOUT.infirmary.z[1] + 0.45), y: BAY },  // clear of the counters and cabinets at either end
        { ...box(LAYOUT.infirmary.x[1] - 0.1, -0.55, LAYOUT.infirmary.gap[0] - 0.1, LAYOUT.infirmary.gap[1] + 0.1), y: BAY },  // its door in the window wall
      ],
      blocks: [
        rect(LAYOUT.medBed.at, LAYOUT.medBed.half),
        ...[LAYOUT.infirmary.gap[0], LAYOUT.infirmary.gap[1]].map((z) => rect([-0.88, z], [0.33, 0.2])),  // the door's jambs
      ],
      anchors: { bed: { at: [-1.7, BAY, LAYOUT.medBed.at[1]], facing: PI / 2 } },
    },
    {
      id: 'dorms',
      name: 'The passenger dorms',
      zone: 'lower',
      budget: 6000,
      lights: 0,
      spawn: { at: [0.3, BAY, -13.6], facing: 0 },
      shapes: [
        { ...box(LAYOUT.dormHall.x[0], LAYOUT.dormHall.x[1], LAYOUT.dormHall.z[0], LAYOUT.dormHall.z[1]), y: BAY },
        { ...box(LAYOUT.dorm.x[0], LAYOUT.dorm.x[1], LAYOUT.dorm.z[0], LAYOUT.dorm.z[1]), y: BAY },
        { ...box(LAYOUT.dorm.x[1] - 0.05, LAYOUT.dormHall.x[0] + 0.05, LAYOUT.dorm.door[0], LAYOUT.dorm.door[1]), y: BAY },  // the open dorm's door
      ],
      blocks: [
        ...[[LAYOUT.dorm.door[0], LAYOUT.dorm.door[0] - 0.18], [LAYOUT.dorm.door[1] + 0.22, LAYOUT.dorm.door[1]]].map(([z0, z1]) => box(LAYOUT.dorm.x[1] - 0.05, LAYOUT.dormHall.x[0] + 0.05, z0, z1)),  // its frame's jambs
        box(-3.5, -2.6, -14.8, -12.85), rect([-1.65, -13.1], [0.3, 0.25])],  // the bunk along the hull's side, and the little table
      anchors: { dorm: { at: [-2.2, BAY, -13.8], facing: PI / 2 } },
    },
    {
      id: 'engine',
      name: 'The engine room',
      zone: 'engine',
      budget: 34100,
      lights: 2,
      spawn: { at: [0, UP, -15.4], facing: 0 },
      shapes: [
        { ...box(-0.4, 0.4, AH.aft + OFF + 0.02, E.fore - OFF - 0.02), y: UP },
        { ...across(E.fore - OFF, E.aft + OFF, UP, E.clear + 0.15, 4.8), y: UP },
      ],
      blocks: [
        rect([LAYOUT.core.at[0], LAYOUT.core.at[2]], [LAYOUT.core.rail[0], 0.75]),
        rect([-1.4, E.fore - OFF], [0.25, 0.12]),  // the pipe down the fore bulkhead, starboard of the door
        ...[-1, 1].map((side) => box(side * 1.75, side * 2.4, -20.35, -19.9)),  // the ribs standing out of the hull's lean
        ...pierced(H.at[0] + 0.2, -4.9, H.ends[0] - 0.12, H.ends[1] + 0.12, [H.at[0] + 0.05, H.at[2] + 0.35]),  // the hammock, from its posts out to the hull, round where its eye lies
        box(W.at[0] - W.half[0], 4.9, W.at[1] + W.half[1], W.at[1] - W.half[1]),                                // the workbench, out to the hull
      ],
      anchors: { core: { at: [0, UP, LAYOUT.core.at[2] + 1.4], facing: 0 } },
    },
  ],
  bridge: [
    {
      id: 'bridge',
      name: 'The bridge',
      zone: 'bridge',
      budget: 46000,
      lights: 2,
      spawn: { at: [0, BRIDGE, 11.4], facing: PI },
      shapes: [
        { ...across(LAYOUT.bridge.aft + 0.36, LAYOUT.bridge.fore - OFF, BRIDGE, LAYOUT.bridge.clear, 2.4), y: BRIDGE },  // the eye kept off the aft bulkhead's face
        { ...box(-0.5, 0.5, LAYOUT.bridge.aft - 0.05, LAYOUT.bridge.aft + 0.38), y: BRIDGE },                              // through the doorway from the hall's steps
      ],
      blocks: [
        ...seatBlocks(LAYOUT.pilot),
        ...seatBlocks(LAYOUT.copilot),
        rect(LAYOUT.throttle.at, LAYOUT.throttle.half),
        ...[-1, 1].map((side) => box(side * 2.05, side * 2.6, 11.7, 11.95)),  // the forward corners, where the glazing's frame leaves no floor drawn
        ...LAYOUT.consoles.map((console) => rect(console.at, console.half)),
        ...LAYOUT.stations.map((station) => rect(station.at, station.half)),
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        copilot: { at: COPILOT.stand, facing: PI },
      },
    },
  ],
};

// The doorways, under the file that builds each; `at` is the middle of the sill, `facing` the way
// through from the first area to the second. Every one between rooms is the show's oval pressure
// door in its thick rim (kit.js oval).
export const DOORWAYS = {
  cargo: [
    { id: 'bay-lower', between: ['bay', 'lower'], at: LAYOUT.lowerDoor.at, span: [1.2, 2.2], facing: 0 },
    { id: 'bay-aft', between: ['catwalk', 'afthall'], at: LAYOUT.aftDoor.at, span: [1.2, 2.1], facing: 0 },
  ],
  galley: [
    { id: 'galley-hall', between: ['galley', 'hall'], at: [0, GALLEY, G.fore], span: [1.2, 2.1], facing: PI },
    // The head of the five steps, where the galley's floor gives onto the hall's: so the hall is drawn
    // from the steps looking up them, the fore door then behind the eye.
    { id: 'galley-hall-top', between: ['galley', 'hall'], at: [0, HALL, LAYOUT.hall.aft], span: [1.6, 1.9], facing: PI },
    { id: 'hall-bridge', between: ['hall', 'bridge'], at: [0, BRIDGE, LAYOUT.bridge.aft], span: [1.6, 2.1], facing: PI },
    { id: 'hall-bunk', between: ['hall', 'bunk'], at: LAYOUT.hatches.captain.at, span: [0.9, 1.0], facing: PI / 2 },
    { id: 'galley-aft', between: ['galley', 'afthall'], at: [(GS.x[0] + GS.x[1]) / 2, GALLEY, G.aft], span: [1.1, 2.1], facing: 0 },
  ],
  infirmary: [
    { id: 'aft-engine', between: ['afthall', 'engine'], at: [0, UP, (AH.aft + E.fore) / 2], span: [1.2, 2.1], facing: 0 },
    { id: 'lower-aft', between: ['lower', 'afthall'], at: [(P.x[0] + P.x[1]) / 2, BAY, P.foot], span: [1.0, 2.4], facing: 0 },
    { id: 'lower-infirmary', between: ['lower', 'infirmary'], at: [-0.88, BAY, -10.7], span: [1.0, 2.15], facing: PI / 2 },
    { id: 'lower-dorms', between: ['lower', 'dorms'], at: [0.35, BAY, -12.6], span: [2.0, 2.1], facing: 0 },
  ],
  bridge: [],
};

///////////////
// Ladders
///////////////

// The captain's ladder, down from the hatch in the hall's starboard wall to the bunk and back up:
// where each climb sets the owner down, and the ladder's head it goes by.
export const LADDER = {
  down: { at: [-1.15, BUNK, 2.0], facing: PI / 2, seconds: 3.0, how: 'climb', from: [-1.3, HALL, 2.0], pitch: 0 },
  up: { at: [-0.2, HALL, 2.0], facing: PI, seconds: 3.0, how: 'climb', from: [-0.6, HALL - 0.3, 1.3] },
};

// New compartments use room metres. The doorway span is the clear opening and the facing is
// measured out of the connected room. The upper passage takes over the legacy galley stair when
// its builder fits the enclosure and lower turn.
export const AFT_PASSAGE = {
  x: [0.50, 1.86],
  center: 1.18,
  fore: LAYOUT.galley.aft,
  landing: -11.06,
  foot: -13.58,
  stairFoot: -13.32,
  turn: -13.28,
  hall: -13.89,   // how far aft its end wall and the turn's rim keep the feet in the hall behind it: the way across from the port stair
  sill: { fore: -8.8, aft: -9.02, half: 0.405, rise: 0.16 },
  side: [0.50, GALLEY, -10.02],
  serviceWall: -0.76,
  serviceChair: [-0.42, -9.77],
  turnFore: -13.07,
};
export const BERTH_ROWS = [-13.8, -15.5, -17.2, -18.9, -20.6];

// The first and last pressure sills of the kitchen sit on short grated stoops.
// The same treads support the walking floor and the drawn landings.
export const GALLEY_STOOPS = {
  fore: { x: 0, half: 0.53, direction: 1, treads: [[G.fore - OFF, 0.07], [G.fore - 0.14, 0.14]], end: G.fore + (G.steps[1] - G.fore) / 6 },
  aft: { x: AFT_PASSAGE.center, half: 0.62, direction: -1, treads: [[G.aft + 0.43, AFT_PASSAGE.sill.rise / 2], [G.aft + 0.22, AFT_PASSAGE.sill.rise]], end: G.aft },
};

export const GALLEY_FITTINGS = {
  pier: [0.30, GALLEY, -8.49],
  stool: [-2.23, -3.16],
  nook: [1.6, -7.86],
  nookShift: -3.03,
};

function galleyFloor(area) {
  const { center, sill } = AFT_PASSAGE;
  const shapes = [...area.shapes.slice(0, -1), { ...box(center - sill.half, center + sill.half, G.aft + 0.24, G.aft), y: GALLEY }].map((shape) => {
    const { y, floor, ...footprint } = shape;
    return {
      ...footprint,
      floor(x, z) {
        for (const { x: center, half, direction, treads, end } of Object.values(GALLEY_STOOPS)) {
          if (Math.abs(x - center) > half || (end - z) * direction < 0) continue;
          const tread = treads.findLast(([start]) => (z - start) * direction >= 0);
          if (tread) return GALLEY + tread[1];
        }
        return floor ? floor(x, z) : y;
      },
    };
  });
  const { lockers, pillar, corner } = LAYOUT;
  const { pier, stool, nook, nookShift } = GALLEY_FITTINGS;
  const oldJamb = (GS.x[1] - 0.15 + GS.x[1] + 0.32) / 2;
  const blocks = area.blocks.filter(({ at }) => !at || ![lockers.at[0], pillar[0], corner.at[0] + 0.15, oldJamb].includes(at[0]));
  return {
    ...area,
    shapes,
    anchors: { ...area.anchors, aft: { at: [center, GALLEY, G.aft + 0.60], facing: 0 } },
    blocks: [...blocks,
      { at: [pier[0], pier[2]], r: 0.36 },
      { at: stool, r: 0.25 },
      { at: [nook[0] + nookShift, nook[1]], r: 0.43 },
      box(0.13 + nookShift, 2.91 + nookShift, -8.16, G.aft),
      box(0.08 + nookShift, 0.79 + nookShift, -7.22, -8.16),
      box(2.33 + nookShift, 0.18, -7.18, G.aft),
      box(center + 0.66, center + 1.06, G.aft + 0.33, G.aft),
      box(-3.23, -2.32, -6.98, -6.25),
      box(-2.70, -2.39, -2.91, -2.63),
    ],
  };
}

const ovalWay = (id, from, to, at, span, facing) => ({ id, between: [from, to], at, span, facing });
const room = (id, name, budget, lights, at, facing, shapes, blocks = []) => ({
  id, name, zone: id, budget, lights, spawn: { at, facing }, shapes, blocks,
});
const airlockAt = [4.48, BAY, -2.62];
export const AIRLOCK_END = 5.89;
const airlockFloor = (x) => 0.36 * clamp((x - airlockAt[0]) / 1.18, 0, 1);
const airlock = room('airlock-7g', '7G pressure passage', 2400, 1, [4.95, airlockFloor(4.95), airlockAt[2]], -PI / 2, [
  { ...box(4.18, AIRLOCK_END - 0.26, airlockAt[2] - 0.36, airlockAt[2] + 0.36), floor: airlockFloor },
]);
const shuttles = [1, -1].map((side, i) => {
  const z = LAYOUT.shuttles.z;
  const entry = 5.36;  // on the shuttle side of the join, at the inboard edge of the compartment
  return room(`shuttle-${i + 1}`, LAYOUT.shuttles.names[i], i ? 5600 : 9200, 1, [side * entry, UP, z], -side * PI / 2, [
    { ...box(side * 4.57, side * 5.35, z - 0.285, z + 0.285), y: UP },
    { ...box(side * 5.57, side * 6.58, z - 1.57, z + 1.57), y: UP },
    { ...box(side * 5.30, side * 5.59, z - 0.285, z + 0.285), y: UP },
  ], [box(side * 6.40, side * 6.58, z - 1.58, z + 1.58)]);
});
export const CREW_CABINS = [
  { id: 'crew-washzoe', name: 'Wash and Zoe’s cabin', hatch: 'washZoe', x: [0.35, 2.5], z: [0.65, 3.43], y: 5.5 },
  { id: 'crew-kaylee', name: 'Kaylee’s cabin', hatch: 'kaylee', x: [0.35, 2.32], z: [5.30, 7.45], y: 5.98 },
  { id: 'crew-jayne', name: 'Jayne’s cabin', hatch: 'jayne', x: [-2.32, -0.35], z: [5.30, 7.45], y: 5.98 },
  { id: 'crew-spare', name: 'Crew cabin', x: [-2.32, -0.35], z: [3.63, 5.30], y: 5.83 },
];
export const CREW_JOIN = { x: -1, z: 5.30, half: 0.32, sill: CREW_CABINS[2].y };
const crew = CREW_CABINS.map(({ id, name, hatch, x, z, y }) => {
  const side = Math.sign(x[0]);
  const outside = side > 0 ? x[1] : x[0];
  const [lo, hi] = [...x].sort((a, b) => a - b);
  const shapes = [{ ...box(lo + 0.21, hi - 0.21, z[0] + 0.21, z[1] - 0.21), y }];
  if (id === 'crew-jayne' || id === 'crew-spare') {
    const edge = id === 'crew-jayne' ? z[0] + 0.30 : z[1] - 0.30;
    const { x: cx, z: seam, half, sill } = CREW_JOIN;
    shapes.push({ ...box(cx - half, cx + half, edge, seam + (id === 'crew-jayne' ? -0.015 : 0.015)), y: id === 'crew-jayne' ? sill : y });
  }
  const blocks = [box(outside, outside - side * 0.95, z[0], z[1])];
  if (hatch) {
    const center = LAYOUT.hatches[hatch].at[2];
    blocks.push(box(side * 1.41, side * 1.70, center - 0.47, center + 0.47));
  }
  return room(id, name, 3100, 1, [side * 0.85, y, (z[0] + z[1]) / 2], -side * PI / 2, shapes, blocks);
});
const { center: passageX, x: [passageLeft, passageRight], sill: upperSill, fore: passageFore, hall: behind,
  landing, foot: upperFoot, stairFoot, turn: upperTurn, turnFore, serviceWall, serviceChair } = AFT_PASSAGE;
const upperPassage = room('aft-upper', 'Aft passage from the galley', 9000, 1, [passageX, GALLEY, -9.45], 0, [
  { ...box(passageX - upperSill.half, passageX + upperSill.half, passageFore + 0.003, upperSill.aft - 0.001), y: GALLEY + upperSill.rise },
  { ...box(passageLeft + 0.13, passageRight - 0.2, upperSill.aft + 0.001, landing), y: GALLEY },
  { ...box(passageX - 0.45, passageX + 0.45, landing, stairFoot + 0.001), floor: (_, z) => treadAt(z, stairFoot, landing, UP, GALLEY) },
  { ...box(passageX - 0.52, passageX - 0.44, turnFore, stairFoot + 0.001), floor: (_, z) => treadAt(z, stairFoot, landing, UP, GALLEY) },
  { ...box(passageLeft + 0.13, passageRight - 0.13, stairFoot + 0.001, upperFoot), y: UP },
  { ...box(passageLeft - 0.33, passageX - 0.52, turnFore, upperFoot), y: UP },
]);
const aftRecess = room('aft-service', 'Aft side compartment', 1200, 0, [passageLeft - 0.48, GALLEY, -10.02], PI / 2, [
  { ...box(passageLeft + 0.16, passageLeft - 0.36, -10.34, -9.71), y: GALLEY },
  { ...box(passageLeft - 0.36, serviceWall + 0.18, -10.65, -9.74), y: GALLEY },
], [rect(serviceChair, [0.30, 0.25])]);

const dormExtension = room('dorm-extension', 'Passenger deck passage', 5500, 1, [0.25, BAY, -15.25], 0, [
  { ...box(-0.65, 1.35, -14.7, -21.38), y: BAY },
]);
const passengerCabins = BERTH_ROWS.flatMap((z, row) => [1, -1].flatMap((side) => {
  if ((!row || row === BERTH_ROWS.length - 1) && side < 0) return [];
  const id = `passenger-${row + 1}-${side > 0 ? 'port' : 'starboard'}`;
  const edge = side > 0 ? 1.35 : -0.65;
  const bulkhead = edge + side * 1.95;
  return [room(id, 'Passenger dorm', 2000, 0, [edge + side * 0.63, BAY, z], -side * PI / 2, [
    { ...box(edge - side * 0.06, edge + side * 0.42, z - 0.42, z + 0.42), y: BAY },
    { ...box(edge + side * 0.36, bulkhead, z - 0.68, z + 0.68), y: BAY },
  ], [box(bulkhead, bulkhead - side * 0.72, z - 0.76, z + 0.76)])];
}));
const service = room('bridge-service', 'Forward service landing', 1500, 1, [1.65, HALL, 9.15], -PI / 2, [
  { ...box(0.92, 2.32, 8.48, 9.98), y: HALL },
], [
  box(2.02, 2.32, 8.6, 9.8),
  box(1.85, 2.32, 8.48, 9.98),
  box(0.92, 2.32, 8.48, 8.66),
  box(0.92, 2.32, 9.79, 9.98),
  box(0.92, 1.71, 8.66, 8.92),
  box(0.92, 1.71, 9.38, 9.79),
]);

function passengerWay(area) {
  const [, , z] = area.spawn.at;
  const port = area.id.endsWith('-port');
  return ovalWay(`door-${area.id}`, z === BERTH_ROWS[0] ? 'dorms' : dormExtension.id, area.id,
    [port ? 1.35 : -0.65, BAY, z], [0.84, 2.02], port ? -PI / 2 : PI / 2);
}

// A part exports the IDs it has outfitted as FITTED. A planned room has no walkable floor in the
// live build until its deck, enclosing walls and doorway are built.
export const ADDITIONS = {
  cargo: {
    areas: [airlock, ...shuttles],
    doorways: [
      ovalWay('bay-7g', 'bay', airlock.id, airlockAt, [1.18, 2.18], -PI / 2),
      ...shuttles.map((area, i) => ovalWay(`catwalk-${area.id}`, 'catwalk', area.id,
        [(i ? -1 : 1) * 4.9, UP, LAYOUT.shuttles.z], [1.04, 2.08], i ? PI / 2 : -PI / 2)),
    ],
  },
  galley: {
    areas: crew,
    doorways: [
      ...CREW_CABINS.filter(({ hatch }) => hatch).map(({ id, hatch }) => {
        const { at } = LAYOUT.hatches[hatch];
        return ovalWay(`hall-${id}`, 'hall', id, at, [0.9, 1.0], at[0] > 0 ? -PI / 2 : PI / 2);
      }),
      ovalWay('crew-shared-well', 'crew-jayne', 'crew-spare', [-1, CREW_CABINS[3].y, 5.30], [0.9, 1.9], 0),
    ],
  },
  infirmary: {
    areas: [upperPassage, aftRecess, dormExtension, ...passengerCabins],
    doorways: [
      ovalWay('galley-upper-aft', 'galley', upperPassage.id, [passageX, GALLEY, passageFore], [1.16, 2.18], 0),
      ovalWay('upper-aft-hall', upperPassage.id, 'afthall', [passageLeft + 0.03, UP, upperTurn], [0.81, 2.1], PI / 2),
      ovalWay('upper-aft-service', upperPassage.id, aftRecess.id, AFT_PASSAGE.side, [1.04, 2.05], PI / 2),
      ovalWay('dorms-aft', 'dorms', dormExtension.id, [0.35, BAY, -14.7], [1.6, 2.1], 0),
      ...passengerCabins.map(passengerWay),
    ],
  },
  bridge: {
    areas: [service],
    doorways: [ovalWay('hall-forward-service', 'hall', service.id, [1.3, HALL, 9.15], [0.9, 2.04], -PI / 2)],
  },
};

export function fittedPlan(name, fitted) {
  const extension = ADDITIONS[name];
  const built = new Set([...Object.values(AREAS).flat().map(({ id }) => id), ...fitted]);
  const hasPassage = fitted.has(upperPassage.id);
  const areas = AREAS[name].map((area) => {
    if (area.id === 'galley') return galleyFloor(area);
    if (area.id === 'catwalk') {
      const blocks = area.blocks.filter((block) => !shuttles.some((shuttle, i) => fitted.has(shuttle.id) && block === shuttleStops[1 - i]));
      return { ...area, blocks };
    }
    if (area.id !== 'afthall' || !hasPassage) return area;
    const [deck, ...shapes] = area.shapes.filter((shape) => !galleyConnector.includes(shape));
    const [lowerWell] = deck.holes;
    const upperWell = box(passageLeft + 0.15, passageRight + 0.05, landing + 0.08, upperFoot);
    const blocks = area.blocks.filter((block) => block !== galleyWellEdge && !aftSillLights.includes(block));
    blocks.push(box(AFT_SCREEN.x - 0.36, AFT_SCREEN.x + 0.23, AFT_SCREEN.fore + 0.16, AFT_SCREEN.aft - 0.18));
    blocks.push(box(passageLeft - 0.24, passageLeft + 0.17, AH.fore + 0.05, turnFore));
    blocks.push(box(passageLeft - 0.17, passageRight + 0.22, upperFoot, behind));   // the passage's end wall and the rim of its turn's door
    blocks.push(box(passageRight, passageRight + 0.22, AFT_SCREEN.aft - 0.18, behind));                      // and its port wall
    for (const side of [-1, 1]) blocks.push(box(side * 0.34, side * 0.55, AH.fore, AH.fore - 0.20));
    return {
      ...area,
      shapes: [{ ...deck, holes: [lowerWell, upperWell] }, ...shapes],
      blocks,
      anchors: { ...area.anchors, galleyStair: { at: [passageX, UP, upperTurn - 0.09], facing: PI } },
    };
  });
  return {
    AREAS: [...areas, ...extension.areas.filter(({ id }) => fitted.has(id))],
    DOORWAYS: [
      ...DOORWAYS[name].filter(({ id }) => id !== 'galley-aft' || !hasPassage),
      ...extension.doorways.filter(({ between }) => between.every((id) => built.has(id))),
    ],
  };
}

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  cargo: 118700,
  galley: 107300,
  infirmary: 123900,
  bridge: 47500,
  entry: 3000,       // what is hung round the hull outside while boarding
  seen: 203400,
};

// The aft monitor's camera, on a mast over the port shoulder looking back at the drive, in the hull:
// the ring of its panels and the flare bursting off it fill the picture.
export const SCREEN = { at: [1.6, 8.6, -4.0], look: [0, 3.9, -12.2], fov: 55, hangarHz: 12 };
