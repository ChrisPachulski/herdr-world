// Spindle's floor plan: how its rooms line up with its hull, where the owner stands outside, the
// lift pad that is the way in, and every area, doorway, block, seat and fitting of the inside.
// Every file in this folder reads its measurements from here and none changes them. The areas and
// doorways are written here, each under the file that builds it (AREAS.lift, DOORWAYS.lift, ...);
// that file hands them on as its own AREAS and DOORWAYS, and spindle.js puts them together.
//
// The hull's coordinates (HULL): metres, nose toward +z, deck at y = 0, the spine's axis at x = 0,
// y = 5.0. Port is +x and starboard -x, as the craft has them: the pilot's right hand is -x.
//
// The room's coordinates: metres at true size, the top of the lift pad resting on the deck at
// y = 0, the spine's axis over x = 0, the nose toward +z. The hull is built at three quarters of
// true size: a point [x, y, z] of the hull is the point [GROW x, GROW (y - 0.1), GROW z] of the
// room (toRoom and toShip below).
//
// A facing is a yaw: 0 looks toward -z (aft, down the archive), PI toward +z (forward, to the
// cockpit), -PI / 2 toward +x (port), PI / 2 toward -x (starboard).
//
// Inside, front to back: the cockpit under the canopy, up three steps from the vestibule at the
// head of the lift; the archive aisle through the core, one bay to each of the five platters; and
// the core room at the tail, behind a hatch. Kinds of walkable shape, blocks and doorways are as
// world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

export const GROW = 4 / 3;                          // room metres to one hull metre
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take

const PI = Math.PI;
const round = (v) => Math.round(v * 1000) / 1000;

///////////////
// The hull
///////////////

// Every station of the hull, in hull metres. hull.js builds to these; the rooms are cut to fit
// inside them. Platters are numbered I to V from the nose aft, and their numbers are the archive's
// volumes: five platters, five volumes, five bays, everywhere.
export const HULL = {
  axis: 5.0,                                                                                      // the spine's axis, y
  r: 1.3,                                                                                         // the spine's radius, fore spine, core and aft spine alike
  floor: 4.5,                                                                                     // the main floor inside (vestibule, archive, core room)
  deck: 5.4,                                                                                      // the flight deck's floor inside, three steps up
  top: 6.3,                                                                                       // the spine's top
  nose: { z0: 9.7, z1: 12.5, cap: 11.4 },                                                         // the round nose cone, its black cap from z cap
  probe: { z1: 13.9, r: 0.05, tip: 0.18 },                                                        // the probe out of the nose, its bronze tip
  canopy: { z0: 6.4, glass: 7.1, z1: 9.75, half: 0.8, top: 7.0, hoop: 8.4 },
  fore: { z0: 3.05, z1: 9.7 },                                                                    // the fore spine
  pad: { z: 4.6, r: 0.55, stow: 3.72, sill: 0.1, thick: 0.08 },                                   // the lift pad: its top stowed at y stow, resting at y sill
  opening: { r: 0.62, y: 3.7, deep: 0.8 },                                                        // the lit opening in the belly over it, and its shaft
  reels: { r: 0.6, bearings: [1.22, -1.22, PI] },                                                 // where the three threads leave the hull, bearings round the pad
  platters: [
    { n: 'I', z: 2.775, r: 2.4 },
    { n: 'II', z: 0.825, r: 3.3 },
    { n: 'III', z: -1.125, r: 3.9 },
    { n: 'IV', z: -3.075, r: 3.3 },
    { n: 'V', z: -5.025, r: 2.4 },
  ],
  thick: 0.3,                                                                                     // a platter's thickness
  hub: { r: 1.6, thick: 0.6 },                                                                    // the collar each platter is carried on
  core: { z0: -5.2, z1: 2.95, r: 1.34 },                                                          // the lit sheath between the platters
  aft: { z0: -9.4, z1: -5.2 },                                                                    // the aft spine
  tail: { z0: -9.6, z1: -9.4, r: 1.5 },                                                           // the flat tail face the engines stand in
  engines: [
    { x: 0, y: 5.62, r: 0.62 },                                                                   // one high on the centreline
    { x: 0.68, y: 4.55, r: 0.62 },                                                                // two low, wider apart
    { x: -0.68, y: 4.55, r: 0.62 },
  ],
  bell: { z0: -9.6, z1: -11.5, throat: 0.28 },                                                    // each bell, from the tail face to its mouth
  oms: [{ x: 1.15, y: 5.7, r: 0.2 }, { x: -1.15, y: 5.7, r: 0.2 }],                               // the two small manoeuvring nozzles
  skids: { x: 2.75, z0: -6.0, z1: 3.4, r: 0.09, cross: [1.8, -4.05] },                            // the skids and their cross tubes
  legs: { from: [0.7, 4.0, 8.0], pad: [1.7, 0, 8.6], r: 0.35 },                                   // the two splayed fore legs, mirrored
  lifters: [[1.1, 3.75, 0.825], [-1.1, 3.75, 0.825], [1.1, 3.75, -3.075], [-1.1, 3.75, -3.075]],  // the lift thrusters, angled out
};
export const DROP = HULL.pad.stow - HULL.pad.sill;  // how far the pad falls to rest on the deck

