// The Razor Crest's floor plan and lines, as The Mandalorian shows the ship: how its rooms line up
// with its hull, the hull's stations, where the owner stands outside, the stern doorway and its
// ramp, the side hatch, and where each part of the inside goes. Every file in this folder reads its
// measurements and the areas it builds from here. The entry gives those areas to stock.rooms.
// The design these numbers come from, frame by frame, is in this folder's design.md.
//
// Two sets of coordinates, both metres at true size, x and z the same in both, the nose toward +z
// and port (the pilot's left) toward +x:
//   - the hull's: the hangar deck at y = 0, the landing gear standing on it;
//   - the room's: the hull's moved down DECK, so the hold's deck is at y = 0.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { doorwayOf, hullMap } from '../../floorplan.js';

///////////////
// Heights
///////////////

export const DECK = 2.05;                            // the hold's deck, in the hull
export const EYE = 1.7;                             // the owner's eye over the floor

const AFT_Z = -10.6;
const TAIL_Z = -12.43;
const FLAP = 0.95;
const TREAD = 2.85;
const THICK = 0.08;
const TILT = Math.asin((DECK - THICK) / TREAD);
const SHUT = Math.PI * 100 / 180;
const SHUT_Y = DECK - TREAD * Math.sin(TILT) * Math.cos(SHUT) + (FLAP + TREAD * Math.cos(TILT)) * Math.sin(SHUT);
const SHUT_Z = AFT_Z - TREAD * Math.sin(TILT) * Math.sin(SHUT) - (FLAP + TREAD * Math.cos(TILT)) * Math.cos(SHUT);

///////////////
// The hull, outside (hull coordinates)
///////////////

// The body, as stations from the stern to the nose. Each is [z, keel, chine, shoulder, top], every
// corner a [half-width, y]: the flat keel, the chine where the lower flank, sloping out from the
// keel, meets the upright flank, the shoulder where the upright flank turns in to the top, and the
// top's edge. A narrow, tall neck forward (the nose, and the cockpit under its dome), diagonal
// shoulders flaring out to the pylons, a broad after body with deep lower chamfers to a flat keel,
// and a squared stern whose after body tapers up over the stern doorway (frames 03, 05, 07, 14,
// 17, 31). From the side the body is a wedge (frames 01, 09, 17): deepest under the nose and the
// neck, the keel and the chine sweeping up from about z = 0 to the stern, where the hold's deck at
// the doorway's sill sets how high the keel may come. Between z = TAIL.z and STERN.z only the
// overhang stands; its underside is the keel there.
export const BODY = [
  [TAIL_Z, [1.24, SHUT_Y], [1.43, SHUT_Y + 0.06], [1.51, SHUT_Y + 0.16], [1.43, SHUT_Y + 0.27]],
  [AFT_Z - 0.02, [1.44, 4.48], [2.15, 4.6], [2.26, 5.43], [1.97, 5.81]],
  [AFT_Z, [1.43, DECK - 0.06], [2.21, 4.30], [2.28, 5.44], [1.97, 5.83]],
  [-9.0, [1.35, 2.18], [2.31, 4.22], [2.50, 5.43], [2.08, 5.89]],
  [-6.0, [1.53, 1.8], [2.63, 3.91], [2.83, 5.42], [2.27, 6.02]],
  [0.0, [1.73, 1.06], [2.95, 3.25], [2.95, 5.45], [2.3, 6.14]],
  [1.6, [1.5, 1.02], [2.86, 3.1], [2.86, 5.44], [2.3, 6.17]],
  [3.5, [1.45, 0.82], [2.17, 2.55], [2.17, 5.15], [1.75, 6.34]],
  [4.8, [1.35, 0.76], [1.75, 2.15], [1.75, 5.02], [1.3, 6.56]],
  [5.4, [1.19, 1.04], [1.55, 1.99], [1.55, 4.95], [1.0, 6.65]],
  [10.6, [1.07, 1.08], [1.55, 2.05], [1.55, 4.95], [1.0, 6.65]],
  [11.0, [1.02, 1.21], [1.44, 2.09], [1.50, 4.95], [1.15, 5.25]],
];

// The hull's outline at z, interpolated between stations: { keel, chine, shoulder, top }.
export function bodyAt(z) {
  const at = Math.min(BODY[BODY.length - 1][0], Math.max(BODY[0][0], z));
  let i = 0;
  while (i < BODY.length - 2 && BODY[i + 1][0] < at) i += 1;
  const [a, b] = [BODY[i], BODY[i + 1]];
  const k = b[0] === a[0] ? 0 : (at - a[0]) / (b[0] - a[0]);
  const mix = (p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  return { keel: mix(a[1], b[1]), chine: mix(a[2], b[2]), shoulder: mix(a[3], b[3]), top: mix(a[4], b[4]) };
}

// The hull's half-width at (z, y), outside; 0 above the top or below the keel.
export function halfAt(z, y) {
  const { keel, chine, shoulder, top } = bodyAt(z);
  const run = (p, q) => p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]);
  if (y < keel[1] || y > top[1]) return 0;
  if (y <= chine[1]) return run(keel, chine);
  if (y <= shoulder[1]) return run(chine, shoulder);
  return run(shoulder, top);
}

