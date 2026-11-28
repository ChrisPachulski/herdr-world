// The Arwing's floor plan: the hull's measurements, the work platform it is climbed from, where the
// owner stands outside, the doorway at the head of the platform's stair, and the two areas of the
// inside. Every file in this folder reads its measurements from here; arwing.js puts the plan
// together. The design every number here comes from is written out, with the frames each follows,
// in the ship's design file.
//
// The hull is scaled from its single cockpit. In flight it is about 12.1 m from nose to tail
// and 16.1 m across the tips. At the berth it stands on its Walker feet, with its sill at 4.26 m.
// The seated eye is 3.08 m above the flight datum and follows the pod at the berth.
//
// Metres, +z the nose, +y up, the hangar deck at y = 0, +x the pilot's left. A facing
// is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 looks toward -x.
//
// It is cockpit only, as the TIE fighter is (tie/plan.js). The way in: a green scissor-lift work
// platform on the pilot's left, its extension deck rolled out over the front of the left blade to
// the nose's shoulder, level with the cockpit sill; a steep stair up its outboard end; the canopy
// lifts about its back edge, the owner walks through the gate onto the padded lip and climbs over
// the rim into the seat; the canopy comes down. The doorway is the gate in the platform's guard
// rail, but its frame is set down inside the lift's closed service column, under the deck: the room
// behind it is open air round the cockpit and must never be seen through a doorway from outside.
// The feet cross the gate on the deck (cabin.js crosses on x and z alone).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// The hull
///////////////

export const NOSE = 7.50;                           // the nose's grey tip
export const TAIL = -4.62;                          // the tail fin's trailing spike

// The pod, from its tail to the nose, as sections: z, then half-width and height of each of its
// four edges: the keel (the flat narrow belly), the lower chine, the shoulder chine (its widest)
// and the edge of its flat top. Each section is nine points (kit.js skinRing): over the top from
// the left shoulder to the right, and back under the belly; the top carries a raised centre spine.
// Ahead of the canopy it is a broad chisel wedge, its top sloping down to the tip and its belly
// flat; aft of the canopy it narrows and rises into the tail fin and the engine's outlet. Sections
// 3 and 5 stand at the ends of the cockpit well (WELL), which is left open in the top.
//                     z      keel        chine       shoulder    top
export const SKIN = [
  [-4.40, 0.10, 1.00, 0.20, 1.12, 0.26, 1.45, 0.14, 1.80],
  [-3.40, 0.22, 0.55, 0.48, 0.95, 0.62, 1.62, 0.34, 2.30],
  [-2.25, 0.30, 0.22, 0.80, 0.90, 1.00, 1.82, 0.52, 2.60],
  [-1.00, 0.34, 0.15, 0.92, 0.92, 1.30, 1.92, 0.70, 2.64],
  [0.40, 0.35, 0.15, 0.95, 0.95, 1.37, 1.95, 0.74, 2.64],
  [1.45, 0.34, 0.15, 0.93, 0.95, 1.36, 1.94, 0.72, 2.62],
  [1.85, 0.33, 0.15, 0.92, 0.94, 1.35, 1.92, 0.68, 2.56],
  [3.20, 0.30, 0.16, 0.80, 0.86, 1.18, 1.70, 0.52, 2.18],
  [4.45, 0.26, 0.18, 0.62, 0.76, 0.86, 1.42, 0.38, 1.80],
  [5.60, 0.20, 0.22, 0.42, 0.64, 0.56, 1.12, 0.24, 1.40],
  [6.60, 0.12, 0.28, 0.22, 0.52, 0.30, 0.86, 0.12, 1.04],
  [7.20, 0.05, 0.36, 0.09, 0.48, 0.12, 0.68, 0.05, 0.80],
  [NOSE, 0.01, 0.50, 0.01, 0.52, 0.02, 0.56, 0.01, 0.60],
];
export const SPINE = 0.04;                          // how far the top's centre spine stands over its edges
// The cockpit well, open in the pod's top between sections 3 and 5: its half-width and its ends.
export const WELL = { half: 0.66, z0: -1.00, z1: 1.45, y: 2.64 };
// The bare grey metal cap over the nose's last stretch, from z to the tip (frames 03, 05).
export const CAP = 6.54;