///////////////
// The doorway, and how the room lines up with the hull
///////////////

// The doorway is the front edge of the lift pad resting on the deck, facing the aisle (+z) under
// the needle nose. `half` and `high` are its opening in hull metres; `hollow` the space behind it
// that shows the pad and its threads from outside. `storey`: the vestibule's floor, 5.9 m over
// the pad in the room, lies over the doorway's footprint and is not the way out.
const SILL = [0, HULL.pad.sill, HULL.pad.z + HULL.pad.r];
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, round(SILL[2] * GROW)],
  out: 0,
  turn: 0,
  scale: GROW,
  half: HULL.pad.r,
  high: 2.4,
  hollow: { wide: 1.3, high: 2.4, deep: 1.2 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Heights in the room
///////////////

const roomY = (y) => round(GROW * (y - HULL.pad.sill));
export const F = roomY(HULL.floor);                 // the main floor: vestibule, archive, core room
export const CF = roomY(HULL.deck);                 // the flight deck's floor
export const AXIS = roomY(HULL.axis);               // the spine's axis
export const LINING = 1.68;                         // the inner lining's radius round the axis
export const TOP = roomY(HULL.top);                 // the spine's top, inside
export const CANOPY_TOP = roomY(HULL.canopy.top);   // the canopy's top, inside
export const BELLY = roomY(HULL.opening.y);         // the belly, where the pad rises into the shaft

// Half the width of the spine's inside at a height y of the room: where the lining stands.
export const halfAt = (y) => Math.sqrt(Math.max(0, LINING * LINING - (y - AXIS) * (y - AXIS)));

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
const PADZ = round(HULL.pad.z * GROW);
export const LAYOUT = {
  // lift.js: the pad and its hand post (at the aft-port edge), the three threads at bearings round
  // the pad, the window planes round its ride under the belly, and the shaft in the hull over it.
  pad: { at: [0, PADZ], r: round(HULL.pad.r * GROW), thick: 0.1, post: [0.45, round(PADZ - 0.45)], grip: 1.05, threads: HULL.reels.bearings, reel: round(HULL.reels.r * GROW) },
  windows: { r: 1.5, top: BELLY },
  shaft: { r: round(HULL.opening.r * GROW + 0.03), y: [BELLY, F], rings: 3 },
  // vestibule.js: the hatch round the pad's hole and its lid on its hinge at the port edge, the grab
  // hoop, the two reading stations on the starboard wall (their seats facing -x), the card
  // catalogue on the port wall with the reading lamp and the mug on it.
  hatch: { at: [0, PADZ], half: 0.85, corner: 0.12, hinge: 0.8, grab: [-0.95, 5.45] },
  stations: { face: -1.05, z: [6.95, 8.35], top: round(F + 0.76), seats: [[-0.5, 7.3], [-0.5, 8.0]] },
  catalogue: { x: [0.75, 1.3], z: [7.0, 8.2], top: round(F + 1.1) },
  // cockpit.js: the stair up to the flight deck, its treads; the pilot's seat and the panel's
  // three wings; the archivist's jump seat, side-facing at starboard, and its station on the wall.
  stair: { half: 0.6, z: [8.45, 9.45], rise: 0.4, treads: [8.45, 8.99, 9.22] },  // each tread holds a point of a 0.3 m grid (check.mjs)
  helm: { x: 0, z: [11.45, 12.25] },
  panel: { z: [12.35, 13.0], half: 0.72, top: round(CF + 0.95) },
  jump: { x: [-0.75, -0.1], z: [9.9, 10.55], station: -0.95 },
  // archive.js: the ring frames between the bays, and the five bays, one to each platter, each its
  // own kind; the rack faces of both walls stand at x = +-face from the floor up.
  frames: [5.0, 2.4, -0.2, -2.8, -5.4, -8.0],
  bays: [
    { n: 'I', z: 3.7, kind: 'lockers' },
    { n: 'II', z: 1.1, kind: 'reels' },
    { n: 'III', z: -1.5, kind: 'disc' },
    { n: 'IV', z: -4.1, kind: 'racks' },
    { n: 'V', z: -6.7, kind: 'shelves' },
  ],
  face: 0.98,
  conduit: { y: round(TOP - 0.08), half: 0.2 },     // the core's lit trough along the crown
  // core.js: the aft hatch (its leaf in the archive's zone), the core column, the aft bulkhead with
  // the engine breeches, the core station (starboard) and the engine panel (port).
  aftHatch: { z: -8.0, half: 0.5, high: 1.9 },
  column: { at: [0, -10.4], r: 0.35 },
  bulkhead: -12.6,
  coreStation: { x: [-1.3, -0.8], z: [-11.6, -9.4] },
  enginePanel: { x: [0.85, 1.3], z: [-11.6, -9.4] },
  // Each area's lamps, [x, y, z].
  lamps: {
    lift: [[0, round(F - 0.3), PADZ]],
    vestibule: [[0, round(TOP - 0.25), 7.6], [0, round(TOP - 0.25), 5.4]],
    cockpit: [[0, round(CANOPY_TOP - 0.35), 10.4], [0, round(CF + 0.6), 12.0]],
    archive: [3.7, 1.1, -1.5, -4.1, -6.7].map((z) => [0, round(TOP - 0.3), z]),
    core: [[0, round(TOP - 0.3), -10.4], [0, round(F + 1.4), -12.1]],
  },
};

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
export const HELM = { eye: [0, round(CF + 1.25), 11.85], look: [0, round(CF + 1.25 - 1.75), 31.85], stand: [0, CF, 11.05] };
export const JUMP = { eye: [-0.3, round(CF + 1.2), 10.22], look: [-20.3, round(CF + 0.6), 10.22], stand: [0.25, CF, 10.22] };
export const ARCHIVIST = { eye: [-0.53, round(F + 1.2), 7.33], look: [-20.53, round(F + 0.4), 7.33], stand: [0.1, F, 7.33] };

///////////////
// The lift
///////////////

// Up from the deck to the vestibule, turning to face forward on the way, and back down facing out
// to the aisle. 5.9 m in 5 s.
export const RIDE = 5;
export const LIFT = {
  up: { at: [0, F, round(PADZ - 0.1)], from: [0, 0, round(PADZ + 0.1)], facing: PI, pitch: 0, seconds: RIDE, how: 'climb', turn: true },
  down: { at: [0, 0, round(PADZ + 0.1)], from: [0, F, round(PADZ - 0.1)], facing: PI, pitch: 0, seconds: RIDE, how: 'climb' },
};

///////////////
// What changes as the ship flies
///////////////

// The one value of the plan that changes: whether the ship is off its berth. lift.js's idle writes
// it; while it is true the pad has no floor at the deck, so the lift cannot take the owner down in
// flight or in orbit.
export const STATE = { afloat: false };
const AFLOAT = { get kind() { return STATE.afloat ? 'circle' : 'none'; }, at: [0, PADZ], r: 2 };

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1, extra = {}) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)], ...extra });

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the gap: the eye is over the floor though the feet cannot reach it. Kept
// narrower than 10 cm across, clear of every whole tenth of a metre.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.02) {
  return [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}