// The stern: the after body runs on over the doorway to the squared end of the overhang at
// TAIL.z; the overhang's underside is at TAIL.under where it meets the shut ramp's top.
export const TAIL = { z: TAIL_Z, under: SHUT_Y };

// The nose: a flat upright face, taller than it is wide, its top corners rounded into the canopy;
// a recessed panel down its middle; two small red lamps low on it (frames 02, 03, 04).
export const NOSE = {
  z: 11.0,                                          // the face
  half: 1.5,                                        // its half-width
  low: 1.21,                                        // its foot, and its top, where the canopy's front pane sits
  high: 4.95,
  panel: { half: 0.53, low: 1.42, high: 4.63, deep: 0.165 },
  lamps: [[0.34, 1.53], [-0.34, 1.53]],              // [x, y] of the red lamps
};

// The canopy: a rounded dome that is the top of the neck itself, glazed over its front (frames 03,
// 24, 33). Its section is an arch springing from the neck's flanks at `spring` to the crown; from
// `glass` forward it is glass, a big curved front pane and a big curved side pane each side in
// heavy rounded frames, with small panes along the top from `top` to `glass`; forward of `arch`
// the dome bows down to the nose's top at `front`. Inside, the arch at `arch` is the big frame the
// pilot looks out through, split into three by two upright bars standing at `bars` (x, at the
// sill) and leaning in to `barsTop` at the crown.
export const CANOPY = {
  spring: 4.95,
  crown: 6.65,
  half: 1.55,                                       // half-width at the spring
  aft: 7.0,                                         // where the cockpit's back wall meets it
  top: 7.6,                                         // the small top panes run from here...
  glass: 8.6,                                       // ...to here, where the big side panes begin
  arch: 9.7,
  front: 10.6,
  bars: 0.42,
  barsTop: 0.3,
  skin: 0.08,                                       // the frame's depth, glass to inner face
};

// The arch's height over the spring at x across it, for a half-width `half` and rise `rise`.
export const archY = (x, half = CANOPY.half, rise = CANOPY.crown - CANOPY.spring) => rise * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));

// The engines: fat, dark, banded drums riding above the body at the ends of the pylons, their
// intakes forward of the pylons a third of the way back from the nose, the after body running on
// well past their nozzles (frames 01, 03, 05, 07, 31). `lip` is z of the intake's lip, `exit` of
// the nozzle's end.
export const ENGINE = { x: 5.0, y: 7.58, r: 1.76, lip: 3.6, exit: -6.6 };

// The pylons: thick gull-wing slabs rising from the after body's shoulders to the engines' inner
// flanks, wider at the root than at the tip (frames 01, 03, 07). `at` is [x, y] of the slab's
// middle at each end, port side (mirror for starboard), `from` and `to` its chord in z.
export const PYLON = {
  root: { at: [2.51, 5.84], from: 4.2, to: -8.0, thick: 1.68 },
  tip: { at: [4.18, 6.48], from: 2.38, to: -5.66, thick: 1.28 },
};

// The cannons: one on each cheek of the nose on a round turret mount with an arm, at about the
// nose's mid-height, the barrel reaching well ahead of the face to a flared muzzle (frames 02, 03).
export const CANNON = { x: 1.65, y: 3.57, mount: 9.0, breech: 9.6, muzzle: 12.9, r: 0.104 };

// The landing gear: a nose leg on the middle line and two pairs of cranked, splayed struts with
// wide flat pads under the after body (frames 01, 02, 12, 14). `pad` is [x, z] of the pad's middle
// on the deck, `root` where the strut meets the belly and folds into it.
export const LEGS = [
  { pad: [0, 9.66], half: [0.59, 0.82], root: [0, 1.82, 8.91] },
  { pad: [4.53, -0.08], half: [0.72, 0.95], root: [1.62, 1.53, -0.4] },
  { pad: [-4.53, -0.08], half: [0.72, 0.95], root: [-1.62, 1.53, -0.4] },
  { pad: [4.68, -8.66], half: [0.75, 1.0], root: [1.61, 2.12, -8.2] },
  { pad: [-4.68, -8.66], half: [0.75, 1.0], root: [-1.61, 2.12, -8.2] },
];

///////////////
// The stern doorway and its ramp
///////////////

// The stern doorway: a wide, tall opening across the stern under the overhang, its sill on the
// hold's deck at z, `half` its half-width and `lintel` the top of its plane, in the hull (frames
// 14 to 18).
export const STERN = { z: AFT_Z, y: DECK, half: 1.3, lintel: DECK + 2.3 };

