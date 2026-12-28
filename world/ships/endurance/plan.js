// The Endurance's floor plan: where the ship stands in the hangar and how its hull is laid out
// (the ring, the hub, the craft docked at it), the way aboard, how the rooms line up with the hull,
// and every area, doorway, block and fitting of the inside. Every file in this folder reads its
// measurements from here and none changes them. The areas and doorways are written here, each under
// the file that builds it (AREAS.command, DOORWAYS.command, ...); that file hands them on as its own
// AREAS and DOORWAYS, and endurance.js puts them together. The ship's design.md says which frames of
// the film, and which line of the deck plan (refs/endurance/plans), each number is read from.
//
// The hull's coordinates (contract.md): metres, +z toward the aisle, +y up, the deck at y = 0. The
// ring stands on its edge across the berth, facing the aisle, its hub HUB[1] over the deck. Module k
// of the ring sits k * 30 degrees round from the bottom of the wheel toward +x (round below). What
// each module is follows the labelled forward view of the plans (ROLES): the spoke's habitat at the
// bottom, a main engine and a landing pod either side of it, the cryo-lab three modules round toward
// -x, the command module (flight deck and comms) at the top, opposite the spoke.
//
// The way aboard is the film's, from the craft in: up the gantry stair behind the ring to the
// Ranger docked across the hub's aft face, through the hatch in its top, which faces aft; inside,
// the Ranger's airlock, its cockpit forward (+x, the Ranger's nose), and through the docking hatch
// toward its belly (+z) the hub's docking tube, at whose end the ladder runs down the spoke to the
// ring. There the modules are walked one into the next on the level, as the plans order them: from
// the spoke's habitat (its supply end at the ladder's foot, the crew's bunks beyond it toward +x),
// toward -x through the tunnel past the engine and the pod, the cryo-lab, the corridor past the
// other pod and engine, to the command module: its flight deck and its comms room.
//
// The room's coordinates: metres at the size of the film's sets, the middle of the Ranger's hatch
// sill at the origin, +z into the ship (the hull's +z), +x toward the Ranger's nose. The hull is
// drawn well under the film's size, so it fits its berth, but its hatch is a person's size; the
// rooms are GROW times the hull, so a point of the hull is a point of the room once it is moved so
// the sill is at the origin and grown by GROW (toRoom, toShip). The rooms keep to that map at the
// hatch; beyond it they are laid out as the owner walks them, and the windows show the hull from
// wherever the map puts the eye.
//
// A facing is a yaw: 0 looks toward -z (out of the hatch), PI toward +z (in, toward the hub),
// -PI / 2 toward +x (forward in the Ranger), PI / 2 toward -x (along the ring toward the command
// module).
//
//   craft (room y 0):     airlock x -1.1..1.1, cockpit x 1.1..4.5 (forward), tube z 2.4..6.6 (in)
//   ring (room y RING_Y): comms -34..-30 | lab -30..-22 | corridor -22..-16 | cryo -16..-8 |
//                         tunnel -8..-2 | junction -2..2 | bunks 2..5.6
import { hullMap } from '../../floorplan.js';

const PI = Math.PI;
const DEG = PI / 180;

export const GROW = 1.2;      // room metres to one hull metre
export const EYE = 1.7;       // the owner's eye over the floor
export const CLIMB = 0.45;    // the highest step the feet take
export const OFF = 0.28;      // how far a floor stops short of a wall across it, so the eye keeps clear of it
export const OFF_FITTED = 0.45; // the same where the walls carry netted bales, pouches and panels that stand out a hand's depth
export const CLEAR = 0.17;    // how far the feet keep from a jamb or a fitting at eye height

///////////////
// The hull: the ring, the hub and the docked craft (frames 01, 02, 03, 07, 08, 09)
///////////////

// The middle of the hub. The ring's mid-plane is z = HUB[2].
export const HUB = [0, 10, 4];

// The ring: twelve separate box modules round the hub, each with its long side radial (01: about
// 105 px along the ring by 180 px out from the hub against a 348 px outer radius), joined near
// their inner ends by short round joints. `ro` and `ri` are the modules' outer and inner faces
// from the hub's axis; `wide` their width along the ring and `deep` fore and aft, the plain ones a
// little fatter (01); `joint` the radius the joints run round, `jointR` their own radius.
export const RING = {
  ro: 9.6,
  ri: 5.6,
  wide: 2.6,
  deep: 2.0,
  plainWide: 2.8,
  plainDeep: 2.3,
  joint: 6.76,
  jointR: 0.42,
  chamfer: 0.55,  // the slope cut off each end in elevation (11), out from the hub
};
// What each module is, by the labelled forward view of the plans (plans.md, "Layout"), round from
// the spoke's module: a habitat (crew quarters, mess, supplies) at the spoke's foot; either side of
// it a main engine, then a landing pod; three round toward -x the cryo-lab (hibernation and sick
// bay), three round toward +x the second habitat; and opposite the spoke the command module (flight
// deck and comms). The plans' view is from ahead; ours is read from aft, where the boarded Ranger
// docks, which turns it round the other way and keeps the walked rooms on the side they were built.
export const ROLES = ['habitat', 'engine', 'pod', 'habitat', 'pod', 'engine', 'command', 'engine', 'pod', 'cryolab', 'pod', 'engine'];
// Which modules are plain white (01): the four main engines, as the plans colour them apart from
// the rest; the other eight carry the long double strip of grey panels. The engines' nozzle
// clusters are on their aft faces (12).
export const PLAIN = new Set(ROLES.flatMap((role, k) => (role === 'engine' ? [k] : [])));
export const KINDS = Array.from({ length: 12 }, (_, k) => (PLAIN.has(k) ? 'plain' : 'striped'));
// The one long spoke (01, 02, 03), from the hub to module 0 at the bottom of the wheel: plated
// cylinders of two diameters (06, 07), `from` and `to` metres out from the hub's axis.
export const SPOKE = { module: 0, r: 0.5, rThin: 0.36, from: 2.2, to: 5.6 };

