// The Kestrel's floor plan: the hull's measurements, the way aboard (the ladder out of the +x wing,
// the walkway, the kick steps and the sill), where the owner stands outside, the doorway at the
// open side of the canopy, and the three areas of the inside: the sill, the cockpit and the hold.
// Every file in this folder reads its measurements from here and none changes them; the areas are
// handed on by the files that build them (each exports AREAS and DOORWAYS), and kestrel.js puts
// them together. design.md in the ship's work folder says which frame each number is read from.
//
// The Kestrel is an original design: a two-seat light courier, a spaceplane's reach on a light
// jet's frame. Straight tapered wings, two canted fins, two engines in nacelles at the tail fed by
// intakes in the wing roots, a cargo hump behind a side-by-side canopy, tricycle gear.
//
// The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z the nose, +y up, the deck at y = 0, +x the pilot's left (port). A
// facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 looks toward -x.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// The hull
///////////////

// Body stations from tail to nose: z, half-width at the widest line, height of the widest line,
// top, belly, and how square the section is above and below that line (a superellipse's power:
// 2 an ellipse, higher squarer). From z 1.25 to 4.3 the widest line is the canopy rail and the
// top above it a flat coaming 0.1 m high: the canopy is the upper half of the body there. Aft of
// the canopy the cargo hump rises from the canopy's aft frame, its top narrowed to the bubble's
// there, to 0.2 m over the canopy's crown a metre and more aft: the canopy's top line runs on into
// the spine (frames 07, 08, 28).
export const BODY = [
  [-7.10, 0.42, 2.62, 2.95, 2.30, 2.2, 2.4],
  [-6.40, 0.80, 2.58, 3.32, 1.95, 2.2, 2.6],
  [-5.40, 1.18, 2.52, 3.70, 1.50, 2.2, 2.8],
  [-4.40, 1.38, 2.48, 3.84, 1.34, 2.2, 3.0],
  [-2.60, 1.46, 2.46, 3.88, 1.28, 2.2, 3.0],
  [-0.50, 1.44, 2.48, 3.88, 1.28, 2.2, 3.0],
  [0.60, 1.32, 2.56, 3.80, 1.30, 2.0, 3.0],
  [1.25, 1.20, 2.70, 3.64, 1.34, 1.7, 3.0],
  [2.20, 1.14, 2.80, 2.92, 1.38, 8.0, 3.0],
  [3.40, 1.08, 2.80, 2.94, 1.44, 8.0, 2.8],
  [4.30, 0.94, 2.72, 3.06, 1.52, 3.0, 2.6],
  [5.20, 0.74, 2.54, 3.00, 1.64, 2.4, 2.4],
  [6.20, 0.50, 2.40, 2.76, 1.88, 2.2, 2.2],
  [7.00, 0.24, 2.30, 2.50, 2.08, 2.0, 2.0],
  [7.40, 0.02, 2.28, 2.30, 2.26, 2.0, 2.0],
];
export const NOSE = 7.40;                           // the nose cone's tip
export const TAIL = -7.10;                          // the tail cap, between the nozzles
// The pitot on the nose tip: a stepped base and a 2.4 cm probe.
export const PITOT = { base: [0.05, 0.12], probe: [0.012, 0.42] };

// The body's section at z: { hw, mid, top, belly, pa, pb }, between the stations.
export function sectionAt(z) {
  const rows = BODY;
  if (z <= rows[0][0]) return toSection(rows[0]);
  if (z >= rows[rows.length - 1][0]) return toSection(rows[rows.length - 1]);
  const i = rows.findIndex((row) => row[0] > z);
  const [a, b] = [rows[i - 1], rows[i]];
  const k = (z - a[0]) / (b[0] - a[0]);
  return toSection(a.map((v, j) => v + (b[j] - v) * k));
}
function toSection([z, hw, mid, top, belly, pa, pb]) {
  return { z, hw, mid, top, belly, pa, pb };
}