// The canopy, from its aft end at the tail fin to its front edge on the nose: z, half-width at the
// sill, sill height, height of the flat top over the sill, and the top's half-width as a share of
// the sill's. One long, narrow hexagon of dark glass in plan (frame 03), its sides leaning in to a
// flat top (frame 25), widest beside the seat; ahead of z 0.95 the top runs down in one flat
// trapezoid pane to the nose. Sections are five points (kit.js facets): the left sill, the top's
// left edge, its middle, its right edge, the right sill.
export const BUBBLE = [
  [-2.25, 0.40, 2.62, 0.68, 0.72],
  [-1.20, 0.52, 2.64, 0.69, 0.61],
  [0.20, 0.65, 2.64, 0.70, 0.51],
  [0.95, 0.52, 2.64, 0.68, 0.50],
  [1.40, 0.35, 2.60, 0.38, 0.57],
  [1.85, 0.20, 2.54, 0.02, 0.75],
];
// The canopy's hinge, across its aft top where it meets the tail fin, and how far it swings up,
// radians: the front lifts about 2.2 m and the aft foot swings forward and up, clear of the fin.
export const HINGE = [0, 3.30, -2.25];
export const OPEN = 0.80;
// The green lamp strip along the frame at the canopy's aft top, against the fin (frames 01, 02, 03, 05).
export const LAMP = { at: [0, 3.27, -2.12], wide: 0.32 };

// The two blades, standing upright either side of the pod and tight against it, all blue: x of
// each one's middle, and its sections from its aft point to its fore point: z, half its thickness,
// the height of its blunt keel (it rests on the deck), of its widest point and of its top ridge. In
// plan each is a long lozenge pointed at both ends (frame 03), from ahead a diamond pointed at the
// top and blunter at the bottom (01), its ridge rising from a low point at the front to its peak
// near the aft end (02, 06). Each section is six points (kit.js bladeRing): the ridge, the outer
// face's widest point, the keel's two corners, the inner face's widest point.
export const BLADE = {
  x: 2.30,
  keel: 0.35,                                       // the keel's half-width as a share of the section's
  rows: [
    [-3.85, 0.04, 0.70, 1.90, 3.40],
    [-3.00, 0.42, 0.05, 1.75, 3.81],
    [-1.75, 0.84, 0.00, 1.70, 3.31],
    [0.35, 0.84, 0.00, 1.40, 2.46],
    [2.55, 0.84, 0.00, 0.95, 1.58],
    [3.60, 0.42, 0.15, 0.75, 1.15],
    [4.50, 0.03, 0.55, 0.75, 0.85],
  ],
};

// The wings, seen from above on the pilot's left (+x; the right is its mirror), in three panels
// laid at their own slopes: the inner panel from inside the blade to the gull kink, sloping down
// and out; the outer panel from the kink, bending up; and the yellow-gold spike at the tip (01,
// 03). Outlines are [x, z], round the panel; the trailing edge is notched twice (03, 04). wingAt
// gives the wing's middle height and its thickness at x along the span.
export const WINGS = {
  inner: [[2.30, 1.27], [3.14, 1.27], [6.20, -1.01], [6.20, -2.26], [5.72, -2.20], [5.60, -2.02], [4.38, -1.90], [4.25, -1.58], [3.14, -1.52], [2.30, -1.52]],
  outer: [[6.20, -1.01], [7.00, -1.61], [7.00, -2.42], [6.20, -2.26]],
  spike: [[7.00, -1.61], [8.39, -2.64], [7.00, -2.42]],
  kink: 6.20,
  root: [2.30, 1.44],                               // x and middle height at the root
  bend: 0.55,                                       // middle height at the kink
  tip: [8.39, 0.95],                                // x and middle height at the tip
  thick: [0.29, 0.13, 0.03],                        // at the root, the kink and the tip
};
export function wingAt(x) {
  const { root, bend, tip, kink, thick } = WINGS;
  if (x <= kink) {
    const k = (x - root[0]) / (kink - root[0]);
    return { y: root[1] + (bend - root[1]) * k, thick: thick[0] + (thick[1] - thick[0]) * k };
  }
  const k = (x - kink) / (tip[0] - kink);
  return { y: bend + (tip[1] - bend) * k, thick: thick[1] + (thick[2] - thick[1]) * k };
}
// The three small square teeth standing on each wing's upper surface along its trailing part
// (02, 04, 06): [x, z] middles, and each tooth's size across, along and up.
export const TEETH = { at: [[4.05, -1.38], [4.75, -1.72], [5.40, -1.85]], size: [0.20, 0.26, 0.16] };

