// The Naboo royal starship's floor plan: how its rooms line up with its hull, where the owner stands
// outside, the doorway on the ramp, and where each part of the inside goes. Every file in this
// folder reads its measurements from here and none changes them; the areas of the plan are given
// by the files that build them (each exports AREAS and DOORWAYS), and naboo.js puts them together.
// design.md in this folder records the dimensions derived from the reference frames.
//
// The room's coordinates: metres at true human measure, the main deck (the hold, the passage, the
// corridor, the storage bay, cockpit and throne room) at y = 0, the ship's middle line at x = 0, the nose
// toward +z, port toward +x, as the hull has them. The hull is built at about 0.35 of the true 76 m,
// so its rooms are laid out at GROW room metres to one hull metre: a point in the hull is a point in
// the room once it is moved so the ramp's hinge is at the main deck's height and grown by GROW
// (toRoom and toShip below). The rooms are the rooms the film shows at their true size, set closer
// together than the 76 m ship spaces them. Away from the ramp and service-lift openings, some side
// rooms extend past the hull's skin.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 toward -x.
//
// The rooms, as the film shows them (frames in refs/naboo): up the ramp into the main hold, a dim
// working room of console desks on a dark slate floor, with the lit closet that is the lift's car
// and the astromech shaft in its forward wall either side of the ramp's well, the hyperdrive bay off
// its starboard side; a big round-headed arch in its starboard wall into the curved, ribbed corridor
// and on to the storage bay. Aft of the hold are the cockpit, the short lobby and its oval doorway
// to the throne room. The closet lift serves the lower landing.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';
import { HOLE, HINGE_Y, DOWN, FOOT, TREAD_HALF, RAMP_HALF, tread, belly, roof } from './hull.js';
import { FEET, FOOT_R, ROOM_SCALE, SERVICE_LIFT } from './lines.js';

export const GROW = ROOM_SCALE;           // room metres to one hull metre
export const DECK_HULL = HINGE_Y;         // the hull height of the main deck, at the ramp head
export const ORIGIN = [0, DECK_HULL, 0];  // the point of the hull that is the room's origin
export const CAB_FLOOR = 0;               // also read by the legacy cockpit camera script
export const EYE = 1.7;                   // the owner's eye over the floor

const GROWN = hullMap({ hull: { ship: ORIGIN, room: [0, 0, 0], scale: GROW } });

///////////////
// The ramp, and the doorway on it
///////////////

