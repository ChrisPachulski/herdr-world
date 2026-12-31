// The floor plan of the TARDIS's inside, in the console room's own coordinates: metres, the
// platform the console stands on is the floor at y = 0, the doors are toward +z, the console's
// middle is x = 0, z = 0; seen from the doors, +x is to the right. Every builder reads its
// measurements from here and none changes them. The engine walks the owner over it (see
// world/floorplan.js), draws only the zones the owner can see into, and the check proves that
// every area can be walked to from the doors.
//
// Kinds of walkable shape. Each has a floor: `y`, or `floor(x, z)` for a ramp or a stair.
//   { kind: 'circle', at: [x, z], r }
//   { kind: 'ring', at: [x, z], r0, r1, a0, a1 }       a1 > a0, angles as atan2(x, z) about `at`; leave out a0 and a1 for a whole ring
//   { kind: 'rect', at: [x, z], half: [hx, hz], turn } turned by `turn` about y; its own +z points along (sin turn, cos turn)
//   { kind: 'path', points: [[x, z], ...], half }      everywhere within `half` of the line through the points
//   { kind: 'poly', points: [[x, z], ...] }
// A shape may have `holes`, shapes cut out of it, and `door: true` when it is walkable only
// while the doors stand open. Blocks are circles { at, r } or rects { at, half, turn } that stand
// on the floor; `low` and `high` limit a block to floors between those heights.
// A facing is a yaw: 0 looks toward -z, PI / 2 toward -x, as the walking eye turns.

import { floorsAt } from '../../floorplan.js';
import * as OBSERVATORY from './areas/closets/observatory-plan.js';
import { WAYS as RECONFIGURATION, STANDS as RECONFIGURED } from './areas/closets/reconfiguration-plan.js';

const TAU = Math.PI * 2;

// How far every drawn face keeps from the walker, all through the ship: the camera's near plane
// (10 cm), half a body's width (25 cm) and a centimetre to spare. The tests measure the 35 cm from
// the eye and the body.
export const CLEAR = 0.36;

// The cloister bell, as every room shows it: a stroke every 2.6 s that dies away. 1 at the stroke.
export const TOLL = 2.6;
export const toll = (t) => Math.exp(-((((t % TOLL) + TOLL) % TOLL) * 2.2));
// How far behind the console room's stroke it reaches a place `d` metres from the console.
export const tollAt = (t, d) => toll(t - d * 0.06);

export const SIZE = 2;                             // the box stands at twice the prop's size; its parts are measured at the prop's size
// Inside, the doors the owner walks through are at the prop's own size, a person tall, though the
// box walked up to outside is twice that: a point p of the box is the point THRESHOLD.room +
// GROW * (p - THRESHOLD.ship) of the room (hullMap in world/floorplan.js), and the owner's eye
// eases from the box's measure to the room's over the first metres in (world/cabin.js).
export const GROW = 1 / SIZE;

// The console room, at the set's size (design.md, "The console room"): a round room 12.4 m
// across inside its wall, the platform 7 m across in the middle of it, the wall upright to a
// little over head height and then leaning in as a beehive dome to the small cream canopy round
// the rotor's top, about 4.5 m over the platform. The pit round the platform is lower and the
// landing inside the doors a little higher.
export const PIT = -1.2;
export const LANDING = 0.35;
export const FOOT = 3.35;                           // where the ramp leaves the platform
export const HEAD = 4.7;                            // where it meets the landing
export const WIDE = 1.2;                            // half the ramp's width, its stringers clear of the two struts either side of its foot
export const LAND = 1.35;                           // half the landing's width
export const DECK = 3.5;                            // the platform's edge, from the middle
export const WALL = 7.7;                            // the room's wall at its foot, from its middle: 1.5 m further out than first built, so every walk round the pit and along the wall is wide (owner, 2026-11-30)
export const EAVE = 2.3;                            // where the upright wall starts to lean in, over the platform
export const CROWN = 4.3;                           // where the rotor's housing meets the canopy
export const CANOPY = { y: CROWN + 0.2, r: 1.1 };   // the cream ceiling disc round the rotor's top, little wider than its collar: the dome closes on its rim (20, 44)
export const RISE = CANOPY.y - EAVE;                // how far the dome rises above the eave
// The dome's line from the eave (s = 0) to the canopy's rim (s = 1): upright at the eave, then
// leaning in as a near-straight facet, flattening only just under the canopy. { r, y } at s. Every part that stands near the dome
// (the shell, the struts, the cables, the stair's bay) reads it from here.
export const LEAN = 1.4;                            // the dome's line is a superellipse of this power: upright at the eave, then a near-straight steep lean (20, 44)
export const domeAt = (s) => {
  const f = (Math.min(1, Math.max(0, s)) * Math.PI) / 2;
  return { r: CANOPY.r + (WALL - CANOPY.r) * Math.cos(f) ** (2 / LEAN), y: EAVE + RISE * Math.sin(f) ** (2 / LEAN) };
};
// The dome's height over a point `r` from the middle, between the eave and the canopy; the
// wall's or the canopy's beyond them.
export const domeY = (r) => {
  if (r >= WALL) return EAVE;
  if (r <= CANOPY.r) return CANOPY.y;
  return EAVE + RISE * (1 - ((r - CANOPY.r) / (WALL - CANOPY.r)) ** LEAN) ** (1 / LEAN);
};
export const BACK = Math.PI;                        // the corridor, straight across the room from the doors
export const STAIR = 4.2;                           // the stairs down under the grating, back left seen from the doors
export const rampY = (z) => LANDING * Math.min(1, Math.max(0, (z - FOOT) / (HEAD - FOOT)));

// The steps down from the back of the platform to the pit, toward the corridor.
export const STEPS = { half: 1.45, top: -DECK, bottom: -4.7 };   // 1.7 times as wide as first built (0.85), the two struts that flank their head stood out to let them by, and short of the wall across from the doors by a walk round behind their foot
const PLATFORM = DECK - 0.18 - CLEAR;               // walkable radius inside the platform rail and the foam rolls on it (deck.js RAIL)
const RAMP_HALF = WIDE - 0.08 - CLEAR;              // clear width either side between the ramp rails
const RAMP_JOIN = Math.sqrt(PLATFORM ** 2 - WIDE ** 2) - 0.05;
const STEP_HALF = STEPS.half - 0.06 - CLEAR;        // clear width either side of the middle, inside the rails
const STEP_SIDE = STEPS.half + 0.06 + CLEAR;        // and the pit's floor beside them, outside the rails and the stringers
// Beside the back steps, under their stringers and rails (deck.js), and clear of the rails out
// past their feet.
const besideSteps = [-1, 1].map((sx) => ({ kind: 'rect', at: [sx * (STEP_HALF + STEP_SIDE) / 2, (STEPS.top + STEPS.bottom - 0.04 - CLEAR) / 2], half: [(STEP_SIDE - STEP_HALF) / 2, (STEPS.top - STEPS.bottom + 0.04 + CLEAR) / 2] }));
// The flat head overlaps the round deck across the whole tread, including beside the rails.
const STEP_HEAD = -Math.sqrt(PLATFORM ** 2 - STEP_HALF ** 2) + 0.01;
const STEP_FOOT = STEPS.bottom - 0.1;
const stepY = (z) => PIT * Math.min(1, Math.max(0, (STEPS.top - z) / (STEPS.top - STEPS.bottom)));
// A flat floor running on under a stair holds the feet, as the floor nearest them, until the stair
// is more than a step above it, and then the stair cannot be climbed. So the floor under each stair
// is cut away from its top down to where it is TREAD above the floor, and the feet take to it there.
const TREAD = 0.2;
// The back steps are steep, their treads close over the pit's floor at their foot: under them the
// floor is cut further down, to where the stair is 12 cm over it, so a body standing there is clear
// of the tread at its waist.
const STEPS_CUT = STEPS.top - (STEPS.top - STEPS.bottom) * (1 - 0.12 / -PIT);

// The open iron stair round the wall on the left as you walk in (frames 15, 44; design.md 3a).
// The iron ladder on the wall deep in on the left (frames 21, 30) goes from the pit floor up to
// PERCH, the small landing at the stair's low end, at about the walk-in eye's height behind the
// crossed struts. From there the stair climbs back toward the doors, curving with the wall, from
// its foot at bearing `foot` to its head at `head`, and the gallery runs on from the head over the
// doors' end to `end`, left of the doorway and well over the walk-in eye. All three run round the
// room's middle between r0 and r1, in front of the wall's foot; bearings are atan2(x, z). The dome
// is too low over the wall for a walkway under it, so over them the wall stands upright as a tall
// bay, BAY, to `top` and its roof runs on in from there to the canopy's rim at `crown`, finished as
// the dome is, so the space over the stair reads as the dome, never a flat dark slab, and one on
// the gallery looks out level under it across the whole room (design.md 3a). Their inner edge r0
// comes in toward the room's middle as far as the struts and their limbs under them allow.
export const PERCH = { y: 1.7, r0: 4.6, r1: WALL - 0.3, end: -1.95 };
export const CLIMB = { foot: -1.42, head: -0.8, r0: PERCH.r0, r1: PERCH.r1 };
export const GALLERY = { y: 2.6, r0: PERCH.r0, r1: PERCH.r1, end: -0.27 };  // low enough that the eye on it sees under the bay's roof edge to the far dome
export const climbY = (x, z) => PERCH.y + (GALLERY.y - PERCH.y) * Math.min(1, Math.max(0, (Math.atan2(x, z) - CLIMB.foot) / (CLIMB.head - CLIMB.foot)));
export const BAY = { a0: PERCH.end - 0.06, a1: GALLERY.end + 0.06, r: PERCH.r0 - 0.1, top: GALLERY.y + 2.5, crown: CANOPY.y + 0.03 };
// `hatch` is how far out the hole it comes up through begins, and `head` where the climb sets the
// owner down: on the landing before the hole, never over it.
export const LADDER = { a: -1.75, wall: WALL - 0.1, foot: WALL - 0.9, hatch: WALL - 1.15, head: WALL - 1.45, half: 0.36 / (WALL - 0.55) };
// The walkable band of the landing, the stair and the gallery: off the rail over the inner
// stringer (deck.js), and off the ladder's rungs where it stands up through the landing.
const STAIRWAY = [PERCH.r0 - 0.06 + 0.02 + CLEAR, LADDER.wall - 0.02 - 0.03 - CLEAR];
export const ladderAt = (r, y) => [r * Math.sin(LADDER.a), y, r * Math.cos(LADDER.a)];

// The stairs under the grating: a well in the pit floor along STAIR, its head in the pit at
// r = WELL.head, running in under the platform's edge to its foot at r = WELL.foot on the floor
// below, by the roots under the console. The stair is as steep as a body going down it allows:
// the nosing of a tread rises half a riser over the line of the stair, and no tread may stand
// within the body's reach of the walker higher than its 50 cm from the feet (tardis.parts.mjs).
// Its foot is open to either side: the handrails start at their newel posts only where the treads
// stand 0.4 m over the floor, so the floor runs on round the stair's foot between it and the roots,
// out to the rest of the floor down there.
export const UNDER = -4.0;                          // the floor beneath the console room
// `half` is half the opening in the pit's floor, as wide as the struts either side of its head
// allow; the treads run `step` either side of the stair's middle on stringers `stringer` out,
// which carry the handrails; the rail round the well's mouth stands `rail` out and the shaft's
// walls `wall` out (deck.js, under.js). `rise` is each riser's height and `newel` how far out
// from the middle the handrails start.
export const WELL = (() => {
  const [half, head, foot] = [1.05, 4.95, 2.45];
  const newel = foot + ((head - foot) * 0.4) / (PIT - UNDER);
  return { head, foot, half, step: half - 0.05, stringer: half - 0.025, rail: half + 0.15, wall: half + 0.22, rise: 0.175, newel };
})();
const along = (r, side = 0) => [r * Math.sin(STAIR) + side * Math.cos(STAIR), r * Math.cos(STAIR) - side * Math.sin(STAIR)];
const down = (r, y) => [r * Math.sin(STAIR), y, r * Math.cos(STAIR)];
export const UNDER_R = 6.9 - 0.38 - CLEAR;          // the walkable floor under the grating, inside the valve wheels on its round wall (under.js)
// The cage of coral round the rotor's foot (under.js): CAGE.roots roots from the dish, the first at
// bearing CAGE.from and the rest evenly round, each through `path`'s points, [out from the middle,
// up from the floor, how far through its twist], twisting CAGE.twist one way and the next the other.
export const CAGE = { roots: 7, from: 0.18, twist: 0.3, path: [[1.75, -0.05, 0], [1.4, 0.45, 0.25], [1.5, 1.15, 0.5], [1.62, 1.8, 0.75], [1.45, PIT - UNDER - 0.62, 1]] };
// The bundles of cable from the collar down to the floor and away across it (under.js): how many in
// each, and the bearing of the first, the rest 0.09 on round. They come down past the body between
// 1.5 m and 2 m out from the middle.
export const BUNDLES = [[4, 0.72], [3, 2.75], [3, 5.35]];
// The cables left dangling from the joists down there (under.js): bearing, distance out and how
// far each hangs; the lamp hung on its flex by the fuse board; and the crates by the far wall:
// bearing, distance out, how high each stands and how big it is, and its turn.
export const DANGLING = [[0.2, 5.0, 0.95], [1.9, 5.9, 0.75], [3.05, 4.9, 1.0], [5.0, 5.4, 0.85], [5.85, 6.0, 0.6]];
export const HUNG_LAMP = [5.55, 5.9];
export const CRATES = [[1.12, 6.5, 0, 0.7, 0.1], [1.2, 6.5, 0.7, 0.55, -0.2], [1.27, 6.45, 0, 0.6, 0.3], [1.0, 6.3, 0, 0.5, 0.5]];
const STAIR_FOOT = WELL.foot - 0.03 - CLEAR;        // the stair's walk runs on this far onto the floor past its foot
const RAILS_FOOT = WELL.newel - 0.05 - CLEAR;       // the floor down under keeps this far off the handrails' newel posts and their caps
const WELL_SIDE = WELL.rail + 0.03 + CLEAR;         // clearance beside the shaft and off its rails (under.js)
const WELL_END = WELL.head + 0.03 + CLEAR;          // how far the top tread runs on past the stair's head, off the rails' heads
const WELL_TREAD = WELL.stringer - 0.025 - CLEAR;   // half the walk down the steps, inside their handrails (under.js)
// The cut in the pit's floor round the well (under.js): beside the shaft and off the rails along its
// sides as far as the stair's head, and round the ends of those rails and of the stair's handrails
// there, so the feet come round behind the head onto the top tread.
const WELL_CUT = [
  { kind: 'rect', at: along((WELL.head + 0.03 + WELL.foot) / 2), half: [WELL_SIDE, (WELL.head + 0.03 - WELL.foot) / 2], turn: STAIR },
  ...[-WELL.rail, -WELL.stringer, WELL.stringer, WELL.rail].map((side) => ({ kind: 'circle', at: along(WELL.head, side), r: 0.03 + CLEAR })),
];
// The pipes along the foot of the wall (deck.js), in runs by bearing with gaps between them: one
// across from the doors, where the pit's floor runs on to the wall (MOUTH), and one behind the
// well's head, as far to either side of the stair as the rails round its mouth reach and a walk
// round their heads needs.
export const PIPES = [[0.62, 1.6], [1.9, 2.58], [3.7, STAIR - 0.42], [STAIR + 0.42 - 2 * Math.PI, 5.5 - 2 * Math.PI]];
const wellY = (x, z) => {
  const r = x * Math.sin(STAIR) + z * Math.cos(STAIR);
  return UNDER + (PIT - UNDER) * Math.min(1, Math.max(0, (r - WELL.foot) / (WELL.head - WELL.foot)));
};

// The pit's walkable grating runs from just outside the platform's drum to PIT_EDGE, short of the
// pipes along the wall's foot.
const PIT_EDGE = WALL - 0.65;
// The hole in the pit under the walkway and the landing, down to the cables below (frame 15):
// half its width and where it starts; it runs to the wall round the doors.
export const HOLE = { x: LAND + 0.2, z0: DECK - 0.1 };

// The corridors: round-walled, at the level of the pit.
export const LEVEL = PIT;
export const CORRIDOR = { half: 1.3, radius: 2.0, axis: 1.2, clear: CLEAR };  // half the walkable width; the round wall's radius, its middle that high above the floor; how far short of a face across it a corridor's floor stops
// The corridors were first laid out for a 4 m round, about a hub at (0, -16), 9.6 m down the
// corridor from the console room. They are walked half as wide again now, so the whole web of them
// is drawn GROWN times as large about its hub, and the hub stands two and a half times as far down
// its corridor. `laid` gives where a point of that first layout stands now: every corridor,
// crossing, door and anchor past the hub is placed through it, and each room hangs from the end of
// the corridor that leads to it.
export const GROWN = 1.5;
export const HALL = { from: -(WALL + 0.2), long: 2.5 * 9.6 };  // the corridor from the console room: where its length is measured from, and its length to the hub
export const HUB = [0, HALL.from - HALL.long];
export const laid = (x, z) => [x * GROWN, HUB[1] + (z + 16) * GROWN];
// A side door stood 1.66 m out from its corridor's middle in that first layout (the round wall's
// chord and the leaf's set-back); `laidDoor` gives where the same door's leaf stands now, as far
// along its corridor in proportion and DOOR_PLANE + 0.1 out from its middle.
const laidDoor = (at, into, out) => {
  const c = laid(at[0] - into[0] * 1.66, at[1] - into[1] * 1.66);
  return [c[0] + into[0] * out, c[1] + into[1] * out];
};
// The ends of the corridors to the wardrobe, the library and the zero room, at their doors.
const WEST_END = laid(-18.45, -20);
const EAST_END = laid(19.45, -20);
const SOUTH_END = laid(0, -40.45);

// The way into the corridors is hidden. The stretch of the console room's wall straight across
// from the doors is a leaf in the wall's own finish, ribs, band and roundels and all, and from the
// room nothing tells it from the wall either side. It gives only to feet pressed against it for a
// moment (room.js): it sinks back and slides up, and the corridor is there behind it. `half` and
// `crown` are the opening's half width at the floor and its height, a round-headed arch that
// stays under the eave; `deep` how far back the corridor starts behind the wall; `walk` half the
// walkable way through; `stop` how far from the room's middle the pit's floor runs on toward the
// leaf, where the wall holds the feet; `press` how near that the feet must be held (a walk head-on
// at a wall stops within one stride of it, world/floorplan.js STRIDE), `slow` the
// most they may be moving (metres a second: a walk along the wall goes by faster) and `hold` for
// how long, before it gives; `linger` how far inside the wall the owner keeps it open by standing
// near; `near` how near it opens to one coming back down the corridor.
export const MOUTH = (() => {
  const [half, crown] = [1.65, 3.2];
  const r = (half * half + crown * crown) / (2 * crown);
  return { half, crown, r, axis: crown - r, deep: 0.5, walk: 1.3, stop: WALL - 0.5, press: 0.3, slow: 2.75, hold: 0.2, linger: 1.3, near: 6.0, recede: 0.34, seconds: 1.1 };
})();
// Where the wall holds feet `x` across from the leaf's middle, from the room's middle: the pit's
// floor bows out before the leaf, from the pit's own edge either side of the way through to
// MOUTH.stop at its middle, in one round with no step in it, so a walk round the pit that leans on
// the wall slides on past. `BOW` is that round: its middle, toward the leaf, and its radius.
const BOW = (() => {
  const edge = WALL - 0.65;                         // the pit's own edge (PIT_EDGE)
  const z1 = Math.sqrt(edge ** 2 - MOUTH.walk ** 2);
  const c = (MOUTH.stop ** 2 - MOUTH.walk ** 2 - z1 ** 2) / (2 * (MOUTH.stop - z1));
  return { c, r: MOUTH.stop - c };
})();
export const mouthStop = (x) => (Math.abs(x) < MOUTH.walk ? Math.hypot(x, BOW.c + Math.sqrt(BOW.r ** 2 - x * x)) : WALL - 0.65);
// The opening's height at `x` across from its middle, over the pit's floor; null beside it.
export const mouthOver = (x) => (Math.abs(x) < MOUTH.r ? Math.max(0, MOUTH.axis + Math.sqrt(MOUTH.r ** 2 - x * x)) : null);
// And its sill there: the floor across its foot, or its round's lower side where it bulges past its foot.
export const mouthUnder = (x) => (Math.abs(x) <= MOUTH.half ? 0 : Math.max(0, MOUTH.axis - Math.sqrt(Math.max(0, MOUTH.r ** 2 - x * x))));

