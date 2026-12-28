// The Manta's floor plan and the measures of its hull: the flying wing's planform and section,
// the hump, the canopy, the ladder and the walk along the wing root, the doorway at the canopy's
// side, where the owner stands outside, every area of the inside and the doorways between them,
// and the triangle and lamp budgets. Every file in this folder reads its measurements from here and
// none changes them; manta.js puts the plan together. design.md beside the worktree's ship folder
// says what each part becomes and which reference frames it follows.
//
// Coordinates: metres, the hull's own, and the rooms are in the same ones (scale 1, turn 0). +z is
// the nose, +y up, the deck at y = 0, the ship centred on x = 0, and +x the pilot's left (port);
// starboard, where the ladder and the doorway are, is -x. A facing is a yaw: 0 looks toward -z
// (aft), PI toward +z (forward), PI / 2 toward -x (starboard).
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.
import { hullMap, within } from '../../floorplan.js';
import { timing } from '../stock.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

///////////////
// The planform
///////////////

// The wing seen from above, for either side (x is taken as |x|). A pointed beak at the nose, a
// leading edge swept back 42.7 degrees to the tips, a straight trailing edge across the centre
// body where the four engines and the ramp are, and the outer trailing edge swept forward to a
// short tip chord. 20.8 m across the tips, 15.6 m from the beak to the tail.
export const NOSE = 8.2;                            // z of the beak's point
export const TAIL = -7.4;                           // z of the centre body's trailing edge
export const TIP = 10.4;                            // x of each wing tip, where the fin stands
export const BODY = 3.9;                            // half width of the centre body: where the trailing edge turns forward
const BEAK = { a: 0.7, b: 0.0925, x: 1.2 };         // le = NOSE - a x - b x^2 out to x, then straight on at SWEEP
const SWEEP = BEAK.a + 2 * BEAK.b * BEAK.x;         // run aft a metre out along the leading edge, past the beak (0.922)
const TIP_CHORD = 1.8;

// z of the leading edge and of the trailing edge at x.
export function le(x) {
  const u = Math.min(Math.abs(x), TIP);
  if (u <= BEAK.x) return NOSE - BEAK.a * u - BEAK.b * u * u;
  return NOSE - BEAK.a * BEAK.x - BEAK.b * BEAK.x * BEAK.x - SWEEP * (u - BEAK.x);
}
export const TIP_LE = le(TIP);                      // -1.26
export const TIP_TE = TIP_LE - TIP_CHORD;           // -3.06
export function te(x) {
  const u = Math.min(Math.abs(x), TIP);
  if (u <= BODY) return TAIL;
  return TAIL + ((TIP_TE - TAIL) * (u - BODY)) / (TIP - BODY);
}
export const chord = (x) => le(x) - te(x);
// The outline of the whole wing, nose round to nose, as [x, z] points: for a hull to cut its skin,
// its paint and its shadow from.
export function outline(steps = 24) {
  const half = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = (TIP * i) / steps;
    half.push([x, le(x)]);
  }
  half.push([TIP, TIP_TE], [BODY, TAIL], [0, TAIL]);
  const mirror = half.slice(1, -1).reverse().map(([x, z]) => [-x, z]);
  return [...half, ...mirror];
}

///////////////
// The section
///////////////

// The skin above and below every point of the planform. The centre body is deep, a flat-topped
// box 2.8 m deep whose nose is a drooped beak and whose tail is a blunt beaver tail round the ramp
// and the four jet pipes; it blends over x = 1.4 to 4.6 into a thin wing, 11 per cent of its chord
// at the root and 8 at the tip, round at the leading edge and a knife at the trailing edge. The
// hump rises on top of it over the cockpit and runs back along the spine, fading out at the tail.
//
// `yle(x)` is the height of the leading edge (the beak's point, then the chine of the wing with a
// little dihedral). The upper skin rises from it and the lower falls from it along the chord, s
// running 0 at the leading edge to 1 at the trailing edge.
export const DECK_TOP = 3.45;                       // the flat top of the centre body
export const BELLY = 0.62;                          // its flat underside
export const BEAK_Y = 1.75;                         // the beak's point: low, so the nose droops
export const yle = (x) => {
  const u = Math.abs(x);
  return BEAK_Y + 0.6 * smooth(0, 1.6, u) + 0.03 * Math.max(0, u - 1.6);
};
const BLEND = [1.4, 4.6];                           // where the centre body becomes wing
const TC = [0.11, 0.08];                            // the wing's thickness for its chord, at BODY and at the tip
// The blunt tail of the centre body: how much of its depth it keeps at the trailing edge, above
// and below, faded out by x = 4.3 so the wing's trailing edge is a knife.
const KEEP = { top: 0.82, bottom: 1.0, out: [3.4, 4.3] };