// A point in the ring's plane, `deg` degrees round from the bottom of the wheel toward +x and `r`
// metres out from the hub, at `z` fore and aft.
export function round(deg, r, z = HUB[2]) {
  return [HUB[0] + r * Math.sin(deg * DEG), HUB[1] - r * Math.cos(deg * DEG), z];
}

// The hub: a dense charcoal cluster in the ring's plane (01, 13, 14), filling about half the hole,
// its drum `r` round and `deep` fore and aft; the docking ring on its aft face (15, 16).
export const HUBBOX = { r: 2.2, deep: 2.0 };
export const AFT_FACE = HUB[2] - HUBBOX.deep / 2;    // z of the hub's aft face, where the Ranger docks
export const FORE_FACE = HUB[2] + HUBBOX.deep / 2;   // z of its fore face, where the Lander lies

// The Ranger, the dark grey craft (07, 15, 16), docked by the ribbed cylinder on its belly to the
// docking ring on the hub's aft face, lying across it with its nose toward +x and its top, with the
// field of small windows, facing aft. `at` its middle; `long` along x, `wide` along y, `thick`
// fore and aft; `collar` the docking cylinder between its belly and the hub.
export const RANGER = { at: [0.4, HUB[1], 0], long: 7.0, wide: 3.0, thick: 1.3, collar: 0.3 };
RANGER.belly = AFT_FACE - RANGER.collar;            // z of its belly
RANGER.top = RANGER.belly - RANGER.thick;           // z of its top, where the hatch is
RANGER.at[2] = (RANGER.belly + RANGER.top) / 2;
RANGER.nose = RANGER.at[0] + RANGER.long / 2;       // x of its nose

// The hub holds two Rangers and two Landers (plans.md 6). The second Ranger is the first's twin,
// docked across the hub's fore face, its top facing fore: the craft of 08, 09 and 10, whose upper
// face carries the same field of angular window cut-outs as the one in shadow in 01 and 07. The
// Landers are the angular faceted grey pods either side of the docked craft (08, 09), where the
// plans draw them either side of the Ranger: in the ring's plane at either end of the hub, `half`
// their half sizes [along x, along y, fore and aft].
// The twin stands off the fore face on a taller docking collar, so its ribbed cylinder shows (15, 16).
export const RANGERS = [RANGER, { ...RANGER, collar: 0.75, at: [RANGER.at[0], HUB[1], FORE_FACE + 0.75 + RANGER.thick / 2] }];
RANGERS[1].belly = FORE_FACE + RANGERS[1].collar;
RANGERS[1].top = RANGERS[1].belly + RANGER.thick;
export const LANDERS = [-1, 1].map((side) => ({ at: [-2.06, HUB[1] + side * 2.42, FORE_FACE + 0.64], half: [0.96, 0.68, 0.72] }));

// The way aboard on the hull: the hatch in the Ranger's top, facing aft. `half` and `high` are
// the opening's half width and height; its corners are rounded `corner` at the head and `foot` at
// the sill.
export const OPENING = { half: 0.42, high: 1.95, corner: 0.3, foot: 0.08 };
export const SILL = [0, HUB[1] - OPENING.high / 2, RANGER.top];
// The hatch leaf hangs from a hinge at the opening's +x jamb and swings out toward the platform,
// to stand open beside the way in.
export const HATCH = { hinge: [OPENING.half + 0.06, SILL[1], RANGER.top - 0.05], open: 100 * DEG, thick: 0.06 };
export const BOARDING_PORT = { y: OPENING.high * 0.55, radius: 0.36, lip: 0.038, depth: 0.028 };

// The gantry stair behind the ring: ground equipment, plain grey. A platform at the sill's height
// before the hatch, and one straight flight from the deck up to it, coming from aft and +x so it
// stays behind the wheel seen from the aisle. `head` and `foot` are the flight's ends on the deck's
// plan, `wide` its width between the rails, `risers` its steps.
export const GANTRY = {
  deck: SILL[1],
  platform: { x: [-1.0, 1.2], z: [-3.2, RANGER.top] },
  head: [0.2, -2.9],
  foot: [8.6, -11.6],
  wide: 1.2,
  risers: 34,
  landing: 0.7,  // the flat top of the flight, squared to it, that the platform runs onto
};
GANTRY.long = Math.hypot(GANTRY.foot[0] - GANTRY.head[0], GANTRY.foot[1] - GANTRY.head[1]);
GANTRY.dir = [(GANTRY.foot[0] - GANTRY.head[0]) / GANTRY.long, (GANTRY.foot[1] - GANTRY.head[1]) / GANTRY.long];
GANTRY.rise = GANTRY.deck / GANTRY.risers;
GANTRY.run = (GANTRY.long - GANTRY.landing) / GANTRY.risers;