// The wardrobe: a tall round room with a spiral stair round a column to a gallery.
// `stair` is its treads' outer radius, `inner` the gallery's inner edge, `bridge` half the bridge's
// width from the stair's head to the gallery, between its rails, and `rail` the clothes rails' radius,
// 40 cm in from the wall. `door` is the doorway's width from the corridor, and `swing` how far each
// of its two leaves turns open into the room. The stair, the bridge, the gallery and the way in are
// each walked about twice as wide as they were first built, and the room is a metre wider round
// to hold them; its middle stands that much further from the corridor's end. (And 70 cm wider again, with the
// gallery's edge a metre further out: as wide to walk, but a ledge round the room as in its target,
// the tiers over it and the dome seen from the floor.)
export const WARDROBE = (() => {
  const r = 7.2;
  return { at: [WEST_END[0] - 0.05 - r, WEST_END[1]], r, tall: 9, gallery: LEVEL + 3.6, column: 0.48, stair: 2.45, a0: Math.PI / 2, turn: 1.6 * Math.PI, inner: 4.4, under: 0.7, bridge: 1.1, rail: r - 0.4, door: 3.0, swing: 1.45 };
})();
// How far in from the walls the clothes reach: the rails less the widest hem, a frock's.
const HEMS = WARDROBE.rail - 0.41;
// A point `r` out from the room's middle at angle `a` round it.
const inWardrobe = (a, r) => [WARDROBE.at[0] + r * Math.sin(a), WARDROBE.at[1] + r * Math.cos(a)];
// The dressing corner, each piece where it stands from the wall: the cheval mirror and the dress
// form beside it, at their angles round the room and their distances out from its middle. The scarf
// and the hat stand on the gallery at angle `a`, a metre in from the wall.
export const DRESSING = { mirror: { a: Math.PI + 0.78, r: WARDROBE.r - 0.78 }, form: { a: Math.PI + 1.1, r: WARDROBE.r - 0.9 } };
export const SCARF_STAND = { a: Math.atan2(-3.8, 2.4), r: WARDROBE.r - 1.0 };
// The parlour on the floor across from the doors, each piece at its angle round the room and its
// distance out from the middle: the chaise longue along the wall (`half` its length and depth), the
// trunks stacked beside it, two dressed mannequins and a hat stand.
export const PARLOUR = {
  chaise: { a: -0.376, r: 5.05, half: [1.23, 0.46], turn: -0.574, grow: [1.07, 1.5] }, // to the far side of its rolled arm; turned side on to the landing, and grown past a real one's size to read as the target's from there; 5 cm deeper at the front than the chaise for its throw's folds
  trunks: { a: -0.147, r: 2.95, half: [0.45, 0.3], turn: -1.053 }, // stacked under the stair's head, before the chaise's right half as the landing sees it, a way left between them
  forms: [{ a: -0.76, r: 5.55, grow: 1.45 }, { a: -0.96, r: 5.55, grow: 1.45 }],   // grown past life size to stand as large from the landing as the target's
  hatstand: { a: Math.PI + 0.42, r: 5.6 },                        // by the dressing screen
  cases: { a: Math.PI + 0.3, r: 6.0, half: [0.42, 0.27], turn: 0 }, // two more trunks stacked before the dressing screen, beside the hat stand
};
// The bridge's walk: from the inner end of its drawn floor, 26 cm in from the treads' outer edge
// (wardrobe.js stair), to on over the gallery's. BRIDGE_STEP is the way out onto it over the stair's
// own top treads, from inside their walkable edge to just under the bridge's end.
const BRIDGE_WAY = [WARDROBE.stair - 0.26, WARDROBE.inner + 0.5];
const BRIDGE_STEP = [WARDROBE.stair - 0.09 - CLEAR - 0.05, BRIDGE_WAY[0] + 0.02];
// Past the stair's top step the bridge's drawn floor starts square across it, 26 cm in from the
// treads' outer edge (wardrobe.js stair): the walk there keeps beyond that line out to its sides.
const BRIDGE_FROM = Math.hypot(WARDROBE.stair - 0.26, WARDROBE.bridge - 0.02 - CLEAR) + 0.02;
// The doors' leaves (wardrobe.js doors) each hang at the frame's edge 33 cm in from the wall's line
// and turn `swing` into the room: where each one's free edge stands then, along the way in and out
// from its middle, and how far either side of the way in the walk keeps clear of their faces.
const LEAF = WARDROBE.door / 2;
const LEAF_OPEN = { x: WARDROBE.r - 0.33 - LEAF * Math.sin(WARDROBE.swing), z: LEAF * (1 - Math.cos(WARDROBE.swing)) };
const LEAF_KEEP = LEAF_OPEN.z - 0.09 - 0.01 - CLEAR;       // (what is made on them stands 9 cm off their middles)
// Where the scarf's stand, the dress form and the middle of the stair's foot stand on the floor.
const SCARF_AT = inWardrobe(SCARF_STAND.a, SCARF_STAND.r);
const FORM_AT = inWardrobe(DRESSING.form.a, DRESSING.form.r);
const SPIRAL_FOOT = inWardrobe(WARDROBE.a0, (WARDROBE.column + 0.01 + WARDROBE.stair) / 2);
// The eleventh Doctor's outfit and his fez, on a round stand of their own before the column, where one sees it
// coming in: its middle at angle `a` round the room and `r` out, `turn` the way it faces (the doors), `size` the
// stand's radius and `tall` its height, and where on it, across and toward the front, the outfit and the fez stand.
export const SHOWPIECE = { a: 0.464, r: 1.23, turn: 1.8, size: 0.5, tall: 0.15, outfit: [0.145, -0.02], fez: [-0.335, 0.13, 1.3] };   // (near enough the column to leave a metre's way past the trunks)
const onShow = ([x, z, y = 0]) => { const [cx, cz] = inWardrobe(SHOWPIECE.a, SHOWPIECE.r); const [s, c] = [Math.sin(SHOWPIECE.turn), Math.cos(SHOWPIECE.turn)]; return [cx + x * c + z * s, LEVEL + SHOWPIECE.tall + y, cz - x * s + z * c]; };
// The rail of five outfits to try on, standing free beside the mirror: its middle at angle `a`
// round the room and `r` out, `long` metres along.
export const VALET = { a: Math.PI + 1.68, r: WARDROBE.r - 1.55, long: 2.0 };
const valetAt = (k) => [WARDROBE.at[0] + VALET.r * Math.sin(VALET.a) + k * Math.cos(VALET.a), WARDROBE.at[1] + VALET.r * Math.cos(VALET.a) - k * Math.sin(VALET.a)];
const spiralY = (x, z) => {
  let a = Math.atan2(x - WARDROBE.at[0], z - WARDROBE.at[1]) - WARDROBE.a0;
  a = ((a % TAU) + TAU) % TAU;
  return LEVEL + (WARDROBE.gallery - LEVEL) * Math.min(1, a / WARDROBE.turn);
};
const topOfStair = WARDROBE.a0 + WARDROBE.turn;

export const LIBRARY = {
  at: [EAST_END[0] + 0.05 + 8, EAST_END[1] - 4], half: [8, 7], tall: 6.5, deck: LEVEL + 3.2, upper: LEVEL + 6.0, ledge: 2.27, deep: 0.42, clear: CLEAR,
  entry: { half: 1.5, spring: 1.45 },
  pass: { half: 2.15, spring: 0.8 },
};
// `deck` and `upper` are the floors of the two galleries, one over the other, both walked;
// `ledge` is how far each reaches out from the walls and `deep` how deep the shelves are;
// `clear` is how far every drawn face keeps from the walker: the camera's near plane and half a
// body's width. KEEP is how far the floor keeps from the walls: the shelves, the 2 cm their uprights
// and the brass of the Encyclopedia's case stand proud of them, and that.
// `entry` is the round-headed arch in from the east corridor and `pass` the one through to the
// pool: half the width of each, and where its round head springs from the floor. Both crowns stand
// 9 cm under the gallery's boards over them, so the wider pass springs low.
const KEEP = LIBRARY.deep + 0.05 + LIBRARY.clear;
// How far either side of an arch's middle the feet go through it: clear of its jambs, and at the
// eye (PLAN.eye, 1.7 m up) clear of its round head where that springs below the eye, with 2 cm to
// spare for the flat facets the round is drawn in.
const underArch = ({ half, spring }) => Math.sqrt((half - 0.02 - CLEAR) ** 2 - Math.max(0, 1.7 - spring) ** 2);
// The stair up to the library's gallery, against the south gallery's edge: it rises toward -x
// from `foot` to `head`, onto the west gallery at its edge.
const SHELFHEAD = LIBRARY.at[0] - LIBRARY.half[0] + LIBRARY.ledge;
const SHELFWIDE = 0.97;                             // half the stair's width
export const SHELFSTAIR = { at: [SHELFHEAD + 2, LIBRARY.at[1] - LIBRARY.half[1] + LIBRARY.ledge + SHELFWIDE], half: [2.1, SHELFWIDE], foot: SHELFHEAD + 4, head: SHELFHEAD };
const shelfY = (x) => LEVEL + (LIBRARY.deck - LEVEL) * Math.min(1, Math.max(0, (SHELFSTAIR.foot - x) / (SHELFSTAIR.foot - SHELFSTAIR.head)));
// The stair's walkable band: clear of the gallery's edge on its wall side, whose rail stands 6 cm
// proud of it and the moulding under its boards 8 cm, and of its own handrail and newel, 12 cm in
// from its open side. It runs on over the west gallery's edge, through the gap in its balustrade.
const shelfWay = () => {
  const z0 = SHELFSTAIR.at[1] - SHELFSTAIR.half[1] + 0.08 + LIBRARY.clear;
  const z1 = SHELFSTAIR.at[1] + SHELFSTAIR.half[1] - 0.12 - LIBRARY.clear;
  const x0 = LIBRARY.at[0] - LIBRARY.half[0] + KEEP;
  return { kind: 'rect', at: [(x0 + SHELFSTAIR.foot) / 2, (z0 + z1) / 2], half: [(SHELFSTAIR.foot - x0) / 2, (z1 - z0) / 2], floor: (x) => shelfY(x) };
};
// A gallery's walkable strip along each wall, KEEP out from the shelves to clear of the
// balustrade on its edge, whose posts and rail stand 6 cm proud of it.
const galleries = (y) => {
  const [cx, cz] = LIBRARY.at;
  const [hx, hz] = LIBRARY.half;
  const inner = LIBRARY.ledge - 0.06 - LIBRARY.clear;
  const mid = (KEEP + inner) / 2;
  const half = (inner - KEEP) / 2;
  return [
    { kind: 'rect', at: [cx - hx + mid, cz], half: [half, hz - KEEP], y },
    { kind: 'rect', at: [cx + hx - mid, cz], half: [half, hz - KEEP], y },
    { kind: 'rect', at: [cx, cz - hz + mid], half: [hx - KEEP, half], y },
    { kind: 'rect', at: [cx, cz + hz - mid], half: [hx - KEEP, half], y },
  ];
};
// The furniture the library draws from here. The three stacks, each a double run of shelves with a
// third case across its west end, stand one behind another east of the spiral stair, side on to the
// room, so the way in between any two is open to whoever comes down the room: 1.4 m from shelf to
// shelf and 1.3 m from their east ends to the wall's, room to walk between them and round every one.
// Their west ends keep off the stair, the middle one's the furthest, to let by whoever walks round it. `tall` keeps them, their cornices and
// crests under the galleries they reach in beneath.
export const STACKS = [[-4.88, 0.95], [-2.59, 0.65], [-0.3, 1.1]].map(([z, half]) => ({ at: [LIBRARY.at[0] + 6.28 - half, LIBRARY.at[1] + z], half: [half, 0.45], tall: 2.4 }));
// The table is turned (`turn`, as an object's rotation.y) so the landing sees its long side three
// quarters on, running away to the right, its globe end at the left and two chairs' backs nearest; `onTable(u, v)` is a point `u` along it and `v` across.
export const TABLE = { at: [LIBRARY.at[0] + 0.48, LIBRARY.at[1] + 2.7], half: [2.2, 0.8], turn: -1.1 };
const onTable = (u, v) => [TABLE.at[0] + u * Math.cos(TABLE.turn) + v * Math.sin(TABLE.turn), TABLE.at[1] - u * Math.sin(TABLE.turn) + v * Math.cos(TABLE.turn)];
export const SHELFLADDER = { x: [SHELFHEAD + 1.0, SHELFHEAD + 4.0], z: LIBRARY.at[1] + LIBRARY.half[1] - LIBRARY.ledge - 0.1, run: 0.78 };
// The fire stands in the north wall east of the table, its mouth's middle at HEARTH.x, since the arch
// to the further aisle of books took its place in the east wall: FAR is that arch, in line with the
// table, half its width and where its round head springs, its crown under the gallery's boards. The
// aisle beyond it runs on `long` metres from the wall between shelves `wide` either side of its middle,
// and is walked, to a round room of books at its far end: `round` is that room's middle, in metres past
// the aisle's end, and how far out from it its shelves' backs stand.
export const HEARTH = { x: LIBRARY.at[0] + 5.0, out: 1.16, lamp: [LIBRARY.at[0] + 7.08, LIBRARY.at[1] + 5.72], stool: [LIBRARY.at[0] + 4.52, LIBRARY.at[1] + 2.0] };
// Before it, on a rug (`half` its size, `turn` how far it has crept round), two wing armchairs turned
// to each other and the fire, no nearer than lets one walk in between them, a tea table at the first's
// left hand and a standing lamp (HEARTH.lamp) behind the second; a third sits by the telescope
// with a book open on its stool (HEARTH.stool). `turn` is the way each faces and ARMCHAIR_R how far its corners reach;
// HEARTH.out is how far the hearthstone and its fender come out from the wall.
export const ARMCHAIR_R = 0.72;
export const ARMCHAIRS = [[3.72, 4.62, 0.98], [6.33, 4.78, -1.16], [5.5, 1.95, -1.62]].map(([x, z, turn]) => ({ at: [LIBRARY.at[0] + x, LIBRARY.at[1] + z], turn }));
export const SIDETABLE = { at: [LIBRARY.at[0] + 4.33, LIBRARY.at[1] + 3.88], r: 0.27 };
export const HEARTHRUG = { at: [LIBRARY.at[0] + 5.08, LIBRARY.at[1] + 4.7], half: [1.42, 1.02], turn: 0.025 };
export const FAR = { z: LIBRARY.at[1] + 3, half: 1.25, spring: 1.7, long: 18, wide: 1.35, round: { past: 3.33, r: 3.6 } };
const FAR_ROUND = [LIBRARY.at[0] + LIBRARY.half[0] + FAR.long + FAR.round.past, FAR.z];
// Where the ladder on the upper gallery stands, against its east wall's shelves.
export const SHELFSTEPS = [LIBRARY.at[0] + LIBRARY.half[0] - LIBRARY.deep - 0.34, LIBRARY.at[1] - 0.6];
// The spiral stair, from the floor to the first gallery and on to the one over it, its middle `at`,
// out from the south galleries' edge. It climbs with its bearings (atan2(x, z), as everywhere)
// falling: `flights` are its two runs, each from the bearing of its `foot` to that of its `head`, a
// tread to every `step` between and every riser `rise` high. The first starts at the west, open to
// the way down the room, under the stair's own high end where that is over 2.35 m up, goes once
// round but for a gap of 17 degrees, and lands facing the gallery; the second starts across that
// landing and comes round over it to a landing of its own. `tread` is the treads' reach, `rail` the
// handrail's line, `hub` the widest collar on the newel. `gates` are the ways out through the two
// galleries' balustrades, in metres along x from its middle: the upper one ends at the column there.
const TURNED = Math.PI / 180;
export const SPIRAL = (() => {
  const flight = (foot, head, treads, low, high) => ({ foot: foot * TURNED, head: head * TURNED, treads, step: ((foot - head) * TURNED) / treads, low, high, rise: (high - low) / (treads + 1) });
  return {
    at: [LIBRARY.at[0] + 1.8, LIBRARY.at[1] - LIBRARY.half[1] + LIBRARY.ledge + 1.86], tread: 1.7, rail: 1.64, hub: 0.13,
    flights: [flight(583, 240, 16, LEVEL, LIBRARY.deck), flight(150, -120, 14, LIBRARY.deck, LIBRARY.upper)],
    gates: [[-1.42, 0.82], [-1.42, 0.11]],
  };
})();
// The smooth slope the feet climb under a flight's treads: half a riser under each tread's front
// edge and half a riser over its back.
const climbed = ({ foot, head, step, low, high, rise }) => (x, z) => {
  let past = (((Math.atan2(x - SPIRAL.at[0], z - SPIRAL.at[1]) - head) % TAU) + TAU) % TAU;   // how far short of its head
  if (past > (foot - head + TAU) / 2) past -= TAU;
  return Math.min(high, Math.max(low, low + rise * ((foot - head - past) / step + 0.5)));
};
// Its walk: up each flight between the newel's collars and the handrail, and out over each landing
// between its rails to the gallery. The upper flight is the steeper, and its treads close on the
// body nearer the newel, so the feet keep a little further out there.
const SPIRAL_IN = SPIRAL.hub + 0.05 + CLEAR;
const SPIRAL_OUT = SPIRAL.rail - 0.05 - CLEAR;
const spiralWays = () => {
  const [x, z] = SPIRAL.at;
  const [first, second] = SPIRAL.flights;
  const [west, east] = [SPIRAL.gates[0][0] + 0.05 + CLEAR, SPIRAL.gates[0][1] - 0.05 - CLEAR];
  const out = -(1.86 + 0.06 + CLEAR + 0.1);         // on over the gallery's own walk
  const landing = (points, y) => ({ kind: 'poly', points: points.map(([u, v]) => [x + u, z + v]), y, holes: [{ at: SPIRAL.at, r: SPIRAL_IN }] });
  const off = (a, r) => [r * Math.sin(a), r * Math.cos(a)];
  // From a flight's top step onto its landing, round the post its handrail ends at.
  const step = ({ head }) => [off(head + 0.02, SPIRAL_OUT), [west - 0.02, -0.7], [west, -0.8]];
  const far = SPIRAL.gates[1][1] - 0.09 - CLEAR;
  return [
    { kind: 'ring', at: SPIRAL.at, r0: SPIRAL_IN, r1: SPIRAL_OUT, a0: first.head, a1: first.foot, floor: climbed(first) },
    { kind: 'ring', at: SPIRAL.at, r0: SPIRAL_IN + 0.04, r1: SPIRAL_OUT, a0: second.head, a1: second.foot, floor: climbed(second) },
    landing([[0, 0], ...step(first), [west, out], [east, out], [east, -1.3], [east + 0.09, -1.1], off(second.foot - 0.02, SPIRAL_OUT)], LIBRARY.deck),
    landing([[0, 0], ...step(second), [west, out], [far, out], [far, 0]], LIBRARY.upper),
  ];
};
// The floor cut away under its first flight, from its foot round to where its treads are high
// enough over the floor to walk beneath.
const SPIRAL_UNDER = (() => {
  const { foot, head, low, high } = SPIRAL.flights[0];
  return { kind: 'ring', at: SPIRAL.at, r0: 0, r1: SPIRAL.tread + 0.02 + CLEAR, a0: foot - ((foot - head) * 2.35) / (high - low), a1: foot - 0.03 };
})();
// The post its handrail starts from, at the outer end of its first tread.
export const SPIRAL_POST = [SPIRAL.at[0] + SPIRAL.rail * Math.sin(SPIRAL.flights[0].foot), SPIRAL.at[1] + SPIRAL.rail * Math.cos(SPIRAL.flights[0].foot)];
// What the feet keep from: each piece of furniture grown by the clearance all round.
// Each stands on the library's floor, and keeps the feet only there, not on the gallery over it.
const FLOOR = LEVEL + 0.5;
const kept = ({ at, half }, more = [0, 0]) => ({ at, half: [half[0] + more[0] + LIBRARY.clear, half[1] + more[1] + LIBRARY.clear], high: FLOOR });
// The pool hall hangs under the library: its north wall stands the arch's depth, half a metre,
// past the library's south wall, and the hall runs on south from there. POOL_DECK is how far the
// deck runs from the north wall to the water, which lies toward the hall's south end, so the walk
// round it is widest on the side the owner comes in by.
const POOL_NORTH = LIBRARY.at[1] - LIBRARY.half[1] - 0.5;
const POOL_HALF = [10, 9.5];
const POOL_DECK = 7.25;
export const POOL = { at: [LIBRARY.at[0], POOL_NORTH - POOL_HALF[1]], half: POOL_HALF, water: { at: [LIBRARY.at[0], POOL_NORTH - POOL_DECK - 4], half: [5, 4] }, tall: 5.5 };
// Down into the water and along its floor: the surface, the floor at the shallow west end and at
// the deep east end, and the steps in the north-west corner, from the deck to the shallow floor:
// 2.4 m wide from the water's west side, and from the coping's lip 1.7 m in along it.
const WATER_W = POOL.water.at[0] - POOL.water.half[0];
const WATER_N = POOL.water.at[1] + POOL.water.half[1];
// `shelf` is how far from the west side the shallow end runs, dropping `dip` on the way, `foot` where
// the floor has come down to the diving well, and `wade` how far out it is still walked: past there
// one swims.
export const BATH = { surface: LEVEL - 0.15, shallow: LEVEL - 1.15, dip: 0.25, shelf: 3.6, foot: 6.8, wade: 4.4, deep: LEVEL - 4.55, steps: { x: [WATER_W, WATER_W + 2.4], z: [WATER_N + 0.3, WATER_N - 1.4] } };
export const bathY = (x) => {
  const u = Math.max(0, x - WATER_W);
  const p = Math.min(1, Math.max(0, (u - BATH.shelf) / (BATH.foot - BATH.shelf)));
  const shelf = BATH.shallow - BATH.dip * Math.min(1, u / BATH.shelf);
  return shelf + (BATH.deep - shelf) * p * p * (3 - 2 * p);
};
// The sunken chamber: an arched passage `through` long in the well's east side, half `half` wide, its
// head springing `spring` over the well's floor, and behind it a round room under a dome, `wall` high
// at its side and `rise` more at its crown.
export const GROTTO = { half: 1.1, spring: 1.25, through: 0.8, at: [POOL.water.at[0] + POOL.water.half[0] + 3.1, POOL.water.at[1]], r: 2.4, wall: 2.45, rise: 1.05 };
// Down the treads (pool.js steps), which start at the water's edge and come down in six equal rises
// to the floor at their open side, where it lies lowest; the feet go down through the middle of
// each tread, and past their foot onto the pool's floor.
const STEPS_TOP = POOL.water.at[1] + POOL.water.half[1];
const STEPS_TREAD = (STEPS_TOP - BATH.steps.z[1]) / 5;
const stepsY = (x, z) => Math.max(bathY(x), LEVEL - ((LEVEL - bathY(BATH.steps.x[1])) / 6) * Math.max(0, (STEPS_TOP - z) / STEPS_TREAD + 0.5));
// The steps' walkable band, between the coping's lip over the pool's side and the handrail 5 cm
// past their open side.
// It runs on past their foot onto the pool's floor, over the edge of the floor's own walkable part.
const STEPS_X = (BATH.steps.x[0] + BATH.steps.x[1] + 0.02) / 2;
const poolSteps = { kind: 'rect', at: [STEPS_X, (BATH.steps.z[0] + BATH.steps.z[1] - 0.8) / 2], half: [(BATH.steps.x[1] - BATH.steps.x[0] + 0.02) / 2 - 0.05 - CLEAR, (BATH.steps.z[0] - BATH.steps.z[1] + 0.8) / 2] };
// Where the water can be swum, for the eye (world/swim.js): the pool between its sides, the passage and
// the chamber, each with its floor and, where it has one, its ceiling; what stands in the water; the
// ladders, by the wall they climb; and the point under the open water that whoever runs out of
// breath in the chamber is brought to on the way up.
const EAST_SIDE = POOL.water.at[0] + POOL.water.half[0];
const onSteps = (x, z) => x < BATH.steps.x[1] + 0.05 && z > BATH.steps.z[1] - 0.5;
const poolRail = { kind: 'rect', at: [BATH.steps.x[1] + 0.05, (WATER_N + BATH.steps.z[1] - 0.15) / 2], half: [0.3, (WATER_N - BATH.steps.z[1] + 0.15) / 2 + 0.25] };
// The eye keeps over the bench round the chamber and over the lamp in the middle of its floor.
const aboveLamp = (r) => 0.5 * Math.min(1, Math.max(0, (r - 1.45) / 0.4, (0.72 - r) / 0.4));
const swimming = (ladders) => ({
  surface: BATH.surface,
  deck: LEVEL,
  basin: { at: POOL.water.at, half: POOL.water.half },
  cells: [
    { kind: 'rect', at: POOL.water.at, half: [POOL.water.half[0] - 0.42, POOL.water.half[1] - 0.42], floor: (x, z) => (onSteps(x, z) ? stepsY(x, z) : bathY(x)), open: true },
    { kind: 'rect', at: [EAST_SIDE + 0.5, GROTTO.at[1]], half: [1.2, GROTTO.half - 0.42], floor: () => BATH.deep, ceil: (x, z) => BATH.deep + GROTTO.spring + Math.sqrt(GROTTO.half ** 2 - (z - GROTTO.at[1]) ** 2) },
    { kind: 'circle', at: GROTTO.at, r: GROTTO.r - 0.42, floor: (x, z) => BATH.deep + aboveLamp(Math.hypot(x - GROTTO.at[0], z - GROTTO.at[1])), ceil: (x, z) => BATH.deep + GROTTO.wall + GROTTO.rise * Math.sqrt(1 - (Math.hypot(x - GROTTO.at[0], z - GROTTO.at[1]) / GROTTO.r) ** 2) },
  ],
  blocks: [poolRail],
  ladders: ladders.map((x) => ({ at: [x, WATER_N], out: [0, 1] })),
  board: { half: BOARD.half, tip: BOARD.tip, top: BOARD.top },
  rise: [EAST_SIDE - 1.4, GROTTO.at[1]],
});
// And all they stand on, with the handrail, which the pool's floor keeps clear of.
const stepsFoot = { kind: 'rect', at: [STEPS_X, (BATH.steps.z[0] + BATH.steps.z[1]) / 2], half: [(BATH.steps.x[1] - BATH.steps.x[0] + 0.02) / 2 + 0.07 + CLEAR, (BATH.steps.z[0] - BATH.steps.z[1]) / 2 + 0.17 + CLEAR] };
// The springboard: its back end at `back`, its tip over the water, its top, and how it bows: where
// the feet stand `d` from the back it dips by bow * d * d.
export const BOARD = { back: POOL.at[0] + 7.5, tip: POOL.at[0] + 4.1, top: LEVEL + 0.59, bow: 0.012, half: 0.26 };
// Two steamer chairs in the corner left of the library's arch, their heads to its wall, and a sea chest in the other: [x, z], the way each turns.
const POOL_WALL = POOL.at[1] + POOL.half[1];
export const LOUNGERS = [{ at: [POOL.at[0] - 8.05, POOL_WALL - 0.3], turn: Math.PI + 0.05, k: 0 }, { at: [POOL.at[0] - 7.0, POOL_WALL - 0.26], turn: Math.PI - 0.07, k: 1 }];
export const CHEST = { at: [POOL.at[0] + 7.65, POOL_WALL - 0.03], turn: Math.PI };
export const MOUNT = { kind: 'rect', at: [BOARD.back - 0.15, POOL.water.at[1] - BOARD.half - 0.27], half: [0.2, 0.27] };
export const ZERO = { at: [0, SOUTH_END[1] - 0.05 - 5], r: 5, field: 1.17, lift: 0.8, door: 2.4 };  // `door`: the doorway's width from the south corridor
// The bedroom's writing desk under the round window, its chair before it, and the trunk at the bed's
// foot: where each stands from the room's middle and half its size, the trunk's long side across the bed.
export const BEDROOM = {
  desk: { at: [ZERO.at[0] - 0.02, ZERO.at[1] - 4.42], half: [1.22, 0.31] },
  seat: { at: [ZERO.at[0] - 0.02, ZERO.at[1] - 3.5], r: 0.32 },
  trunk: { at: [ZERO.at[0] - 1.0, ZERO.at[1] - 1.52], half: [0.23, 0.46], turn: -0.5 },
};
// The zero field holds whoever walks into it up off the floor, highest at its middle.
const fieldY = (x, z) => {
  const u = Math.min(1, Math.hypot(x - ZERO.at[0], z - ZERO.at[1]) / ZERO.field);
  return LEVEL + ZERO.lift * (1 - u * u * (3 - 2 * u));
};

