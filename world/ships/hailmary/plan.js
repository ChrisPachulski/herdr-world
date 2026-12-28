// The Hail Mary's floor plan and the datum its hull is built to: how its rooms line up with its
// hull, where the owner stands outside, the lift car's gate, every area, doorway, block, seat,
// ladder and fitting of the inside, and the measures of the hull itself. Every file in this folder
// reads its measurements from here and none changes them. The areas and doorways are written here,
// each under the file that builds it (AREAS.lift, DOORWAYS.lift, ...); that file hands them on as
// its own AREAS and DOORWAYS, and hailmary.js puts them together. design.md beside the worktree
// says what each part becomes and which frames of the film it follows.
//
// The hull's coordinates: metres, the hangar deck at y = 0, the ship standing on its tail with its
// nose toward +y, the gantry and the airlock toward +z (the aisle). The room's: metres, the lift
// car's floor on the hangar deck at y = 0, the ship's long axis at x = 0 and z = 0, the airlock and
// the gantry toward +z, as the hull has them. The hull is built under true size and the rooms at
// GROW times it: a point of the hull is a point of the room once it is moved so the car gate's
// sill falls on the room's gate and grown by GROW (toRoom and toShip). The room's car rises up the
// gantry with the owner to the airlock; the hull's stays on the deck.
//
// A facing is a yaw: 0 looks toward -z (from the airlock into the ship), PI toward +z (out of the
// gate), -PI / 2 toward +x.
//
// The crew section is a stack of four decks under thrust, as in the novel, the control room on top
// and the lab, the dormitory (the film's Medical Bay) and the observation room under it in turn.
// One ladder through a round hatch in each floor joins them, in one column (HATCH), its rungs on
// the column's +z side. Each room has the film's own shape: the control room a short cylinder lying
// along z with the airlock's inner hatch in its +z end and the main bank on its -z end; the lab and
// the dormitory long box-section modules along z; the observation room a short box with the
// octagonal window in its +z wall. The airlock opens off the control room's +z end.
import { hullMap } from '../../floorplan.js';

export const GROW = 1.4;                            // room metres to one hull metre
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take

const PI = Math.PI;
const round = (v) => Math.round(v * 1000) / 1000;

///////////////
// The hull's datum (hull metres)
///////////////

// Read from the film's frames (design.md, "Hull"): a bundle of three long white tanks round a thin
// spine, about ten tank widths long, the radiators crossing the aft end, the spine's forward modules
// running on past the tank noses to the docking ring. hull.js builds to these and nothing else.
export const LENGTH = { aft: 0.35, nose: 19.75 };    // the drive cluster's aft face and the docking ring's face

// The three tanks: their bearings round the axis (two toward the aisle, one behind), how far their
// axes stand off the ship's, their radius; the straight barrel from y0 to its flat nose at y1, the
// joints between its barrel sections, the wide foil band and the small patch near the nose.
export const TANKS = {
  bearings: [PI / 3, PI, (5 * PI) / 3],
  at: 2.05,
  r: 0.975,
  y0: 6.0,
  y1: 16.9,
  joints: [8.3, 10.6, 12.9, 15.5],                   // raised grey rings between barrel sections
  girth: [0.975, 0.955, 0.985, 0.96, 0.975],         // each section's radius, aft to forward
  band: [14.45, 15.15],                              // the wide orange-gold foil band
  patch: [16.35, 16.7],                              // the narrower gold patch near the nose
};
// Each tank's aft end: a long round tapered cone (the elbow), bending in from the barrel's aft end
// to its tip beside the drive cluster.
export const ELBOW = { at: 0.95, y: 0.8, r: 0.5 };

// The drive cluster at the spine's aft end: dark machinery, the toothed ring and the gold-orange foil
// over it, the four small nozzles at the aft block's corners. No bell.
export const DRIVE = {
  y0: LENGTH.aft, y1: 3.9, r: 0.78,
  ring: { y: 3.35, r: 0.95, teeth: 36 },             // the toothed ring
  foil: [3.45, 3.9],                                 // the foil wrap over it
  nozzles: { at: 0.55, r: 0.13, y0: LENGTH.aft, y1: 0.75, bearings: [PI / 4, (3 * PI) / 4, (5 * PI) / 4, (7 * PI) / 4] },
  face: [0, LENGTH.aft - 0.05, 0],                   // the middle of the aft face, where the burn's disc lies
};