// The ramp: one rigid, cranked panel hinged along the sill. Lowered, its first `flap` metres lie
// level as a platform at the doorway's foot and the rest, `tread` long, runs down at `tilt` to rest
// its lip on the deck (frames 15, 17). Shut, the whole turns up a quarter about the sill: the flap
// stands upright and the tread leans aft over it, closing the doorway with the stern's raked lower
// face. `half` is half the tread's width between its kerbs, `thick` the plate's.
export const RAMP = {
  half: 1.2,
  flap: FLAP,
  tread: TREAD,
  thick: THICK,
  tilt: TILT,
  shut: SHUT,  // the hinge's turn about x, shut, and lowered
  down: 0,
  crank: STERN.z - FLAP,                          // z of the crank, lowered
  foot: STERN.z - FLAP - TREAD * Math.cos(TILT),  // z where its lip lands
  top: [SHUT_Y, SHUT_Z],                          // [y, z] of its lip, shut
};
// The ramp's turn with the doors `ajar` open.
export const rampTurn = (ajar) => RAMP.shut + (RAMP.down - RAMP.shut) * ajar;

// The stern's lower face, z at height y in the hull: the shut ramp's line, upright from the sill
// up the flap and raked aft up the tread to the overhang.
export function sternZ(y) {
  const crankY = STERN.y + FLAP * Math.sin(SHUT);
  const crankZ = STERN.z - FLAP * Math.cos(SHUT);
  if (y <= crankY) return STERN.z + (crankZ - STERN.z) * (y - STERN.y) / (crankY - STERN.y);
  return crankZ + (SHUT_Z - crankZ) * Math.min(1, (y - crankY) / (SHUT_Y - crankY));
}

// The ramp's tread, once it is down: its height in the hull at z, level with the deck on the flap.
export const rampY = (z) => (z >= RAMP.crank ? STERN.y : STERN.y - (RAMP.crank - z) * Math.tan(TILT));

// The rams that lower it: short, thick cylinders, each from a mount low on the doorway's jamb
// ([y, z]) to a lug on the tread's kerb `up` metres down the tread from the crank; `sleeve` is the
// cylinder's length (frames 16, 18).
export const RAMS = { across: 1.27, mount: [3.2, -10.7], up: 1.3, sleeve: 0.98 };

///////////////
// The side hatch
///////////////

// The port doorway and its sliding leaf, both at the same sill as the hold.
const HATCH_TALL = 2.1;
const HATCH_RAMP = 4.0;
const HATCH_LIP = { end: HATCH_RAMP + 0.12, offset: 0.165 };
const HATCH_TILT = Math.asin(DECK / Math.hypot(HATCH_LIP.end, HATCH_LIP.offset)) + Math.atan2(HATCH_LIP.offset, HATCH_LIP.end);
const HATCH_REACH = HATCH_LIP.end * Math.cos(HATCH_TILT) + HATCH_LIP.offset * Math.sin(HATCH_TILT);
export const HATCH = {
  x: 2.1,
  y: DECK,
  from: 1.72,
  to: 3.6,
  high: HATCH_TALL,
  chamfer: 0.35,
  ramp: HATCH_RAMP,  // the door and the leaf that slides out of it, down
  lip: HATCH_LIP,
  inner: 1.66,
  drop: Math.PI / 2 + HATCH_TILT,
  reach: HATCH_REACH,  // how far out from the flank its lip lands
};

///////////////
// How the room lines up with the hull
///////////////

// The doorway is across the stern at the ramp's hinge, its sill on the hold's deck. It faces aft,
// down the ramp (`out`, a bearing in the hull). `half` and `high` are the opening's half width and
// height in its plane; `hollow` is the space behind it that shows the room from outside, kept in
// the hold.
export const THRESHOLD = {
  ship: [0, DECK, STERN.z],
  room: [0, 0, STERN.z],
  out: Math.PI,
  turn: 0,
  scale: 1,
  half: STERN.half,
  high: STERN.lintel - DECK,
  hollow: { wide: 2.9, high: 2.45, deep: 12.0 },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the belly and the landing legs, which the feet go round; the side hatch's ramp; where
// boarding brings the owner to stand, 3.3 m out from the doorway on the ramp's line, looking up it
// into the lit hold; the way round to there from the aisle, outboard of the port engine; and how
// far away walking gets them out.
const STAND = [0, EYE, RAMP.foot - 0.55];
export const PORCH = {
  stand: STAND,
  look: [0, 2.6, -4],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= RAMP.half && z >= RAMP.foot && z <= STERN.z + 0.3) {
      // Down, the flap runs on a step past the sill, so the feet can cross the doorway's plane.
      if (open >= 0.97) return rampY(z);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (rampY(z) > 0.45 || z > STERN.z) return null;
    }
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, -2.675], half: [2.05, 8.075], high: 0.5 },     // the after body's belly, low enough only on the deck to fence the ramp's upper treads in
    { kind: 'rect', at: [0, 8.3], half: [1.6, 2.9], high: 0.5 },           // the neck and the nose
    ...LEGS.map(({ pad, half }) => ({ kind: 'rect', at: pad, half })),
  ],
  via: [[10.8, EYE, 8], [10.8, EYE, -14.2]],
  away: 18,
  hint: 'Walk up the ramp, or press F to lower it',
};