// Floors that meet run a little into each other, so no stride falls between them.
const LAP = 0.02;
// How far the pad's floor runs on past the doorway's line, so a stride at a slow frame (5.5 m/s
// at 15 frames a second) still lands on it and carries the feet out; past the line they are on
// the porch, so it is never stood on.
const STRIDE = 0.4;

const P = LAYOUT.pad;
const PADHOLE = { kind: 'circle', at: P.at, r: P.r };
const POST = { kind: 'circle', at: P.post, r: 0.1 };
// The three threads where they leave the pad's rim: holes in the pad at the deck, where they rise
// past the eye (at the top they run down under the floor).
const THREADS = P.threads.map((a) => ({ kind: 'circle', at: [round(Math.sin(a) * (P.r - 0.05)), round(P.at[1] + Math.cos(a) * (P.r - 0.05))], r: 0.2 }));
const S = LAYOUT.stair;
// The archive's aisle: half its width, clear of the rack fronts by the near plane; how far the
// aisle and the core room stop short of the hatch bulkhead's faces; half the hatch's sill, clear
// of its jambs.
const AISLE = 0.5;
const CLEAR = 0.32;
const SILL_HALF = 0.32;
// Half the stair's walk, clear of its cheeks and the ribs over it.
const STAIR = 0.36;
// The stair's treads: up 0.4 at each of its three edges, so the third is the flight deck's height.
const stairY = (x, z) => round(F + S.rise * (z >= S.treads[2] ? 3 : z >= S.treads[1] ? 2 : 1));

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  lift: [
    {
      id: 'lift',
      name: 'The lift',
      zone: 'lift',
      budget: 18000,
      lights: 1,
      spawn: { at: [0, 0, PADZ], facing: PI },
      // The pad at the deck (none in flight) and at the top, flush with the vestibule's floor; and
      // a strip at its front edge on the deck, walked only while the doors are open, on just past
      // the doorway so a stride out crosses it.
      shapes: [
        { kind: 'circle', at: P.at, r: P.r, y: 0, holes: [AFLOAT, ...THREADS] },
        { ...rect(-0.42, 0.42, round(THRESHOLD.room[2] - 0.08), round(THRESHOLD.room[2] + STRIDE)), y: 0, door: true, holes: [AFLOAT] },
        { kind: 'circle', at: P.at, r: P.r + LAP, y: F },
      ],
      blocks: [POST],
      anchors: {
        deck: { at: [0, 0, PADZ], facing: PI },
        top: { at: [0, F, PADZ], facing: PI },
      },
    },
  ],
  vestibule: [
    {
      id: 'vestibule',
      name: 'The vestibule',
      zone: 'vestibule',
      budget: 16000,
      lights: 2,
      spawn: { at: [0.2, F, 7.6], facing: 0 },
      shapes: [
        { ...rect(-1.1, 1.1, LAYOUT.frames[0] + 0.22, S.z[0] + LAP), y: F, holes: [PADHOLE] },
        { ...rect(-AISLE, AISLE, LAYOUT.frames[0], LAYOUT.frames[0] + 0.22 + LAP), y: F },  // through the ring frame, clear of its rib
      ],
      blocks: [
        rect(LAYOUT.hatch.hinge - 0.06, LAYOUT.hatch.hinge + 0.12, round(PADZ - 0.83), round(PADZ + 0.83)),             // the hatch's lid, standing open on its hinge
        { kind: 'circle', at: LAYOUT.hatch.grab, r: 0.12 },                                                             // the grab hoop
        rect(-1.2, LAYOUT.stations.face + 0.05, LAYOUT.stations.z[0], LAYOUT.stations.z[1]),                            // the reading stations
        ...pierced(-1.0, -0.2, 7.0, 7.6, [ARCHIVIST.eye[0], ARCHIVIST.eye[2]]),                                         // the archivist's seat
        rect(-1.0, -0.2, 7.7, 8.3),                                                                                     // the other station's seat
        rect(LAYOUT.catalogue.x[0], 1.2, LAYOUT.catalogue.z[0], LAYOUT.catalogue.z[1]),                                 // the card catalogue
        rect(-1.2, -STAIR, S.z[0] - 0.2, S.z[0] + 0.1), rect(STAIR, 1.2, S.z[0] - 0.2, S.z[0] + 0.1),                   // the stair's stringers
      ],
      anchors: {
        hatch: { at: [0.3, F, 5.2], facing: PI },
        stations: { at: [0.1, F, 7.3], facing: PI / 2 },
        catalogue: { at: [0.3, F, 7.6], facing: -PI / 2 },
      },
    },
  ],
  cockpit: [
    {
      id: 'cockpit',
      name: 'The cockpit',
      zone: 'cockpit',
      budget: 72000,
      lights: 2,
      spawn: { at: [0.25, CF, 10.9], facing: PI },
      // The three treads up from the vestibule, and the flight deck over them.
      shapes: [
        { ...rect(-STAIR, STAIR, S.z[0], S.z[1]), floor: stairY },
        { ...rect(-0.55, 0.55, S.z[1] - LAP, LAYOUT.panel.z[1]), y: CF },
      ],
      blocks: [
        rect(-1.2, -STAIR, S.z[1] - 0.15, 9.8), rect(STAIR, 1.2, S.z[1] - 0.15, 9.8),                                    // the stair's head, under the low lining
        rect(-1.2, -0.26, S.treads[1] - 0.14, S.treads[1] + 0.13), rect(0.26, 1.2, S.treads[1] - 0.14, S.treads[1] + 0.13),  // the second tread's edges, under the fairing
        ...pierced(-0.4, 0.4, LAYOUT.helm.z[0], LAYOUT.helm.z[1], [HELM.eye[0], HELM.eye[2]]),                           // the pilot's seat
        rect(-0.8, 0.8, LAYOUT.panel.z[0], 13.1),                                                                        // the panel and its wings
        ...pierced(LAYOUT.jump.x[0], LAYOUT.jump.x[1] + 0.1, LAYOUT.jump.z[0], LAYOUT.jump.z[1], [JUMP.eye[0], JUMP.eye[2]]),  // the jump seat
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        jump: { at: JUMP.stand, facing: PI / 2 },
        stair: { at: [0, F + S.rise, 8.6], facing: PI },
      },
    },
  ],
  archive: [
    {
      id: 'archive',
      name: 'The archive',
      zone: 'archive',
      budget: 127000,
      lights: 5,
      spawn: { at: [0, F, 3.7], facing: 0 },
      shapes: [{ ...rect(-AISLE, AISLE, round(LAYOUT.aftHatch.z + CLEAR), LAYOUT.frames[0] + LAP), y: F }],
      blocks: [],
      anchors: Object.fromEntries(LAYOUT.bays.map((bay, i) => [`bay${i + 1}`, { at: [0, F, bay.z], facing: 0 }])),
    },
  ],
  core: [
    {
      id: 'core',
      name: 'The core room',
      zone: 'core',
      budget: 42000,
      lights: 2,
      spawn: { at: [0.7, F, -9.0], facing: 0 },
      // The hatch's sill, and the room aft of it.
      shapes: [
        { ...rect(-SILL_HALF, SILL_HALF, round(LAYOUT.aftHatch.z - CLEAR - 0.04), round(LAYOUT.aftHatch.z + CLEAR + LAP)), y: F },
        { ...rect(-0.92, 0.92, -12.25, round(LAYOUT.aftHatch.z - CLEAR)), y: F },
      ],
      blocks: [
        { kind: 'circle', at: LAYOUT.column.at, r: 0.58 },                                      // the core column on its plinth
        rect(-1.2, LAYOUT.coreStation.x[1], LAYOUT.coreStation.z[0], LAYOUT.coreStation.z[1]),  // the core station
        rect(LAYOUT.enginePanel.x[0] - 0.1, 1.2, LAYOUT.enginePanel.z[0], LAYOUT.enginePanel.z[1]),  // the engine panel and its sill
        rect(-1.2, -0.36, -9.55, round(LAYOUT.aftHatch.z - 0.15)),                                    // the hatch's leaf, open into the room
      ],
      anchors: {
        column: { at: [0.75, F, -10.4], facing: -PI / 2 },
        station: { at: [-0.45, F, -10.5], facing: PI / 2 },
        breeches: { at: [0, F, -11.9], facing: 0 },
      },
    },
  ],
};

