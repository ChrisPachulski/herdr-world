// The Lancer's floor plan and measurements: the hull's sections and the parts hung on it, the canopy
// and the ladder that are the way in, the seat and the tub, where the owner stands outside, the
// doorway at the open side of the raised canopy and the two areas of the inside. Every file in this
// folder reads its measurements from here and none changes them; lancer.js puts the plan together.
//
// The Lancer is an original design: a single-seat space interceptor with a needle nose, canards
// over side intakes, forward-swept wings with a cannon at each tip, one fin in its red and one big
// engine. Real canard deltas are its references (the Gripen above all), built at about 1.3 times a
// Gripen: 18.9 m from the pitot to the nozzle, 12.6 m across the cannon, 5.55 m to the fin tip, the
// sill 2.8 m off the deck. The cockpit, the seat and the ladder are at true human size.
//
// The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z the nose, +y up, the deck at y = 0. Facing +z the pilot's left is
// +x: +x is port, -x is starboard. A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z
// (forward), PI / 2 looks toward -x (starboard), -PI / 2 toward +x (port).
//
// It is cockpit only, as the Arwing and the Invisible Jet are. The way in: a door in the port flank
// swings open on its aft edge, the boarding ladder slides out of its well, rises, hooks its step
// plate over the port sill and telescopes down to the deck; the canopy swings up and over on its
// starboard hinge. The owner climbs the ladder onto the step plate, crosses the open side of the
// canopy onto the port sill, takes the grab handle on the windscreen arch and climbs down into the
// seat. Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

///////////////
// The fuselage
///////////////

// Sections from tail to nose: [z, cy, a, up, down, nUp, nDown]. Each is a superellipse: half-width
// a at the height cy of its widest point, `up` to its top and `down` to its belly, with exponent
// nUp over the top half and nDown under it (2 is an ellipse; higher is squarer). The tail closes
// round the nozzle as a rounded square (the Lancer's boxed tail, flush now, never proud); the body
// is widest over the engine and the merged intake ducts; it narrows to a waist where the intakes
// stand off it; it is flat-topped at the cockpit so the canopy's sill lies along its shoulder; the
// forward fuselage slopes down from the windscreen so the nose is seen over the glare shield; and
// the radome from z 5.9 is a long round cone, longer than the cockpit.
export const BODY = [
  [-8.60, 2.12, 0.76, 0.72, 0.72, 2.8, 2.8],       // the nozzle shroud's lip
  [-7.60, 2.11, 0.82, 0.78, 0.76, 3.0, 3.0],
  [-6.20, 2.09, 0.90, 0.84, 0.78, 3.2, 3.2],
  [-4.40, 2.06, 0.98, 0.88, 0.80, 3.2, 3.4],       // over the main gear
  [-2.60, 2.04, 1.00, 0.88, 0.80, 3.2, 3.4],       // the compressor face; the intake ducts have merged
  [-1.40, 2.04, 0.88, 0.86, 0.80, 3.4, 3.2],       // the wing root's leading edge
  [0.30, 2.05, 0.76, 0.83, 0.80, 4.0, 3.0],        // the waist, inboard of the intakes
  [1.30, 2.06, 0.78, 0.80, 0.82, 5.0, 3.0],        // the intake lips
  [2.40, 2.08, 0.80, 0.74, 0.84, 6.0, 3.2],        // the seat
  [3.30, 2.10, 0.80, 0.72, 0.84, 6.0, 3.2],        // the windscreen arch
  [4.25, 2.08, 0.72, 0.62, 0.78, 3.6, 3.0],        // the windscreen's foot
  [5.00, 2.06, 0.66, 0.54, 0.70, 2.8, 2.8],        // over the nose gear
  [5.90, 2.04, 0.57, 0.48, 0.58, 2.3, 2.4],        // the radome's break line
  [6.70, 2.04, 0.46, 0.40, 0.46, 2.0, 2.2],
  [7.50, 2.05, 0.32, 0.28, 0.32, 2.0, 2.0],
  [8.30, 2.06, 0.14, 0.13, 0.14, 2.0, 2.0],
  [8.80, 2.07, 0.01, 0.01, 0.01, 2.0, 2.0],        // the radome's tip
];
export const NOSE = 8.80;                          // the radome's tip
export const TAIL = -8.60;                         // the shroud's lip, where the nozzle's petals start
export const RADOME = 5.90;                        // the radome's break line
export const PITOT = { from: 8.62, to: 9.55, r: 0.022 };   // the probe on the radome's tip

