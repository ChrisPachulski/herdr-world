// The Invisible Jet's floor plan: the jet's measurements, where the owner stands outside, the
// boarding ladder on the port side, the doorway at the open side of the raised canopy, and the
// one room of the inside, the cockpit. Every file in this folder reads its measurements from here
// and none changes them; invisiblejet.js puts the plan together.
//
// The jet is the one Wonder Woman 1984 (2020) flies out of the museum: a swing-wing strike jet
// (the film uses a Panavia Tornado airframe) with the wings spread, solid dark grey polished metal
// on the ground, made invisible by Diana during the take-off roll and invisible from then on. Its
// cockpit is the film's, not the Tornado's: two seats side by side under one long canopy, Diana
// on the left, Steve on the right with the stick. About 16.7 m from the probe to the nozzles,
// 13.9 m across the spread wings, 5.95 m to the top of the fin. The rooms are in the hull's own
// coordinates: scale 1, turn 0, so a point of the hull is the same point of the room. Metres, +z
// the nose, +y up, the deck at y = 0, +x port (Diana's side). A facing is a yaw: 0 looks toward
// -z (aft), PI looks toward +z (forward), PI / 2 looks toward -x (starboard).
//
// The way in: the jet's own boarding ladder, which folds out of the port flank under the cockpit
// as the canopy swings up on its rear hinge. The owner climbs it onto the canopy rail, crosses the
// open side of the cockpit onto the rail's inner strip, and steps down onto the seat cushions.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

///////////////
// The airframe
///////////////

// The nose: z of the pitot probe's tip, the radome's tip, and the joint where the dark radome
// meets the grey fuselage; the probe's radius.
export const NOSE = { probe: 9.75, tip: 8.8, radome: 7.05, r: 0.025 };

// The fuselage, nose to nozzles: [z, height of its middle, half-width, half-height, squareness].
// Squareness is the power of a superellipse round each station: 2 round (the radome and the
// round belly forward), 3 to 4.5 slab-sided (the twin-engine box aft). The intakes, the wing
// glove and the canopy are shapes of their own on top of these. The radome's middle droops below
// the fuselage's line toward its tip.
export const BODY = [
  [8.8, 2.3, 0, 0, 2],
  [8.4, 2.33, 0.2, 0.19, 2],
  [7.8, 2.38, 0.42, 0.4, 2],
  [7.05, 2.43, 0.62, 0.6, 2],
  [6.2, 2.46, 0.8, 0.76, 2.3],
  [5.3, 2.47, 0.92, 0.82, 2.6],
  [4.4, 2.45, 0.98, 0.84, 2.8],
  [3.2, 2.43, 1.0, 0.84, 3.0],
  [2.0, 2.45, 1.02, 0.86, 3.2],
  [0.5, 2.5, 1.05, 0.88, 3.5],
  [-1.5, 2.55, 1.08, 0.86, 4.0],
  [-3.5, 2.58, 1.12, 0.82, 4.5],
  [-5.5, 2.58, 1.12, 0.74, 4.5],
  [-7.25, 2.55, 1.08, 0.62, 4.0],
];
// The fuselage's middle, half-width, top, bottom and squareness at z, straight between the
// stations of BODY (the hull smooths its own loft).
export function bodyAt(z) {
  const last = BODY.length - 1;
  const at = (row) => {
    const [, cy, a, b, n] = row;
    return { z, cy, half: a, top: cy + b, bottom: cy - b, n };
  };
  if (z >= BODY[0][0]) return at(BODY[0]);
  if (z <= BODY[last][0]) return at(BODY[last]);
  let i = 0;
  while (BODY[i + 1][0] > z) i += 1;
  const k = (z - BODY[i][0]) / (BODY[i + 1][0] - BODY[i][0]);
  return at(BODY[i].map((v, c) => v + (BODY[i + 1][c] - v) * k));
}