// Where a point [x, z] of the deck's plan lies against the flight: `along` metres down it from the
// head, `across` to one side of its middle.
export function flightAt(x, z) {
  const dx = x - GANTRY.head[0];
  const dz = z - GANTRY.head[1];
  return { along: dx * GANTRY.dir[0] + dz * GANTRY.dir[1], across: -dx * GANTRY.dir[1] + dz * GANTRY.dir[0] };
}
// The height of the flight's tread `along` metres down from its head: the landing at the deck's
// height, then a rise lower for every run.
export function flightY(along) {
  if (along >= GANTRY.long) return 0;
  if (along <= GANTRY.landing) return GANTRY.deck;
  return GANTRY.deck - GANTRY.rise * Math.min(GANTRY.risers, Math.max(1, Math.ceil((along - GANTRY.landing) / GANTRY.run - 1e-9)));
}

///////////////
// How the rooms line up with the hull
///////////////

export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, 0],
  out: PI,
  turn: 0,
  scale: GROW,
  half: OPENING.half,
  high: OPENING.high,
  hollow: { wide: 0.95, high: 2.0, deep: 1.1 },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// Half the way through the hatch the feet keep to, in hull metres.
export const PASSAGE = OPENING.half - CLEAR;

///////////////
// The rooms
///////////////

export const CRAFT = 0;                                            // the Ranger's deck and the hub's tube
export const RING_Y = toRoom([0, HUB[1] - RING.ro + 0.35, 0])[1];  // the ring modules' floors, on the rim at the bottom of the wheel

// Every room: x and z its inner walls, its floor and its ceiling; for the ring's rooms, the modules
// of the hull (ROLES) it is in. The ring's rooms share their aft and fore walls, RZ; the tunnel and
// the corridor, the passages through the modules between, are narrower, PZ.
export const RZ = [0.4, 6.0];
export const PZ = [1.2, 5.2];
const RING_ROOM = (x, z, name, modules) => ({ x, z, floor: RING_Y, ceiling: RING_Y + 2.4, name, modules });
export const ROOMS = {
  airlock: { x: [-1.1, 1.1], z: [0, 2.4], floor: CRAFT, ceiling: CRAFT + 2.35, name: "The Ranger's airlock" },
  cockpit: { x: [1.1, 4.5], z: [-0.4, 2.8], floor: CRAFT, ceiling: CRAFT + 2.3, name: "The Ranger's cockpit" },
  tube: { x: [-1.3, 1.3], z: [2.4, 6.6], floor: CRAFT, ceiling: CRAFT + 2.3, name: 'The docking tube' },
  bunks: RING_ROOM([2.0, 5.6], RZ, 'The crew quarters', [0]),
  junction: RING_ROOM([-2.0, 2.0], RZ, 'The supply module', [0]),
  tunnel: RING_ROOM([-8.0, -2.0], PZ, 'The tunnel to the cryo-lab', [11, 10]),
  cryo: RING_ROOM([-16.0, -8.0], RZ, 'The cryo-lab', [9]),
  corridor: RING_ROOM([-22.0, -16.0], PZ, 'The corridor to the command module', [8, 7]),
  lab: RING_ROOM([-30.0, -22.0], RZ, "The command module's flight deck", [6]),
  comms: RING_ROOM([-34.0, -30.0], RZ, "The command module's comms room", [6]),
};
// The ring's rooms in the order they are walked, end to end along -x from the bunks.
// What stands in the tunnel and the corridor (dock.js stores): racks along the aft wall and lockers
// on the fore wall, each its x span; the corridor's pressure door, its middle x; how deep they stand.
// The crew quarters' aft wall of duffels (habitat.js bunkBags), its x span; the flight deck's padded
// seat between the desk and the drawers (lab.js aftClutter), its x span and the duffels beside it.
export const BUNK_STORE = { x: [2.25, 5.4], deep: 0.5 };
export const AFT_SEAT = { x: [-25.2, -24.4] };
export const STORES = {
  deep: 0.44,
  tunnel: { racks: [[-6.75, -4.75], [-4.55, -2.35]], lockers: [[-7.75, -5.05]], door: null },
  corridor: { racks: [[-21.75, -19.75], [-18.25, -16.25]], lockers: [[-21.75, -20.15], [-17.85, -16.25]], door: -19.0 },
};
const stored = (id) => [...STORES[id].racks.map(([a, c]) => [a, c, PZ[0] + STORES.deep / 2]), ...STORES[id].lockers.map(([a, c]) => [a, c, PZ[1] - STORES.deep / 2])]
  .map(([a, c, z]) => ({ kind: 'rect', at: [(a + c) / 2, z], half: [(c - a) / 2 + CLEAR, STORES.deep / 2 + CLEAR] }));

