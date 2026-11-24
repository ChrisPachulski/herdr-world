// The Tug's floor plan: the hull's measurements, the way aboard (the bow stair, the catwalk and
// the cab door), where the owner stands outside, and the six areas of the inside: the cab, the
// mess and the bunk room in the deckhouse behind it, the companionway down, the engine room under
// the aft deck and the thrust bay behind it. Every file in this folder reads its measurements from
// here and none changes them; tug.js puts the plan together. design.md beside the worktree's ship
// folder says what each part becomes; this file is the source of record for the numbers.
//
// The Tug is an original design: a forge tug, a short, deep, heavy working craft. A flat dark
// deck 10 m wide and 21.6 m long rides 5 m up on a 3 m deep hull, standing on four splayed legs.
// On the deck: the cab on the starboard bow, the deckhouse behind it, the long orange furnace tank
// along the port side, the grapple arm's turret on the port bow in front of the tank, a railed
// catwalk down the middle between them, the towing winch on the working deck aft. Three main
// engines across the stern, two ducted lift thrusters under the belly.
//
// The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z the nose, +y up, the hangar deck at y = 0. +x is port, the pilot's
// left: the tank, the grapple arm and the red lamp are on that side; the cab, the deckhouse and the
// green lamp to starboard (-x). A facing is a yaw: 0 looks toward -z (aft), PI toward +z
// (forward), PI / 2 toward -x (starboard), -PI / 2 toward +x (port).
//
// The way in, as the ship's header has it: up the stair on the bow, which climbs aft through a
// slot in the bow to the head of the catwalk, aft along the catwalk between the cab and the
// grapple turret to the cab door in the cab's inboard wall, through the door into the cab. Boarding
// makes the climb and leaves the owner on the landing square before that door (PORCH).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// Levels
///////////////

export const LEVEL = {
  deck: 5.0,                                        // the deck's top, outside: the aft working deck
  upper: 5.4,                                       // the catwalk, the cab, the deckhouse: one level, sill to sill
  lower: 2.5,                                       // the engine room and the thrust bay
  ceiling: 4.75,                                    // the underside of the deck plate: the lower rooms' ceiling
  belly: 2.0,                                       // the hull's underside
};

///////////////
// The hull
///////////////

// The hull box under the deck: its sides, the bow and the stern. The bow face is upright from the
// deck down to `knee`, then the forefoot rakes back to `forefoot` at the belly, a hauler's grille
// and a tug's pushing bow in one. The fender belt runs round the bow at deck height.
export const HULL = {
  half: 5.0,                                        // the side shell, either side
  skirt: 5.25,                                      // the side skirts and rub rails, outermost
  bow: 11.6,                                        // the bow face, at the deck
  knee: 3.3,                                        // the bow face is upright down to here
  forefoot: 10.6,                                   // where the raked forefoot meets the belly
  chamfer: 1.2,                                     // the bow's corners cut back this far, in plan
  fender: 12.1,                                     // the fender belt's front, round the bow at deck height
  stern: -10.0,                                     // the stern face
};

// The cab on the starboard bow: a glazed box one storey high, tall at its glass end. Walls `wall`
// thick; the roof falls from `fore` over the windscreen to `aft` at the back.
export const CAB = {
  x0: -5.0, x1: -2.0, z0: 7.0, z1: 10.8,
  wall: 0.15,
  roof: { fore: 8.75, aft: 8.3 },                   // the roof's top, outside
  ceiling: { fore: 8.6, aft: 8.15 },                // and its underside, inside
  sill: 6.35,                                       // the window sill all round
  head: 8.45,                                       // the windscreen's head
  rake: 0.15,                                       // how far the windscreen's head leans out past its sill
  chin: 11.2,                                       // the raked lower front: z at the floor, rising back to z1 at the sill
};

// The roof's top and underside along z.
export const cabRoof = (z) => CAB.roof.aft + ((CAB.roof.fore - CAB.roof.aft) * (z - CAB.z0)) / (CAB.z1 - CAB.z0);
export const cabCeiling = (z) => CAB.ceiling.aft + ((CAB.ceiling.fore - CAB.ceiling.aft) * (z - CAB.z0)) / (CAB.z1 - CAB.z0);

// The deckhouse behind the cab: the mess, the bunk room and the companionway down. Bulkheads
// across it at `cab` (shared with the cab), `mess` and `bunks`, each `thick` thick; its aft wall
// is at z0.
export const DECKHOUSE = { x0: -5.0, x1: -2.0, z0: -3.2, z1: 7.0, wall: 0.15, ceiling: 7.65, roof: 7.8 };
export const BULKHEAD = { cab: 7.0, mess: 2.6, bunks: -0.6, thick: 0.12 };

// The cab's windows, glazed on every side that faces the work. Each is four corners in the hull,
// lower aft (or starboard) first, going round as seen from inside. The hull glazes them from
// outside and frames them; the cab frames them from inside and marks each a window.
const front = (x, y) => [x, y, CAB.z1 + (CAB.rake * (y - CAB.sill)) / (CAB.head - CAB.sill)];
export const WINDOWS = [
  // Three panes across the windscreen, sill to head, the head leaning out.
  ...[[-4.85, -4.03], [-3.97, -3.03], [-2.97, -2.15]].map(([a, b], i) => ({ id: `front-${i}`, face: 'front', corners: [front(b, CAB.sill), front(a, CAB.sill), front(a, CAB.head), front(b, CAB.head)] })),
  // The raked lower pane on the starboard side of the chin, past the panel's end, down at the bow.
  { id: 'chin', face: 'chin', corners: [[-4.05, 5.6, 11.15], [-4.8, 5.6, 11.15], [-4.8, 6.2, 10.86], [-4.05, 6.2, 10.86]] },
  // The inboard side, toward the catwalk, the tank and the arm: two panes forward of the door.
  { id: 'inboard-0', face: 'inboard', corners: [[-2.0, CAB.sill, 8.55], [-2.0, CAB.sill, 9.5], [-2.0, 8.1, 9.5], [-2.0, 8.1, 8.55]] },
  { id: 'inboard-1', face: 'inboard', corners: [[-2.0, CAB.sill, 9.6], [-2.0, CAB.sill, 10.55], [-2.0, 8.1, 10.55], [-2.0, 8.1, 9.6]] },
  // The outboard side, over the TG-16 registration.
  { id: 'outboard-0', face: 'outboard', corners: [[-5.0, CAB.sill, 8.9], [-5.0, CAB.sill, 7.4], [-5.0, 8.1, 7.4], [-5.0, 8.1, 8.9]] },
  { id: 'outboard-1', face: 'outboard', corners: [[-5.0, CAB.sill, 10.55], [-5.0, CAB.sill, 9.0], [-5.0, 8.1, 9.0], [-5.0, 8.1, 10.55]] },
  // A strip aft over the deckhouse roof, looking down the deck to the winch and the stern.
  { id: 'aft', face: 'aft', corners: [[-2.2, 7.92, CAB.z0], [-4.8, 7.92, CAB.z0], [-4.8, 8.2, CAB.z0], [-2.2, 8.2, CAB.z0]] },
  // Overhead, on the inboard half of the roof, up at the arm's elbow.
  { id: 'roof', face: 'roof', corners: [[-2.25, cabRoof(9.2), 9.2], [-3.0, cabRoof(9.2), 9.2], [-3.0, cabRoof(10.6), 10.6], [-2.25, cabRoof(10.6), 10.6]] },
];

// The furnace tank along the port side: a cylinder with domed ends on three saddles strapped to
// the deck. Its forward dome carries the furnace mouth (FORGE); feed lines run from its aft dome
// down through the deck to the engines.
export const TANK = { x: 2.7, y: 7.6, r: 2.2, z0: -6.0, z1: 3.6, dome: 0.8, saddles: [-4.6, -1.2, 2.2] };

// The forge: the furnace mouth on the tank's forward dome, facing forward at the arm, and the
// billet the tongs hold at rest: a bar of hot steel, the ship's one hot colour.
export const FORGE = { at: [TANK.x, 7.3, TANK.z1 + TANK.dome], r: 0.62, billet: { len: 1.4, side: 0.34 } };

// The grapple arm: its turret on the port bow, the shoulder on top of it, the boom up from the
// shoulder to the elbow, the forearm down to the wrist, a wrist block of three joints, the tongs.
// Lengths in metres, poses as angles in radians: `yaw` turns the turret (0 forward, positive
// toward port), `lift` raises the boom from level, `bend` folds the forearm down from the boom's
// line, `pitch` the wrist down from the forearm's line, `grip` closes the tongs (1 shut).
// `stow` is the rest pose: folded forward over the bow, the tongs holding the billet on the claw
// rest at the bow. `reach` stretches it out ahead; `feed` swings it round aft to the furnace mouth.
export const ARM = {
  base: [3.0, LEVEL.deck, 7.6],
  turret: { r: 1.0, high: 1.3 },
  shoulder: [3.0, 6.6, 7.6],
  boom: 3.6,
  forearm: 3.8,
  wrist: 0.7,
  tongs: 1.1,
  rest: [3.0, 5.5, 12.4],                           // the claw rest on the port bow, under the tongs
  poses: {
    stow: { yaw: 0, lift: 0.96, bend: 1.69, pitch: 0.84, grip: 1 },
    reach: { yaw: 0.08, lift: 0.42, bend: 0.62, pitch: 0.95, grip: 0 },
    feed: { yaw: Math.PI, lift: 0.62, bend: 1.2, pitch: 0.42, grip: 1 },
  },
};

// The towing winch on the working deck aft: drum athwartships between two flanges; the tow line
// runs aft over the deck to the fairlead on the stern and the tow hook.
export const WINCH = { x0: -4.4, x1: -1.2, z0: -6.1, z1: -4.5, axis: [-2.8, 6.0, -5.3], drum: 0.55, flange: 0.85 };
export const FAIRLEAD = { at: [-2.8, LEVEL.deck, -9.6], half: [0.6, 0.3] };
export const BOLLARDS = [[-4.3, -8.4], [4.3, -8.4], [-4.3, -3.9]];

// The main engines across the stern: [x, y, z of the thrust frame's face, bell exit radius, bell
// length]. Their lips stand at z - length. Two manoeuvring pods on the stern corners of the deck
// and four thruster quads at the deck's corners.
export const BELLS = [[-3.0, 3.5, HULL.stern, 0.9, 1.9], [0, 3.5, HULL.stern, 0.9, 1.9], [3.0, 3.5, HULL.stern, 0.9, 1.9]];
export const PODS = [[4.25, 5.65, -9.0], [-4.25, 5.65, -9.0]];   // [x, y, z of the front]; each 2.2 m long, r 0.5
export const QUADS = [[5.15, 4.5, 10.2], [-5.15, 4.5, 10.2], [5.15, 4.5, -9.4], [-5.15, 4.5, -9.4]];

// The two ducted lift thrusters in the belly, [x, z], and their ducts' radius.
export const LIFT = { at: [[2.4, -0.6], [-2.4, -0.6]], r: 1.0 };

// The landing legs: each a splayed main strut from its hard point on the side skirt to a dish
// foot, with two braces and a shock cylinder; it folds up into its well at the hard point.
export const LEGS = [
  { hard: [4.95, 3.3, 7.6], foot: [6.8, 0, 9.2] },
  { hard: [-4.95, 3.3, 7.6], foot: [-6.8, 0, 9.2] },
  { hard: [4.95, 3.3, -6.6], foot: [6.8, 0, -8.2] },
  { hard: [-4.95, 3.3, -6.6], foot: [-6.8, 0, -8.2] },
];
export const PAD = 0.7;                             // a dish foot's radius

// Nothing the hull builds may stand in these, outside: the catwalk's clear height and the
// stairwell's, so the eye walks up and along them under open sky.
export const CLEAR = { catwalk: 7.3, stairwell: true };

///////////////
// The way in
///////////////

// The bow stair: a steep stair with open treads and rails both sides, climbing aft from its foot
// on the hangar deck in front of the bow through a slot in the bow (the stairwell) to the head of
// the catwalk. Its lowest flight, below `drop`, folds up into the bow as the ship lifts.
export const STAIR = { x0: -1.3, x1: -0.2, foot: 13.5, head: 9.0, rise: 0.3, going: 0.25, risers: 18, drop: 2.0 };
// The tread's height at z: 0 at the foot, LEVEL.upper at the head.
export const stairY = (z) => (LEVEL.upper * Math.min(STAIR.risers, Math.max(0, Math.floor((STAIR.foot - z) / STAIR.going + 1e-9)))) / STAIR.risers;
// The slot through the bow the stair climbs in, open to the sky.
export const STAIRWELL = { x0: STAIR.x0, x1: STAIR.x1, z0: STAIR.head, z1: HULL.fender };
// The underside of the stair's lining at z: the hull is cut away above this line inside the
// stairwell (x0 - 0.12 to x1 + 0.12, z0 to z1), so the slot is open to the sky over the stair.
export const soffit = (z) => ((STAIR.foot - z) * STAIR.rise) / STAIR.going - 0.5;

