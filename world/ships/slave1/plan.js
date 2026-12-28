// Slave I's floor plan: the hull's measurements read from the frames (design.md in the ship's
// workspace, refs/slave1/board.md), how the rooms line up with the hull, where the owner stands
// outside, the doorway at the head of the ramp, every area and doorway of the inside, and the
// swing from lying to standing that the ship makes as it takes off. Every file in this folder
// reads its measurements from here and none changes them: hull.js and gear.js build the outside to
// the envelope, hold.js and cockpit.js hand on the areas and doorways given here for the parts
// they build, and slave1.js puts them together.
//
// The hull is built at true size, 21.5 m from the apex of the broad end to the narrow tip, lying
// on its back face as it lands (frames 01, 02): the broad end toward +z, the narrow tip toward
// -z, the front face (canopy and fuselage) up, the back face (the engines) toward the deck. In
// flight it stands on the narrow tip, the broad end up and the front face leading. The rooms are
// built at true size in the hull's own coordinates, so a point of the hull is the same point of
// the room. Port is +x. A facing is a yaw: 0 looks toward -z (toward the tip), PI toward +z.
//
// u is measured along the ship from the apex of the broad end (u = 0, z = APEX) to the tip
// (u = LONG, z = TIP): in flight it runs from the top down.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { THREE } from '../../../storyboard/rig.js';

///////////////
// The hull's envelope
///////////////

export const LONG = 21.5;                           // apex of the broad end to the tip
export const APEX = 10.5;                           // z of the broad end's apex
export const TIP = APEX - LONG;                     // z of the narrow tip
export const zAt = (u) => APEX - u;
export const uAt = (z) => APEX - z;

// A smooth curve through the stations that never overshoots them.
function curve(xs, ys) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((x, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = 2 * (xs[i + 1] - x) + (x - xs[i - 1]);
    const b = (xs[i + 1] - x) + 2 * (x - xs[i - 1]);
    return (a + b) / (a / d[i - 1] + b / d[i]);
  });
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k += 1;
    const h = xs[k + 1] - xs[k];
    const t = (x - xs[k]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

// The body: the red skirt and the broad end, one part (frames 01, 11, 13, 17). In plan an egg,
// widest across the broad end and narrowing down the tail to a blunt end either side of the ramp.
// Its back face is a flat plate BASE over the deck; round its edge a hard rim stands up to
// RIM_TOP; from the rim its top rises as a shallow dome to the crest down the middle. Toward the
// broad end the crest climbs into the tall rounded broad end; under the fuselage it is the low red
// hump of the landed profile, and down the tail it falls to the rim. The ramp runs down a channel
// cut in the tail between two rounded lobes (RAMP.channel); the crest is the lobes'.
export const BASE = 0.55;                           // the back plate over the deck
export const RIM_TOP = 0.79;                        // the top of the hard rim
export const RIM_IN = 0.35;                         // how far in from the rim the back plate stops
const BODY_U = [0, 0.4, 1.2, 2.4, 4.0, 5.8, 7.8, 10.0, 12.6, 15.0, 17.0, 18.3, 18.98];
const BODY_HALF = [0, 2.56, 3.91, 4.77, 5.16, 5.34, 5.22, 4.7, 3.94, 3.05, 2.48, 1.87, 0];
const BODY_TOP = [RIM_TOP, 2.65, 4.12, 5.13, 5.45, 5.3, 4.9, 3.6, 2.6, 2.2, 1.75, 1.3, RIM_TOP];
export const BODY_END = BODY_U.at(-1);              // u of the tail's rim
const bodyHalf = curve(BODY_U, BODY_HALF);
const bodyTop = curve(BODY_U, BODY_TOP);

// The body at u: the rim's half-width, the crest's height, and the back plate's half-width.
export function body(u) {
  if (u < 0 || u > BODY_END) return null;
  const half = Math.max(0, bodyHalf(u));
  return { half, top: Math.max(RIM_TOP, bodyTop(u)), base: BASE, plate: Math.max(0, half - RIM_IN) };
}
// The body's top at (x, u): an elliptic dome from the rim up to the crest. Null outside it.
export function bodyTopAt(x, u) {
  const b = body(u);
  if (!b || Math.abs(x) >= b.half) return null;
  return RIM_TOP + (b.top - RIM_TOP) * Math.sqrt(1 - (x / b.half) ** 2);
}

// The fuselage: the long boxy beam along the front face (frames 01, 02, 08, 11). It starts just
// under the broad end's rim, holding the canopy, and runs to the narrow tip, level on top and
// slab-sided. Toward the broad end its sides run down into the body; from the doorway (DOOR.u) to
// the tip it stands proud of the skirt with open air under it, its underside rising toward the
// tip, which is cut off at a slant (TIP_FACE): a flat end face from its bottom edge up to its top.
const FUSE_U = [2.8, 3.3, 4.2, 5.8, 8.0, 12.6, 17.0, 20.3, LONG];
const FUSE_HALF = [1.15, 1.83, 2.17, 2.25, 2.01, 1.72, 1.38, 0.94, 0.83];
const FUSE_TOP = [5.0, 6.0, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5, 7.55];
const UNDER_U = [12.6, 15.0, 18.0, 20.3];
const UNDER = [4.1, 4.4, 4.8, 5.3];
export const FUSE_START = FUSE_U[0];                // u where the fuselage leaves the broad end
export const TIP_FACE = { u: [20.3, LONG], y: [5.3, 7.6] };   // the slanted end face: its bottom edge and its top edge
const fuseHalf = curve(FUSE_U, FUSE_HALF);
const fuseTop = curve(FUSE_U, FUSE_TOP);
const fuseUnder = curve(UNDER_U, UNDER);
export const SQUARE = 5;                            // the power of its superelliptic section: slab sides, rounded edges

// The fuselage at u: half its width, its top, and its underside where it stands clear of the
// body (null where its sides run down into the body). Past TIP_FACE.u[0] the underside is the
// slanted end face.
export function fuselage(u) {
  if (u < FUSE_START || u > LONG) return null;
  let under = null;
  if (u >= UNDER_U[0]) {
    under = u <= TIP_FACE.u[0] ? fuseUnder(u) : TIP_FACE.y[0] + ((u - TIP_FACE.u[0]) / (TIP_FACE.u[1] - TIP_FACE.u[0])) * (TIP_FACE.y[1] - TIP_FACE.y[0]);
  }
  return { half: fuseHalf(u), top: fuseTop(u), under };
}

// The canopy (frames 11, 14, 16, 26): one tall, rounded, dark-tinted bubble on the fuselage's top
// at the broad end, just under its rim, in a green band. Unbroken: no frame divides it. Landed it
// faces up; in flight, forward.
export const CANOPY = {
  u: [3.3, 9.0],                                    // its ends along the ship: the upper end in flight, the lower
  half: 1.75,                                       // half its width at its widest
  bulge: 1.0,                                       // how far it stands proud of the fuselage's top
  band: 0.25,                                       // the green band round it
};

// The wings (frames 11-15, 17, 05, 06): one each side, pivoting in a big ring housing sunk into
// the broad end's flank at the fuselage/broad-end junction, at canopy level on the front and slot
// level on the back. Thick, chunky, slotted blocks with stepped ends, grey with rust. Landed they
// lie flat out from their housings; through the swing they turn on the pivot (about x) so they
// stay level, as flight.js turns them. The housing sits in a round-arched recess cut low in the
// broad end's side (ARCH, frames 01, 02), which also holds the wing's piston and bent strut.
export const WING = {
  pivot: [4.64, 2.60, zAt(6.0)],                    // the pivot's middle, to port (mirror x for starboard)
  ring: 2.0,                                        // the hemispherical housing's radius
  span: [5.3, 10.5],                                // the blade from here to its tip, out along x
  chord: 2.6,                                       // its depth along z, landed
  thick: 0.55,                                      // and its thickness
};
export const ARCH = { u: [3.9, 8.1], high: 4.85 };  // the round-arched recess in each flank: its ends along the ship and its height over the deck

// The guns (frames 01, 02, 05, 08, 09): two twin-barrel blasters, one on each side of the narrow
// tip on a ball mount; they point the way the front face leads, so landed they stand up.
export const GUNS = {
  mount: [1.62, 6.45, zAt(20.4)],                   // the ball's middle, to port (mirror x)
  ball: 0.42,
  barrels: 0.14,                                    // half the spacing of the twin barrels, along z
  long: 1.75,                                       // their length above the ball
};

// The engines on the back face (frames 17-21, 25): exactly three exhausts. A long horizontal
// slot high on the broad end, at wing level, and two round nozzles side by side below it, with a
// round fitting above the slot at the top of the broad end and a small lit window low on the
// fuselage's back. Landed they face the deck from the back plate.
export const ENGINES = {
  slot: { u: 5.4, half: 2.3, wide: 0.8 },           // its middle along the ship, half its length across, its width
  nozzles: { u: 8.4, x: 1.55, r: 0.75 },            // their middles, either side, and their radius
  fitting: { u: 1.7, r: 1.0 },                      // the round fitting
  window: { u: 19.8, half: [0.32, 0.2] },           // the lit window on the fuselage's back
};

// Machinery pocket outside the walkable decks (09, 10, 38). Its mouth faces to port.
export const CHARGE_BAY = {
  u: 16.4,
  y: 5.6,
  span: [1.9, 1.35],
  depth: 1.52,
  drum: { radius: 0.177, length: 0.42, rows: 2 },
};

// The landing legs (frames 04-06): two splayed out to each side from the body to flat feet.
// Each is built in its own leg() group and folds into its root.
export const LEGS = [
  { root: [4.22, 1.37, 1.23], foot: [6.55, 0, 0.94] },  // forward, to port (mirror x)
  { root: [3.63, 1.25, -2.98], foot: [5.88, 0, -3.6] },  // aft, to port
];
export const FOOT = 0.85;                           // a foot pad's radius

///////////////
// The ramp and the doorway
///////////////

// The doorway (frames 04-07): person-high, lit, in the face where the raised fuselage meets the
// body, facing down the tail toward the tip. Its sill is the top of the ramp; its lintel is the
// fuselage's underside. Its door slides up into the fuselage as the doors open (boarding.js).
export const DOOR = {
  u: 12.6,
  z: zAt(12.6),                                     // -2.1
  sill: 2.0,                                        // its sill over the deck
  half: 0.85,                                       // half its width
  high: 2.1,                                        // its height, sill to lintel
  lift: 2.2,                                        // how far the door slides up, open
};

// The ramp: long, down the middle of the tail between the two lobes, from the doorway's sill to
// the deck, lit along both sides. Built on a hinge at the sill, its plate runs along -z; turned
// -down about x it rests with its foot on the deck, as it always does on the berth. Off the berth
// it closes up into its channel, turned -stow (flight.js). The feet walk on its top face, which
// passes through the hinge line.
export const RAMP = {
  hinge: [0, DOOR.sill, DOOR.z],                    // the doorway's sill
  foot: DOOR.z - 6.4,                               // z of its foot on the deck
  down: Math.atan2(DOOR.sill, 6.4),                 // its slope, resting
  stow: 0.166,                                      // its slope, closed up in flight: along the lobes' tops
  long: Math.hypot(DOOR.sill, 6.4),                 // the plate's length
  wide: 2.0,                                        // the plate's width
  half: 0.62,                                       // half the walkable tread, between the lamp strips
  rail: 1.0,                                        // half its width out to the solid rail
  channel: 1.08,                                    // half the channel it lies in, between the lobes
};
// The tread's height at z, from the doorway down to the foot.
export const tread = (z) => RAMP.hinge[1] - (RAMP.hinge[2] - z) * Math.tan(RAMP.down);

///////////////
// The floors inside
///////////////

export const HOLD_Y = DOOR.sill;                    // the floor of the doorway, the passage and the hold
export const DECK = 4.5;                            // the cockpit's floor

// Where each part of the inside goes. These are the joints between the files.
export const LAYOUT = {
  vestibule: { z: [DOOR.z, -0.6], half: 0.95, ceiling: 4.05 },            // just inside the doorway: machinery panels, the orange lamp row, red lights (frame 07)
  passage: { z: [-0.6, 2.65], half: 0.8, ceiling: 3.7 },                  // under the fuselage to the hold
  hold: { z: [2.65, 6.85], half: 2.5, ceiling: 4.2 },                     // in the broad end, under the cockpit; its walls
  ladder: { x: 1.0, z: 2.82, rails: 0.4, rungs: 7, hatch: { at: [1.0, 3.25], half: [0.35, 0.27] } },  // against the hold's aft wall to port, up through a hatch in the cockpit's floor
  cages: { x: [1.6, 2.5], z: [3.75, 4.75, 5.75, 6.75], high: 2.1 },       // three cages along the port wall; the middle one's door works
  carbonite: { at: [-2.2, HOLD_Y + 1.05, 4.5], size: [0.45, 2.0, 0.95] }, // the slab upright in its rack to starboard, its face inboard
  locker: { at: [-2.2, 3.3], half: [0.3, 0.45] },                         // the weapons locker and rifle rack, starboard aft
  charges: { at: [-2.25, 5.9], long: 1.1 },                               // the rack of seismic charges, starboard forward
  bunk: { at: [0, 6.5], long: 2.6 },                                      // along the forward wall
  pod: { z: [2.85, 6.0], half: 1.25, roof: 6.85 },                        // the cockpit: a near-black oval pod barely wider than two seats
  pilot: [-0.5, DECK, 4.6],                                               // the pilot's seat, to starboard
  second: [0.52, DECK, 4.38],                                             // the second seat, to port and a little aft
  console: { z: [5.15, 5.95], half: 1.15, top: 5.4 },                     // the arched panel of round red instruments
  arch: { z: 5.98, sill: 4.95, top: 6.7, half: 1.08 },                    // the canopy's wide oval arch as the room has it
  display: { x: -1.2, z: 5.0, y: [4.95, 6.25] },                          // the tall red display on the starboard wall (frames 26, 31)
  porthole: { x: 1.22, z: 4.3, y: 5.8, r: 0.24 },                         // the round fitting on the port wall (frame 27)
};

// The ladder's landing points, top and bottom.
export const LADDER = {
  up: { at: [0.3, DECK, 3.62], facing: Math.PI },                         // in the cockpit behind the seats, facing forward
  down: { at: [1.0, HOLD_Y, 3.45], facing: Math.PI },                     // at its foot, facing into the hold
};

// The seat at the helm: the pilot's seat, upright and level as the room always is, looking out
// through the canopy arch over the console. Standing up, the owner steps back behind it.
export const HELM = {
  seat: LAYOUT.pilot,
  eye: [LAYOUT.pilot[0], DECK + 1.2, LAYOUT.pilot[2]],
  look: [LAYOUT.pilot[0], DECK + 1.05, LAYOUT.pilot[2] + 20],
  stand: [LAYOUT.pilot[0], DECK, 3.75],
};
// The second seat, and the bunk sat on at its edge.
export const SECOND = {
  eye: [LAYOUT.second[0], DECK + 1.18, LAYOUT.second[2]],
  look: [LAYOUT.second[0] * 0.4, DECK + 1.05, LAYOUT.second[2] + 20],
  stand: [0.35, DECK, 3.65],
};
export const BUNK = {
  eye: [0, HOLD_Y + 1.05, 6.45],
  look: [0, HOLD_Y + 1.0, -10],
  stand: [0, HOLD_Y, 5.85],
};

///////////////
// How the rooms line up with the hull, and the way in
///////////////

// The doorway, outside and in, at the middle of its sill. It faces down the ramp (`out`, a
// bearing: PI is toward -z). `hollow` is the space behind it that shows the room from outside.
export const THRESHOLD = {
  ship: [0, DOOR.sill, DOOR.z],
  room: [0, DOOR.sill, DOOR.z],
  out: Math.PI,
  turn: 0,
  scale: 1,
  half: DOOR.half,
  high: DOOR.high,
  hollow: { wide: 2 * DOOR.half, high: DOOR.high, deep: 2.5 },
};

// Outside, in the hull's coordinates. The deck, and the ramp's tread, which is always down on
// the berth (nothing under its rails either side), running on level through the doorway far
// enough for the feet to cross into the room; the body, which the feet go round except up the
// ramp's channel, the wings lying out from it and the legs' struts and feet. Boarding brings the
// owner to stand on the ramp 3 m below the doorway, looking up it into the lit doorway; the way
// there from the aisle runs down the starboard side clear of the wings, round the tip and onto
// the foot of the ramp.
export const PORCH = {
  stand: [0, tread(DOOR.z - 3.0) + 1.7, DOOR.z - 3.0],
  look: [0, DOOR.sill + 1.2, DOOR.z + 4.0],
  floor(x, z) {
    if (Math.abs(x) <= RAMP.rail && z >= RAMP.foot - 0.05) {
      if (z > DOOR.z + 0.8) return null;
      if (Math.abs(x) > RAMP.half) return null;
      return z > DOOR.z ? DOOR.sill : tread(z);
    }
    return 0;
  },
  blocks: [
    { at: [0, 4.3], half: [5.35, 6.35] },                                 // the body, from the doorway to the broad end
    { at: [2.6, -3.8], half: [1.52, 1.75] },                              // the tail's lobes beside the ramp, to port
    { at: [-2.6, -3.8], half: [1.52, 1.75] },                             // and to starboard
    { at: [2.0, -7.0], half: [0.92, 1.5] },
    { at: [-2.0, -7.0], half: [0.92, 1.5] },
    { at: [7.9, 4.5], half: [2.75, 1.7] },                                // the wings lying out
    { at: [-7.9, 4.5], half: [2.75, 1.7] },
    ...LEGS.flatMap(({ root, foot }) => [1, -1].flatMap((s) => [
      { at: [s * foot[0], foot[2]], r: FOOT + 0.15 },                     // a leg's foot
      { at: [(s * (root[0] + foot[0])) / 2, (root[2] + foot[2]) / 2], half: [(foot[0] - root[0]) / 2, 0.4] },  // and its strut over the deck
    ])),
  ],
  via: [[-11.8, 1.7, 9.0], [-11.8, 1.7, -7.0], [-5.5, 1.7, -11.6], [0, 1.7, -10.6]],
  away: 18,
  hint: 'Walk up the ramp to the doorway, or press F to open it',
};

///////////////
// The areas
///////////////

// A seat's blocks: its back, the front of its cushion and its arms round a gap where the seated
// eye is, so the eye is over the floor though the feet cannot walk into the seat.
const seatBlocks = ([x, , z]) => [
  { at: [x, z - 0.4], half: [0.38, 0.1] },
  { at: [x, z + 0.36], half: [0.38, 0.1] },
  { at: [x - 0.34, z], half: [0.06, 0.34] },
  { at: [x + 0.34, z], half: [0.06, 0.34] },
];
const span = (from, to) => [(from + to) / 2, (to - from) / 2];
const flat = (y) => () => y;
// A block grown by the standoff the eye keeps from what is drawn there (15 cm: the camera's near
// plane and 5 cm more), so the feet stop short of the cages, the racks and the ladder.
const grown = ({ half: [a, b], ...rest }, mx = 0.15, mz = 0.15) => ({ ...rest, half: [a + mx, b + mz] });
const off = { low: Infinity };                      // a block that stops nothing, until it is wanted

// The middle cage's doorway, barred while its door is shut, and the door's leaf swung open into
// the hold: hold.js turns one or the other on as the door moves. Hinged at its aft post.
export const CAGE_DOOR = {
  hinge: [1.6, 4.8],
  shut: { at: [1.6, 5.25], half: [0.23, 0.45] },
  open: { at: [1.15, 4.82], half: [0.6, 0.23], ...off },
};

const [vestMid, vestHalf] = span(DOOR.z, LAYOUT.vestibule.z[1]);
const [outMid, outHalf] = span(DOOR.z - 0.6, DOOR.z);
const [passMid, passHalf] = span(LAYOUT.vestibule.z[1] - 0.05, LAYOUT.hold.z[0] + 0.3);
const [holdMid, holdHalf] = span(LAYOUT.hold.z[0] + 0.25, LAYOUT.hold.z[1] - 0.25);

// The areas of the parts hold.js builds: inside the doorway, the passage and the hold. Every edge
// stands a quarter metre off the walls and what stands against them.
const HOLD_AREAS = [
  {
    id: 'ramp',
    name: 'The doorway',
    zone: 'ramp',
    budget: 11700,
    lights: 1,
    spawn: { at: [0, HOLD_Y, DOOR.z + 0.9], facing: Math.PI },
    shapes: [
      { kind: 'rect', at: [0, vestMid], half: [0.45, vestHalf], floor: flat(HOLD_Y) },
      // Out over the head of the ramp, only while the door is open.
      { kind: 'rect', at: [0, outMid], half: [RAMP.half, outHalf], floor: (x, z) => tread(z), door: true },
    ],
    anchors: {
      door: { at: THRESHOLD.room, facing: Math.PI },
    },
  },
  {
    id: 'passage',
    name: 'The passage',
    zone: 'passage',
    budget: 18500,
    lights: 1,
    spawn: { at: [0, HOLD_Y, 1.0], facing: Math.PI },
    shapes: [{ kind: 'rect', at: [0, passMid], half: [LAYOUT.passage.half - 0.45, passHalf], floor: flat(HOLD_Y) }],
  },
  {
    id: 'hold',
    name: 'The hold',
    zone: 'hold',
    budget: 56500,
    lights: 3,
    spawn: { at: [-0.3, HOLD_Y, 4.6], facing: Math.PI },
    shapes: [
      { kind: 'rect', at: [0, holdMid], half: [LAYOUT.hold.half - 0.8, holdHalf], floor: flat(HOLD_Y) },
      // Inside the middle cage, through its door.
      { kind: 'rect', at: [2.0, 5.25], half: [0.3, 0.32], floor: flat(HOLD_Y) },
    ],
    blocks: [
      { at: [-1.15, 3.0], half: [0.8, 0.25] },                            // the aft wall's machinery bank, either side of the passage's mouth
      { at: [1.15, 3.0], half: [0.8, 0.25] },
      { at: [-1.15, 6.75], half: [0.8, 0.3] },                            // and the forward wall's, to starboard
      grown({ at: [LAYOUT.ladder.x, 3.0], half: [0.32, 0.12] }),                 // the ladder against the aft wall
      grown({ at: [2.05, 4.25], half: [0.45, 0.5] }, 0.3, 0.2),                            // the aft cage
      grown({ at: [2.05, 6.25], half: [0.45, 0.5] }, 0.3, 0.2),                            // the forward cage
      grown({ at: [2.05, 4.8], half: [0.45, 0.06] }, 0.3),                            // the middle cage's sides
      grown({ at: [2.05, 5.7], half: [0.45, 0.06] }, 0.3),
      { at: [2.4, 5.25], half: [0.1, 0.4] },                              // and the bench at its back
      CAGE_DOOR.shut,
      CAGE_DOOR.open,
      grown({ at: [-2.2, 4.5], half: [0.35, 0.55] }),                            // the slab in its rack
      grown({ at: LAYOUT.locker.at, half: LAYOUT.locker.half }),                 // the locker and the rifle rack
      grown({ at: LAYOUT.charges.at, half: [0.3, LAYOUT.charges.long / 2] }),    // the seismic charges
      // The bunk, round a gap where the eye of someone sitting on its edge is.
      { at: [0, 6.72], half: [1.3, 0.1] },
      { at: [0, 6.17], half: [0.8, 0.1] },
      { at: [-1.1, 6.45], half: [0.35, 0.3] },
      { at: [1.1, 6.45], half: [0.35, 0.3] },
    ],
    anchors: {
      cages: { at: [0.9, HOLD_Y, 5.25], facing: -Math.PI / 2 },
      carbonite: { at: [-1.2, HOLD_Y, 4.5], facing: Math.PI / 2 },
      ladder: { at: LADDER.down.at, facing: 0 },
    },
  },
];

// The area of the part cockpit.js builds: the pod behind the two seats, round the hatch the
// ladder comes up through.
const COCKPIT_AREAS = [
  {
    id: 'cockpit',
    name: 'The cockpit',
    zone: 'cockpit',
    budget: 58000,
    lights: 2,
    spawn: { at: LADDER.up.at, facing: Math.PI },
    shapes: [{
      kind: 'rect',
      at: [0, 4.125],
      half: [0.78, 0.925],
      floor: flat(DECK),
      holes: [{ kind: 'rect', at: LAYOUT.ladder.hatch.at, half: LAYOUT.ladder.hatch.half }],
    }],
    blocks: [
      ...seatBlocks(LAYOUT.pilot),
      ...seatBlocks(LAYOUT.second),
      { at: [0.01, 4.45], half: [0.13, 0.7] },                            // the aisle between the seats, too narrow to walk
    ],
    anchors: {
      seat: { at: HELM.stand, facing: Math.PI },
      door: { at: LADDER.up.at, facing: Math.PI },
    },
  },
];

export const AREAS = { hold: HOLD_AREAS, cockpit: COCKPIT_AREAS };

// The hatch the ladder climbs through, from the hold up into the cockpit: the cockpit glows down
// it, and the hold is seen down it from behind the seats. Its sphere of sight is about the
// cockpit's floor.
export const DOORWAYS = {
  hold: [
    { id: 'vestibule-passage', between: ['ramp', 'passage'], at: [0, HOLD_Y, LAYOUT.passage.z[0]], span: [1.6, 1.7], facing: Math.PI },
    { id: 'passage-hold', between: ['passage', 'hold'], at: [0, HOLD_Y, LAYOUT.hold.z[0]], span: [1.6, 1.7], facing: Math.PI },
  ],
  cockpit: [{ id: 'hatch', between: ['hold', 'cockpit'], at: [LAYOUT.ladder.hatch.at[0], DECK - 0.7, LAYOUT.ladder.hatch.at[1]], span: [0.6, 1.4], facing: Math.PI }],
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold. The hull itself (hull.js and gear.js together) is held to
// the contract's 12,000.
export const BUDGET = {
  hold: 86000,                                      // inside the doorway, the passage, the hold and the ladder
  cockpit: 58000,
  entry: 2500,                                      // what is built round the hull outside while boarding
  seen: 131500,
};
export const HULL_BUDGET = { hull: 5900, gear: 6100 };   // hull skin, then the mechanisms and magazine
export const ROOM_PLAN = { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };

///////////////
// The swing
///////////////

// Slave I lands lying on its back face and flies standing on its tip, the broad end up and the
// front face leading. Taking off, the hull pitches up a quarter turn about its beam, the broad end
// rising first and the back face swinging toward the hangar's aisle with its engines lit. Pitch
// and yaw overlap as the hull turns to face the way it flies, banking in the hangar (24) before
// settling upright. Landing reverses the sequence. The turns pass through C0, so the cockpit stays
// where it is while the hull swings round it; the cockpit is a level room that the hull turns
// about. Swung all the way, the hull's +y (the front face) points along +z (the way it flies) and
// its +z (the broad end) points up.
export const C0 = new THREE.Vector3(0, DECK + 1.2, 4.5);      // the cockpit's middle, at the seated eye
export const AXIS = new THREE.Vector3(0, 1, 1).normalize();   // the line the whole swing is half a turn about
export const ACROSS = new THREE.Vector3(1, 0, 0);
export const RISE = new THREE.Vector3().crossVectors(AXIS, ACROSS);
// The cockpit's pod as a sphere about C0, with the cap of it round AXIS (`cap`, radians) that the
// swing carries onto itself: a hull-side model of the pod may ride twist() below. The room does
// not turn.
export const POD = { centre: C0.clone(), r: 1.5, cap: 0.9 };

export const SWING = {
  rate: 0.36,                                       // the most of the swing made in a second
  pick: 1.5,                                        // how fast the swing gathers pace, a second
  from: 0.15,                                       // how far through lifting off the swing begins
  pitch: 0.99,                                      // leave part of the pitch for the end of the bank
  turn: 0.50,                                       // the unbanked swing yaws after the halfway pitch
};

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const BEAM = new THREE.Vector3(1, 0, 0);
const UPRIGHT = new THREE.Vector3(0, 1, 0);
const LONG_AXIS = new THREE.Vector3(0, 0, 1);
// How far through its pitch up, and through its turn to face forward, the hull is `k` of the way
// through the swing, each 0 to 1.
export const pitchOf = (k) => smooth(0, SWING.pitch, k);
export const turnOf = (k) => smooth(SWING.turn, 1, k);
export const bankOf = (k) => 0.48 * smooth(0.22, 0.52, k) * (1 - smooth(0.54, 0.94, k));

// The hull's turn and place `k` of the way through the swing, 0 lying to 1 standing.
export function standing(k, bank = 0, turn = turnOf(k)) {
  const pitch = new THREE.Quaternion().setFromAxisAngle(BEAM, (-Math.PI / 2) * pitchOf(k));
  const quaternion = new THREE.Quaternion().setFromAxisAngle(UPRIGHT, Math.PI * turn).multiply(pitch);
  if (bank) quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(LONG_AXIS, bank));
  const position = C0.clone().sub(C0.clone().applyQuaternion(quaternion));
  return { quaternion, position };
}

// The pod's own turn `k` of the way through the swing: half a turn about AXIS, which ends where
// the hull's swing ends.
export function twist(k) {
  const quaternion = new THREE.Quaternion().setFromAxisAngle(AXIS, Math.PI * k);
  const position = C0.clone().sub(C0.clone().applyQuaternion(quaternion));
  return { quaternion, position };
}

// How far through the swing the hull should be, for what the cabin is doing (`drive`, contract.md):
// lying on the berth; swinging up as it lifts off and flies out of the hangar; standing in the
// jump, in orbit and coming out of the jump at the planet; swinging down again as it flies into the
// hangar and settles on its berth.
export function swingTarget(drive = {}) {
  const hangar = (drive.outside ?? 'hangar') === 'hangar';
  switch (drive.phase) {
    case 'lift': return hangar ? smooth(SWING.from, 1, drive.flight ?? 0) : 1;
    case 'jump':
    case 'vortex':
    case 'orbit': return 1;
    case 'drop': return hangar ? 0 : 1;
    default: return 0;
  }
}
