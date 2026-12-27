// The Ebon Hawk's floor plan and lines: the hull's shape every part is built to, how the rooms line
// up with it, where the owner stands outside, the doorway at the ramp, every area and doorway of the
// inside, and where each part of it goes. Every file in this folder reads its measurements from
// here and none changes them; each part file hands on the areas and doorways listed for it below
// (AREAS.hold and so on), and ebonhawk.js puts them together.
//
// Two coordinates. The hull's: metres at true size, the hangar deck at y = 0, the nose toward +z,
// port toward +x. The room's: the hull's moved down by DECK, so the deck inside is at y = 0; x and z
// are the same in both. A facing is a yaw: 0 looks toward -z (aft), PI toward +z (forward), PI / 2
// toward -x (starboard), -PI / 2 toward +x (port). A bearing round a point is atan2(dx, dz): 0
// forward, PI / 2 to port, -PI / 2 to starboard, PI aft.
//
// The layout is the game's own map of the ship (the WotC deck plan agrees room for room), all on
// one deck: the cockpit at the bow, the communications room off the starboard side of the forward
// corridor as it doglegs aft to the round main hold in the middle; the storage compartment off the
// hold's forward-starboard side; a corridor across the ship through the hold, its arms to the crew
// quarters in the two outboard pods; the ramp passage off the starboard arm, running forward to the
// ramp; aft of the hold the aft corridor on the centre line to the engine room at the stern, with
// the curved med bay wrapping the hold to port, the turret access and its ladder up to the gun
// turret, the cargo hold in the port aft quarter and the garage (the swoop hangar) in the starboard
// aft quarter, both reached by short passages.
import { hullMap } from '../../floorplan.js';

const P = Math.PI;
const D = P / 180;

export const DECK = 1.5;                            // the deck inside, in the hull: one deck throughout
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take
export const CLEAR = 0.35;                          // how far the feet are kept off a wall

// A point at a bearing and distance from a middle, [x, z]; and an [x, z] put on a floor at y.
export const polar = ([x, z], bearing, r) => [x + r * Math.sin(bearing), z + r * Math.cos(bearing)];
export const on = ([x, z], y = 0) => [x, y, z];

///////////////
// The hull's lines
///////////////

// In the hull's coordinates. A flat half-disc after body whose straight forward edge carries three
// blocks: the two outboard pods and, between them on the centre line, the spine running forward to
// the tall cockpit block, which reaches furthest. Between each pod and the spine the flank tube
// housing runs fore and aft, its rounded U cap forward. On the disc: the raised spine box and the
// two raised engine boxes, the engines their after ends. Sizes are the deck plan's (17) brought to
// the berth: 10.2 m either side to the pods' outer faces, 24 m from the stern to the bow.
export const FORM = {
  // The half-disc: its middle and radius at the rim, how far out its top stays flat before it
  // chamfers down to the rim, and the rim's bottom and top; its belly flat out to `under` before it
  // chamfers up to the rim.
  disc: { at: [0, -1.5], r: 10.2, flat: 7.0, top: 4.2, rim: [2.15, 3.15], belly: 1.2, under: 6.0 },
  // The forward body between the pods, forward of the disc's straight edge to the hold's front:
  // the disc's section carried forward.
  body: { half: 6.1, z: [-1.5, 2.8], top: 4.2, belly: 1.2 },
  // The outboard pods: tall chamfered boxes, hexagonal in section, from the disc's edge to their
  // blunt chamfered noses. They hang below the disc and stand above it.
  pods: { x: [6.1, 10.2], z: [-1.5, 7.9], y: [0.95, 4.6], chamfer: 0.7, nose: 1.2 },
  // The cockpit block: two stacked boxes with the glazed band recessed between them on its front
  // and wrapping its forward sides; the tallest part of the ship.
  block: { half: 2.4, z: [6.0, 11.8], y: [0.8, 5.2], glass: [2.45, 3.45], recess: 0.3, sides: [8.6, 11.1] },
  // The raised spine box on the centre line, from the cockpit block to the stern.
  spine: { half: 1.2, z: [-11.0, 6.0], top: 5.0 },
  // The two raised engine boxes over the after disc, the engines their after ends: the nozzles'
  // middles either side, their radius, the height of their axis and z of their faces.
  engines: { x: 3.04, r: 1.11, y: 3.3, z: -12.22, box: { half: 1.3, z: [-12.22, -3.5], top: 4.9 } },
  // The flank tube housings between the spine and each pod, open underneath forward of the body;
  // aft of its front they are the body's own top.
  housings: { x: [2.4, 6.1], z: [2.8, 6.2], y: [2.25, 3.75] },
  // The ramp's slot in the starboard side of the forward body, open from the ground to its roof.
  slot: { x: -5.0, half: 0.8, z: [0.35, 2.8], roof: 3.9 },
  // The beam guns at the ends of the transverse corridor, barrels fore and aft; the turret's small
  // dome on the spine over the turret access; the probe below the bow.
  guns: { x: 10.75, y: 2.9, z: -0.4, long: 2.6 },
  turret: { at: [0, -5.45], r: 1.0, y: 5.0 },
  probe: { at: [0, 11.3], y: [0.4, 0.8] },
  // The landing legs, [x, z]: under each pod and under the cockpit block (05, 07, 10, 11), and two
  // aft under the disc that no frame shows but the ship needs to stand.
  legs: [[8.15, 5.2], [-8.15, 5.2], [0, 9.4], [5.0, -7.5], [-5.0, -7.5]],
};