function section(x) {
  const u = Math.abs(x);
  const w = smooth(BLEND[0], BLEND[1], u);
  const c = chord(u);
  const tc = TC[0] + (TC[1] - TC[0]) * clamp((u - BODY) / (TIP - BODY));
  const t = tc * c;
  const y0 = yle(u);
  const keep = 1 - smooth(KEEP.out[0], KEEP.out[1], u);
  return {
    y0,
    up: (DECK_TOP - y0) * (1 - w) + 0.58 * t * w,
    down: (y0 - BELLY) * (1 - w) + 0.42 * t * w,
    rise: 0.3 - 0.02 * w,                           // the share of the chord the skin takes to reach its full depth
    fall: 0.9 - 0.52 * w,                           // and where it starts to close toward the trailing edge
    sharp: 1 - w,                                   // 1: a pointed beak; 0: a round leading edge
    keepTop: KEEP.top * keep,
    keepBottom: KEEP.bottom * keep,
  };
}

// How deep the skin is at s along the chord, 0 to 1 of its full depth, for a section's shape.
function depth(s, sec, keep) {
  const r = clamp(s / sec.rise);
  const pointed = 1 - (1 - r) * (1 - r);
  const round = Math.sqrt(Math.max(0, 1 - (1 - r) * (1 - r)));
  const rise = pointed * sec.sharp + round * (1 - sec.sharp);
  const q = clamp((s - sec.fall) / (1 - sec.fall));
  return rise * (1 - (1 - keep) * q ** 1.7);
}

// Where (x, z) is along the chord: 0 at the leading edge, 1 at the trailing edge; null off the wing.
export function along(x, z) {
  const a = le(x);
  const b = te(x);
  if (Math.abs(x) > TIP || z > a || z < b) return null;
  return (a - z) / (a - b);
}

// The hump: how high it stands over the centre body's top along the spine, and its half width.
// Highest just behind the windscreen, faired into the beak ahead and fading down the spine to the
// tail; its sides blend into the wing root with no edge.
const HUMP_Z = [-7.4, -5.5, -3.5, -1.5, 0.5, 2.0, 3.4, 4.6, 5.5, 6.4, 7.3, 8.2];
const humpRise = timing(HUMP_Z, [0, 0.06, 0.24, 0.48, 0.78, 1.05, 1.28, 1.35, 1.1, 0.55, 0.08, 0]);
const humpHalf = timing(HUMP_Z, [0.8, 0.9, 1.0, 1.35, 1.6, 1.6, 1.6, 1.6, 1.5, 1.3, 0.9, 0.6]);
export function hump(x, z) {
  const half = humpHalf(z);
  const k = Math.abs(x) / half;
  if (k >= 1) return 0;
  return humpRise(z) * (1 - k * k) ** 2;
}

// The upper and lower skin at (x, z), or null off the wing. The hump is on the upper skin.
export function skinTop(x, z) {
  const s = along(x, z);
  if (s === null) return null;
  const sec = section(x);
  return sec.y0 + sec.up * depth(s, sec, sec.keepTop) + hump(x, z);
}
export function skinBottom(x, z) {
  const s = along(x, z);
  if (s === null) return null;
  const sec = section(x);
  return sec.y0 - sec.down * depth(s, sec, sec.keepBottom);
}

///////////////
// What the hull carries
///////////////