// The large crew module over the drive cluster (frame 10): ribbed ring plating, port covers, the
// grille, rails, the logo, and the dark radial strut frame at its forward end.
export const MODULE = { y0: 3.9, y1: 7.6, r: 0.88, frame: [7.6, 8.1] };

// The spine forward of it, aft to forward: modules of mixed widths, every one thinner than a tank,
// ending in the docking ring (frame 13). `paint` is a hint: hull white, plate grey, dark, foil.
export const SPINE = [
  { name: 'frame', y0: 7.6, y1: 8.1, r: 0.66, paint: 'dark' },
  { name: 'node', y0: 8.1, y1: 9.7, r: 0.55, paint: 'hull' },
  { name: 'boxes', y0: 9.7, y1: 11.1, r: 0.46, paint: 'plate' },
  { name: 'hab', y0: 11.1, y1: 13.7, r: 0.66, paint: 'hull' },
  { name: 'neck', y0: 13.7, y1: 14.25, r: 0.44, paint: 'dark' },
  { name: 'lock', y0: 14.25, y1: 16.0, r: 0.62, paint: 'hull' },
  { name: 'rings', y0: 16.0, y1: 18.6, r: 0.54, paint: 'plate' },
  { name: 'dock', y0: 18.6, y1: LENGTH.nose, r: 0.6, paint: 'hull' },
];
export const DOCK = { y: LENGTH.nose, r: 0.7, dishes: { r: 0.17, at: 0.95, bearings: [PI / 4, (5 * PI) / 4] } };

// The spine's radius at height y; 0 off it.
export const spineR = (y) => {
  if (y >= MODULE.y0 && y < MODULE.y1) return MODULE.r;
  if (y >= DRIVE.y0 && y < DRIVE.y1) return DRIVE.r;
  return SPINE.find((mod) => y >= mod.y0 && y <= mod.y1)?.r ?? 0;
};

// The two radiator strips side by side across the aft end, out both sides along x in the plane z,
// each `wide` across (along y) and built of square cells `cell` across in a light frame.
export const RADIATOR = { strips: [[0.9, 2.75], [2.85, 4.7]], x0: 0.9, x1: 10.2, z: -0.12, thick: 0.05, cell: 0.6 };

// The four Beetles, stowed on the strut frame at the large module's forward end, in the gaps between
// the tanks, and their size: a dark body with four long splayed fins.
export const BEETLES = { names: ['JOHN', 'PAUL', 'GEORGE', 'RINGO'], bearings: [0.3, PI - 0.3, PI + 0.3, -0.3], y: 8.0, at: 0.95, body: [0.28, 0.42], fin: 0.55 };

// The airlock barrel off the lock module's +z face, between the two forward tanks, out to its outer
// hatch; the gantry's two rails and its head frame; the lift car at the gantry's foot, its gate, the
// step plate before it; the cradle the ship stands in.
export const LOCK = { y: 15.11, r: 0.72, z1: 2.95 };
export const RAILS = { x: 1.05, z: 3.95, top: 15.6 };
export const CAR = { x: 0.75, z0: 2.95, z1: 4.95, floor: 0.32, high: 2.2 };
export const SILL = [0, CAR.floor, CAR.z1];
export const GATE = { half: 0.68, high: 2.1 };
export const STEP = { half: 0.8, z1: 5.3, y: 0.16 };
export const CRADLE = { bearings: TANKS.bearings, foot: 1.7, top: 0.75, pad: 0.9 };

// The hull's cameras: the flank camera on its mount near the shoulder, looking ahead over the tanks;
// the aft camera on its boom off the forward spine in the gap between the tanks at bearing 120
// degrees, looking down the spine at the drive with the radiators across the bottom of its picture.
export const SIDECAM = [1.72, 15.15, 2.07];
export const AFTCAM = [2.25, 19.2, -1.3];

///////////////
// The doorway, and how the room lines up with the hull
///////////////