const SIDE_Z = (HATCH.from + HATCH.to) / 2;
const SIDE_HALF = (HATCH.to - HATCH.from) / 2;
const SIDE_WALK = SIDE_HALF - HATCH.chamfer - 0.07;
const SIDE_SILL = [HATCH.x, HATCH.y, SIDE_Z];
export const SIDE_ENTRY = {
  ship: SIDE_SILL,
  room: toRoom(SIDE_SILL),
  sight: [HATCH.inner, 0, SIDE_Z],
  out: Math.PI / 2,
  half: SIDE_HALF,
  high: HATCH.high,
  storey: 0.2,
  hollow: { wide: 2 * SIDE_HALF, high: HATCH.high, deep: 0.5 },
  level: (parts) => parts?.bunk?.hatch ?? 0,
  occupied(feet, where) {
    if (!feet || (where !== 'porch' && where !== 'room')) return false;
    const { out, across } = doorwayOf(SIDE_SILL, Math.PI / 2, feet.x, feet.z);
    if (Math.abs(across) > SIDE_HALF || out < (where === 'room' ? HATCH.inner - HATCH.x : -0.16) || out > HATCH.reach) return false;
    const tread = DECK * (1 - Math.max(0, out) / HATCH.reach);
    const height = feet.y + (where === 'room' ? DECK : 0);
    return Math.abs(height - tread) < 0.2;
  },
  floor(x, z, open) {
    const { out, across } = doorwayOf(SIDE_SILL, Math.PI / 2, x, z);
    if (out < -0.16 || out >= HATCH.reach || Math.abs(across) > SIDE_WALK) return undefined;
    if (open >= 0.97) return DECK * (1 - Math.max(0, out) / HATCH.reach);
    if (out < 0 || open > 0.03 || DECK * (1 - out / HATCH.reach) > 0.45) return null;
    return 0;
  },
};

///////////////
// The rooms (room coordinates)
///////////////

// The main hold: a narrow, low, dim bay from the stern doorway to the forward bulkhead frame,
// heavy portal frames with chamfered top corners standing across it every 1.5 m, dark louvred
// panels recessed between them, a round lamp at each frame's upper corners (frames 35, 37, 44).
// `half` is the frames' inner faces and `panel` the louvred panels' between them; `shoulder` is
// where a frame's chamfer starts and `head` its underside, `chamfer` its half-width there; `roof`
// is the ceiling between the frames. The feet are kept `clear` off the frames.
export const HOLD = {
  aft: STERN.z,
  fore: 1.6,
  half: 1.5,
  panel: 1.62,
  shoulder: 1.85,
  head: 2.4,
  chamfer: 1.0,
  roof: 2.5,
  clear: 0.3,
  frames: [-9.9, -8.4, -6.9, -5.4, -3.9, -2.4, -0.9, 0.6],
  depth: 0.18,                                      // a frame's depth fore and aft
};

// A frame's opening, seen from astern, as [x, y]: its inner faces up to the shoulder, the chamfers
// in to the head.
export const FRAME = [[-HOLD.half, 0], [HOLD.half, 0], [HOLD.half, HOLD.shoulder], [HOLD.chamfer, HOLD.head], [-HOLD.chamfer, HOLD.head], [-HOLD.half, HOLD.shoulder]];

// The forward alcove, through the forward bulkhead frame: the refresher in its port forward
// corner, Mando's berth along its starboard wall with the hammock slung over it, the side hatch in
// its port wall (frames 35, 36, 45). The floor runs `floor` either side of the middle, and on the
// starboard side out to `nook` between `nookFrom` and `nookTo`, past the berth's head; its walls
// follow the hull's lower flanks (alcoveWall).
export const ALCOVE = {
  aft: HOLD.fore,
  fore: 5.2,
  roof: 2.2,
  floor: 1.45,
  nook: -1.62,
  nookFrom: 3.75,
  nookTo: 4.8,
  opening: { half: 1.3, high: 2.1 },                // the forward bulkhead frame's opening, at `aft`
};

// How far out the alcove's wall stands on `side` (1 port, -1 starboard) at z and room height y:
// SKIN inside the hull's outline, leaning out with its lower flank, and never nearer the floor's
// edge than 0.12 m. Where the starboard nook's floor runs out past the hull's flank at the deck
// (no more than 0.12 m, unseen from inside or out), the wall stands just past the nook instead.
const SKIN = 0.06;
export function alcoveWall(z, y, side = 1) {
  const nook = side < 0 && z >= ALCOVE.nookFrom - 0.1 && z <= ALCOVE.nookTo + 0.1;
  const edge = nook ? -ALCOVE.nook : ALCOVE.floor;
  return Math.max(halfAt(z, y + DECK) - SKIN, edge + (nook ? 0.2 : 0.12));
}

// The corridor in the neck from the alcove forward to the foot of the ladder, lit at its far end
// (frame 44 shows it beyond the frames); the cockpit's floor is over its forward part.
export const CORRIDOR = { aft: ALCOVE.fore, fore: 8.05, half: 0.85, floor: 0.5, roof: 2.1, opening: { half: 0.75, high: 2.05 } };