export const RING_ORDER = ['bunks', 'junction', 'tunnel', 'cryo', 'corridor', 'lab', 'comms'];

// The docking tube (20): a round tube along z, `r` inside about a centre `y` over the floor, with
// a flat walkway `walk` either side of the middle up to `end`; past it the well down the spoke,
// `well` its centre [x, z] and radius.
export const TUBE = { r: 1.3, y: 1.0, walk: 0.55, end: 4.95, well: { at: [0, 5.55], r: 0.6 } };

// The round hatchways the ring's rooms are walked through (21, 23, 28), and the hub's hatch (18):
// a circle `r` about a centre `y` over the floor, in a thick black bolted rim `rim` wide; `pass`
// half the way the feet keep to. The pressure door from the airlock to the cockpit is a rounded
// rectangle (33).
export const HATCHWAY = { r: 1.1, y: 0.95, rim: 0.16, pass: 0.45 };
export const DOOR = { wide: 0.95, tall: 2.1, corner: 0.22, pass: 0.28 };
export const HATCH_Z = 3.2;  // the ring's hatchways, along the middle of the modules
export const CONNECTOR_FRAME_DEPTH = 0.42;

// TARS's shoulder pivots, feet and maximum fore lean, including the nod while unfolded.
export const TARS = {
  at: [-7.35, RING_Y, PZ[0] + 0.15],
  block: 0.19, gap: 0.006, deep: 0.26, tall: 1.97, pivot: 1.8, foot: 0.38,
  spread: 22 * DEG, nod: 3 * DEG, part: 0.03, yaw: 0.035,
};
const tarsSweep = (() => {
  const angle = TARS.spread + TARS.nod;
  const fore = TARS.pivot * Math.tan(angle) + TARS.deep / (2 * Math.cos(angle));
  const aft = TARS.deep / 2 + (TARS.tall - TARS.pivot) * Math.sin(angle);
  const side = 2 * TARS.block + TARS.part;
  const turn = Math.sin(TARS.yaw);
  return {
    kind: 'rect',
    at: [TARS.at[0], TARS.at[2] + (fore - aft) / 2],
    half: [side + fore * turn + CLEAR, (fore + aft) / 2 + side * turn + CLEAR],
  };
})();

///////////////
// Seats
///////////////

// The pilot's seat: the left-hand one of the two side by side at the front of the cockpit, facing
// forward (+x) through the wide window (36, 37); its eye 1.2 m over the floor. The co-pilot's
// beside it; TARS's slot between them.
const SEAT_X = 3.3;
export const HELM = { eye: [SEAT_X, CRAFT + 1.2, 0.5], look: [SEAT_X + 20, CRAFT + 0.7, 0.5], stand: [2.35, CRAFT, 0.5] };
export const COPILOT = { eye: [SEAT_X, CRAFT + 1.2, 1.9], look: [SEAT_X + 20, CRAFT + 0.7, 1.9], stand: [2.35, CRAFT, 1.9] };
// The comms room's seat at its console (30): facing the console on its aft wall (-z).
export const COMMS = { eye: [-32.0, RING_Y + 1.2, 2.3], look: [-32.0, RING_Y + 1.1, -18], stand: [-32.0, RING_Y, 3.3] };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the eye
// is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; `facing`
// one of '+x', '-x', '+z', '-z'.
export function seatBlocks([x, z], wide = 0.6, facing = '+x') {
  const s = facing[0] === '-' ? -1 : 1;
  const alongX = facing[1] === 'x';
  const rect = (along, side, hAlong, hSide) => ({ kind: 'rect', at: alongX ? [x + along, z + side] : [x + side, z + along], half: alongX ? [hAlong, hSide] : [hSide, hAlong] });
  return [
    rect(-s * 0.26, 0, 0.21, wide / 2 + 0.1),
    rect(s * 0.195, 0, 0.145, wide / 2 + 0.1),
    rect(0, -wide / 2 + 0.03, 0.07, 0.15),
    rect(0, wide / 2 - 0.03, 0.07, 0.15),
  ];
}

///////////////
// Fittings: the joints between the files
///////////////

