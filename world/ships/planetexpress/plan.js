// The Planet Express ship's floor plan: how its rooms line up with its hull, where the owner stands
// outside, the doorway at the head of the nose stair, and every area, doorway and fixed block of the
// inside. Every file in this folder reads its measurements from here and none changes them; each part
// file gives the areas it builds (AREAS and DOORWAYS, its line in OWN here), and planetexpress.js puts
// them together. design.md beside this file describes the look.
//
// The rooms are the show's own, each modelled in Blender over its stills at the size the stills give it
// (blender/<room>.py, <room>.glb), and set door to door here. Together they are bigger than the hull:
// the hull, its stair and its cradle are the outside, and the inside is a space of its own, joined to
// it at one place, the doorway at the head of the nose stair (THRESHOLD; world/cabin.js).
//
// The room's coordinates: metres, the main deck at y = 0, the nose toward +z, port toward +x. A facing
// is a yaw: 0 looks toward -z (aft), PI toward +z (forward), -PI / 2 to port (+x).
//
// The way through her, in the show's order: up the nose stair into the cargo hold on the lower deck;
// aft through it to the foot of the companionway's ladder and up the round well into the hatch room;
// forward into the main hall, and at its forward end the bridge. The blue room opens off the hall to
// port, opposite one of the hull's ribs, as still 40 has it through its doorway; the galley at the end
// of a short side passage from the hall's forward corner. Starboard of the hatch room is the service
// passage, and off its far end the crew quarters, the engine room and, through the chamfered hatch of
// stills 31 and 52, the supply closet.
//
//      +z  forward                       BRIDGE  7.1 x 7.4          GALLEY  5.7 x 6.6
//   14.5   ------------------------------ door x 0 ----------- side passage, door x 6.75 --
//          HALL  5.7 x 13.5, the curved hull    |
//          and its portholes to starboard       | BLUE ROOM  6.2 x 9.5, door z 9.8
//    0.8   ------------------- door x -1.5 -----|
//          PASSAGE <- door z -3.55 -- HATCH ROOM  7.4 x 4.8, the well at x -4.74, z -0.86,
//          (13 x 20, toward -x)       the airlock to port
//  -13.1   -- ENGINE ROOM door x -21.25 -- QUARTERS door x -15.92 --     (CLOSET off the hatch, z -7)
//
// Under the hall, 3.3 m down, lies the hold, 9.4 x 10, its doors at z 9.9 and the well's ladder aft.
//
// The hall's inboard wall is unbroken in both of the hall's stills. Its two openings to port are cut
// forward of all that either of them shows (z 7.9 on), one through the plain pier between two bays of
// panels and one through the last bay.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { MAIN, LOW, STAIR, DOOR, TIPS, PADS, PAD, TOE, UNDER, PIVOT, stairY, portAt, winAt } from './shape.js';

export { C, R, Z0, NOSE, P, ZN, ZM, ZT, ZB, WIN, BOW, MAIN, LOW, STAIR, OPENING, SHAFT, DOOR, PORTS, AIRLOCK, TIPS, SKI, PADS, PAD, TOE, UNDER, PIVOT, radius, top, belly, half, stripeY, roofAt, bellyAt, within, angleAt, onNose, onSkin, normalAt, pane, winAt, portAt, stairY } from './shape.js';

const PI = Math.PI;
const forward = PI;
const port = -PI / 2;
const starboard = PI / 2;

export const GROW = 4 / 3;                          // room metres to one hull metre
export const HOLD_Y = -3.3;                         // the hold's floor: its ceiling just clears the underside of the main deck

///////////////
// Where each room stands
///////////////

// Each model's origin in the ship and its turn about y. A model stands with its door on its own z = 0
// and the room toward its +z (the hall as it lies in the ship; the quarters with the door on their far
// side, z 2.97).
const HATCH_AT = [-1.5, 0, 0];
const PASSAGE_AT = [-5.72, 0, -3.55];
const END = PASSAGE_AT[2] - 9.55 - 0.02;            // the outer face of the passage's end wall
const WELL_AT = [HATCH_AT[0] - 3.24, -0.86];        // the well's middle, as the hatch room's model has it
const FORE = 9.9;                                   // the hold's doors, at the head of the nose stair

const turned = ({ at, turn }) => ([x, y, z]) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c].map((v) => Math.round(v * 1e6) / 1e6);
};