// The section at z, every column a Catmull-Rom curve through BODY's rows, so the skin has no kinks.
export function section(z) {
  const rows = BODY;
  const last = rows.length - 1;
  const at = clamp(z, rows[0][0], rows[last][0]);
  let i = 0;
  while (i < last - 1 && at > rows[i + 1][0]) i += 1;
  const [p0, p1, p2, p3] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(last, i + 2)]];
  const s = (at - p1[0]) / (p2[0] - p1[0]);
  const mix = (c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * s + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * s * s + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * s * s * s);
  const [lo, hi] = [Math.min(p1[2], p2[2]), Math.max(p1[2], p2[2])];
  return {
    z: at,
    cy: mix(1),
    a: Math.max(0.005, Math.min(hi + 0.06, Math.max(lo - 0.06, mix(2)))),
    up: Math.max(0.005, mix(3)),
    down: Math.max(0.005, mix(4)),
    nUp: Math.max(2, mix(5)),
    nDown: Math.max(2, mix(6)),
  };
}

// A point of the skin at z, `turn` round the section: 0 on top, PI / 2 on the port side (+x), PI
// under the belly, -PI / 2 starboard. Every file that hangs something on the hull reads it here.
export function onSkin(z, turn) {
  const s = section(z);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const top = cos >= 0;
  const n = top ? s.nUp : s.nDown;
  const x = s.a * Math.sign(sin) * Math.abs(sin) ** (2 / n);
  const y = s.cy + (top ? s.up : s.down) * Math.sign(cos) * Math.abs(cos) ** (2 / n);
  return [x, y, s.z];
}

// The skin's half-width at height y at z (0 above the top or under the belly).
export function halfAt(z, y) {
  const s = section(z);
  const k = y >= s.cy ? (y - s.cy) / s.up : (s.cy - y) / s.down;
  const n = y >= s.cy ? s.nUp : s.nDown;
  return k >= 1 ? 0 : s.a * (1 - k ** n) ** (1 / n);
}

// The height of the skin's top, and of its belly, at z and x (null outside the section).
export function topAt(z, x) {
  const s = section(z);
  const k = Math.abs(x) / s.a;
  return k > 1 ? null : s.cy + s.up * (1 - k ** s.nUp) ** (1 / s.nUp);
}
export function bellyAt(z, x) {
  const s = section(z);
  const k = Math.abs(x) / s.a;
  return k > 1 ? null : s.cy - s.down * (1 - k ** s.nDown) ** (1 / s.nDown);
}

// The dorsal spine: a narrow rounded fairing on top of the body from the canopy's rear arch to the
// fin's root, [z, top, half-width at its foot]. It meets the canopy's rear row exactly and runs
// into the fin's root fillet; the airbrake and the access panels lie in it.
export const SPINE = [
  [1.10, 3.20, 0.48],
  [0.40, 3.12, 0.42],
  [-1.40, 3.06, 0.36],
  [-3.20, 3.03, 0.32],
  [-4.70, 3.00, 0.26],
];

///////////////
// The canopy and the windscreen (boarding.js builds both on the hull; cockpit.js lines them inside)
///////////////