// The doorway is the lift car's gate, on its +z face at the gantry's foot. `half` and `high` are its
// opening in hull metres; `hollow` the space behind it that shows the car from outside. `storey`:
// the car's floor at the top of the gantry lies over the gate's footprint, and is not the way out.
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, round(SILL[2] * GROW)],
  out: 0,
  turn: 0,
  scale: GROW,
  half: GATE.half,
  high: GATE.high,
  hollow: { wide: 1.4, high: 2.2, deep: 2.0 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Heights (room metres)
///////////////

// Each floor, and the ceiling over each deck. Between a deck's ceiling and the floor over it lies
// the tube the ladder climbs through (SLAB deep), ribbed, with the hatch at each end.
export const DECKS = { car: 0, top: 19.7, control: 19.7, lab: 16.5, dorm: 13.3, observation: 10.1 };
export const CEILING = { control: 22.4, lab: 18.9, dorm: 15.7, observation: 12.5 };
export const SLAB = 0.8;                            // from a deck's floor down to the ceiling under it

// The control room's cylinder: its axis along z at height `axis`, its radius, its +z end (the inner
// hatch's wall) and its -z end (the main bank's wall). The floor is the chord at DECKS.control.
export const DRUM = { axis: 20.7, r: 1.7, z: [-1.75, 2.65] };
export const drumHalf = (y) => Math.sqrt(Math.max(0, DRUM.r * DRUM.r - (y - DRUM.axis) ** 2));

// The box-section rooms: their walls, from x0 to x1 and from z0 (aft, the far end) to z1 (the +z end
// where the ladder comes down).
export const BOXES = {
  lab: { x: [-1.5, 1.5], z: [-4.6, 2.0] },
  dorm: { x: [-1.5, 1.5], z: [-4.6, 1.9] },
  observation: { x: [-1.6, 1.6], z: [-1.5, 2.3] },
};

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
export const HATCH = { x: -0.6, z: 1.3, r: 0.5 };    // the ladder's column: the round hatch in every floor
export const LAYOUT = {
  // The ladder: its rungs on the column's +z side, from the observation room's floor to the control
  // room's; a climb sets off up the column and steps out at a deck's `head`.
  ladder: { x: HATCH.x, rungs: round(HATCH.z + 0.42), rails: 0.25, head: [HATCH.x, 0.62] },
  // lift.js: the car (its floor in the room, at the deck and at the top), its gate, the call box
  // on the right post, the gantry rails, the window planes round the shaft, and the airlock.
  car: { x: [-1.0, 1.0], z: [4.2, 6.85], gate: THRESHOLD.room[2], top: DECKS.top },
  callBox: [0.85, 1.25, 4.35],
  rails: { x: RAILS.x * GROW, z: round((RAILS.z - SILL[2]) * GROW + THRESHOLD.room[2]) },
  shaft: { x: 1.15, z: [4.05, 7.0], glassTop: 19.3 },  // the window planes: +x and -x full height, -z up to glassTop
  barrel: { y: DRUM.axis, r: 1.33, z: [DRUM.z[1], 4.13] }, // the airlock barrel, from the inner hatch to the outer
  outer: { z: 4.13, r: 1.2, hinge: 1.0 },                // the outer hatch, on its hinge at +x
  inner: { z: DRUM.z[1], r: 1.0, ring: 1.18, hinge: -1.06, swing: 1.75, port: { at: [-0.48, 0.44], r: 0.12 } },
  berthPassage: { z: [4.18, 5.96], half: 1.24, head: 2.55, sill: 0.12 },    // the crystalline sleeve meeting the car at its upper landing
  suit: [-0.95, 20.2, 3.5],                             // the Orlan suit, hung on the airlock's left wall
  cycle: [1.0, 20.75, 3.55],                            // the cycle panel on the right
  // control.js: the control room.
  chair: [-0.3, DECKS.control, -0.3],                   // the pilot's chair on its tilting mount, facing -z
  bank: { z: DRUM.z[0], deep: 0.3, top: 21.9 },         // the main bank on the -z end wall, its consoles' depth
  main: { at: [0, 21.05, -1.42], size: [0.78, 0.58] },  // the middle of the three green screens: the forward camera, a screen of flight.screen
  navigation: { at: [-0.86, 21.05, -1.38], size: [0.62, 0.52] },  // the ship's outline and the course lines
  scales: { at: [0.86, 21.05, -1.38], size: [0.62, 0.52] },       // the screen of curved scales
  stick: [0.12, 20.42, -0.62],                          // the joystick, at the pilot's right hand
  power: { at: [0.62, 20.55, -1.2], rows: 2 },          // the two rows of POWER TRANSFER buttons, under the right screen
  port: [0.92, 20.9, -0.6],                             // the round port at the pilot's right hand
  pod: { at: [0.85, 19.95, -0.55], r: 0.5 },            // Rocky's pod on its mount beside the chair, about the chair's height
  monitor: [-1.38, 21.25, -0.75],                       // the MISSION screen, set into the console wall at -x: the sessions
  // lab.js: the lab.
  bay: { z: [0.55, 2.0] },                              // the dark ladder bay at the lab's +z end
  hatchway: { z: 0.45, half: 1.05, high: 18.5, corner: 0.3 },  // the rectangular rounded-corner hatchway into the lab proper
  racks: { deep: 0.45, z: [-2.95, 0.4] },               // the rack walls either side of the lab proper
  floorRails: [-0.45, 0.45],                            // the two floor rails along z
  gloveBox: { z: [-1.65, -0.35], y: [16.95, 18.35] },   // built into the +x rack wall: two arm ports, switch panels over it
  breeder: { z: [-2.45, -0.25], y: [16.85, 18.55] },    // the six chambers, two rows of three, on the -x wall
  table: { at: [0.3, -1.35], half: [0.32, 0.55], top: 0.92 },  // the work table with the microscope
  microscope: [0.3, 17.42, -1.6],
  stool: [-0.12, -1.05],
  whiteboard: { z: [0.65, 1.85], y: [17.0, 18.3] },     // on the -x wall of the ladder bay
  xenonite: { z: -3.0, x: [-1.5, 1.5] },                // the faceted wall across the lab; Rocky's side beyond
  rockyPod: { at: [0.42, -2.17], r: 0.62 },             // Rocky's pod on the floor this side of the wall, Rocky filling it
  sideHatch: { at: [1.5, 17.55, -2.33], r: 0.55 },      // the large round hatch rim in the +x wall, clear of the glovebox and the xenonite
  tube: { at: [0, 17.55, -4.6], r: 1.04, deep: 2.4 },   // the round ribbed tube with headroom at the walking eye
  // dorm.js: the dormitory, the film's Medical Bay.
  berths: [                                             // three round recesses in a row in the -x wall
    { name: 'YAO', z: -0.75 },
    { name: 'GRACE', z: -2.2 },
    { name: 'ILYUKHINA', z: -3.65 },
  ],
  berth: { r: 0.66, y: 14.2, deep: 2.1 },               // each recess's radius, its middle's height, how deep
  bed: { wide: 0.8, long: 1.95, top: 13.98, out: -0.15 },  // a bed, and how far Grace's is carried out (its +x end)
  arm: { rail: -0.55, y: 15.62 },                       // the medical robot's ceiling rail along z
  wheel: { at: [0.25, 14.3, -4.6], r: 0.6 },            // the round wheel hatch on the far wall
  // observation.js: the observation room.
  octagon: { at: [0.45, 11.4, 2.3], r: 0.8 },           // the octagonal window in the +z wall
  redHatch: { at: [0.7, -0.6], r: 0.5 },                // the red-ringed hatch in the floor, sealed
  tally: { x: -1.6, z: [-0.9, 0.9], y: [10.8, 12.1] },  // the wall tally of numbered boxes
  // Each deck's lamps, [x, z] under its ceiling. The control room is lit by its screens and keys;
  // its lamps are dim and coloured.
  lamps: {
    lift: [[0, 5.5]],
    airlock: [[0, 3.4]],
    control: [[0, -0.9], [0, 1.6]],
    lab: [[0, 1.3], [0, -0.6], [0, -2.2], [0, -3.8]],
    dorm: [[0.2, 0.4], [0.2, -2.2]],
    observation: [[-0.2, 0.4]],
  },
};

// Film-facing limits for the part builds. The walk plan changes together with each built
// sill, so an opening under construction cannot advertise a floor beyond the current room.
export const REFERENCE_OPENINGS = {
  labService: {
    sill: [0, DECKS.lab, LAYOUT.hatchway.z],
    span: [2 * LAYOUT.hatchway.half, 2.05],
    corner: LAYOUT.hatchway.corner,
  },
  labTube: { axis: LAYOUT.tube.at, reach: LAYOUT.tube.deep, radius: LAYOUT.tube.r },
  labFwd: { at: [HATCH.x, DECKS.lab, HATCH.z], inner: 0.59, outer: 0.86 },
  medicalApproach: { at: [HATCH.x, DECKS.lab - SLAB, HATCH.z], radius: 0.96 },
  observationApproach: { sill: [LAYOUT.octagon.at[0], DECKS.observation, BOXES.observation.z[0]], span: [2.1, 2.1], reach: 1.05 },
  observationRed: { at: LAYOUT.redHatch.at, inner: LAYOUT.redHatch.r, outer: 0.69 },
};

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
const C = LAYOUT.chair;
export const HELM = { eye: [C[0], 20.92, C[2] - 0.05], look: [C[0], 20.72, -20], stand: [0.45, DECKS.control, 0.55] };
const G = LAYOUT.berths[1];
export const BED = { eye: [-0.85, LAYOUT.bed.top + 0.32, G.z], look: [3.0, DECKS.dorm + 2.7, G.z], stand: [0.4, DECKS.dorm, G.z] };

///////////////
// The ladder and the lift
///////////////

// The ladder from deck y0 up to deck y1, and back down: in to its column, up through the hatch and
// out on the deck above, the body coming round from the rungs to face the room as it goes. Both ends
// lie so that the eye passes through the hatch and never the slab.
const L = LAYOUT.ladder;
export const LADDER = (y0, y1) => ({
  up: { at: [L.head[0], y1, L.head[1]], from: [HATCH.x, y0, HATCH.z], facing: 0, pitch: 0, seconds: 2.8, how: 'climb', turn: true },
  down: { at: [L.head[0], y0, L.head[1]], from: [HATCH.x, y1, HATCH.z], facing: 0, pitch: 0, seconds: 2.6, how: 'climb', turn: true },
});

// The lift: up the gantry in the car to the airlock, and back down to the gate. 19.7 m in 11 s.
export const RIDE = 11;
export const LIFT = {
  up: { at: [0, DECKS.top, 5.0], from: [0, DECKS.car, 5.5], facing: 0, pitch: 0, seconds: RIDE, how: 'climb' },
  down: { at: [0, DECKS.car, 5.6], from: [0, DECKS.top, 5.0], facing: PI, pitch: 0, seconds: RIDE, how: 'climb' },
};

///////////////
// What changes as the ship flies
///////////////

// The one value of the plan that changes: whether the ship is off its berth. lift.js's idle writes
// it; while it is true the strip through the inner hatch has no floor in reach, so the airlock
// cannot be walked into in flight.
export const STATE = { afloat: false };

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1, extra = {}) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)], ...extra });

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated or lying eye at [ex, ez]
// in it, as four blocks round the gap: the eye is over the floor though the feet cannot reach it.
// Kept narrower than 10 cm across x, clear of every whole tenth of a metre, so no point of a 10 cm
// grid over the floor falls in it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.02) {
  return [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}