// The cheek intakes on the fuselage's shoulders behind the cockpit, under the wing glove: boxy and
// slab-sided, their lips raked (the top lip `rake` metres ahead of the bottom one). They run back
// from the lip at z `lip` and fair into the engine box by z `end`.
export const INTAKE = { lip: 2.35, rake: 0.45, inner: 0.98, outer: 1.48, top: 2.98, bottom: 1.72, end: -3.2 };

// The wings, spread (the film never shows them swept back). A fixed glove on the shoulder from
// the intake to the pivot, then the outer wing at about 25 degrees of sweep. Plan points [x, z]
// for the port side (starboard mirrors them); `y` the wing's middle at the root and the tip;
// `thick` its depth at the root and the tip.
export const WING = {
  glove: [[1.0, 2.2], [1.95, 0.75], [1.95, -1.9], [1.0, -2.6]],
  outer: [[1.95, 0.75], [6.95, -1.58], [6.95, -2.58], [1.95, -1.9]],
  y: [3.0, 2.96],
  thick: [0.2, 0.07],
  pivot: [1.95, -0.55],
};
// The tailerons, all-moving, level with the nozzles and drooping toward their tips.
export const TAIL = {
  plane: [[1.05, -4.6], [3.45, -6.55], [3.45, -7.4], [1.05, -7.1]],
  y: [2.52, 2.2],
  thick: [0.12, 0.05],
};
// The one fin, tall, broad-chord and swept, on the spine over the nozzles: [z, y] round its edge
// from the dorsal fillet, up the leading edge to the tip and down the rudder; the fairing near its
// top; its thickness at the root.
export const FIN = {
  edge: [[-2.6, 3.42], [-4.4, 3.62], [-6.3, 5.95], [-7.35, 5.95], [-7.55, 3.45]],
  fairing: { z: [-6.15, -7.5], y: 5.62, r: 0.11 },
  thick: 0.2,
};
// The two engines: round nozzles side by side, close together, filling the width of the
// flat-sided rear fuselage, each with a ring of `petals`; z of the nozzles' exit.
export const NOZZLES = { x: 0.5, y: 2.52, r: 0.44, exit: -7.25, petals: 12 };

// The stores: one long drop tank with small tail fins on a pylon under each wing (port given;
// starboard mirrors it), z of its nose and tail, how many fins, and the pylon's run along z; two
// small pods under the fuselage's shoulders.
export const TANK = { x: 3.15, y: 2.2, r: 0.4, nose: 2.6, tail: -2.3, fins: 3, pylon: [-1.4, 0.9] };
export const PODS = { x: 0.95, y: 1.42, r: 0.17, nose: 1.6, tail: -1.6 };

// The landing gear, tricycle. The nose leg with twin wheels and a lamp on the leg; two main legs,
// one wheel each, under the intakes with a narrow track. [x, z] on the deck, the height each leg
// meets the hull, each wheel's radius and width, and the gap between the nose wheels.
export const GEAR = {
  nose: { at: [0, 6.55], top: 1.86, r: 0.25, w: 0.15, gap: 0.12, lamp: [0, 1.05, 6.72] },
  main: { at: [1.55, -0.7], top: 1.72, r: 0.46, w: 0.24 },
};

// The lamps outside: red on the port flank and green on the starboard flank, each on its intake's
// outer wall below the wing root (03), red under the fuselage, the white landing light; the lamp on
// the nose leg is GEAR.nose.lamp.
export const LAMPS = {
  port: [1.505, 2.6, 1.6],                         // on the intake's outer wall, below the wing root (03)
  starboard: [-1.505, 2.6, 1.6],
  belly: [0, 1.62, -1.2],
  landing: [-1.48, 1.62, -0.1],
};
// The serial, red stencil numerals on each side of the forward fuselage under the cockpit: the
// middle of each along z, its height off the deck, and the numerals' height.
export const SERIAL = { text: '0889', z: 6.05, y: 2.1, high: 0.3 };