// The closet stands behind the passage's side hatch, which leans 19 degrees off the ship's axes: the
// middle of the hatch in the passage's model, and the way out through it.
const HATCHWAY = { at: [-3.485, 0, 15.519], out: [0.945, -0.326], gap: 0.12 };
const CLOSET_DOOR_AT = [6, 0, -0.05];               // the closet's door in its own model
function closetPlace() {
  const lie = Math.atan2(-HATCHWAY.out[1], HATCHWAY.out[0]);
  const [x, , z] = turned({ at: PASSAGE_AT, turn: -PI / 2 })([HATCHWAY.at[0] + HATCHWAY.out[0] * HATCHWAY.gap, 0, HATCHWAY.at[2] + HATCHWAY.out[1] * HATCHWAY.gap]);
  const [dx, , dz] = turned({ at: [0, 0, 0], turn: lie })(CLOSET_DOOR_AT);
  return { at: [x - dx, 0, z - dz], turn: lie };
}

export const PLACES = {
  hold: { at: [WELL_AT[0], HOLD_Y, FORE], turn: PI },
  hatch: { at: HATCH_AT, turn: PI },
  hall: { at: [0, 0, 0], turn: 0 },
  bridge: { at: [0, 0, 14.58], turn: 0 },
  blueroom: { at: [1.8, 0, 9.8], turn: PI / 2 },
  galley: { at: [6.75, 0, 14.14], turn: 0 },
  passage: { at: PASSAGE_AT, turn: -PI / 2 },
  quarters: { at: [-15.92, 0, END - 2.98], turn: 0 },
  engine: { at: [-21.25, 0, END - 0.1], turn: PI },
  closet: closetPlace(),
};
// A point of a room's model in the ship.
export const inRoom = (name, point) => turned(PLACES[name])(point);
const flat = (name, points) => points.map(([x, z]) => { const [a, , b] = inRoom(name, [x, 0, z]); return [a, b]; });

///////////////
// The doorway, and how the room lines up with the hull
///////////////

// The doorway at the stair's head, in both coordinates: it faces forward, down the stair (`out`, a
// bearing in the hull). `half` and `high` are the opening's half width and height in hull metres;
// `hollow` is the space behind it, in the hull over the belly, that shows the hold from outside.
// `storey`: the main deck runs on over the doorway, so only feet on the hold's floor are at it
// (world/cabin.js).
export const THRESHOLD = {
  ship: [0, LOW, DOOR.z],
  room: PLACES.hold.at,
  out: 0,
  turn: 0,
  scale: GROW,
  half: DOOR.half,
  high: DOOR.high,
  hollow: { wide: 2 * DOOR.half, high: DOOR.high, deep: 3.3 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// The lit portion of the stair seen from the berth, in hull metres (15).
export const BOARDING = { slide: [0, 0.55], clear: 0.6, travel: 0.58, litSteps: 4 };

// Frame 42's ramp is ground equipment. Its pitch center, rails and deflector all use hull metres.
// The engine axis hits the grate at the ignition angle. At zero pitch a saddle's top
// is tangent to the belly at z -3.6.
export const CRADLE = {
  pivot: PIVOT,
  pitch: 50 * Math.PI / 180,
  contact: 0.345,
  radius: 4.56,
  tracks: [-0.88, 0.88],
  deflector: { at: [0, 0.56, -11.89], wide: 3.45, deep: 1.25, tilt: 0.65 },
};

// Outside, in the hull's coordinates. The deck; the stair's treads; and past the doors, the strip of the
// hold's floor the feet cross while the doors are open. The toe of the ski, 17 cm high before the stair's foot, is
// a step of its own (TOE). The deck under the stair is fenced, so nobody walks in under it, and so is all the deck
// the hull hangs lower than a head over (UNDER): the belly and the lower fins, which the owner would else walk
// into. The rails fence the treads; the lower fins' tips and the foot pads are blocks. Boarding brings the owner
// to stand under the nose, before the stair's foot, looking up it to the doors.
export const PORCH = {
  stand: [0, 1.7, 9.4],
  look: [0, LOW + 1.0, DOOR.z - 0.3],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= DOOR.half && z < DOOR.z && z >= DOOR.z - 0.3) return open >= BOARDING.clear ? LOW : null;
    if (Math.abs(x) <= STAIR.half && z >= STAIR.head && z <= STAIR.foot) return stairY(z);
    if (Math.abs(x) <= TOE.half && z > STAIR.foot && z <= TOE.z1) return TOE.high;
    return 0;
  },
  blocks: [
    // under the stair, for feet on the deck
    { kind: 'rect', at: [0, (STAIR.head - 0.3 + STAIR.foot - 0.25) / 2], half: [STAIR.half + 0.12, (STAIR.foot - 0.25 - STAIR.head + 0.3) / 2], high: 0.2 },
    // the rails, for feet on the treads
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * (STAIR.half + 0.1), (STAIR.head + STAIR.foot) / 2], half: [0.04, (STAIR.foot - STAIR.head) / 2], low: 0.3 })),
    ...TIPS.map((at) => ({ at, r: 0.7 })),          // the lower fins' tips, shin high
    ...PADS.map((at) => ({ at, r: PAD.r + 0.15 })), // the foot pads under their heels
    // under the belly and the fins, for feet on the deck
    ...UNDER.map(([x, z, across, along]) => ({ kind: 'rect', at: [x, z], half: [across, along], high: 0.1 })),
    ...CRADLE.tracks.map((x) => ({ kind: 'rect', at: [x, -3.65], half: [0.45, 1.04] })),
    { kind: 'rect', at: [0, CRADLE.deflector.at[2]], half: [CRADLE.deflector.wide / 2 + 0.1, CRADLE.deflector.deep / 2 + 0.1] },
  ],
  via: [[-12, 1.7, 14], [-4, 1.7, 13.4]],
  away: 18,
  hint: 'Climb the nose stair, or press F to open the doors',
};