// The police box's doorway in both coordinates: the middle of its sill, on the plane the doors
// close in. Stepping across it from one side is stepping out on the other; a point in the box's
// own coordinates is the same point in the room once THRESHOLD.room minus THRESHOLD.ship is
// added, grown by GROW. The opening is `half` either side of the middle and `high` above the sill,
// in the box's metres; the box's middle lands on the room's x = 0.
// Both doors open, so the owner walks through the whole front between the posts, not the one
// door's half of it the series shows (frames 04 and 12): the doorway's middle is the box's middle,
// and `half` is one door's width. `hollow` is the room seen behind it from outside, kept inside
// the box's walls.
export const DOORS_Z = WALL - 0.2;                  // the plane the doors close in, inside
export const THRESHOLD = {
  ship: [0, 0.24, 1.2],
  room: [0, LANDING, DOORS_Z],
  half: 0.52 * SIZE,
  high: 3.76,
  scale: GROW,
  hollow: { wide: 2 * 0.55 * SIZE, high: 4.06, deep: 2.26 },
  near: 6.5,                                        // walking up from the platform toward the doors opens them,
  swing: 0.9,                                       // and quickly: at a walk they stand open before the feet reach them
};
// How far a length in the box's metres at the doorway runs in the room's.
const IN = (d) => d * GROW;

const DOOR_HALF = IN(THRESHOLD.half - 0.52);        // half the doorway's floor inside: the eye and the body keep their room off the open leaves

// Outside, in the box's own coordinates: where boarding brings the owner to stand, eye height,
// facing the doors; the floor round the box (the hangar deck and the plinth); the box's
// footprint, which cannot be walked through, with how far either side of the doorway's middle
// the feet are let across the sill (`sill`: between the leaves standing open inside, where the
// room has a floor for them; tardis.parts.mjs holds it to that floor); and how far away walking
// gets the owner out.
export const PORCH = {
  stand: [0, 1.7, 5.6],
  look: [0, 3.0, 0],
  floor: (x, z) => (Math.abs(x) < 1.44 && Math.abs(z) < 1.44 ? 0.24 : Math.abs(x) < 1.5 && Math.abs(z) < 1.5 ? 0.1 : 0),
  body: { half: [1.5, 1.5], sill: 0.44 },
  away: 10,
};

export const SEAT = { eye: [0, 1.7, 1.75], look: [0, 1.7, -5], light: { color: '#FFD6A0', intensity: 1 } };
export const BENCH = [1.72, -0.78];                 // the jump seat, a step from the console to the right of the helm (frames 21, 26)
export const COAT = [1.15, DOORS_Z - 0.3];          // the coat stand, bare, against the wall right of the doors (frame 34)
// The flat wall round the doors, which the landing meets: its face (the inner doors' bulkhead
// stands on it), and half its width, where it meets the round wall.
export const BULKHEAD = { face: DOORS_Z + 0.035, half: Math.sqrt(WALL ** 2 - (DOORS_Z + 0.035) ** 2) };

// The jump seat's footprint, as two circles along its length: a two-seat pilot's seat about
// 1 m long and half a metre deep, turned toward the helm as room.js builds it.
const bench = () => {
  const turn = Math.atan2(SEAT.eye[0] - BENCH[0], SEAT.eye[2] - BENCH[1]);
  return [-0.26, 0.26].map((u) => ({ at: [BENCH[0] + u * Math.cos(turn), BENCH[1] - u * Math.sin(turn)], r: 0.5 + CLEAR }));
};

// The six great coral struts stand in the pit just outside the platform's edge (frames 15, 19,
// 39, 44), two of them either side of the walkway: each trunk's middle at `r` and bearing `a`,
// and `girth`, the most its trunk and its flared foot may reach from that middle up to head height
// in the pit, which the plan keeps the owner out of. Their limbs rise inward over the platform,
// crossing into an X and diamonds, to the canopy's rim. The bearings are not even: the set's
// struts are not mirrored.
export const STRUTS = [0.5, 1.6, 2.6, 3.7, 4.66, 5.78].map((a) => ({ a, r: 4.05, girth: 0.55 }));
const struts = () => STRUTS.map(({ a, r, girth }) => ({ at: [r * Math.sin(a), r * Math.cos(a)], r: girth + CLEAR }));

const P = (x, z) => [x, z];
const polar = (a, r) => [r * Math.sin(a), r * Math.cos(a)];
// A point by the wall down under, in the frame of a place there (under.js spot): `x` along the
// wall and `z` in toward the roots, from `r` out at bearing `a`.
const byWall = (a, r, x, z) => [(r - z) * Math.sin(a) - x * Math.cos(a), (r - z) * Math.cos(a) + x * Math.sin(a)];

// The pool hall's four palms stand in brass pots in its corners.
const pots = () => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ at: [POOL.at[0] + sx * (POOL.half[0] - 0.45), POOL.at[1] + sz * (POOL.half[1] - 0.45)], r: 0.28 + CLEAR, high: LEVEL + 0.15 })));
// The brass ladders into the water on its north side (pool.js), each as far in from its end of the
// water, and where the duck drifts round. The west one stands past the steps' handrail, clear of
// the walk down them.
const LADDER_IN = BATH.steps.x[1] - BATH.steps.x[0] + 0.8;
export const LADDERS = [POOL.water.at[0] - POOL.water.half[0] + LADDER_IN, POOL.water.at[0] + POOL.water.half[0] - LADDER_IN];
const DUCK = [POOL.water.at[0] + 1.6, POOL.water.at[1] + 0.8];

// The corridors, as the lines down their middles. Each list is one zone's stretch. A corridor
// that ends at a face across it (the doors to the wardrobe, the library and the zero room, the
// glass door and the cloister room's) has the face as its last point.
const past = (a, b, d) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d];
};
export const HALLS = {
  hall: [P(0, HALL.from), HUB],                     // from behind the hidden leaf to the hub
  west: [laid(-1.4, -16.4), laid(-5, -17.6), laid(-10, -20), laid(-14, -20), WEST_END],
  east: [laid(1.4, -16.4), laid(5, -17.6), laid(10, -20), laid(14, -20), EAST_END],
  eastSpur: [laid(10, -20), laid(12, -14), past(laid(12, -14), laid(17, -11), 1.15)],
  loopWest: [laid(-14, -20.6), laid(-14, -27), laid(-9, -32), laid(-1.2, -33.8)],
  westSpur: [laid(-14, -27), laid(-21, -29), laid(-24, -33)],
  loopEast: [laid(14, -20.6), laid(14, -27), laid(9, -32), laid(1.2, -33.8)],
  south: [laid(0, -34.6), SOUTH_END],
  southSpur: [laid(9, -32), past(laid(9, -32), laid(12, -42.3), 1.2)],  // off the east loop's bend to the cloister room's door
};
const SPUR_END = past(HALLS.southSpur[0], HALLS.southSpur[1], -1.0);  // a metre short of the cloister room's door
// A corridor's walkable floor along `points`. One that ends at a face (`end`) stops CORRIDOR.clear
// short of it, square across, so the eye comes as near the face at the corridor's sides as at its
// middle; `y` is its floor, the corridors' level unless said.
const hallway = (points, end = false, y = LEVEL) => {
  if (!end) return [{ kind: 'path', points, half: CORRIDOR.half, y }];
  const a = points[points.length - 2];
  const b = points[points.length - 1];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const stop = l - CORRIDOR.clear - CORRIDOR.half;
  const on = (d) => [a[0] + u[0] * d, a[1] + u[1] * d];
  return [
    { kind: 'path', points: [...points.slice(0, -1), on(stop)], half: CORRIDOR.half, y },
    { kind: 'rect', at: on(stop + CORRIDOR.half / 2), half: [CORRIDOR.half, CORRIDOR.half / 2], turn: Math.atan2(u[0], u[1]), y },
  ];
};
// The floor through an opening in the face a corridor ends at, `half` either side of its middle:
// from the corridor's end, CORRIDOR.clear short of the face, to `on` past it.
const through = (points, half, on = 0.1) => {
  const a = points[points.length - 2];
  const b = points[points.length - 1];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const from = -CORRIDOR.clear - 0.1;
  const mid = (from + on) / 2;
  return { kind: 'rect', at: [b[0] + u[0] * mid, b[1] + u[1] * mid], half: [half, (on - from) / 2], turn: Math.atan2(u[0], u[1]), y: LEVEL };
};

// The stair at the end of the west spur: through its open gate, 14 steps rising 2.6 m over 4 m,
// then a landing that runs on level to `turn`, where it turns right to a blind end under a cold
// blue lamp. The landing runs on past the last step by the corridor's radius before it turns, so
// the turn's inner wall starts clear of the stair and its roof stands over the landing, never
// over a step. corridors.js builds it from these.
const unitOf = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const STAIR_U = unitOf(HALLS.westSpur[1], HALLS.westSpur[2]);
const STAIR_ON = [-STAIR_U[1], STAIR_U[0]];
const stairAt = (d, side = 0) => [HALLS.westSpur[2][0] + STAIR_U[0] * d + STAIR_ON[0] * side, HALLS.westSpur[2][1] + STAIR_U[1] * d + STAIR_ON[1] * side];
const TURN_AT = 6.15 + CORRIDOR.radius + 0.05;     // the last step, and the round wall's radius on
export const UPPER = {
  u: STAIR_U,                                       // up the stair
  on: STAIR_ON,                                     // along the landing, from where it turns
  gate: stairAt(1.15),                              // the gate, past the spur's end
  foot: stairAt(2.15),                              // the first step
  head: stairAt(6.15),                              // the last, on the landing
  turn: stairAt(TURN_AT),                           // where the landing turns
  end: stairAt(TURN_AT, 4.0),                       // the landing's blind end
  rise: 2.6,
  run: 4.0,
};
const upperY = (x, z) => {
  const d = (x - UPPER.foot[0]) * UPPER.u[0] + (z - UPPER.foot[1]) * UPPER.u[1];
  return LEVEL + UPPER.rise * Math.min(1, Math.max(0, d / UPPER.run));
};

// Where two straights of a corridor meet, the walls meet in a mitre (corridors.js tube; a coral rib
// stood along it until the corridors took the frames of "The Doctor's Wife"). The walk keeps the
// rib's room there, 15 cm in from the first round wall at the body's height, as far again as the
// mitre stretches. It keeps clear of a walk on the level; at the
// west spur's stair head the feet come up beneath its foot from the steps below, so the walk there
// keeps 85 cm short of its middle and 76 cm to either side of it on the right going along, where it
// flares from the floor, and 65 cm short and 56 cm to either side on the left, where it thins.
const ribsAt = (points, ...corners) => corners.flatMap((k) => {
  const [a, b, c] = points.slice(k - 1, k + 2);
  const into = unitOf(a, b);
  const out = unitOf(b, c);
  const side = [-into[1], into[0]];
  const mitre = [side[0] - out[1], side[1] + out[0]];
  const stretch = Math.hypot(...mitre) / (mitre[0] * side[0] + mitre[1] * side[1]);
  const m = mitre.map((v) => v / Math.hypot(...mitre));
  return [[1, 0.85, 0.4], [-1, 0.65, 0.2]].map(([s, short, half]) => {
    const from = (CORRIDOR.radius - 0.15 - short) * stretch;
    const to = CORRIDOR.radius * stretch;
    const at = [b[0] + m[0] * s * (from + to) / 2, b[1] + m[1] * s * (from + to) / 2];
    return { at, half: [half + CLEAR, (to - from) / 2], turn: Math.atan2(m[0], m[1]) };
  });
});
// A rib of a crossing's vault (corridors.js crossing) grows from where two of its faces meet,
// `inset` in toward the crossing's middle, `girth` round and flared to 1.9 times that at the floor.
// The face stands `d` along the line from `from` toward `toward`, `half` either side of it, and the
// rib is at its `side` end (1 to the right looking along that line).
const vaultRib = (centre, from, toward, d, half, side, inset = 0.12, girth = 0.16) => {
  const u = unitOf(from, toward);
  const c = [from[0] + u[0] * d - u[1] * half * side, from[1] + u[1] * d + u[0] * half * side];
  const k = inset / Math.hypot(centre[0] - c[0], centre[1] - c[1]);
  return { at: [c[0] + (centre[0] - c[0]) * k, c[1] + (centre[1] - c[1]) * k], r: girth * 1.9 + CLEAR };
};