///////////////
// The ramp, and how the room lines up with the hull
///////////////

// The ramp is a plain plate hinged along its upper (aft) edge in the floor of the ramp passage. Shut,
// it lies level under the starboard tube housing; it swings down until its foot rests on the deck
// ahead, and the owner walks up it heading aft.
export const HINGE = [FORM.slot.x, DECK, 0.6];      // the hinge, in the hull
export const RAMP_LONG = 3.3;                       // the plate's length
export const RAMP_HALF = 0.75;                      // half its width
export const PLATE = 0.06;                          // half its thickness
// How far it swings: its foot's underside then rests on the deck.
export const DOWN = Math.asin(HINGE[1] / Math.hypot(RAMP_LONG, PLATE)) - Math.atan2(PLATE, RAMP_LONG);
// The tread's height in the hull at z, once the ramp is down: the plate's upper face.
export const TREAD = (z) => HINGE[1] + PLATE / Math.cos(DOWN) - (z - HINGE[2]) * Math.tan(DOWN);
export const FOOT = HINGE[2] + RAMP_LONG * Math.cos(DOWN) - PLATE * Math.sin(DOWN);  // where its foot rests on the deck
// The ramp's tread in the room at z, once it is down.
export const rampY = (z) => TREAD(z) - DECK;

// The doorway is across the slot 1.8 m along the deck from the hinge, where the eye walking up the
// ramp passes into the hull. It faces forward, down the ramp. `hollow` is the slot behind it.
export const DOOR_Z = HINGE[2] + 1.8;
const SILL = [HINGE[0], TREAD(DOOR_Z), DOOR_Z];
export const THRESHOLD = {
  ship: SILL,
  room: [SILL[0], SILL[1] - DECK, SILL[2]],
  out: 0,
  turn: 0,
  scale: 1,
  half: 0.7,
  high: 2.3,
  hollow: { wide: 1.5, high: 2.4, deep: DOOR_Z - FORM.slot.z[0] },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the hull's footprint, too low to walk under, which the feet go round, leaving the way up
// the ramp between the starboard pod and the cockpit block, under the tube housing; where boarding
// brings the owner to stand, 3.3 m before the doorway on the ramp's line looking up it into the
// slot; the way round to there from the aisle, in front of the bow and straight aft between the
// starboard pod and the cockpit block; and how far away walking gets them out.
const STAND = [HINGE[0], EYE, DOOR_Z + 3.3];
const { disc, body, pods, block } = FORM;
const slotPort = HINGE[0] + RAMP_HALF + 0.05;       // the slot's port edge, where the forward body's block starts
export const PORCH = {
  stand: STAND,
  look: [HINGE[0], 1.6, -0.6],
  floor(x, z, open = 0) {
    // Down, the tread, and the deck past its foot. Moving or shut, nothing under its whole sweep:
    // shut, it lies level at the height of a chest, and while it swings the feet would be caught.
    if (Math.abs(x - HINGE[0]) <= RAMP_HALF + 0.1 && z >= HINGE[2] && z <= HINGE[2] + RAMP_LONG + 0.1) {
      if (open < 0.97) return null;
      if (z <= FOOT) return Math.abs(x - HINGE[0]) <= RAMP_HALF - 0.1 ? TREAD(z) : null;
    }
    return 0;
  },
  blocks: [
    { kind: 'ring', at: disc.at, r0: 0, r1: disc.r + 0.3, a0: P / 2, a1: 1.5 * P },                                                                // the half-disc
    { at: [(slotPort + body.half + 0.2) / 2, (body.z[0] + body.z[1]) / 2], half: [(body.half + 0.2 - slotPort) / 2, (body.z[1] - body.z[0]) / 2] },  // the forward body, port of the slot
    ...[1, -1].map((side) => ({ at: [(side * (pods.x[0] + pods.x[1])) / 2, (pods.z[0] + pods.z[1]) / 2 + 0.1], half: [(pods.x[1] - pods.x[0]) / 2 + 0.15, (pods.z[1] - pods.z[0]) / 2 + 0.2] })),  // the pods
    { at: [0, (body.z[1] + block.z[1]) / 2 + 0.1], half: [block.half + 0.2, (block.z[1] - body.z[1]) / 2 + 0.2] },                                  // the spine and the cockpit block
  ],
  via: [[-12, EYE, 15.5], [HINGE[0], EYE, 15.5]],
  away: 18,
  hint: 'Walk up the ramp, or press F to lower it',
};

///////////////
// The helm
///////////////

// The pilot's seat: the left-hand (port) of the two front seats, looking out through the long
// centre pane. SEAT is in the hull, for the view from the cockpit before anyone is inside; HELM in
// the room. `stand` is behind the seat.
const PILOT = [1.05, 10.0];
export const SEAT = { eye: on(PILOT, DECK + 1.2), look: [PILOT[0], DECK + 1.32, 30.0], light: { color: '#CFE4F2', intensity: 0.8 } };
export const HELM = {
  eye: toRoom(SEAT.eye),
  look: toRoom(SEAT.look),
  stand: [PILOT[0], 0, PILOT[1] - 0.85],
};

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the
// eye is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; the
// seat faces +z.
export const seatBlocks = ([x, z], wide = 0.6) => [
  { at: [x, z - 0.275], half: [wide / 2 + 0.1, 0.225] },
  { at: [x, z + 0.195], half: [wide / 2 + 0.1, 0.145] },
  { at: [x - wide / 2 + 0.03, z], half: [0.15, 0.07] },
  { at: [x + wide / 2 - 0.03, z], half: [0.15, 0.07] },
];

///////////////
// Where each part of the inside goes
///////////////

// Points in the room. These are the joints between the files: each file builds what is named for
// it and places it here, and the plan's shapes and blocks are placed by the same numbers. `x` and
// `z` pairs are [low, high] spans of walls' inner faces; `roof` is the ceiling over the deck. Rings
// are round a middle `at`, from `r0` to `r1`, between bearings `a0` and `a1`.
export const LAYOUT = {
  // hold.js. The main hold: round, the octagonal table in the middle, the curved bench wrapping its
  // aft side, the workstation against the forward-port wall, the big round white lamp overhead.
  hold: { at: [0, -0.4], r: 3.3, roof: 2.6, lamp: { r: 0.79, y: 2.55 } },
  table: { at: [0, -0.4], r: 1.0, high: 0.76, step: 1.2 },                            // octagonal, on a stepped base
  bench: { r0: 1.55, r1: 2.0, a0: 128 * D, a1: 232 * D, seat: 0.45 },                  // round the table, bearings from the hold's middle
  work: { at: polar([0, -0.4], 52 * D, 2.65), half: [0.75, 0.3], turn: 52 * D, high: 0.95 },  // the counter with its screen against the forward-port wall
  // The corridor across the ship through the hold, its arms out to the crew quarters.
  arms: { z: -0.4, half: 0.75, to: 9.7, roof: 2.5 },
  // The ramp passage off the starboard arm, forward to the slot and the ramp.
  ramp: { x: FORM.slot.x, half: 0.75, z: [0.35, FORM.slot.z[1]], roof: 2.4, hinge: HINGE[2], door: DOOR_Z },
  // The storage compartment off the hold's forward-starboard side; door: its bearing from the
  // hold's middle.
  storage: { x: [-3.95, -2.65], z: [1.45, 2.65], roof: 2.3, door: -52 * D },
  // cockpit.js. The forward corridor from the hold's forward-port door, its dogleg to the centre
  // line, and the cockpit door; the communications room off its starboard side.
  corridor: { points: [[1.0, 2.75], [1.0, 5.3], [0, 6.3], [0, 7.0]], half: 1.15, roof: 2.5 },   // as wide as the round doorways' bore
  comms: { x: [-2.15, -0.35], z: [3.3, 6.0], roof: 2.4, door: [-0.25, 0, 4.4] },
  cockpit: { x: [-2.2, 2.2], z: [7.0, 11.4], roof: 2.4, glass: { sill: 0.95, header: 1.95, side: [8.6, 11.0] } },
  pilot: PILOT,                                                                        // [x, z] of the seated eye, port
  copilot: [-1.05, 10.0],                                                              // and starboard
  pedestal: { at: [0, 10.15], half: [0.32, 0.65], high: 1.45 },                        // the tall equipment block between the front seats
  rearSeats: [[1.5, 8.75, -P / 2], [-1.5, 8.75, P / 2]],                               // [x, z, facing]: the two seats behind, facing outboard
  consoles: { z: [10.75, 11.4], top: 0.9 },                                            // the wrap-round consoles under the window
  navmap: { at: [2.0, 7.75], half: [0.2, 0.55], screens: [0.9, 2.1] },                // the galaxy map's wall bank, port, as you enter: its screens' bottom and top
  afterConsole: { at: [-1.35, 7.8], half: [0.3, 0.3] },                                // the free-standing console, starboard aft
  // quarters.js. The crew quarters in the pods. Three bunk recesses on each outboard wall, each [z]
  // of its middle, under pale-blue lit panels; the ceiling slopes from inboard to outboard.
  dorms: {
    port: { x: [6.35, 9.85], z: [0.6, 4.6], door: [7.2, 0, 0.475] },
    stbd: { x: [-9.85, -6.35], z: [0.6, 4.6], door: [-7.2, 0, 0.475] },
    roof: [2.7, 1.95],
    bunks: { x: [8.05, 9.85], z: [1.25, 2.6, 3.95], wide: 1.0, top: 0.6 },             // port; the starboard ones mirrored in x
  },
  // The med bay: curved, wrapping the hold aft on the port side of the aft corridor.
  medbay: { at: [0, -0.4], r0: 3.65, r1: 5.5, a0: 105 * D, a1: 160 * D, roof: 2.4, door: [1.3, 0, -4.6] },
  // aft.js. The aft corridor from the hold's aft door to the engine room, the turret access on it,
  // the short passages to the garage and the cargo hold.
  aft: { half: 1.15, z: [-7.5, -3.7], roof: 2.5, access: { half: 1.45, z: [-5.9, -5.0] } },   // as wide as the round doorways' bore
  passages: { garage: { z: -4.2, x: [-3.73, -1.15] }, cargo: { z: -6.5, x: [1.15, 2.74] }, half: 0.7, roof: 2.5 },
  turret: { at: [0, -5.45], floor: 2.7, r: 0.75, ladder: [-0.85, -5.45] },           // the gunner's seat under the dome, up the ladder
  // Both quarters of the after disc are rings round the disc's middle; the roof falls from inboard
  // to outboard under the disc's chamfer.
  cargo: { at: FORM.disc.at, r0: 5.7, r1: 9.1, a0: 108 * D, a1: 157 * D, roof: [2.3, 1.7], door: [2.74, 0, -6.5] },
  garage: { at: FORM.disc.at, r0: 4.6, r1: 9.1, a0: -150 * D, a1: -102 * D, roof: [2.3, 1.7], door: [-3.73, 0, -4.2] },
  engine: { x: [-2.3, 2.3], z: [-11.0, -7.65], roof: 2.6, door: [0, 0, -7.5], housings: 0.94, drive: { at: [0, -10.4], half: [0.8, 0.55], high: 1.1 } },
  // The point lights, nearest first in each zone.
  lamps: {
    ramp: [FORM.slot.x, 2.0, 1.0],
    hold: [0, 2.3, -0.4],
    table: [0, 1.4, -0.4],
    arm: [-6.2, 2.1, -0.4],
    corridor: [0.8, 2.1, 4.6],
    cockpit: [0, 1.6, 8.6],
    panel: [0, 1.2, 10.8],
    comms: [-1.25, 2.0, 4.6],
    portdorm: [7.3, 2.3, 2.6],
    stbddorm: [-7.3, 2.3, 2.6],
    medbay: [2.9, 2.1, -3.6],
    aft: [0, 2.1, -6.6],
    turret: [0, 4.0, -5.45],
    cargo: [4.6, 1.9, -6.6],
    garage: [-4.6, 1.9, -6.3],
    engine: [0, 2.3, -9.3],
  },
};

///////////////
// The areas and doorways, by the file that builds them
///////////////

const { hold, arms, ramp, storage, corridor, comms, cockpit, dorms, medbay, aft, passages, turret, cargo, garage, engine } = LAYOUT;
const [hx, hz] = hold.at;
const inner = hold.r - CLEAR;                       // the hold's floor, kept off its round wall
const armHalf = arms.half - CLEAR;                  // the arms' floor, kept off their walls
const armReach = arms.to - CLEAR;                   // how far out along an arm the feet go
const treadHalf = ramp.half - 0.2;                  // the ramp's floor, kept off the slot's walls
const lip = 0.45;                                   // the floor run through a doorway either side of its wall
const MARGIN = 0.15;                                // what a block keeps the feet off the face of what it stands for
const INTO = 1.0;                                   // how far a passage's floor runs on into a curved room

// The floor through a doorway: from `reach` short of the wall on one side to `reach` past it on
// the other, its width the opening's less a hand's breadth each side. `along` is the bearing it is
// walked through.
const gap = (x, z, wide, along = 0, reach = lip) => ({ kind: 'rect', at: [x, z], half: [wide / 2 - 0.18, reach], turn: along, y: 0 });
// A rect block grown by `by` all round.
const grown = ({ at, half, turn }, by = MARGIN) => ({ kind: 'rect', at, half: [half[0] + by, half[1] + by], turn: turn ?? 0 });
// A ring's walkable floor, kept `inset` off its walls, round and radial.
const ringFloor = ({ at, r0, r1, a0, a1 }, inset = CLEAR) => ({ kind: 'ring', at, r0: r0 + inset, r1: r1 - inset, a0: a0 + inset / r0, a1: a1 - inset / r0, y: 0 });

// A dorm's floor and blocks, port (side 1) or starboard (side -1).
function dorm(side) {
  const own = side > 0 ? dorms.port : dorms.stbd;
  const { bunks } = dorms;
  const [x0, x1] = own.x;
  const bunkX = side > 0 ? bunks.x : [-bunks.x[1], -bunks.x[0]];
  return {
    shapes: [
      { kind: 'rect', at: [(x0 + x1) / 2, (own.z[0] + own.z[1]) / 2], half: [(x1 - x0) / 2 - CLEAR, (own.z[1] - own.z[0]) / 2 - CLEAR], y: 0 },
      gap(own.door[0], own.door[2], RING[0], 0, 0.6),
    ],
    blocks: [
      // The three bunks along the outboard wall and their raised frames, as one run.
      { at: [(bunkX[0] + bunkX[1]) / 2, (bunks.z[0] + bunks.z[2]) / 2], half: [(bunkX[1] - bunkX[0]) / 2 + MARGIN, (bunks.z[2] - bunks.z[0] + bunks.wide) / 2 + 0.05] },
    ],
  };
}

// The hold's door bearings, from its middle: the forward corridor, the storage compartment, the
// arms either side, the aft corridor; and where each is in its wall.
const RING = [1.1, 2.25];                           // a round doorway: its width at the floor and its height
const RING_FACE = 0.3;                              // how far a ring's lower bore reaches either side of its doorway's line
const COMMS_CUT = corridor.points[1][0] + corridor.points[1][1] - (corridor.half + CLEAR) * Math.SQRT2;  // the comms room's floor kept off the dogleg's wall
const fwdBearing = Math.asin(corridor.points[0][0] / hold.r);
export const HOLD_DOORS = { corridor: fwdBearing, storage: storage.door, port: P / 2, stbd: -P / 2, aft: P };
const holdDoor = (bearing) => polar(hold.at, bearing, hold.r);

export const AREAS = {
  hold: [
    {
      id: 'ramp',
      name: 'The ramp',
      zone: 'hold',
      budget: 4200,
      lights: 1,
      spawn: { at: [ramp.x, rampY(1.2), 1.2], facing: 0 },
      shapes: [
        // The tread from the hinge down to the doorway, and past the doorway a little way down the
        // hull's ramp, walked only while it is down; and the landing at its head, level with the arm.
        { kind: 'rect', at: [ramp.x, (ramp.hinge + 0.02 + ramp.door) / 2], half: [treadHalf, (ramp.door - ramp.hinge - 0.02) / 2], floor: (x, z) => rampY(z) },
        { kind: 'rect', at: [ramp.x, ramp.door + 0.225], half: [treadHalf, 0.225], floor: (x, z) => rampY(z), door: true },
        { kind: 'rect', at: [ramp.x, (arms.z + ramp.hinge + 0.15) / 2], half: [treadHalf, (ramp.hinge + 0.15 - arms.z) / 2], y: 0 },
      ],
      anchors: {
        door: { at: THRESHOLD.room, facing: 0 },
        head: { at: [ramp.x, 0, ramp.hinge - 0.1], facing: 0 },
      },
    },
    {
      id: 'hold',
      name: 'Main hold',
      zone: 'hold',
      budget: 34000,
      lights: 2,
      spawn: { at: [hx - 2.2, 0, hz + 0.6], facing: -P / 2 },
      shapes: [{ kind: 'circle', at: hold.at, r: inner, y: 0 }],
      blocks: [
        { at: LAYOUT.table.at, r: LAYOUT.table.step + 0.15 },
        { kind: 'ring', at: hold.at, r0: LAYOUT.bench.r0 - 0.25, r1: LAYOUT.bench.r1 + 0.15, a0: LAYOUT.bench.a0 - 0.08, a1: LAYOUT.bench.a1 + 0.08 },
        grown(LAYOUT.work, 0.1),
      ],
      anchors: {
        table: { at: [hx, 0, hz + 1.75], facing: 0 },
        work: { at: on(polar(hold.at, 52 * D, 1.75)), facing: P + 52 * D },
      },
    },
    {
      id: 'arms',
      name: 'Transverse corridor',
      zone: 'hold',
      budget: 5400,
      lights: 1,
      spawn: { at: [-3.9, 0, arms.z], facing: P / 2 },
      // Each arm from inside the hold's round wall to near its far end.
      shapes: [1, -1].map((side) => ({ kind: 'rect', at: [(side * (hold.r - 0.6 + armReach)) / 2, arms.z], half: [(armReach - hold.r + 0.6) / 2, armHalf], y: 0 })),
      anchors: {
        portEnd: { at: [armReach - 0.3, 0, arms.z], facing: -P / 2 },
        stbdEnd: { at: [-armReach + 0.3, 0, arms.z], facing: P / 2 },
      },
    },
    {
      id: 'storage',
      name: 'Storage compartment',
      zone: 'hold',
      budget: 4000,
      lights: 0,
      spawn: { at: [(storage.x[0] + storage.x[1]) / 2, 0, (storage.z[0] + storage.z[1]) / 2], facing: P / 2 },
      shapes: [
        { kind: 'rect', at: [(storage.x[0] + storage.x[1]) / 2, (storage.z[0] + storage.z[1]) / 2], half: [(storage.x[1] - storage.x[0]) / 2 - 0.3, (storage.z[1] - storage.z[0]) / 2 - 0.3], y: 0 },
        gap(...holdDoor(storage.door), 1.1, storage.door, 0.6),
      ],
      anchors: {},
    },
  ],
  cockpit: [
    {
      id: 'corridor',
      name: 'Forward corridor',
      zone: 'cockpit',
      budget: 5000,
      lights: 1,
      spawn: { at: [1.0, 0, 4.2], facing: P },
      // Its full width between the two round doorways' faces, and through each doorway only as wide
      // as the ring's sill, from inside the hold's wall to past the cockpit's door.
      shapes: [
        // The path's ends are round, as wide as the floor: a square end at the hold's ring.
        { kind: 'path', points: [[1.0, holdDoor(fwdBearing)[1] + RING_FACE + corridor.half - CLEAR], ...corridor.points.slice(1, -1)], half: corridor.half - CLEAR, y: 0 },
        { kind: 'rect', at: [1.0, holdDoor(fwdBearing)[1] + RING_FACE + (corridor.half - CLEAR) / 2], half: [corridor.half - CLEAR, (corridor.half - CLEAR) / 2], y: 0 },
        gap(1.0, holdDoor(fwdBearing)[1], RING[0], 0, lip + 0.1),
      ],
      anchors: {
        hold: { at: [1.0, 0, 3.4], facing: P },
        comms: { at: [0.85, 0, comms.door[2]], facing: P / 2 },
      },
    },
    {
      id: 'comms',
      name: 'Communications room',
      zone: 'comms',
      budget: 16000,
      lights: 1,
      spawn: { at: [-1.25, 0, 4.6], facing: P / 2 },
      shapes: [
        // Its forward inboard corner cut off on the line of the corridor's dogleg (x + z = COMMS_CUT).
        { kind: 'poly', points: [[comms.x[0] + CLEAR, comms.z[0] + CLEAR], [comms.x[1] - CLEAR, comms.z[0] + CLEAR], [comms.x[1] - CLEAR, COMMS_CUT - comms.x[1] + CLEAR], [COMMS_CUT - comms.z[1] + CLEAR, comms.z[1] - CLEAR], [comms.x[0] + CLEAR, comms.z[1] - CLEAR]], y: 0 },
        gap(comms.door[0], comms.door[2], 0.9, P / 2, 0.85),
      ],
      anchors: { desk: { at: [-1.25, 0, 4.0], facing: 0 } },
    },
    {
      id: 'cockpit',
      name: 'Cockpit',
      zone: 'cockpit',
      budget: 41000,
      lights: 2,
      spawn: { at: [0, 0, 8.0], facing: P },
      shapes: [
        { kind: 'rect', at: [0, (cockpit.z[0] + CLEAR + LAYOUT.consoles.z[0] - 0.1) / 2], half: [cockpit.x[1] - CLEAR, (LAYOUT.consoles.z[0] - 0.1 - cockpit.z[0] - CLEAR) / 2], y: 0 },
        gap(0, cockpit.z[0], RING[0]),
      ],
      blocks: [
        ...seatBlocks(LAYOUT.pilot),
        ...seatBlocks(LAYOUT.copilot),
        ...LAYOUT.rearSeats.map(([x, z]) => ({ at: [x, z], half: [0.4, 0.4] })),
        grown(LAYOUT.pedestal, 0.05),
        grown(LAYOUT.navmap, 0.1),
        grown(LAYOUT.afterConsole, 0.1),
      ],
      anchors: {
        helm: { at: HELM.stand, facing: P },
        navmap: { at: [1.25, 0, LAYOUT.navmap.at[1]], facing: -P / 2 },
      },
    },
  ],
  quarters: [
    {
      id: 'portdorm',
      name: 'Port crew quarters',
      zone: 'portdorm',
      budget: 21000,
      lights: 1,
      spawn: { at: [7.2, 0, 1.4], facing: P },
      ...dorm(1),
      anchors: { bunks: { at: [7.3, 0, 2.6], facing: -P / 2 } },
    },
    {
      id: 'stbddorm',
      name: 'Starboard crew quarters',
      zone: 'stbddorm',
      budget: 21000,
      lights: 1,
      spawn: { at: [-7.2, 0, 1.4], facing: P },
      ...dorm(-1),
      anchors: { bunks: { at: [-7.3, 0, 2.6], facing: P / 2 } },
    },
    {
      id: 'medbay',
      name: 'Med bay',
      zone: 'medbay',
      budget: 18000,
      lights: 2,
      spawn: { at: on(polar(medbay.at, 136 * D, 4.45)), facing: P / 2 },
      shapes: [
        // Kept clear of the curved bench along the outer wall.
        ringFloor({ ...medbay, r1: medbay.r1 - 0.45 }),
        gap(medbay.door[0] + 0.1, medbay.door[2], RING[0], -P / 2, 0.6),
      ],
      anchors: { bed: { at: on(polar(medbay.at, 124 * D, 4.4)), facing: P / 2 } },
    },
  ],
  aft: [
    {
      id: 'aft',
      name: 'Aft corridor',
      zone: 'aft',
      budget: 6000,
      lights: 2,
      spawn: { at: [0, 0, -4.8], facing: 0 },
      shapes: [
        // Full width between the two round doorways' faces; through each doorway as wide as its sill.
        { kind: 'rect', at: [0, (aft.z[0] + aft.z[1]) / 2], half: [aft.half - CLEAR, (aft.z[1] - aft.z[0]) / 2 - RING_FACE], y: 0 },
        { kind: 'rect', at: [0, (hz - hold.r + 0.6 + aft.z[0] - lip) / 2], half: [RING[0] / 2 - 0.18, (hz - hold.r + 0.6 - aft.z[0] + lip) / 2], y: 0 },
        { kind: 'rect', at: [0, (aft.access.z[0] + aft.access.z[1]) / 2 - 0.06], half: [aft.access.half - CLEAR, (aft.access.z[1] - aft.access.z[0]) / 2 - 0.11], y: 0 },
        // The passages to the garage and the cargo hold, each on into the room past its doorway,
        // as far as the room's floor kept off its curved inner wall.
        // Each from the corridor's middle, through its side wall.
        { kind: 'rect', at: [(passages.garage.x[0] - INTO) / 2 - 0.45, passages.garage.z], half: [(INTO - passages.garage.x[0]) / 2 - 0.45, passages.half - CLEAR], y: 0 },
        // Its last stretch to the corridor keeps off the hold doorway's ring, which reaches into its fore side.
        { kind: 'rect', at: [-0.45, passages.garage.z - 0.125], half: [0.45, passages.half - CLEAR - 0.125], y: 0 },
        { kind: 'rect', at: [(passages.cargo.x[1] + INTO) / 2, passages.cargo.z], half: [(passages.cargo.x[1] + INTO) / 2, passages.half - CLEAR], y: 0 },
      ],
      // The ladder up to the turret's hatch, standing in the corridor under it.
      blocks: [{ at: turret.ladder, half: [0.28, 0.38] }],
      anchors: { ladder: { at: [turret.ladder[0] + 0.6, 0, turret.ladder[1]], facing: P / 2 } },
    },
    {
      id: 'turret',
      name: 'Gun turret',
      zone: 'turret',
      budget: 14000,
      lights: 1,
      spawn: { at: [turret.at[0], turret.floor, turret.at[1]], facing: P },
      shapes: [{ kind: 'circle', at: turret.at, r: turret.r, y: turret.floor, holes: [{ kind: 'rect', at: [turret.ladder[0] + 0.1, turret.ladder[1]], half: [0.4, 0.38] }] }],
      anchors: {},
    },
    {
      id: 'cargo',
      name: 'Cargo hold',
      zone: 'cargo',
      budget: 11000,
      lights: 1,
      spawn: { at: on(polar(cargo.at, 130 * D, 7.2)), facing: -P / 2 },
      shapes: [ringFloor(cargo)],
      anchors: {},
    },
    {
      id: 'garage',
      name: 'Garage',
      zone: 'garage',
      budget: 21500,
      lights: 2,
      spawn: { at: on(polar(garage.at, -125 * D, 6.4)), facing: P / 2 },
      shapes: [ringFloor(garage)],
      anchors: {},
    },
    {
      id: 'engine',
      name: 'Engine room',
      zone: 'engine',
      budget: 14500,
      lights: 2,
      spawn: { at: [0, 0, -8.4], facing: 0 },
      shapes: [
        // Between the ribbed housings down both sides.
        { kind: 'rect', at: [0, (engine.z[0] + engine.z[1]) / 2], half: [(engine.x[1] - engine.x[0]) / 2 - engine.housings - 0.1, (engine.z[1] - engine.z[0]) / 2 - CLEAR], y: 0 },
        gap(engine.door[0], engine.door[2], RING[0], 0, 0.6),
      ],
      blocks: [grown(engine.drive)],
      anchors: { drive: { at: [0, 0, engine.drive.at[1] + engine.drive.half[1] + 0.7], facing: 0 } },
    },
  ],
};

// Each doorway is listed with the file that builds it: the one on its far side from the hold. All
// but the ramp passage's mouth, the comms room's and the storage compartment's are KOTOR's round
// doorways, open; `span` is the width at the floor and the height.
export const DOORWAYS = {
  hold: [
    { id: 'd-arm-port', between: ['hold', 'arms'], at: on(holdDoor(P / 2)), span: RING, facing: -P / 2 },
    { id: 'd-arm-stbd', between: ['hold', 'arms'], at: on(holdDoor(-P / 2)), span: RING, facing: P / 2 },
    { id: 'd-ramp', between: ['arms', 'ramp'], at: [ramp.x, 0, arms.z + arms.half], span: [1.5, 2.4], facing: P },
    { id: 'd-storage', between: ['hold', 'storage'], at: on(holdDoor(storage.door)), span: [1.1, 2.2], facing: P + storage.door },
  ],
  cockpit: [
    { id: 'd-corridor', between: ['hold', 'corridor'], at: on(holdDoor(fwdBearing)), span: RING, facing: P },
    { id: 'd-comms', between: ['corridor', 'comms'], at: comms.door, span: [1.1, 2.2], facing: P / 2 },
    { id: 'd-cockpit', between: ['corridor', 'cockpit'], at: [0, 0, cockpit.z[0]], span: RING, facing: P },
  ],
  quarters: [
    { id: 'd-portdorm', between: ['arms', 'portdorm'], at: dorms.port.door, span: RING, facing: P },
    { id: 'd-stbddorm', between: ['arms', 'stbddorm'], at: dorms.stbd.door, span: RING, facing: P },
    { id: 'd-medbay', between: ['aft', 'medbay'], at: medbay.door, span: RING, facing: -P / 2 },
  ],
  aft: [
    { id: 'd-aft', between: ['hold', 'aft'], at: on(holdDoor(P)), span: RING, facing: 0 },
    { id: 'd-turret', between: ['aft', 'turret'], at: [turret.at[0], turret.floor, turret.at[1]], span: [0.9, 0.9], facing: P },
    { id: 'd-garage', between: ['aft', 'garage'], at: garage.door, span: RING, facing: P / 2 },
    { id: 'd-cargo', between: ['aft', 'cargo'], at: cargo.door, span: RING, facing: -P / 2 },
    { id: 'd-engine', between: ['aft', 'engine'], at: engine.door, span: RING, facing: 0 },
  ],
};

// Service passage layout for the adjoining builders. Opening a passage needs its floors,
// wall cuts and collision blocks together. The active graph ends at the doors listed above.
export const SERVICE_PASSAGES = {
  garage: {
    points: [[ramp.x, arms.z], [ramp.x, -1.7], [-5.3, -2.65], [-5.6, -3.45]],
    width: 1.6,
    roof: 2.35,
    doors: [
      { id: 'd-service-stbd', between: ['arms', 'garage-service'], at: [ramp.x, 0, arms.z - arms.half], span: [1.1, 2.2], facing: 0 },
      { id: 'd-service-garage', between: ['garage-service', 'garage'], at: [-5.3, 0, -2.65], span: [1.1, 2.2], facing: 0 },
    ],
  },
  cargo: {
    points: [[5.8, arms.z], [5.8, -1.4], [5.7, -2.7], [4.9, -4.2], [3.7, -5.75], [2.2, -6.5], [0.75, -6.5]],
    width: 1.6,
    roof: 2.35,
    doors: [
      { id: 'd-service-port', between: ['arms', 'port-service'], at: [5.8, 0, arms.z - arms.half], span: [1.1, 2.2], facing: 0 },
      { id: 'd-service-aft', between: ['port-service', 'aft'], at: [aft.half, 0, passages.cargo.z], span: [1.1, 2.2], facing: P / 2 },
    ],
  },
};

// The ladder between the turret access and the turret: where its foot and head are, the two ends
// its controls (act 'go', how 'climb') carry the owner between.
export const LADDER = {
  foot: [turret.ladder[0] + 0.6, 0, turret.ladder[1]],
  head: [turret.at[0] - 0.3, turret.floor, turret.at[1]],
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  hold: 47600,                                      // the ramp passage, the main hold, the arms and the storage compartment
  cockpit: 62000,                                   // the forward corridor, the communications room and the cockpit
  quarters: 60000,                                  // both crew quarters and the med bay
  aft: 67000,                                       // the aft corridor, the turret, the cargo hold, the garage and the engine room
  entry: 3000,                                      // what is built round the hull outside while boarding
  seen: 127500,
};

export const ROOM_PLAN = { climb: CLIMB, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };
