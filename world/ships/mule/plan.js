// The Mule's floor plan: the hull's measurements, the crew stair and the hatch in the cab's belly,
// where the owner stands outside, and every area and doorway of the inside. Every file in this
// folder reads its measurements from here and none changes them; each part file hands on the
// areas and doorways given here for the part it builds (AREAS and DOORWAYS below), and mule.js
// puts them together. design.md beside the ship's working notes is the record of why each
// number is what it is.
//
// The Mule is an original design: a flying crane for space. A slim spine is carried high on four
// long splayed legs; six cargo pods hang under it in two rows of three on four-point latches, a
// gap of air between each pod and the spine; the cab is forward and low at the spine's root, all
// glass at the front, with a glazed load station hung under the crew room behind it, looking aft
// down the slot between the pod rows; two big engines on braced pylons and a small one on the
// centreline at the stern, and four lift thrusters at the leg roots that get it off the deck.
//
// The hull and the rooms are built at true size in the hull's own coordinates: scale 1, turn 0,
// so a point of the hull is the same point of the room. Metres, +z the nose, +y up, the deck at
// y = 0, the ship centred on x = 0. +x is port, the pilot's left: the pilot's seat, the walked-in
// pod P1 and the red light are on that side. A facing is a yaw: 0 looks toward -z (aft), PI toward
// +z (forward), PI / 2 toward -x (starboard).
//
// The way in: the crew stair folds flat into the cab's belly, its underside the belly's skin. It
// cracks on its latches, swings down forward on a hinge across the hatch's aft edge, and its rails
// rise. The owner walks under the nose, climbs it facing aft and up through the hatch, and steps
// off the top tread onto the landing at the back of the cab. The stair rises inside a walled
// shaft, so the hull's own walls are all round the eye until it crosses the doorway at the top.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// Heights
///////////////

export const FLOOR = {
  cab: 3.5,                                         // the cab: flight deck, shaft landing
  crew: 3.5,                                        // the crew room behind it, on the same level
  lower: 1.25,                                      // the load station and systems bay, under the crew room
  spine: 4.8,                                       // the passage along the spine and the engine bay
  pod: 1.65,                                        // the floor of the walked-in pod, P1
};
export const CEILING = { cab: 5.6, crew: 5.7, lower: 3.25, spine: 7.0, pod: 3.85 };

///////////////
// The hull
///////////////

// The cab: a rounded box at the spine's root, forward and low, all glass at the front. Its side
// profile, [z, y] round from the top aft corner: the flat roof to the brow, the windscreen raked
// back 51 degrees, the chin bulging forward under it with the chin windows, the nose foot and the
// flat belly. `half` is its half width at each profile point: full aft, narrowing into the face.
export const CAB = {
  aft: 8.45,                                        // the back of the cab, against the neck
  belly: 3.0,                                       // its underside
  roof: 5.9,                                        // its roof
  half: 1.6,                                        // its half width aft of the face
  wall: 0.15,                                       // the shell's thickness: the room's walls stand this far in
  brow: [11.7, 5.9],                                // the windscreen's top edge
  sill: [12.9, 4.4],                                // its bottom edge, where the chin begins
  chin: [13.15, 3.65],                              // the chin's most forward point
  foot: [13.1, 3.0],                                // the nose's foot on the belly line
  faceHalf: { brow: 1.55, sill: 1.35, chin: 1.2, foot: 1.1 },
};
export const CAB_PROFILE = [[CAB.aft, CAB.roof], CAB.brow, CAB.sill, CAB.chin, CAB.foot, [CAB.aft, CAB.belly]];

// A point on the windscreen's face: u across, -1 (starboard edge) to 1 (port edge); v down,
// 0 at the brow to 1 at the sill. Both the hull's glass and the cab's windows are placed by it,
// so the window seen from the seat is the window seen from the deck.
export function onFace(u, v) {
  const [z0, y0] = CAB.brow;
  const [z1, y1] = CAB.sill;
  const half = CAB.faceHalf.brow + (CAB.faceHalf.sill - CAB.faceHalf.brow) * v;
  return [u * half, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v];
}
// The same on the chin, v 0 at the sill to 1 at the chin's forward point.
export function onChin(u, v) {
  const [z0, y0] = CAB.sill;
  const [z1, y1] = CAB.chin;
  const half = CAB.faceHalf.sill + (CAB.faceHalf.chin - CAB.faceHalf.sill) * v;
  return [u * half, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v];
}

// The glazing, as [u0, u1, v0, v1] on the face or the chin, and as boxes on the flanks and roof.
// Three windscreen panes split by two posts, the centre one narrower; two chin windows either
// side of the nose's centre web to see the deck and the stair; a side window in each flank
// beside each seat; two eyebrow windows in the roof over the seats.
export const GLAZING = {
  windscreen: [[-0.95, -0.36, 0.05, 0.95], [-0.32, 0.32, 0.05, 0.95], [0.36, 0.95, 0.05, 0.95]],
  chin: [[-0.85, -0.12, 0.1, 0.9], [0.12, 0.85, 0.1, 0.9]],
  side: { z0: 10.0, z1: 11.55, y0: 4.25, y1: 5.5 },                 // on the flank x = +/-CAB.half, forward edge raked with the face
  eyebrow: { z0: 11.05, z1: 11.6, x0: 0.25, x1: 1.15 },             // in the roof, mirrored to starboard
};

// The neck: the block joining the cab to the spine, as tall as the spine, the crew room in its
// upper half; the load station and systems bay hangs under its lower aft part.
export const NECK = { aft: 4.7, fore: CAB.aft, half: 1.5, under: 3.3, top: 7.3 };
export const LOWER = { aft: 5.65, fore: 8.35, half: 1.4, belly: 1.0, top: NECK.under, window: { y0: 1.45, y1: 3.05, half: 1.15 } };

// The spine: a slim beam carried high, a walkway along its top, the passage inside it.
export const SPINE = { aft: -10.8, fore: NECK.aft, half: 1.4, under: 4.6, top: 7.3 };

// The six pods, two rows of three under the spine, numbered P1 to P6 from the front, odd to
// port. Each is a container 2.6 wide, 2.5 tall, 3.7 long, its belly 1.5 m off the deck, hung
// 0.3 m under the strongbacks that cross under the spine. P1 is walked into from the spine; P2 is
// the one the hoist lowers to the deck from the load station.
export const POD = { w: 2.6, h: 2.5, l: 3.7, belly: 1.5, x: 1.65 };
POD.top = POD.belly + POD.h;                                        // 4.0
export const PODS = [
  { id: 'P1', side: 1, z: 2.35, colour: 'fleet', walked: true },
  { id: 'P2', side: -1, z: 2.35, colour: 'fleet', hoist: true },
  { id: 'P3', side: 1, z: -1.65, colour: 'fleet' },
  { id: 'P4', side: -1, z: -1.65, colour: 'rust' },
  { id: 'P5', side: 1, z: -5.65, colour: 'fleet' },
  { id: 'P6', side: -1, z: -5.65, colour: 'faded' },
].map((pod) => ({ ...pod, x: pod.side * POD.x, fore: pod.z + POD.l / 2, aft: pod.z - POD.l / 2 }));
// The strongbacks: beams across under the spine at each pod's ends, carrying the latches.
export const BEAMS = { z: [4.35, 0.35, -3.65, -7.65], half: 3.15, y0: 4.3, y1: SPINE.under };
// How far the hoist lowers P2: from hanging to standing on the deck.
export const HOIST = { pod: 'P2', drop: POD.belly, seconds: 9 };
// The opening in P1's forward end that its two end doors stand open from: the same hole in the hull
// (cargo.js) and in the walked-in pod (hold.js), so the deck is seen through it from inside. Its
// sill is the pod's floor inside; the leaves are hinged at x0 and x1 and fold back against the
// pod's flanks.
export const P1_DOOR = { z: PODS[0].fore, x0: 0.6, x1: 2.7, y0: FLOOR.pod, y1: FLOOR.pod + 2.0 };
// The two netted pallets on P1's roller tracks, where the walked-in hold (hold.js) stands them and
// where the hold seen through the open end door (cargo.js) stands the same two: one place each.
export const PALLET = { w: 1.0, l: 1.1, h: 1.0 };
export const PALLETS = [{ x: 2.1, z: 1.65 }, { x: 2.1, z: 2.8 }];

// The four landing legs: braced trusses from the neck and the spine's sides out past the pod
// rows to a twin-wheel bogie on the deck, and the point in the hull each folds into.
export const LEGS = [
  { id: 'front-port', root: [1.5, 4.9, 7.0], foot: [6.2, 0, 7.3] },
  { id: 'front-starboard', root: [-1.5, 4.9, 7.0], foot: [-6.2, 0, 7.3] },
  { id: 'rear-port', root: [1.4, 5.0, -8.6], foot: [6.2, 0, -8.9] },
  { id: 'rear-starboard', root: [-1.4, 5.0, -8.6], foot: [-6.2, 0, -8.9] },
].map((leg) => ({ ...leg, into: leg.root }));

// The four lift thrusters at the leg roots, pointing down: [x, y of the nozzle's lip, z].
export const LIFTS = [[1.95, 4.4, 7.0], [-1.95, 4.4, 7.0], [1.85, 4.35, -8.6], [-1.85, 4.35, -8.6]];

// The main engines: two big ones on braced pylons, one small one on the centreline, each
// [x, y, z of its middle, radius, length]; its bell's lip is at z - length / 2. The centre one
// lights last.
export const MAINS = [
  { id: 'port', at: [4.6, 5.95, -10.4], r: 1.2, len: 3.2 },
  { id: 'starboard', at: [-4.6, 5.95, -10.4], r: 1.2, len: 3.2 },
  { id: 'centre', at: [0, 5.95, -11.55], r: 0.7, len: 1.6 },
];

// The lights outside: red to port (+x) and green to starboard on the big engines' outer flanks,
// white on the stern, the beacon on the spine's top.
export const LAMPS = {
  red: [6.0, 5.95, -10.0],
  green: [-6.0, 5.95, -10.0],
  tail: [0, 6.85, -12.2],
  beacon: [0, 7.45, -0.5],
};

///////////////
// The way in
///////////////

// The crew stair. Its hinge is across the hatch's aft edge in the belly; deployed it runs down
// and forward at 60 degrees to its foot on the deck. Ten risers of 0.35 m from the deck to the
// cab floor, nine open treads 0.2 m deep between them, tread k (1 at the foot, 9 at the top) at
// height k * RISE, spanning z from HINGE + (9 - k) * GOING to one GOING forward of that.
export const STAIR = {
  hinge: [0, 3.35, 9.1],                            // the stringers' top end, across the hatch's aft edge
  risers: 10,
  rise: FLOOR.cab / 10,                             // 0.35
  going: 0.2,
  half: 0.4,                                        // half the treads' width
  walk: 0.25,                                       // half the strip of them the feet climb: the eye stays clear of the shaft's cubbies (0.14 proud of its walls) and of the rails
  rail: 0.47,                                       // the rails' half spacing
};
STAIR.foot = STAIR.hinge[2] + STAIR.risers * STAIR.going;          // 11.1: where its nosing line meets the deck
STAIR.down = Math.atan2(FLOOR.cab, STAIR.foot - STAIR.hinge[2]);   // its slope once down, radians from level
// The tread under z, as a height, or null off the stair's run; 0 on the deck past its foot.
export function stairY(z) {
  const d = z - STAIR.hinge[2];
  if (d < 0) return null;
  const k = STAIR.risers - 1 - Math.floor(d / STAIR.going + 1e-9);
  return Math.max(0, k) * STAIR.rise;
}

// The hatch in the belly the stair climbs through, and the shaft over it, walled up to the
// cab's ceiling on both sides and forward, open aft onto the landing.
export const HATCH = { z0: STAIR.hinge[2], z1: 10.45, half: 0.55 };
export const SHAFT = { z0: HATCH.z0, z1: HATCH.z1, half: HATCH.half, top: CEILING.cab };

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the stair cracks
// down on its latches with a puff from the seal, swings down, its rails rise, and the foot pad
// settles; the tread is walkable from `walk`.
export const TIMING = {
  crack: [0, 0.12],
  swing: [0.1, 0.78],
  rails: [0.72, 0.92],
  pad: [0.86, 0.96],
  walk: 0.95,
};

// The doorway: across the stair at the forward edge of its top tread, where the feet step from
// the treads into the room, facing out down the stair. `hollow` is the landing behind it, inside
// the cab's shell. The top tread is the room's; the treads below it are the porch's. `mouth` is
// what shows the hangar from the room: the hatch itself, from the top tread forward between the
// shaft's walls and no higher than the tread, so the shaft above it, built in the room as on the
// hull, is seen from the landing as the room's own and not as the hull's through the doorway.
export const THRESHOLD = {
  ship: [0, 9 * STAIR.rise, STAIR.hinge[2] + STAIR.going],
  room: [0, 9 * STAIR.rise, STAIR.hinge[2] + STAIR.going],
  out: 0,
  turn: 0,
  scale: 1,
  half: 0.45,
  high: 2.1,
  hollow: { wide: 1.1, high: 2.25, deep: 0.75 },
  mouth: { wide: 2 * HATCH.half + 0.04, high: 0.01, deep: HATCH.z1 - STAIR.hinge[2] - STAIR.going },
};

///////////////
// The inside
///////////////

// The seats. The pilot's is the helm, to port; the co-pilot's to starboard, the pedestal between
// them. The load station faces aft at its window; the systems station faces the port wall.
export const SEATS = {
  pilot: { at: [0.8, FLOOR.cab, 11.15], eye: [0.8, 4.72, 11.05], look: [0.8, 4.25, 31.05], stand: [1.2, FLOOR.cab, 10.55] },
  copilot: { at: [-0.8, FLOOR.cab, 11.15], eye: [-0.8, 4.72, 11.05], look: [-0.8, 4.25, 31.05], stand: [-1.2, FLOOR.cab, 10.55] },
  load: { at: [0, FLOOR.lower, 6.4], eye: [0, 2.45, 6.45], look: [0, 2.0, -13.55], stand: [0, FLOOR.lower, 7.05] },
  systems: { at: [0.55, FLOOR.lower, 7.55], eye: [0.5, 2.45, 7.55], look: [20.5, 2.2, 7.55], stand: [0.0, FLOOR.lower, 7.55] },
};
export const HELM = { eye: SEATS.pilot.eye, look: SEATS.pilot.look };

// The ladders, worked as controls (act 'go', how 'climb'): from the crew room down through a
// floor hatch to the lower bay, and from the spine down the drop trunk into P1. `hole` is the
// opening cut out of the floor above; `top` and `bottom` are where the climb sets the owner down.
export const LADDERS = {
  lower: { hole: { at: [-0.85, 7.85], half: [0.36, 0.36] }, top: [-0.3, FLOOR.crew, 7.85], bottom: [-0.85, FLOOR.lower, 7.85] },
  pod: { hole: { at: [0.82, 2.35], half: [0.33, 0.35] }, top: [0.1, FLOOR.spine, 2.35], bottom: [1.25, FLOOR.pod, 2.35] },
};
// The drop trunk from the spine's floor down into P1: a square tube round the pod ladder's hole,
// through the gap of air between P1's top and the strongbacks, seen from the deck as a collar.
export const TRUNK = { ...LADDERS.pod.hole, y0: POD.top, y1: SPINE.under };

// The stair up from the crew room into the spine: four risers aft and up from its doorway.
export const NECK_STAIR = { z0: 4.75, z1: 5.65, half: 0.5, risers: 4 };
export function neckY(z) {
  if (z >= NECK_STAIR.z1) return FLOOR.crew;
  if (z <= NECK_STAIR.z0) return FLOOR.spine;
  const going = (NECK_STAIR.z1 - NECK_STAIR.z0) / (NECK_STAIR.risers - 1);
  const k = Math.min(NECK_STAIR.risers - 1, Math.floor((NECK_STAIR.z1 - z) / going + 1e-9) + 1);
  return FLOOR.crew + (k * (FLOOR.spine - FLOOR.crew)) / NECK_STAIR.risers;
}

