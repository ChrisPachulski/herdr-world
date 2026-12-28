// The Wasp's floor plan: the runabout's measurements, where the owner stands outside, the hook-on
// ladder on the port sill, the doorway at the open side of the raised canopy, and the three areas
// of the inside: the cockpit, the wing walk with the avionics bay behind the seat, and the port
// engine at the outer end of the beam. Every file in this folder reads its measurements from here
// and none changes them; wasp.js puts the plan together. design.md (in the ship's scratch folder)
// says which reference frame each measure follows.
//
// An original design: a slim pod deepest at the seat, a waist behind the cockpit narrowing into a
// tail boom with one fin and a small T tailplane, a one-piece canopy hinged at its back edge, and
// a cross beam swept forward from behind the cockpit carrying an engine nacelle at each end. It is
// about 9.3 m from the pitot's tip to the tail lamp, 7.5 m over the nacelles and 2.9 m tall, and it
// sits low on short tricycle gear: the belly 0.70 m off the deck and the sill 1.65 m, five steps
// up. The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the
// same point of the room. Metres, +z the nose, +y up, the deck at y = 0, +x port (the pilot's
// left). A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 looks
// toward -x (starboard).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

// ---- the hull ----

// The pod's cross-sections from nose to boom: z, height of its middle, half-width, height above and
// below the middle. kit.js lofts them with a rounded-square section (kit.js SQUARE) and reads the
// skin from them (section, flank). Deepest and widest at the seat; the top rises to the coaming at
// the windscreen's foot, drops to the sill along the open cockpit, rises again to the turtle deck
// at the canopy's hinge, and the waist pinches in behind the beam into the boom.
export const BODY = [
  [3.05, 1.12, 0.03, 0.03, 0.03],                   // the nose tip, where the pitot's root is
  [2.85, 1.12, 0.19, 0.18, 0.20],
  [2.50, 1.14, 0.34, 0.32, 0.35],
  [2.00, 1.17, 0.48, 0.45, 0.45],
  [1.45, 1.20, 0.56, 0.58, 0.50],                   // the windscreen's foot: the coaming at 1.78
  [0.80, 1.17, 0.62, 0.48, 0.47],                   // the sill at 1.65, the belly at 0.70
  [0.20, 1.18, 0.62, 0.47, 0.48],
  [-0.45, 1.21, 0.58, 0.59, 0.46],                  // the canopy's hinge: the turtle deck at 1.80
  [-1.10, 1.26, 0.46, 0.48, 0.40],
  [-1.75, 1.32, 0.30, 0.32, 0.27],                  // the waist
  [-2.30, 1.36, 0.19, 0.19, 0.18],                  // into the boom
];
export const NOSE = BODY[0][0];
// The cockpit opening cut in the top of the pod: from the canopy's back edge to the windscreen's
// foot, everything over the sill is open, and the canopy closes it.
export const OPENING = { z0: -0.45, z1: 1.45, sill: 1.65 };
// The strake: a flat shelf along each flank at the walk's height, from the waist forward to just
// aft of the ladder, where it merges into the beam's faired root. Its top is the wing walk.
export const WALK_Y = 1.42;
export const STRAKE = { y: WALK_Y, out: 0.80, z0: -1.10, z1: 0.20, thick: 0.06 };
// The tail boom: a tube from the waist to the tail cone, rising a little, and the tail lamp's cone.
export const BOOM = { z0: -2.30, z1: -5.05, r0: 0.18, r1: 0.11, y0: 1.36, y1: 1.46, cone: -5.25 };
// The fin on the boom, as a [z, y] outline (leading edge swept back), its thickness, the rudder's
// hinge line, and the small tailplane across its top (the T-tail of frames 01 and 03): its half
// span and its root and tip chords as [front z, back z].
export const FIN = {
  outline: [[-3.85, 1.55], [-5.05, 1.55], [-5.17, 2.70], [-4.55, 2.70]],
  thick: 0.08,
  rudder: -4.80,
  plane: { y: 2.72, half: 0.85, root: [-4.45, -5.17], tip: [-4.78, -5.10], thick: 0.05 },
};
// The pitot boom from the nose tip, with its root fairing.
export const PITOT = { root: [0, 1.12, NOSE], tip: [0, 1.12, NOSE + 1.0], r: 0.022, collar: 0.07 };
// The low glazed nose window of the lifting bodies (frames 07, 19, 20, 42): a band of glass round
// the chin, both sides and the front, z0 to z1 and y0 to y1. The nose bay behind it holds
// instruments, wiring and the nose leg's well, seen from the deck through it.
export const NOSE_WINDOW = { z0: 2.05, z1: 2.70, y0: 0.86, y1: 1.06 };
// The anti-glare panel on the nose's upper skin ahead of the windscreen (frame 07), from the
// coaming forward to z1.
export const GLARE = { z0: 1.45, z1: 2.55 };