// The canopy: one long, low bubble over both seats, hinged at its back end and swung up by
// `open` radians; its front bow and rear end along z; its half-width at the rail; its crown and
// where along it the crown is highest. The fixed windscreen runs from the front bow down to the
// fuselage at `foot`, `footY`. The canopy fairs into the spine behind its rear end.
export const SILL = 3.22;                           // the canopy rail: the sill strip and the ladder's landing
export const CANOPY = { front: 4.22, rear: 1.62, half: 0.86, crown: 4.18, crownAt: 3.1, open: 1.0, foot: 4.78, footY: 3.27 };
export const HINGE = [0, 3.3, CANOPY.rear];         // the canopy's hinge, along its back edge
// The canopy's half-width at the rail and its top at z (from the rear end to the front bow); a
// cross-section is the upper half of an ellipse through those, standing on the rail at SILL.
export function canopyAt(z) {
  const k = clamp((z - CANOPY.rear) / (CANOPY.front - CANOPY.rear));
  const kc = (CANOPY.crownAt - CANOPY.rear) / (CANOPY.front - CANOPY.rear);
  const top = k < kc
    ? 3.36 + (CANOPY.crown - 3.36) * Math.sin((Math.PI / 2) * (k / kc))
    : CANOPY.crown - 0.08 * ((k - kc) / (1 - kc)) ** 2;
  const half = 0.5 + (CANOPY.half - 0.5) * Math.sin((Math.PI / 2) * Math.min(1, k / 0.45));
  return { half, top };
}
// The canopy's frame: the heavy arched bow at the front over both seats, the rear bow at the
// hinge, each bow's section [along z, deep], and the rails' width along both sides.
export const BOWS = { front: CANOPY.front, rear: CANOPY.rear + 0.06, section: [0.08, 0.06], rail: 0.07 };

///////////////
// The cockpit
///////////////

export const SEAT_PAN = 2.78;                       // the seat cushions' top
export const FLOOR = 2.24;                          // the tub's floor, in the footwells under the panel
// The two seats side by side: x of each one's middle (port +, Diana's; starboard -, the pilot's),
// the cushion's middle along z and its size, where the back meets the pan, how far it rakes back
// and its top, and the red two-lobed headrest on each: its middle, front face and size.
export const SEATS = {
  x: 0.36,
  z: 3.05,
  pan: [0.46, 0.5],                                 // [wide, deep]
  back: 2.82,
  rake: 0.2,
  top: 3.8,
  head: { y: 3.64, z: 2.77, w: 0.3, h: 0.22, d: 0.1 },
};
// The seats as the owner sits in them: the right seat is the pilot's and the helm; the left is
// Diana's. Each eye rests over the back of its cushion, looking along the nose.
export const HELM = { eye: [-SEATS.x, 3.6, 2.98], look: [-SEATS.x, 3.3, 22.98] };
export const LEFT = { eye: [SEATS.x, 3.6, 2.98], look: [SEATS.x, 3.3, 22.98] };

// The centre instrument column standing between the headrests, four panels stacked up its face
// at these heights (knobs and dials, a small panel, a block of round white lamp buttons, a switch
// panel at its foot), and the two grey pipes arching from its top to each headrest.
export const COLUMN = { x: 0, z: 2.64, y0: 2.86, y1: 3.94, w: 0.18, d: 0.12, panels: [3.7, 3.5, 3.28, 3.02] };
export const BULKHEAD = { z: 2.42, top: 3.36 };     // the grey wall behind the seats, under the canopy arch

// The main panel spanning the cockpit's width, leaning back by `tilt`, its face at z when y is
// `mid`; the two angular hoods over it, one in front of each seat, joined in a zig-zag: [z, y] of
// the lip over the panel and of the front edge of the flat top, z where the front face meets the
// sill, each hood's flat top's half-width either side of its seat's x, the bottom of the V
// between them, and the height its outer side comes down to. From either eye the panel shows
// under the lip from y 3.3 down.
export const PANEL = { half: 0.8, y0: 2.84, y1: 3.3, mid: 3.08, z: 3.98, tilt: 0.3 };
export const panelZ = (y) => PANEL.z + (y - PANEL.mid) * Math.tan(PANEL.tilt);
export const HOODS = { lip: [3.84, 3.36], front: [4.14, 3.4], foot: 4.36, flat: 0.26, notch: 3.25, side: SILL };
// The centre console running back from the panel between the seats, the side consoles outboard
// of each seat: their half-width or their x, their run along z and their top.
export const CONSOLE = { half: 0.12, z: [3.32, 3.96], top: 2.98 };
export const SIDES = { inner: 0.6, outer: 0.84, z: [2.62, 3.9], top: 3.0 };