// The hatch in every floor, as a hole: a little wider than its opening, for its rim.
export const HOLE = { kind: 'circle', at: [HATCH.x, HATCH.z], r: HATCH.r + 0.04 };

// Every floor edge below keeps the eye, 1.7 m over it, at least 0.15 m (the camera's near plane and
// 5 cm) from whatever is drawn beside it: the car's posts and its shut gate, the inner hatch's ring
// and its leaf swung open, the curve of the control room's drum, the bank, the racks, the hatchway's
// frame, the xenonite wall, the beds and the arm.
const { car: K } = LAYOUT;
const WALKCAR = { x: 0.8, z: [K.z[0], 6.7] };        // the car's floor inside its posts and its gate
const CALL = { at: [LAYOUT.callBox[0], LAYOUT.callBox[2]], r: 0.2 };
const LANDING = LAYOUT.berthPassage;
// How far the gate's strip runs on past the sill. A stride out must land on a floor of the room past
// the sill to cross to the porch, so the strip is longer than the longest stride: 4.2 m/s at the
// doorway (the porch's pace, grown) over a frame held to 0.05 s, 0.21 m. The feet never stop on it,
// since past the sill they are on the porch.
export const OVERRUN = 0.25;

// The strip through the inner hatch: a floor while the ship is on its berth, none in reach in flight.
const INNER = { ...rect(-0.46, 0.46, 2.04, 2.9), floor: () => (STATE.afloat ? 1e6 : DECKS.control) };