// Canopy sections from back to front: z, half-width at the sill, sill height, crown above the
// sill. One piece of tinted glass from the back edge on the hinge to the windscreen's foot at the
// coaming; the crown 0.69 m over the sill, 0.31 m over the seated eye, as the Cri-Cri's bubble
// stands (frames 01, 04, 05).
export const BUBBLE = [
  [-0.45, 0.40, 1.80, 0.04],
  [-0.20, 0.52, 1.72, 0.32],
  [0.20, 0.58, 1.665, 0.62],
  [0.55, 0.58, 1.65, 0.69],
  [0.95, 0.56, 1.66, 0.52],
  [1.25, 0.50, 1.70, 0.30],
  [1.45, 0.40, 1.78, 0.04],
];
// The canopy's hinge along its back edge, how far it swings up (radians: 77 degrees, as high as
// frame 17's), and its one hoop across the middle (frames 01, 04, 05).
export const HINGE = [0, 1.80, -0.45];
export const OPEN = 1.35;
export const HOOP = 0.55;
// The gas strut that lifts the canopy: from the turtle deck behind the hinge to the canopy's frame,
// either side of the headbox (frame 32), in the hull and measured from the hinge.
export const STRUT = { foot: [0.30, 1.70, -0.95], head: [0.32, 0.12, 0.70] };

// The beam, swept forward from behind the cockpit to the nacelles: its planform on the port side as
// [x, z] (the faired root along the strake, the leading edge out to the tip, the tip chord, the
// trailing edge back to the root fillet), its middle height and thickness at the root and at the
// tip. The starboard side is its mirror. Its top is level at WALK_Y.
export const BEAM = {
  plan: [[0.55, 0.20], [1.10, 0.18], [3.06, 0.32], [3.06, -0.30], [1.40, -0.92], [0.55, -1.10]],
  root: { x: 0.55, y: 1.30, thick: 0.24 },
  tip: { x: 3.06, y: 1.36, thick: 0.13 },
};
// The bracing strut under each side of the beam, from the beam's underside to the pod's lower flank.
export const BRACE = { from: [2.20, 1.27, -0.02], to: [0.50, 0.92, -0.45], r: 0.035 };

// Each engine nacelle: its middle across and up, its radius, where its nozzle and intake end, the
// intake lip's inner radius and depth to the fan face, the nozzle's throat, and the cowl over its
// top and inboard side that lifts on a hinge along the top (port side only works: the bays part).
// Shorter than the pod and two thirds of its width (the audit), the intakes 1.75 m ahead of the eye
// so they sit in the corners of the canopy's view.
export const POD = {
  x: 3.40, y: 1.36, r: 0.34, z0: -0.85, z1: 2.05,
  lip: 0.27, fan: 0.30,                             // the intake's inner radius, and how deep the fan face sits inside the lip
  throat: 0.21, petals: 12,                         // the nozzle's throat radius and its petals
};
export const COWL = { z0: -0.20, z1: 1.30, from: 0, to: Math.PI / 2, open: 1.55 };  // angles round the pod: 0 its top, PI / 2 its inboard side

// The landing gear, low and short (frames 01-03, 08, 10): the nose leg under the chin, raked
// forward, folding forward into the chin; the mains under the nacelles, folding up into wells in
// their undersides. [x, z] on the deck, the height its strut meets the hull, the wheel's radius and
// width, and the point each folds into.
export const GEAR = {
  nose: { at: [0, 2.20], top: 0.78, r: 0.17, w: 0.10, rake: 0.25, into: [0, 0.92, 2.40] },
  main: { at: [POD.x, 0.10], top: POD.y - POD.r, r: 0.22, w: 0.12, into: [POD.x, 1.10, 0.10] },
};