export const SILL = 2.80;                          // the cockpit sill, both sides: the canopy's base and the top of the ladder
// The hinged bubble, [z, half-width at the sill, crown] from its rear arch on the spine to its
// front arch against the windscreen. The crown stands 0.30 m over the seated pilot's helmet.
export const CANOPY = [
  [1.10, 0.48, 3.20],
  [1.70, 0.58, 3.50],
  [2.50, 0.60, 3.56],
  [3.35, 0.58, 3.44],
];
// The fixed windscreen, [z, half-width at its base, crown], from the front arch down to its foot
// on the nose. Its base lies on the skin (topAt), so it is not listed.
export const WINDSCREEN = [
  [3.35, 0.58, 3.44],
  [3.85, 0.52, 3.12],
  [4.25, 0.36, 2.73],
];
export const ARCH = 3.35;                          // the windscreen's arch, where the bubble closes on it
// The canopy's section is a superellipse of this exponent from sill to crown: a full bubble.
export const BUBBLE = 2.4;
// The hinge: along the canopy's starboard base edge, parallel to z. The canopy swings up about it
// and over to starboard, away from the ladder on the port side, and stands at OPEN, a little past
// upright (frames 20, 21).
export const HINGE = [-0.60, SILL, 0];
export const OPEN = 1.75;

// The half-width of the glass at z along the canopy and the windscreen (0 outside them).
export function glassHalf(z) {
  const rows = [...CANOPY, ...WINDSCREEN.slice(1)];
  if (z < rows[0][0] || z > rows[rows.length - 1][0]) return 0;
  let i = 0;
  while (i < rows.length - 2 && z > rows[i + 1][0]) i += 1;
  const k = (z - rows[i][0]) / (rows[i + 1][0] - rows[i][0]);
  return rows[i][1] + (rows[i + 1][1] - rows[i][1]) * k;
}
// Where the hull's top is open under the glass: the cockpit opening the tub is seen through. The
// hull loft leaves its faces out here (hull.js), and the under-glass set fills it from outside.
export const opening = (x, z) => z > CANOPY[0][0] + 0.05 && z < WINDSCREEN[2][0] - 0.05 && Math.abs(x) < glassHalf(z) - 0.03;

///////////////
// What hangs on the hull (hull.js and bays.js build these; the numbers are shared)
///////////////