///////////////
// Seats, the monitor and the well's ladder
///////////////

const onBridge = (point) => inRoom('bridge', point);
const inBlue = (point) => inRoom('blueroom', point);

// The seat at the helm: the captain's chair, the eye over its cushion, looking out over the helm's hood
// through the window, a little down.
export const HELM = { eye: onBridge([0.12, 1.38, 3.06]), look: onBridge([0.05, 1.2, 24]), stand: onBridge([0.12, 0, 2.2]) };
// The crew's seats, port at the radar and starboard at the screen and its two levers, each facing its
// own instruments: where the eye is, what it looks at, and where it stands up.
export const CREW = [
  { id: 'bridge-seat-port', side: 'port', node: 'seat_port', middle: [1.67, 4.54], half: [0.46, 0.46], eye: [1.72, 1.34, 4.66], look: [2.3, 1.1, 6.2], stand: [1.62, 0, 3.7] },
  { id: 'bridge-seat-stbd', side: 'stbd', node: 'seat_stbd', middle: [-2.02, 3.82], half: [0.46, 0.42], eye: [-1.96, 1.32, 4.06], look: [-1.5, 1.05, 6.2], stand: [-2.05, 0, 3.0] },
].map((seat) => ({ ...seat, eye: onBridge(seat.eye), look: onBridge(seat.look), stand: onBridge(seat.stand) }));
// The left of the two monitors hung over the chair, which the room's monitor is.
export const MONITOR = onBridge([0.485, 2.15, 2.48]);

// The companionway: a ladder up the round well from the shaft behind the hold into the hatch room. The
// well is 1.08 m across, so the climb goes up it leaning, in at its fore side and out over its after
// rim, and the eye passes its lip 0.17 m clear.
export const COMPANION = {
  at: WELL_AT, r: 0.54,
  shaft: { x: [WELL_AT[0] - 0.85, WELL_AT[0] + 0.85], z: [-1.62, FORE - 10.04], high: 2.54 },  // under it, open to the hold
  rungs: -1.34,                                     // the ladder's plane
  foot: [WELL_AT[0], HOLD_Y, -0.46],
  head: [WELL_AT[0], 0, -1.98],
};
const { foot, head } = COMPANION;
export const LADDER = {
  up: { at: head, from: foot, facing: 0, turn: true, pitch: 0, seconds: 3, how: 'climb' },
  down: { at: foot, from: head, facing: 0, turn: true, pitch: 0, seconds: 2.8, how: 'climb' },
};

///////////////
// Doors
///////////////