// The lamps: the navigation lamps on the nacelles' outboard sides, red on the port (+x, the pilot's
// left) and green on the starboard; the white tail lamp on the tail cone; the red anti-collision
// beacon on the fin's tip; the landing lamp on the nose leg.
export const LAMPS = {
  port: { at: [POD.x + POD.r + 0.02, POD.y, 0.45], color: '#FF4B3E' },
  starboard: { at: [-(POD.x + POD.r + 0.02), POD.y, 0.45], color: '#52FF8A' },
  tail: { at: [0, BOOM.y1, BOOM.cone - 0.02], color: '#F4F6FF' },
  beacon: { at: [0, 2.80, -4.85], color: '#FF3A2A' },
  landing: { at: [0, 0.55, 2.30], color: '#FFF4DC' },
};

// The service openings on the hull, which the bays part moves: the avionics and baggage hatch on
// the turtle deck behind the canopy's hinge, hinged along its starboard edge so it opens toward the
// wing walk, and the port cowl (COWL). The hull leaves both holes open and the bays part lids them.
export const HATCH = { z0: -1.45, z1: -0.80, half: 0.28, deep: 0.36, open: 1.9 };

// The outside canopy release under the RESCUE arrow on the port flank, ahead of the ladder: a small
// square access door and the T-handle behind it, which the boarding pulls (frames 17, 22, 23).
export const RELEASE = { at: [0.58, 1.36, 1.22], size: 0.12 };

// ---- the way in ----
export const SILL = OPENING.sill;                   // the cockpit's port sill and the ladder's head
export const SEAT_PAN = 1.22;                       // the seat cushion
// The hook-on boarding ladder on the port sill, ground equipment left on the berth (frames 15, 16,
// 22, 29): its band along z, x of its head platform's outer edge and of its feet on the deck, and
// how many risers from the deck to the sill. It rises toward -x at about 61 degrees, its hooks over
// the sill, its stand-offs on the strake's edge.
export const LADDER = { z0: 0.38, z1: 0.98, head: 1.02, foot: 1.92, risers: 5 };
LADDER.rise = SILL / LADDER.risers;                               // 0.33
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;       // 0.18
LADDER.rail = 0.04;                                               // how far in from the band's edges its stringers stand
// The tread's height at x along the ladder: 0 at its foot, SILL at its head.
export const ladderY = (x) => Math.min(SILL, Math.max(0, Math.floor((LADDER.foot - x) / LADDER.tread + 1e-9) * LADDER.rise));
export const LANDING = { x0: 0.62, x1: LADDER.head };  // the head platform, hooked over the sill
// The grip-faced plate the head platform carries over the sill, from just inside the tub's wall to
// its outer edge and from the wing walk's front to the coaming: everything the feet stand on at the
// sill is drawn on it.
export const SILL_PLATE = { x0: 0.47, x1: LADDER.head, z0: 0.18, z1: 1.05 };

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the release door
// at the RESCUE arrow flips open and the T-handle pulls out, the latch hooks along both sills turn
// free, then the canopy swings up on its strut.
export const TIMING = {
  release: [0.0, 0.2],
  latches: [0.12, 0.28],
  canopy: [0.25, 0.92],
};