// The cockpit: a small dark bubble in the nose under the canopy dome. `floor` is its deck, `back`
// its back wall close behind the seats, `front` where the floor meets the dash, `sill` the
// canopy's spring, `crown` the dome's inner crown over the middle and `half` its inner half-width
// at the sill (frames 25 to 33).
export const COCKPIT = {
  back: CANOPY.aft,
  front: 10.45,
  floor: 2.25,
  sill: CANOPY.spring - DECK,
  crown: CANOPY.crown - CANOPY.skin - DECK,
  half: CANOPY.half - CANOPY.skin,
  dash: { from: 9.7, to: 10.45, top: CANOPY.spring - DECK },
};

// The ladder from the corridor up through a hatch in the cockpit's floor (frame 42): its rails and
// rungs in the plane at z, the foot where the owner stands to climb, the head where they are set
// down on the cockpit's floor, and the well cut in that floor.
export const LADDER = {
  z: 7.95,
  rail: 0.28,
  foot: [0, 0, 7.15],
  head: [0, COCKPIT.floor, 8.35],
  well: { at: [0, 7.6], half: [0.45, 0.42] },
};

// The pilot's seat, in the room: in the middle at the front of the cockpit, a tall blocky
// headrest, looking out through the arch.
export const PILOT = {
  eye: [0, COCKPIT.floor + 1.15, 9.05],
  look: [0, COCKPIT.floor + 1.0, 29.05],
  stand: [0, COCKPIT.floor, 8.35],
};
// The same seat in the hull, for the view from the cockpit before anyone is inside.
export const SEAT = { eye: toShip(PILOT.eye), look: toShip(PILOT.look), light: { color: '#FFD9A6', intensity: 0.9 } };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the
// eye is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye.
export const seatBlocks = ([x, z], wide = 0.6) => [
  { at: [x, z - 0.2], half: [wide / 2 + 0.1, 0.15] },
  { at: [x, z + 0.195], half: [wide / 2 + 0.1, 0.145] },
  { at: [x - wide / 2 + 0.03, z], half: [0.15, 0.07] },
  { at: [x + wide / 2 - 0.03, z], half: [0.15, 0.07] },
];

///////////////
// Where each fitting goes (room coordinates)
///////////////

// Points in the room. These are the joints between the files: each file builds what is named for
// it and places it here, and the controls and blocks of the plan are placed by the same numbers.
export const FIT = {
  // ramp.js: the stern doorway inside, and the ramp control on its port jamb.
  door: [0, 0, STERN.z],
  rampControl: [1.38, 1.25, STERN.z + 0.12],
  // hold.js. The bounties in carbonite, hung high on the port wall over a low rack, one to a bay,
  // the forward bay left empty for the next (frames 37, 41).
  slabs: { x: 1.42, bays: [-7.65, -6.15, -4.65], empty: 2, low: 0.45, tall: 1.85, wide: 0.75, thick: 0.22 },
  // The carbon-freezing chamber: a tall dark recess in the port wall with a green lamp strip on its
  // frame (frame 40).
  chamber: { x: HOLD.half, from: -3.75, to: -2.55, deep: 0.77, high: 2.2 },
  // The weapons locker: a tall cabinet on the starboard wall, its door swinging open on racked
  // blasters lit from inside (frame 38).
  locker: { x: -HOLD.half, from: -3.75, to: -2.55, high: 2.1, deep: 0.4 },
  // Crates stacked under sagging rope nets on the starboard wall aft, and nets overhead (frame 37).
  nets: { x: -1.05, from: -9.75, to: -7.05, overhead: [-8.4, -4.5] },
  // Shelves and hanging kit on the port wall forward, and a red case on the deck (frame 36).
  shelves: { x: HOLD.half, from: -2.25, to: 0.45 },
  redCase: [0.85, 0, 0.15],
  // The existing octagonal fitting in the deck.
  deckHatch: { at: [0, -5.4], r: 0.55 },
  // The hold's point lights, pools under its round lamps.
  holdLamps: [[0, 2.2, -8.4], [0, 2.2, -3.9], [0, 2.2, 0.6]],
  // bunk.js, the alcove. Mando's berth along the starboard wall, the hammock over it under strip
  // lamps (frame 45), the refresher in the port forward corner (frame 35), the side hatch's lever.
  berth: { x: [-1.85, -1.1], from: 1.9, to: 3.65, top: 0.55 },
  hammock: { x: -1.52, from: 2.1, to: 3.45, hooks: 1.83, sag: 0.27 },
  refresher: { at: [1.03, 0, 3.96], facing: -Math.PI / 2 },
  hatchControl: [1.62, 1.2, HATCH.to + 0.22],
  alcoveLamps: [[-1.3, 1.95, 2.78], [0.9, 1.95, 3.9]],
  // The ladder's control box on the corridor's port wall, a column of white lamps and the session
  // list on its face; oval lamps high up (frame 42).
  ladderBox: { at: [0.82, 1.35, 7.1], size: [0.4, 0.55] },
  // cockpit.js. Seats (frames 25, 27, 28): the two behind the pilot, port maroon and starboard grey
  // padded, close behind and beside him; the Child's pram floating beside the pilot on his right.
  rearSeats: [[0.85, 7.75], [-0.85, 7.75]],
  frontPerch: [-1.12, 9.15],
  pram: { at: [-0.87, COCKPIT.floor + 0.62, 9.52], across: 0.33 },
  // The controls at the pilot's hands: the throttle bank at his right (frame 29), the ball knob on
  // its stalk inboard of it (frame 32), the lever on a stalk at his left (frame 28), the hooded nav
  // screen ahead and right (frame 30), the session scope ahead and left.
  throttles: [-0.55, COCKPIT.floor + 0.72, 9.5],
  knob: [-0.32, COCKPIT.floor + 0.78, 9.45],
  stalk: [0.5, COCKPIT.floor + 0.72, 9.4],
  nav: { at: [-0.25, COCKPIT.floor + 0.82, 9.95], size: [0.42, 0.3] },
  scope: { at: [0.45, COCKPIT.floor + 0.8, 9.95], size: [0.32, 0.24] },
  // The existing service recess under the cockpit's floor, seen through the hatch by the seat.
  crawl: { hatch: [0.95, COCKPIT.floor, 9.65], half: [0.25, 0.3], space: { from: CORRIDOR.fore, to: 10.4, low: 0.3, high: COCKPIT.floor - 0.12 } },
  cockpitLamps: [[0, COCKPIT.floor + 2.0, 7.4], [0, COCKPIT.floor + 1.6, 9.6]],
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  ramp: 9600,                                       // the inside of the stern doorway
  hold: 82500,
  bunk: 43900,                                      // the alcove, the corridor and the ladder
  cockpit: 86000,                                   // the cockpit, the ladder's head and the crawlspace
  entry: 3000,                                      // what is hung round the hull outside while boarding
  seen: 217000,
};