// The two side intakes: D-shaped mouths under the canards, their flat side to the body, their lip
// at z `lip`, the mouth x0 to x1 out from the middle and y0 to y1 high. The inner wall stands
// `gap` off the body at every height, a diverter plate in the gap from z `diverter` aft. Each duct
// curves inward and up to the one compressor face at `face`; the cowls merge into the body at
// `merge`.
export const INTAKE = {
  lip: 1.30, x0: 0.90, x1: 1.50, y0: 1.32, y1: 2.40,
  gap: 0.08, diverter: 0.90, merge: -2.40,
  face: { z: -2.90, y: 2.06, r: 0.52 },
};
// The canards: one each side on the intake cowl's top, just behind and below the cockpit. Planform
// in [x, z]: the root's leading and trailing edge at x `root`, the tip's at x `tip`. Thickness at
// root and tip; dihedral in radians; the pivot they turn on.
export const CANARD = {
  y: 2.44, root: 1.02, tip: 2.90,
  rootLE: 1.00, rootTE: -0.38, tipLE: -0.15, tipTE: -0.70,
  thick: [0.10, 0.04], dihedral: 0.035, pivot: 0.25,
};
// The wings: forward-swept, the Lancer's own (its storyboard), with a thick root, a strake from the
// intake cowl and the cannon pods at the tips. Planform in [x, z]; chord plane y at the root,
// anhedral in radians, aerofoil thickness at root and tip; the two elevons along each trailing
// edge as shares of the span from the root, and their chord.
export const WING = {
  root: 0.88, tip: 5.80, y: 1.82, anhedral: 0.052,
  rootLE: -1.60, rootTE: -6.30, tipLE: 1.00, tipTE: -0.55,
  thick: [0.34, 0.10],
  elevons: [[0.05, 0.47], [0.50, 0.95]], chord: 0.55,
  strake: [[1.50, 0.20], [1.95, -1.05]],
};
// The chord plane's height at x out along the span.
export const wingY = (x) => WING.y - (Math.abs(x) - WING.root) * Math.tan(WING.anhedral);
// The fin: on the spine from its root's leading edge aft, [z, y] corners; thickness at root and
// tip; the rudder as the aft share of the chord.
export const FIN = {
  rootLE: [-4.70, 3.00], rootTE: [-8.40, 2.88], tipLE: [-7.60, 5.55], tipTE: [-8.80, 5.55],
  thick: [0.22, 0.08], rudder: 0.30,
};
// The nozzle: its middle, its petals from the shroud's lip at z0 to the exit at z1, their root
// radius, the exit's radius cold (dry, the petals closed) and in burner (wet, open), how many;
// how deep the flame holder rings and the turbine face sit (bays.js builds the inside, burn.js the
// petals and the plume).
export const NOZZLE = { y: 2.12, z0: -8.60, z1: -9.35, r0: 0.70, dry: 0.56, wet: 0.70, petals: 16, holder: -8.05, turbine: -7.30 };
// The cannon at each wing tip: the red pod, its middle x and y, its run in z and its half-size;
// the barrel's run in z and radius, and the muzzle brake.
export const CANNON = { x: 5.95, y: 1.56, pod: [-0.90, 0.90], half: 0.20, barrel: [0.90, 3.90], r: 0.07, brake: 0.28 };
// The stores: one missile each side on a pylon under the wing, middle x and z, length.
export const STORES = { x: 3.30, z: -2.40, long: 3.0, r: 0.09, y: 1.22 };
// The landing gear: the twin-wheeled nose leg and the two main legs, [x, z] on the deck; where each
// strut meets the hull (top), the wheels' radius and width; where each folds into (leg(g, into)).
export const GEAR = {
  nose: { at: [0, 5.00], wheels: [-0.17, 0.17], r: 0.30, w: 0.18, top: 1.36, into: [0, 1.62, 5.30], doors: [4.30, 5.70] },
  main: { at: [1.62, -3.40], r: 0.42, w: 0.26, top: 1.66, into: [1.05, 1.62, -3.40], well: [0.70, 1.35, -4.30, -2.50] },
};
// The lamps: red on the port (+x) cannon pod, green on the starboard, white on the fin's trailing
// tip, the red beacons on the spine and the belly, the taxi lamp on the nose leg.
export const LAMPS = {
  port: [CANNON.x + CANNON.half + 0.01, CANNON.y, 0.70],
  starboard: [-(CANNON.x + CANNON.half + 0.01), CANNON.y, 0.70],
  tail: [0, 5.30, -8.86],
  beacon: [0, 3.07, -0.60],
  belly: [0, 1.23, -1.60],
  taxi: [0, 0.95, 5.12],
};

///////////////
// The way in: the door, the well and the ladder on the port flank (boarding.js)
///////////////

// The well under the port sill beside the seat, ahead of the intake lip, and the door over it,
// hinged on its aft edge: z0 to z1 along, y0 to y1 up, how deep the well goes into the flank, and
// how far the door swings open, in radians.
export const WELL = { z0: 2.15, z1: 2.75, y0: 1.58, y1: 2.68, deep: 0.30, open: 1.95 };
// The ladder: its band along z (the rails stand just inside it), x of its head (the outboard end
// of the step plate that hooks over the sill) and of its foot on the deck, its risers and its
// sections, and x of the hooks that drop over the sill rail into the cockpit. Each
// rung stands in the middle of its tread, so the rails run from (foot - tread / 2, 0) up to
// (head - tread / 2, SILL), 64 degrees.
export const LADDER = { z0: 2.20, z1: 2.70, head: 0.92, foot: 2.28, risers: 8, sections: 4, hooks: 0.51 };
LADDER.rise = SILL / LADDER.risers;                                  // 0.35
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;          // 0.17
LADDER.mid = (LADDER.z0 + LADDER.z1) / 2;                            // 2.45
// The tread's height at x along the ladder: 0 at its foot, SILL on the step plate.
export const ladderY = (x) => Math.min(SILL, Math.max(0, Math.floor((LADDER.foot - x) / LADDER.tread + 1e-9) * LADDER.rise));

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open); shutting runs it
// back. The door swings open; the ladder slides out of its well, rises and hooks its plate over the
// sill, then telescopes down to the deck; the canopy swings up and over. The ladder is there to
// walk on from `walk`.
export const TIMING = {
  door: [0.00, 0.18],
  out: [0.14, 0.30],
  rise: [0.28, 0.46],
  reach: [0.44, 0.72],
  canopy: [0.40, 0.94],
  walk: 0.74,
};