// The doorway is across the ramp where the owner's eye, walking up it, meets the belly: from there
// in, everything over the ramp is the room, drawn through the doorway. Found from the hull's own
// curves: the z where the tread, plus the eye, reaches the belly. With the keel at the film's line
// (lines.js) that is a step or two up from the ramp's foot.
function sillZ() {
  let lo = HOLE[0];
  let hi = FOOT;
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    if (tread(mid) + EYE > belly(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
const SILL = [0, tread(sillZ()), sillZ()];
const SILL_ROOM = GROWN.toRoom(SILL);
const STEP = 0.45;                                  // the highest step the feet take (climb in naboo.js)
const RECESS = 1.05;                                // depth of the exterior portal around the walk seam
const LID = Math.min(roof(SILL[2]), roof(SILL[2] - RECESS));

// The doorway, in both coordinates, and how the room lines up with the hull. It faces down the
// ramp, toward the bow (`out`, a bearing in the hull). `half` and `high` are the opening's half
// width and height in hull metres. The portal just spans the walk seam. A deep projection would
// put a view of the whole hold under the hull when the open ramp is seen from its side.
// `storey`: the main deck runs on over the doorway beside the ramp's tunnel, and the lift and the
// cockpit stand over it; only the tread, up to a step under the main deck, is the doorway's storey,
// so standing by the lift or at the helm never lowers the ramp. `far`: the ramp control stands at the
// ramp's head, about 8.4 m up the tread from the doorway, so the ramp it lowers stays down while the
// owner is anywhere in the forward hold, and swings shut only once they go aft past the desks.
export const THRESHOLD = {
  ship: SILL,
  room: SILL_ROOM,
  out: 0,
  turn: 0,
  scale: GROW,
  half: TREAD_HALF + 0.1,
  high: 2.3,
  storey: -SILL_ROOM[1] - STEP,
  far: 10,
  hollow: {
    open: true,
    wide: 2 * RAMP_HALF,
    high: Math.min(3.3, Math.max(2.3, LID - SILL[1] - 0.12)),
    deep: RECESS,
    rise: RECESS * Math.tan(DOWN),
  },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

// The ramp in the room: its head on the main deck, where it meets the hold's floor, its tread's
// height at z once it is down (the hull's tread, grown), and its half width between its edges.
export const RAMP_ROOM = {
  head: toRoom([0, HINGE_Y, HOLE[0]])[2],           // z of the hinge, the tread's top end
  door: THRESHOLD.room[2],                          // z of the doorway
  outer: THRESHOLD.room[2] + 0.68,                  // how far past the doorway the room keeps the tread
  half: TREAD_HALF * GROW,
  slope: Math.tan(DOWN),
};
export const rampY = (z) => Math.min(0, -(z - RAMP_ROOM.head) * RAMP_ROOM.slope);

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the landing legs' feet and the ramp's high end, too low over the deck to walk under,
// which the feet go round; where boarding brings the owner to stand, under the forward body 3.3 m
// forward of the doorway on the ramp's line, between the forward legs, looking aft up it into the
// dark bay; the way round there from the aisle, round the bow; and how far away walking gets them out.
const HIGH_END = HOLE[0] + (HINGE_Y - 0.45) / Math.tan(DOWN);   // where the tread, down, comes within a step of the deck
export const PORCH = {
  stand: [0, EYE, SILL[2] + 3.3],
  look: [0, 1.6, HOLE[0] + 1.5],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= TREAD_HALF && z >= HOLE[0] && z <= FOOT) {
      if (open >= 0.97) return tread(z);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (tread(z) > 0.45) return null;
    }
    return 0;
  },
  blocks: [
    ...FEET.map((at) => ({ at, r: FOOT_R })),                                                                            // the landing legs' feet
    { kind: 'rect', at: [0, (HOLE[0] + HIGH_END) / 2], half: [RAMP_HALF + 0.2, (HIGH_END - HOLE[0]) / 2], high: 0.4 },  // the ramp's high end, from the deck
  ],
  via: [[8.5, EYE, 15.5], [2.2, EYE, 12.0]],
  away: 20,
  hint: 'Walk up the ramp, or press F to lower it',
};

///////////////
// The rooms
///////////////

// Each room's measurements, read from the frames (design.md says which frame and what was scaled
// from: a doorway, a seat, a person). These are the joints between the files: each file builds what
// is named for it and places it here, and the controls and blocks of the plan are placed by the same
// numbers. [x, z] pairs are on the floor; [x, y, z] are points in the room.

// ramp.js (the hull part): the ramp's tread carried up through its tunnel and its well in the hold's
// floor, the round-headed arch in the hold's forward wall over it, and the ramp control at its head.
// The tunnel runs from the hold's forward wall on down to the doorway, under the cockpit and the lift.
export const RAMP_WAY = {
  head: RAMP_ROOM.head,
  door: RAMP_ROOM.door,
  half: RAMP_ROOM.half,
  slot: { at: [0, 3.9], half: [1.35, 2.3] },        // the well cut in the hold's floor, from the ramp's head to the forward wall
  arch: { z: 6.2, half: 1.3, spring: 0.31 },  // the opening in the forward wall over the well, round-headed
  tunnel: { roof: 0.77 },               // the tunnel under the cockpit's deck: its walls, and its ceiling's height
  // What closes the tunnel off from the hold it runs through: half its width; where the arch's hood
  // begins to slope down; its low roof, from and to; and the higher end over the doorway's top, from
  // and to. The hold's deck is cut under all of it.
  casing: { half: 1.37, hood: 6.5, low: [7.3, 8.8], roof: 0.8, end: [9.1, 9.68], high: 0.98 },
  control: [1.45, 1.0, 1.9],                        // the ramp control's panel, on its post at the port side of the head
  lamp: [0, 2.6, 3.6],                              // the one lamp over the ramp's head
  lamps: 5,                                         // round white lamps along each edge of the tread (frames 15, 16)
};

// The private photography rig still reads the ramp head through its original export.
export const LAYOUT = { ramp: RAMP_ROOM };

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold. Each area's own budget and lamps are in design.md's table.
export const BUDGET = {
  ramp: 6000,                                       // the ramp's tread, tunnel and well, the arch, the ramp control
  hold: 32000,                                      // the hold and the hyperdrive bay
  corridor: 27000,                                  // the passage, the curved corridor and the storage bay
  throne: 26000,
  cockpit: 32000,                                   // the cockpit, and the lift car in the hold
  entry: 3000,                                      // the opening's lining and the rams round the hull outside
  seen: 90000,
};

// The rework's shared measurements. The live parts still use the dimensions above until their
// floors and bulkheads move together. Coordinates are in room metres except for the hull offset.
const rect = (at, half, y = 0) => ({ kind: 'rect', at, half, y });
const path = (points, half, y = 0) => ({ kind: 'path', points, half, y });
const circle = (at, r, y = 0) => ({ kind: 'circle', at, r, y });
const ellipse = (at, half, y = 0) => ({
  kind: 'poly',
  y,
  points: Array.from({ length: 32 }, (_, i) => {
    const a = (i * Math.PI) / 16;
    return [at[0] + half[0] * Math.cos(a), at[1] + half[1] * Math.sin(a)];
  }),
});
const area = (id, name, budget, lights, at, shapes, details = {}) => ({
  id, name, zone: id, budget, lights, spawn: { at, facing: 0 }, shapes, ...details,
});
const doorway = (id, between, at, span, facing = 0) => ({ id, between, at, span, facing });

const HOLD_JOIN = 1.7;
const CAB_AFT = -4.1;
const THRONE_JOIN = -5.4;
const THRONE_CENTER = [0, -9.2];
const THRONE_HALF = [6.5, 3.8];
const LOWER = -2.75;
const HUMAN_LIFT = [-3.15, 2.9];
const [shaftX, shaftY, shaftZ] = toRoom([SERVICE_LIFT.x, SERVICE_LIFT.deck, SERVICE_LIFT.z]);
const DROID_LIFT = [shaftX, shaftZ];
const RAMP_X = THRESHOLD.room[0];
const CAB_DOOR_HALF = 1.15;

export const TARGET_HELM = {
  eye: [0.75, 1.2, -0.52],
  look: [0.75, -2.55, 19.5],
  stand: [0.75, 0, -1.23],
};
export const TARGET_FITTINGS = {
  hold: { table: { at: [-0.9, 5.9], r: 0.95, high: 0.77 }, roof: 2.95, closet: { at: HUMAN_LIFT, r: 0.73 } },
  cockpit: {
    at: [0, -1.2], half: [2.85, 2.9], panes: 6, roof: 2.65,
    frontSeats: [[0.75, -0.52], [-0.75, -0.52]],
    rearSeats: [[1.62, -2.4], [-1.62, -2.4]],
    centerSpine: [0, 0.25],
  },
  throne: {
    at: THRONE_CENTER, half: THRONE_HALF, crown: 3.4, skylights: [-7, -8.6, -10.2],
    disc: { at: [0, -9.0], r: 0.95 }, dais: { at: [0, -11.65], r: 1.3, y: 0.18 },
    seat: { eye: [0, 1.38, -11.93], look: [0, 1.25, -5.4], stand: [0, 0.18, -11.0] },
  },
  astromech: {
    shaft: { at: DROID_LIFT, r: 0.74, high: 2.45 },
    cradles: [[-7.85, -8.6], [-8.25, -9.7], [-8.1, -10.84]],
  },
};

const holdDeck = rect([0, 6.6], [3.6, 4.9]);
holdDeck.holes = [rect([RAMP_X, (RAMP_ROOM.head + RAMP_ROOM.outer) / 2], [RAMP_ROOM.half, (RAMP_ROOM.outer - RAMP_ROOM.head) / 2])];
const rampDeck = (start, end, door) => ({
  kind: 'rect', at: [RAMP_X, (start + end) / 2], half: [RAMP_ROOM.half, (end - start) / 2],
  floor: (_, z) => rampY(z), door,
});
const lobby = rect([0, (CAB_AFT + THRONE_JOIN) / 2], [1.14, 0.95]);
const corridorPath = [[-3.3, 6.9], [-4.65, 6.92], [-5.75, 6.55], [-6.56, 5.68]];
const astromechPath = [[-5.9, -10.6], [-7.05, -10.65], [-7.15, -9.55], [-6.8, -8.83]];
const shaftFootprint = circle(DROID_LIFT, 0.96);

export const TARGET_AREAS = {
  ramp: [area('ramp', 'Ventral ramp', 6000, 1, [RAMP_X, rampY(5.4), 5.4], [
    rampDeck(RAMP_ROOM.head - 0.2, RAMP_ROOM.door, false),
    rampDeck(RAMP_ROOM.door, RAMP_ROOM.outer, true),
  ])],
  hold: [
    area('hold', 'Main hold', 23000, 2, [-2.15, 0, 5.9], [holdDeck], {
      blocks: [{ at: TARGET_FITTINGS.hold.table.at, r: 0.98 }],
      anchors: { table: { at: [-2.05, 0, 5.9], facing: -Math.PI / 2 } },
    }),
    area('hyperdrive', 'Hyperdrive access', 9000, 1, [-4.1, 0, 4.6], [rect([-4.12, 4.6], [0.8, 1.2])]),
    area('lift', 'Interdeck lift', 3000, 0, [HUMAN_LIFT[0], 0, HUMAN_LIFT[1]], [circle(HUMAN_LIFT, 0.64)]),
  ],
  cockpit: [
    area('cockpit', 'Cockpit', 29000, 4, [0, 0, -1.2], [
      ellipse(TARGET_FITTINGS.cockpit.at, TARGET_FITTINGS.cockpit.half),
      rect([0, HOLD_JOIN], [0.72, 0.4]),
      rect([0, CAB_AFT], [CAB_DOOR_HALF - 0.22, 0.4]),
    ], { anchors: { helm: { at: TARGET_HELM.stand, facing: Math.PI } } }),
  ],
  throne: [
    area('throne', 'Throne room', 26000, 3, [0, 0, -7.2], [
      { ...ellipse(THRONE_CENTER, THRONE_HALF), holes: [circle(TARGET_FITTINGS.throne.dais.at, 1.3), shaftFootprint] },
      rect([0, THRONE_JOIN], [0.93, 0.4]),
      circle(TARGET_FITTINGS.throne.dais.at, 1.3, 0.18),
    ], { anchors: { holo: { at: [0, 0, -7.7], facing: 0 } } }),
  ],
  corridor: [
    area('passage', 'Aft lobby', 3000, 1, [0, 0, -4.7], [lobby]),
    area('corridor', 'Curved corridor', 5000, 1, [-4.73, 0, 6.95], [path(corridorPath, 0.91)]),
    area('storage', 'Storage', 11000, 2, [-6.5, 0, 4.55], [rect([-6.55, 3.35], [2.05, 2.35])]),
    area('astromech', 'Astromech bay', 6000, 1, [-7.2, 0, -9.7], [path(astromechPath, 0.9)]),
    area('droid-lift', 'Astromech lift', 2000, 1, [DROID_LIFT[0], 0, DROID_LIFT[1]], [circle(DROID_LIFT, 0.81)]),
  ],
};

// Licensed-plan footprints held for future set work. The lift is the owner's existing interdeck
// control. The astromech platform is a separate service route from the holder to the hull trench.
export const LOWER_DECK_AREAS = [
  area('forward-station', 'Forward station', 3500, 1, [0, LOWER, 15.5], [rect([0, 15], [1.35, 2.5], LOWER)]),
  area('lower-ramp', 'Lower ramp landing', 3500, 1, [1.6, LOWER, 11.5], [rect([0.7, 10.8], [2.55, 2.0], LOWER)]),
  area('escape-pod', 'Escape pod', 3500, 1, [0, LOWER, 8.25], [circle([0, 8.25], 1.2, LOWER)]),
  area('port-crew', 'Port crew quarters', 4500, 1, [2.3, LOWER, 6.3], [rect([2.4, 6.4], [1.45, 2.3], LOWER)]),
  area('starboard-crew', 'Starboard crew quarters', 4500, 1, [-2.3, LOWER, 6.3], [rect([-2.4, 6.4], [1.45, 2.3], LOWER)]),
  area('engineering', 'Engineering', 6500, 2, [0, LOWER, 4.4], [rect([0, 3.0], [3.75, 2.0], LOWER), rect([0, 6.4], [1.05, 1.9], LOWER)]),
  area('lower-lift', 'Lower lift landing', 1500, 0, [HUMAN_LIFT[0], LOWER, HUMAN_LIFT[1]], [circle(HUMAN_LIFT, 0.72, LOWER)]),
  area('lower-hyperdrive', 'Lower hyperdrive', 5000, 1, [0, LOWER, -0.5], [rect([0, -1.0], [2.45, 2.1], LOWER)]),
  area('power-core', 'Power core', 4500, 1, [0, LOWER, -5.1], [rect([0, -5.15], [2.4, 2.1], LOWER)]),
  area('droid-holder', 'Droid holder', 4500, 1, [-1.2, LOWER, -9.1], [rect([-1.35, -9.1], [2.9, 2.0], LOWER), path([[-3.7, -9.4], DROID_LIFT], 0.8, LOWER)]),
];

export const TARGET_DOORWAYS = {
  ramp: [doorway('ramp-hold', ['ramp', 'hold'], [RAMP_X, 0, RAMP_ROOM.head], [2.25, 2.5])],
  hold: [
    doorway('hold-quarters', ['hold', 'royal-quarters'], [0, 0, 11.5], [1.4, 2.35], Math.PI),
    doorway('hold-hyperdrive', ['hold', 'hyperdrive'], [-3.6, 0, 4.6], [1.8, 2.45], Math.PI / 2),
    doorway('hold-lift', ['hold', 'lift'], [-2.42, 0, 2.9], [1, 2.3], Math.PI / 2),
  ],
  cockpit: [doorway('hold-cockpit', ['hold', 'cockpit'], [0, 0, HOLD_JOIN], [1.6, 2.4])],
  throne: [doorway('throne-doors', ['passage', 'throne'], [0, 0, THRONE_JOIN], [2.4, 2.9])],
  corridor: [
    doorway('cockpit-passage', ['cockpit', 'passage'], [0, 0, CAB_AFT], [2.3, 2.5]),
    doorway('hold-corridor', ['hold', 'corridor'], [-3.6, 0, 6.9], [2.4, 2.65], Math.PI / 2),
    doorway('corridor-storage', ['corridor', 'storage'], [-6.55, 0, 5.7], [2.2, 2.5]),
    doorway('throne-astromech', ['throne', 'astromech'], [-6.02, 0, -10.6], [1.6, 2.4], Math.PI / 2),
    doorway('astromech-lift', ['astromech', 'droid-lift'], [-6.57, 0, -8.83], [1.32, 2.45], -Math.PI / 2),
  ],
  lower: [
    doorway('forward-lower-ramp', ['forward-station', 'lower-ramp'], [0, LOWER, 12.65], [1.4, 2.15]),
    doorway('lower-ramp-escape', ['lower-ramp', 'escape-pod'], [0, LOWER, 8.95], [1.3, 2.1]),
    doorway('escape-engineering', ['escape-pod', 'engineering'], [0, LOWER, 7.85], [1.35, 2.15]),
    doorway('engineering-port-crew', ['engineering', 'port-crew'], [0.98, LOWER, 6.4], [1.2, 2.15], -Math.PI / 2),
    doorway('engineering-starboard-crew', ['engineering', 'starboard-crew'], [-0.98, LOWER, 6.4], [1.2, 2.15], Math.PI / 2),
    doorway('engineering-lift', ['engineering', 'lower-lift'], [-2.45, LOWER, 2.9], [1, 2.2], Math.PI / 2),
    doorway('engineering-hyperdrive', ['engineering', 'lower-hyperdrive'], [0, LOWER, 1], [1.55, 2.2]),
    doorway('hyperdrive-power', ['lower-hyperdrive', 'power-core'], [0, LOWER, -3.08], [1.5, 2.2]),
    doorway('power-holder', ['power-core', 'droid-holder'], [-1.5, LOWER, -7.15], [1.5, 2.2]),
  ],
};

export const TARGET_LIFTS = {
  owner: { upper: [HUMAN_LIFT[0], 0, HUMAN_LIFT[1]], lower: [HUMAN_LIFT[0], LOWER, HUMAN_LIFT[1]] },
  droid: { lower: [DROID_LIFT[0], LOWER, DROID_LIFT[1]], upper: [DROID_LIFT[0], 0, DROID_LIFT[1]], roof: [shaftX, shaftY, shaftZ] },
};

export const ROOM_PLAN = { climb: STEP, eye: EYE, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };
export const TARGET_PLAN = {
  ...ROOM_PLAN,
  areas: [
    ...Object.values(TARGET_AREAS).flat(),
    area('royal-quarters', 'Royal quarters', 6500, 2, [0, 0, 14.4], [rect([0, 14.5], [3.05, 3.05])]),
    ...LOWER_DECK_AREAS,
  ],
  doorways: Object.values(TARGET_DOORWAYS).flat(),
  lifts: TARGET_LIFTS,
  budget: { ramp: 6000, hold: 35000, cockpit: 29000, throne: 26000, corridor: 27000, entry: 3000, seen: 90000 },
};
