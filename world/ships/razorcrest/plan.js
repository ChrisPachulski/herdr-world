// The Razor Crest's floor plan and lines, as The Mandalorian shows the ship: how its rooms line up
// with its hull, the hull's stations, where the owner stands outside, the stern doorway and its
// ramp, the side hatch, and where each part of the inside goes. Every file in this folder reads its
// measurements from here and none changes them; the areas of the plan are given by the files that
// build them (each exports AREAS and DOORWAYS), and razorcrest.js puts them together. The design
// these numbers come from, frame by frame, is written out beside the ship's reference board.
//
// Two sets of coordinates, both metres at true size, x and z the same in both, the nose toward +z
// and port (the pilot's left) toward +x:
//   - the hull's: the hangar deck at y = 0, the landing gear standing on it;
//   - the room's: the hull's moved down DECK, so the hold's deck is at y = 0.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

///////////////
// Heights
///////////////

export const DECK = 1.3;                            // the hold's deck, in the hull
export const EYE = 1.7;                             // the owner's eye over the floor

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
  [-11.9, [1.4, 4.3], [2.2, 4.35], [2.2, 4.85], [1.9, 5.15]],
  [-10.62, [1.6, 4.05], [2.35, 4.1], [2.35, 4.8], [2.0, 5.22]],
  [-10.6, [1.45, 1.2], [2.4, 3.9], [2.4, 4.8], [2.0, 5.25]],
  [-9.0, [1.5, 1.12], [2.6, 3.8], [2.6, 4.85], [2.1, 5.35]],
  [-6.0, [1.55, 1.0], [2.95, 3.6], [2.95, 4.9], [2.3, 5.5]],
  [0.0, [1.55, 0.78], [2.95, 3.25], [2.95, 4.9], [2.3, 5.58]],
  [1.6, [1.5, 0.68], [2.95, 3.1], [2.95, 4.9], [2.3, 5.6]],
  [3.5, [1.45, 0.6], [2.25, 2.3], [2.25, 4.5], [1.75, 5.75]],
  [4.8, [1.35, 0.6], [1.75, 1.6], [1.75, 4.3], [1.3, 5.85]],
  [5.4, [1.2, 0.62], [1.55, 1.4], [1.55, 4.2], [1.0, 5.9]],
  [10.6, [1.1, 0.65], [1.55, 1.4], [1.55, 4.2], [1.0, 5.9]],
  [11.0, [1.05, 0.78], [1.5, 1.45], [1.5, 4.2], [1.15, 4.5]],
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
export const TAIL = { z: -11.9, under: 4.05 };

// The nose: a flat upright face, taller than it is wide, its top corners rounded into the canopy;
// a recessed panel down its middle; two small red lamps low on it (frames 02, 03, 04).
export const NOSE = {
  z: 11.0,                                          // the face
  half: 1.5,                                        // its half-width
  low: 0.78,                                        // its foot, and its top, where the canopy's front pane sits
  high: 4.2,
  panel: { half: 0.45, low: 1.0, high: 4.0, deep: 0.12 },
  lamps: [[0.3, 1.16], [-0.3, 1.16]],               // [x, y] of the red lamps
};