// A seat blocked round a gap where its seated eye is, so the eye is over the floor though the feet
// cannot walk into the seat: its back, the front of its cushion and its sides. `facing` is the
// way the seat looks; the eye sits just behind the seat's middle, in the gap.
export function seatBlocks([x, , z], facing = Math.PI) {
  const [ax, az] = [-Math.sin(facing), -Math.cos(facing)];          // the way the seat looks
  const [sx, sz] = [az, -ax];                                       // and across it
  const turn = facing - Math.PI;
  const at = (along, across) => [x + ax * along + sx * across, z + az * along + sz * across];
  return [
    { kind: 'rect', at: at(-0.32, 0), half: [0.33, 0.16], turn },  // the back and headrest
    { kind: 'rect', at: at(0.215, 0), half: [0.32, 0.155], turn }, // the cushion's front
    { kind: 'rect', at: at(0, 0.25), half: [0.07, 0.15], turn },   // and its sides
    { kind: 'rect', at: at(0, -0.25), half: [0.07, 0.15], turn },
  ];
}

// How far the feet keep from what is drawn. The camera's near plane is 0.1 m, so every walkable
// shape below is cut back from the walls and fittings drawn round it until the eye stands 0.15 m or
// more from each of them at its own height (mule.test.mjs probes it); the body keeps PAD from the low
// fittings, wider than half a stride so no stride steps through one.
export const PAD = 0.1;
// A walkable rectangle by its edges [x0, x1] and [z0, z1], and its mirror about the keel.
const rect = (x0, x1, z0, z1, y, more = {}) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2], y, ...more });
const mirrored = (x0, x1, z0, z1, y) => [rect(x0, x1, z0, z1, y), rect(-x1, -x0, z0, z1, y)];
// A seat's pocket: a gap too small for a stride, where its seated eye is over the floor, fenced
// round by seatBlocks so the feet never walk into it.
const pocket = ([x, , z], y, grow = 0.04) => rect(x - grow, x + grow, z - grow, z + grow, y);

// The landing at the top of the stair and the top tread: the stair part's. The top tread's shape
// runs on a little past the doorway plane, as the Falcon's ramp does, so the stride that crosses
// the doorway on the way out lands on room floor and carries the feet out onto the treads below.
const PAST = 0.15;                                  // how far the top tread's shape runs past the doorway
export const LIP = 0.004;                           // how far the landing's plate runs on over the hatch's aft edge: the feet stand on the top tread from there, never on the plate's bare edge
const CREW_DOOR = { z0: CAB.aft - 0.05 };           // the door aft from the landing: its strip starts where the crew room's floor ends
export const WELL = {
  id: 'well',
  name: 'Hatch landing',
  zone: 'cab',
  budget: 29000,
  lights: 1,
  spawn: { at: [0, FLOOR.cab, 8.75], facing: Math.PI },
  shapes: [
    rect(-1.15, 1.15, 8.7, 8.8, FLOOR.cab),                                                              // the landing across the cab's back, clear of the walls and the hatch's posts
    rect(-0.3, 0.3, 8.8, HATCH.z0 + LIP, FLOOR.cab),                                                     // up to the shaft's mouth, between its walls
    rect(-0.24, 0.1, CREW_DOOR.z0, 8.7, FLOOR.cab),                                                      // the way through the door aft to the crew room, between its jambs and clear of its leaf
    // the top tread, while the stair is down, and the treads it runs on over past the doorway
    rect(-STAIR.walk, STAIR.walk, HATCH.z0 + LIP, THRESHOLD.room[2] + PAST, THRESHOLD.room[1], { door: true, floor: (x, z) => stairY(z) }),
  ],
  blocks: [],
  anchors: {
    hatch: { at: [0, FLOOR.cab, 8.75], facing: Math.PI },
  },
};

// The flight deck: the aisles either side of the shaft, each up to its seat's back, and the two
// seats, the pedestal between them and the panel ahead. Nothing is walked behind the seats: the
// shaft's forward wall and the seats' backs leave the eye no room there, so the way from one aisle
// to the other is back across the landing.
export const CABIN = {
  id: 'cab',
  name: 'Flight deck',
  zone: 'cab',
  budget: 36000,
  lights: 2,
  spawn: { at: [1.05, FLOOR.cab, 9.8], facing: Math.PI },
  shapes: [
    ...mirrored(0.85, 1.2, 8.8, 9.15, FLOOR.cab),                                                        // the aisles either side of the shaft, between its posts' wall and the cab's, from the landing
    ...mirrored(0.85, 1.225, 9.15, 10.65, FLOOR.cab),                                                    // on past the shaft to the seats' backs, out to where each seat is got into from
    pocket(SEATS.pilot.eye, FLOOR.cab),                                                                  // the two seats' pockets, where the seated eye is over the floor
    pocket(SEATS.copilot.eye, FLOOR.cab),
  ],
  blocks: [
    ...seatBlocks(SEATS.pilot.at),
    ...seatBlocks(SEATS.copilot.at),
    { kind: 'rect', at: [0, 11.55], half: [0.22, 0.3] },                                                 // the pedestal
  ],
  anchors: {
    pilot: { at: SEATS.pilot.stand, facing: Math.PI },
    copilot: { at: SEATS.copilot.stand, facing: Math.PI },
  },
};