// Points and sizes in the room. Each file builds what is named for it and places it here, and the
// blocks and controls of the plan are placed by the same numbers. [x, z] pairs are on the floor's
// plan; [x, y, z] are points.
export const LAYOUT = {
  // command.js: the airlock (19) and the cockpit (36, 37).
  hatchPanel: [-0.72, CRAFT + 1.25, 0.06],                // the switch panel beside the hatch that works it
  pilot: [HELM.eye[0], HELM.eye[2]],                      // [x, z] of the seated eyes
  copilot: [COPILOT.eye[0], COPILOT.eye[2]],
  dash: { at: [4.05, 1.2], half: [0.45, 1.6] },           // the console wall under the window
  slot: { at: [SEAT_X - 0.05, 1.2], half: [0.3, 0.26] },  // TARS's slot between the seats, empty while he stands in the ring
  // The wide low window, split over the slot.
  window: { x: 4.5, panes: [[0.06, 0.96], [1.44, 2.34]], sill: CRAFT + 1.02, head: CRAFT + 1.63, corner: 0.12 },
  throttles: [SEAT_X + 0.48, CRAFT + 0.8, 1.2],  // on the console's centre, over the slot
  spinLever: [SEAT_X + 0.55, CRAFT + 0.95, 1.55],
  returnSwitch: [SEAT_X + 0.62, CRAFT + 1.1, 0.85],
  extcam: [SEAT_X + 0.62, CRAFT + 1.05, -0.05],
  cockpitLamps: [[2.6, CRAFT + 1.95, 1.2], [SEAT_X + 0.5, CRAFT + 0.9, 1.2]],
  airlockLamps: [[0, CRAFT + 2.2, 1.2]],
  // dock.js: the docking tube (20), the supply module at the spoke's foot (21, 22), and the two
  // passages through the modules between: the tunnel to the cryo-lab (28) and the corridor on to
  // the command module.
  hubHatch: [0, CRAFT + HATCHWAY.y, 2.4],                     // the radial-ribbed hatch (18) in the airlock's inner wall, held open
  ladderTop: [0, CRAFT + 1.2, TUBE.well.at[1]],               // the ladder's head over the well
  ladderFoot: [0, RING_Y + 1.2, TUBE.well.at[1]],             // its foot under the supply module's ceiling
  tubeLamp: [0, CRAFT + 2.2, 3.8],                            // the fluorescent tube
  iris: { at: [-0.6, RING_Y + 1.15, RZ[0]], r: 0.95 },        // the fan-pleated iris door in the aft wall (22)
  junctionLamps: [[0, RING_Y + 2.3, 3.2]],
  tars: TARS,                                              // TARS beside the hatchway to the cryo-lab (28)
  ringLock: { at: [-3.6, RING_Y, PZ[1]], r: 0.55 },           // the ring airlock's round hatch beside the engine, shut (plans: four ring airlocks)
  podHatch: { at: [-19.0, RING_Y, PZ[1]], r: 0.7 },           // the landing pod's round hatch, shut: the pod is ferried down whole (plans)
  tunnelLamps: [[-5.0, RING_Y + 2.32, HATCH_Z]],
  corridorLamps: [[-19.0, RING_Y + 2.32, HATCH_Z]],
  // habitat.js: the cryo-lab (24, 25, 26, 27) and the crew quarters (23).
  // The beds: long white boxes standing out in the floor, long along z.
  beds: [-13.7, -11.8, -9.9].map((x) => ({ at: [x, RING_Y, 3.6], half: [0.42, 1.08] })),
  // The bolted recesses in the far wall; the middle one holds the pressure door.
  recesses: [-14.4, -12.0, -9.6].map((x) => ({ at: [x, RING_Y + 0.15, RZ[0]], wide: 1.35, tall: 1.6 })),
  bunk: { at: [4.6, RING_Y, 4.4], half: [0.95, 0.45] },
  cryoLamps: [[-13.2, RING_Y + 2.32, 3.2], [-10.0, RING_Y + 2.32, 3.2]],
  bunkLamps: [[3.8, RING_Y + 2.32, 3.2]],
  // lab.js: the command module, its flight deck (32, 33, 34, 35) and its comms room (30, 31).
  monitors: { at: [-27.725, 0.85], half: [1.875, 0.45] },  // the wall of monitors over the pale-blue desk, on the aft wall
  drawers: { at: [-23.1, 0.75], half: [0.55, 0.3] },     // the rack of eight white drawers
  labSeats: [[-27.6, 5.4], [-25.2, 5.4]],                // the blue seats under the windows, [x, z] of the eye, facing -z
  screen: [-24.8, RING_Y + 1.7, RZ[0] + 0.04],           // the flat screen on its arm, the outside camera's picture
  console: { at: [-32.0, 0.75], half: [0.8, 0.35] },     // the comms console bay against the aft wall
  monitor: [-32.0, RING_Y + 1.35, 0.52],                 // its CRT, which shows the sessions
  record: [-31.45, RING_Y + 0.95, 0.75],                 // the key that records a reply
  labLamps: [[-28.2, RING_Y + 2.32, 3.2], [-24.0, RING_Y + 2.32, 3.2]],
  commsLamps: [[-32.0, RING_Y + 2.32, 3.2]],
};

///////////////
// Floors
///////////////

const box = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2] });

// A room's floor, kept OFF from its walls, and a strip through each of its openings out to the wall
// line, where the next room's strip meets it. An opening is [wall, middle along it, half the
// passage]: wall one of '-x', '+x', '-z', '+z'.
export function deck(id, openings = [], off = OFF) {
  const { x, z, floor } = ROOMS[id];
  const shapes = [{ ...box(x[0] + off, x[1] - off, z[0] + off, z[1] - off), y: floor }];
  for (const [wall, middle, half] of openings) {
    const strip = {
      '-x': box(x[0], x[0] + off + 0.02, middle - half, middle + half),
      '+x': box(x[1] - off - 0.02, x[1], middle - half, middle + half),
      '-z': box(middle - half, middle + half, z[0], z[0] + off + 0.02),
      '+z': box(middle - half, middle + half, z[1] - off - 0.02, z[1]),
    }[wall];
    shapes.push({ ...strip, y: floor });
  }
  return shapes;
}