// The doors the feet stop at while they are shut. As written they are open, so the plan check walks
// through them; the file that builds each door shuts it on its first frame aboard and opens it with
// the door (doors.js).
const HATCH_DOOR_AT = inRoom('passage', HATCHWAY.at);
const leaf = (x, z, halfX, halfZ, turn = 0) => ({ kind: 'rect', at: [x, z], half: [halfX, halfZ], turn, low: Infinity });
export const DOOR_BLOCKS = {
  bridge: leaf(0, 14.47, 0.68, 0.12),
  lounge: leaf(2.36, 9.8, 0.62, 0.68),             // its leaves stand out at the foot, as the blue room's wall does
  galley: leaf(6.75, 14.11, 0.72, 0.12),
  hatch: leaf(-1.5, 0.52, 0.82, 0.32),              // the hall's leaf and the hatch room's, one behind the other
  passage: leaf(-5.6, -3.55, 0.12, 0.68),
  quarters: leaf(-15.92, END - 0.02, 0.62, 0.1),
  closet: leaf(HATCH_DOOR_AT[0] + 0.02, HATCH_DOOR_AT[2] + 0.06, 0.76, 0.16, PLACES.closet.turn),
  engine: leaf(-21.25, END - 0.02, 0.66, 0.12),
};
// A doorway of the plan. Shut, it shows nothing of the room behind it, so that room is not drawn.
const doorway = (id, block, between, at, span, facing) => ({ id, between, at, span, facing, seen: () => block.low === Infinity || (block.ajar ?? 0) > 0 });
const D = DOOR_BLOCKS;
export const BRIDGE_DOOR = doorway('bridge-door', D.bridge, ['corridor', 'bridge'], [0, 0, 14.46], [1.18, 2.36], 0);
export const LOUNGE_DOOR = doorway('lounge-door', D.lounge, ['corridor', 'lounge'], [2.3, 0, 9.8], [1.32, 2.45], starboard);
export const GALLEY_DOOR = doorway('galley-door', D.galley, ['corridor', 'galley'], [6.75, 0, 14.06], [1.4, 2.4], 0);
export const HATCH_DOOR = doorway('hatch-door', D.hatch, ['corridor', 'hatch'], [-1.5, 0, 0.55], [1.28, 2.04], PI);
export const PASSAGE_DOOR = doorway('passage-door', D.passage, ['hatch', 'passage'], [-5.6, 0, -3.55], [1.26, 2.32], port);
export const QUARTERS_DOOR = doorway('quarters-door', D.quarters, ['passage', 'quarters'], [-15.92, 0, END], [1.18, 2.05], PI);
export const ENGINE_DOOR = doorway('engine-door', D.engine, ['passage', 'engine'], [-21.25, 0, END], [1.24, 2.42], PI);
export const CLOSET_DOOR = doorway('closet-door', D.closet, ['passage', 'closet'], [HATCH_DOOR_AT[0], 0, HATCH_DOOR_AT[2]], [1.22, 2.2], PLACES.closet.turn);
export const COMPANIONWAY = { id: 'companionway', between: ['hatch', 'hold'], at: [WELL_AT[0], -1.4, WELL_AT[1]], span: [1.1, 2.6], facing: 0 };

///////////////
// Floors and blocks
///////////////