// The things the owner works, and where (the parts that build them place them here):
export const THROTTLES = { at: [0, 2.98, 3.5], apart: 0.09, long: 0.2 };   // the two chrome levers on the centre console
export const STICK = [-SEATS.x, 2.46, 3.44];        // the stick's pivot at its boot, between the pilot's knees
export const SWITCH = [0, 3.02, 3.84];              // the invisibility switch, at the front of the centre console
export const AUTOPILOT = [-0.72, 3.02, 3.32];       // in the bank of bat-handle toggles on the right console
export const RADIO = [-0.72, 3.02, 2.92];           // the radio panel on the right console, beside the pilot
export const GRIP = [-0.2, 4.04, 4.12];              // the handle on the canopy's front bow, overhead, to pull it shut
export const SCOPES = [[-0.2, 3.13], [-0.45, 3.13]];  // the two green scopes on the pilot's panel, [x, y]: attitude, radar
export const STATUS = [-0.68, 3.12, panelZ(3.12)];  // the sessions screen on the panel, right of the scopes: the room's monitor

///////////////
// The way in
///////////////

// The boarding ladder: its band along z, x of its head (where the landing starts, against the
// fuselage at the rail) and of its foot on the deck, how many risers from the deck to the
// landing, and how far open the doors are before it may be walked. It rises toward -x.
export const LADDER = { z0: 2.8, z1: 3.3, head: 1.1, foot: 2.7, risers: 8, walk: 0.6 };
LADDER.rise = SILL / LADDER.risers;                               // 0.4025
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;       // 0.2
// The tread's height at x along the ladder: 0 at its foot, SILL at its head.
export const ladderY = (x) => Math.min(SILL, Math.max(0, Math.floor((LADDER.foot - x) / LADDER.tread + 1e-9) * LADDER.rise));
export const LANDING = { x0: 0.8, x1: LADDER.head };  // the landing at the ladder's head, on the canopy rail

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the ladder slides
// out of its bay in the port flank and unfolds to the deck, and the canopy swings up about its
// back hinge.
export const TIMING = {
  ladder: [0.0, 0.55],
  canopy: [0.35, 0.95],
};

// The vanish, in seconds: how long the hull takes to break up into glinting patches and go, and
// to come back; and how far into the lift (drive.flight) a jet the switch has made solid
// vanishes anyway, as Diana's does on the take-off roll.
export const VANISH = { out: 3.0, back: 2.4, lift: 0.08 };
// How bright the edge glints are, as a share of their full: on the jet at rest and with the
// owner seated (the same: sitting changes nothing outside). They flare to full while the hull
// breaks up or comes back, and while the outline is in view for boarding.
export const GLOW = { rest: 0.35, seated: 0.35 };
// The outline: all the hangar sees of the jet that is not there. At rest only its rippling edge
// shows, at `rest` of its full strength. Boarding (the doors opening on the berth) it flickers
// into view over `flicker` seconds, the hull's patches flashing back `dip` of the way at each
// flicker, and holds in full, near as well as far, until the owner sits; then it fades back to
// rest over `fade` seconds. In flight it is at full, as it always was.
export const OUTLINE = { rest: 0.3, flicker: 1.4, dip: 0.45, fade: 1.8 };

// The doorway is the open side of the raised canopy, facing port (out, a bearing) over the
// ladder's landing on the rail. `hollow` is the space under the raised canopy behind it; what
// shows in it from the porch is the cockpit with the hangar all round it (cockpit.js's backdrop),
// so nothing stands over the cockpit but the raised canopy (20).
export const THRESHOLD = {
  ship: [LANDING.x0, SILL, 3.05],
  room: [LANDING.x0, SILL, 3.05],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  high: 2.0,
  hollow: { wide: 0.9, high: 1.6, deep: 1.7 },
};

// The one area: the strip along the inside of the port rail just inside the doorway, and the seat
// deck a step down from it, the two cushions and the seat-rail hardware between them. Standing on
// a cushion before sitting is what real crews do. There is no footwell area: standing in it
// would put the head inside a shut canopy.
export const COCKPIT = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cockpit',
  origin: [0, SEAT_PAN, 3.05],
  budget: 32000,
  lights: 2,
  spawn: { at: [0.7, SILL, 3.05], facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [0.79, 3.2], half: [0.19, 0.25], y: SILL },      // runs a step past the doorway, so the step out is a level one; it stops short of the canopy's rear panes where they stand over it
    { kind: 'rect', at: [0, 3.05], half: [0.6, 0.25], y: SEAT_PAN },
  ],
  anchors: {
    seat: { at: [HELM.eye[0], SEAT_PAN, SEATS.z], facing: Math.PI },
    left: { at: [LEFT.eye[0], SEAT_PAN, SEATS.z], facing: Math.PI },
  },
};

// Outside, in the hull's coordinates. The deck; the ladder's treads on its band and the landing at
// its head, there only once the ladder has unfolded (open LADDER.walk), so the ladder's sides are
// walls by the step rule. The legs, the fuselage and intakes at head height, the drop tanks and
// the ladder's foot are blocks. Boarding brings the owner to stand off the port bow, about 3 m
// from the ladder's foot, the canopy and the red serial in view. The landing runs on a step past
// the doorway over the rail, as the Falcon's ramp runs on past its doorway, so the step that
// crosses into the cockpit is a level one.
const onLadder = (x, z) => z >= LADDER.z0 && z <= LADDER.z1 && x >= LANDING.x0 - 0.2 && x < LADDER.foot;
export const PORCH = {
  stand: [4.5, 1.7, 5.9],
  look: [0.4, 3.0, 3.2],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return open >= LADDER.walk ? ladderY(x) : null;
    return 0;
  },
  blocks: [
    { at: GEAR.nose.at, r: 0.35, high: 1 },
    ...[1, -1].map((side) => ({ kind: 'rect', at: [side * GEAR.main.at[0], GEAR.main.at[1] - 0.05], half: [0.5, 0.65], high: 1 })),   // each main leg and its door, which hangs 1.1 m along z
    { kind: 'rect', at: [0, 5.4], half: [1.0, 3.6], high: 1 },                           // the forward fuselage, at head height
    { kind: 'rect', at: [0, -2.6], half: [INTAKE.outer, 4.95], high: 1 },                 // the intakes and the engine box
    ...[1, -1].map((side) => ({ kind: 'rect', at: [side * TANK.x, (TANK.nose + TANK.tail) / 2], half: [TANK.r + 0.15, (TANK.nose - TANK.tail) / 2 + 0.1], high: 1 })),  // the drop tanks
    ...[1, -1].map((side) => ({ kind: 'rect', at: [side * TANK.x, -1.93], half: [0.53 + 0.2, 0.55], high: 1 })),  // the tanks' lower tail fins, 0.53 m out each side at head height
    ...[LADDER.z0, LADDER.z1].map((z) => ({ at: [LADDER.foot, z], r: 0.08, high: 1 })),  // the ladder's feet
  ],
  via: [[9.5, 1.7, 11.0], [6.6, 1.7, 8.2]],
  away: 16,
  hint: 'Climb the boarding ladder, or press F to open the canopy',
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  cockpit: 16000,                                   // the tub, the seats, the column, the bulkhead, the canopy and its frame
  panel: 16000,                                     // the panel and hoods, the scopes and instruments, the consoles, the throttles and the stick
  entry: 1500,                                      // what is built round the hull outside while boarding
  seen: 33000,
};