// The four engines, side by side in two pairs either side of the ramp, buried in the centre body
// in nacelle bulges that run forward to the intakes. Each jet pipe ends just past the trailing
// edge: its middle, its radius, and where its nacelle begins.
export const ENGINES = [-3.1, -1.8, 1.8, 3.1].map((x) => ({ at: [x, 1.95, TAIL - 0.12], r: 0.42, from: -2.2 }));
// The intakes: a slot in each side of the leading edge, outboard of the ladder, each feeding a
// pair of engines; x from its inner to its outer lip, and its mouth's height.
export const INTAKES = [-1, 1].map((side) => ({ side, x: [2.55, 4.15], tall: 0.5 }));
// The landing gear: a nose leg on the centreline under the cockpit with twin wheels, and a main
// leg each side under the nacelles with a pair of wheels; [x, z] on the deck, the wheel's radius
// and width, and the height the strut meets the hull.
export const GEAR = {
  nose: { at: [0, 5.6], r: 0.3, w: 0.18, top: null },
  main: { at: [3.3, -2.4], r: 0.42, w: 0.26, top: null },
};
GEAR.nose.top = skinBottom(0, GEAR.nose.at[1]);
GEAR.main.top = skinBottom(GEAR.main.at[0], GEAR.main.at[1]);
// Where the main wheels touch the deck, fore and aft: the line the ship pitches about as it
// lifts, so the nose wheel comes off first.
export const PIVOT_Z = GEAR.main.at[1];
// The wingtip lamps sit in the tip fairing behind a lens: red on the port tip (+x), green on the
// starboard (-x). A white lamp on the tail, red beacons on the hump.
export const LAMPS = {
  port: { at: [TIP - 0.05, yle(TIP) + 0.05, TIP_LE - 0.35], color: '#FF3B2F' },
  starboard: { at: [-(TIP - 0.05), yle(TIP) + 0.05, TIP_LE - 0.35], color: '#3BFF7A' },
  tail: { at: [0, 2.1, TAIL - 0.05], color: '#FFF6E8' },
  beacons: [[0, null, 1.2], [0, null, -4.6]].map(([x, , z]) => [x, skinTop(x, z), z]),
};
// The windows in the hump's flanks, over the quarters' bunk and either side of the cockpit: the
// middle of each, on the skin. The hull cuts and frames them; the room glazes them.
export const PORTS = {
  bunk: [-1.12, null, 0.6],
  cockpit: [[-1.12, null, 3.35], [1.12, null, 3.35]],
};
PORTS.bunk[1] = skinTop(PORTS.bunk[0], PORTS.bunk[2]) - 0.02;
PORTS.cockpit = PORTS.cockpit.map(([x, , z]) => [x, skinTop(x, z) - 0.02, z]);

///////////////
// The canopy
///////////////

// One canopy over the whole cockpit well, a cut in the hump from the windscreen's foot back to the
// hinge along its back edge at the sill. Framed panes: two ahead either side of a centre post and
// one angled each side (the windscreen), then the bubble behind the bow, split by a spine. It tips
// up 55 degrees about the hinge.
export const CANOPY = {
  hinge: [0, null, 2.95],                           // the hinge line along its back edge, across x; y is the sill's
  fore: 6.45,                                       // z of the windscreen's foot
  bow: 5.0,                                         // z of the bow between the windscreen and the bubble, above the eye line
  half: 0.95,                                       // half its width at the sill, behind the bow
  front: 0.5,                                       // half the windscreen's width at its foot
  open: 0.96,                                       // how far it tips up, radians
};
CANOPY.sill = skinTop(CANOPY.half, 4.6);            // the sill's height: the hump's skin under the canopy's edge
CANOPY.hinge[1] = CANOPY.sill;
// The canopy's edge at z, as a half width: straight back from the bow, narrowing to the windscreen's
// foot ahead of it.
export const canopyHalf = (z) => (z <= CANOPY.bow ? CANOPY.half : CANOPY.half + ((CANOPY.front - CANOPY.half) * (z - CANOPY.bow)) / (CANOPY.fore - CANOPY.bow));
// The canopy's glass at (x, z): the hump's skin there, lifted a little so the frame sits on it.
export const glassAt = (x, z) => skinTop(x, z) + 0.02;
// How far up the canopy is, 0 shut to 1 open, as the doors open.
export const canopyTurn = (k) => -CANOPY.open * k;

///////////////
// The way in
///////////////