// ---- the seat and the tub ----
// The seated eye 0.81 m over the cushion, 0.38 m over the sill, looking a little down over the
// nose (frames 01, 11, 25: the head alone over the sill).
export const HELM = { eye: [0, 2.03, 0.30], look: [0, 0.90, 20.30] };
// The seat: the cushion from back to front, its height and half-width, the back's foot and how far
// it leans back (radians), and the headbox's top (frames 31, 42, 43).
export const SEAT = { back: 0.24, front: 0.72, pan: SEAT_PAN, half: 0.24, lean: 0.26, top: 2.14 };
// Where the owner stands on getting up: on the sill plate beside the coaming, out of the arc the
// canopy swings through (0.17 m clear of the eye), inboard of the doorway's plane, and inside the
// ladder's band (z 0.38 to 0.98), so the first step to port goes out through the doorway and down
// the ladder. Stood further fore, the walk aft to the band lets a slow frame carry the feet past
// its aft edge, where the doorway's plane is crossed onto the head platform and never out. The
// seat itself, as the seat's control and the way aboard (boarding.js) both use it.
export const STAND = [0.55, SILL, 0.76];
export const SEATED = { eye: HELM.eye, look: HELM.look, helm: true, stand: STAND, open: true };
// The tub under the open cockpit: its floor, inside half-width, the bulkhead behind the seat, the
// panel's face (leaning back), its top under the glare shield, the glare shield's top, and the
// footwell under the panel with the pedals.
export const TUB = { floor: 0.95, half: 0.50, rear: -0.15, panel: 1.22, top: 1.70, shield: 1.76, well: 1.60 };
// The side consoles at hip height: their top, inner and outer edges, and their run fore and aft.
export const CONSOLE = { y: 1.36, inner: 0.27, outer: 0.50, z: [0.30, 1.08] };
// The centre stick's pivot, at its boot on the floor between the knees, and the rudder pedals.
export const STICK = [0, 0.98, 0.95];
export const PEDALS = { x: 0.16, y: 1.06, z: 1.42 };
// The sessions screen on the panel's right, which the room's monitor is.
export const STATUS = [-0.24, 1.50, 1.20];

// ---- the doorway ----
// The doorway is the open side of the raised canopy, facing port (out, a bearing) over the ladder's
// head. `hollow` is the space under the raised canopy behind it. The opening spans z 0.26 to 1.10.
// The ladder under it is 0.60 m wide, and only over the ladder is there a tread to step out onto,
// so that is the part of the doorway the feet go through (`walk`, z 0.38 to 0.98). Past the
// ladder's sides the head platform is the room's own floor, and the step aft and outboard onto
// the wing walk, round the raised canopy's front, is beside the way out and never through it:
// the 0.20 m of sill from the plate's aft edge (0.18) to the ladder. With the whole opening taken
// for the way out, those sides were walls and 8 cm of that was left.
export const THRESHOLD = {
  ship: [LANDING.x0, SILL, 0.68],
  room: [LANDING.x0, SILL, 0.68],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  walk: (LADDER.z1 - LADDER.z0) / 2,
  high: 2.0,
  hollow: { wide: 0.6, high: 1.0, deep: 0.6 },
};

// ---- the inside ----
// Three areas. The cockpit: the sill strip just inside the doorway, running on over the ladder's
// head platform so the step out is a level one, and the seat pan a step down from it. Standing on
// the seat pan before sitting is what real pilots do (frame 16); there is no footwell area, since
// standing in it would put the head inside the shut canopy. The wing walk: a step down aft of the
// sill onto the strake and the beam's faired root, from which the avionics hatch on the turtle
// deck is opened; and a 0.44 m walk out along the beam's top. The port engine: the beam's outer end
// beside the port nacelle, where its cowl lifts. The wing walk and the engine are one zone, drawn
// together, seen from the cockpit through the doorway at the sill's aft edge.
export const COCKPIT = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cockpit',
  budget: 14000,
  lights: 2,
  spawn: { at: [0.62, SILL, 0.68], facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [0.835, 0.615], half: [0.185, 0.435], y: SILL },                     // the ladder's head platform, outboard of the canopy's rail
    { kind: 'rect', at: [0.56, 0.615], half: [0.09, 0.435], y: SILL, door: true },           // the sill plate under the rail, with the canopy up
    { kind: 'rect', at: [0.345, 0.5125], half: [0.125, 0.0925], y: CONSOLE.y, door: true },  // the step down: the left console's flat aft panel
    { kind: 'rect', at: [0, 0.48], half: [0.22, 0.22], y: SEAT_PAN },                        // the seat pan
  ],
  anchors: {
    seat: { at: [0, SEAT_PAN, 0.48], facing: Math.PI },
    sill: { at: [0.62, SILL, 0.68], facing: Math.PI / 2 },
  },
};
export const WINGWALK = {
  id: 'wingwalk',
  name: 'Wing walk',
  zone: 'bays',
  budget: 11000,
  lights: 1,
  spawn: { at: [1.05, WALK_Y, -0.45], facing: -Math.PI / 2 },
  shapes: [
    { kind: 'poly', points: [[0.80, 0.18], [1.02, 0.18], [1.38, -0.20], [1.38, -0.80], [0.80, -0.98]], y: WALK_Y },  // inside the beam's edges and clear of the raised canopy
    { kind: 'path', points: [[1.25, -0.60], [2.10, -0.30]], half: 0.18, y: WALK_Y },
  ],
  anchors: {
    hatch: { at: [0.95, WALK_Y, -1.05], facing: -Math.PI / 2 },
  },
};
export const NACELLE = {
  id: 'nacelle',
  name: 'Port engine',
  zone: 'bays',
  budget: 11000,
  lights: 1,
  spawn: { at: [2.75, WALK_Y, 0.0], facing: Math.PI / 2 },
  shapes: [
    { kind: 'path', points: [[2.05, -0.32], [2.78, -0.06]], half: 0.22, y: WALK_Y },
    { kind: 'rect', at: [2.80, 0.0], half: [0.20, 0.26], y: WALK_Y },
  ],
  anchors: {
    cowl: { at: [2.80, WALK_Y, 0.30], facing: -Math.PI / 2 },
  },
};
// Where the sill steps down aft onto the wing walk: zones are drawn through it.
export const ROOT = { id: 'root', between: ['cockpit', 'wingwalk'], at: [0.86, WALK_Y, 0.20], span: [0.4, 2.0], facing: 0 };