const nav = (name, [x, z], facing) => ({ at: inRoom(name, [x, 0, z]), facing });
const slab = (x0, x1, z0, z1) => ({ kind: 'rect', y: 0, at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2] });
const area = (name, points, y = 0) => ({ kind: 'poly', y, points: flat(name, points) });
// What stands on a room's floor, x0 to x1 and z0 to z1 in its model: the feet keep off it.
function stands(name, [x0, x1], [z0, z1], more = {}) {
  const { turn } = PLACES[name];
  const [x, , z] = inRoom(name, [(x0 + x1) / 2, 0, (z0 + z1) / 2]);
  const half = [(x1 - x0) / 2, (z1 - z0) / 2];
  if (name === 'closet') return { kind: 'rect', at: [x, z], half, turn, ...more };
  return { kind: 'rect', at: [x, z], half: Math.abs(Math.sin(turn)) > 0.5 ? half.reverse() : half, ...more };
}
// The same round a seat, with a gap in it where the seated eye is: the eye is over the floor though the
// feet cannot reach it.
function seated(name, [x0, x1], [z0, z1], eye, gap = 0.07) {
  const [ox, , oz] = PLACES[name].at;
  const { turn } = PLACES[name];
  const [dx, dz] = [eye[0] - ox, eye[2] - oz];
  const [ex, ez] = [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
  return [[[x0, x1], [z0, ez - gap]], [[x0, x1], [ez + gap, z1]], [[x0, ex - gap], [ez - gap, ez + gap]], [[ex + gap, x1], [ez - gap, ez + gap]]]
    .map(([across, along]) => stands(name, across, along));
}
// A strip of floor through each doorway, over both rooms' floors, given to both rooms so that a stride
// never falls between them and the owner in the doorway is in both.
const SILLS = {
  bridge: slab(-0.38, 0.38, 13.9, 15.1),
  lounge: slab(1.1, 4.3, 9.38, 10.22),
  galley: slab(6.3, 7.2, 13.4, 14.76),
  hatch: slab(-1.8, -1.08, -0.5, 1.3),                // clear of the console in its inboard side
  passage: slab(-6.3, -5.0, -3.95, -3.15),
  quarters: slab(-16.28, -15.56, END - 0.6, END + 0.5),
  engine: slab(-21.63, -20.87, END - 0.9, END + 0.5),
  closet: { kind: 'poly', y: 0, points: flat('closet', [[5.62, -0.75], [6.38, -0.75], [6.38, 0.4], [5.62, 0.4]]) },
};

export const HALL = area('hall', [[-3.1, 1.15], [1.3, 1.15], [1.3, 14.05], [-3.1, 14.05]]);
// The side passage from the hall's forward corner to the galley's door: its walls, port end and height.
export const SIDE = { x: [1.62, 7.75], z: [12.96, 13.98], high: 2.3 };

export const CORRIDOR = {
  id: 'corridor', name: 'Hall', zone: 'corridor', budget: 49500, lights: 0,
  spawn: { at: [-1.0, 0, 3.6], facing: 0 },
  shapes: [HALL, slab(1.1, SIDE.x[1] - 0.25, SIDE.z[0] + 0.22, SIDE.z[1] - 0.22), SILLS.bridge, SILLS.lounge, SILLS.galley, SILLS.hatch],
  blocks: [D.bridge, D.lounge, D.galley, D.hatch],
  anchors: { bridge: { at: [0, 0, 13.4], facing: forward }, aft: { at: [-1.5, 0, 1.5], facing: 0 }, ports: { at: [-2.4, 0, 5.2], facing: starboard }, side: { at: [2.2, 0, 13.47], facing: port } },
};

export const BRIDGE = {
  id: 'bridge', name: 'Bridge', zone: 'bridge', budget: 49500, lights: 0,
  spawn: nav('bridge', [0, 1.1], forward),
  shapes: [area('bridge', [
    [-3.1, 0.35], [-2.35, 0.35], [-2.35, 0.75], [-0.95, 0.75], [-0.85, 0.35], [3.05, 0.48], [3.05, 0.64], [2.38, 0.72], [2.36, 1.75], [2.3, 4.3], [2.1, 4.9], [1.35, 4.7], [0.95, 4.8],
    [-0.9, 4.75], [-1.7, 4.6], [-1.75, 4.3], [-2.3, 4.1], [-2.35, 1.8], [-3.1, 1.55],
  ]), SILLS.bridge],
  blocks: [
    D.bridge,
    ...seated('bridge', [-0.34, 0.58], [2.45, 3.5], HELM.eye),
    stands('bridge', [-0.93, 0.98], [3.35, 5]),                        // the helm
    ...CREW.flatMap(({ middle: [x, z], half: [w, d], eye }) => seated('bridge', [x - w, x + w], [z - d, z + d], eye)),
    stands('bridge', [-1.75, -1.05], [2.8, 3.65]),                        // under the starboard monitor, which hangs at the eye's height
  ],
  anchors: { door: nav('bridge', [0, 0.8], forward), helm: { at: HELM.stand, facing: forward }, window: nav('bridge', [-1.3, 4.4], forward) },
};

export const HATCH = {
  id: 'hatch', name: 'Hatch room', zone: 'hatch', budget: 49500, lights: 0,
  spawn: nav('hatch', [0.4, 2.4], 0),
  shapes: [area('hatch', [
    [-2.95, 0.95], [-2.75, 0.95], [-2.6, 0.4], [1.35, 0.4], [1.5, 0.6], [2.3, 0.6], [2.2, 1.3], [2.55, 1.88], [3.75, 1.88], [3.75, 4.25], [-3.0, 4.25],
  ]), SILLS.hatch, SILLS.passage],
  blocks: [D.hatch, D.passage],
  anchors: { well: { at: head, facing: forward }, airlock: nav('hatch', [-2.6, 1.0], port) },
};

export const PASSAGE = {
  id: 'passage', name: 'Passage', zone: 'passage', budget: 49500, lights: 0,
  spawn: nav('passage', [0, 2.6], starboard),
  shapes: [
    area('passage', [[-1.95, 0.3], [1.95, 0.3], [1.95, 5.5], [1.76, 5.95], [1.5, 5.95], [1.5, 6.9], [-1.95, 6.9]]),
    area('passage', [[1.7, 3.3], [2.95, 3.3], [2.95, 5.2], [2.36, 5.2], [2.1, 5.4], [1.7, 5.4]]),     // the bay its forward wall steps back in
    area('passage', [[0.1, 6.7], [1.25, 6.7], [1.25, 8.9], [0.1, 8.9]]),
    area('passage', [
      [-9.15, 9.8], [-1.5, 9.8], [0.1, 8.75], [1.7, 8.62], [1.9, 8.42], [1.9, 7.6], [3.05, 7.6], [3.05, 13.7], [-0.45, 13.7], [-0.45, 11.6], [-0.9, 11.6],
      [-4.25, 13.6], [-4.3, 14.6], [-4.12, 15.15], [-3.82, 15.95], [-4.05, 16.0], [-4.25, 16.2], [-4.35, 16.22], [-5.42, 14.7], [-6.15, 14.6], [-9.15, 15.8],
    ]),
    SILLS.passage, SILLS.quarters, SILLS.engine, SILLS.closet,
  ],
  blocks: [D.passage, D.quarters, D.engine, D.closet, stands('passage', [-1.75, -1.0], [5.5, 6.3]),
    // the far end of the vault seen on through the arch, bending forward: its side comes to the floor and its crown to the head
    stands('passage', [-0.72, 0.27], [11.72, 12.5]), stands('passage', [-0.5, 0.65], [12.4, 13.75]), stands('passage', [0.6, 2.25], [12.9, 13.75])],
  anchors: { engine: nav('passage', [-8.6, 15.4], 0), cross: nav('passage', [-7.2, 11.6], starboard), vault: nav('passage', [0, 1.0], starboard) },
};

export const ENGINE = {
  id: 'engine', name: 'Engine room', zone: 'engine', budget: 49500, lights: 0,
  spawn: nav('engine', [0, 1.6], 0),
  shapes: [area('engine', [[-3.85, 0.6], [3.42, 0.6], [3.42, 7.95], [-3.85, 7.95]]), SILLS.engine],
  blocks: [
    D.engine,
    // the two furnaces, side by side with a way between them, and their mouths and feet before them
    ...[-1.905, 1.905].flatMap((x) => { const [a, , b] = inRoom('engine', [x, 0, 7]); return [{ at: [a, b], r: 1.65 }, stands('engine', [x - 1.1, x + 1.1], [5.15, 6.2])]; }),
    // the three legs of the pipe rack, whose pipes cross over the head
    ...[[-2.04, 2.02], [1.42, 2.04], [2.97, 2.02]].map(([x, z]) => { const [a, , b] = inRoom('engine', [x, 0, z]); return { at: [a, b], r: 0.36 }; }),
  ],
  anchors: { pilot: nav('engine', [1.8, 4.6], 0), valve: nav('engine', [3.1, 2.54], starboard) },
};

export const COUCH = { eye: inBlue([-0.92, 1.2, 4.7]), look: inBlue([0.55, 0.5, 4.6]), stand: inBlue([-1.7, 0, 4.7]) };
export const LOUNGE = {
  id: 'lounge', name: 'Blue room', zone: 'lounge', budget: 49500, lights: 0,
  spawn: nav('blueroom', [0, 2.62], port),
  // a body's half width off what is drawn along the door's wall and the console's, and round the corners into the
  // console's alcove. The console's wall is drawn at 7.59 between a body's ankle and its head, and its alcove's jambs
  // at 0.94: with the floor run to 7.42, a walk that swung wide to its edge stood 0.17 m from the wall (2026-12-31).
  shapes: [area('blueroom', [[-2.8, 2.41], [2.8, 2.41], [2.8, 7.32], [0.95, 7.32], [0.75, 7.39], [0.66, 7.59], [0.66, 7.68], [-0.66, 7.68], [-0.66, 7.59], [-0.75, 7.39], [-0.95, 7.32], [-2.8, 7.32]]), SILLS.lounge],
  blocks: [
    D.lounge,
    // each a body's half width out from what is drawn
    stands('blueroom', [-0.89, 1.0], [2.94, 6.72]),                       // the table, a metre in from the door wall's foot
    stands('blueroom', [0.45, 1.6], [2.96, 6.7]),
    ...seated('blueroom', [-1.48, -0.6], [2.96, 6.13], COUCH.eye, 0.06),
    stands('blueroom', [-3.1, -1.91], [6.52, 7.65]),                      // the crates
  ],
  anchors: { door: nav('blueroom', [0, 2.45], port), couch: nav('blueroom', [-1.7, 4.7], port), monitor: nav('blueroom', [0.1, 7.1], port) },
};

export const GALLEY = {
  id: 'galley', name: 'Galley', zone: 'galley', budget: 49500, lights: 0,
  spawn: nav('galley', [-1.7, 1.0], forward),
  shapes: [area('galley', [[-2.5, 0.42], [2.5, 0.42], [2.5, 6.2], [0.6, 6.27], [-1.05, 5.72], [-2.5, 5.72]]), SILLS.galley],
  blocks: [D.galley, stands('galley', [-1.25, 1.25], [2.2, 4.25]), stands('galley', [-0.75, 0.75], [1.6, 4.85])],
  anchors: { door: nav('galley', [0, 0.7], forward), window: nav('galley', [1.6, 5.2], forward) },
};

export const QUARTERS = {
  id: 'quarters', name: 'Crew quarters', zone: 'quarters', budget: 27000, lights: 0,
  spawn: nav('quarters', [0.2, 1.7], starboard),
  shapes: [area('quarters', [[-0.42, 1.25], [2.5, 1.25], [2.75, 1.05], [2.8, 0.4], [3.9, 0.4], [3.9, 2.55], [2.2, 2.55], [2.2, 2.2], [1.05, 2.2], [0.95, 2.55], [-0.42, 2.55]]), SILLS.quarters],
  blocks: [D.quarters, stands('quarters', [-0.6, 2.72], [0.2, 1.24]), stands('quarters', [0.68, 1.05], [1.15, 1.6])],
  anchors: { door: nav('quarters', [0, 2.2], 0), bunks: nav('quarters', [3.2, 1.8], starboard) },
};

export const CLOSET = {
  id: 'closet', name: 'Supply closet', zone: 'closet', budget: 22500, lights: 0,
  spawn: { at: inRoom('closet', [6.0, 0, 0.75]), facing: PLACES.closet.turn + PI },
  shapes: [area('closet', [[5.62, 0.15], [6.45, 0.15], [6.5, 0.85], [6.35, 1.12], [5.15, 1.12], [5.15, 0.75], [5.62, 0.65]]), SILLS.closet],
  blocks: [D.closet],
  anchors: { shelves: { at: inRoom('closet', [5.95, 0, 0.85]), facing: PLACES.closet.turn + PI } },
};

// The package marked DO NOT OPEN, on the hold's floor to port.
const PARCEL = inRoom('hold', [-1.75, 0, 3.3]);
const [HX, , HZ] = PLACES.hold.at;
export const HOLD = {
  id: 'hold', name: 'Cargo hold', zone: 'hold', budget: 49500, lights: 0,
  spawn: { at: inRoom('hold', [0, 0, 1.6]), facing: 0 },
  shapes: [
    area('hold', [[-3.38, 0.32], [3.38, 0.32], [3.38, 9.72], [-3.38, 9.72]], HOLD_Y),
    // the way up to the doors and through them, between the jambs: for the feet while the doors are open,
    // on 0.3 m past the doorway over the stair's top tread outside, where a stride out is set down to
    // cross: whole, or cut just past the doorway (walkThrough in world/floorplan.js)
    { kind: 'rect', at: [HX, HZ - 0.165], half: [DOOR.half * GROW - 0.15, 0.465], y: HOLD_Y, door: true, sill: 0 },
    // aft into the shaft under the well
    { ...slab(WELL_AT[0] - 0.6, WELL_AT[0] + 0.6, -1.06, FORE - 9.5), y: HOLD_Y },
  ],
  blocks: [
    ...[0.95, 4.05, 7.95].flatMap((z) => [-1, 1].map((side) => stands('hold', side > 0 ? [2.95, 3.6] : [-3.6, -2.95], [z - 0.32, z + 0.32]))),   // the ribs' feet
    stands('hold', [2.72, 3.6], [2.85, 3.77]),                          // the crate, clear of the wall, up to the rib's foot
    stands('hold', [2.3, 3.4], [6.3, 7.2]),                           // the litter tray
    { kind: 'rect', at: [PARCEL[0], PARCEL[2]], half: [0.45, 0.45] },
  ],
  anchors: { door: { at: inRoom('hold', [0, 0, 0.8]), facing: forward }, foot: { at: foot, facing: 0 } },
};

// Where the parts that are not in the models go.
export const LAYOUT = {
  // its portholes: their middles, half their height and width, and how far the glass leans in with the
  // hull's curve, a metre up and a metre forward
  hall: { ports: [2.91, 7.38, 11.85].map((z) => [-3.568, 1.615, z]), glass: { half: [0.3516, 0.42], lean: [0.259, -0.045] } },
  lounge: { door: LOUNGE_DOOR.at },
  galley: { door: GALLEY_DOOR.at },
  closet: { door: CLOSET_DOOR.at },
  hold: { floor: HOLD_Y, fore: FORE, package: PARCEL },
  hatch: { airlock: inRoom('hatch', [-3.38, 1.29, 2.48]) },
};

// Where each room's windows look out of the hull (lookout.js), by the name of what holds their panes:
// `room`, the middle of the window in the rooms, lies on `ship`, the middle of the hull's own window it
// stands for; `out` is the way out through it, and `from` a point of the plane before which nothing
// outside is drawn, `room` itself if it is not given.
//   the hall's three portholes, 4.46 m apart, are 3.35 m apart on the hull: the middle one is the second of
//   its row of four and the after one the light in its side door; the forward one looks out ahead of the row
//   the great window is the strip on the nose; it runs back round the room, so its plane is at its ends
//   the galley's is the strip's port end
export const LOOKOUTS = {
  'pe-hall-ports': { room: LAYOUT.hall.ports[1], ship: portAt(1, -1), out: [-1, 0, 0] },
  'pe-window': { room: inRoom('bridge', [0, 1.55, 7.27]), ship: winAt(0, 0.5), out: [0, 0, 1], from: inRoom('bridge', [0, 1.55, 1.9]) },
  'pe-galley-ports': { room: inRoom('galley', [0.75, 1.15, 6.69]), ship: winAt(0.95, 0.5), out: [0, 0, 1] },
};

///////////////
// Whose is what
///////////////

// What each part file builds: its areas and the doorways it gives (each doorway is given once, by
// the file that builds its door). A file's AREAS and DOORWAYS are its line here.
export const OWN = {
  hold: { areas: [HOLD], doorways: [COMPANIONWAY] },
  stair: { areas: [], doorways: [] },
  hatch: { areas: [HATCH], doorways: [] },
  corridor: { areas: [CORRIDOR], doorways: [HATCH_DOOR] },
  bridge: { areas: [BRIDGE], doorways: [BRIDGE_DOOR] },
  helm: { areas: [], doorways: [] },
  lounge: { areas: [LOUNGE], doorways: [LOUNGE_DOOR] },
  galley: { areas: [GALLEY], doorways: [GALLEY_DOOR] },
  passage: { areas: [PASSAGE], doorways: [PASSAGE_DOOR] },
  quarters: { areas: [QUARTERS, CLOSET], doorways: [QUARTERS_DOOR, CLOSET_DOOR] },
  engine: { areas: [ENGINE], doorways: [ENGINE_DOOR] },
};

// Each file and the most triangles it may add, all zones together, and each area's the same: a room's
// model may hold 45,000 (blender/<room>.py), and the file about a tenth of that on top. `seen` is the
// most any zone with the zones through its doorways may hold, which is with every door off it open:
// shut, a door shows nothing and what is behind it is not drawn.
export const BUDGET = {
  hold: 49500, stair: 700, hatch: 49500, corridor: 49500, bridge: 49500, helm: 1000, lounge: 49500, galley: 49500, passage: 49500, quarters: 49500, engine: 49500,
  entry: 1500,                                      // what is built round the hull outside while boarding
  seen: 240000,
};

///////////////
// Where the crew stand (world/people/aboard.js, `stations`)
///////////////

// A figure's station: its place in a room's model, the way it faces there, and half a metre to stray in.
function station(name, room, [x, z], [dx, dz]) {
  const [ax, , az] = inRoom(name, [x, 0, z]);
  const [bx, , bz] = inRoom(name, [x + dx, 0, z + dz]);
  return { room, at: [ax, az], facing: Math.atan2(ax - bx, az - bz), wander: 0.5 };
}
// The hall's three as still 30 has them, left to right from its camera: Amy, Zoidberg behind her shoulder
// and Hermes before him, all looking inboard and a little forward; they are a little farther apart than
// drawn. The owner walks by on their starboard side. Bender is before the engine room's switch plate, as in
// still 34, a metre on from the valve so its wheel can be got at. The Professor is on the side of the board
// that still 40 seats him, on his feet by the wall behind his bench, clear of the way round it. On the bridge
// Leela and Fry are by the seats stills 21 and 23 have them in, on their feet: Leela at the starboard shoulder
// of the captain's chair, which is the owner's to sit in, looking out over the helm; Fry against the port
// wall behind his own seat, turned to his radar desk, off the place the owner stands up from that seat.
export const STATIONS = {
  'amy.glb': station('hall', 'corridor', [-0.7, 4.5], [0.72, 0.69]),
  'zoidberg.glb': station('hall', 'corridor', [-0.2, 3.85], [0.8, 0.6]),
  'hermes.glb': station('hall', 'corridor', [0.2, 4.75], [0.82, 0.57]),
  'bender.glb': station('engine', 'engine', [3.05, 3.8], [0.72, -0.69]),
  'farnsworth.glb': station('blueroom', 'lounge', [-2.45, 4.25], [1, 0]),
  'leela.glb': station('bridge', 'bridge', [-0.7, 2.85], [0, 1]),
  'fry.glb': station('bridge', 'bridge', [1.92, 3.2], [0.35, 1]),
};

export const ROOM_PLAN = { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET, stations: STATIONS };

// Seen from the seat in the hull, for the view before anyone is inside: behind the window strip.
const inHull = hullMap({ hull: { ship: [0, MAIN, 0], room: [0, 0, 0], scale: GROW } }).toShip;
export const HULL_SEAT = { eye: inHull([0, 0.72, 9.9]), look: inHull([0, 0.6, 30]), light: { color: '#FFE4BC', intensity: 1.1 } };