// The crew room behind the cab: bunks along the port wall, the table and galley to starboard,
// the floor hatch down to the lower bay, the door aft to the stair up into the spine.
export const CREW = {
  id: 'crew',
  name: 'Crew room',
  zone: 'crew',
  budget: 28000,
  lights: 2,
  spawn: { at: [-0.2, FLOOR.crew, 7.0], facing: 0 },
  shapes: [
    rect(-0.65, 0.25, 5.9, 7.45, FLOOR.crew),                                                            // the aisle between the galley and the bunks
    rect(-0.45, 0.3, 7.45, 8.1, FLOOR.crew),                                                             // on to the floor hatch's edge and the door
    rect(-0.24, 0.1, 8.1, CAB.aft - 0.05, FLOOR.crew),                                                   // through the door to the landing, between its jambs
    rect(-0.3, 0.3, NECK_STAIR.z1, 5.9, FLOOR.crew),                                                     // and aft to the stair up into the spine
  ],
  blocks: [
    { kind: 'rect', at: [0.95, 7.1], half: [0.4, 1.0] },                                                 // the bunks
    { kind: 'rect', at: [-1.0, 6.7], half: [0.32, 0.6] },                                                // the table and galley
    { kind: 'rect', at: [0.94, 5.87], half: [0.36, 0.2] },                                               // the drawers and the cupboard aft of the bunks
  ],
  anchors: {
    bunks: { at: [0.2, FLOOR.crew, 7.1], facing: -Math.PI / 2 },
    table: { at: [-0.4, FLOOR.crew, 6.7], facing: Math.PI / 2 },
    ladder: { at: LADDERS.lower.top, facing: Math.PI / 2 },
  },
};

// The load station and systems bay under the crew room: the load seat at the aft window, the
// systems station on the port wall, the ladder's foot forward to starboard.
export const BAY = {
  id: 'lower',
  name: 'Load station',
  zone: 'lower',
  budget: 41500,
  lights: 2,
  spawn: { at: LADDERS.lower.bottom, facing: 0 },                                                        // at the ladder's foot, facing it
  shapes: [
    rect(-1.05, 0.0, 7.75, 8.05, FLOOR.lower),                                                           // along the forward bulkhead, in front of the ladder's foot
    rect(-0.45, 0.0, 7.2, 7.75, FLOOR.lower),                                                            // down beside the ladder to the systems station's stand
    rect(-1.05, 1.0, 6.9, 7.2, FLOOR.lower),                                                             // across behind the load seat
    rect(0.0, 1.0, 7.9, 8.05, FLOOR.lower),                                                              // along the forward bulkhead to the systems desk
    rect(-1.05, -0.6, 6.0, 6.9, FLOOR.lower),                                                            // aft down the starboard wall beside the load seat
    rect(0.6, 1.0, 6.0, 6.9, FLOOR.lower),                                                               // and down the port side
    pocket(SEATS.load.eye, FLOOR.lower),                                                                 // the two seats' pockets
    pocket(SEATS.systems.eye, FLOOR.lower),
  ],
  blocks: [
    ...seatBlocks(SEATS.load.at, 0),
    ...seatBlocks(SEATS.systems.at, -Math.PI / 2),
    { kind: 'rect', at: [1.15, 7.55], half: [0.12, 0.6] },                                               // the systems desk
  ],
  anchors: {
    load: { at: SEATS.load.stand, facing: 0 },
    systems: { at: SEATS.systems.stand, facing: -Math.PI / 2 },
    ladder: { at: LADDERS.lower.bottom, facing: 0 },
  },
};