// The rooms behind the corridors' locked doors (corridors.js). For each: the corridor it opens off,
// the middle of its leaf's line when shut, the way in, the doorway's width and height, how far
// the room runs back from the leaf, and how far out toward the corridor its doorway's floor starts
// (`from`, -0.25 unless said: a door set back in a mouth starts further out). The glass door
// ends its corridor, and its room runs on from there. A leaf's line is
// where corridors.js hangs it: a door let into a corridor's side stands DOOR_PLANE out from the
// corridor's middle; the tests check every one against the built door.
// A room's floor is there only while its door stands open: corridors.js sets LATCH[id] from 0
// (shut) to 1 (open) as the leaf swings, and never lets a leaf shut on the owner standing behind
// it, so the feet never pass a shut door and are never left on a floor that has gone.
export const DOOR_PLANE = Math.sqrt(CORRIDOR.radius ** 2 - CORRIDOR.axis ** 2) - 0.04;
export const LATCH = {};
// Each side door is given as it stood in the first layout (laidDoor); the art gallery's is in the
// west crossing's north face, which stands GROWN times as far from the crossing's middle now, and
// the glass door stands across the end of the east spur.
const OUT = DOOR_PLANE + 0.1;
const SPUR_U = [HALLS.eastSpur[2][0] - HALLS.eastSpur[1][0], HALLS.eastSpur[2][1] - HALLS.eastSpur[1][1]].map((v, _, all) => v / Math.hypot(...all));
export const CLOSETS = {
  art: { hall: 'west', at: [laid(-14, -20)[0], laid(-14, -20)[1] + 2.35 * GROWN + 0.1], in: [0, 1], w: 1.2, t: 2.2, half: 6, tall: 7.4, deep: 18, front: 0.5, shift: 1.5, from: -1.25 },
  sickbay: { hall: 'west', at: laidDoor([-7.166, -16.798], [-0.433, 0.902], OUT), in: [-0.433, 0.902], w: 1.1, t: 2.2, half: 5, front: 0.5, deep: 7.5, shift: -3, tall: 6, holes: [{ at: [-5.33, 1.39], half: [2.83, 0.97] }], ways: [{ at: [-4.5, 1.195], half: [2.25, 0.285], floor: (x) => 2.65 * Math.min(1, Math.max(0, (-2.35 - x) / 3.8)) }, { at: [-6.97, 3.59], half: [0.37, 2.68], y: 2.65 }, { at: [-6.643, 1.437], half: [0.2, 0.2], turn: Math.PI / 4, y: 2.65 }] },   // the stair along the front wall, the dispensary's gallery it climbs to, and the corner between them cut off
  observatory: { hall: 'west', at: laidDoor([-8.073, -20.916], [0.433, -0.902], OUT), in: [0.433, -0.902], w: 1.1, t: 2.2, half: 6, tall: 9, front: 2, deep: 13.5, shift: 4.5, main: false, ways: OBSERVATORY.WAYS },   // a drum, a porch, a stair and a ring gallery: its own floors (observatory-plan.js)
  bathroom: { hall: 'east', at: laidDoor([6.985, -16.712], [0.433, 0.902], OUT), in: [0.433, 0.902], w: 1.1, t: 2.2, half: 5, tall: 7.25, deep: 12.5, front: 2, shift: 2.5, holes: [{ at: [2.5, 6.4], half: [1.55, 2.1] }, { at: [2.5, 11.075], half: [3.01, 1.425] }], ways: [{ at: [2.5, 4.925], half: [1.1, 0.725], floor: (x, d) => -Math.min(1, Math.max(0, (d - 4.2) / 1.4)) }, { at: [2.5, 6.73], half: [1.16, 1.3], y: -1 }, { at: [2.5, 9.76], half: [1.94, 0.44], floor: (x, d) => 0.51 * Math.min(1, Math.max(0, (d - 9.35) / 0.75)) }, { at: [2.5, 10.84], half: [2.12, 0.74], y: 0.51 }] },   // the pool one wades down into, and the steps up to the bath
  reconfiguration: { hall: 'east', at: laidDoor([15.671, -13.733], [0.514, -0.857], OUT), in: [0.514, -0.857], w: 1.0, t: 2.2, half: 4.5, tall: 7, deep: 5, shift: 1, main: false, ways: RECONFIGURATION },
  glass: { hall: 'east', at: [HALLS.eastSpur[2][0] + SPUR_U[0] * 0.1, HALLS.eastSpur[2][1] + SPUR_U[1] * 0.1], in: [0.857, 0.514], w: 1.8, t: 2.4, half: 2.5, tall: 6.75, deep: 22.5, front: 2, from: -0.55, main: false, ways: [{ at: [0, 2.5], half: [0.64, 0.2], y: 0 }, { at: [0, 9.5], half: [1.7, 7.0], y: 0 }, { at: [0, 17.35], half: [1.02, 1.05], y: 0 }, { at: [0, 20], r: 1.86, y: 0 }] },   // the gallery, the arch, the pavilion
  squash: { hall: 'loopWest', at: laidDoor([-12.34, -23.625], [1, 0], OUT), in: [1, 0], w: 1.1, t: 2.2, half: 3.5, tall: 5.9, deep: 5.5, shift: -1, main: false, ways: [{ at: [0.535, 1.1475], half: [0.755, 0.2425], y: 0 }, { at: [0.07, 0.9], half: [0.28, 0.05], y: 0 }, { at: [1.05, 1.82], half: [0.3, 0.52], floor: (x, d) => -0.8 * Math.min(1, Math.max(0, (d - 1.35) / 0.9)) }, { at: [0.28, 2.405], half: [1.75, 0.095], y: -0.8 }, { at: [0.33, 2.46], half: [1.57, 0.15], y: -0.8 }, { at: [0.515, 2.505], half: [1.515, 0.195], y: -0.8 }, { at: [0.46, 2.64], half: [0.75, 0.33], y: -0.8 }, { at: [-0.5, 2.37], half: [0.5, 0.13], y: -0.8 }, { at: [1.563, 2.74], half: [0.458, 0.1], turn: -0.322, y: -0.8 }, { at: [-0.643, 2.74], half: [0.458, 0.1], turn: 0.322, y: -0.8 }, { at: [-1.25, 2.525], half: [0.2, 0.08], turn: 0.5, y: -0.8 }, { at: [-1.23, 2.05], half: [0.26, 0.45], y: -0.8 }, { at: [-3.21, 1.896], half: [1.77, 0.251], floor: (x) => -0.8 - 1.95 * Math.min(1, Math.max(0, (-1.9 - x) / 2.5)) }, { at: [-4.822, 1.8785], half: [0.257, 0.2685], y: -2.75 }, { at: [-4.826, 3.7], half: [0.254, 2.05], floor: (x, d) => -2.75 - 2.25 * Math.min(1, Math.max(0, (d - 2.58) / 2.62)) }, { at: [-4.826, 7.1], half: [0.254, 1.8], y: -5 }, { at: [-4.1, 6.01], half: [0.6, 0.31], y: -5 }, { at: [-0.785, 5.365], half: [2.785, 2.385], y: -5 }, { at: [-2.785, 9.545], half: [2.315, 0.905], y: -5 }, { at: [-4.47, 10.36], half: [0.17, 0.26], y: -5 }, { at: [0.95, 9.045], half: [1.65, 0.18], y: -5 }, { at: [1.2, 10.245], half: [1.75, 0.235], floor: (x) => -2.75 - 2.25 * Math.min(1, Math.max(0, (2.15 - x) / 2.2)) }, { at: [1.375, 10.2675], half: [1.575, 0.2575], floor: (x) => -2.75 - 2.25 * Math.min(1, Math.max(0, (2.15 - x) / 2.2)) }, { at: [2.83, 9.6], half: [0.27, 0.89], y: -2.75 }, { at: [0, 8.895], half: [3.1, 0.255], y: -2.75 }, { at: [1.05, 1.39], half: [0.255, 0.255], turn: Math.PI / 4, floor: (x, d) => -0.8 * Math.min(1, Math.max(0, (d - 1.35) / 0.9)) }, { at: [1.05, 2.38], half: [0.297, 0.297], turn: Math.PI / 4, floor: (x, d) => -0.8 * Math.min(1, Math.max(0, (d - 1.35) / 0.9)) }, { at: [0, 2.37], half: [0.085, 0.085], turn: Math.PI / 4, y: -0.8 }, { at: [-1.49, 1.95], half: [0.269, 0.269], turn: Math.PI / 4, y: -0.8 }, { at: [-4.6, 1.88], half: [0.233, 0.233], turn: Math.PI / 4, y: -2.75 }, { at: [-4.6, 6.01], half: [0.283, 0.283], turn: Math.PI / 4, y: -5 }, { at: [-3.57, 6.01], half: [0.283, 0.283], turn: Math.PI / 4, y: -5 }, { at: [-4.6, 8.64], half: [0.212, 0.212], turn: Math.PI / 4, y: -5 }, { at: [-4.82, 8.64], half: [0.191, 0.191], turn: Math.PI / 4, y: -5 }, { at: [-0.47, 9.05], half: [0.255, 0.255], turn: Math.PI / 4, y: -5 }, { at: [-0.47, 10.12], half: [0.212, 0.212], turn: Math.PI / 4, y: -5 }, { at: [-0.2, 10.3], half: [0.159, 0.159], turn: Math.PI / 4, floor: (x) => -2.75 - 2.25 * Math.min(1, Math.max(0, (2.15 - x) / 2.2)) }, { at: [2.56, 10.2], half: [0.205, 0.205], turn: Math.PI / 4, y: -2.75 }, { at: [2.76, 9.13], half: [0.269, 0.269], turn: Math.PI / 4, y: -2.75 }, { at: [-0.97, 2.24], half: [0.141, 0.141], turn: Math.PI / 4, y: -0.8 }, { at: [-4.72, 2.02], half: [0.212, 0.212], turn: Math.PI / 4, y: -2.75 }] },   // the gallery's platform, the steps beside it and its front row, the stair down two sides of the well, the lane behind the glass, the court, the club room and the stair up to the marker's balcony; then a mouth to each narrow way, its sides aslant, which leads the feet in
  laundry: { hall: 'loopWest', at: laidDoor([-19.071, -26.723], [-0.275, 0.962], OUT), in: [-0.275, 0.962], w: 1.1, t: 2.2, half: 4, tall: 6.2, front: 0.5, deep: 4.5, shift: -0.5, main: false, ways: [{ at: [0.99, 1.37], half: [1.97, 0.47], y: 0 }, { at: [0, 1], half: [0.5, 0.14], y: 0 }, { at: [2.64, 2.6], half: [0.32, 1.18], y: 0 }, { at: [2.315, 1.855], half: [0.21, 0.12], turn: Math.PI / 4, y: 0 }, { at: [-2.085, 1.44], half: [1.115, 0.4], floor: (x) => -(10 / 7) * Math.min(1, Math.max(0, (-1 - x) / 1.8)) }, { at: [-3.31, 1.63], half: [0.31, 0.17], y: -10 / 7 }, { at: [-3.184, 1.906], half: [0.3, 0.15], turn: -Math.PI / 4, y: -10 / 7 }, { at: [-3.244, 1.369], half: [0.28, 0.15], turn: -Math.PI / 4, y: -10 / 7 }, { at: [-3.45, 4.17], half: [0.21, 2.73], floor: (x, d) => -10 / 7 - (25 / 7) * Math.min(1, Math.max(0, (d - 2.28) / 4.5)) }, { at: [-3.62, 6.62], half: [0.127, 0.1], turn: -Math.PI / 4, floor: (x, d) => -10 / 7 - (25 / 7) * Math.min(1, Math.max(0, (d - 2.28) / 4.5)) }, { at: [-0.5, 7], half: [6.04, 6.04], y: -5, holes: [{ at: [-3.5, 5], half: [1.12, 1.62] }] }] },   // a landing and its gallery, the stair in two flights, the wash-house 5 m below
  greenhouse: { hall: 'loopEast', at: laidDoor([15.66, -24.35], [1, 0], OUT), in: [1, 0], w: 1.1, t: 2.2, half: 4, tall: 6.2, deep: 5.5, main: false, ways: [{ at: [0, 1.404], half: [3.5, 0.416], y: 0, holes: [{ at: [3.845, 0.655], half: [1.28, 1.28], turn: Math.PI / 4 }] }, { at: [0, 0.945], half: [0.41, 0.095], y: 0 }, { at: [-3.23, 2.6], half: [0.27, 0.94], y: 0 }, { at: [-2.76, 2.01], half: [0.21, 0.22], y: 0 }, { at: [2.61, 2.01], half: [0.2, 0.22], y: 0 }, { at: [3.12, 4.675], half: [0.33, 2.975], floor: (x, d) => -5 * Math.min(1, Math.max(0, (d - 2.2) / 5.45)), holes: [{ at: [3.845, 0.655], half: [1.28, 1.28], turn: Math.PI / 4 }] }, { at: [0.5, 7.5], half: [4.14, 6.6], y: -5, holes: [{ at: [3.13, 7.165], half: [0.75, 0.265] }] }] },  // a gallery (its corner cut where a corridor stands) and its wing among a palm house's crowns, the iron stair down, the hall five metres below
  kitchen: { hall: 'loopEast', at: laidDoor([5.168, -31.181], [-0.225, 0.974], OUT), in: [-0.225, 0.974], w: 1.1, t: 2.2, half: 5, tall: 8.4, deep: 14, front: 3, shift: -3, lobby: 2.36, holes: [{ at: [1.3, 9.78], half: [1.41, 4.43] }], ways: [{ at: [0.97, 7.85], half: [0.23, 2.85], floor: (x, d) => 2.9 * Math.min(1, Math.max(0, (d - 5) / 5.6)) }, { at: [0.97, 11.9], half: [0.23, 1.3], y: 2.9 }, { at: [-3.01, 12.88], half: [4.27, 0.32], y: 2.9 }, { at: [-6.95, 8.49], half: [0.32, 4.77], y: 2.9 }, ...[[-6.73, 12.66], [0.84, 12.66]].map((at) => ({ at, half: [0.3, 0.3], turn: Math.PI / 4, y: 2.9 }))] },   // the stair's foot is 5 m in and its head 10.6; the landing, the balcony under the window and the one down the left wall, and a square turned in each of its corners
  starcharts: { hall: 'south', at: laidDoor([9.182, -38.561], [-0.96, -0.28], OUT), in: [-0.96, -0.28], w: 1.0, t: 2.2, half: 6, front: 0.5, shift: 4, tall: 7, deep: 10, holes: [{ at: [7.265, 9.04], half: [2.735, 0.96] }], ways: [...[[6.3, 9.2325, 1.92, 0.2725], [4.4735, 8.6595, 0.3449, 0.13, 1.3614]].map(([x, d, a, b, turn]) => ({ at: [x, d], half: [a, b], turn, floor: (x) => 2.8 * Math.min(1, Math.max(0, (x - 4.39) / 3.6)) })), ...[[8.4875, 9.2325, 0.4875, 0.2725], [8.544, 8.974, 0.2, 0.2, Math.PI / 4], [8.7525, 5.4, 0.2225, 4.05], [8.545, 1.975, 0.18, 0.18, Math.PI / 4], [3.7575, 1.6425, 5.2175, 0.3475]].map(([x, d, a, b, turn]) => ({ at: [x, d], half: [a, b], turn, y: 2.8 })), { at: [0.03, 0.3], half: [0.09, 0.6] }, ...[-0.52, 0.905].map((d) => ({ at: [0, d], half: [0.28, 0.28], turn: Math.PI / 4 }))] },
};
// The round-headed doorways from the corridors into the wardrobe, the library and the zero room: how
// high their crowns stand, whatever the corridor's own round.
export const ARCH = { tall: 3.2 };
const FRONT = 0.5;                                  // where a room's throat ends and the room begins (corridors.js)
const SHUT_Y = LEVEL + 40;                          // a floor no foot reaches: the room behind a shut door
const shutAt = (id) => (LATCH[id] ?? 0) <= 0.6;
const latched = (id) => () => (shutAt(id) ? SHUT_Y : LEVEL);
export const LOBBY = 1.1;                           // half the width of the passage in from a door whose room begins further in
// The floors behind the doors off one corridor: through the doorway, then the room. Each carries
// `latch`, its door's id.
const closets = (hall) => Object.entries(CLOSETS).filter(([, c]) => c.hall === hall).flatMap(([id, c]) => {
  const turn = Math.atan2(c.in[0], c.in[1]);
  const on = (d) => [c.at[0] + c.in[0] * d, c.at[1] + c.in[1] * d];
  const floor = latched(id);
  // Out from the leaf's line `from`, and at least as far as the corridor's floor, which stops CLEAR
  // short of the face round the door (bayHoles).
  const from = Math.min(c.from ?? -0.25, -0.2 - CLEAR);
  // Through the throat between its jambs, clear of the open leaf along the left one; down the lobby,
  // where the room begins further in (`front`), LOBBY either side of its middle; then the room clear
  // of its walls, its trim and the roundels let into its sides, `shift` to the right of the door, less
  // its `holes`; and the floors of its own (`ways`): balconies, stairs, a hall below. `main: false`
  // leaves the room's own flat floor out.
  const reach = c.deep - 0.03 - CLEAR;
  const front = c.front ?? FRONT;
  // At either end of the throat the feet come round its jambs, CLEAR of their corners, and are led in
  // from as far as their own width to a side, not stopped square: the floor's edge is that round.
  const jamb = c.w / 2 - 0.08;
  const round = (d0, way) => {
    const turns = [0, 0.3, 0.55, 0.75, 0.9, 1].map((t) => [jamb - Math.sqrt(1 - t * t) * (CLEAR + 0.01), d0 + way * t * (CLEAR + 0.01)]);
    return { kind: 'poly', points: [...turns, ...turns.map(([x, d]) => [-x, d]).reverse()].map(([x, d]) => local(c, x, d)), floor, latch: id };
  };
  const lay = (way) => {
    const [x, d] = way.at;
    const shape = way.r === undefined ? { kind: 'rect', half: way.half, turn: turn + (way.turn ?? 0) } : { kind: 'circle', r: way.r };
    const rise = way.floor ?? (() => way.y ?? 0);
    return { ...shape, at: local(c, x, d), latch: id, floor: (px, pz) => (shutAt(id) ? SHUT_Y : LEVEL + rise(...inRoom(c, px, pz))), ...(way.holes ? { holes: way.holes.map((hole) => lay({ ...hole, holes: null })) } : {}) };
  };
  return [
    { kind: 'rect', at: on((from + FRONT + CLEAR + 0.1) / 2), half: [c.w / 2 - 0.08 - CLEAR, (FRONT + CLEAR + 0.1 - from) / 2], turn, floor, latch: id },
    round(-0.1, -1),
    round(FRONT, 1),
    ...(front > FRONT ? [{ kind: 'rect', at: on((FRONT + 2 * CLEAR + front + 0.1) / 2), half: [LOBBY - 0.1 - CLEAR, (front + 0.1 - FRONT) / 2], turn, floor, latch: id }] : []),
    ...(c.main === false ? [] : [lay({ at: [c.shift ?? 0, (front + CLEAR + reach) / 2], half: [c.half - 0.1 - CLEAR, (reach - front - CLEAR) / 2], holes: c.holes })]),
    ...(c.ways ?? []).map(lay),
  ];
});
// What stands in each room behind a door (corridors.js FILL), in the room's own coordinates: x
// across it, to the right going in, and d in from the doorway, or out from the back wall where it is
// negative; then half its size across and in, or its radius alone.
export const FURNISHED = {
  art: [...[6.3, 12.1].flatMap((d) => [-1, 1].flatMap((s) => [[1.5 + s * 4.9, d, 1.1, 0.38], [1.5 + s * 3.72, d, 0.47]])), [1.6, 3.45, 0.96], [1.5, 10.4, 0.62], [-1.42, 5.12, 0.28], [4.42, 5.12, 0.24], [-2.84, 2.56, 0.46], [-2.5, 2.95, 0.38], [-2.16, 3.34, 0.46], [1.5, 14.7, 0.94, 0.28], [1.5, 17.2, 2.95, 0.8], [1.5, 18, 6, 0.1], [-4.5, 9.2, 0.16, 8.8], [7.5, 9.2, 0.16, 8.8], [-3.8, 13.6, 0.87, 1.45], [-2.81, 0.5, 1.71, 0.12], [4.31, 0.5, 3.21, 0.12], [-0.74, 0.47, 0.15], [0.74, 0.47, 0.15], [-3.75, 11.4, 0.75, 0.34], [6.92, 11.36, 0.58, 0.38], [6.98, 1.0, 0.52, 0.4], [6.86, 17.36, 0.64, 0.5]],   // the arches' piers and the coral on them, the settee, the statue, the bust and the model, the case of eggs, the bench, the rope before the great picture, the carving and panelling along the wall, begun where the round of the way in has run out into its, the easel, the frames either side of the door and its case; and in the corners the stand of prints, the attendant's chair, the jardinière and the crate
  sickbay: [...[[-2.35, 4.6, 1.02, 1.12], [-0.92, 3.05, 0.42, 0.32], [1.42, 6.19, 0.475, 1.09], [-0.2, 6.62, 0.08, 0.63]].flatMap(([x, d, a, b]) => [[x, d, a, b - CLEAR], [x, d, a - CLEAR, b], ...[-1, 1].flatMap((s) => [-1, 1].map((q) => [x + s * a, d + q * b, 0]))]), [1.7, 2.25, 0.32, 0.98], [1.78, 4.1, 0.24, 0.66], [0.68, 6.95, 0.2, 0.28], [1.8, 4.98, 0.22, 0.14], [1.3, 0.56, 0.34, 0.08], [-1.35, 0.42, 0.28], [-2.45, 0.46, 0.1], [-3.23, 5.55, 0.28], [-1.5, 5.45, 0.24], [-5.2, 3.62, 0.6], { x: -5.2, d: 6.35, r: 0.62 }, { x: -3, d: 7.25, half: [5, 0.3], low: -1, high: 1 }, { x: -7.72, d: 4.6, half: [0.27, 2.9], low: -1, high: 1 }, [-2.42, 1.9, 0.1], { x: -6.65, d: 0.86, half: [0.69, -0.16], low: 1.2, high: 3 }, { x: -5.066, d: 0.873, half: [0.197, -0.26], turn: -0.1587, low: 1.2, high: 3 }, ...[3.7, 5.5].map((d) => ({ x: -6.22, d, r: 0.08, low: -1, high: 1 })), { x: -6.75, d: 1.95, half: [0.5, 0.12], low: -1, high: 1 }],  // the bed and its scanner, the trolley, the bay's bed and its curtain, their corners rounded; the trough, the instruments, the bay's locker and its curtain's other end, the sight chart, the mask, the handrail's foot, the screen, the hung bottles, the wheeled chair, the tank, the back wall's thickness, the dispensary, the stair's newel, the vault's low edge over the stair's head, the gallery's posts, the sticks
  bathroom: [[4.4, 2, 3.2, 0.07], [-2.25, 2, 1, 0.08], [-2.4, 7.25, 0.135, 5.25], [7.4, 7.25, 0.135, 5.25], [2.5, 12.3, 5, 0.26], ...[1, 4].map((x) => [x, 4.9, 0.04, 0.9]), ...[-0.6, 5.6].flatMap((x) => [3.3, 5.6, 7.9, 10.2].map((d) => [x, d, 0.24])), [2.5, 8.72, 0.92, 0.14], [-0.03, 9.66, 0.38], [5.03, 9.66, 0.38], [0, 11.1, 0.03, 1.2], [5, 11.1, 0.03, 1.2], [2.4, 11.22, 1.08, 0.5], [-2.2, 4.45, 0.12, 0.62], [-2.32, 6.75, 0.13, 0.8], [-2.25, 9.05, 0.23, 0.8], [-1.6, 11.5, 0.62, 0.7], [-0.95, 11.75, 0.2, 0.25], [7.22, 4.15, 0.26, 0.3], [7.24, 4.87, 0.4, 0.4], [7.2, 6.75, 0.28, 0.84], [7.3, 9.05, 0.2, 0.8], [6.62, 11.42, 0.64], [-1.97, 2.36, 0.22, 0.36], [-1.7, 2.1, 0.06, 0.08], [-1.55, 2.14, 0.08, 0.08], [-2.3, 2.98, 0.08, 0.22], [3.1, 2.12, 0.78, 0.13], [4.35, 2.3, 0.32, 0.25], [6.92, 2.45, 0.35]],  // the walls' piers, the pool's rails, the columns, the swans, the newels and rails, the bath and its taps; the towels, bottles, bench, boiler and scuttle; the scales and fern, washstand, linen, shower; the throne and its paper, the hooks, the stool, the tree fern
  reconfiguration: RECONFIGURED,                                                            // the model of the ship, the roots, the bench, the cradle
  glass: [[0, 20, 0.87], [-1.88, 9.5, 0.34, 0.8], [1.92, 6.4, 0.36, 0.42]],                 // the fountain, the bench, the spyglass
  laundry: [{ x: 1.5, d: 0.64, half: [0.37, 0.15], low: -0.2, high: 0.2 }, ...[0.77, 2.23].map((x) => ({ x, d: 0.79, r: 0, low: -0.2, high: 0.2 })), { x: -0.5, d: 2.75, r: 1.21, low: -5.2, high: -4.75 }, { x: -0.5, d: 1.0, half: [0.5, 0.6], low: -5.2, high: -4.75 }, ...[-4.5, -1.9, 0.9, 3.5].flatMap((x) => [4.5, 7.5, 10.5].map((d) => ({ x, d, r: 0.27, low: -5.2, high: -4.75 }))), { x: -6.4, d: 5.75, half: [0.72, 4.95], low: -5.2, high: -4.75 }, { x: 5.6, d: 3.1, half: [0.42, 2.7], low: -5.2, high: -4.75 }, { x: 4.95, d: 3.1, r: 0.37, low: -5.2, high: -4.75 }, { x: 5.6, d: 7.17, half: [0.45, 1.0], low: -5.2, high: -4.75 }, { x: -0.26, d: 13.0, half: [2.08, 0.95], low: -5.2, high: -4.75 }, { x: -0.72, d: 4.02, half: [0.32, 0.3], low: -5.2, high: -4.75 }, ...[[-4.17, 6.76, 0.07], [-2.83, 6.76, 0.07], [-2.8, 2.28, 0.15]].map(([x, d, r]) => ({ x, d, r, low: -5.2, high: -4.75 })), ...[-4.5, 3.5].flatMap((x) => [0.6, 13.4].map((d) => ({ x, d, r: 0.22, low: -5.2, high: -4.75 }))), { x: 2.2, d: 9.0, half: [0.66, 1.14], low: -5.2, high: -4.75 }, { x: 2.42, d: 12.75, r: 0.36, low: -5.2, high: -4.75 }, { x: 4.85, d: 10.4, half: [0.72, 0.62], low: -5.2, high: -4.75 }, { x: 4.5, d: 12.3, half: [0.95, 0.6], low: -5.2, high: -4.75 }, { x: -5.78, d: 13.3, half: [0.85, 0.25], low: -5.2, high: -4.75 }, { x: 5.9, d: 9.15, half: [0.1, 0.8], low: -5.2, high: -4.75 }, { x: -3.1, d: 13.4, half: [0.72, 0.1], low: -5.2, high: -4.75 }, { x: 2.55, d: 13.36, half: [0.68, 0.14], low: -5.2, high: -4.75 }],   // the linen press on the landing; below: the great copper, its fire's door and its valves, the columns, the stair's posts, the range and its coal, the troughs, the washers, the great drum, the table, the baskets, the mangle, the ironing, the press, the reels, the drum's board, the shelf of irons
  starcharts: [...[[-1.57, 6.2, 0.43, 3.8], [-1.72, 1.45, 0.28, 0.95], [-1.05, 5.02, 0.32, 0.32], [0.8, 9.7, 2.65, 0.36], [-1.2, 0.5, 0.75, 0.1], [5.395, 0.5, 4.605, 0.1], [2.7, 0.97, 1.0, 0.42], [3.48, 1.53, 0.22, 0.22], [6.93, 0.68, 2.55, 0.22], [9.82, 4.5, 0.22, 4.1], [9.4, 5.4, 0.5, 0.9], [8.5, 5.5, 0.34], [4, 5.3, 1.2], [1.7, 3.35, 0.6], [3.4, 2.46, 0.1], [8.16, 2.46, 0.1], [8.16, 3.9, 0.1], [8.16, 6.9, 0.1], [8.16, 8.46, 0.1], [5.03, 8.53, 0.06], [7.345, 8.35, 2.295, 0.14], [1.5, 9.2, 1.9, 0.16], [3.9, 9.95, 0.62, 0.08]].map(([x, d, a, b]) => ({ x, d, low: -1, high: 1, ...(b === undefined ? { r: a } : { half: [a, b] }) })), { x: 2.584, d: 1.596, half: [0.125, 0], turn: 0.38, low: -1, high: 1 }, ...[[9.82, 5, 0.4, 5], [9.42, 3.1, 0.08, 0.3], ...[2.14, 3.98, 6.58, 8.48].map((d) => [9.49, d, 0.15, 0.46]), [4, 0.68, 6, 0.25], [-1.6, 1.6, 0.4]].map(([x, d, a, b]) => ({ x, d, low: 2, high: 4, ...(b === undefined ? { r: a } : { half: [a, b] }) }))],  // the wall of charts, its bins and ladder, the map's chests, the walls round the door, the reading nook and a slant that leads the feet past it, the atlases, the desk and its chair, the chart table, the globe, the gallery's posts, the stair's foot, the drawers left open; and up on the gallery its drawers and ladder, the books and the spyglass
  observatory: OBSERVATORY.FURNISHED,                                                       // observatory-plan.js
  greenhouse: [[-2.75, 4.75, 1.25, 1.85], [2.55, 4.95, 2.45, 1.75], [3.8, 1.85, 1.2, 1.35], [-0.7, 0.8, 3.3, 0.35], [-3.45, 10.55, 0.55, 3.95], [4.5, 8.45, 0.5, 1.75], [4.6, 12.05, 0.4, 1.85], [0.5, 14.25, 4.5, 0.25], [0.5, 10.7, 1.9], [2.4, 7.2, 0.03, 0.47], [3.86, 7.2, 0.03, 0.47]].map(([x, d, ...size]) => ({ x, d, ...(size.length > 1 ? { half: size } : { r: size[0] }), low: -5.5, high: -4.7 })).concat([[2.41, 2.2, 0.02], [-2.55, 2.23, 0.05]].map(([x, d, r]) => ({ x, d, r, low: -0.5, high: 0.5 }))), // on the hall's floor: the rock and its pool, the great palm's bed under the stair, the beds round the walls, the bench, the lily pool, the stair's posts at its foot, and the round of the railing's two corners on the gallery
  squash: [{ x: -5.26, d: 10.33, half: [0.3, 0.74], low: -5.2, high: -4.3 }, { x: -5.26, d: 10.33, half: [-0.06, 1.1], low: -5.2, high: -4.3 }, { x: -4.96, d: 9.23, r: 0, low: -5.2, high: -4.3 }, { x: -3.391, d: 10.832, half: [0.51, 0.235], turn: -0.245, low: -5.2, high: -4.3 }, { x: -3.391, d: 10.832, half: [0.87, -0.125], turn: -0.245, low: -5.2, high: -4.3 }, { x: -4.292, d: 10.815, r: 0, low: -5.2, high: -4.3 }, { x: -2.604, d: 10.393, r: 0, low: -5.2, high: -4.3 }, { x: -3.02, d: 8.78, r: 0.51, low: -5.2, high: -4.3 }, { x: -2.1, d: 8.6, r: 0.28, low: -5.2, high: -4.3 }, { x: -0.85, d: 8.37, half: [0.55, 0.13], low: -5.2, high: -4.3 }, { x: 2.25, d: 2.75, r: 0.55, low: -5.2, high: -4.3 }], // the lockers and their corner, the cabinet of cups, the armchair and its table, the pegs, the coral's foot in the court's corner
  kitchen: [[-0.95, 2.13, 0.21, 0.85], [0.95, 1.75, 0.21, 1.22], [-0.72, 2.72, 0.07], [-1.17, 3.12, 0.09, 0.14], [1.17, 3.12, 0.09, 0.14], { x: 0.691, d: 0.88, half: [0.04, -0.112], turn: -0.35 }, { x: 1.114, d: 3.3, half: [0.04, 0.338], turn: -0.628 }, { x: -1.01, d: 3.176, half: [0.04, 0.158], turn: 0.642 }, ...[[-5.13, 8.95, 0.4, 0.76, 2], [-7.1, 5.5, 0.56, 1.2, 2.2]].flatMap(([x, d, a, b, high]) => [{ x, d, half: [a, b - CLEAR], high }, { x, d, half: [a - CLEAR, b], high }, ...[-1, 1].flatMap((s) => [-1, 1].map((q) => ({ x: x + s * a, d: d + q * b, r: 0, high })))]), [-7.78, 8.5, 0.22, 5.5], [-4.6, 3.21, 3.4, 0.21], [1.65, 3.2, 0.45, 0.2], [1.78, 8.5, 0.22, 5.5], { x: -4, d: 13.55, half: [4, 0.45], high: 2.2 }, { x: 0.32, d: 5.42, half: [0.06, 0] }, [0.32, 5.06, 0.08], [-2.3, 8.9, 1.12], [-3.45, 4.95, 0.42], [-3.75, 5.5, 0.44], [-3.6, 6.2, 0.16], [-4.1, 6.1, 0.46], [-4.98, 5.75, 0.3], [-4.75, 6.3, 0.35], [-4.35, 6.6, 0.4], [-5.25, 11.3, 0.17], ...[5, 7.9, 10.8, 12.1].map((d) => ({ x: -6.2, d, r: 0.09, high: 2.4 })), ...[-3.9, -1.6].map((x) => ({ x, d: 12.1, r: 0.13, high: 2.4 })), [-2.6, 3.75, 0.3, 0.5]], // the racks down the passage, its posts, the slants that lead the feet into the throat and the passage, the settle and the cobbler's bench with their corners rounded, the racks round the walls, the coats, the stair's newel, the stove, the great boot, the bucket, the balcony's posts, the ladder
};
// The blocks round what stands in the rooms off one corridor, and round each door's leaf, which
// opens into its room flat along the throat's left jamb (corridors.js swingLeaf).
const furnished = (hall) => Object.entries(CLOSETS).filter(([, c]) => c.hall === hall).flatMap(([id, c]) => {
  const turn = Math.atan2(c.in[0], c.in[1]);
  const things = FURNISHED[id] ?? [];
  // The open leaf, its free end rounded by the clearance, so that the feet come past it and not up against a corner.
  const leaf = [
    { at: local(c, -c.w / 2 + 0.035, (c.w + 0.16) / 2), half: [0.04 + CLEAR, (c.w - 0.04) / 2], turn },
    { at: local(c, -c.w / 2 + 0.035, c.w + 0.06), r: 0.04 + CLEAR },
  ];
  return leaf.concat(things.map((thing) => {
    // One that stands on one storey alone gives its own heights over the room's floor: { x, d, half or r, turn, low, high }.
    if (!Array.isArray(thing)) {
      const { x, d, half, r, low, high } = thing;
      return { at: local(c, x, d < 0 ? c.deep + d : d), ...(r === undefined ? { half: half.map((v) => v + CLEAR), turn: turn + (thing.turn ?? 0) } : { r: r + CLEAR }), ...(low === undefined ? {} : { low: LEVEL + low }), ...(high === undefined ? {} : { high: LEVEL + high }) };
    }
    const [x, d0, a, b] = thing;
    const at = local(c, x, d0 < 0 ? c.deep + d0 : d0);
    return b === undefined ? { at, r: a + CLEAR } : { at, half: [a + CLEAR, b + CLEAR], turn };
  }));
});
// A point x across a door's room, to the right going in, and d in from its leaf's line.
const local = (c, x, d) => [c.at[0] + c.in[0] * d - c.in[1] * x, c.at[1] + c.in[1] * d + c.in[0] * x];
// The same the other way: a point of the ship in the room's own [x, d].
export const inRoom = (c, px, pz) => [(px - c.at[0]) * -c.in[1] + (pz - c.at[1]) * c.in[0], (px - c.at[0]) * c.in[0] + (pz - c.at[1]) * c.in[1]];
// The flat face a door off a corridor's side is let into (corridors.js bay) stands 10 cm out from
// its leaf's line, FACE_HALF either side of its middle along the corridor. The corridor's floor
// stops CLEAR short of it, so the walk keeps clear of it and of a shut leaf's handle and trim, and
// the room's floor reaches out through the doorway over the gap (closets). The art gallery's door
// is in a crossing's face, and the glass door ends its corridor.
// Either end of the cut runs out at a slant to the corridor's edge, so that feet keeping to the wall are led
// past the door and never come up square against the end of it.
const FACE_HALF = 0.85;
const bayHoles = (hall) => [...Object.entries(CLOSETS).filter(([id, c]) => c.hall === hall && id !== 'art' && id !== 'glass').map(([, c]) => c), ...(hall === 'loopWest' ? [SECONDARY] : [])]
  .map((c) => ({ kind: 'poly', points: [[-1, -0.1 - CLEAR], [1, -0.1 - CLEAR], [1, 0], [-1, 0]].map(([s, d]) => local(c, s * (FACE_HALF + CLEAR + (d === 0 ? 1 : 0)), d)) }));