// The canopy: a rounded dome that is the top of the neck itself, glazed over its front (frames 03,
// 24, 33). Its section is an arch springing from the neck's flanks at `spring` to the crown; from
// `glass` forward it is glass, a big curved front pane and a big curved side pane each side in
// heavy rounded frames, with small panes along the top from `top` to `glass`; forward of `arch`
// the dome bows down to the nose's top at `front`. Inside, the arch at `arch` is the big frame the
// pilot looks out through, split into three by two upright bars standing at `bars` (x, at the
// sill) and leaning in to `barsTop` at the crown.
export const CANOPY = {
  spring: 4.2,
  crown: 5.9,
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
export const ENGINE = { x: 6.4, y: 5.9, r: 1.85, lip: 3.6, exit: -6.6 };

// The pylons: thick gull-wing slabs rising from the after body's shoulders to the engines' inner
// flanks, wider at the root than at the tip (frames 01, 03, 07). `at` is [x, y] of the slab's
// middle at each end, port side (mirror for starboard), `from` and `to` its chord in z.
export const PYLON = {
  root: { at: [2.7, 5.0], from: 2.6, to: -6.4, thick: 1.5 },
  tip: { at: [4.75, 5.6], from: 1.2, to: -3.4, thick: 1.0 },
};

// The cannons: one on each cheek of the nose on a round turret mount with an arm, at about the
// nose's mid-height, the barrel reaching well ahead of the face to a flared muzzle (frames 02, 03).
export const CANNON = { x: 1.65, y: 2.9, mount: 9.0, breech: 9.6, muzzle: 12.9, r: 0.09 };

// The landing gear: a nose leg on the middle line and two pairs of cranked, splayed struts with
// wide flat pads under the after body (frames 01, 02, 12, 14). `pad` is [x, z] of the pad's middle
// on the deck, `root` where the strut meets the belly and folds into it.
export const LEGS = [
  { pad: [0, 9.2], half: [0.55, 0.75], root: [0, 0.65, 8.9] },
  { pad: [3.1, -0.4], half: [0.7, 0.9], root: [1.5, 0.8, -0.4] },
  { pad: [-3.1, -0.4], half: [0.7, 0.9], root: [-1.5, 0.8, -0.4] },
  { pad: [2.75, -8.2], half: [0.7, 0.9], root: [1.45, 1.1, -8.2] },
  { pad: [-2.75, -8.2], half: [0.7, 0.9], root: [-1.45, 1.1, -8.2] },
];

///////////////
// The stern doorway and its ramp
///////////////

// The stern doorway: a wide, tall opening across the stern under the overhang, its sill on the
// hold's deck at z, `half` its half-width and `lintel` the top of its plane, in the hull (frames
// 14 to 18).
export const STERN = { z: -10.6, y: DECK, half: 1.3, lintel: 3.6 };

// The ramp: one rigid, cranked panel hinged along the sill. Lowered, its first `flap` metres lie
// level as a platform at the doorway's foot and the rest, `tread` long, runs down at `tilt` to rest
// its lip on the deck (frames 15, 17). Shut, the whole turns up a quarter about the sill: the flap
// stands upright and the tread leans aft over it, closing the doorway with the stern's raked lower
// face. `half` is half the tread's width between its kerbs, `thick` the plate's.
const FLAP = 0.8;
const TREAD = 2.3;
const THICK = 0.08;
const TILT = Math.asin((DECK - THICK) / TREAD);
export const RAMP = {
  half: 1.2,
  flap: FLAP,
  tread: TREAD,
  thick: THICK,
  tilt: TILT,
  shut: Math.PI / 2,                                // the hinge's turn about x, shut, and lowered
  down: 0,
  crank: STERN.z - FLAP,                            // z of the crank, lowered
  foot: STERN.z - FLAP - TREAD * Math.cos(TILT),    // z where its lip lands
  top: [STERN.y + FLAP + TREAD * Math.cos(TILT), STERN.z - TREAD * Math.sin(TILT)],  // [y, z] of its lip, shut
};
// The ramp's turn with the doors `ajar` open.
export const rampTurn = (ajar) => RAMP.shut + (RAMP.down - RAMP.shut) * ajar;

// The stern's lower face, z at height y in the hull: the shut ramp's line, upright from the sill
// up the flap and raked aft up the tread to the overhang.
export function sternZ(y) {
  if (y <= STERN.y + FLAP) return STERN.z;
  return STERN.z - Math.min(y - STERN.y - FLAP, TREAD * Math.cos(TILT)) * Math.tan(TILT);
}

// The ramp's tread, once it is down: its height in the hull at z, level with the deck on the flap.
export const rampY = (z) => (z >= RAMP.crank ? STERN.y : STERN.y - (RAMP.crank - z) * Math.tan(TILT));

// The rams that lower it: short, thick cylinders, each from a mount low on the doorway's jamb
// ([y, z]) to a lug on the tread's kerb `up` metres down the tread from the crank; `sleeve` is the
// cylinder's length (frames 16, 18).
export const RAMS = { across: 1.27, mount: [2.35, -10.7], up: 0.9, sleeve: 0.8 };

///////////////
// The side hatch
///////////////

// The second way out: a hatch in the port flank a third of the way back from the nose, an octagon
// of chamfered corners, its door hinged along its sill dropping outward as a short treaded ramp to
// the deck, a leaf sliding out of it to make a ramp about twice the door's height, worn ochre round
// it (frames 01, 06, 08, 12). Opened from its lever inside and shown open from outside; the audit
// asked for it to be walked through as a second way aboard, and whether a ship's rooms may have two
// doorways from the hangar is the owner's to decide, so until then the stern's is the only one.
// In the hull: the door's plane at x, its sill at y.
const HATCH_TALL = 2.1;
const HATCH_RAMP = 4.0;
export const HATCH = {
  x: 2.1,
  y: DECK,
  from: 1.72,
  to: 3.6,
  high: HATCH_TALL,
  chamfer: 0.35,
  ramp: HATCH_RAMP,                                 // the door and the leaf that slides out of it, down
  reach: Math.sqrt(HATCH_RAMP ** 2 - DECK ** 2),    // how far out from the flank its lip lands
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
const STAND = [0, EYE, STERN.z - 3.3];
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
    { kind: 'rect', at: [HATCH.x + HATCH.reach / 2, (HATCH.from + HATCH.to) / 2], half: [HATCH.reach / 2 + 0.1, (HATCH.to - HATCH.from) / 2 + 0.1] },
    ...LEGS.map(({ pad }) => ({ kind: 'circle', at: pad, r: 0.85 })),
  ],
  via: [[10.8, EYE, 8], [10.8, EYE, -14.2]],
  away: 18,
  hint: 'Walk up the ramp, or press F to lower it',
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
  return Math.max(halfAt(z, y + DECK) - SKIN, edge + 0.12);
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
  chamber: { x: HOLD.half, from: -3.75, to: -2.55, deep: 0.6, high: 2.2 },
  // The weapons locker: a tall cabinet on the starboard wall, its door swinging open on racked
  // blasters lit from inside (frame 38).
  locker: { x: -HOLD.half, from: -3.75, to: -2.55, high: 2.1, deep: 0.4 },
  // Crates stacked under sagging rope nets on the starboard wall aft, and nets overhead (frame 37).
  nets: { x: -1.05, from: -9.75, to: -7.05, overhead: [-8.4, -4.5] },
  // Shelves and hanging kit on the port wall forward, and a red case on the deck (frame 36).
  shelves: { x: HOLD.half, from: -2.25, to: 0.45 },
  redCase: [0.85, 0, 0.15],
  // The hatch in the deck, its octagonal rim glowing white (frame 39).
  deckHatch: { at: [0, -5.4], r: 0.55 },
  // The hold's point lights, pools under its round lamps.
  holdLamps: [[0, 2.2, -8.4], [0, 2.2, -3.9], [0, 2.2, 0.6]],
  // bunk.js, the alcove. Mando's berth along the starboard wall, the hammock over it under strip
  // lamps (frame 45), the refresher in the port forward corner (frame 35), the side hatch's lever.
  berth: { x: [-1.85, -1.15], from: 1.75, to: 3.5, top: 0.55 },
  hammock: { x: -1.5, from: 1.95, to: 3.3, hooks: 1.65, sag: 0.35 },
  refresher: { at: [1.12, 0, 4.5], facing: -Math.PI / 2 },
  hatchControl: [1.62, 1.2, HATCH.to + 0.22],
  alcoveLamps: [[-1.3, 1.95, 2.6], [0.9, 1.95, 4.4]],
  // The ladder's control box on the corridor's port wall, a column of white lamps and the session
  // list on its face; oval lamps high up (frame 42).
  ladderBox: { at: [0.82, 1.35, 7.1], size: [0.4, 0.55] },
  // cockpit.js. Seats (frames 25, 27, 28): the two behind the pilot, port maroon and starboard grey
  // padded, close behind and beside him; the Child's pram floating beside the pilot on his right.
  rearSeats: [[0.85, 7.75], [-0.85, 7.75]],
  pram: { at: [-0.85, COCKPIT.floor + 0.55, 9.15], across: 0.33 },
  // The controls at the pilot's hands: the throttle bank at his right (frame 29), the ball knob on
  // its stalk inboard of it (frame 32), the lever on a stalk at his left (frame 28), the hooded nav
  // screen ahead and right (frame 30), the session scope ahead and left.
  throttles: [-0.55, COCKPIT.floor + 0.72, 9.5],
  knob: [-0.32, COCKPIT.floor + 0.78, 9.45],
  stalk: [0.5, COCKPIT.floor + 0.72, 9.4],
  nav: { at: [-0.25, COCKPIT.floor + 0.82, 9.95], size: [0.42, 0.3] },
  scope: { at: [0.45, COCKPIT.floor + 0.8, 9.95], size: [0.32, 0.24] },
  // The crawlspace under the cockpit's floor, forward of the corridor, seen through a hatch in the
  // floor beside the pilot's seat (frame 43).
  crawl: { hatch: [0.95, COCKPIT.floor, 9.65], half: [0.25, 0.3], space: { from: CORRIDOR.fore, to: 10.4, low: 0.3, high: COCKPIT.floor - 0.12 } },
  cockpitLamps: [[0, COCKPIT.floor + 2.0, 7.4], [0, COCKPIT.floor + 1.6, 9.6]],
};

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  ramp: 4000,                                       // the inside of the stern doorway
  hold: 30000,
  bunk: 14000,                                      // the alcove, the corridor and the ladder
  cockpit: 30000,                                   // the cockpit, the ladder's head and the crawlspace
  entry: 3000,                                      // what is hung round the hull outside while boarding
  seen: 80000,
};