// The catwalk: a raised grated walkway down the middle of the deck, between the cab and deckhouse
// to starboard and the grapple turret and the tank to port, from the stair's head aft to a step
// down onto the working deck. The cab door opens off it.
export const CATWALK = { x0: CAB.x1, x1: -0.2, z0: DECKHOUSE.z0, z1: STAIR.head, y: LEVEL.upper };
// The landing at the cab door: the catwalk widened to port, so a person can stand back from the
// door clear of its swing, and railed round.
export const LANDING = { x0: CATWALK.x1, x1: 0.28, z0: 7.2, z1: STAIR.head };
export const STEP = { z0: DECKHOUSE.z0 - 0.25, z1: DECKHOUSE.z0, y: 5.2 };   // the step down at its aft end

// The cab door in the cab's inboard wall: hinged on its aft edge, it swings out and round aft to
// lie back along the deckhouse wall. `hinge` is its axis, `swing` how far it turns open.
export const DOOR = { x: CAB.x1, z0: 7.4, z1: 8.3, sill: LEVEL.upper, head: 7.45, hinge: [CAB.x1 + 0.14, 7.32], swing: (172 * Math.PI) / 180, leaf: 0.09 };

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the leaf swings
// briskly over `swing`, so it is out of the way before the owner reaches it; while it has not yet
// swung `clear` the feet keep out of its sweep (`sweep`, the x they stop at); they may pass once
// the doors are `pass` open.
export const TIMING = { swing: [0, 0.3], clear: 0.28, sweep: -0.72, pass: 0.6 };

// The doorway, in the cab's inboard wall, facing port onto the catwalk. `hollow` is the cab
// behind it, inside the cab's shell.
export const THRESHOLD = {
  ship: [DOOR.x, LEVEL.upper, (DOOR.z0 + DOOR.z1) / 2],
  room: [DOOR.x, LEVEL.upper, (DOOR.z0 + DOOR.z1) / 2],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: (DOOR.z1 - DOOR.z0) / 2,
  high: DOOR.head - DOOR.sill,
  hollow: { wide: 1.5, high: 2.6, deep: 2.75 },
  shut: 2.0,                                        // the door swings shut behind the owner this far into the cab or off along the catwalk
};

///////////////
// The inside
///////////////

// The helm seat on its pedestal behind the panel, the eye level with the sill and a little above
// it, looking out over the bow at the arm's tongs. `stand` is where getting up puts the owner.
export const HELM = { at: [-3.5, LEVEL.upper, 9.55], eye: [-3.5, 6.62, 9.55], look: [-3.5, 5.9, 29.5], stand: [-3.0, LEVEL.upper, 8.7] };

// A seat blocked round the gap where its seated eye is, so the eye is over the floor though the
// feet cannot walk into the seat: its back, the front of its cushion and its sides.
export const seatBlocks = ([x, , z]) => [
  { kind: 'rect', at: [x, z - 0.34], half: [0.34, 0.16] },
  { kind: 'rect', at: [x, z + 0.24], half: [0.32, 0.14] },
  { kind: 'rect', at: [x - 0.27, z], half: [0.07, 0.18] },
  { kind: 'rect', at: [x + 0.27, z], half: [0.07, 0.18] },
];

// The sessions screen on the panel, which the room's monitor is.
export const STATUS = [-3.5, 6.15, 10.35];

// The arm camera that feeds the cab's docking display: on the boom's elbow looking ahead over the
// bow; in orbit down past the hull to the planet.
export const SCREEN = {
  at: [3.0, 10.0, 9.7],
  look: [1.5, 6.5, 40],
  fov: 55,
  orbit: { at: [3.0, 10.0, 9.7], look: [6, -30, 40], fov: 60 },
};

// Floor rectangles: [x0, x1, z0, z1] to { kind: 'rect', at, half }.
const rect = (x0, x1, z0, z1, y, more = {}) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2], y, ...more });
const REACH = 0.25;                                                           // floors keep an eye's reach from the walls
const IN = { x0: CAB.x0 + CAB.wall + REACH, x1: CAB.x1 - CAB.wall - REACH };  // -4.6 to -2.4, cab and deckhouse alike
const DOORX = -2.85;                                                          // the deckhouse's doorways, all on the inboard side
const DOORHALF = 0.3;                                                         // half the strip the feet cross a doorway on

// The cab: the helm seat, the panel under the windscreen, the grapple station at the inboard
// side, lockers and the switchboard at the back; the door on the inboard side aft, the doorway to
// the mess in the back wall.
export const CAB_AREA = {
  id: 'cab',
  name: 'Cab',
  zone: 'cab',
  budget: 24000,
  lights: 3,
  spawn: { at: [-3.0, LEVEL.upper, 8.2], facing: Math.PI },
  shapes: [
    rect(IN.x0, IN.x1, BULKHEAD.cab + BULKHEAD.thick / 2 + REACH, CAB.z1 - CAB.wall - REACH, LEVEL.upper),
    rect(IN.x1 - 0.1, DOOR.x + 0.1, THRESHOLD.ship[2] - DOORHALF, THRESHOLD.ship[2] + DOORHALF, LEVEL.upper, { door: true }),   // across the sill while the door is open
  ],
  blocks: [
    ...seatBlocks(HELM.at),
    { kind: 'rect', at: [-4.53, 8.15], half: [0.08, 0.85] },             // the low fittings along the outboard wall
    { kind: 'rect', at: [-3.45, 9.9], half: [1.0, 0.12] },               // the foot of the desk
    { kind: 'rect', at: [-3.45, 10.25], half: [1.0, 0.18] },             // the panel under the windscreen
    { kind: 'rect', at: [-2.5, 9.75], half: [0.12, 0.65] },              // the grapple station along the inboard wall
  ],
  anchors: {
    helm: { at: HELM.at, facing: Math.PI },
    door: { at: [-2.6, LEVEL.upper, THRESHOLD.ship[2]], facing: -Math.PI / 2 },
    grapple: { at: [-2.85, LEVEL.upper, 9.75], facing: -Math.PI / 2 },
    back: { at: [-3.5, LEVEL.upper, 7.6], facing: 0 },
  },
};

// The mess: a pedestal table in the middle, lockers all round, a round window outboard.
export const MESS = {
  id: 'mess',
  name: 'Mess',
  zone: 'mess',
  budget: 10000,
  lights: 2,
  spawn: { at: [-2.85, LEVEL.upper, 6.3], facing: 0 },
  shapes: [
    rect(IN.x0, IN.x1, BULKHEAD.mess + BULKHEAD.thick / 2 + REACH, BULKHEAD.cab - BULKHEAD.thick / 2 - REACH, LEVEL.upper),
    rect(DOORX - DOORHALF, DOORX + DOORHALF, BULKHEAD.cab - 0.5, BULKHEAD.cab + 0.5, LEVEL.upper),   // through the doorway to the cab
  ],
  blocks: [
    { at: [-3.6, 4.75], r: 0.62 },                                         // the pedestal table
    { kind: 'rect', at: [-4.0, 4.56], half: [0.6, 0.85] },                 // and the bench round its outboard side
    { kind: 'rect', at: [-3.77, 5.62], half: [0.09, 0.2] },                // the stool, round the gap its seated eye is over
    { kind: 'rect', at: [-3.43, 5.62], half: [0.09, 0.2] },
    { kind: 'rect', at: [-3.6, 5.45], half: [0.1, 0.09] },
    { kind: 'rect', at: [-3.6, 5.79], half: [0.1, 0.09] },
  ],
  anchors: {
    table: { at: [-3.6, LEVEL.upper, 5.6], facing: 0 },
    window: { at: [-4.3, LEVEL.upper, 4.75], facing: Math.PI / 2 },
  },
};

// The bunk room: two bunks one over the other along the outboard wall, a fold-down table at
// their foot, the walkway inboard.
export const BUNKS = {
  id: 'bunks',
  name: 'Bunks',
  zone: 'bunks',
  budget: 8000,
  lights: 2,
  spawn: { at: [-2.85, LEVEL.upper, 1.9], facing: 0 },
  shapes: [
    rect(IN.x0, IN.x1, BULKHEAD.bunks + BULKHEAD.thick / 2 + REACH, BULKHEAD.mess - BULKHEAD.thick / 2 - REACH, LEVEL.upper),
    rect(DOORX - DOORHALF, DOORX + DOORHALF, BULKHEAD.mess - 0.5, BULKHEAD.mess + 0.5, LEVEL.upper),   // through the doorway to the mess
  ],
  blocks: [
    { kind: 'rect', at: [-4.35, 0.95], half: [0.5, 1.12] },               // the bunks, out to the guard rails
  ],
  anchors: {
    bunks: { at: [-3.3, LEVEL.upper, 0.95], facing: Math.PI / 2 },
  },
};

// The companionway: a landing aft of the bunk room with the suit locker outboard, and a steep
// stair down aft through the deck to the engine room. The stair's head is level with the landing.
export const LADDER = { x0: -3.25, x1: -2.45, top: -1.25, foot: -4.45, rise: 0.29, going: 0.32, risers: 10 };
// The hatch in the working deck over the companionway's foot, aft of the deckhouse wall, so the
// head clears the deck plate going down; a coaming round it on the deck.
export const HATCH = { x0: LADDER.x0 - 0.1, x1: LADDER.x1 + 0.1, z0: -3.9, z1: DECKHOUSE.z0 };
// The companionway tread's height at z: LEVEL.upper at its head, LEVEL.lower at its foot.
export const ladderY = (z) => LEVEL.lower + ((LEVEL.upper - LEVEL.lower) * Math.min(LADDER.risers, Math.max(0, Math.floor((z - LADDER.foot) / LADDER.going + 1e-9)))) / LADDER.risers;
export const STAIRHEAD = {
  id: 'stair',
  name: 'Companionway',
  zone: 'bunks',
  budget: 3000,
  lights: 1,
  spawn: { at: [-3.9, LEVEL.upper, -1.4], facing: Math.PI / 2 },
  shapes: [
    rect(IN.x0, LADDER.x0 - 0.2, DECKHOUSE.z0 + DECKHOUSE.wall + REACH, BULKHEAD.bunks - BULKHEAD.thick / 2 - REACH, LEVEL.upper),  // the landing beside the stair
    rect(LADDER.x0 - 0.2, IN.x1, LADDER.top, BULKHEAD.bunks - BULKHEAD.thick / 2 - REACH, LEVEL.upper),                             // across the stair's head
    rect(DOORX - DOORHALF, DOORX + DOORHALF, BULKHEAD.bunks - 0.5, BULKHEAD.bunks + 0.5, LEVEL.upper),                              // through the doorway to the bunks
    { ...rect(LADDER.x0, LADDER.x1, LADDER.foot - 0.1, LADDER.top), floor: (x, z) => ladderY(z) },                                  // the stair
  ],
  blocks: [],
  anchors: {
    head: { at: [-2.85, LEVEL.upper, -0.95], facing: 0 },
    locker: { at: [-4.1, LEVEL.upper, -2.2], facing: Math.PI / 2 },
  },
};

// The engine room under the working deck: the machine down the port side, the walkway beside it,
// the switchboard on the starboard wall, trunking along the deckhead.
export const ENGINES = {
  id: 'engines',
  name: 'Engine room',
  zone: 'engines',
  budget: 16000,
  lights: 3,
  spawn: { at: [-2.0, LEVEL.lower, -5.0], facing: 0 },
  shapes: [
    rect(-HULL.half + 0.6, HULL.half - 0.6, -8.0 + REACH, DECKHOUSE.z0 - REACH, LEVEL.lower, { holes: [rect(LADDER.x0, LADDER.x1, LADDER.foot + LADDER.going, DECKHOUSE.z0)] }),   // less the space under the companionway
  ],
  blocks: [
    { kind: 'rect', at: [2.2, -5.55], half: [2.1, 2.05] },                  // the machine and the gear standing off it
    { kind: 'rect', at: [-3.3, -3.85], half: [0.04, 0.65] },              // the companionway's port stringer
    { kind: 'rect', at: [-2.4, -3.85], half: [0.04, 0.65] },              // and its starboard one
  ],
  anchors: {
    machine: { at: [0.3, LEVEL.lower, -5.6], facing: -Math.PI / 2 },
    switchboard: { at: [-3.8, LEVEL.lower, -5.6], facing: Math.PI / 2 },
  },
};

// The thrust bay behind the engine room, between the three engines' mounts: the feed lines, the
// mount rings in the aft bulkhead and a chequer-plate walk panel.
export const THRUST = {
  id: 'thrust',
  name: 'Thrust bay',
  zone: 'engines',
  budget: 6000,
  lights: 1,
  spawn: { at: [0, LEVEL.lower, -8.6], facing: 0 },
  shapes: [
    rect(-HULL.half + 0.6, HULL.half - 0.6, HULL.stern + 0.15 + REACH, -8.0 - REACH, LEVEL.lower),
    rect(-1.0, 1.0, -8.5, -7.5, LEVEL.lower),                              // through the doorway from the engine room
  ],
  blocks: [
    { kind: 'rect', at: [0, -9.55], half: [4.4, 0.25] },                   // the mount rings and blankets along the aft bulkhead
    { kind: 'rect', at: [0, -9.15], half: [0.9, 0.35] },                   // the manifold and its drain boxes on the floor
  ],
  anchors: {
    mounts: { at: [0, LEVEL.lower, -9.3], facing: 0 },
  },
};

export const AREAS = [CAB_AREA, MESS, BUNKS, STAIRHEAD, ENGINES, THRUST];

export const DOORWAYS = [
  { id: 'cab-mess', between: ['cab', 'mess'], at: [DOORX, LEVEL.upper, BULKHEAD.cab], span: [0.8, 2.0], facing: 0 },
  { id: 'mess-bunks', between: ['mess', 'bunks'], at: [DOORX, LEVEL.upper, BULKHEAD.mess], span: [0.8, 2.0], facing: 0 },
  { id: 'bunks-stair', between: ['bunks', 'stair'], at: [DOORX, LEVEL.upper, BULKHEAD.bunks], span: [0.8, 2.0], facing: 0 },
  { id: 'stair-engines', between: ['stair', 'engines'], at: [(LADDER.x0 + LADDER.x1) / 2, LEVEL.lower, LADDER.foot + 0.2], span: [0.8, 2.25], facing: 0 },
  { id: 'engines-thrust', between: ['engines', 'thrust'], at: [0, LEVEL.lower, -8.0], span: [2.4, 2.1], facing: 0 },
];

///////////////
// Outside
///////////////

const within = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
const onStair = (x, z) => within(x, z, STAIR.x0, STAIR.x1, STAIR.head, STAIR.foot + 0.3);
const OFF = 0.3;                                                              // the eye keeps this far off the cab's and the deckhouse's walls, so it never looks into them
const atDoor = (z) => Math.abs(z - THRESHOLD.ship[2]) <= DOORHALF;            // in the band the door is walked up to on
const onCatwalk = (x, z) => within(x, z, CATWALK.x0 + (atDoor(z) ? 0 : OFF), CATWALK.x1, CATWALK.z0, CATWALK.z1);
const onLanding = (x, z) => within(x, z, LANDING.x0, LANDING.x1 - 0.18, LANDING.z0 + 0.15, LANDING.z1);
const onStep = (x, z) => within(x, z, CATWALK.x0 + OFF, CATWALK.x1, STEP.z0, STEP.z1 - 1e-6);
const inSweep = (x, z) => within(x, z, CATWALK.x0, TIMING.sweep, DOOR.z0 - 0.2, DOOR.z1 + 0.15);
const inDoor = (x, z) => within(x, z, DOOR.x - 0.6, DOOR.x - 1e-6, THRESHOLD.ship[2] - DOORHALF, THRESHOLD.ship[2] + DOORHALF);
// The ground either side of the stair's foot, under its rails and kick plates: no floor.
const apron = (x, z) => within(x, z, STAIR.x0 - 0.9, STAIR.x1 + 0.9, HULL.fender, STAIR.foot + 0.1);
// The working deck aft, less what stands on it: the tank's aft end and its saddle, the winch, the
// fairlead, the bollards and the manoeuvring pods.
const onDeck = (x, z) => {
  if (!within(x, z, -HULL.half + 0.25, HULL.half - 0.25, HULL.stern + 0.25, DECKHOUSE.z0)) return false;
  if (x < CATWALK.x0 + OFF && z > DECKHOUSE.z0 - OFF) return false;
  if (x > TANK.x - TANK.r - 0.25 && z > TANK.z0 - TANK.dome - 0.3) return false;
  if (within(x, z, HATCH.x0 - 0.15, HATCH.x1 + 0.15, HATCH.z0 - 0.15, HATCH.z1)) return false;
  if (within(x, z, WINCH.x0 - 0.2, WINCH.x1 + 0.2, WINCH.z0 - 0.2, WINCH.z1 + 0.2)) return false;
  if (within(x, z, FAIRLEAD.at[0] - FAIRLEAD.half[0] - 0.15, FAIRLEAD.at[0] + FAIRLEAD.half[0] + 0.15, FAIRLEAD.at[2] - FAIRLEAD.half[1] - 0.4, FAIRLEAD.at[2] + FAIRLEAD.half[1] + 0.15)) return false;
  if (BOLLARDS.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 0.45)) return false;
  if (PODS.some(([px, , pz]) => Math.abs(x - px) < 0.7 && z < pz + 0.3)) return false;
  return true;
};
// The hull's footprint on the hangar deck, bells and fender included: no floor under it.
const underHull = (x, z) => within(x, z, -HULL.skirt - 0.15, HULL.skirt + 0.15, HULL.stern - 2.3, HULL.fender + 0.05);

// Boarding takes the owner aboard in one move: round to the bow, up the stair, across the landing
// and on through the cab door, which swings open ahead of them (`through`), so they arrive standing
// in the cab just inside it. Nothing is asked, no key is named and nothing waits. The glide climbs
// the stair's line at eye height (`via`), looking along its way. Getting out with Esc, from the
// rooms or from up here, sets the owner down at `exit` on the hangar deck off the port bow, inside
// the ship's own berth and facing the cab (`exitLook`), never through the deck under their feet.
// Where the grapple fixture stands on the hangar deck, [x, z]: under the billet in the arm's reach pose.
export const FIXTURE = [3.44, 13.15];
const climbing = (z) => [(STAIR.x0 + STAIR.x1) / 2, 1.7 + Math.min(LEVEL.upper, ((STAIR.foot - z) * STAIR.rise) / STAIR.going), z];
export const PORCH = {
  stand: [0, LEVEL.upper + 1.7, THRESHOLD.ship[2]],
  look: [-3.7, 7.0, 9.7],                           // through the door at the helm and the windscreen
  through: { at: [DOOR.x + 0.12, LEVEL.upper + 1.7, THRESHOLD.ship[2]], into: [DOOR.x - 0.45, LEVEL.upper, THRESHOLD.ship[2]], facing: Math.atan2(DOOR.x + 0.12 + 3.7, THRESHOLD.ship[2] - 9.7) },
  exit: [1.4, 1.7, 14.3],
  exitLook: [-0.6, 2.6, 0],
  floor(x, z, open = 0) {
    if (onStair(x, z)) return stairY(z);
    if (inDoor(x, z)) return open >= TIMING.pass ? LEVEL.upper : null;
    if (open > 0 && open < TIMING.clear && inSweep(x, z)) return null;
    if (onCatwalk(x, z) || onLanding(x, z)) return CATWALK.y;
    if (onStep(x, z)) return STEP.y;
    if (onDeck(x, z)) return LEVEL.deck;
    if (underHull(x, z) || apron(x, z)) return null;
    return 0;
  },
  // The legs splay out past the hull's footprint: their feet and each strut up past eye height;
  // and the grapple fixture's stand on the deck off the port bow (grapple.js fixture()).
  blocks: [
    ...LEGS.flatMap(({ hard, foot }) => [
      { at: [foot[0], foot[2]], r: PAD + 0.2, high: 1 },
      { at: [(foot[0] * 2 + hard[0]) / 3, (foot[2] * 2 + hard[2]) / 3], r: 0.45, high: 1 },
      { at: [(foot[0] + hard[0]) / 2, (foot[2] + hard[2]) / 2], r: 0.4, high: 1 },
    ]),
    { kind: 'rect', at: FIXTURE, half: [0.8, 0.8], high: 1 },
  ],
  via: [[(STAIR.x0 + STAIR.x1) / 2, 1.7, 16.8], [(STAIR.x0 + STAIR.x1) / 2, 1.7, 14.4], climbing(12.3), climbing(10.6), climbing(STAIR.head)],
  away: 24,
  hint: 'Aboard the Tug',
};

///////////////
// Budgets
///////////////

// Each file that builds the inside and the most triangles it may add, all zones together; what
// cockpit() may add round the hull outside; and the most any zone with the zones through its
// doorways may hold.
export const BUDGET = {
  boarding: 1500,                                   // boarding.js: the cab door's inner leaf and frame
  cab: 22500,                                       // cab.js: the cab (24,000 with the door)
  quarters: 21000,                                  // quarters.js: the mess (10,000), the bunks (8,000) and the companionway (3,000)
  engines: 22000,                                   // engines.js: the engine room (16,000) and the thrust bay (6,000)
  entry: 1500,
  seen: 50000,
};

// What each file may add to the hull, outside; check.mjs holds the whole to 12,000.
export const HULL_BUDGET = {
  hull: 5900,                                       // hull.js: deck, hull, bow, belly, legs, cab and deckhouse shells, tank, rails, lamps, markings
  engines: 2000,                                    // engines.js: the main engines, the pods and quads, the lift thrusters, their fire
  grapple: 2600,                                    // grapple.js: turret, arm, tongs, billet, furnace mouth, winch and tow gear, the fixture on the deck
  boarding: 1500,                                   // boarding.js: the bow stair, the catwalk, the cab door
};