// The crossing's floor runs on north between its coral to the art gallery's door, as far as CLEAR short of the face.
const galleryWay = () => ({ kind: 'rect', at: local(CLOSETS.art, 0, (-2.6 - 0.1 - CLEAR) / 2), half: [0.7, (2.6 - 0.1 - CLEAR) / 2], y: LEVEL });
const facing = (hall) => (shape) => ({ ...shape, holes: [...(shape.holes ?? []), ...bayHoles(hall)] });
const SECONDARY = { at: laidDoor([-9.291, -29.362], [Math.SQRT1_2, Math.SQRT1_2], OUT), in: [Math.SQRT1_2, Math.SQRT1_2] };

// The crossings, where corridors meet: for each its middle and its faces, a corridor's mouth or a door in every
// one, as corridors.js builds them. A face stands `d` along the line from `from` toward `toward`, `half` either
// side of it; `shut` when no corridor goes on through it.
export const CROSSINGS = {
  hub: { at: HUB, faces: {
    n: { from: HUB, toward: HALLS.hall[0], d: 1.9 * GROWN },
    w: { from: HALLS.west[0], toward: HALLS.west[1], d: 2.0 * GROWN },
    e: { from: HALLS.east[0], toward: HALLS.east[1], d: 2.0 * GROWN },
    s: { from: HUB, toward: laid(0, -20), d: 2.4 * GROWN, half: 1.8 * GROWN, shut: true },
  } },
  west: { at: HALLS.west[3], faces: {
    e: { from: HALLS.west[3], toward: HALLS.west[2], d: 2.35 * GROWN },
    w: { from: HALLS.west[3], toward: HALLS.west.at(-1), d: 2.35 * GROWN },
    s: { from: HALLS.west[3], toward: HALLS.loopWest[1], d: 2.35 * GROWN },
    n: { from: HALLS.west[3], toward: laid(-14, -15), d: 2.35 * GROWN, shut: true },
  } },
  east: { at: laid(12, -19.6), faces: {
    w: { from: HALLS.eastSpur[0], toward: HALLS.east[1], d: 2.7 * GROWN },
    n: { from: HALLS.eastSpur[0], toward: HALLS.eastSpur[1], d: 2.7 * GROWN },
    s: { from: HALLS.east[3], toward: HALLS.loopEast[1], d: 2.35 * GROWN },
    e: { from: HALLS.east[3], toward: HALLS.east.at(-1), d: 2.35 * GROWN },
  } },
  loopWest: { at: HALLS.loopWest[1], faces: {
    n: { from: HALLS.loopWest[1], toward: HALLS.loopWest[0], d: 2.1 * GROWN },
    se: { from: HALLS.loopWest[1], toward: HALLS.loopWest[2], d: 2.1 * GROWN },
    w: { from: HALLS.loopWest[1], toward: HALLS.westSpur[1], d: 2.1 * GROWN },
  } },
  south: { at: HALLS.south[0], faces: {
    w: { from: HALLS.loopWest[3], toward: HALLS.loopWest[2], d: 1.3 * GROWN },
    e: { from: HALLS.loopEast[3], toward: HALLS.loopEast[2], d: 1.3 * GROWN },
    s: { from: HALLS.south[0], toward: HALLS.south.at(-1), d: 2.0 * GROWN },
  } },
  loopEast: { at: HALLS.southSpur[0], faces: {
    ne: { from: HALLS.southSpur[0], toward: HALLS.loopEast[1], d: 2.35 * GROWN },
    w: { from: HALLS.southSpur[0], toward: HALLS.loopEast[3], d: 2.35 * GROWN },
    s: { from: HALLS.southSpur[0], toward: HALLS.southSpur.at(-1), d: 2.35 * GROWN },
  } },
};
// The half of a polygon that lies on the inner side of a line: at least `off` in from `p` along `n`.
const trimmed = (points, p, n, off) => {
  const depth = ([x, z]) => (x - p[0]) * n[0] + (z - p[1]) * n[1] - off;
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [da, db] = [depth(a), depth(b)];
    const cut = da * db < 0 ? [[a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]] : [];
    return [...(da >= 0 ? [a] : []), ...cut];
  });
};
// All of a crossing's floor that is open is walked, wall to wall: clear of its faces and the walls between
// them with what stands proud of them, and cut across its corners before the coral that climbs there, so
// that no part of the edge turns back on the feet.
const PROUD = 0.17;
const crossed = ({ at: [cx, cz], faces }, rib = 0.12 + 0.38) => {
  const ring = Object.values(faces).map((f) => {
    const u = unitOf(f.from, f.toward);
    const q = [f.from[0] + u[0] * f.d, f.from[1] + u[1] * f.d];
    const half = f.half ?? CORRIDOR.radius + 0.25;
    const bearing = (p) => Math.atan2(p[0] - cx, p[1] - cz);
    const past = (p) => Math.atan2(Math.sin(bearing(p) - bearing(q)), Math.cos(bearing(p) - bearing(q)));
    const ends = [-1, 1].map((k) => [q[0] - u[1] * half * k, q[1] + u[0] * half * k]).sort((a, b) => past(a) - past(b));
    return { ...f, u, q, ends, a: bearing(q) };
  }).sort((a, b) => a.a - b.a);
  const corners = ring.flatMap((f) => f.ends);
  let floor = [[cx - 9, cz - 9], [cx + 9, cz - 9], [cx + 9, cz + 9], [cx - 9, cz + 9]];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long > 0.02) {
      const n = [(q[1] - p[1]) / long, -(q[0] - p[0]) / long];
      const s = (cx - p[0]) * n[0] + (cz - p[1]) * n[1] < 0 ? -1 : 1;
      floor = trimmed(floor, p, n.map((v) => v * s), PROUD + CLEAR);
    }
    const far = Math.hypot(cx - p[0], cz - p[1]);
    floor = trimmed(floor, p, [(cx - p[0]) / far, (cz - p[1]) / far], rib + CLEAR);
  });
  // At a mouth the edge rounds its jambs into the corridor's floor, as a shoulder goes round a door post.
  const mouth = ({ u, q }) => {
    const side = [[0, 0.1], [0, -0.12], [0.05, -0.28], [0.14, -0.4], [0.3, -0.56], [0, -0.9]].map(([x, d]) => [CORRIDOR.half + x, d]);
    return { kind: 'poly', y: LEVEL, points: [...side, ...side.map(([x, d]) => [-x, d]).reverse()].map(([x, d]) => [q[0] + u[0] * d - u[1] * x, q[1] + u[1] * d + u[0] * x]) };
  };
  return [{ kind: 'poly', points: floor, y: LEVEL }, ...ring.filter((f) => !f.shut).map(mouth)];
};