// How long the jump to hyperspace plays, seconds.
export const JUMP = 6.5;

///////////////
// Until the parts are rebuilt
///////////////

// The measurements the earlier hold.js, bunk.js and cockpit.js were built to, under their old
// names, so those files keep working until each is rebuilt to the lines above. Nothing new reads
// these; the last part to be rebuilt deletes this section.
export const LINTEL = 2.55;
export const HOLD_ROOF = 3.55;
export const HOLD_LOW = 3.3;
export const STEP = 3.0;
export const CAB_FLOOR = 3.4;
export const CAB_ROOF = 5.97;
export const SECTION = [[-2.5, 0], [2.5, 0], [2.5, 2.95], [1.6, HOLD_ROOF], [-1.6, HOLD_ROOF], [-2.5, 2.95]];
export const HELM = {
  eye: [0, 4.85, 7.3],
  look: [0, 4.45, 27.3],
  stand: [0, CAB_FLOOR, 6.55],
};
export const LAYOUT = {
  door: [0, 0, STERN.z],
  rampControl: [2.0, 1.3, -10.3],
  hold: { aft: STERN.z, fore: 4.0, wall: 2.5, kick: 2.25, clear: 0.3 },
  locker: { at: [2.3, 0, -4.2], from: -5.2, to: -3.2, high: 2.1, deep: 0.35 },
  rack: { x: -2.23, from: -8.65, to: -4.0, slots: 5, empty: 4, rail: 2.75 },
  chamber: { x: -2.05, from: -3.7, to: -2.5, deep: 0.9, high: 2.4 },
  crates: { starboard: [-1.9, -9.6], port: [1.85, -9.5], netted: [2.0, -0.6] },
  pram: { at: [1.5, 0.75, 2.6], across: 0.65 },
  terminal: { at: [1.6, 1.4, 4.15], size: [0.7, 0.5] },
  sideDoor: { x: -2.5, from: 0.2, to: 2.6 },
  vacc: { x: [-2.5, -1.72], from: -2.12, to: -0.98, high: 2.3 },
  wallLockers: { face: 2.14, from: 0.5, to: 1.9, high: 1.95 },
  clutter: { at: [1.95, -7.05], half: [0.25, 0.42] },
  lamps: { ceiling: [[0, 3.4, -7.4], [0, 3.4, -2.4]], fore: [0.2, 2.95, 2.4], chamber: [-1.5, 2.0, -3.1] },
  bunk: { x: [-2.4, -0.9], from: 4.25, to: 6.75, high: 2.15, door: [-1.6, 0, 4.2], berth: { at: [-2.05, 5.5], half: [0.38, 1.0] } },
  ladder: { foot: [0, 0, 3.45], head: [0, CAB_FLOOR, 4.45], well: { at: [0, 3.68], half: [0.5, 0.62] } },
  cockpit: { aft: STEP, fore: 8.6, wall: 1.5, floor: CAB_FLOOR, roof: CAB_ROOF },
  pilot: [0, 7.3],
  rearSeats: [[0.85, 5.25], [-0.85, 5.25]],
  consoles: [[1.2, 7.5], [-1.2, 7.5]],
  hyperdrive: [-0.6, CAB_FLOOR + 1.6, 8.05],
  knob: [-0.4, CAB_FLOOR + 1.62, 8.05],
};