// The control room: the walked floor inside the drum's curve and short of the bank; the chair round
// the seated eye; Rocky's pod on its mount; the inner hatch's leaf where it stands swung open.
const H = HELM.eye;
const CHAIR = pierced(C[0] - 0.42, C[0] + 0.4, C[2] - 0.62, C[2] + 0.42, [H[0], H[2]]);
const POD = { at: [LAYOUT.pod.at[0], LAYOUT.pod.at[2]], r: LAYOUT.pod.r + 0.12 };
const LEAF = rect(-1.4, -0.92, 0.75, 2.65);

// The ladder's rails and rungs on the column's +z side, from a deck's floor up through its ceiling.
const RUNGS = rect(HATCH.x - 0.47, HATCH.x + 0.47, 1.5, 2.1);

// The lab: the floor between the racks, the table, the stool, Rocky's pod, the xenonite wall's foot.
const T = LAYOUT.table;
const TABLE = rect(T.at[0] - T.half[0] - 0.05, T.at[0] + T.half[0] + 0.05, T.at[1] - T.half[1] - 0.05, T.at[1] + T.half[1] + 0.05);
const STOOL = { at: LAYOUT.stool, r: 0.24 };
const ROCKY = { at: LAYOUT.rockyPod.at, r: LAYOUT.rockyPod.r + 0.1 };