// The chart on its stand by the hub's balcony (areas/halls/chart.js), round its slanted board.
export const LECTERN_AT = laid(0.72, -17.45);
const LECTERN = { at: LECTERN_AT, r: 0.51 + CLEAR };   // the board's brass corners come to 0.508 m from the stand's middle
// The slim ribs in the corners of the hub's face over the shaft, which the corridors west and east
// start beside, and the one where the east crossing's faces north and east meet, its corridor going by.
const HUB_RIBS = [-1, 1].map((s) => vaultRib(HUB, HUB, laid(0, -20), 2.4 * GROWN, 1.8 * GROWN, s, 0, 0.14));
const EAST_RIB = vaultRib(laid(12, -19.6), laid(10, -20), laid(12, -14), 2.7 * GROWN, CORRIDOR.radius + 0.25, -1);
// The stair gate's two leaves (corridors.js ending), swung flat back along the stair's walls from
// hinges 14 cm past the arch and 3 cm in from the floor's edge either side of its middle, 85 cm long.
const GATE_LEAVES = [-1, 1].map((s) => ({ at: stairAt(1.15 + 0.14 + 0.42, s * (Math.sqrt(CORRIDOR.radius ** 2 - CORRIDOR.axis ** 2) - 0.03)), half: [0.02 + CLEAR, 0.43 + CLEAR], turn: Math.atan2(STAIR_U[0], STAIR_U[1]) }));

// Where the corridor from the console room starts to be walked: clear of the face its mouth is cut in.
// The way through the wall reaches back from there over the bowed floor before the leaf, to just
// behind the cut beside the back steps.
const HALL_START = -(WALL + MOUTH.deep + CLEAR);
const THROUGH = STEPS.bottom - 0.04 - CLEAR - 0.05;