const P = LAYOUT;
const rect = ([x, z], half) => ({ kind: 'rect', at: [x, z], half });
const connectorBlocks = () => {
  const x = ROOMS.junction.x[0];
  const edge = x + CONNECTOR_FRAME_DEPTH + CLEAR + 0.02;
  return [box(x, edge, RZ[0], HATCH_Z - 0.72), box(x, edge, HATCH_Z + 0.72, RZ[1])];
};
const spawnOf = (id, dx = 0, dz = 0) => {
  const { x, z, floor } = ROOMS[id];
  return [(x[0] + x[1]) / 2 + dx, floor, (z[0] + z[1]) / 2 + dz];
};
// Both end walls of a ring room open on a hatchway.
const THROUGH = [['-x', HATCH_Z, HATCHWAY.pass], ['+x', HATCH_Z, HATCHWAY.pass]];

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  command: [
    {
      id: 'airlock',
      name: ROOMS.airlock.name,
      budget: 8200,
      lights: 1,
      spawn: { at: [0, CRAFT, 1.2], facing: PI },
      shapes: [
        ...deck('airlock', [['+x', 1.2, DOOR.pass], ['+z', 0, HATCHWAY.pass]]),
        // In through the hatch: the floor runs to the sill, and past it, while the hatch is open,
        // onto the gantry's platform outside.
        { ...box(-PASSAGE * GROW, PASSAGE * GROW, 0, OFF + 0.02), y: CRAFT },
        { ...box(-PASSAGE * GROW, PASSAGE * GROW, -0.45, 0), y: CRAFT, door: true },
      ],
      anchors: { hatch: { at: [0, CRAFT, 0.7], facing: 0 }, aft: { at: [0, CRAFT, 1.7], facing: PI } },
    },
    {
      id: 'cockpit',
      name: ROOMS.cockpit.name,
      budget: 24700,
      lights: 2,
      spawn: { at: [2.2, CRAFT, 1.2], facing: -PI / 2 },
      shapes: deck('cockpit', [['-x', 1.2, DOOR.pass]]),
      blocks: [
        rect(P.dash.at, P.dash.half),
        rect(P.slot.at, P.slot.half),
        ...seatBlocks(P.pilot, 0.6, '+x'),
        ...seatBlocks(P.copilot, 0.6, '+x'),
      ],
      anchors: { pilot: { at: HELM.stand, facing: -PI / 2 } },
    },
  ],
  dock: [
    {
      id: 'tube',
      name: ROOMS.tube.name,
      budget: 13400,
      lights: 1,
      spawn: { at: [0, CRAFT, 3.8], facing: PI },
      shapes: [{ ...box(-TUBE.walk, TUBE.walk, ROOMS.tube.z[0], TUBE.end), y: CRAFT }],
      anchors: { well: { at: [0, CRAFT, TUBE.end - 0.45], facing: PI } },
    },
    {
      id: 'junction',
      name: ROOMS.junction.name,
      budget: 31500,
      lights: 1,
      spawn: { at: spawnOf('junction', 0, -0.4), facing: PI / 2 },
      shapes: deck('junction', THROUGH),
      blocks: connectorBlocks(),
      anchors: { ladder: { at: [0, RING_Y, TUBE.well.at[1] - 0.55], facing: PI }, iris: { at: [P.iris.at[0], RING_Y, 1.9], facing: 0 } },
    },
    {
      id: 'tunnel',
      name: ROOMS.tunnel.name,
      budget: 19800,
      lights: 1,
      spawn: { at: spawnOf('tunnel', 1.0), facing: PI / 2 },
      shapes: deck('tunnel', THROUGH),
      blocks: [tarsSweep, ...stored('tunnel')],
      anchors: { tars: { at: [P.tars.at[0], RING_Y, 2.66], facing: 0 } },
    },
    {
      id: 'corridor',
      name: ROOMS.corridor.name,
      budget: 19800,
      lights: 1,
      spawn: { at: spawnOf('corridor', 1.0), facing: PI / 2 },
      shapes: deck('corridor', THROUGH),
      blocks: stored('corridor'),
      anchors: { pod: { at: [P.podHatch.at[0], RING_Y, 3.6], facing: PI } },
    },
  ],
  hab: [
    {
      id: 'cryo',
      name: ROOMS.cryo.name,
      budget: 31100,
      lights: 2,
      spawn: { at: spawnOf('cryo', 0, -1.6), facing: PI / 2 },
      shapes: deck('cryo', THROUGH),
      blocks: P.beds.map((bed) => rect([bed.at[0], bed.at[2]], [bed.half[0] + 0.05, bed.half[1] + 0.05])),
      anchors: { beds: { at: [P.beds[1].at[0], RING_Y, 1.4], facing: PI } },
    },
    {
      id: 'bunks',
      name: ROOMS.bunks.name,
      budget: 11000,
      lights: 1,
      spawn: { at: spawnOf('bunks', -0.3, -1.0), facing: -PI / 2 },
      shapes: deck('bunks', [['-x', HATCH_Z, HATCHWAY.pass]]),
      blocks: [rect([P.bunk.at[0], P.bunk.at[2]], P.bunk.half), rect([(BUNK_STORE.x[0] + BUNK_STORE.x[1]) / 2, RZ[0] + BUNK_STORE.deep / 2], [(BUNK_STORE.x[1] - BUNK_STORE.x[0]) / 2 + CLEAR, BUNK_STORE.deep / 2 + CLEAR]), ...[0.95, 1.55, 4.85, 5.45].map((z) => rect([ROOMS.bunks.x[0] + 0.08, z], [0.08 + CLEAR, 0.25 + CLEAR]))],
    },
  ],
  lab: [
    {
      id: 'lab',
      name: ROOMS.lab.name,
      budget: 18000,
      lights: 2,
      spawn: { at: spawnOf('lab', 0, -0.4), facing: PI / 2 },
      shapes: deck('lab', THROUGH, OFF_FITTED),
      blocks: [
        rect(P.monitors.at, P.monitors.half),
        rect(P.drawers.at, P.drawers.half),
        rect([(AFT_SEAT.x[0] + AFT_SEAT.x[1]) / 2, RZ[0] + 0.32], [(AFT_SEAT.x[1] - AFT_SEAT.x[0]) / 2 + 0.36 + CLEAR, 0.32 + CLEAR]),
        ...P.labSeats.flatMap((at) => seatBlocks(at, 0.6, '-z')),
      ],
      anchors: { monitors: { at: [P.monitors.at[0], RING_Y, 2.4], facing: 0 } },
    },
    {
      id: 'comms',
      name: ROOMS.comms.name,
      budget: 13000,
      lights: 1,
      spawn: { at: spawnOf('comms', 0.6, 1.0), facing: 0 },
      shapes: deck('comms', [['+x', HATCH_Z, HATCHWAY.pass]], OFF_FITTED),
      blocks: [rect(P.console.at, P.console.half), ...seatBlocks([COMMS.eye[0], COMMS.eye[2]], 0.5, '-z')],
      anchors: { console: { at: COMMS.stand, facing: 0 } },
    },
  ],
};