// The dormitory: Grace's bed carried out of its berth, pierced where it is lain on; the robot's
// boxy unit on the floor beside the berths.
const BD = LAYOUT.bed;
const OUTBED = pierced(-1.5, BD.out + 0.12, G.z - BD.wide / 2 - 0.1, G.z + BD.wide / 2 + 0.1, [BED.eye[0], BED.eye[2]]);
const UNIT = rect(-1.5, -0.85, -4.45, -4.05);

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  lift: [
    {
      id: 'lift',
      name: 'The lift car',
      zone: 'lift',
      budget: 14000,
      lights: 2,
      spawn: { at: [0, DECKS.car, 5.6], facing: 0 },
      // The car's floor at the gantry's foot and the same at its top: the car carries the owner
      // between them (LIFT). At the foot, the strip in the gate, walked only while it is open, on
      // past the gate by OVERRUN so every stride out crosses it.
      shapes: [
        { ...rect(-WALKCAR.x, WALKCAR.x, WALKCAR.z[0], WALKCAR.z[1]), y: DECKS.car },
        { ...rect(-0.75, 0.75, WALKCAR.z[1] - 0.01, K.gate + OVERRUN), y: DECKS.car, door: true },
        { ...rect(-WALKCAR.x, WALKCAR.x, WALKCAR.z[0], WALKCAR.z[1]), y: DECKS.top },
      ],
      blocks: [CALL],
      anchors: {
        gate: { at: [0, DECKS.car, 6.3], facing: PI },
        top: { at: [0, DECKS.top, 5.0], facing: 0 },
        passage: { at: [0, DECKS.top, LANDING.z[1] - 0.25], facing: 0 },
      },
    },
    {
      id: 'airlock',
      name: 'The airlock',
      zone: 'airlock',
      budget: 28200,
      lights: 1,
      spawn: { at: [0, DECKS.top, 3.4], facing: 0 },
      // The grating on the barrel's chord, and the strip through the inner hatch.
      shapes: [{ ...rect(-0.68, 0.68, 2.86, K.z[0] + 0.1), y: DECKS.top }, INNER],
      blocks: [rect(-0.9, -0.29, 2.95, 4.0), rect(0.62, 0.9, 3.15, 3.95)],  // the Orlan suit and its visor, and the cycle panel
      anchors: { suit: { at: [-0.2, DECKS.top, 3.5], facing: PI / 2 } },
    },
  ],
  control: [
    {
      id: 'control',
      name: 'The control room',
      zone: 'control',
      budget: 30000,
      lights: 2,
      spawn: { at: [0.45, DECKS.control, 1.2], facing: 0 },
      shapes: [{ ...rect(-1.05, 1.05, -1.0, 2.38), y: DECKS.control, holes: [HOLE] }],
      blocks: [...CHAIR, POD, LEAF],
      anchors: {
        helm: { at: HELM.stand, facing: 0 },
        hatch: { at: [L.head[0], DECKS.control, L.head[1]], facing: PI },
        mission: { at: [-0.9, DECKS.control, -0.45], facing: PI / 2 },
      },
    },
  ],
  lab: [
    {
      id: 'lab',
      name: 'The lab',
      zone: 'lab',
      budget: 46200,
      lights: 4,
      spawn: { at: [0.3, DECKS.lab, 0.1], facing: 0 },
      // The ladder bay, through the hatchway and down the lab proper to the xenonite wall; Rocky's
      // side beyond it is not walked, nor the last 0.4 m before it, where its facets bulge into the lab.
      shapes: [{ ...rect(-0.88, 0.88, -2.6, 1.85), y: DECKS.lab, holes: [HOLE] }],
      blocks: [TABLE, STOOL, ROCKY, RUNGS],
      anchors: {
        microscope: { at: [0.3, DECKS.lab, -0.5], facing: 0 },
        xenonite: { at: [-0.4, DECKS.lab, -2.1], facing: 0 },
        hatch: { at: [L.head[0], DECKS.lab, L.head[1]], facing: PI },
      },
    },
  ],
  dorm: [
    {
      id: 'dorm',
      name: 'The Medical Bay',
      zone: 'dorm',
      budget: 62000,
      lights: 3,
      spawn: { at: [0.4, DECKS.dorm, 0.2], facing: 0 },
      shapes: [{ ...rect(-1.25, 1.25, -4.4, 1.7), y: DECKS.dorm, holes: [HOLE] }],
      blocks: [...OUTBED, UNIT, RUNGS],
      anchors: {
        grace: { at: BED.stand, facing: PI / 2 },
        hatch: { at: [L.head[0], DECKS.dorm, L.head[1]], facing: PI },
      },
    },
  ],
  observation: [
    {
      id: 'observation',
      name: 'The observation room',
      zone: 'observation',
      budget: 13500,
      lights: 2,
      spawn: { at: [0.45, DECKS.observation, 0.3], facing: PI },
      shapes: [{ ...rect(-1.35, 1.35, -1.25, 2.05), y: DECKS.observation, holes: [{ kind: 'circle', at: LAYOUT.redHatch.at, r: LAYOUT.redHatch.r + 0.04 }] }],
      blocks: [RUNGS],
      anchors: {
        window: { at: [0.45, DECKS.observation, 1.2], facing: PI },
        hatch: { at: [L.head[0], DECKS.observation, L.head[1]], facing: PI },
      },
    },
  ],
};