// The way aboard is the Manta's own: a ladder slides out of a slot in the wing's leading edge on
// the starboard side, between the beak and the intake, and swings down to the deck; the owner
// climbs it onto the wing, walks up the root along the painted walkway to the boarding step on
// the hump's shoulder beside the cockpit, where the canopy has tipped up, steps over the sill onto
// the console's step plate, down onto the foot step and the seat, and down into the well.
//
// The ladder is square to the leading edge (DIR, a unit [x, z] pointing out from the wing). Its
// head rests on the edge's lip at HEAD; it is raked 63 degrees, RUN out from the head to its foot,
// with RISERS treads up to the lip.
const LE_OUT = (() => {
  const n = Math.hypot(SWEEP, 1);
  return [-SWEEP / n, 1 / n];                       // square out from the starboard leading edge
})();
export const LADDER = {
  dir: LE_OUT,
  head: [-2.35, le(2.35)],
  top: yle(2.35),                                   // the lip it hooks over
  run: 1.2,
  risers: 6,
  half: 0.27,                                       // half its width between the rails
  long: 0,                                          // its length along the rails
};
LADDER.rise = LADDER.top / LADDER.risers;
LADDER.tread = LADDER.run / LADDER.risers;
LADDER.long = Math.hypot(LADDER.run, LADDER.top);
LADDER.rake = Math.atan2(LADDER.top, LADDER.run);   // its angle up from the deck, radians
LADDER.foot = [LADDER.head[0] + LADDER.dir[0] * LADDER.run, LADDER.head[1] + LADDER.dir[1] * LADDER.run];
// How far out from the head along the ladder, and across it, a point [x, z] is.
export const ladderAt = (x, z) => {
  const dx = x - LADDER.head[0];
  const dz = z - LADDER.head[1];
  return { h: dx * LADDER.dir[0] + dz * LADDER.dir[1], across: dx * LADDER.dir[1] - dz * LADDER.dir[0] };
};
// The tread's height h out from the head: the top rung level with the lip, the deck past the foot.
export const ladderY = (h) => Math.min(LADDER.top, Math.max(0, Math.ceil((LADDER.run - h) / LADDER.tread - 1e-9) * LADDER.rise));
// The slot the ladder lives in: a door in the leading edge at the head, hinged along its top edge
// and swung up inside the wing. Stowed, the ladder lies flat inside the wing behind it, its head
// end SLIDE back from the lip.
export const SLOT = { wide: 0.7, tall: 0.22, slide: LADDER.long };

// The doorway: the open side of the raised canopy over the boarding step on the hump's starboard
// shoulder. It stands on the line from the ladder's head straight up the root, square to the
// leading edge, so the way from the foot of the ladder to the doorway is one straight walk.
export const STEP_Y = 3.42;                         // the boarding step plate and the console's step plate inside, level
export const DOOR = (() => {
  const x = -1.2;
  const s = (x - LADDER.head[0]) / -LADDER.dir[0];
  return [x, STEP_Y, LADDER.head[1] - LADDER.dir[1] * s];
})();
// The doorway's frame is set down inside the hump, under the step the feet cross it on (contract.md:
// a doorway whose room must never be seen from outside, as the Arwing's). The box behind it
// (portal.js) is then x -1.16 to -0.66, y 1.30 to 3.22 and z DOOR +-0.42, under the shoulder's
// skin (3.27 at its lowest, the box's forward outer corner) and over the belly (1.13 at its
// highest), and is never seen from the wing or through the canopy; stood up in the open air under
// the raised canopy it showed as a black slab, the room having nothing round the well to show
// there. The feet still cross x = -1.2 on the step. manta.test.mjs holds the box inside the skin.
export const FRAME_Y = STEP_Y - 0.2 - 1.92;
export const THRESHOLD = {
  ship: [DOOR[0], FRAME_Y, DOOR[2]],
  room: [DOOR[0], FRAME_Y, DOOR[2]],
  out: -Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  high: 1.92,
  hollow: { wide: 0.84, high: 1.92, deep: 0.5 },
};
export const MAP = hullMap({ threshold: THRESHOLD });

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the slot door
// swings up, the ladder slides out to its head, it swings down to the deck (walkable from
// `walk`), and the canopy tips up.
export const TIMING = {
  slot: [0.0, 0.14],
  slide: [0.1, 0.42],
  swing: [0.42, 0.7],
  canopy: [0.5, 0.95],
  walk: 0.7,
};

// The walkway painted up the root: from the ladder's head to the boarding step, the strip the feet
// take, with its half width. Its floor is the wing's skin.
export const WALKWAY = {
  from: [LADDER.head[0] - LADDER.dir[0] * 0.05, LADDER.head[1] - LADDER.dir[1] * 0.05],
  to: [-1.5, DOOR[2] + 0.02 * LADDER.dir[1]],
  half: 0.42,
};
// The boarding step on the hump's shoulder, outside the doorway: [x0, x1] across, and half its
// length fore and aft about the doorway.
export const STEP = { x: [-1.35, DOOR[0]], half: 0.45 };