// The doorways, under the file that builds each; `at` is the middle of the sill, `facing` the way
// through from the first area to the second. Along the ring each joins a room to the next toward +x.
const ring = (x) => [x, RING_Y, HATCH_Z];
const ROUND = [2 * HATCHWAY.r, HATCHWAY.y + HATCHWAY.r];
const along = (a, b) => ({ id: `${a}-${b}`, between: [a, b], at: ring(ROOMS[a].x[1]), span: ROUND, facing: -PI / 2 });
const AIRLOCK_COCKPIT = { id: 'airlock-cockpit', between: ['airlock', 'cockpit'], at: [ROOMS.airlock.x[1], CRAFT, 1.2], span: [DOOR.wide, DOOR.tall], facing: -PI / 2 };
const AIRLOCK_TUBE = { id: 'airlock-tube', between: ['airlock', 'tube'], at: [0, CRAFT, ROOMS.airlock.z[1]], span: ROUND, facing: PI };
const RING_WAYS = RING_ORDER.slice(1).map((id, i) => along(id, RING_ORDER[i]));
const [bunksWay, tunnelWay, cryoWay, corridorWay, labWay, commsWay] = RING_WAYS;
export const DOORWAYS = {
  command: [AIRLOCK_COCKPIT],
  dock: [AIRLOCK_TUBE, tunnelWay, cryoWay, corridorWay, labWay],
  hab: [bunksWay],
  lab: [commsWay],
};
// Each doorway as an opening in the walls of the rooms either side: which room, which wall, the
// middle along it, and its shape ('round' a hatchway, 'door' the pressure door, 'hatch' the way in).
const wallOpenings = ({ between, at }, walls, axis, shape) => between.map((room, i) => ({
  room, wall: walls[i], middle: at[axis], shape,
}));
export const OPENINGS = [
  { room: 'airlock', wall: '-z', middle: 0, shape: 'hatch' },
  ...wallOpenings(AIRLOCK_COCKPIT, ['+x', '-x'], 2, 'door'),
  ...wallOpenings(AIRLOCK_TUBE, ['+z', '-z'], 0, 'round'),
  ...RING_WAYS.flatMap((way) => wallOpenings(way, ['+x', '-x'], 2, 'round')),
];

///////////////
// The ladder down the spoke
///////////////