// How long the jump to hyperspace plays, seconds.
export const JUMP = 6.5;

// The Crest's hyperdrive, as the shared jump takes it (world/hyperdrive.js): old and 63 % efficient,
// it stutters halfway through. Twice, about a tenth of a second each, hyperspace dims and ghost
// stars show through it before the drive catches again.
export const HYPERDRIVE = { seconds: JUMP, stutter: { at: [0.552, 0.584], long: 0.1 } };


///////////////
// Walkable areas and visible connections
///////////////

const EYE_CLEAR = 0.16;
const HOLD_WALK = HOLD.half - HOLD.clear;
const HOLD_STOPS = [STERN.z, ...HOLD.frames, HOLD.fore];
const HOLD_BAYS = HOLD_STOPS.slice(0, -1).map((z, i) => [
  i === 0 ? z : z + 0.33,
  i === HOLD_STOPS.length - 2 ? HOLD_STOPS[i + 1] : HOLD_STOPS[i + 1] - 0.33,
]);
const CHAMBER_Z = (FIT.chamber.from + FIT.chamber.to) / 2;
const span = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2], y: 0 });
const ALCOVE_WALK = {
  alcove: ALCOVE.floor - 0.15,
  aftThroat: ALCOVE.opening.half - EYE_CLEAR,
  aftIn: ALCOVE.aft + 0.12 + EYE_CLEAR,
  foreIn: ALCOVE.fore - 0.4,
  throat: CORRIDOR.opening.half - 0.2,
  corridor: CORRIDOR.half - 0.25,
  corridorIn: ALCOVE.fore + 0.1 + EYE_CLEAR,
  corridorEnd: CORRIDOR.fore - EYE_CLEAR,
  nookTo: ALCOVE.nookTo - 0.25,
};
export const DASH_FACE = COCKPIT.dash.from + 0.02;
export const PORT_CONSOLE = { x0: 0.45, x1: 0.68, z0: 9.05, z1: DASH_FACE, low: COCKPIT.floor + 0.3, top: COCKPIT.floor + 0.62 };
export const THROTTLE_BANK = { x0: FIT.throttles[0] + 0.15, x1: FIT.throttles[0] - 0.3, z0: 9.45, z1: DASH_FACE, low: COCKPIT.floor + 0.35, shelf: COCKPIT.floor + 0.59, top: COCKPIT.floor + 0.77 };
export const STARBOARD_CONSOLE = { x0: THROTTLE_BANK.x1, x1: -COCKPIT.half, z0: 9.47, z1: DASH_FACE, low: COCKPIT.floor + 0.3, top: COCKPIT.floor + 0.62 };
const COCKPIT_WALK = 0.8;
const HEADREST = { half: 0.17, aft: 8.61 };