///////////////
// Outside
///////////////

// Where the centre body, the nacelles and the wing roots come down under a head (the skin's
// underside below 1.85 m): one polygon round it, for the feet on the deck to go round.
const LOW = 1.85;
export const UNDER = (() => {
  const front = [];
  const back = [];
  for (let i = 0; i <= 30; i += 1) {
    const x = (4.6 * i) / 30;
    let fore = null;
    for (let z = le(x) - 0.01; z > te(x); z -= 0.05) {
      if (skinBottom(x, z) < LOW) {
        fore = z + 0.25;
        break;
      }
    }
    if (fore === null) break;
    front.push([x, fore]);
    back.push([x, te(x) - 0.25]);
  }
  const edge = [...front, ...back.reverse()];
  return [...edge, ...edge.slice().reverse().map(([x, z]) => [-x, z])];
})();
// The ramp lowered behind the tail: the feet may not walk up it from the deck (a cargo net is
// strung across its head inside).
export const RAMP = {
  hinge: [0, 0.95, -7.0],                           // its hinge line at the foot of the hold's aft opening
  long: 2.45,
  half: 1.1,
  shut: 0,                                          // set below
  down: 0,
};
RAMP.shut = Math.atan2(TAIL - RAMP.hinge[2], 3.3 - RAMP.hinge[1]);       // standing up into the beaver tail, leaning aft
RAMP.down = -(Math.PI / 2 + Math.asin(RAMP.hinge[1] / RAMP.long));      // its foot on the deck behind
// The ramp's turn about its hinge (rotation.x of a hinge group whose ramp is built along +y from
// the hinge, its outer face toward -z), k 0 shut to 1 down.
export const rampTurn = (k) => RAMP.shut + (RAMP.down - RAMP.shut) * clamp(k);
const RAMP_FOOT = RAMP.hinge[2] - RAMP.long * Math.cos(Math.asin(RAMP.hinge[1] / RAMP.long));

const onLadder = (x, z) => {
  const { h, across } = ladderAt(x, z);
  return h > -0.06 && h <= LADDER.run && Math.abs(across) <= LADDER.half;   // its top tread runs back over the lip to meet the walkway
};
const onWalkway = (x, z) => z < le(x) - 0.02 && within({ kind: 'path', points: [WALKWAY.from, WALKWAY.to], half: WALKWAY.half }, x, z);
const onStep = (x, z) => x >= STEP.x[0] && x <= STEP.x[1] && Math.abs(z - DOOR[2]) <= STEP.half;

// Boarding brings the owner to stand on the deck off the starboard bow, out along the ladder's
// line 1.6 m past its foot, looking up it to the raised canopy: the beak, the windscreen, the
// starboard intake and the ladder all in view.
const STAND = [LADDER.foot[0] + LADDER.dir[0] * 1.6, 1.7, LADDER.foot[1] + LADDER.dir[1] * 1.6];
export const PORCH = {
  stand: STAND,
  look: [-0.9, 3.9, DOOR[2] - 0.4],
  floor(x, z, open = 0) {
    if (onStep(x, z)) return STEP_Y;
    if (onWalkway(x, z)) return skinTop(x, z);
    if (onLadder(x, z)) return open >= TIMING.walk ? ladderY(ladderAt(x, z).h) : null;
    return 0;
  },
  blocks: [
    { kind: 'poly', points: UNDER, high: 1 },
    { at: GEAR.nose.at, r: 0.45, high: 1 },
    ...[-1, 1].map((side) => ({ at: [side * GEAR.main.at[0], GEAR.main.at[1]], r: 0.7, high: 1 })),
    { kind: 'rect', at: [0, (TAIL + RAMP_FOOT) / 2], half: [RAMP.half + 0.2, (TAIL - RAMP_FOOT) / 2 + 0.2], high: 1 },
    // The ladder's feet, and its stringers, so its low treads are not stepped onto from the side.
    ...[-1, 1].map((side) => {
      const [fx, fz] = LADDER.foot;
      return { at: [fx + side * LADDER.dir[1] * (LADDER.half + 0.04), fz - side * LADDER.dir[0] * (LADDER.half + 0.04)], r: 0.07, high: 1 };
    }),
    ...[-1, 1].map((side) => {
      const mid = LADDER.run * 0.55;
      const off = side * (LADDER.half + 0.06);
      return {
        kind: 'rect',
        at: [LADDER.head[0] + LADDER.dir[0] * mid + LADDER.dir[1] * off, LADDER.head[1] + LADDER.dir[1] * mid - LADDER.dir[0] * off],
        half: [0.05, LADDER.run * 0.45],
        turn: Math.atan2(LADDER.dir[0], LADDER.dir[1]),
        high: 1,
      };
    }),
  ],
  via: [[-11.5, 1.7, 15.0], [-7.5, 1.7, 11.2]],
  away: 18,
  hint: 'Press F to run out the ladder and lift the canopy, then climb up onto the wing',
};