// The body's half-width at height y and station z: 0 above the top or under the belly.
export function widthAt(z, y) {
  const s = sectionAt(z);
  if (y >= s.top || y <= s.belly) return 0;
  const t = y >= s.mid ? (y - s.mid) / (s.top - s.mid) : (s.mid - y) / (s.mid - s.belly);
  const p = y >= s.mid ? s.pa : s.pb;
  return s.hw * (1 - t ** p) ** (1 / p);
}

// A point on the body's skin at station z, `a` radians round from the widest line on the +x side
// (PI / 2 the top, -PI / 2 the belly; the -x side by mirroring x), with the outward normal there.
export function skinAt(z, a) {
  const s = sectionAt(z);
  const c = Math.cos(a);
  const n = Math.sin(a);
  const up = n >= 0;
  const p = up ? s.pa : s.pb;
  const ry = up ? s.top - s.mid : s.mid - s.belly;
  const sx = Math.sign(c) * Math.abs(c) ** (2 / p);
  const sy = Math.sign(n) * Math.abs(n) ** (2 / p);
  const x = s.hw * sx;
  const y = s.mid + ry * sy;
  // The normal of |x / hw| ^ p + |y / ry| ^ p = 1.
  const nx = Math.sign(c) * Math.abs(sx) ** (p - 1) / s.hw;
  const ny = Math.sign(n) * Math.abs(sy) ** (p - 1) / ry;
  const len = Math.hypot(nx, ny) || 1;
  return { at: [x, y, z], normal: [nx / len, ny / len, 0] };
}

// The wing, seen from above, for x outboard of the root (the -x wing by mirroring): its root
// buried in the body at x 1.0, its tip at 6.45 with the tip fairing on to 6.75; both edges
// straight, the leading edge swept back 13 degrees, the trailing edge forward 12 (a straight
// tapered wing, as the T-37 and Eclipse have it: frames 06, 01, 05). 4 degrees of dihedral.
export const WING = {
  root: 1.0,
  tip: 6.45,
  fairing: 6.75,                                    // the orange tip fairing's outer end
  le: [2.15, 0.88],                                 // the leading edge's z at the root and at the tip
  te: [-1.75, -0.62],                               // the trailing edge's z
  top: 1.62,                                        // the top at the root: level with the hold's floor
  thick: [0.34, 0.13],                              // at the root and the tip
  dihedral: 0.07,                                   // rise a metre outboard
  // The control surfaces, as shares of the span from root to tip and of the chord from the
  // trailing edge: the flap inboard, the elevon outboard, and the hinge line's share of the chord.
  flap: [0.08, 0.5],
  elevon: [0.52, 0.94],
  hinge: 0.26,
};
const span = (x) => (Math.abs(x) - WING.root) / (WING.tip - WING.root);
export const leAt = (x) => WING.le[0] + (WING.le[1] - WING.le[0]) * span(x);
export const teAt = (x) => WING.te[0] + (WING.te[1] - WING.te[0]) * span(x);
export const wingTop = (x) => WING.top + WING.dihedral * (Math.abs(x) - WING.root);
export const wingThick = (x) => WING.thick[0] + (WING.thick[1] - WING.thick[0]) * Math.min(1, Math.max(0, span(x)));
export const wingBottom = (x) => wingTop(x) - wingThick(x);

// The root glove: the wing root carried forward along the body side under the cockpit, from the
// wing's leading edge at `x` out to the body at z `fore`, thickened to `low` under the wing; the
// intake mouth in its front, lip and splitter plate off the body side (frames 06, 07, 09).
export const GLOVE = { x: 2.0, fore: 2.85, low: 1.24 };
export const INTAKE = { x: [1.10, 1.86], y: [1.33, 1.66], z: 2.62, lip: 0.05, splitter: 0.06 };
// The trunk from each intake aft to its engine: buried in the wing root to the trailing edge, then
// a fairing along the lower body side, rising into the nacelle.
export const TRUNK = { x: 1.34, y: [1.45, 2.05], z: [-1.75, -3.6], half: 0.34 };
// The engine nacelles at the tail, either side of the body's lower flanks: middle, radius, the
// front of the fairing and the nozzle's exit; the nozzle bell with its petals and dark throat.
export const NACELLE = { x: 1.30, y: 2.05, r: 0.48, z0: -3.6, z1: -7.05 };
export const NOZZLE = { r: 0.42, throat: 0.24, long: 0.55, petals: 12 };
// The belly lift nozzles (four, under the hold, [x, z]) and the attitude thruster ports ([x, y, z,
// side], either side of the nose), all dark at rest and lit only in the lift and the landing.
export const LIFTS = [[0.55, -1.2], [-0.55, -1.2], [0.55, -3.8], [-0.55, -3.8]];
export const RCS = [[0.30, 2.42, 6.4, 1], [-0.30, 2.42, 6.4, -1]];

// The two fins, canted out, on the hump's shoulders: where their root stands, the cant in radians,
// and their outline as [z, y] in the fin's own plane up from its root; the rudder's share aft.
export const FIN = {
  at: [1.02, 3.42],
  cant: 0.35,
  outline: [[-4.2, 0], [-6.95, 0], [-7.35, 1.85], [-6.35, 1.85]],
  thick: 0.16,
  rudder: 0.32,
};

// The cargo hump's dorsal hatch: two doors along the top, hinged at the sides (frame 39).
export const SPINE = { z: [-4.3, -0.4], half: 0.62 };

// The canopy: rows from aft to fore, [z, half-width at the rail, rail height, crown]. The fixed
// windscreen runs from the glare shield up to its arch; the side-hinged part from the arch aft to
// the hump, with one bow, hinged along the -x rail and swung over to -x, OPEN radians (frames 07,
// 09, 23, 28). The bow stands behind the headboxes, out of the seated eye's way (the arch is the
// only frame ahead of it).
export const RAIL = 2.86;                           // the canopy rail and the cockpit's sill
export const BUBBLE = [
  [1.30, 0.80, RAIL, 3.60],
  [1.90, 0.88, RAIL, 3.70],
  [2.45, 0.90, RAIL, 3.72],
  [3.00, 0.90, RAIL, 3.69],
  [3.55, 0.88, RAIL, 3.62],
];
export const WINDSCREEN = { base: [4.30, 0.80, 3.06], arch: [3.55, 0.88, 3.62], post: 0.035 };
export const BOW = 1.62;
export const HINGE = [-0.90, RAIL, 0];              // the canopy's hinge line, along z
export const OPEN = 1.65;

// The cargo door on the +x side, aft of the wing (frames 25, 16): its band along z, its sill and
// its head (the hinge along the top), and how far it swings up.
export const CARGO = { z: [-3.80, -2.30], sill: 1.72, head: 3.25, open: 1.75 };

// The landing gear (frames 01, 05, 19): the nose leg on the middle line and the trailing-link
// mains in the wing roots; [x, z] on the deck, where the strut meets the hull, wheel radius and
// width, and the well each folds into (x, y, z of its middle) and its door.
export const GEAR = {
  nose: { at: [0, 5.30], top: 1.66, r: 0.28, w: 0.19, well: [0, 1.75, 5.05], long: 1.1 },
  main: { at: [2.45, -0.95], top: 1.44, r: 0.37, w: 0.25, well: [1.75, 1.36, -0.95], long: 1.3 },
};

///////////////
// The way aboard
///////////////

// The ladder: the F-14's kind (frame 21), stowed in a bay under the +x wing's leading edge and
// swung down and forward from a hinge across the leading edge; two sections, the lower sliding
// out of the upper once it is down. Its feet on the deck; six rungs, each a riser of the walk up,
// and the wing's top the seventh (frames 22, 23 rake it at 60 to 65 degrees).
export const LADDER = {
  x: 3.0,                                           // its middle across the span
  half: 0.21,                                       // half its width between the rails
  hinge: [3.0, 1.62, 1.70],                         // across the leading edge
  foot: 2.55,                                       // z of its feet on the deck
  rungs: 6,
  bay: [0.62, 1.70],                                // the bay's z, aft to fore, under the wing
  sections: [1.0, 1.0],                             // upper and lower, metres
};
LADDER.top = wingTop(LADDER.x);                     // 1.76: the wing's top over the ladder
LADDER.rise = LADDER.top / (LADDER.rungs + 1);      // 0.2514
LADDER.run = ((LADDER.foot - LADDER.hinge[2]) / LADDER.hinge[1]) * LADDER.rise;  // 0.1319
LADDER.long = Math.hypot(LADDER.foot - LADDER.hinge[2], LADDER.hinge[1]);        // 1.83
LADDER.down = -Math.atan2(LADDER.hinge[1], -(LADDER.foot - LADDER.hinge[2]));    // -2.088: its turn about x when down
// The tread's height at z along the ladder: the deck forward of its feet, a rung each run, and the
// wing's top behind the last rung.
export const ladderY = (z) => LADDER.rise * Math.min(LADDER.rungs + 1, Math.max(0, Math.round((LADDER.foot - z) / LADDER.run)));
LADDER.head = LADDER.foot - (LADDER.rungs + 0.5) * LADDER.run;                  // 1.693: where the wing's top begins

// The walkway on the wing root, from the ladder's head inboard (outlined, non-slip; frame 09's
// NO STEP marks the rest of the wing), then two kick steps that fold out of the body side and the
// sill landing on the coaming beside the canopy rail (frames 21, 23).
export const WALKWAY = { x: [1.12, LADDER.x + LADDER.half + 0.01], z: [0.95, LADDER.head] };
export const KICK = [
  { x: [1.12, 1.42], z: [1.69, 2.05], y: 2.04 },
  { x: [1.12, 1.42], z: [2.05, 2.40], y: 2.45 },
];
export const SILL = { x: [0.88, 1.12], z: [1.70, 2.60], y: RAIL };
// The grab handle on the canopy rail by the sill, and the one that pops up from the wing's top
// at the ladder's head.
export const GRAB = { rail: [1.0, RAIL + 0.08, 2.75], wing: [LADDER.x - 0.32, LADDER.top, 1.45] };

///////////////
// The doorway
///////////////

// The open side of the canopy, facing +x over the sill landing (out, a bearing). The feet cross it
// on the sill at the rail, but its frame is set down inside the body (contract.md, the Arwing's
// way): the box behind a doorway (portal.js) is then x 0 to 0.88, y 1.76 to 3.71 and z 1.70 to
// 2.60, under the rail inside the body and over it no higher than the canopy's crown, so nothing
// of it stands over the hull with the canopy swung open. `hollow` is the cockpit behind it.
export const FRAME = RAIL - 1.10;                   // 1.76: the doorway's frame, down inside the body
export const THRESHOLD = {
  ship: [SILL.x[0], FRAME, 2.15],
  room: [SILL.x[0], FRAME, 2.15],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.45,
  high: 1.95,
  hollow: { wide: 0.9, high: 1.0, deep: 0.88 },
};

///////////////
// The inside
///////////////

// The cockpit (frames 26-34): the tub between the rails, its floor, the seats side by side with the
// pilot on the left (+x), the panel under its glare shield, the bulkhead behind the headboxes with
// the hatch through to the hold.
export const COCKPIT = {
  floor: 2.28,                                      // the tub's floor
  wall: 0.86,                                       // the tub's inner half-width at the rail
  fore: 3.90,                                       // the footwell's front, under the panel
  panel: { z: 3.50, low: 2.62, high: 3.04, half: 0.78, lean: 0.30 },
  shield: { z: [3.42, 4.22], y: 3.08 },             // the glare shield over the panel
};
export const SEATS = { x: 0.44, pan: 2.58, z: [2.00, 2.48], back: 1.90, head: 3.58, wide: 0.50 };
export const HELM = { eye: [SEATS.x, 3.32, 2.25], look: [SEATS.x, 3.10, 22.25] };
export const CREW = { eye: [-SEATS.x, 3.32, 2.25], look: [-SEATS.x, 3.10, 22.25] };
// The hatch's sill is the walkway's own level, PAD (set below from the helm), not the tub's floor: the
// aisle between the seats is a trench in the tub at the owner's walking height.
export const BULKHEAD = { z: 1.20, hatch: { half: 0.30, low: HELM.eye[1] - 1.7 + 0.12, high: 3.62 } };
// The hold (frames 37, 38, 40): floor on the wing's carry-through, ceiling under the hump; its
// walls follow the body (widthAt) and stand `clear` off the walkable floor.
export const HOLD = { floor: 1.62, ceiling: 3.62, fore: 1.05, aft: -5.10, walk: 0.64, clear: 0.15 };

// Where the feet are in the cockpit: not on its floor (a standing eye there would be in the
// canopy) but on pads under it whose standing eye is 0.12 m over the seated one, as the Arwing's
// are; the climbs over the sill reach them. The aisle between the seats runs back to the hatch
// at the same height, a step over the hold's floor.
export const PAD = HELM.eye[1] - 1.7 + 0.12;        // 1.74
export const LANDING = {
  sill: [0.72, RAIL, 2.15],                         // just inside the doorway
  over: [0.62, 2.50, 2.25],                         // over the rail, on the way down to the seat
  left: [SEATS.x, PAD, 2.25],
  right: [-SEATS.x, PAD, 2.25],
};

// The yaw that looks from `from` toward `to`, as cabin.js measures it.
export const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));

// The sill: the coaming just inside the doorway, over the left seat's outboard edge, and a step on
// past the doorway walkable only while the canopy is open, so the step out is a level one.
export const SILL_AREA = {
  id: 'sill',
  name: 'Sill',
  zone: 'cockpit',
  budget: 1500,
  lights: 0,
  spawn: { at: LANDING.sill, facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [0.72, 2.20], half: [0.16, 0.15], y: RAIL },
    { kind: 'rect', at: [0.98, 2.20], half: [0.10, 0.15], y: RAIL, door: true },
    // The left seat's cushion, a step down from the sill: standing on the seat before getting
    // down into it is what pilots do, and where the owner lands 0.6 m in from the doorway.
    { kind: 'rect', at: [0.39, 2.26], half: [0.18, 0.22], y: SEATS.pan + 0.07 },
  ],
};
// The cockpit: a strip across in front of both seat backs and the aisle back to the hatch.
export const COCKPIT_AREA = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cockpit',
  budget: 44000,
  lights: 2,
  spawn: { at: LANDING.left, facing: Math.PI },
  shapes: [
    { kind: 'rect', at: [0, 2.275], half: [SEATS.x + 0.08, 0.055], y: PAD },  // the strip across in front of both seat cushions
    { kind: 'rect', at: [0, 1.38], half: [0.11, 0.28], y: PAD },            // the aisle through the hatch, as wide as its jambs let the eye pass
    { kind: 'rect', at: [0, 1.95], half: [0.09, 0.40], y: PAD },            // and on between the headboxes and the seats into the strip
  ],
  anchors: {
    left: { at: LANDING.left, facing: Math.PI },
    right: { at: LANDING.right, facing: Math.PI },
  },
};
// The hold: its floor, and the landing under the hatch where the aisle steps down onto it.
export const HOLD_AREA = {
  id: 'hold',
  name: 'Hold',
  zone: 'hold',
  budget: 76000,
  lights: 3,
  spawn: { at: [0, HOLD.floor, -1.0], facing: Math.PI },
  shapes: [
    { kind: 'rect', at: [0, (0.12 + HOLD.aft + 0.40) / 2], half: [HOLD.walk, (0.12 - HOLD.aft - 0.40) / 2], y: HOLD.floor },  // aft of the stowage by the hatch, 0.40 short of the aft wall: the eye's near plane, and more
    { kind: 'poly', points: [[-0.50, 0.10], [0.50, 0.10], [0.12, 0.95], [-0.12, 0.95]], y: HOLD.floor },  // the floor narrowing between the lockers to the hatch's step, so a stride anywhere at it slides in
    { kind: 'rect', at: [0, 1.055], half: [0.12, 0.105], y: PAD },       // the landing: the step up to the hatch's sill
  ],
  anchors: {
    door: { at: [HOLD.walk - 0.1, HOLD.floor, (CARGO.z[0] + CARGO.z[1]) / 2], facing: -Math.PI / 2 },
    hatch: { at: [0, HOLD.floor, 0.6], facing: Math.PI },
  },
};
export const HATCH = { id: 'hatch', between: ['cockpit', 'hold'], at: [0, PAD, BULKHEAD.z], span: [2 * BULKHEAD.hatch.half, 1.9], facing: 0 };

// The map display in the middle of the panel, which the room's monitor is.
export const STATUS = [0, 2.86, COCKPIT.panel.z - 0.02];

///////////////
// Outside
///////////////

// Where the hull stands over the deck, so the feet keep out from under it (its underside is under
// head height nearly everywhere): the body, the wings, the gloves and the nacelles, with a margin.
function underHull(x, z) {
  const ax = Math.abs(x);
  if (z > TAIL - 0.3 && z < NOSE + 0.2 && ax < sectionAt(z).hw + 0.25) return true;
  if (ax >= WING.root && ax <= WING.fairing + 0.1 && z <= leAt(ax) + 0.08 && z >= teAt(ax) - 0.08) return true;
  if (ax < GLOVE.x + 0.1 && z <= GLOVE.fore + 0.1 && z >= WING.te[0]) {
    const edge = GLOVE.fore - ((ax - 1.0) / (GLOVE.x - 1.0)) * (GLOVE.fore - leAt(GLOVE.x));
    if (z <= edge + 0.08) return true;
  }
  if (ax > NACELLE.x - NACELLE.r - 0.2 && ax < NACELLE.x + NACELLE.r + 0.2 && z < NACELLE.z0 + 0.2 && z > NACELLE.z1 - 0.3) return true;
  return false;
}
const inBox = (x, z, box) => x >= box.x[0] && x <= box.x[1] && z >= box.z[0] && z <= box.z[1];
// Just past the doorway, inside it: the strip the feet cross it on, floor only while the canopy is
// open, as the room's own door strip is (the Arwing's gate).
const inGate = (x, z) => x >= SILL.x[0] - 0.3 && x < SILL.x[0] && Math.abs(z - THRESHOLD.ship[2]) < THRESHOLD.half;
const onLadder = (x, z) => Math.abs(x - LADDER.x) <= LADDER.half && z > LADDER.head && z <= LADDER.foot + LADDER.run / 2;

// Outside, in the hull's coordinates. The deck, except under the hull; the ladder's rungs once it
// is down (open 0.9), so its sides are walls by the step rule; the walkway on the wing's top; the
// kick steps and the sill landing. Boarding brings the owner to stand off the +x bow, 3 m out from
// the doorway and ahead of the wing: the nose, the canopy, the ladder and the walkway up to it.
export const WALK_FROM = 0.9;                       // how far open the doors are before the ladder bears weight
export const PORCH = {
  stand: [3.95, 1.7, 5.0],
  look: [1.2, 2.5, 2.2],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return open >= WALK_FROM ? ladderY(z) : null;
    if (inGate(x, z)) return open >= WALK_FROM ? SILL.y : null;
    if (inBox(x, z, SILL)) return SILL.y;
    for (const step of KICK) if (inBox(x, z, step)) return step.y;
    if (inBox(x, z, WALKWAY)) return wingTop(x);
    if (underHull(x, z)) return null;
    return 0;
  },
  blocks: [],
  via: [[7.2, 1.7, 10.5], [5.4, 1.7, 7.4]],
  away: 16,
  hint: 'Climb the ladder on the wing to the cockpit, or press F to lower it',
};

///////////////
// Budgets
///////////////

// Each file of the inside and the most triangles it may add, all zones together; and the most any
// zone with the zones through its doorways may hold. The hull's own share is in design.md (12000
// in all: hull.js, markings.js and boarding.js's outside).
export const BUDGET = {
  boarding: 1500,                                   // the sill, the grab handles, the climbs' parts
  cockpit: 44000,                                   // tub, panel, yokes, seats, pedestal, consoles, canopy, windows
  hold: 76500,                                      // bulkhead both faces, lockers, ribs, rails, floor, cargo, door
  entry: 600,                                       // what is built round the hull outside while boarding
  seen: 124000,
};