///////////////
// The seat and the tub (cockpit.js and seat.js build these)
///////////////

// The seat: its reference point where the pan meets the back, the back's recline from upright, the
// pan's front edge and top, the headbox's top and half-width, the firing handle between the knees.
export const SEAT = {
  ref: [0, 2.20, 2.07],
  recline: 0.30,
  pan: { front: 2.52, top: 2.26, half: 0.24 },
  headbox: { top: 3.36, half: 0.22, deep: 0.26 },
  rails: [-0.16, 0.16],
  handle: [0, 2.31, 2.56],
};
// The eye seated, looking out over the nose, a little down. The nose shows over the glare shield
// at about -8 degrees, the glare shield cuts off at about -12.
export const HELM = { eye: [0, 3.02, 2.03], look: [0, 2.86, 22.03] };
// The tub: the heel floor, the floor under the seat, the rear bulkhead behind the headbox, the
// forward bulkhead behind the pedals, the inner half-width of its walls and the sill rail's inner
// and outer edge.
export const TUB = { floor: 1.86, under: 1.78, rear: 1.42, front: 3.30, wall: 0.54, rail: [0.52, 0.60] };
// The well sunk under the seat, the seat pad's floor: its floor height, its half-width and its rear end
// behind the seated eye (it runs forward to the step up to the heel floor). Nothing of the seat hangs
// into it: the seat's cross member and the catapult gun's foot (seat.js) end above the pad's headroom.
export const PIT = { floor: 1.425, half: 0.15, rear: 1.97 };
// The side consoles: their top, inner and outer edge either side, and their run in z.
export const CONSOLE = { top: 2.46, inner: 0.24, outer: 0.53, z: [1.85, 2.72] };
// The main panel: the screens' face in z, its height, its half-width and how far it leans back; the
// glare shield over it: its lip, its front under the arch, its top and half-width; the HUD on it.
export const PANEL = { face: 2.88, y: [2.30, 2.74], half: 0.40, tilt: 0.30 };
export const GLARE = { lip: 2.80, front: 3.30, top: 2.86, half: 0.42 };
export const HUD = { at: [0, 2.88, 3.02], w: 0.18, h: 0.20, tilt: 0.45 };
// What the hands work: the throttle on the left console, the side stick on the right, the canopy
// handle on the left sill aft, the gear lever on the panel's left wing; the grab handle on the
// windscreen arch's port foot that the climb in is worked by, the rail handle by the left hand
// that the climb out is; the right screen, which the room's monitor is; the mirrors on the arch.
export const THROTTLE = [0.40, 2.50, 2.30];
export const STICK = [-0.38, 2.50, 2.42];
export const CANOPY_HANDLE = [0.50, 2.72, 1.86];
export const GEAR_LEVER = [0.33, 2.58, 2.84];
export const GRAB = [0.55, 2.96, 3.28];
export const HANDLE = [0.52, 2.86, 2.02];
export const STATUS = [-0.24, 2.52, 2.86];
export const MIRRORS = [[0.24, 3.36, 3.31], [-0.24, 3.36, 3.31]];
// The cockpit's warm lamp, high under the canopy's crown and forward of the seat, so that it lights the
// headbox, the seat and the panel alike.
export const LAMP = { at: [0.05, 3.50, 2.25], color: '#FFE2C4', power: 2.2, reach: 2.6, decay: 1.6 };

///////////////
// The doorway: the open side of the raised canopy, on the ladder's step plate
///////////////