///////////////
// The inside
///////////////

// Heights of the floors inside, in the hull's coordinates.
export const WELL = 2.85;                           // the cockpit well's floor, behind the seat and in the footwell
export const SEAT_PAN = 3.3;                        // the seat's cushion
export const STEP_FORE = 4.93;                      // where the console's step plate ends forward: short of the glare shield's lip and of the sun visors hung over it
export const FOOT_STEP = 3.24;                      // the fold-down step beside the seat
export const DECK = 0.95;                           // the deck of the quarters, the airlock and the hold
export const EYE = 1.7;

// The cockpit well, inside the hump under the canopy: the seat on the centreline, the panel
// ahead under the glare shield, a console each side at hip height, and behind the seat a bay with
// the hatch down to the quarters. The pilot's eye 0.85 m over the cushion.
export const COCKPIT = {
  seat: [0, 4.32],                                  // the seat's middle, [x, z]
  well: { x: [-0.82, 0.82], z: [3.05, 6.0] },       // the well's walls and its ends, inside
  panel: { z: 5.25, top: 3.92 },                    // the panel's face and the glare shield's top edge
  console: { top: STEP_Y, x: [0.56, 0.82] },        // the side consoles: top, and from |x| out to the wall
  bay: { x: [-0.8, 0.8], z: [3.05, 3.9] },          // behind the seat
  hatch: { x: [-0.36, 0.36], z: 3.05 },             // the hatch down: its width, at the bay's aft edge
};
// The eye looks 5 degrees down, so the panel fills the bottom third of the view with the colour
// display in it, and the hangar or the sky the rest, over the glare shield.
export const HELM = { eye: [0, SEAT_PAN + 0.85, COCKPIT.seat[1]], look: [0, SEAT_PAN + 0.85 - 20 * Math.tan((5 * Math.PI) / 180), COCKPIT.seat[1] + 20] };
// The colour display in the middle of the panel, which the room's monitor is.
export const STATUS = [0, 3.62, COCKPIT.panel.z];

// The companion: a steep ladder-stair from the hatch at the back of the bay down to the quarters,
// 1.5 m long. Walked tread by tread, on the treads quarters.js draws.
export const COMPANION = { x: [-0.36, 0.36], z: [1.55, 3.05], treads: 4 };   // four treads, 0.3 m apart and 0.38 up: one tread to each 0.3 m stride
// What the feet stand on in the companion: the tread nearest along the slope (the treads are drawn
// where quarters.js puts them), the deck at its foot and the well at its head.
export const companionStep = (z) => {
  // Where two treads meet, the higher one: it is the one a ray from above meets first.
  const k = Math.min(COMPANION.treads + 1, Math.max(0, Math.floor(((z - COMPANION.z[0]) / (COMPANION.z[1] - COMPANION.z[0])) * (COMPANION.treads + 1) + 0.5 + 1e-6)));
  return DECK + ((WELL - DECK) / (COMPANION.treads + 1)) * k;
};
export const companionY = (z) => DECK + ((WELL - DECK) * clamp((z - COMPANION.z[0]) / (COMPANION.z[1] - COMPANION.z[0])));