// The passage along the spine: the stair up from the crew room's doorway, then the walk aft to
// the engine bay door, racks either side, the pod drop hatches in its floor.
export const SPINE_HALL = {
  id: 'spine',
  name: 'Spine passage',
  zone: 'spine',
  budget: 58000,
  lights: 3,
  spawn: { at: [0, FLOOR.spine, 3.5], facing: 0 },
  shapes: [
    rect(-0.3, 0.3, NECK_STAIR.z0, NECK_STAIR.z1, 0, { floor: (x, z) => neckY(z) }),                     // up the stair between its cheeks
    // between the frames, round the drop trunk's hatch
    rect(-0.7, 0.7, -7.5, NECK_STAIR.z0, FLOOR.spine, { holes: [{ kind: 'rect', at: LADDERS.pod.hole.at, half: LADDERS.pod.hole.half.map((h) => h + PAD) }] }),
  ],
  blocks: [],
  anchors: {
    stair: { at: [0, FLOOR.spine, 4.4], facing: 0 },
    hatch: { at: LADDERS.pod.top, facing: -Math.PI / 2 },
    aft: { at: [0, FLOOR.spine, -7.4], facing: 0 },
  },
};

// Inside P1, the walked-in pod: its roller floor between the netted pallets and the bag racks,
// the ladder down from the drop trunk at its inboard wall, its forward end door standing open.
export const POD_HOLD = {
  id: 'pod',
  name: 'Pod P1',
  zone: 'pod',
  budget: 26000,
  lights: 2,
  spawn: { at: [1.4, FLOOR.pod, 2.0], facing: 0 },
  shapes: [
    rect(0.9, 1.5, 1.3, 1.85, FLOOR.pod),                                                                // the aisle between the troop seats and the pallets, aft of the ladder's foot
    rect(1.15, 1.5, 1.85, 2.8, FLOOR.pod),                                                               // by the ladder's foot
    rect(0.9, 1.5, 2.8, 3.45, FLOOR.pod),                                                                // and forward of it
    rect(0.9, 2.4, 3.45, 3.85, FLOOR.pod),                                                               // across the forward end, in front of the pallets, to the open door
  ],
  blocks: [],
  anchors: {
    ladder: { at: LADDERS.pod.bottom, facing: -Math.PI / 2 },
    door: { at: [1.65, FLOOR.pod, 3.8], facing: Math.PI },
  },
};

// The engine bay at the spine's aft end.
export const ENGINE = {
  id: 'engine',
  name: 'Engine bay',
  zone: 'engine',
  budget: 26000,
  lights: 1,
  spawn: { at: [0, FLOOR.spine, -8.4], facing: 0 },
  shapes: [
    rect(-0.75, 0.75, -9.2, -8.15, FLOOR.spine),
    rect(-0.2, 0.2, -8.15, -7.5, FLOOR.spine),                                                           // through the door, between its jambs, to the passage
  ],
  blocks: [],
  anchors: {
    centre: { at: [0, FLOOR.spine, -9.1], facing: 0 },
  },
};

// Every doorway, by the part file that builds it. The door from the landing aft into the crew room
// is in the crew room's forward bulkhead, so it is the crew part's.
export const DOORS = {
  stair: [],
  cab: [],
  crew: [
    { id: 'cab-crew', between: ['well', 'crew'], at: [0, FLOOR.cab, CAB.aft], span: [0.8, 2.0], facing: 0 },
    { id: 'crew-lower', between: ['crew', 'lower'], at: [LADDERS.lower.hole.at[0], 2.4, LADDERS.lower.hole.at[1]], span: [0.7, 1.4], facing: 0 },
    { id: 'crew-spine', between: ['crew', 'spine'], at: [0, FLOOR.crew, NECK_STAIR.z1], span: [1.0, 2.2], facing: 0 },
  ],
  hold: [
    { id: 'spine-pod', between: ['spine', 'pod'], at: [LADDERS.pod.hole.at[0], 3.3, LADDERS.pod.hole.at[1]], span: [0.65, 1.5], facing: 0 },
    { id: 'spine-engine', between: ['spine', 'engine'], at: [0, FLOOR.spine, -7.9], span: [0.8, 2.0], facing: 0 },
  ],
};

// The sessions screen the room's monitor is: the centre of the main panel.
export const STATUS = [0, 4.25, 11.9];

// The hook camera under the spine that the load station's screen shows: looking aft and down the
// slot between the pod rows; in orbit it looks down past the pods.
export const SCREEN = {
  at: [0, 4.3, 5.0],
  look: [0, 1.2, -8],
  fov: 62,
  orbit: { at: [0, 4.3, 5.0], look: [0, -20, -6], fov: 62 },
};

///////////////
// Outside
///////////////

// Ground equipment left on the berth: a spare pod on its dolly beside the nose to port, the power
// cart and its cable to starboard, chocks at every bogie, cones at the corners.
export const GROUND = {
  dolly: { at: [4.2, 10.55], half: [1.45, 2.0] },
  cart: { at: [-3.6, 10.2], half: [0.7, 1.0], plug: [-1.4, 3.4, 7.6] },
  cones: [[7.4, 12.6], [-7.4, 12.6], [7.4, -11.6], [-7.4, -11.6]],
};

// The deck round the hull: the stair's treads once it is down (nothing while it moves, and the
// deck either side of it under its rails while it is down); the lower bay, the pod rows, the
// legs and the ground kit, which the feet go round. The treads run on past the doorway onto the
// top tread, so the step up onto it is taken on the porch and carries the feet across the sill.
const onStair = (x, z) => Math.abs(x) <= STAIR.half && z >= STAIR.hinge[2] + LIP && z < STAIR.foot;
const besideStair = (x, z) => Math.abs(x) > STAIR.half && Math.abs(x) <= STAIR.rail + 0.15 && z >= STAIR.hinge[2] && z < STAIR.foot;
const block = (at, half) => ({ kind: 'rect', at, half, high: 1 });
export const PORCH = {
  stand: [0, 1.7, THRESHOLD.ship[2] + 3.6],
  look: [0, 2.9, STAIR.hinge[2] + 0.4],
  floor(x, z, open = 0) {
    if (onStair(x, z)) {
      if (open >= TIMING.walk) return Math.abs(x) <= STAIR.walk ? stairY(z) : null;
      if (open > 0.03) return null;
      return 0;
    }
    if (besideStair(x, z) && open > 0.03) return null;
    return 0;
  },
  blocks: [
    block([0, (LOWER.aft + LOWER.fore) / 2], [LOWER.half + 0.15, (LOWER.fore - LOWER.aft) / 2 + 0.15]),  // the lower bay, its belly a metre up
    block([0, (PODS[0].fore + PODS[4].aft) / 2], [POD.x + POD.w / 2 + 0.15, (PODS[0].fore - PODS[4].aft) / 2 + 0.15]),  // the pod rows and the slot between
    ...LEGS.map(({ foot }) => block([Math.sign(foot[0]) * 4.9, foot[2]], [1.75, 0.6])),             // each leg's truss, low enough to meet the head
    ...LEGS.map(({ foot }) => ({ at: [foot[0], foot[2]], r: 0.9, high: 1 })),                        // and its bogie
    block(GROUND.dolly.at, GROUND.dolly.half),
    block(GROUND.cart.at, GROUND.cart.half),
    ...GROUND.cones.map((at) => ({ at, r: 0.35, high: 1 })),
  ],
  via: [[-2.6, 1.7, 17.5], [-1.0, 1.7, 15.2]],
  away: 21,
  hint: 'Climb the crew stair under the nose, or press F to lower it',
};

///////////////
// Budgets
///////////////

// The hull's triangles, by the file that builds them: at most 12,000 in all (contract.md).
export const HULL_BUDGET = { hull: 5600, cargo: 4600, stair: 1800 };

// Each part of the inside and the most triangles it may add, all zones together; and the most any
// zone with the zones through its doorways may hold.
export const BUDGET = {
  stair: 25500,                                     // stair.js: the landing, the shaft's room side, the cubbies
  cab: 36000,                                       // cab.js: the flight deck
  crew: 71000,                                      // crew.js: the crew room (25,800), the lower bay (39,900) and the bulkhead on the landing (4,800)
  hold: 110000,                                      // hold.js: the spine passage (58,400), P1 (26,200), the engine bay (26,700)
  entry: 2500,                                      // what is built round the hull outside while boarding
  seen: 187000,
};