// The ladder's two ends, for the controls at its head and its foot (dock.js): where each climb sets
// out over or under the well, and where it arrives, facing back into the room it comes to.
export const LADDER = {
  seconds: 7,
  top: { at: [0, CRAFT, TUBE.end - 0.45], over: [0, CRAFT, TUBE.well.at[1]], facing: 0 },
  bottom: { at: [0, RING_Y, TUBE.well.at[1] - 0.45], under: [0, RING_Y, TUBE.well.at[1]], facing: 0 },
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; the gantry's flight and its platform, and through the hatch
// while it is open; where the open leaf stands, kept clear while it is not shut; the ring's low arc
// and the cradle under it, too low to walk under; where boarding brings the owner to stand, on the
// platform before the hatch; the way round to there from the aisle, past the ring's +x side and up
// the flight; and how far away walking gets them out.
const SWEPT = { x: [HATCH.hinge[0] - 0.12, HATCH.hinge[0] + 1.05], z: [RANGER.top - 1.05, RANGER.top] };
const DOWN = [GANTRY.foot[0] + GANTRY.dir[0] * 0.8, GANTRY.foot[1] + GANTRY.dir[1] * 0.8];
const MID = GANTRY.long * 0.5;
export const PORCH = {
  stand: [0, GANTRY.deck + EYE, RANGER.top - 2.4],
  look: [0, SILL[1] + 1.0, RANGER.top],
  floor(x, z, open = 0) {
    const { platform } = GANTRY;
    if (open > 0.03 && x > SWEPT.x[0] && x < SWEPT.x[1] && z > SWEPT.z[0] && z < SWEPT.z[1]) return null;
    // Through the hatch: the sill, and past it while the hatch is open.
    if (Math.abs(x - SILL[0]) < PASSAGE && z >= RANGER.top) return z <= RANGER.top + 0.3 && open >= 0.6 ? GANTRY.deck : null;
    if (x >= platform.x[0] && x <= platform.x[1] && z >= platform.z[0] && z <= platform.z[1]) return GANTRY.deck;
    const { along, across } = flightAt(x, z);
    if (Math.abs(across) <= GANTRY.wide / 2 && along > 0 && along < GANTRY.long) return flightY(along);
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, HUB[2]], half: [6.3, RING.plainDeep / 2 + 0.25], high: 0.5 },  // the ring's low arc and the cradle under it
  ],
  via: [
    [10.6, EYE, 9.0],
    [10.6, EYE, -9.5],
    [DOWN[0], EYE, DOWN[1]],
    [GANTRY.head[0] + GANTRY.dir[0] * MID, flightY(MID) + EYE, GANTRY.head[1] + GANTRY.dir[1] * MID],
    [0.2, GANTRY.deck + EYE, -3.0],
  ],
  away: 22,
  hint: 'Climb the gantry to the Ranger, or press F to open its hatch',
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  command: 32900,  // the airlock and the cockpit
  dock: 84500,     // the docking tube, the supply module, the tunnel and the corridor
  hab: 42100,      // the cryo-lab and the crew quarters
  lab: 31000,      // the command module's flight deck and comms room
  entry: 3000,     // what is hung round the hull outside while boarding
  seen: 90000,
};
// The hull's share of its 12,000 triangles: hull.js, and boarding.js's gantry and hatch.
export const HULL_BUDGET = { hull: 10400, boarding: 1600 };

// The pilot's seat in the hull, for the view from it before anyone is inside.
export const HULL_SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), light: { color: '#C9D6E0', intensity: 0.8 } };

// The outside camera, on a mast off the hub's fore face, looking across the wheel: what the flight
// deck's screen on its arm shows (32), and the EXT CAM key's view.
export const SCREEN = { at: [4.0, 14.5, 11.0], look: [0, 9.0, 4.0], fov: 58 };

// Whether a point of the hull [x, y, z] lies in the rooms: within any room's box, grown a little. A
// camera there is looking out of a window, and the hull leaves out the walked modules round it.
const BOXES = Object.values(ROOMS).map(({ x, z, floor, ceiling }) => ({ x: [x[0] - 0.3, x[1] + 0.3], y: [floor - 0.4, ceiling + 0.4], z: [z[0] - 0.3, z[1] + 0.3] }));
export function inRooms(p) {
  const [x, y, z] = toRoom(p);
  return BOXES.some((b) => x > b.x[0] && x < b.x[1] && y > b.y[0] && y < b.y[1] && z > b.z[0] && z < b.z[1]);
}

// The modules of the hull the rooms lie in once they are mapped into it: from inside the rooms these
// are left out of what the windows show (hull.js), since the rooms are larger than the modules round
// them. A module is walked when any point of a grid through its box falls in the rooms.
const SPAN = (lo, hi) => [0, 0.25, 0.5, 0.75, 1].map((t) => lo + (hi - lo) * t);
export const WALKED = new Set(ROLES.flatMap((_, k) => {
  const deg = k * 30;
  const half = (PLAIN.has(k) ? RING.plainWide : RING.wide) / 2;
  const deep = (PLAIN.has(k) ? RING.plainDeep : RING.deep) / 2;
  const across = [Math.cos(deg * DEG), Math.sin(deg * DEG)];
  const points = [];
  for (const r of SPAN(RING.ri, RING.ro)) for (const side of SPAN(-half, half)) for (const z of SPAN(-deep, deep)) {
    const [x, y] = round(deg, r);
    points.push([x + across[0] * side, y + across[1] * side, HUB[2] + z]);
  }
  return points.some(inRooms) ? [k] : [];
}));