// The quarters, under the hump between the cockpit and the airlock: a bunk along the starboard
// wall under its window, lockers and the galley along the port wall, the companion coming down at
// the forward end, the airlock's hatch in the aft bulkhead.
export const QUARTERS = {
  x: [-1.25, 1.25],
  z: [-0.85, COMPANION.z[0]],
  ceiling: 3.2,                                     // a lining under the hump, open over the companion
  bunk: { x: [-1.25, -0.55], z: [-0.75, 1.2], top: DECK + 0.55 },
  lockers: { x: [0.95, 1.25], z: [-0.1, 1.5] },
  galley: { x: [0.75, 1.25], z: [-0.8, -0.1], top: DECK + 0.92 },
};
// The airlock between the quarters and the hold: a short chamber with a pressure hatch at each
// end, each in a ring frame. The hatches are tall stadiums, not circles: a person walks through
// them upright.
export const AIRLOCK = { x: [-0.7, 0.7], z: [-1.85, -0.85] };
export const HATCH = { wide: 0.85, tall: 1.95, frame: 0.12 };
// The hold, in the deep centre body between the inner engines: tie-down rings and roller tracks in
// the deck, hoop frames and stringers on the walls, the cargo along both sides with an aisle
// between, the ramp at the aft end.
export const HOLD = {
  x: [-1.2, 1.2],
  z: [RAMP.hinge[2], AIRLOCK.z[0]],
  roof: 3.05,
  aisle: 0.45,                                      // half the aisle's width, kept clear down the middle
  rings: 0.5,                                       // the tie-down ring grid, metres
};

// The yaw that looks from `from` toward `to`.
const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));

const rect = (x, z, y, more = {}) => ({ kind: 'rect', at: [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2], half: [(x[1] - x[0]) / 2, (z[1] - z[0]) / 2], y, ...more });

// The areas, each given by the file that builds it (cockpit.js, quarters.js, hold.js).
export const AREAS = {
  cockpit: {
    id: 'cockpit',
    name: 'Cockpit',
    zone: 'cockpit',
    budget: 48000,
    lights: 2,
    spawn: { at: [0.2, WELL, 3.45], facing: Math.PI - 0.12 },
    shapes: [
      // The boarding step, over the sill and onto the starboard console's step plate, and the fold-
      // down step and the seat's cushion: floor only while the canopy is up. With it down, only the
      // bay is stood in; the seat is sat in from there.
      rect([STEP.x[0], -0.56], [DOOR[2] - STEP.half, STEP_FORE], STEP_Y, { door: true }),   // ends short of the glare shield's lip (z 5.16), which stands over it
      rect([-0.56, -0.28], [3.45, 5.0], FOOT_STEP, { door: true }),   // over the bay's front edge, so the grid steps from one to the other
      rect([-0.26, 0.26], [4.15, 4.55], SEAT_PAN, { door: true }),
      // The bay: the hatch's mouth, then a strip behind the seat kept 15 cm off the grab rail's
      // uprights, from the foot step's aft edge across to the port side of the seat, where the eye
      // looks past the headbox to the panel; it meets the foot step along 28 cm of its aft edge.
      rect([-0.18, 0.18], [COCKPIT.bay.z[0], 3.25], WELL),
      rect([-0.28, 0.32], [3.25, 3.45], WELL),
      rect([-0.56, -0.28], [3.3, 3.45], WELL),
    ],
    anchors: {
      seat: { at: [0, SEAT_PAN, COCKPIT.seat[1]], facing: Math.PI },
      bay: { at: [0.2, WELL, 3.45], facing: Math.PI - 0.12 },
      step: { at: [-0.7, STEP_Y, DOOR[2]], facing: -Math.PI / 2 },
    },
  },
  companion: {
    id: 'companion',
    name: 'Companion',
    zone: 'quarters',
    budget: 4000,
    lights: 0,
    spawn: { at: [0, companionStep(2.3), 2.3], facing: 0 },
    shapes: [{ kind: 'rect', at: [0, (COMPANION.z[0] + COMPANION.z[1]) / 2], half: [0.18, (COMPANION.z[1] - COMPANION.z[0]) / 2], floor: (x, z) => companionStep(z) }],
  },
  quarters: {
    id: 'quarters',
    name: 'Quarters',
    zone: 'quarters',
    budget: 36000,
    lights: 2,
    spawn: { at: [0.2, DECK, 0.6], facing: facing([0.2, DECK, 0.6], [0, DECK, -2]) },
    // The aisle only, kept 16 cm (the camera's near plane and 5 cm) off the lining, the curtain and the lockers.
    shapes: [rect([-0.32, 0.45], [-0.55, 1.25], DECK), rect([-0.25, 0.25], [1.2, QUARTERS.z[1]], DECK)],
    blocks: [
      { kind: 'rect', at: [(QUARTERS.bunk.x[0] + QUARTERS.bunk.x[1]) / 2, (QUARTERS.bunk.z[0] + QUARTERS.bunk.z[1]) / 2], half: [(QUARTERS.bunk.x[1] - QUARTERS.bunk.x[0]) / 2, (QUARTERS.bunk.z[1] - QUARTERS.bunk.z[0]) / 2] },
      { kind: 'rect', at: [(QUARTERS.lockers.x[0] + QUARTERS.lockers.x[1]) / 2, (QUARTERS.lockers.z[0] + QUARTERS.lockers.z[1]) / 2], half: [(QUARTERS.lockers.x[1] - QUARTERS.lockers.x[0]) / 2, (QUARTERS.lockers.z[1] - QUARTERS.lockers.z[0]) / 2] },
      { kind: 'rect', at: [(QUARTERS.galley.x[0] + QUARTERS.galley.x[1]) / 2, (QUARTERS.galley.z[0] + QUARTERS.galley.z[1]) / 2], half: [(QUARTERS.galley.x[1] - QUARTERS.galley.x[0]) / 2, (QUARTERS.galley.z[1] - QUARTERS.galley.z[0]) / 2] },
    ],
    anchors: {
      bunk: { at: [-0.4, DECK, 0.2], facing: Math.PI / 2 },
      galley: { at: [0.35, DECK, -0.45], facing: -Math.PI / 2 },
      lockers: { at: [0.45, DECK, 0.7], facing: -Math.PI / 2 },
    },
  },
  airlock: {
    id: 'airlock',
    name: 'Airlock',
    zone: 'airlock',
    budget: 15600,
    lights: 1,
    spawn: { at: [0, DECK, -1.35], facing: 0 },
    // It runs through both hatches' frames to meet the floors either side.
    shapes: [rect([-0.18, 0.18], [AIRLOCK.z[0] - 0.15, AIRLOCK.z[1] + 0.35], DECK)],   // where the hatch frames' round sills rise no more than 5 cm
  },
  hold: {
    id: 'hold',
    name: 'Hold',
    zone: 'hold',
    budget: 24000,
    lights: 3,
    spawn: { at: [0, DECK, -2.6], facing: 0 },
    shapes: [rect([-0.27, 0.27], [HOLD.z[0] + 0.4, -2.0], DECK), rect([-0.18, 0.18], [-2.05, HOLD.z[1] + 0.15], DECK)],   // the aisle, clear of the cargo's straps and the ramp's net
    anchors: {
      ramp: { at: [0, DECK, HOLD.z[0] + 0.6], facing: 0 },
    },
  },
};