// The one white tail fin on the centre line, standing straight up behind the canopy as high as its
// crown, its root drawn from the pod's top and ending in a pointed spike aft (03, 04, 06): its
// outline as [z, y], and its half-thickness at the root and at the top.
export const TAILFIN = {
  outline: [[-2.25, 2.60], [-2.32, 3.37], [-4.62, 3.48], [-4.16, 2.33], [-3.55, 1.88]],
  root: 0.36,
  top: 0.048,
};
// The engine: a small hexagonal outlet in a pale cowling on the pod's aft face, under the fin (28,
// lineage; no Zero frame shows it), its middle, radius and depth, and the cowling's radius. In
// flight a blue-white bloom bigger than the outlet hides the tail (10, 11, 12).
export const OUTLET = { at: [0, 1.32, -3.89], r: 0.24, deep: 0.25, cowl: 0.32 };
// The nose recess and the in-flight launch point on each flank.
export const GUN = { x: 0.12, y: 0.36, z: 7.22 };
export const FIGHTER_MUZZLE = [2.03, 0.53, 4.28];
export const WALKER_MUZZLE = [0, 1.767, 2.766];
export const WALKER_FEET = [[-2.43, -0.06], [2.43, 0.45]];
export const WALKER_RISE = 1.60;
export const WALKER_CYCLE = 1.4;
export const atBerth = ([x, y, z]) => [x, y + WALKER_RISE, z];
// The small fairing under the pod (06): half-width, its ends, and how far under the belly it hangs.
export const FAIRING = { half: 0.22, z0: -0.80, z1: 1.60, low: 0.06 };
// The markings, plain shapes in the source's places and colours, never its emblem (02, 03, 04,
// 06): an orange disc each side of the canopy's back half on the pod's upper flanks, two orange
// dashes on each of the nose's shoulders, and a red mark on each side of the tail fin. [x, y, z] of
// each mark's middle on the pilot's left side; the right is the mirror.
export const MARKS = {
  disc: { at: [0.98, 2.30, -1.30], r: 0.22 },
  dashes: { at: [[0.86, 1.92, 3.30], [0.74, 1.80, 3.85]], size: [0.36, 0.08] },
  fin: { at: [0, 2.92, -3.05], size: [0.46, 0.34] },
};

///////////////
// The seat
///////////////

// The eye 0.66 m over the seat pan, a little reclined, looking out over the nose.
export const FLIGHT_HELM = { eye: [0, 3.08, 0.35], look: [0, 2.88, 20.35] };
export const HELM = { eye: atBerth(FLIGHT_HELM.eye), look: atBerth(FLIGHT_HELM.look) };

///////////////
// The work platform (ground equipment, on the pilot's left)
///////////////

export const DECK = 2.66 + WALKER_RISE;             // the stand and the sill share this elevation
// The platform's deck: the padded lip from `lip` out over the nose's left shoulder, the lift's
// closed service column under the deck from `inner` to its wall just past the gate, the deck out to
// `outer` at the stair's head, z0 to z1 fore and aft; the guard rail's height, which stands only
// outboard of the gate.
export const STAND = { lip: 0.64, inner: 0.84, gate: 1.40, outer: 4.35, z0: 1.90, z1: 2.80, rail: 1.0 };
// The scissor lift under the deck's outboard end, on the hangar deck clear of the blade: its
// chassis from x0 to x1 and z0 to z1, the chassis's height, the deck's underside (its inboard part,
// the rolled-out extension deck, reaches over the blade's low front ridge, which stays under 1.9 m
// there), and the scissor stages (frames 21, 22).
export const LIFT = { x0: 3.25, x1: 4.30, z0: 1.95, z1: 2.75, chassis: 0.35, under: DECK - 0.61, stages: 3 };
// The stair down the platform's outboard end to the deck: its band fore and aft, x of its foot on
// the deck and of its head at the deck, and its risers.
export const STAIR = { z0: 2.0, z1: 2.7, foot: 7.60, head: STAND.outer, risers: 13 };
STAIR.rise = DECK / STAIR.risers;
STAIR.tread = (STAIR.foot - STAIR.head) / STAIR.risers;
// The tread's height at x along the stair, which climbs inboard from its foot.
export const stairY = (x) => Math.min(DECK, Math.max(0, Math.floor((STAIR.foot - x) / STAIR.tread + 1e-9) * STAIR.rise));
// The platform's outboard corner posts, at the stair's head.
export const LEGS = [[4.28, 1.96], [4.28, 2.74]];