// The doorway faces +x (out, a bearing), over the ladder. It stands on the step plate 0.2 m out
// from the sill; the room behind it is the cockpit, seen live through the open canopy from the
// deck. The feet cross it on the plate at SILL.
export const THRESHOLD = {
  ship: [0.80, SILL, LADDER.mid],
  room: [0.80, SILL, LADDER.mid],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  high: 2.0,
  hollow: { wide: 0.84, high: 1.2, deep: 0.9 },
};

///////////////
// The inside
///////////////

// The yaw that looks from `from` toward `to`, as cabin.js measures it.
export const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));

// Where the climbs set the owner down, and the point over the console each climb goes by (to.from):
// on the sill beside the seat, in the seat (a pad in the well drawn under it, whose standing eye is 0.10 m
// over the seated one), and standing over the left console with a hand on the grab handle.
export const LANDING = { sill: [0.48, SILL, LADDER.mid], seat: [0, 1.425, 2.20], over: [0.32, 2.42, 2.36] };

// The two areas, both drawn in one zone. The sill: the step plate and the port sill rail inboard of
// the doorway, standing at sill height as a pilot does before stepping into the seat; a strip of it
// past the doorway is floor only while the doors are open, so the feet step out level onto the
// plate. The seat: the pad under the eye, reached only by the climbs (1.38 m under the sill is not
// a step).
export const SILL_AREA = {
  id: 'sill',
  name: 'Port sill',
  zone: 'cockpit',
  budget: 1000,
  lights: 0,
  spawn: { at: LANDING.sill, facing: facing(LANDING.sill, [0, SILL, LADDER.mid]) },
  shapes: [
    { kind: 'rect', at: [0.34, LADDER.mid], half: [0.20, 0.10], y: SILL },        // the sill step: the board across the console, drawn in cockpit.js
    { kind: 'rect', at: [0.67, LADDER.mid], half: [0.13, 0.25], y: SILL },        // the sill rail and the skin's shoulder outboard of it
    { kind: 'rect', at: [0.86, LADDER.mid], half: [0.06, 0.25], y: SILL, door: true },
  ],
};
export const SEAT_AREA = {
  id: 'seat',
  name: 'Cockpit',
  zone: 'cockpit',
  budget: 91700,
  lights: 2,
  spawn: { at: LANDING.seat, facing: Math.PI },
  shapes: [{ kind: 'rect', at: [0, 2.23], half: [0.14, 0.23], y: LANDING.seat[1] }],
  anchors: { seat: { at: LANDING.seat, facing: Math.PI } },
};

///////////////
// Outside
///////////////