// The doorways: the car's top to the airlock through the outer hatch, the airlock to the control
// room through the inner hatch, and the ladder's hatches, each across its hatch with its middle in
// the tube between the decks, there so that a deck is drawn when it is looked at through the hatch
// from the next.
const hatchway = (lower, upper) => ({ id: `hatch-${lower}`, between: [lower, upper], at: [HATCH.x, DECKS[upper] - SLAB / 2, HATCH.z], span: [2 * HATCH.r, SLAB + 0.8], facing: PI / 2 });
export const DOORWAYS = {
  lift: [
    { id: 'outer', between: ['lift', 'airlock'], at: [0, LAYOUT.barrel.y, LAYOUT.barrel.z[1]], span: [1.6, 2.2], facing: 0 },
    { id: 'inner', between: ['airlock', 'control'], at: [0, LAYOUT.barrel.y, LAYOUT.barrel.z[0]], span: [1.8, 2.0], facing: 0 },
  ],
  control: [],
  lab: [hatchway('lab', 'control')],
  dorm: [hatchway('dorm', 'lab')],
  observation: [hatchway('observation', 'dorm')],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; the step plate before the gate; and the car's floor through
// the gate, on past the sill so a stride can cross it, there only once the gate is well open. The
// drive cluster and the tanks' elbows over the deck, the cradle's pads, the car's body, the
// gantry's rails and the radiators, which come down to a little under a metre over the deck, stand
// in the way. Boarding brings the owner to stand a few steps before the gate, looking up the
// gantry at the airlock with the radiators either side.
const R = RADIATOR;
export const PORCH = {
  stand: [0.8, EYE, 8.0],
  look: [0, 7.5, 0],
  floor(x, z, open = 0) {
    if (Math.abs(x) < 0.55 && z >= 4.6 && z <= CAR.z1) return open >= 0.6 ? CAR.floor : null;
    if (Math.abs(x) < STEP.half && z > CAR.z1 && z <= STEP.z1) return STEP.y;
    return 0;
  },
  blocks: [
    { at: [0, 0], r: 2.35, high: 3.0 },                                                                                                // the drive cluster and the tanks' elbows over the deck
    ...CRADLE.bearings.map((a) => ({ at: [round(CRADLE.foot * Math.sin(a)), round(CRADLE.foot * Math.cos(a))], r: 0.6, high: 3.0 })),  // the cradle's pads
    { kind: 'rect', at: [0, round((CAR.z0 + 4.6) / 2 - 0.05)], half: [0.8, round((4.6 - CAR.z0) / 2 + 0.05)], high: 3.0 },             // the car's body, all but its gate
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [s * 0.68, 4.77], half: [0.13, 0.2], high: 3.0 })),                                     // the gate's posts
    ...[-1, 1].map((s) => ({ at: [s * RAILS.x, RAILS.z], r: 0.12, high: 3.0 })),                                                       // the gantry's rails
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [s * round((R.x0 + R.x1) / 2), R.z], half: [round((R.x1 - R.x0) / 2), 0.12] })),        // the radiators, down to under the eye
  ],
  via: [[6, EYE, 12], [3, EYE, 10]],
  away: 16,
  hint: 'Step into the lift, or press F to open its gate',
};

///////////////
// Flight
///////////////

// The ship's cameras, in the hull. The FORWARD CAMERA's (SCREEN's own at, look and fov) is aimed by
// the control room every frame (control.js idle): on the berth it is the SIDE camera, on its boom out
// of the lock module, looking aft along the ship's flank at the hangar behind the berth (SIDE); in
// flight it looks out past the docking ring along the course (NOSE: clear of the ring and its dishes,
// its look tipped 12 degrees off the axis toward +z, where both the system's sun and Sol lie within
// 17 degrees of the middle of the picture all the way through the burn, burn.js). The AFT CAMERA's
// (views.aft) is on its boom off the forward spine and looks down the spine past the tanks to the
// drive cluster, the radiators' lattice across the bottom of its picture and the burn's disc at
// their middle. In orbit the forward camera looks out along the path (orbit), and the aft one still
// down the spine.
// The OCTAGON's (views.octagon) is the observation room's window: what the window would show, taken
// from the window's middle looking straight out of it, a few times a second, so the hangar beyond it
// is drawn at that rate and not every frame (design.md, performance).
const O = LAYOUT.octagon.at;
export const CAMERAS = {
  side: { at: SIDECAM, look: [0, 24, 0.65], fov: 63 },
  nose: { at: [0, LENGTH.nose + 0.3, 0], look: [0, 80, 12.7], fov: 60 },
  aft: { at: AFTCAM, look: [0, 1.0, 0], fov: 40, size: [512, 288] },
  octagon: { at: toShip([O[0], O[1], O[2] + 0.1]), look: toShip([O[0] - 3, O[1] + 7, O[2] + 6]), fov: 64, size: [384, 384] },
};
export const AIRLOCK_VIEWS = {
  inner: { eye: [0, LAYOUT.barrel.y + 0.06, LAYOUT.outer.z - 0.075], look: [0, LAYOUT.barrel.y + 0.06, LAYOUT.inner.z], fov: 82 },
  outer: { eye: [0.08, DECKS.top + 0.48, LANDING.z[1] - 0.13], look: [0, LAYOUT.barrel.y + 0.37, LAYOUT.outer.z], fov: 69 },
};
const VIEWS = { aft: CAMERAS.aft, octagon: CAMERAS.octagon };
export const SCREEN = {
  ...CAMERAS.side,
  views: VIEWS,
  orbit: { at: [0, 14.6, 2.05], look: [0, 42, 1.5], fov: 62, views: VIEWS },
};

// The MISSION screen, which shows the sessions; walking further than `reach` from it puts the list away.
export const MONITOR = LAYOUT.monitor;

// Where the rooms lie in the hull, so the hull can leave its crew section and airlock out of any
// picture taken from inside them (hull.js inCrew): the stack's box, from the observation room's
// floor to the control room's ceiling, and the airlock barrel.
const corner = (x, y, z) => toShip([x, y, z]);
const [lo, hi] = [corner(-1.6, DECKS.observation, -4.6), corner(1.6, CEILING.control, DRUM.z[1])];
export const STACK = { x: [round(lo[0]), round(hi[0])], y: [round(lo[1]), round(hi[1])], z: [round(lo[2]), round(hi[2])] };

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  lift: 42000,        // the car, the shaft and its windows, the crystalline landing and the airlock
  control: 30000,     // the control room
  lab: 46200,         // the lab, Rocky's side and the ladder through it
  dorm: 62000,        // the Medical Bay and the ladder through it
  observation: 13500,  // the observation room and the foot of the ladder
  entry: 1500,        // what is hung round the hull outside while boarding
  seen: 133000,
};