///////////////
// The doorway: the gate in the platform's guard rail
///////////////

// The gate faces +x, out along the deck toward the stair (out, a bearing). Its frame stands 0.66 m
// above the flight datum in the lift's closed service column: the box behind the doorway is x 0.86
// to 1.36, y 2.26 to 4.18 and z 1.93 to 2.77, inside the column and the pod's flank under
// the deck, and is never seen. The feet cross x = 1.40 on the deck at DECK.
export const THRESHOLD = {
  ship: atBerth([STAND.gate, 0.66, 2.35]),
  room: atBerth([STAND.gate, 0.66, 2.35]),
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  high: 1.92,
  hollow: { wide: 0.84, high: 1.92, deep: 0.5 },
};

///////////////
// The inside
///////////////

// The yaw that looks from `from` toward `to`, as cabin.js measures it.
const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));

// Where the climbs set the owner down, and the point over the rim each climb goes by (to.from):
// on the seat pad, on the sill pad, and over the canopy's front corner.
export const LANDING = { seat: atBerth([0, 1.50, 0.35]), sill: [0.95, DECK, 2.35], over: atBerth([0.22, 2.30, 0.95]) };

// The two areas, both drawn in one zone. The sill: the padded lip over the nose's left shoulder,
// inboard of the gate; always floor, since the canopy it lies beside is not the way in, and the
// gate is passed only while the porch's strip through it is floor. The seat: a small pad under the
// tub floor whose standing eye is 0.12 m over the seated one, reached only by the climbs (1.16 m
// under the sill is not a step).
export const SILL = {
  id: 'sill',
  name: 'Work platform',
  zone: 'cockpit',
  budget: 1500,
  lights: 0,
  spawn: { at: LANDING.sill, facing: facing(LANDING.sill, [0, DECK, 2.35]) },
  shapes: [
    { kind: 'rect', at: [(STAND.lip + STAND.gate) / 2, 2.35], half: [(STAND.gate - STAND.lip) / 2, 0.38], y: DECK },
    // The gate's own strip of deck, walkable only while it is open, so the feet can step out
    // across the doorway onto the porch.
    { kind: 'rect', at: [STAND.gate + 0.15, 2.35], half: [0.15, 0.38], y: DECK, door: true },
  ],
};
export const SEAT = {
  id: 'seat',
  name: 'Cockpit',
  zone: 'cockpit',
  budget: 18500,
  lights: 2,
  spawn: { at: LANDING.seat, facing: Math.PI },
  shapes: [{ kind: 'rect', at: [0, 0.35], half: [0.10, 0.10], y: LANDING.seat[1] }],
  anchors: { seat: { at: LANDING.seat, facing: Math.PI } },
};

// The grab handle on the nose deck at the canopy's front left, which the climb in is worked by,
// and the canopy rail's handle by the left hand, which the climb out is. The cockpit part may move
// these two and STATUS with its fittings.
export const GRAB = [0.60, 2.80, 1.75];
export const HANDLE = [0.55, 2.78, 0.50];
// The status screen, which the room's monitor is.
export const STATUS = atBerth([-0.30, 2.80, 1.13]);

///////////////
// Outside
///////////////

// The hangar dressing round the berth, all of it ground equipment in the platform's group
// (berth.js): the blue deck patch under the ship with a plain red mark on it and a plain green bar
// beside it, the yellow-and-black hazard stripe across the berth ahead of the nose, three hexagonal
// tanks in gold frames stacked off the right wing, a grey service cart with a green screen off the
// right bow, and a hose from the cart to the lift's chassis (21, 22). `at` is [x, z]; `half` is
// [x, z]; `turn` a yaw.
export const DRESS = {
  patch: { at: [0, 2.6], half: [5.2, 7.75] },
  mark: { at: [0, 1.0], r: 2.6 },
  bar: { at: [-3.9, 6.2], half: [1.2, 0.22] },
  stripe: { z: 10.6, half: 9.5, wide: 0.45 },
  tanks: { at: [-8.2, -5.6], r: 0.85, long: 2.2 },
  cart: { at: [-4.6, 6.6], half: [0.55, 0.38], high: 1.05, turn: 0.35 },
  hose: [[-3.80, 6.00], [-1.0, 5.4], [2.0, 4.6], [3.30, 2.80]],
};