// The doorways between the areas. The file on the far side from the cockpit builds each.
export const DOORWAYS = {
  hatch: { id: 'hatch', between: ['cockpit', 'companion'], at: [0, WELL, COMPANION.z[1]], span: [COMPANION.x[1] * 2, 1.7], facing: 0 },
  companion: { id: 'companion-foot', between: ['companion', 'quarters'], at: [0, DECK, COMPANION.z[0]], span: [COMPANION.x[1] * 2, 2.0], facing: 0 },
  inner: { id: 'airlock-inner', between: ['quarters', 'airlock'], at: [0, DECK, AIRLOCK.z[1]], span: [HATCH.wide, HATCH.tall], facing: 0 },
  outer: { id: 'airlock-outer', between: ['airlock', 'hold'], at: [0, DECK, AIRLOCK.z[0]], span: [HATCH.wide, HATCH.tall], facing: 0 },
};

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add inside, all zones together; the most any zone with the
// zones through its doorways may hold; and outside, what each file adds to the hull (all of it
// together is held to 12,000 by the check).
export const BUDGET = {
  boarding: 7000,                                   // the canopy as seen from inside: frame, glass, latches, handle
  cockpit: 42000,                                   // the well, seat, panel, consoles, overhead, the hatch and the bay
  quarters: 54000,                                  // the companion, the quarters and the airlock with both hatches
  hold: 24000,                                      // the hold, its cargo, the ramp's inner face and the net
  entry: 800,                                       // what is built round the hull outside while boarding
  seen: 100000,
};
export const HULL_BUDGET = {
  hull: 6700,                                       // skin, hump, beak, intakes, nacelles, jet pipes, fins, ramp, lamps, markings
  gear: 1500,                                       // the three legs, their wheels, bays and doors
  boarding: 2200,                                   // ladder, slot door, canopy frame and panes, hinge and ram, walkway paint
  flight: 400,                                      // the burn's cores and plumes, the scorch on the deck
};