// ---- outside ----
// Outside, in the hull's coordinates. The deck; the ladder's treads on its band and its head
// platform, so the ladder's sides are walls by the step rule. Under-head parts are blocks: the
// pod's belly, the boom, the beam and its braces, the nacelles, the gear legs, the pitot, the
// ladder's stringers beside its low treads (so they are not stepped onto from the side), and the
// chocks. Boarding brings the owner round the port nacelle's intake to stand off the port bow
// between it and the pod, on the ladder's line, 2.1 m out from the sill: the canopy, the ladder,
// the RESCUE arrow and the nacelle's intake beside them.
const onLadder = (x, z) => z >= LADDER.z0 && z <= LADDER.z1 && x >= LANDING.x0 - 0.2 && x < LADDER.foot;
const STRINGERS = [LADDER.z0 + LADDER.rail, LADDER.z1 - LADDER.rail];
export const PORCH = {
  stand: [2.70, 1.7, 0.83],
  look: [0.2, 2.1, 0.68],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return ladderY(x);
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, 0.40], half: [0.62, 2.70], high: 1 },                                     // the pod, its belly under the head
    { kind: 'rect', at: [0, -0.45], half: [STRAKE.out, 0.65], high: 1 },                              // the strakes along its flanks
    { kind: 'rect', at: [0, -3.75], half: [0.20, 1.50], high: 1 },                                    // the boom and the fin
    { kind: 'rect', at: [0, 3.55], half: [0.08, 0.50], high: 1 },                                     // the pitot
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * 1.80, -0.36], half: [1.25, 0.72], high: 1 })),  // the beam and its braces
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * POD.x, (POD.z0 + POD.z1) / 2], half: [POD.r + 0.04, (POD.z1 - POD.z0) / 2 + 0.05], high: 1 })),
    { at: GEAR.nose.at, r: 0.25, high: 1 },
    ...STRINGERS.map((z) => ({ kind: 'rect', at: [(LADDER.head + LADDER.foot) / 2 + 0.05, z], half: [(LADDER.foot - LADDER.head) / 2 + 0.05, 0.03], high: 1 })),
  ],
  via: [[7.0, 1.7, 7.0], [2.60, 1.7, 3.60]],
  away: 16,
  hint: 'Climb the ladder to the sill, or press F to pull the canopy release',
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  cockpit: 14000,                                   // the tub, seat, panel, consoles, stick and throttles, the canopy from inside, the window
  bays: 22000,                                      // the wing walk, the avionics bay and the port engine under its cowl, and their window
  entry: 800,                                       // what is built round the hull outside while boarding
  seen: 36000,
};
// What the hull's own files may spend, all together under the contract's 12,000: the hull, the
// way aboard, the markings, the bays' lids and the nose bay, and the plumes.
export const HULL_BUDGET = {
  hull: 6400,
  aboard: 2600,
  markings: 1000,
  outside: 1300,
  burn: 600,
};