export const AREAS = {
  ramp: [
    {
      id: 'ramp',
      name: 'The ramp',
      zone: 'hold',
      budget: 10800,
      lights: 0,
      spawn: { at: [0, 0, STERN.z + 0.3], facing: Math.PI },
      shapes: [
        // The sill, across the doorway on the hold's deck, and past it the ramp's platform, walked
        // only while the ramp is down.
        { kind: 'rect', at: [0, STERN.z + 0.2], half: [STERN.half - 0.3, 0.2], y: 0 },
        { kind: 'rect', at: [0, STERN.z - 0.225], half: [STERN.half - 0.3, 0.225], floor: (x, z) => rampY(z) - DECK, door: true },
      ],
      anchors: {
        door: { at: FIT.door, facing: Math.PI },
      },
    },
  ],
  cockpit: [
    {
      id: 'cockpit',
      name: 'Cockpit',
      zone: 'cockpit',
      budget: 86000,
      lights: 2,
      spawn: { at: LADDER.head, facing: Math.PI },
      shapes: [
        {
          kind: 'rect',
          at: [0, (COCKPIT.back + EYE_CLEAR + 0.01 + DASH_FACE - 0.04) / 2],
          half: [COCKPIT_WALK, (DASH_FACE - 0.04 - COCKPIT.back - EYE_CLEAR - 0.01) / 2],
          y: COCKPIT.floor,
          holes: [
            { kind: 'rect', at: LADDER.well.at, half: LADDER.well.half },
            { kind: 'rect', at: [FIT.crawl.hatch[0], FIT.crawl.hatch[2]], half: FIT.crawl.half },
          ],
        },
        // Under each seat behind, the floor its sitter's eye is over, fenced in by the seat's blocks.
        ...FIT.rearSeats.map(([x, z]) => ({ kind: 'rect', at: [x, z], half: [0.12, 0.08], y: COCKPIT.floor })),
        { kind: 'rect', at: FIT.frontPerch, half: [0.09, 0.06], y: COCKPIT.floor },
      ],
      blocks: [
        ...seatBlocks([PILOT.eye[0], PILOT.eye[2]]),
        { kind: 'rect', at: [0, HEADREST.aft - EYE_CLEAR / 2 + 0.05], half: [HEADREST.half + EYE_CLEAR, EYE_CLEAR / 2 + 0.05] },  // the pilot's headrest
        ...FIT.rearSeats.flatMap((seat) => seatBlocks(seat, 0.5)),
        { kind: 'rect', at: [FIT.pram.at[0], FIT.pram.at[2]], half: [FIT.pram.across / 2 + 0.012, FIT.pram.across / 2 + 0.045] },
        { kind: 'rect', at: [(PORT_CONSOLE.x0 + PORT_CONSOLE.x1) / 2, (PORT_CONSOLE.z0 + PORT_CONSOLE.z1) / 2], half: [(PORT_CONSOLE.x1 - PORT_CONSOLE.x0) / 2, (PORT_CONSOLE.z1 - PORT_CONSOLE.z0) / 2] },
        { kind: 'rect', at: [(THROTTLE_BANK.x0 + STARBOARD_CONSOLE.x1) / 2, (THROTTLE_BANK.z0 + THROTTLE_BANK.z1) / 2], half: [(THROTTLE_BANK.x0 - STARBOARD_CONSOLE.x1) / 2, (THROTTLE_BANK.z1 - THROTTLE_BANK.z0) / 2] },
        { kind: 'rect', at: [(FIT.knob[0] + THROTTLE_BANK.x0) / 2 + 0.02, FIT.knob[2]], half: [0.07, 0.07] },
      ],
      anchors: {
        helm: { at: PILOT.stand, facing: Math.PI },
      },
    },
  ],
  hold: [
    {
      id: 'hold',
      name: 'Main hold',
      zone: 'hold',
      budget: 82500,
      lights: 3,
      spawn: { at: [0, 0, -8.6], facing: Math.PI },
      // The floor runs on a little under the ramp's sill and through the forward bulkhead's opening
      // into the alcove, so both join it at the deck.
      shapes: [
        { kind: 'rect', at: [0, (-10.25 + HOLD.fore + 0.15) / 2], half: [HOLD_WALK, (HOLD.fore + 0.15 + 10.25) / 2], y: 0 },
      ],
      blocks: [
        { kind: 'rect', at: [1.46, (FIT.slabs.bays[0] + FIT.slabs.bays[2]) / 2], half: [0.45 + 0.01, (FIT.slabs.bays[2] - FIT.slabs.bays[0]) / 2 + FIT.slabs.wide / 2 + HOLD.clear - 0.1] },  // the slabs and their racks
        { kind: 'rect', at: [1.46, (FIT.shelves.from + FIT.shelves.to) / 2], half: [0.5, (FIT.shelves.to - FIT.shelves.from) / 2 + HOLD.clear] },                                             // the shelves
        { kind: 'rect', at: [FIT.redCase[0], FIT.redCase[2]], half: [0.25 + HOLD.clear, 0.18 + HOLD.clear] },                                                                                 // the red case
        { kind: 'rect', at: [-1.5, (FIT.nets.from + FIT.nets.to) / 2], half: [0.45 + HOLD.clear, (FIT.nets.to - FIT.nets.from) / 2 + HOLD.clear] },                                           // crates under the nets
        { kind: 'rect', at: [-1.45, -1.65], half: [0.3 + HOLD.clear, 0.42 + HOLD.clear] },                                                                                                    // crates forward
        { kind: 'rect', at: [-1.45, -0.15], half: [0.2 + HOLD.clear, 0.42 + HOLD.clear] },                                                                                                    // the tall cabinet
        { kind: 'rect', at: [1.31, (HOLD_BAYS[1][0] + HOLD_BAYS[1][1] - 0.05) / 2], half: [0.19 + HOLD.clear, (HOLD_BAYS[1][1] - HOLD_BAYS[1][0] - 0.15) / 2 + HOLD.clear] },                 // the hard case by the doorway
        ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * ALCOVE.opening.half, HOLD.fore - 0.085], half: [0.16, 0.235] })),                                                               // the forward bulkhead's jambs
      ],
      anchors: {
        locker: { at: [-0.7, 0, CHAMBER_Z], facing: Math.PI / 2 },
        carbonite: { at: [0.7, 0, CHAMBER_Z], facing: -Math.PI / 2 },
        hatch: { at: [0, 0, FIT.deckHatch.at[1] - 1.0], facing: Math.PI },
      },
    },
  ],
  bunk: [
    {
      id: 'alcove',
      name: 'The alcove',
      zone: 'hold',
      budget: 30000,
      lights: 1,
      spawn: { at: [0, 0, 3.0], facing: Math.PI },
      shapes: [
        span(-ALCOVE_WALK.aftThroat, ALCOVE_WALK.aftThroat, ALCOVE.aft - 0.05, ALCOVE_WALK.aftIn + 0.05),  // through the bulkhead frame, overlapping the hold's floor
        span(-ALCOVE_WALK.alcove, ALCOVE_WALK.alcove, ALCOVE_WALK.aftIn, ALCOVE_WALK.foreIn),
        span(-ALCOVE_WALK.throat, ALCOVE_WALK.throat, ALCOVE_WALK.foreIn - 0.05, ALCOVE.fore + 0.05),  // up to the corridor's frame, overlapping its floor
        span(ALCOVE.nook, -ALCOVE_WALK.alcove + 0.1, ALCOVE.nookFrom, ALCOVE_WALK.nookTo),             // the starboard nook past the berth
        span(ALCOVE_WALK.alcove - 0.02, HATCH.inner - 0.08, SIDE_Z - SIDE_WALK, SIDE_Z + SIDE_WALK),
        { ...span(HATCH.inner - 0.08, HATCH.x + 0.28, SIDE_Z - SIDE_WALK, SIDE_Z + SIDE_WALK), door: 'side' },  // the sill and overlap with the exterior tread
      ],
      blocks: [
        { kind: 'rect', at: [(FIT.berth.x[0] + FIT.berth.x[1] + 0.1) / 2, (FIT.berth.from + FIT.berth.to) / 2], half: [(FIT.berth.x[1] - FIT.berth.x[0] + 0.1) / 2, (FIT.berth.to - FIT.berth.from) / 2 + 0.05] },  // the berth, its blanket hanging over its edge
        { kind: 'rect', at: [FIT.refresher.at[0] - 0.04, FIT.refresher.at[2] + 0.02], half: [0.42, 0.45] },                                                                                                         // the refresher on its plinth
      ],
    },
    {
      id: 'corridor',
      name: 'The corridor to the ladder',
      zone: 'hold',
      budget: 12000,
      lights: 1,
      spawn: { at: [0, 0, 6.3], facing: Math.PI },
      shapes: [
        span(-ALCOVE_WALK.throat, ALCOVE_WALK.throat, CORRIDOR.aft - 0.05, ALCOVE_WALK.corridorIn + 0.05),  // through its frame, overlapping the alcove's floor
        span(-ALCOVE_WALK.corridor, ALCOVE_WALK.corridor, ALCOVE_WALK.corridorIn, ALCOVE_WALK.corridorEnd),
      ],
      blocks: [
        { kind: 'rect', at: [0, (LADDER.z - 0.02 - EYE_CLEAR + CORRIDOR.fore) / 2], half: [0.5, (CORRIDOR.fore - LADDER.z + 0.02 + EYE_CLEAR) / 2] },  // the ladder
        { kind: 'rect', at: [CORRIDOR.half, FIT.ladderBox.at[2]], half: [0.1, FIT.ladderBox.size[0] / 2 + 0.02] },                                     // the control box
      ],
    },
  ],
};
export const DOORWAYS = {
  ramp: [],
  hold: [
    { id: 'stern-hold', between: ['ramp', 'hold'], at: [0, 0, STERN.z + 0.3], span: [2 * RAMP.half, THRESHOLD.high], facing: 0 },
    { id: 'hold-alcove', between: ['hold', 'alcove'], at: [0, 0, ALCOVE.aft], span: [2 * ALCOVE.opening.half, ALCOVE.opening.high], facing: 0 },
  ],
  bunk: [
    { id: 'alcove-corridor', between: ['alcove', 'corridor'], at: [0, 0, CORRIDOR.aft], span: [2 * CORRIDOR.opening.half, CORRIDOR.opening.high], facing: 0 },
  ],
  cockpit: [
    { id: 'ladder-hatch', between: ['corridor', 'cockpit'], at: [0, COCKPIT.floor - 0.6, LADDER.well.at[1]], span: [2 * LADDER.well.half[0], 1.2], facing: 0 },
  ],
};