// Outside, in the hull's coordinates. The deck; the stair's treads on its band and the platform's
// deck at its head, so the stair's sides and the deck's edges are walls by the step rule; past the
// gate, the strip the feet cross it on while the canopy is up. The pod (its belly 0.15 m up), the
// blades, the wings outboard of the blades (their undersides are everywhere under a head), the
// platform's column, lift and deck, the stair's stringers, the tanks and the cart are blocks.
// Boarding brings the owner to stand off the left bow, 2.2 m out from the gate and 10.7 m ahead of
// it, where the line to the gate passes inboard of the left blade's fore point and clear of the
// platform: the chisel nose, the canopy, the left blade and wing, and the platform on the right.
const onTread = (x, z) => x >= STAND.gate && x <= STAND.outer && z >= STAND.z0 && z <= STAND.z1;
const onStair = (x, z) => z >= STAIR.z0 && z <= STAIR.z1 && x > STAIR.head && x <= STAIR.foot;
const inGate = (x, z) => x >= STAND.gate - 0.3 && x < STAND.gate && Math.abs(z - THRESHOLD.ship[2]) < THRESHOLD.half;
// The wing's planform outboard of the blade, in three boxes either side: [x, z] middles and halves.
const WING_BLOCKS = [[[3.85, -0.05], [0.71, 1.40]], [[5.60, -1.20], [1.05, 1.00]], [[7.50, -2.15], [0.90, 0.55]]];
const SIDES = [STAIR.z0 - 0.05, STAIR.z1 + 0.05];
const BLADE_Z = [BLADE.rows[0][0], BLADE.rows[BLADE.rows.length - 1][0]];
export const PORCH = {
  stand: [3.6, 1.7, 13.0],
  look: [0.3, 3.6, 0.8],
  floor(x, z, open = 0) {
    if (inGate(x, z)) return open >= 0.6 ? DECK : null;
    if (onTread(x, z)) return DECK;
    if (onStair(x, z)) return stairY(x);
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, (TAIL + 5.6) / 2], half: [1.40, (5.6 - TAIL) / 2], high: 1 },
    { kind: 'rect', at: [0, (5.6 + NOSE) / 2], half: [0.75, (NOSE - 5.6) / 2], high: 1 },
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * BLADE.x, (BLADE_Z[0] + BLADE_Z[1]) / 2], half: [0.88, (BLADE_Z[1] - BLADE_Z[0]) / 2 + 0.03], high: 1 })),
    ...[-1, 1].flatMap((side) => WING_BLOCKS.map(([[x, z], half]) => ({ kind: 'rect', at: [side * x, z], half, high: 1 }))),
    { kind: 'rect', at: [(STAND.inner + STAND.outer) / 2, (STAND.z0 + STAND.z1) / 2], half: [(STAND.outer - STAND.inner) / 2, (STAND.z1 - STAND.z0) / 2], high: 1 },
    ...SIDES.map((z) => ({ kind: 'rect', at: [(STAIR.head + STAIR.foot) / 2 + 0.05, z], half: [(STAIR.foot - STAIR.head) / 2 + 0.05, 0.05], high: 1 })),
    { kind: 'rect', at: DRESS.tanks.at, half: [DRESS.tanks.long / 2 + 0.1, 3 * DRESS.tanks.r], high: 1 },
    { at: DRESS.cart.at, r: Math.hypot(...DRESS.cart.half) + 0.05, high: 1 },
  ],
  via: [[7.5, 1.7, 15.0], [5.4, 1.7, 14.2]],
  away: 18,
  hint: 'Climb the work platform to the cockpit, or press F to raise the canopy',
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  cockpit: 18000,                                   // the platform's sill and the cockpit: tub, consoles, seat, canopy, HUD, screens, the window
  combat: 2000,                                     // shared cockpit zone, for target and impact effects
  entry: 800,                                       // what is built round the hull outside while boarding
  seen: 20000,
};
export const AREAS = {
  cockpit: [SILL, SEAT],
  combat: [],
};
export const DOORWAYS = { cockpit: [], combat: [] };
export const PLAN = { climb: 0.45, eye: 1.58, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };
