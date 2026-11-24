// The Ranger's floor plan: the hull's measurements, the side hatch and its ladder, where the owner
// stands outside, and the three areas of the inside: the cockpit, the crew cabin behind it and the
// rear airlock. Every file in this folder reads its measurements from here and none changes them;
// ranger.js puts the plan together.
//
// The hull is the faceted lifting body main has: about 25 m nose to nozzle lips, 14.5 m span, a
// flat black belly 1.2 m off the deck and a white quilted top 4.4 m up. The rooms are in the
// hull's own coordinates: scale 1, turn 0, so a point of the hull is the same point of the room.
// Metres, +z the nose, +y up, the deck at y = 0. +x is port, the pilot's left: the commander's
// seat, the side hatch and the red light are on that side. A facing is a yaw: 0 looks toward -z
// (aft), PI toward +z (forward), PI / 2 toward -x (starboard).
//
// The way in: the side hatch on the port side facet behind the rear seats. It cracks, swings out
// and forward on its fore hinge, and a short ladder swings down from its sill and telescopes to
// the deck. The owner climbs it, steps across the sill into the hatch well and is in the cabin.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// The hull
///////////////

// The hull's cross-sections, nose to tail: [z, top half-width, top y, shoulder half-width,
// shoulder y, chine half-width, chine y, belly half-width, belly y]. The flat top, a sloping
// shoulder, a steep side down to a sharp chine, an undercut to the flat black belly. The
// window band is the steep rise from the nose deck to the cabin roof.
export const SECTIONS = [
  [13.4, 0.5, 2.12, 0.85, 2.04, 1.1, 1.92, 0.85, 1.82],
  [12.6, 0.85, 2.6, 1.3, 2.45, 1.65, 1.86, 1.3, 1.56],
  [11.6, 1.1, 2.95, 1.6, 2.75, 1.95, 1.8, 1.6, 1.36],
  [10.45, 1.35, 3.85, 2.0, 3.35, 2.45, 1.8, 2.1, 1.26],
  [9.3, 1.4, 4.3, 2.3, 3.6, 2.85, 1.8, 2.5, 1.2],
  [4.0, 1.4, 4.4, 2.8, 3.7, 3.6, 1.8, 3.2, 1.2],
  [-4.0, 1.6, 4.4, 3.8, 3.7, 5.0, 1.8, 4.6, 1.2],
  [-10.2, 1.6, 4.3, 3.9, 3.65, 5.2, 1.85, 4.8, 1.25],
  [-10.8, 1.5, 4.1, 3.75, 3.5, 5.05, 1.9, 4.65, 1.4],
];

// The hull's section at z, read off SECTIONS.
export function sec(z) {
  const last = SECTIONS.length - 1;
  if (z >= SECTIONS[0][0]) return SECTIONS[0].slice();
  if (z <= SECTIONS[last][0]) return SECTIONS[last].slice();
  let i = 0;
  while (z < SECTIONS[i + 1][0]) i += 1;
  const [a, b] = [SECTIONS[i], SECTIONS[i + 1]];
  const k = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, j) => v + (b[j] - v) * k);
}

// The short wings aft, top view [x, z] of the +x wing; the -x wing mirrors it. The black
// underside reaches a little further forward and out, so its edge shows as a dark leading edge.
export const WING_TOP = [[3.5, 1.0], [4.7, -1.8], [7.15, -7.5], [7.15, -9.85], [3.5, -10.1]];
export const WING_LOW = [[3.5, 1.2], [4.78, -1.72], [7.25, -7.42], [7.25, -9.9], [3.5, -10.15]];
export const WING = { top: 1.98, low: 1.86, tip: 7.15, droop: 0.38 };   // their upper faces, the tip hinge's x, and its droop

export const TILE = 2.4;                            // metres of hull one sheet of tile or quilt texture covers
export const GLASS = [11.6, 10.45];                 // the window band runs between these two sections

// The side hatch on the +x side facet, behind the rear seats: its fore and aft edges along z.
// Its sill is the chine; its top runs `over` metres past the shoulder crease onto the roof facet,
// so the door is bent along the crease as an aircraft door follows its fuselage. It hangs on its
// fore edge and swings out and forward through `swing` radians.
export const HATCH = { fore: 6.93, aft: 5.97, over: 0.12, swing: (105 * Math.PI) / 180 };

// The landing gear: four short struts tucked close under the belly, two forward under the
// cockpit and two main aft (est.), [x, z] on the deck.
export const GEAR = [[1.25, 9.6], [-1.25, 9.6], [2.8, -5.0], [-2.8, -5.0]];

// The landing jets on the belly, [x, z]: two forward of the main gear, two ahead of the body flap.
export const JETS = [[2.0, -2.8], [-2.0, -2.8], [2.2, -9.4], [-2.2, -9.4]];

// The engine block: the two main bells and the two smaller ones, [x, y, z of the lip, lip radius].
export const BELLS = [[1.3, 2.75, -11.99, 0.72], [-1.3, 2.75, -11.99, 0.72], [2.85, 2.95, -11.55, 0.37], [-2.85, 2.95, -11.55, 0.37]];

// The docking collar on the back, by which the Endurance holds the Ranger, over the airlock.
export const COLLAR = { z: 1.0, r: 0.78, y: 4.55 };

///////////////
// The way in
///////////////

export const FLOOR = 1.8;                           // the cabin floor everywhere inside: level with the chine and the hatch's sill

// The boarding ladder: its band along z, x of its head (the sill) and of its foot on the deck,
// and its risers from the deck to the sill. A steep ship's ladder of about 61 degrees.
export const LADDER = { z0: 6.15, z1: 6.75, head: 3.25, foot: 4.25, risers: 5 };
LADDER.rise = FLOOR / LADDER.risers;                               // 0.36
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;        // 0.2
// The tread's height at x along the ladder: 0 at its foot, FLOOR at its head.
export const ladderY = (x) => Math.min(FLOOR, Math.max(0, Math.floor((LADDER.foot - x) / LADDER.tread + 1e-9) * LADDER.rise));

// The sill strip: from the sill across the hatch well to a step past the doorway inside, kept an
// eye's reach (the camera's near plane and a little more) inside the hatch's jambs.
export const SILL = { x0: 2.25, x1: LADDER.head, z0: 6.16, z1: 6.74 };

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the hatch
// cracks with a puff from its seal, swings out and forward, the ladder swings down from the sill,
// and its lower half telescopes to the deck. The ladder and the sill are walkable from `walk`.
export const TIMING = {
  crack: [0, 0.22],
  swing: [0.16, 0.6],
  ladder: [0.44, 0.78],
  reach: [0.72, 0.95],
  walk: 0.72,
};

// The doorway is set inboard of the hatch's top edge, on the hatch well's inner side, facing
// port down the ladder. `hollow` is the well behind it, inside the hull.
export const THRESHOLD = {
  ship: [2.35, FLOOR, 6.45],
  room: [2.35, FLOOR, 6.45],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.46,
  high: 1.95,
  hollow: { wide: 0.92, high: 1.95, deep: 0.9 },
};

///////////////
// The inside
///////////////

// The seats, Cooper's the helm. Each eye looks well ahead through the window band.
export const HELM = { eye: [0.575, 3.3, 9.0], look: [0.575, 2.8, 29.0] };
export const SEATS = {
  cooper: { at: [0.575, FLOOR, 9.0], eye: HELM.eye, look: HELM.look, stand: [1.0, FLOOR, 8.45] },
  brand: { at: [-0.575, FLOOR, 9.0], eye: [-0.575, 3.3, 9.0], look: [-0.575, 2.8, 29.0], stand: [-1.0, FLOOR, 8.45] },
  doyle: { at: [0.575, FLOOR, 7.6], eye: [0.575, 3.25, 7.6], look: [0.4, 3.0, 27.6], stand: [0, FLOOR, 7.0] },
  romilly: { at: [-0.575, FLOOR, 7.6], eye: [-0.575, 3.25, 7.6], look: [-0.4, 3.0, 27.6], stand: [0, FLOOR, 7.0] },
};

// A seat blocked round a gap where its seated eye is, so the eye is over the floor though the
// feet cannot walk into the seat: its back, the front of its cushion and its sides. The back and
// the headrest stand under a standing eye, so the feet come right up to them and the aisle
// between two seats is half a metre wide.
export const seatBlocks = ([x, , z]) => [
  { kind: 'rect', at: [x, z - 0.32], half: [0.33, 0.16] },    // the back and headrest
  { kind: 'rect', at: [x, z + 0.215], half: [0.32, 0.155] },  // the cushion's front
  { kind: 'rect', at: [x - 0.25, z], half: [0.07, 0.15] },    // and its sides
  { kind: 'rect', at: [x + 0.25, z], half: [0.07, 0.15] },
];