// The doorways: the hatch the pad rises through (its middle in the floor's slab, so the vestibule is
// drawn when looked at up the shaft), the foot of the stair to the flight deck, the ring frame into
// the archive, and the hatch aft into the core room.
export const DOORWAYS = {
  lift: [{ id: 'shaft', between: ['lift', 'vestibule'], at: [0, round(F - 0.15), PADZ], span: [1.5, 1.5], facing: 0 }],
  vestibule: [{ id: 'ring', between: ['vestibule', 'archive'], at: [0, round(F + 1.15), LAYOUT.frames[0]], span: [2.2, 2.3], facing: 0 }],
  cockpit: [{ id: 'flightdeck', between: ['vestibule', 'cockpit'], at: [0, round(F + 1.15), S.z[0]], span: [1.3, 2.3], facing: 0 }],
  archive: [],
  core: [{ id: 'aft', between: ['archive', 'core'], at: [0, round(F + 0.95), LAYOUT.aftHatch.z], span: [1.0, 1.9], facing: 0 }],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; the pad's top once it rests on the deck (nothing under it
// while it moves); the skids, the fore legs' footpads and the low middles of platters II, III and
// IV, which the feet go round. Boarding brings the owner to stand 3 m before the pad, under the
// needle nose, looking up at the lit opening in the belly.
const pad = HULL.pad;
const H = HULL;
const lowPlatter = (p) => Math.sqrt(Math.max(0, p.r * p.r - (H.axis - 2.0) ** 2));  // half the span under 2 m
export const PORCH = {
  stand: [0, EYE, round(SILL[2] + 3.0)],
  look: [0, 3.2, pad.z],
  floor(x, z, open = 0) {
    if (Math.hypot(x, z - pad.z) <= pad.r + 0.02) {
      if (open >= 0.97) return pad.sill;
      if (open > 0.03) return null;
    }
    return 0;
  },
  blocks: [
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [s * H.skids.x, round((H.skids.z0 + H.skids.z1) / 2)], half: [0.14, round((H.skids.z1 - H.skids.z0) / 2 + 0.2)] })),  // the skids
    ...[-1, 1].map((s) => ({ at: [s * H.legs.pad[0], H.legs.pad[2]], r: H.legs.r + 0.1 })),                                                                          // the fore legs' footpads
    ...H.platters.filter((p) => lowPlatter(p) > 0).map((p) => ({ kind: 'rect', at: [0, p.z], half: [round(lowPlatter(p)), round(H.thick / 2 + 0.05)] })),            // the platters' low middles
  ],
  via: [[0, EYE, 16], [0, EYE, 11.5]],
  away: 16,
  hint: 'Step onto the lift pad, or press F to lower it',
};

///////////////
// Flight
///////////////

// The camera a screen of the room may show (flight.screen): on the probe's root, looking ahead.
export const SCREEN = { at: [0, 5.55, 12.7], look: [0, 5.3, 40], fov: 55 };

// The cockpit's centre screen, which shows the sessions; walking further than `reach` from it
// puts the list away.
export const MONITOR = [0, round(CF + 0.95), 12.6];

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  lift: 18000,      // the pad, its threads and post, the window planes, the shaft
  vestibule: 16000, // the hatch, the reading stations, the catalogue
  cockpit: 72000,   // the stair, the seats, the panel, the canopy from inside
  archive: 127000,  // the five bays
  core: 42000,      // the core room and the aft hatch
  entry: 1500,      // what is hung round the hull outside while boarding
  seen: 212500,
};