// Every area. `zone` is what is drawn together; `budget` is the most triangles its zone may
// hold; `lights` the most point lights it may hold. `spawn` is where a quick visit drops the
// owner, eye height above the floor there, which way they face, and (`pitch`, radians, up
// positive, level if not given) how far they look up on landing, free to look anywhere after.
export const AREAS = [
  {
    id: 'console',
    name: 'Console room',
    zone: 'console',
    origin: [0, 0, 0],
    budget: 938000,                                 // 132,000 before this round, with 388,000 for its walls, dome, canopy and struts cast in the round (210,000 and 55,000 of them now, since they are cast light from afar), 418,000 for the console's panels and what stands on them, and 160,000 for its floors, rails, stair and doors; 120,000 before the room grew 1.24 times wider (owner, 2026-11-30)
    lights: 9,
    spawn: { at: [0, 0, SEAT.eye[2]], facing: 0 },
    shapes: [
      { kind: 'circle', at: [0, 0], r: PLATFORM, y: 0 },
      // The flat approach flares into the platform through the opening in its round rail.
      { kind: 'poly', points: [
        [-WIDE, RAMP_JOIN], [WIDE, RAMP_JOIN], [RAMP_HALF, FOOT],
        [RAMP_HALF, HEAD + 0.55], [-RAMP_HALF, HEAD + 0.55], [-RAMP_HALF, FOOT],
      ], floor: (x, z) => rampY(z) },
      // The landing, inside its rails.
      // The landing, inside its rails and off the fittings on the wall round the doors.
      { kind: 'rect', at: [0, (HEAD + 0.08 + CLEAR + DOORS_Z - 0.4) / 2], half: [LAND - 0.08 - CLEAR, (DOORS_Z - 0.4 - HEAD - 0.08 - CLEAR) / 2], y: LANDING },
      // The doorway's own floor, between the leaves standing open (their blocks, below, take
      // its edges at the sill). The porch lets the feet across the sill no wider than is left of
      // it there (PORCH.body.sill), and draws feet that come at the doorway further to one side
      // in to it, so feet that cross always land where they can walk on. The landing narrows to
      // it in a funnel too, so feet that come at it a little to one side from inside slide in
      // rather than stop against a leaf's edge.
      { kind: 'rect', at: [THRESHOLD.room[0], (DOORS_Z - 0.25 + DOORS_Z + IN(0.55)) / 2], half: [DOOR_HALF, (IN(0.55) + 0.25) / 2], y: LANDING, door: true },
      // The funnel takes in feet that come at the doorway as much as a stride to either side of it,
      // and stops short of the open leaves and of the jambs, so the eye never
      // comes nearer a drawn face than the camera's near plane and its margin (tardis.parts.mjs).
      { kind: 'poly', points: [
        [THRESHOLD.room[0] - DOOR_HALF - IN(0.6), DOORS_Z - 0.41], [THRESHOLD.room[0] + DOOR_HALF + IN(0.6), DOORS_Z - 0.41],
        [THRESHOLD.room[0] + DOOR_HALF, DOORS_Z - IN(0.2)], [THRESHOLD.room[0] - DOOR_HALF, DOORS_Z - IN(0.2)],
      ], y: LANDING },
      // The landing over the ladder's head, the stair round the wall from it, and the gallery: inside
      // the rail along their inner edge and across their ends, and clear of the wall and the ladder.
      { kind: 'ring', at: [0, 0], r0: STAIRWAY[0], r1: STAIRWAY[1], a0: PERCH.end + 0.04 + (0.02 + CLEAR) / PERCH.r0, a1: CLIMB.foot + 0.004, y: PERCH.y, holes: [
        { kind: 'ring', at: [0, 0], r0: LADDER.hatch - 0.1, r1: WALL, a0: PERCH.end, a1: LADDER.a + LADDER.half + 0.02 },   // the ladder's hatch, open in the floor, and the strip past it
      ] },
      { kind: 'ring', at: [0, 0], r0: STAIRWAY[0], r1: STAIRWAY[1], a0: CLIMB.foot, a1: CLIMB.head, floor: climbY },
      { kind: 'ring', at: [0, 0], r0: STAIRWAY[0], r1: STAIRWAY[1], a0: CLIMB.head - 0.004, a1: GALLERY.end - 0.04 - (0.02 + CLEAR) / GALLERY.r0, y: GALLERY.y },
      { kind: 'rect', at: [0, (STEP_HEAD + STEP_FOOT) / 2], half: [STEP_HALF, (STEP_HEAD - STEP_FOOT) / 2], floor: (x, z) => stepY(z) },
      {
        kind: 'ring', at: [0, 0], r0: DECK + 0.06 + CLEAR, r1: PIT_EDGE, y: PIT,
        holes: [
          { kind: 'rect', at: [0, (HOLE.z0 + WALL) / 2], half: [HOLE.x, (WALL - HOLE.z0) / 2] },
          // Beside the hole, under the landing's edge beams (deck.js).
          { kind: 'rect', at: [0, (HEAD - 0.04 - CLEAR + WALL) / 2], half: [LAND + 0.08 + CLEAR, (WALL - HEAD + 0.04 + CLEAR) / 2] },
          ...WELL_CUT,
          { kind: 'rect', at: [0, (STEPS.top + STEPS_CUT) / 2], half: [STEP_HALF, (STEPS.top - STEPS_CUT) / 2] },
          ...besideSteps,
        ],
      },
      // Before the hidden leaf the pipes along the wall's foot leave off too, and the pit's floor runs
      // on to where the wall holds the feet: the stretch a walk into the wall presses against.
      { kind: 'poly', points: [
        ...Array.from({ length: 17 }, (_, k) => -MOUTH.walk + (MOUTH.walk * k) / 8).map((x) => [x, -(BOW.c + Math.sqrt(BOW.r ** 2 - x * x))]),
        ...Array.from({ length: 17 }, (_, k) => MOUTH.walk - (MOUTH.walk * k) / 8).map((x) => [x, -Math.sqrt((PIT_EDGE - 0.08) ** 2 - x * x)]),
      ], y: PIT },
      // Behind the well's head the pipes along the wall's foot leave off (deck.js pit), and the grating
      // is walked on 13 cm further out, short of the wall's fittings, round behind the rails' heads
      // onto the top tread: past the head of the rail on either side, so the walk round the pit is
      // not pinched between a rail's head and the pipes.
      { kind: 'ring', at: [0, 0], r0: PIT_EDGE - 0.1, r1: PIT_EDGE + 0.13, a0: PIPES[2][1] + 0.08, a1: PIPES[3][0] + 2 * Math.PI - 0.08, y: PIT },
      // The top tread, level with the pit, from the stair's head to the end of the cut.
      { kind: 'rect', at: along((WELL.head - 0.03 + WELL_END + 0.02) / 2), half: [WELL_TREAD, (WELL_END + 0.05 - WELL.head) / 2], turn: STAIR, y: PIT },
    ],
    blocks: [
      { at: [0, 0], r: 1.15 + CLEAR },                 // the console, out to its panels' edges
      { at: COAT, r: 0.42 },
      // Both leaves where they stand open against the landing (box.js swing): the feet keep the
      // eye's clearance off their faces, and the doorway's floor between them stays clear.
      ...[-1, 1].map((side) => ({ at: [side * 0.575, DOORS_Z - 0.255], half: [0.3, 0.52], turn: side * 2.963 })),
      // and round each leaf's free edge, where it stands out into the landing.
      ...[-1, 1].map((side) => ({ at: [side * 0.57, DOORS_Z - 0.52], r: 0.28 })),
      ...bench(),
      ...struts(),
    ],
    anchors: {
      centre: { at: [0, 0, 0], facing: 0 },
      helm: { at: SEAT.eye, facing: 0 },
      door: { at: THRESHOLD.room, facing: Math.PI },
      coatstand: { at: [COAT[0], LANDING, COAT[1]], facing: Math.PI },
      bench: { at: [BENCH[0], 0, BENCH[1]], facing: Math.atan2(BENCH[0], BENCH[1]) },
      stair: { at: [5.5 * Math.sin(CLIMB.foot - 0.1), PERCH.y, 5.5 * Math.cos(CLIMB.foot - 0.1)], facing: CLIMB.foot - Math.PI / 2 },
      gallery: { at: [5.5 * Math.sin(-0.5), GALLERY.y, 5.5 * Math.cos(-0.5)], facing: -0.5 },
      ladder: { at: ladderAt(LADDER.foot, PIT), facing: LADDER.a + Math.PI },
      corridor: { at: [0, PIT, -WALL], facing: 0 },
      well: { at: down(WELL.head + 0.15, PIT), facing: STAIR + Math.PI },
      paper: { at: [-0.5, 1.1, 0.58], facing: 0 },
      cloister: { at: [0, CROWN - 0.6, 0], facing: 0 },
    },
  },
  {
    id: 'under',
    name: 'Under the grating',
    zone: 'under',
    origin: [0, UNDER, 0],
    budget: 365000,                                 // (228,000 before its wall was cast in plates, pipes and working parts, its roots were fluted and its floor given its dial; 205,000 before its shelves of spares were lit: valves, crystals, globes; 30,000 before that) its stair's grating and nosings, the bars overhead, its lamps, coral and pipes are real shapes
    lights: 3,
    spawn: { at: down(WELL.foot - 0.45, UNDER), facing: STAIR + Math.PI },
    shapes: [
      { kind: 'rect', at: along((WELL.head + 0.05 + STAIR_FOOT - 0.1) / 2), half: [WELL_TREAD, (WELL.head + 0.05 - STAIR_FOOT + 0.1) / 2], turn: STAIR, floor: wellY },
      {
        kind: 'circle', at: [0, 0], r: UNDER_R, y: UNDER,
        // Round the stairs, off their stringers and handrails from the handrails' newels up.
        holes: [{ kind: 'rect', at: along((RAILS_FOOT + WELL.head + 0.2) / 2), half: [WELL.stringer + 0.04 + CLEAR, (WELL.head + 0.2 - RAILS_FOOT) / 2], turn: STAIR }],
      },
    ],
    blocks: [
      // The heart in the middle of the cage, and each root of the cage where it swells out round it at
      // the body's height, 30 cm round with its ridges.
      { at: [0, 0], r: 1.0 + CLEAR },
      ...Array.from({ length: CAGE.roots }, (_, k) => CAGE.path.slice(1, 4).map(([r, , s]) => ({ at: polar((k / CAGE.roots) * TAU + CAGE.from + (k % 2 ? CAGE.twist : -CAGE.twist) * s, r), r: 0.3 + CLEAR }))).flat(),
      ...BUNDLES.map(([n, a]) => ({ kind: 'ring', at: [0, 0], r0: 1.5 - CLEAR, r1: 2.0 + CLEAR, a0: a - CLEAR / 1.5, a1: a + (n - 1) * 0.09 + 0.1 + CLEAR / 1.5 })),
      // The hammock's struts, and the hammock as far out as a push swings it; the crate beside it.
      { at: polar(0.6, 5.5), half: [1.81 + CLEAR, 0.8 + CLEAR], turn: 0.6 },
      { at: byWall(0.6, 5.5, -2.35, 0.25), r: 0.36 + CLEAR },
      { at: polar(1.55, 5.75), half: [1.13 + CLEAR, 0.35 + CLEAR], turn: 1.55 },  // the spare rotor glass in its cradle
      ...CRATES.map(([a, r, , s]) => ({ at: polar(a, r), r: s * Math.SQRT1_2 + CLEAR })),
      // The workbench with its shelves, its lamp and the stool before it; the tool chest with its
      // drawer out and the board of spanners over it; the shelves of spares.
      { at: byWall(2.3, 5.75, 0, 0.25), half: [1.25 + CLEAR, 0.8 + CLEAR], turn: 2.3 },
      { at: byWall(2.85, 6.0, -0.07, 0.04), half: [0.88 + CLEAR, 0.61 + CLEAR], turn: 2.85 },
      { at: polar(3.35, 6.1), half: [0.92 + CLEAR, 0.22 + CLEAR], turn: 3.35 },
      // The cables left dangling, as far as they sway, and the lamp hung by the fuse board.
      ...DANGLING.map(([a, r]) => ({ at: polar(a, r), r: 0.1 + CLEAR })),
      { at: polar(...HUNG_LAMP), r: 0.12 + CLEAR },
    ],
    anchors: {
      roots: { at: [0, UNDER, 0], facing: 0 },
      foot: { at: down(WELL.foot, UNDER), facing: STAIR + Math.PI },
      // Where the owner stands at each, on the floor just before it.
      workbench: { at: [4.2 * Math.sin(2.3), UNDER, 4.2 * Math.cos(2.3)], facing: 2.3 + Math.PI },
      hammock: { at: [4.2 * Math.sin(0.6), UNDER, 4.2 * Math.cos(0.6)], facing: 0.6 + Math.PI },
      tools: { at: [4.85 * Math.sin(2.85), UNDER, 4.85 * Math.cos(2.85)], facing: 2.85 + Math.PI },
    },
  },
  {
    id: 'hall',
    name: 'Corridor from the console room',
    zone: 'hall',
    origin: [0, LEVEL, -WALL],
    budget: 145000,                                 // the most it draws from any spot, what stands within 4 m of the feet modelled in full (halls/lay.js REACH), some 81,000 from afar; its panels, roundels, ribs, deck and coral cast in the round (12,000 before)
    lights: 2,
    spawn: { at: [0, LEVEL, HALL.from - HALL.long / 2], facing: 0 },
    shapes: [
      // The corridor, from clear of the face its mouth is cut in to the hub, and round the hub short
      // of its faces.
      { kind: 'rect', at: [0, (HALL_START + HUB[1]) / 2], half: [CORRIDOR.half, (HALL_START - HUB[1]) / 2], y: LEVEL },
      ...crossed(CROSSINGS.hub, 0.27),
      // Through the wall, from where it holds the feet to the corridor: there only while the leaf
      // is out of the way (room.js sets LATCH.mouth as it moves).
      { kind: 'rect', at: [0, (THROUGH + HALL_START - 0.1) / 2], half: [MOUTH.walk, (THROUGH - HALL_START + 0.1) / 2], floor: latched('mouth'), latch: 'mouth' },
    ],
    blocks: [LECTERN],
    anchors: { junction: { at: [HUB[0], LEVEL, HUB[1]], facing: 0 } },
  },
  {
    id: 'west',
    name: 'West corridor',
    zone: 'west',
    origin: [HALLS.west[0][0], LEVEL, HALLS.west[0][1]],
    budget: 115000 + 3 * 130000 + 95000 + 55000 + 90000,      // its 3 rooms behind sonic doors, the observatory with 95,000 more for its instruments, drawers and plates, the art gallery with 55,000 for its carved panelling, its lamps and what stands in its corners, the sick bay with 90,000 for its cases, its boards and its ceiling; the corridor itself as the hall's, some 59,000 from afar (13,000 before)
    lights: 2,
    spawn: { at: [HALLS.west[2][0], LEVEL, HALLS.west[2][1]], facing: Math.PI / 2 },
    shapes: [...hallway(HALLS.west, true).map(facing('west')), through(HALLS.west, WARDROBE.door / 2 - 0.02 - CLEAR), ...crossed(CROSSINGS.west), galleryWay(), ...closets('west')],
    blocks: [...furnished('west'), HUB_RIBS[0]],
    anchors: { junction: { at: [HALLS.west[3][0], LEVEL, HALLS.west[3][1]], facing: Math.PI / 2 }, cricket: { at: [laid(-7.5, -19.5)[0], LEVEL, laid(-7.5, -19.5)[1]], facing: 0 } },
  },
  {
    id: 'east',
    name: 'East corridor',
    zone: 'east',
    origin: [HALLS.east[0][0], LEVEL, HALLS.east[0][1]],
    budget: 143000 + 3 * 130000 + 40000 + 195000,              // its 3 rooms behind sonic doors, the glass way with 40,000 more for its ironwork, its rails and its bench, the reconfiguration room and the bathroom with 195,000 for their walls, vaults, boards and cases (the first as from afar: what is by the feet in it is drawn in full, some 20,000 more); the corridor itself as the hall's, some 91,000 from afar (17,000 before)
    lights: 2,
    spawn: { at: [HALLS.east[2][0], LEVEL, HALLS.east[2][1]], facing: -Math.PI / 2 },
    shapes: [...hallway(HALLS.east, true).map(facing('east')), through(HALLS.east, underArch(LIBRARY.entry)), ...hallway(HALLS.eastSpur, true).map(facing('east')), ...crossed(CROSSINGS.east), ...closets('east')],
    blocks: [...furnished('east'), LECTERN, HUB_RIBS[1], EAST_RIB],
    anchors: { junction: { at: [HALLS.east[3][0], LEVEL, HALLS.east[3][1]], facing: -Math.PI / 2 }, spurEnd: { at: [laid(17, -11)[0], LEVEL, laid(17, -11)[1]], facing: -Math.PI / 2 } },
  },
  {
    id: 'loopWest',
    name: 'West loop',
    zone: 'loopWest',
    origin: [HALLS.loopWest[0][0], LEVEL, HALLS.loopWest[0][1]],
    budget: 167000 + 2 * 130000 + 110000 + 65000,             // its 2 rooms behind sonic doors, the squash court with 110,000 more for its bench, its lockers, its vine, its drum and the turned work of its rails and lamps, the laundry with 65,000 for its boards, its cabinet, its pillars and the glazed blocks round its window; the corridor itself as the hall's, with the stair and its landing, some 112,000 from afar (18,500 before)
    lights: 2,
    spawn: { at: [laid(-14, -25)[0], LEVEL, laid(-14, -25)[1]], facing: 0 },
    shapes: [
      ...hallway(HALLS.loopWest).map(facing('loopWest')),
      ...hallway(HALLS.westSpur).map(facing('loopWest')),
      ...crossed(CROSSINGS.loopWest),
      // Up the stair and on along the level landing to its turn, then along the landing to short of
      // its blind end and what hangs on it, and off the round over the stair beside it.
      { kind: 'path', points: [HALLS.westSpur[2], UPPER.turn], half: CORRIDOR.half, floor: upperY },
      { kind: 'rect', at: stairAt(TURN_AT + 0.1, (4.0 - CORRIDOR.clear - 0.1) / 2), half: [CORRIDOR.half - 0.1, (4.0 - CORRIDOR.clear - 0.1) / 2], turn: Math.atan2(UPPER.on[0], UPPER.on[1]), y: LEVEL + UPPER.rise },
      ...closets('loopWest'),
    ],
    blocks: [
      ...furnished('loopWest'),
      ...GATE_LEAVES,
      ...ribsAt([UPPER.gate, UPPER.foot, UPPER.head, UPPER.turn, UPPER.end], 2),
    ],
    anchors: {
      spurEnd: { at: [HALLS.westSpur[2][0], LEVEL, HALLS.westSpur[2][1]], facing: Math.PI },
      stairTop: { at: [stairAt(TURN_AT, 3.3)[0], LEVEL + UPPER.rise, stairAt(TURN_AT, 3.3)[1]], facing: Math.atan2(-UPPER.on[0], -UPPER.on[1]) },
    },
  },
  {
    id: 'loopEast',
    name: 'East loop',
    zone: 'loopEast',
    origin: [HALLS.loopEast[0][0], LEVEL, HALLS.loopEast[0][1]],
    budget: 123000 + 2 * 130000 + 95000 + 20000,      // its 2 rooms behind sonic doors, the greenhouse with 95,000 more for its rock, its water and its glass cloches (20,000) and for its shelves, its trained lemon, its arches, pipes and gratings, the boot cupboard with 20,000 for its great boot, its stair and its tools; the corridor itself as the hall's, some 62,000 from afar (11,000 before)
    lights: 2,
    spawn: { at: [laid(14, -25)[0], LEVEL, laid(14, -25)[1]], facing: 0 },
    shapes: [...hallway(HALLS.loopEast).map(facing('loopEast')), ...crossed(CROSSINGS.loopEast), ...closets('loopEast')],
    blocks: [...furnished('loopEast')],
    anchors: {},
  },
  {
    id: 'south',
    name: 'South corridor',
    zone: 'south',
    origin: [HALLS.south[0][0], LEVEL, HALLS.south[0][1]],
    budget: 103000 + 1 * 130000,                      // its room behind sonic doors; the corridor itself as the hall's, some 66,000 from afar (11,500 before)
    lights: 2,
    spawn: { at: [0, LEVEL, laid(0, -37)[1]], facing: 0 },
    shapes: [...hallway(HALLS.south, true), through(HALLS.south, ZERO.door / 2 - 0.02 - CLEAR), ...crossed(CROSSINGS.south), ...hallway(HALLS.southSpur, true).map(facing('south')), ...closets('south')],
    blocks: [...furnished('south')],
    anchors: { junction: { at: [HALLS.south[0][0], LEVEL, HALLS.south[0][1]], facing: 0 }, spurEnd: { at: [SPUR_END[0], LEVEL, SPUR_END[1]], facing: Math.atan2(HALLS.southSpur[1][0] - HALLS.southSpur[0][0], HALLS.southSpur[1][1] - HALLS.southSpur[0][1]) + Math.PI } },
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    zone: 'wardrobe',
    origin: [WARDROBE.at[0], LEVEL, WARDROBE.at[1]],
    budget: 492000,                                  // (390,000 before its doors were modelled, wardrobe-door.js; 366,000 before the eleventh Doctor's outfit, hung and in the mirror, its stand, his fez and his sonic; 312,000 before the Doctors' sonics and their pockets, sonics.js; 262,000 before the first gallery's rail was packed as the ground's is, some 340 coats in all) some 250 modelled coats at 560 triangles each on the rails, the outfits, the dress form and the hat stand (every instanced copy counted); 117,000 before them: the wardrobe file's 97,000, the scarf, the hat, what the dress form holds, and the ground rail's coats packed shoulder to shoulder (every instanced copy counted); 117,000 since its two mannequins are modelled at 8,000 triangles each
    lights: 3,
    // Swept 2026-12-10 (crops/round5/wardrobe-landing-sweep.jpg): eight spots, nearer ones overshoot
    // the target's coat height and push the column right; this one, a step back by the doors and a
    // little toward the parlour, sets the column's left edge at 44% across, the chaise at 2-27%, the
    // ground rail's coats at 22% of the frame's height.
    spawn: { at: [WARDROBE.at[0] + 5.6 * Math.sin(1.6), LEVEL, WARDROBE.at[1] + 5.6 * Math.cos(1.6)], facing: Math.PI / 2, pitch: 0.14 },  // nearly level: the ground rail across the frame, the parlour below it, the first gallery above
    shapes: [
      // The stair between its column (and the collar round it at the gallery) and its handrail, the
      // bridge from its head between the bridge's rails, and the gallery between its railing and the
      // clothes.
      { kind: 'ring', at: WARDROBE.at, r0: WARDROBE.column + 0.1 + CLEAR, r1: WARDROBE.stair - 0.09 - CLEAR, a0: WARDROBE.a0, a1: WARDROBE.a0 + WARDROBE.turn, floor: spiralY },
      // Past the stair's top step the bridge's floor is drawn only from its inner end out (BRIDGE_FROM).
      ...[[BRIDGE_STEP, { floor: spiralY }], [BRIDGE_WAY, { y: WARDROBE.gallery }]].map(([[from, to], high]) => ({ kind: 'rect', at: inWardrobe(topOfStair - 0.12, (from + to) / 2), half: [WARDROBE.bridge - 0.02 - CLEAR, (to - from) / 2], turn: topOfStair - 0.12, ...high, holes: [{ kind: 'ring', at: WARDROBE.at, r0: 0, r1: BRIDGE_FROM, a0: topOfStair, a1: topOfStair + 1 }] })),
      { kind: 'ring', at: WARDROBE.at, r0: WARDROBE.inner + 0.08 + CLEAR, r1: HEMS - CLEAR, y: WARDROBE.gallery },
      // The floor between the clothes and, past the stair's foot, out from under its treads as far
      // round as they stand too low to walk beneath (`under`, a share of the way up).
      { kind: 'circle', at: WARDROBE.at, r: HEMS - CLEAR, y: LEVEL, holes: [
        { kind: 'ring', at: WARDROBE.at, r0: 0, r1: WARDROBE.stair + 0.02 + CLEAR, a0: WARDROBE.a0, a1: WARDROBE.a0 + WARDROBE.turn * WARDROBE.under },
        { kind: 'ring', at: WARDROBE.at, r0: WARDROBE.stair - 0.09 - CLEAR, r1: WARDROBE.stair + 0.02 + CLEAR, a0: WARDROBE.a0 - 0.2, a1: WARDROBE.a0 },  // by the handrail's foot
      ] },
      // In through the doors, clear of their open leaves.
      { kind: 'rect', at: [WARDROBE.at[0] + WARDROBE.r - 0.6, WARDROBE.at[1]], half: [1.0, LEAF_KEEP], y: LEVEL },
    ],
    blocks: [
      // The column, and the collars round it.
      { at: WARDROBE.at, r: WARDROBE.column + 0.1 + CLEAR },
      // The doors' leaves, standing open into the room: from 40 cm past their free edges to the frame,
      // and from the walk between them to 42 cm past their hinges.
      ...[-1, 1].map((k) => ({ at: [WARDROBE.at[0] + (LEAF_OPEN.x - 0.4 + WARDROBE.r - 0.3) / 2, WARDROBE.at[1] + k * (LEAF_KEEP + LEAF + 0.42) / 2], half: [(WARDROBE.r - 0.3 - LEAF_OPEN.x + 0.4) / 2, (LEAF + 0.42 - LEAF_KEEP) / 2] })),
      // The scarf on its hook in the gallery, and the hat.
      { at: SCARF_AT, r: 0.35 + CLEAR, low: 2, high: 3 },
      // The rail of outfits, and what hangs on it.
      { at: valetAt(0), half: [VALET.long / 2 + 0.35 + CLEAR, 0.3 + CLEAR], turn: VALET.a, high: 1 },
      // The cheval mirror on its feet, and the dress form in its coat.
      { at: inWardrobe(DRESSING.mirror.a, DRESSING.mirror.r), r: 0.65 + CLEAR, high: 1 },
      { at: FORM_AT, r: 0.32 + CLEAR, high: 1 },
      // The parlour: the chaise and the trunks, square to the wall but for their turn, the mannequins and the hat stand.
      ...['chaise', 'trunks', 'cases'].map((name) => ({ at: inWardrobe(PARLOUR[name].a, PARLOUR[name].r), half: [PARLOUR[name].half[0] + CLEAR, PARLOUR[name].half[1] + CLEAR], turn: PARLOUR[name].a + (PARLOUR[name].turn ?? 0), high: 1 })),
      ...PARLOUR.forms.map(({ a, r, grow = 1 }) => ({ at: inWardrobe(a, r), r: 0.5 * grow + CLEAR, high: 1 })),
      { at: inWardrobe(SHOWPIECE.a, SHOWPIECE.r), r: SHOWPIECE.size + CLEAR, high: 1 },                  // the eleventh's outfit and his fez
      { at: inWardrobe(PARLOUR.hatstand.a, PARLOUR.hatstand.r), r: 0.48 + CLEAR, high: 1 },               // its hats on their hooks
    ],
    anchors: {
      door: { at: [WARDROBE.at[0] + WARDROBE.r, LEVEL, WARDROBE.at[1]], facing: Math.PI / 2 },
      stairFoot: { at: [SPIRAL_FOOT[0], LEVEL, SPIRAL_FOOT[1]], facing: 0 },
      gallery: { at: [WARDROBE.at[0], WARDROBE.gallery, WARDROBE.at[1] - (WARDROBE.r - 1.3)], facing: Math.PI },
      scarf: { at: [SCARF_AT[0], WARDROBE.gallery + 1.2, SCARF_AT[1]], facing: -Math.PI / 2 },
      fez: { at: onShow(SHOWPIECE.fez), facing: SHOWPIECE.turn },
      form: { at: [FORM_AT[0], LEVEL + 1.15, FORM_AT[1]], facing: 1.1 },  // the dress form by the mirror
    },
  },
  {
    id: 'library',
    name: 'Library',
    zone: 'library',
    origin: [LIBRARY.at[0], LEVEL, LIBRARY.at[1]],
    budget: 267500,                                 // (264,000 before its straight stair's runner was bent over the treads and its rods given ends; 220,000 before its fire was laid with split logs, coals and relief tiles, and its mantelshelf furnished, in the round; 165,000 before its spiral stair was built to be climbed, its stacks to be walked between and its upper gallery and further aisle opened) three storeys under a fan-ribbed vault of round coffers, the great chandelier, and the modelled table, chairs, armchairs, globe, lamps and books (props/)
    lights: 3,
    spawn: { at: [LIBRARY.at[0] - 5.625, LEVEL, LIBRARY.at[1] - 1.4], facing: -2.05, pitch: 0.18 },  // just out from under the west gallery, looking up the room on the diagonal: of the spots swept, the one with the least gallery underside in frame (12%) and the most vault in its top third (44%), the ladder in the right third, the table in the middle third
    shapes: [
      {
        kind: 'rect', at: LIBRARY.at, half: [LIBRARY.half[0] - KEEP, LIBRARY.half[1] - KEEP], y: LEVEL,
        // Cut away under the stair up to the gallery, whose steps are solid to the floor: from beside
        // its open side, whose string stands 15 cm proud, to beside its wall side, and past its high
        // end, out to the clearance; one walks round behind it under the galleries. And under the
        // spiral stair where it is low.
        holes: [{ kind: 'rect', at: [(SHELFSTAIR.head - 0.05 - LIBRARY.clear + SHELFSTAIR.foot) / 2, SHELFSTAIR.at[1] + 0.04], half: [(SHELFSTAIR.foot - SHELFSTAIR.head + 0.05 + LIBRARY.clear) / 2, SHELFSTAIR.half[1] + 0.11 + LIBRARY.clear] }, SPIRAL_UNDER],
      },
      shelfWay(),
      ...spiralWays(),
      ...galleries(LIBRARY.deck),
      ...galleries(LIBRARY.upper),
      // The ways in from the corridor and through to the pool, clear of their arches' jambs and,
      // at the eye, of their round heads.
      { kind: 'rect', at: [LIBRARY.at[0] - LIBRARY.half[0] + (KEEP - 0.4) / 2, EAST_END[1]], half: [(KEEP + 0.6) / 2, underArch(LIBRARY.entry)], y: LEVEL },
      { kind: 'rect', at: [LIBRARY.at[0], LIBRARY.at[1] - LIBRARY.half[1]], half: [underArch(LIBRARY.pass), 1.0], y: LEVEL },
      // Through the arch in the east wall, and on down the further aisle between its lamps.
      { kind: 'rect', at: [LIBRARY.at[0] + LIBRARY.half[0] - KEEP / 2 + 0.2, FAR.z], half: [KEEP / 2 + 0.3, underArch(FAR)], y: LEVEL },
      { kind: 'rect', at: [LIBRARY.at[0] + LIBRARY.half[0] + (FAR.long + 1) / 2, FAR.z], half: [(FAR.long + 1) / 2, FAR.wide - 0.14 - CLEAR], y: LEVEL },
      { kind: 'circle', at: FAR_ROUND, r: FAR.round.r - LIBRARY.deep - 0.05 - CLEAR, y: LEVEL },
    ],
    blocks: [
      // The stacks: their cornices and end panels stand 8 cm proud, the plate and lamp on each
      // west end 20 cm.
      // Their corners are rounded off, so that whoever cuts one slides by and is not stopped by it.
      ...STACKS.flatMap(({ at: [x, z], half: [hx, hz] }) => {
        const [u, v] = [hx + 0.08, hz + 0.08];
        return [
          { at: [x, z], half: [u + LIBRARY.clear, v], high: FLOOR },
          { at: [x, z], half: [u, v + LIBRARY.clear], high: FLOOR },
          { at: [x - 0.1, z], half: [hx + 0.1 + LIBRARY.clear, 0.27], high: FLOOR },
          ...[-1, 1].flatMap((ex) => [-1, 1].map((ez) => ({ at: [x + ex * u, z + ez * v], r: LIBRARY.clear, high: FLOOR }))),
        ];
      }),
      // The stair's newel post.
      { at: [SHELFSTAIR.foot - 0.04, SHELFSTAIR.at[1] + SHELFSTAIR.half[1] - 0.05], half: [0.05 + LIBRARY.clear, 0.05 + LIBRARY.clear], high: FLOOR },
      // The table with its chairs, two pushed back from each long side.
      { at: onTable(0, 0), half: [TABLE.half[0] + 0.1 + LIBRARY.clear, TABLE.half[1] + 0.55 + LIBRARY.clear], turn: TABLE.turn, high: FLOOR },
      // The armchairs, the tea table, the fire's hearthstone with its fender and shelf (fireside.js),
      // the standing lamp and the stool.
      ...ARMCHAIRS.map(({ at }) => ({ at, r: ARMCHAIR_R + LIBRARY.clear, high: FLOOR })),
      { at: SIDETABLE.at, r: SIDETABLE.r + LIBRARY.clear, high: FLOOR },
      { at: [HEARTH.x, LIBRARY.at[1] + LIBRARY.half[1] - HEARTH.out / 2], half: [1.26 + LIBRARY.clear, HEARTH.out / 2 + LIBRARY.clear], high: FLOOR },
      { at: HEARTH.lamp, r: 0.24 + LIBRARY.clear, high: FLOOR },
      { at: HEARTH.stool, r: 0.28 + LIBRARY.clear, high: FLOOR },
      // Beside the arch to the further aisle, the end of the telescope's tube and the telescope on its
      // tripod (library.js beside).
      { at: [LIBRARY.at[0] + 6.92, LIBRARY.at[1] + 1.18], r: 0.12 + LIBRARY.clear, high: FLOOR },
      { at: [LIBRARY.at[0] + 6.7, LIBRARY.at[1] + 1.8], r: 0.5 + LIBRARY.clear, high: FLOOR },
      { at: [LIBRARY.at[0] + 6.95, LIBRARY.at[1] + 1.25], r: 0.17 + LIBRARY.clear, high: FLOOR },   // the end of its tube, at the eye's height
      // The spiral stair's newel, where one walks beneath its high end, and the post at its foot.
      { at: SPIRAL.at, r: SPIRAL_IN, high: FLOOR },
      { at: SPIRAL_POST, r: 0.08 + LIBRARY.clear, high: FLOOR },
      // The lectern in the round room at the end of the further aisle.
      { at: FAR_ROUND, r: 0.62 + LIBRARY.clear, high: FLOOR },
      // The ladder standing against the upper gallery's east shelves.
      { at: [SHELFSTEPS[0] + 0.2, SHELFSTEPS[1]], half: [0.24 + LIBRARY.clear, 0.28 + LIBRARY.clear], low: LIBRARY.upper - 0.5 },
      // The columns on the upper gallery's edge.
      ...[0, 1, 2, 3].flatMap((k) => [-1, 1].map((side) => ({ at: [LIBRARY.at[0] + (LIBRARY.half[0] - LIBRARY.ledge) * ((k * 2) / 3 - 1), LIBRARY.at[1] + side * (LIBRARY.half[1] - LIBRARY.ledge)], r: 0.085 + LIBRARY.clear, low: LIBRARY.upper - 0.5 }))),
      // The ladder, over the stretch it rolls, foot to rail.
      { at: [(SHELFLADDER.x[0] + SHELFLADDER.x[1]) / 2, SHELFLADDER.z - SHELFLADDER.run / 2], half: [(SHELFLADDER.x[1] - SHELFLADDER.x[0]) / 2 + 0.3 + LIBRARY.clear, SHELFLADDER.run / 2 + 0.06 + LIBRARY.clear], high: FLOOR },
      // The reading stand in the gallery's far corner.
      { at: [LIBRARY.at[0] + 7.3, LIBRARY.at[1] + 6.25], r: 0.25 + LIBRARY.clear, low: LIBRARY.deck - 0.5, high: LIBRARY.deck + 0.5 },
    ],
    anchors: {
      door: { at: [LIBRARY.at[0] - LIBRARY.half[0], LEVEL, EAST_END[1]], facing: -Math.PI / 2 },
      reading: { at: [TABLE.at[0], LEVEL, TABLE.at[1]], facing: 0 },
      journal: { at: [TABLE.at[0], LEVEL + 0.85, TABLE.at[1]], facing: 0 },
      toPool: { at: [LIBRARY.at[0], LEVEL, LIBRARY.at[1] - LIBRARY.half[1]], facing: 0 },
      gallery: { at: [LIBRARY.at[0] - LIBRARY.half[0] + (KEEP + LIBRARY.ledge - 0.06 - LIBRARY.clear) / 2, LIBRARY.deck, LIBRARY.at[1] - 2], facing: 0 },
      diary: { at: [LIBRARY.at[0] + 7.3, LIBRARY.deck + 1.06, LIBRARY.at[1] + 6.25], facing: Math.atan2(7.3, 6.25) },
    },
  },
  {
    id: 'pool',
    name: 'Swimming pool',
    zone: 'pool',
    origin: [POOL.at[0], LEVEL, POOL.at[1]],
    budget: 252000,                                 // (122,000 before its pilasters, lamps, frieze, arches, seal, board, bench and clock were made in the round and its deck was furnished) (30,000 before its water was given a surface that moves, a diving well and the sunken chamber) 22,000 before its palms and bench were modelled pieces read after it is built
    lights: 3,
    spawn: { at: [POOL.at[0], LEVEL, POOL.at[1] + 6], facing: 0 },
    shapes: [
      // The deck, clear of the pilasters, the life ring and the clock on the walls.
      { kind: 'rect', at: POOL.at, half: [POOL.half[0] - 0.16 - CLEAR, POOL.half[1] - 0.16 - CLEAR], y: LEVEL, holes: [{ kind: 'rect', at: POOL.water.at, half: [POOL.water.half[0] + 0.3, POOL.water.half[1] + 0.3] }, MOUNT] },
      // Through the arch from the library, between its jambs.
      { kind: 'rect', at: [POOL.at[0], POOL.at[1] + POOL.half[1] - 0.6], half: [underArch(LIBRARY.pass), 0.6], y: LEVEL },
      // From the shallow end the feet meet the treads as soon as they enter the stair, which they go
      // down between the pool's side and the handrail.
      { ...poolSteps, floor: stepsY },
      // The pool's floor as far out as it is waded, clear of its sides and the lamps set in them.
      { kind: 'rect', at: [WATER_W + (0.05 + CLEAR + BATH.wade) / 2, POOL.water.at[1]], half: [(BATH.wade - 0.05 - CLEAR) / 2, POOL.water.half[1] - 0.05 - CLEAR], floor: (x) => bathY(x), holes: [stepsFoot] },
      { kind: 'rect', at: [(BOARD.back + BOARD.tip) / 2 + 0.025, POOL.water.at[1]], half: [(BOARD.back - BOARD.tip) / 2 - 0.075, BOARD.half], floor: (x) => BOARD.top - BOARD.bow * (BOARD.back - x) ** 2 },
      { ...MOUNT, y: LEVEL + 0.3 },                                 // the step up onto the board
    ],
    blocks: [
      // On the deck, the springboard with its rails and their posts, but for the step up onto it,
      // and the walk behind it kept clear of its plinth, whose foot stands 12 cm past the board's
      // back end.
      { at: [(POOL.at[0] + 5.25 + BOARD.back + 0.12 + CLEAR) / 2, POOL.water.at[1]], half: [(BOARD.back + 0.12 + CLEAR - POOL.at[0] - 5.25) / 2, MOUNT.half[1] * 2 + BOARD.half], high: LEVEL + 0.15 },
      // The palms' pots, one in each corner.
      ...pots(),
      // The bench under the mosaic, and the towels on it.
      { at: [POOL.at[0], POOL.at[1] - POOL.half[1] + 0.52], half: [1.65 + CLEAR, 0.52], high: LEVEL + 0.15 },
      // The steamer chairs and the sea chest, each on to the palm in its corner, and the towel rail under the clock.
      { at: [POOL.at[0] - 8.0, POOL_WALL - 1.23], half: [1.86, 1.23], high: LEVEL + 0.15 },
      { at: [POOL.at[0] + 8.2, POOL_WALL - 0.45], half: [1.42, 0.45], high: LEVEL + 0.15 },
      { at: [POOL.at[0] - POOL.half[0] + 0.34, POOL.at[1]], half: [0.34, 0.74 + CLEAR], high: LEVEL + 0.15 },
      // The ladders arching over the lip: on the deck, and down in the water.
      ...LADDERS.flatMap((x) => [
        { at: [x, POOL.water.at[1] + POOL.water.half[1] + 0.2], half: [0.29 + CLEAR, 0.22 + CLEAR], low: LEVEL - 0.1, high: LEVEL + 0.15 },
        { at: [x, POOL.water.at[1] + POOL.water.half[1] - 0.16], half: [0.29 + CLEAR, 0.07 + CLEAR], high: LEVEL - 0.5 },
      ]),
      // The top of the stair's handrail, where it stands on the deck.
      { at: [BATH.steps.x[1] + 0.05, BATH.steps.z[0] + 0.05], r: 0.03 + CLEAR, low: LEVEL - 0.1, high: LEVEL + 0.15 },
    ],
    water: swimming(LADDERS),
    anchors: {
      door: { at: [POOL.at[0], LEVEL, POOL.at[1] + POOL.half[1]], facing: 0 },
      water: { at: [POOL.water.at[0], LEVEL - 0.15, POOL.water.at[1]], facing: 0 },
      duck: { at: [DUCK[0], LEVEL - 0.15, DUCK[1]], facing: 0 },
    },
  },
  {
    id: 'zero',
    name: 'Bedroom and zero room',
    zone: 'zero',
    origin: [ZERO.at[0], LEVEL, ZERO.at[1]],
    budget: 595000,                                 // (475,000 before what is small on its walls and its door was made a second time, lighter, to be drawn in its place from across the room, its dome given skies and its coral thickened; 232,000 before its wall was panelled, carved, lit and hung in the round, its door modelled and its rug given a pile; 200,000 before its curtains, plants, trunk and doorway were gone over; 40,000 before its rims, posts, curtains, bedding, books and carpentry were cut in the round) the dressed bedroom, with the modelled wingback and lamp read after it is built
    lights: 4,                                      // the oculus, the bed's lamp, the tea table's and the desk's
    spawn: { at: [0, LEVEL, ZERO.at[1] + 3.5], facing: 0 },
    shapes: [
      // The floor, clear of the round window's brass rim on the wall and of the flat wall the doors
      // are framed in.
      { kind: 'circle', at: ZERO.at, r: ZERO.r - 0.12 - CLEAR, y: LEVEL, holes: [{ kind: 'circle', at: ZERO.at, r: ZERO.field }, { kind: 'rect', at: [0, ZERO.at[1] + ZERO.r], half: [2.0, 0.34 + CLEAR] }] },
      { kind: 'circle', at: ZERO.at, r: ZERO.field, floor: fieldY },
      // In through the doorway, clear of its jambs.
      { kind: 'rect', at: [0, ZERO.at[1] + ZERO.r - 0.1], half: [ZERO.door / 2 - 0.02 - CLEAR, 0.85], y: LEVEL },
    ],
    blocks: [
      // The four-poster, its long side along x, and its posts with the drapes gathered at them.
      { at: [-2.6, ZERO.at[1] - 1.2], half: [1.28 + CLEAR, 1.08 + CLEAR] },
      // The standing lamp at the bed's head, and the round table by the bed (zero.js bedside).
      { at: [-3.42, ZERO.at[1] - 2.56], r: 0.26 + CLEAR },
      { at: [-1.7, ZERO.at[1] - 2.6], r: 0.3 + CLEAR },
      // The shelf of books round the wall, the wingback chair before it and the little table by it
      // (zero.js reading).
      { kind: 'ring', at: ZERO.at, r0: 4.42 - CLEAR, r1: ZERO.r, a0: 1.95 - 0.1, a1: 2.75 + 0.1 },
      { at: [ZERO.at[0] + 3.25 * Math.sin(2.35), ZERO.at[1] + 3.25 * Math.cos(2.35)], r: 0.84 + CLEAR },
      { at: [ZERO.at[0] + 3.4 * Math.sin(1.93), ZERO.at[1] + 3.4 * Math.cos(1.93)], r: 0.31 + CLEAR },
      // The coral up the wall, slight, and the two growths either side of the door (zero-walls.js).
      ...[60, 90, 210, 270, 300].map((deg) => ({ at: [ZERO.at[0] + 5 * Math.sin((deg * Math.PI) / 180), ZERO.at[1] + 5 * Math.cos((deg * Math.PI) / 180)], r: 0.36 + CLEAR })),
      ...[-1, 1].map((side) => ({ at: [side * 1.9, ZERO.at[1] + 4.64], r: 0.3 + CLEAR })),
      // The writing desk under the window and its chair, and the trunk at the bed's foot (zero.js).
      { at: BEDROOM.desk.at, half: [BEDROOM.desk.half[0] + CLEAR, BEDROOM.desk.half[1] + CLEAR] },
      { at: BEDROOM.seat.at, r: BEDROOM.seat.r + CLEAR },
      { at: [BEDROOM.desk.at[0] - 1.12, BEDROOM.desk.at[1] + 0.04], r: 0.28 + CLEAR },     // the plant trailing over the desk's end
      { at: BEDROOM.trunk.at, half: [BEDROOM.trunk.half[0] + 0.06 + CLEAR, BEDROOM.trunk.half[1] + 0.04 + CLEAR], turn: BEDROOM.trunk.turn },
    ],
    anchors: {
      door: { at: [0, LEVEL, ZERO.at[1] + ZERO.r], facing: 0 },
      bed: { at: [-2.6, LEVEL, ZERO.at[1] - 1.2], facing: -Math.PI / 2 },
      fobwatch: { at: [-1.7, LEVEL + 0.6, ZERO.at[1] - 2.6], facing: 0 },
    },
  },
];

// The finds eggs.js builds itself, each at a named anchor of an area: [find, area, anchor, the line it
// shows when pointed at]. Every other find is a file of its own in eggs/, which says where it lies.
export const FINDS = [
  ['tool', 'wardrobe', 'form', 'Sonic screwdriver. Doors, not wood'],   // any of the nine, each named by sonics.js
  ['scarf', 'wardrobe', 'scarf', 'A very long scarf. Mind your feet'],
  ['hat', 'wardrobe', 'scarf', 'A hat. Not a fez'],
  ['fez', 'wardrobe', 'fez', 'This one is a fez. Fezzes are cool'],
];

const TUBE = [2 * CORRIDOR.radius, CORRIDOR.axis + CORRIDOR.radius];  // a corridor's opening: as wide as its round wall, as tall as its crown
// From inside a room behind a sonic door all that is seen of the ship is what shows through that door:
// never the console room, and the hall from four of the rooms alone. LATCH.within is the room the owner
// is in, set by corridors.js as they walk; tardis.parts.mjs draws every line of sight to hold this true.
const SEES_HALL = ['sickbay', 'bathroom', 'reconfiguration', 'glass'];
const walledOff = (zone) => Boolean(LATCH.within) && (zone === 'console' || (zone === 'hall' && !SEES_HALL.includes(LATCH.within)));
// The room whose own floor the feet are on, at least INSIDE past the line of its open leaf and on no corridor's floor besides; or null.
export const INSIDE = 0.4;
export function roomAt(feet) {
  if (!feet) return null;
  const under = floorsAt(PLAN, feet.x, feet.z).filter(({ y }) => Math.abs(y - feet.y) <= PLAN.climb);
  const id = under[0]?.shape.latch;
  return CLOSETS[id] && under.every(({ shape }) => shape.latch === id) && inRoom(CLOSETS[id], feet.x, feet.z)[1] >= INSIDE ? id : null;
}
// Where two areas meet: the middle of the opening on its floor, how wide and tall it is, and
// `facing` from the first area into the second. A zone is drawn when the owner can see into it
// through a doorway from the zone they are in.
export const DOORWAYS = [
  // The hidden leaf's: the corridor is seen from the console room only while the leaf is out of
  // its place (floorplan.js seenFrom asks `seen`), and the console room from the corridor always:
  // the leaf is drawn from the room's side only.
  { id: 'corridor', between: ['console', 'hall'], at: [0, PIT, -WALL], span: [2 * MOUTH.r, MOUTH.crown], facing: 0, seen: (from, to) => (from !== 'console' || (LATCH.mouth ?? 0) > 0) && !walledOff(to) },
  { id: 'well', between: ['console', 'under'], at: down((WELL.head + WELL.foot) / 2, (PIT + UNDER) / 2), span: [2 * (WELL.half + 0.25), 3.0], facing: STAIR + Math.PI },
  { id: 'hall-west', between: ['hall', 'west'], at: [laid(-1.6, -16.4)[0], LEVEL, laid(-1.6, -16.4)[1]], span: TUBE, facing: Math.PI / 2, seen: (_, to) => !walledOff(to) },
  { id: 'hall-east', between: ['hall', 'east'], at: [laid(1.6, -16.4)[0], LEVEL, laid(1.6, -16.4)[1]], span: TUBE, facing: -Math.PI / 2, seen: (_, to) => !walledOff(to) },
  { id: 'west-loop', between: ['west', 'loopWest'], at: [laid(-14, -22.35)[0], LEVEL, laid(-14, -22.35)[1]], span: TUBE, facing: 0 },   // at the crossing's face, where the one ends and the other begins
  { id: 'east-loop', between: ['east', 'loopEast'], at: [laid(14, -22.35)[0], LEVEL, laid(14, -22.35)[1]], span: TUBE, facing: 0 },
  { id: 'loop-south-west', between: ['loopWest', 'south'], at: [laid(-1.4, -33.8)[0], LEVEL, laid(-1.4, -33.8)[1]], span: TUBE, facing: -Math.PI / 2 },
  { id: 'loop-south-east', between: ['loopEast', 'south'], at: [laid(1.4, -33.8)[0], LEVEL, laid(1.4, -33.8)[1]], span: TUBE, facing: Math.PI / 2 },
  { id: 'bend-south', between: ['loopEast', 'south'], at: [HALLS.southSpur[0][0], LEVEL, HALLS.southSpur[0][1]], span: TUBE, facing: Math.atan2(HALLS.southSpur[0][0] - HALLS.southSpur[1][0], HALLS.southSpur[0][1] - HALLS.southSpur[1][1]) },
  { id: 'wardrobe', between: ['west', 'wardrobe'], at: [WARDROBE.at[0] + WARDROBE.r, LEVEL, WARDROBE.at[1]], span: [WARDROBE.door, 2.6], facing: Math.PI / 2 },
  { id: 'library', between: ['east', 'library'], at: [LIBRARY.at[0] - LIBRARY.half[0], LEVEL, EAST_END[1]], span: [2 * LIBRARY.entry.half, LIBRARY.entry.spring + LIBRARY.entry.half], facing: -Math.PI / 2 },
  { id: 'pool', between: ['library', 'pool'], at: [LIBRARY.at[0], LEVEL, LIBRARY.at[1] - LIBRARY.half[1]], span: [2 * LIBRARY.pass.half, LIBRARY.pass.spring + LIBRARY.pass.half], facing: 0 },
  { id: 'grating', between: ['console', 'under'], at: [0, UNDER, 0], span: [2 * UNDER_R, 2.8], facing: 0 },
  { id: 'zero', between: ['south', 'zero'], at: [0, LEVEL, ZERO.at[1] + ZERO.r], span: [ZERO.door + 0.2, 2.6], facing: 0 },
];

// Each builder file and the most triangles it may add, all zones together. The check holds
// every file to its line and every zone to its area's budget, and no zone together with the
// zones next to it may hold more than `seen` (design.md, "Budgets").
export const BUDGET = {
  room: 210000,                                     // (43,000 before it was cast in the round as the corridors are) the shell: rimmed panels, ribs, band, dome plates, the bay, the canopy's leaves and lamps, coral at the joints, cables in their glands, the leaf; counted as from afar, 140,000; by a wall what is near is drawn in full, to 210,000
  coral: 62000,                                     // (55,000 before their skin was pitted, their forks webbed and their heads run on to meet under the canopy; 14,000 before their tendons, roots, shoots and the hold they take on the ceiling were modelled) the six coral struts and their limbs, crossing into the X and diamonds; 23,830 from afar, 61,350 at most while walking
  deck: 173000,                                     // (165,000 before the loose cable by the walkway was heaped; 20,000 before they were cast as the corridors are, with pipes, looms and lamps under every grating) the floors: platform, pit, walkway, stairs, gallery, rails, ladder, seat
  doors: 11000,                                     // (3,000 before their locks, hinges, telephone case and surround were cast)
  sills: 400,
  entry: 2000,
  coatstand: 9500,                                  // (2,000 before the coat was hung on it)
  console: 460000,                                  // (42,000 before its panels, controls, salvage, collar, coral, drum and housing were cast in the round) one build of forge.js, most of it a single mesh
  eggs: 64000,                                      // (62,000 before the ninth sonic, its pocket and the fez, on its block and in the mirror; 8,000 before) the nine Doctors' sonic screwdrivers at up to 3,500 each, and the pocket each stands in, cut from the cloth of its own outfit once that is read (sonics.js)
  copies: 130000,                                   // no builder's own: each line here counts a repeated shape once, while the whole ship's count takes every copy
  corridors: 200000 + 11 * 130000 + 95000 + 95000 + 115000 + 110000 + 350000, // (78,500 before their walls, deck and coral were cast in the round) each piece's shape counted once however many copies stand of it; with the copies no more than 300,000 of it is drawn from any one spot, what is round a corner being left out; each room behind a sonic door up to 130,000, the greenhouse 225,000, the boot cupboard 150,000, the glass way 170,000, the art gallery 185,000, the observatory 225,000, the squash court 240,000, the laundry 195,000, the sick bay 220,000, the bathroom 240,000, the reconfiguration room 215,000 (tardis.parts.mjs; 60,000 before its showcases, scrolls, bottles, rock and fountain were built), drawn only while its door stands open
  wardrobe: 420000,                                 // (311,000 before its doors, their coat, buttons, stitches and reels were modelled: wardrobe-door.js; 291,000 before the eleventh Doctor's outfit and its stand, read after it is built; 238,000 before the first gallery's coats, read after it is built, and the dome's roundels; 97,000 before its clothes were modelled) three storeys of clothes, shelves and shoes round the wall, the dome and its lantern, the parlour
  library: 267500,                                  // (264,000 before its straight stair's runner was bent over the treads; 220,000 before its fire's logs, coals, dogs, tiles and irons and what stands on its mantelshelf were modelled in the round; 165,000 before its spiral stair, stacks, upper gallery and further aisle were built to be walked) the vault run on over the east and west galleries and fan-ribbed, the shelves' lit edges, the gallery's close brass balusters, and the modelled table, chairs, armchairs, globe, lamps and books read after it is built
  pool: 253000,                                     // (123,000 before what one can touch in it was made in the round: pool-trim.js) the hall, the water and its lamps, and the modelled palms and bench read after it is built (31,000 before its water, its deep end and what lies there; 1,000 over the zone's own 122,000 so the whole room's sum holds)
  zero: 595000,                                     // (475,000 before its lamps, carving and door had a lighter cast for across the room, only one of the two ever drawn, and its dome its skies; 232,000 before its wall, its door and what hangs there were modelled in the round, zero-walls.js and zero-door.js; 200,000 before its curtains, plants, trunk and doorway were gone over) 38,000 before its bed, roundels, bookcase, desk and trunk were modelled in the round
  under: 365000,                                    // (228,000 before its wall, roots and floor were cast in the round; 205,000 before its live spares; 30,000 before that) the stair's grating bar by bar, the bars overhead, the coral and the pipes round, the wall's ribs and lamps
  seen: 2450000, // 2,100,000 before the walls of four rooms behind the sonic doors were made in the round; 1,700,000 before the corridors were cast in the round; 900,000 before the rooms behind the sonic doors went from 60,000 to 130,000 each; 500,000 before the rooms behind the sonic doors went from 20,000 to 60,000 each; 460,000 before the library's stair, flasks and telescope were turned in the round; with every sonic door off a corridor open at once; 346,000 before their rooms were furnished in the round;                                     // 295,000 before the wardrobe's first gallery was packed with coats; 165,000 before the corridors' frames, coral and doors, and the wardrobe's clothes, were modelled
};

// The hidden way into the corridors is no floor the feet can simply walk: it is there only once
// the leaf has given (MOUTH). To a walk that tries every floor with the doors open, the check's
// from the doors to every area and back, it is a way of being carried, as a ladder is: from
// before the leaf to behind it, and back.
const BEFORE_LEAF = [0, PIT, -(MOUTH.stop - 0.1)];
const BEHIND_LEAF = [0, LEVEL, HALL_START - 0.4];
export const LINKS = [{ at: BEFORE_LEAF, reach: 0.5, to: BEHIND_LEAF }, { at: BEHIND_LEAF, reach: 0.5, to: BEFORE_LEAF }];

// trueScale: the box is the TARDIS's true size; only its rooms are built smaller than it (world/holofacts.js).
export const PLAN = { climb: 0.45, eye: 1.7, areas: AREAS, doorways: DOORWAYS, threshold: THRESHOLD, porch: PORCH, budget: BUDGET, links: LINKS, trueScale: 1 };