// The sessions screen on the co-pilot's side of the main panel, which the room's monitor is.
export const STATUS = [-0.95, 2.92, 10.15];

// The hull camera that feeds the centre screen: on the port shoulder looking forward along the
// hull, the white side and the window band sweeping to the nose; in orbit it looks down past the
// hull to the planet.
export const SCREEN = {
  at: [3.25, 3.95, -1.0],
  look: [1.8, 3.1, 40],
  fov: 55,
  orbit: { at: [3.25, 3.95, -1.0], look: [6, -30, 40], fov: 60 },
};

// The cockpit: the two front seats, the pedestal between them, the side consoles, an aisle
// across behind the seats and one outboard of each.
export const COCKPIT = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cabin',
  budget: 24000,
  lights: 2,
  spawn: { at: [1.0, FLOOR, 8.45], facing: Math.PI },
  shapes: [
    { kind: 'rect', at: [0, 9.1], half: [1.3, 0.9], y: FLOOR },
  ],
  blocks: [
    { kind: 'rect', at: [0.575, 9.0], half: [0.32, 0.36] },              // Cooper's seat
    { kind: 'rect', at: [-0.575, 9.0], half: [0.32, 0.36] },             // Brand's seat
    { kind: 'rect', at: [0, 9.6], half: [0.25, 0.48] },                  // the pedestal
    { kind: 'rect', at: [1.4, 9.35], half: [0.2, 0.6] },                 // the side consoles
    { kind: 'rect', at: [-1.4, 9.35], half: [0.2, 0.6] },
  ],
  anchors: {
    cooper: { at: SEATS.cooper.at, facing: Math.PI },
    brand: { at: SEATS.brand.at, facing: Math.PI },
    panel: { at: [0, FLOOR, 9.9], facing: Math.PI },
  },
};

// The crew cabin behind the cockpit, one compartment with it, and the hatch well to port.
export const CABIN = {
  id: 'cabin',
  name: 'Crew cabin',
  zone: 'cabin',
  budget: 16000,
  lights: 2,
  spawn: { at: [1.9, FLOOR, 6.45], facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [0, 6.9], half: [1.45, 1.3], y: FLOOR },
    { kind: 'rect', at: [1.825, 6.45], half: [0.375, 0.29], y: FLOOR },              // the hatch well, clear of its jambs and of the shut hatch's liner
    { kind: 'rect', at: [2.325, 6.45], half: [0.125, 0.29], y: FLOOR, door: true },  // and on a step past the doorway while the hatch is open
  ],
  blocks: [
    { kind: 'rect', at: [0.575, 7.6], half: [0.32, 0.36] },              // Doyle's seat
    { kind: 'rect', at: [-0.575, 7.6], half: [0.32, 0.36] },             // Romilly's seat
    { kind: 'rect', at: [-1.15, 6.08], half: [0.3, 0.32] },              // TARS, clamped to the floor
    { kind: 'rect', at: [0.87, 5.765], half: [0.58, 0.165] },            // the lockers either side of the airlock door, an eye's reach
    { kind: 'rect', at: [-0.85, 5.765], half: [0.6, 0.165] },            // from its jambs and the parked door's edge to starboard
    { at: [1.45, 5.95], r: 0.17 },                                       // the inner ends of the hatch well's walls
    { at: [1.45, 6.95], r: 0.17 },
  ],
  anchors: {
    hatch: { at: [2.2, FLOOR, 6.45], facing: -Math.PI / 2 },
    tars: { at: [-1.15, FLOOR, 6.0], facing: -Math.PI / 2 },
    doyle: { at: SEATS.doyle.at, facing: Math.PI },
    romilly: { at: SEATS.romilly.at, facing: Math.PI },
  },
};