// Outside, in the hull's coordinates. The deck; on the ladder's band, once it is down, its treads
// and the step plate at its head, so the ladder's sides are walls by the step rule; elsewhere the
// deck. The body, the intakes, the wings, the cannon, the stores, the gear and the ladder's feet
// are blocks. Boarding brings the owner to stand off the port side abeam the seat, 2.8 m from the
// doorway: the canopy, the ladder and the nose to the left.
const onLadder = (x, z) => z >= LADDER.z0 + 0.07 && z <= LADDER.z1 - 0.07 && x >= LADDER.hooks && x < LADDER.foot;
// The wing's planform in boxes either side, one for each 0.4 m of span, [x, z] middles and halves, each
// grown 0.5 m fore and aft and 0.1 m across, so the eye at 1.7 m (the wing's own height) never comes
// within the near plane of a face (the probe in lancer.test.mjs). The body in slices along z, each
// as wide as the skin is anywhere from belly to crown, and 0.25 m more.
const WING_BLOCKS = [];
for (let x0 = WING.root; x0 < WING.tip - 1e-9; x0 += 0.4) {
  const x1 = Math.min(WING.tip, x0 + 0.4);
  const along = (x, edge) => (WING[edge[0]] + (WING[edge[1]] - WING[edge[0]]) * (x - WING.root) / (WING.tip - WING.root));
  const front = Math.max(along(x0, ['rootLE', 'tipLE']), along(x1, ['rootLE', 'tipLE'])) + 0.5;
  const back = Math.min(along(x0, ['rootTE', 'tipTE']), along(x1, ['rootTE', 'tipTE'])) - 0.5;
  WING_BLOCKS.push([[(x0 + x1) / 2, (front + back) / 2], [(x1 - x0) / 2 + 0.1, (front - back) / 2]]);
}
const BODY_BLOCKS = [];
for (let z0 = -9.6; z0 < 9.6 - 1e-9; z0 += 0.5) {
  const wide = Math.max(...[z0, z0 + 0.25, z0 + 0.5].flatMap((z) => [1.1, 1.4, 1.7, 2.0, 2.4].map((y) => halfAt(z, y))));
  BODY_BLOCKS.push({ kind: 'rect', at: [0, z0 + 0.25], half: [wide + 0.25, 0.26], high: 1 });
}
export const PORCH = {
  stand: [3.60, 1.70, LADDER.mid],
  look: [0.10, 3.00, 2.35],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return open >= TIMING.walk ? ladderY(x) : null;
    return 0;
  },
  blocks: [
    ...BODY_BLOCKS,                                                                                    // the body, nozzle to radome, at head height
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * 1.22, -0.50], half: [0.75, 2.25], high: 1 })),  // the intakes and their cowls
    { at: [0, GEAR.nose.at[1]], r: 0.45, high: 1 },                                                   // the nose leg
    ...[-1, 1].map((side) => ({ at: [side * GEAR.main.at[0], GEAR.main.at[1]], r: 0.55, high: 1 })),  // the main legs
    ...[-1, 1].flatMap((side) => WING_BLOCKS.map(([[x, z], half]) => ({ kind: 'rect', at: [side * x, z], half, high: 1 }))),
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * CANNON.x, 1.55], half: [0.45, 2.85], high: 1 })),  // the cannon and their pods
    // The ladder's two flanks and the open door beside it: the eye (1.7 m) stays 0.16 m off the rails' outer faces.
    { kind: 'rect', at: [1.70, 1.83], half: [0.95, 0.21], high: 1 },
    { kind: 'rect', at: [1.70, 3.03], half: [0.95, 0.17], high: 1 },
    { kind: 'rect', at: [1.12, 1.90], half: [0.40, 0.30], high: 1 },                                  // the door's leaf, swung open
    ...[LADDER.z0 + 0.02, LADDER.z1 - 0.02].map((z) => ({ at: [LADDER.foot - LADDER.tread / 2, z], r: 0.06, high: 1 })),  // the ladder's feet
  ],
  via: [[7.0, 1.70, 13.0], [5.2, 1.70, 6.8]],
  away: 18,
  hint: 'Climb the ladder to the cockpit, or press F to open the canopy',
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add to the room, all zones together; what cockpit() adds
// round the hull while boarding; and the most any zone with the zones through its doorways may hold.
export const BUDGET = {
  cockpit: 71500,                                  // the tub, the panel, the consoles, the controls, the canopy and windscreen inside, the HUD
  seat: 21200,                                     // the ejection seat, its harness and handles, the pilot's own things
  entry: 600,                                      // what is built round the hull outside while boarding
  seen: 92700,
};
// The hull's 12,000 triangles (check.mjs), shared out between the files that build on it.
export const HULL_BUDGET = {
  hull: 5000,                                      // the skin, the radome, canopy fairing, canards, intake cowls, wings, fin, cannon, stores, markings, lamps
  bays: 3100,                                      // the gear and its wells and doors, the intake ducts, the nozzle's inside, the spine panels, the belly
  boarding: 1600,                                  // the door, the well, the ladder, the canopy and windscreen
  flight: 500,                                     // the nozzle's petals and the plume
  berth: 2700,                                     // chocks, the power cart and cable, intake blanks, the pitot cover, the deck lines, the drum
  underGlass: 550,                                 // what is seen of the cockpit through the shut glass from outside (cockpit.js 400, seat.js 150)
};

// The camera for any screen in the cockpit mapped with the view outside: under the nose, ahead.
export const SCREEN = { at: [0, 1.45, 6.2], look: [0, 1.45, 40] };