// The rear airlock behind the cabin's aft bulkhead: suit lockers, the floor hatch and the
// docking trunk up to the collar.
export const AIRLOCK = {
  id: 'airlock',
  name: 'Rear airlock',
  zone: 'airlock',
  budget: 8000,
  lights: 1,
  spawn: { at: [0, FLOOR, 4.9], facing: 0 },
  shapes: [
    { kind: 'rect', at: [0, 3.075], half: [0.75, 2.525], y: FLOOR },
  ],
  blocks: [
    { kind: 'rect', at: [0.675, 4.49], half: [0.085, 1.11] },            // the suit lockers' fronts
    { kind: 'rect', at: [-0.675, 4.49], half: [0.085, 1.11] },
    { kind: 'rect', at: [0.52, 5.425], half: [0.23, 0.175] },            // the bulkhead either side of the door, an eye's reach
    { kind: 'rect', at: [-0.5, 5.425], half: [0.25, 0.175] },            // from its face and the parked door's edge to starboard
  ],
  anchors: {
    trunk: { at: [0, FLOOR, 1.0], facing: 0 },
    control: { at: [-0.5, FLOOR, 1.9], facing: -Math.PI / 2 },
  },
};

// The inner airlock hatch: a sliding door parked open in its pocket.
export const DOORWAYS = [
  { id: 'cabin-airlock', between: ['cabin', 'airlock'], at: [0, FLOOR, 5.6], span: [0.9, 2.0], facing: 0 },
];

///////////////
// Outside
///////////////

// The hull from the deck: blocks that follow the chine in metre steps, a little wide, so the
// eye never goes under the undercut; the wings and their drooping tips; the gear's pads; the
// ladder's stringers and feet. All stop only feet on the deck (high: 1), not on the ladder.
const body = [];
for (let z = SECTIONS[0][0]; z > -12; z -= 1) {
  const z1 = Math.max(z - 1, -12.1);
  const wide = Math.max(sec(z)[5], sec(z1)[5]) + 0.15;
  body.push({ kind: 'rect', at: [0, (z + z1) / 2], half: [wide, (z - z1) / 2], high: 1 });
}
const onLadder = (x, z) => z >= LADDER.z0 + 0.08 && z <= LADDER.z1 - 0.08 && x >= LADDER.head && x < LADDER.foot;   // on the treads, inside the stringers
const onSill = (x, z) => z >= SILL.z0 && z <= SILL.z1 && x >= SILL.x0 && x < SILL.x1;
const underBody = (x, z) => body.some(({ at, half }) => Math.abs(x - at[0]) < half[0] && Math.abs(z - at[1]) < half[1]);   // the deck under the chine: no floor to stand on

// Boarding brings the owner to stand off the port bow, about 4 m from the ladder's foot: the
// nose, the window band, the flag, the hatch, the ladder and the drooping port wingtip in view.
export const PORCH = {
  stand: [7.0, 1.7, 9.2],
  look: [2.6, 2.7, 6.45],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return open >= TIMING.walk ? ladderY(x) : null;
    if (onSill(x, z)) return open >= TIMING.walk ? FLOOR : null;
    if (underBody(x, z)) return null;
    return 0;
  },
  blocks: [
    ...body,
    { kind: 'rect', at: [6.4, -4.45], half: [1.25, 5.85], high: 1 },     // the wings, underside at head height
    { kind: 'rect', at: [-6.4, -4.45], half: [1.25, 5.85], high: 1 },
    ...GEAR.map(([x, z]) => ({ at: [x, z], r: 0.45, high: 1 })),
    { kind: 'rect', at: [3.75, LADDER.z0 - 0.01], half: [0.5, 0.09], high: 1 },   // the ladder's stringers, out to the treads between them
    { kind: 'rect', at: [3.75, LADDER.z1 + 0.01], half: [0.5, 0.09], high: 1 },
    ...[LADDER.z0, LADDER.z1].map((z) => ({ at: [LADDER.foot, z], r: 0.08, high: 1 })),
  ],
  via: [[10.0, 1.7, 17.0], [8.6, 1.7, 12.5]],
  away: 18,
  hint: 'Climb the ladder to the side hatch, or press F to open it',
};

// Each file and the most triangles it may add, all zones together; and the most any zone with
// the zones through its doorways may hold.
export const BUDGET = {
  cockpit: 24000,                                   // cockpit.js: the window band, panels, overhead, pedestal, front seats
  cabin: 24000,                                     // cabin.js: the cabin (16,000) and the airlock (8,000)
  entry: 2500,                                      // what is built round the hull outside: the hatch well
  seen: 50000,
};
