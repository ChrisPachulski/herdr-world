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

const TAU = Math.PI * 2;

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
export const WIDE = 0.9;                            // half the ramp's width
export const LAND = 1.35;                           // half the landing's width
export const DECK = 3.5;                            // the platform's edge, from the middle
export const WALL = 6.2;                            // the room's wall at its foot, from its middle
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
export const STEPS = { half: 0.85, top: -DECK, bottom: -5.0 };
const PLATFORM = DECK - 0.4;                        // walkable radius inside the platform rail
const RAMP_HALF = WIDE - 0.3;                       // clear width either side between the ramp rails
const RAMP_JOIN = Math.sqrt(PLATFORM ** 2 - WIDE ** 2) - 0.05;
const STEP_HALF = STEPS.half - 0.25;                // clear width either side of the middle
// The flat head overlaps the round deck across the whole tread, including beside the rails.
const STEP_HEAD = -Math.sqrt(PLATFORM ** 2 - STEP_HALF ** 2) + 0.01;
const STEP_FOOT = STEPS.bottom - 0.1;
const stepY = (z) => PIT * Math.min(1, Math.max(0, (STEPS.top - z) / (STEPS.top - STEPS.bottom)));
// A flat floor running on under a stair holds the feet, as the floor nearest them, until the stair
// is more than a step above it, and then the stair cannot be climbed. So the floor under each stair
// is cut away from its top down to where it is TREAD above the floor, and the feet take to it there.
const TREAD = 0.2;
const STEPS_CUT = STEPS.top - (STEPS.top - STEPS.bottom) * (1 - TREAD / -PIT);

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
// the gallery looks out level under it across the whole room (design.md 3a).
export const PERCH = { y: 1.7, r0: 5.15, r1: 5.9, end: -1.95 };
export const CLIMB = { foot: -1.42, head: -0.8, r0: PERCH.r0, r1: PERCH.r1 };
export const GALLERY = { y: 2.6, r0: PERCH.r0, r1: PERCH.r1, end: -0.27 };  // low enough that the eye on it sees under the bay's roof edge to the far dome
export const climbY = (x, z) => PERCH.y + (GALLERY.y - PERCH.y) * Math.min(1, Math.max(0, (Math.atan2(x, z) - CLIMB.foot) / (CLIMB.head - CLIMB.foot)));
export const BAY = { a0: PERCH.end - 0.06, a1: GALLERY.end + 0.06, r: PERCH.r0 - 0.1, top: GALLERY.y + 2.5, crown: CANOPY.y + 0.03 };
export const LADDER = { a: -1.75, wall: WALL - 0.1, foot: 5.3, head: 5.6 };
export const ladderAt = (r, y) => [r * Math.sin(LADDER.a), y, r * Math.cos(LADDER.a)];

// The stairs under the grating: a well in the pit floor along STAIR, its head in the pit at
// r = WELL.head, running in under the platform's edge to its foot at r = WELL.foot on the floor
// below, by the roots under the console.
export const UNDER = -4.0;                          // the floor beneath the console room
export const WELL = { head: 4.95, foot: 2.3, half: 0.9 };
const along = (r, side = 0) => [r * Math.sin(STAIR) + side * Math.cos(STAIR), r * Math.cos(STAIR) - side * Math.sin(STAIR)];
const down = (r, y) => [r * Math.sin(STAIR), y, r * Math.cos(STAIR)];
const WELL_CUT = WELL.foot + (WELL.head - WELL.foot) * (TREAD / (PIT - UNDER));
export const UNDER_R = 6.4;                         // the walkable floor under the grating, inside its round wall
const WELL_SIDE = WELL.half + 0.28;                 // clearance beside the shaft and its rails
const WELL_END = WELL.head + 0.12;                  // the end of the cut in the walkable grating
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
export const CORRIDOR = { half: 1.3, radius: 2.0, axis: 1.2, clear: 0.35 };  // half the walkable width; the round wall's radius, its middle that high above the floor; how far short of a face across it a corridor's floor stops

// The wardrobe: a tall round room with a spiral stair round a column to a gallery.
export const WARDROBE = { at: [-24, -20], r: 5.5, tall: 9, gallery: LEVEL + 3.6, column: 0.42, stair: [0.5, 1.8], a0: Math.PI / 2, turn: 1.6 * Math.PI };
// The rail of five outfits to try on, standing free beside the mirror: its middle at angle `a`
// round the room and `r` out, `long` metres along.
export const VALET = { a: Math.PI + 1.68, r: 3.95, long: 2.0 };
const valetAt = (k) => [WARDROBE.at[0] + VALET.r * Math.sin(VALET.a) + k * Math.cos(VALET.a), WARDROBE.at[1] + VALET.r * Math.cos(VALET.a) - k * Math.sin(VALET.a)];
const spiralY = (x, z) => {
  let a = Math.atan2(x - WARDROBE.at[0], z - WARDROBE.at[1]) - WARDROBE.a0;
  a = ((a % TAU) + TAU) % TAU;
  return LEVEL + (WARDROBE.gallery - LEVEL) * Math.min(1, a / WARDROBE.turn);
};
const topOfStair = WARDROBE.a0 + WARDROBE.turn;

export const LIBRARY = { at: [27.5, -24], half: [8, 7], tall: 6.5, deck: LEVEL + 3.2, ledge: 1.6, deep: 0.42, clear: 0.35 };
// `ledge` is how far the gallery reaches out from the walls and `deep` how deep the shelves are;
// `clear` is how far every drawn face keeps from the walker: the camera's near plane and half a
// body's width. KEEP is how far the floor keeps from the walls: the shelves, the 2 cm their uprights
// and the brass of the Encyclopedia's case stand proud of them, and that.
const KEEP = LIBRARY.deep + 0.05 + LIBRARY.clear;
// The stair up to the library's gallery, against the south gallery's edge: it rises toward -x
// from `foot` to `head`, onto the west gallery at its edge.
const SHELFHEAD = LIBRARY.at[0] - LIBRARY.half[0] + LIBRARY.ledge;
export const SHELFSTAIR = { at: [SHELFHEAD + 2, LIBRARY.at[1] - LIBRARY.half[1] + LIBRARY.ledge + 0.65], half: [2.1, 0.65], foot: SHELFHEAD + 4, head: SHELFHEAD };
const shelfY = (x) => LEVEL + (LIBRARY.deck - LEVEL) * Math.min(1, Math.max(0, (SHELFSTAIR.foot - x) / (SHELFSTAIR.foot - SHELFSTAIR.head)));
// The stair's walkable band: clear of the gallery's edge on its wall side, whose rail stands 6 cm
// proud of it, and of its own handrail and newel, 12 cm in from its open side. It runs on over the
// west gallery's edge, through the gap in its balustrade.
const shelfWay = () => {
  const z0 = SHELFSTAIR.at[1] - SHELFSTAIR.half[1] + 0.06 + LIBRARY.clear;
  const z1 = SHELFSTAIR.at[1] + SHELFSTAIR.half[1] - 0.12 - LIBRARY.clear;
  const x0 = LIBRARY.at[0] - LIBRARY.half[0] + KEEP;
  return { kind: 'rect', at: [(x0 + SHELFSTAIR.foot) / 2, (z0 + z1) / 2], half: [(SHELFSTAIR.foot - x0) / 2, (z1 - z0) / 2], floor: (x) => shelfY(x) };
};
// The gallery's walkable strip along each wall, KEEP out from the shelves to clear of the
// balustrade on its edge, whose posts and rail stand 6 cm proud of it.
const galleries = () => {
  const [cx, cz] = LIBRARY.at;
  const [hx, hz] = LIBRARY.half;
  const inner = LIBRARY.ledge - 0.06 - LIBRARY.clear;
  const mid = (KEEP + inner) / 2;
  const half = (inner - KEEP) / 2;
  return [
    { kind: 'rect', at: [cx - hx + mid, cz], half: [half, hz - KEEP], y: LIBRARY.deck },
    { kind: 'rect', at: [cx + hx - mid, cz], half: [half, hz - KEEP], y: LIBRARY.deck },
    { kind: 'rect', at: [cx, cz - hz + mid], half: [hx - KEEP, half], y: LIBRARY.deck },
    { kind: 'rect', at: [cx, cz + hz - mid], half: [hx - KEEP, half], y: LIBRARY.deck },
  ];
};
// The furniture the library draws from here: the three stacks down the aisle to the pool, each a
// double run of shelves, standing off the south wall so the stair's foot opens on the way along it,
// and the reading table.
export const STACKS = [26, 29.5, 33].map((x) => ({ at: [x, -26.35], half: [0.45, 1.7] }));
export const TABLE = { at: [29.5, -21], half: [2.2, 0.8] };
// What the feet keep from: each piece of furniture grown by the clearance all round.
// Each stands on the library's floor, and keeps the feet only there, not on the gallery over it.
const FLOOR = LEVEL + 0.5;
const kept = ({ at, half }, more = [0, 0]) => ({ at, half: [half[0] + more[0] + LIBRARY.clear, half[1] + more[1] + LIBRARY.clear], high: FLOOR });
export const POOL = { at: [27.5, -39], half: [8, 7.5], water: { at: [27.5, -40], half: [5, 4] }, tall: 5.5 };
// Down into the water and along its floor: the surface, the floor at the shallow west end and at
// the deep east end, and the steps in the north-west corner, from the deck to the shallow floor.
export const BATH = { surface: LEVEL - 0.15, shallow: LEVEL - 1.15, deep: LEVEL - 2.45, steps: { x: [22.5, 23.7], z: [-35.7, -37.4] } };
const bathY = (x) => BATH.shallow + (BATH.deep - BATH.shallow) * (x - (POOL.water.at[0] - POOL.water.half[0])) / (POOL.water.half[0] * 2);
const stepsY = (x, z) => LEVEL + (BATH.shallow - LEVEL) * Math.min(1, Math.max(0, (BATH.steps.z[0] - z) / (BATH.steps.z[0] - BATH.steps.z[1])));
const poolSteps = { kind: 'rect', at: [23.2, (BATH.steps.z[0] + BATH.steps.z[1]) / 2], half: [0.45, (BATH.steps.z[0] - BATH.steps.z[1]) / 2] };
// The springboard: its back end at `back`, its tip over the water, its top, and how it bows: where
// the feet stand `d` from the back it dips by bow * d * d.
export const BOARD = { back: 35.0, tip: 31.6, top: LEVEL + 0.59, bow: 0.012, half: 0.26 };
export const MOUNT = { kind: 'rect', at: [BOARD.back - 0.15, POOL.water.at[1] - BOARD.half - 0.27], half: [0.2, 0.27] };
export const ZERO = { at: [0, -45.5], r: 5, field: 1.17, lift: 0.8 };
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
// Only the right-hand door opens, as in the series (frames 04 and 12): the left one, with the
// notice on it, stays shut. So the doorway is the right door's half of the front, its middle
// DOOR_X to the right of the box's middle seen from outside (+x), and `half` is that door's width
// over two. `hollow` is the room seen behind it from outside, kept inside the box's walls.
export const DOOR_X = 0.26 * SIZE;                  // the middle of the right door's opening, from the middle of the face
export const DOORS_Z = 6.0;                         // the plane the doors close in, inside
export const THRESHOLD = {
  ship: [DOOR_X, 0.24, 1.2],
  room: [DOOR_X * GROW, LANDING, DOORS_Z],
  half: 0.26 * SIZE,
  high: 3.76,
  scale: GROW,
  hollow: { wide: 2 * (0.55 * SIZE - DOOR_X), high: 4.06, deep: 2.26 },
  near: 5.0,                                        // walking up from the platform toward the doors opens them,
  swing: 0.9,                                       // and quickly: at a walk they stand open before the feet reach them
};
// How far a length in the box's metres at the doorway runs in the room's.
const IN = (d) => d * GROW;

const DOOR_HALF = IN(THRESHOLD.half - 0.42);        // half the doorway's floor inside: the eye stays 15 cm off the jambs

// Outside, in the box's own coordinates: where boarding brings the owner to stand, eye height,
// facing the doors; the floor round the box (the hangar deck and the plinth); the box's
// footprint, which cannot be walked through; and how far away walking gets the owner out.
export const PORCH = {
  stand: [DOOR_X, 1.7, 5.6],
  look: [DOOR_X, 3.0, 0],
  floor: (x, z) => (Math.abs(x) < 1.44 && Math.abs(z) < 1.44 ? 0.24 : Math.abs(x) < 1.5 && Math.abs(z) < 1.5 ? 0.1 : 0),
  body: { half: [1.5, 1.5] },
  away: 10,
};

export const SEAT = { eye: [0, 1.7, 1.75], look: [0, 1.7, -5], light: { color: '#FFD6A0', intensity: 1 } };
export const BENCH = [1.72, -0.78];                 // the jump seat, a step from the console to the right of the helm (frames 21, 26)
export const COAT = [1.15, 5.7];                    // the coat stand, bare, against the wall right of the doors (frame 34)
// The flat wall round the doors, which the landing meets: its face (the inner doors' bulkhead
// stands on it), and half its width, where it meets the round wall.
export const BULKHEAD = { face: DOORS_Z + 0.035, half: Math.sqrt(WALL ** 2 - (DOORS_Z + 0.035) ** 2) };

// The jump seat's footprint, as two circles along its length: a two-seat pilot's seat about
// 1 m long and half a metre deep, turned toward the helm as room.js builds it.
const bench = () => {
  const turn = Math.atan2(SEAT.eye[0] - BENCH[0], SEAT.eye[2] - BENCH[1]);
  return [-0.26, 0.26].map((u) => ({ at: [BENCH[0] + u * Math.cos(turn), BENCH[1] - u * Math.sin(turn)], r: 0.56 }));
};

// The six great coral struts stand in the pit just outside the platform's edge (frames 15, 19,
// 39, 44), two of them either side of the walkway: each trunk's middle at `r` and bearing `a`,
// and `girth`, the most its trunk and its flared foot may reach from that middle up to head height
// in the pit, which the plan keeps the owner out of. Their limbs rise inward over the platform,
// crossing into an X and diamonds, to the canopy's rim. The bearings are not even: the set's
// struts are not mirrored.
export const STRUTS = [0.5, 1.6, 2.68, 3.62, 4.66, 5.78].map((a) => ({ a, r: 4.05, girth: 0.55 }));
const struts = () => STRUTS.map(({ a, r, girth }) => ({ at: [r * Math.sin(a), r * Math.cos(a)], r: girth }));

const P = (x, z) => [x, z];
const polar = (a, r) => [r * Math.sin(a), r * Math.cos(a)];

// The pool hall's four palms stand in brass pots in its corners.
const pots = () => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ at: [POOL.at[0] + sx * (POOL.half[0] - 0.45), POOL.at[1] + sz * (POOL.half[1] - 0.45)], r: 0.3 })));

// The corridors, as the lines down their middles. Each list is one zone's stretch. A corridor
// that ends at a face across it (the doors to the wardrobe, the library and the zero room, the
// glass door and the cloister room's) has the face as its last point.
const END_AT = { wardrobe: WARDROBE.at[0] + WARDROBE.r + 0.05, library: LIBRARY.at[0] - LIBRARY.half[0] - 0.05, zero: ZERO.at[1] + ZERO.r + 0.05 };
const past = (a, b, d) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d];
};
export const HALLS = {
  hall: [P(0, -(WALL + 0.2)), P(0, -16)],           // its rounded end reaches back through the mouth into the pit, to the foot of the steps
  west: [P(-1.4, -16.4), P(-5, -17.6), P(-10, -20), P(-14, -20), P(END_AT.wardrobe, -20)],
  east: [P(1.4, -16.4), P(5, -17.6), P(10, -20), P(14, -20), P(END_AT.library, -20)],
  eastSpur: [P(10, -20), P(12, -14), past(P(12, -14), P(17, -11), 1.15)],
  loopWest: [P(-14, -20.6), P(-14, -27), P(-9, -32), P(-1.2, -33.8)],
  westSpur: [P(-14, -27), P(-21, -29), P(-24, -33)],
  loopEast: [P(14, -20.6), P(14, -27), P(9, -32), P(1.2, -33.8)],
  south: [P(0, -34.6), P(0, END_AT.zero)],
  southSpur: [P(9, -32), past(P(9, -32), P(12, -42.3), 1.2)],  // off the east loop's bend to the cloister room's door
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

// The rooms behind the corridors' locked doors (corridors.js). For each: the corridor it opens off,
// the middle of its leaf's line when shut, the way in, the doorway's width and height, how far
// the room runs back from the leaf, and how far out toward the corridor its doorway's floor starts
// (`from`, -0.25 unless said: a door set back in a mouth starts further out). The glass door has
// no room behind it: the corridor goes on, `wide` either side of its middle. A leaf's line is
// where corridors.js hangs it: a door let into a corridor's side stands DOOR_PLANE out from the
// corridor's middle; the tests check every one against the built door.
// A room's floor is there only while its door stands open: corridors.js sets LATCH[id] from 0
// (shut) to 1 (open) as the leaf swings, and never lets a leaf shut on the owner standing behind
// it, so the feet never pass a shut door and are never left on a floor that has gone.
export const DOOR_PLANE = Math.sqrt(CORRIDOR.radius ** 2 - CORRIDOR.axis ** 2) - 0.04;
export const LATCH = {};
export const CLOSETS = {
  art: { hall: 'west', at: [-14.0, -17.55], in: [0, 1], w: 1.2, t: 2.2, deep: 2.6, from: -1.25 },
  sickbay: { hall: 'west', at: [-7.166, -16.798], in: [-0.433, 0.902], w: 1.1, t: 2.05, deep: 2.6 },
  observatory: { hall: 'west', at: [-8.073, -20.916], in: [0.433, -0.902], w: 1.1, t: 2.05, deep: 2.6 },
  bathroom: { hall: 'east', at: [6.985, -16.712], in: [0.433, 0.902], w: 1.1, t: 2.05, deep: 2.6 },
  reconfiguration: { hall: 'east', at: [15.671, -13.733], in: [0.514, -0.857], w: 1.0, t: 2.05, deep: 2.6 },
  glass: { hall: 'east', at: [18.072, -10.357], in: [0.857, 0.514], w: 1.8, t: 2.4, deep: 6.0, from: -0.55, wide: 1.4 },
  squash: { hall: 'loopWest', at: [-12.34, -23.625], in: [1, 0], w: 1.1, t: 2.05, deep: 2.6 },
  laundry: { hall: 'loopWest', at: [-19.071, -26.723], in: [-0.275, 0.962], w: 1.1, t: 2.05, deep: 2.6 },
  greenhouse: { hall: 'loopEast', at: [15.66, -24.35], in: [1, 0], w: 1.1, t: 2.05, deep: 2.6 },
  kitchen: { hall: 'loopEast', at: [5.168, -31.181], in: [-0.225, 0.974], w: 0.9, t: 2.0, deep: 2.2 },
  starcharts: { hall: 'south', at: [9.182, -38.561], in: [-0.96, -0.28], w: 1.0, t: 2.05, deep: 2.6 },
};
export const ROOM_HALF = 0.95;                      // half a room's walkable width, past its doorway
const SHUT_Y = LEVEL + 40;                          // a floor no foot reaches: the room behind a shut door
const latched = (id) => () => ((LATCH[id] ?? 0) > 0.6 ? LEVEL : SHUT_Y);
// The floors behind the doors off one corridor: through the doorway, then the room, or for the
// glass door the corridor on beyond it. Each carries `latch`, its door's id.
const closets = (hall) => Object.entries(CLOSETS).filter(([, c]) => c.hall === hall).flatMap(([id, c]) => {
  const turn = Math.atan2(c.in[0], c.in[1]);
  const on = (d) => [c.at[0] + c.in[0] * d, c.at[1] + c.in[1] * d];
  const floor = latched(id);
  const from = c.from ?? -0.25;
  if (id === 'glass') {
    // Through the doorway and on past the open leaf, which lies along the way's left side, then the way's full width.
    const leaf = c.w + 0.3;
    return [
      { kind: 'rect', at: on((from + leaf) / 2), half: [c.w / 2 - 0.3, (leaf - from) / 2], turn, floor, latch: id },
      { kind: 'rect', at: on((leaf - 0.1 + c.deep) / 2), half: [c.wide - CORRIDOR.clear, (c.deep - leaf + 0.1) / 2], turn, floor, latch: id },
    ];
  }
  return [
    { kind: 'rect', at: on((from + 0.65) / 2), half: [c.w / 2 - 0.2, (0.65 - from) / 2], turn, floor, latch: id },
    { kind: 'rect', at: on((0.55 + c.deep - 0.35) / 2), half: [ROOM_HALF, (c.deep - 0.35 - 0.55) / 2], turn, floor, latch: id },
  ];
});

// Every area. `zone` is what is drawn together; `budget` is the most triangles its zone may
// hold; `lights` the most point lights it may hold. `spawn` is where a quick visit drops the
// owner, eye height above the floor there, and which way they face.
export const AREAS = [
  {
    id: 'console',
    name: 'Console room',
    zone: 'console',
    origin: [0, 0, 0],
    budget: 120000,
    lights: 9,
    spawn: { at: [0, 0, SEAT.eye[2]], facing: 0 },
    shapes: [
      { kind: 'circle', at: [0, 0], r: PLATFORM, y: 0 },
      // The flat approach flares into the platform through the opening in its round rail.
      { kind: 'poly', points: [
        [-WIDE, RAMP_JOIN], [WIDE, RAMP_JOIN], [RAMP_HALF, FOOT],
        [RAMP_HALF, HEAD + 0.55], [-RAMP_HALF, HEAD + 0.55], [-RAMP_HALF, FOOT],
      ], floor: (x, z) => rampY(z) },
      { kind: 'rect', at: [0, (HEAD + 0.3 + DOORS_Z - 0.25) / 2], half: [LAND - 0.3, (DOORS_Z - 0.25 - HEAD - 0.3) / 2], y: LANDING },
      // The doorway's own floor: only the right door's half of the opening, and a little inside
      // what the porch lets the feet through outside (world/cabin.js: half less 0.25), so feet
      // that cross it always land where they can walk on. The landing narrows to it in a funnel,
      // so feet that come at it a little to one side slide in rather than stop against the shut
      // door's side.
      { kind: 'rect', at: [THRESHOLD.room[0], (DOORS_Z - 0.25 + DOORS_Z + IN(0.55)) / 2], half: [DOOR_HALF, (IN(0.55) + 0.25) / 2], y: LANDING, door: true },
      // The funnel takes in feet that come at the doorway as much as a stride to either side of it,
      // and stops short of the shut left leaf's inside face and of the jambs, so the eye never
      // comes nearer a drawn face than the camera's near plane and its margin (tardis.test.mjs).
      { kind: 'poly', points: [
        [THRESHOLD.room[0] - DOOR_HALF - IN(0.6), DOORS_Z - 0.26], [THRESHOLD.room[0] + DOOR_HALF + IN(0.6), DOORS_Z - 0.26],
        [THRESHOLD.room[0] + DOOR_HALF, DOORS_Z - IN(0.2)], [THRESHOLD.room[0] - DOOR_HALF, DOORS_Z - IN(0.2)],
      ], y: LANDING },
      // The landing over the ladder's head, the stair round the wall from it, and the gallery.
      { kind: 'ring', at: [0, 0], r0: PERCH.r0, r1: PERCH.r1, a0: PERCH.end, a1: CLIMB.foot + 0.02, y: PERCH.y },
      { kind: 'ring', at: [0, 0], r0: CLIMB.r0, r1: CLIMB.r1, a0: CLIMB.foot, a1: CLIMB.head, floor: climbY },
      { kind: 'ring', at: [0, 0], r0: GALLERY.r0, r1: GALLERY.r1, a0: CLIMB.head - 0.02, a1: GALLERY.end, y: GALLERY.y },
      { kind: 'rect', at: [0, (STEP_HEAD + STEP_FOOT) / 2], half: [STEP_HALF, (STEP_HEAD - STEP_FOOT) / 2], floor: (x, z) => stepY(z) },
      {
        kind: 'ring', at: [0, 0], r0: DECK + 0.3, r1: PIT_EDGE, y: PIT,
        holes: [
          { kind: 'rect', at: [0, (HOLE.z0 + WALL) / 2], half: [HOLE.x, (WALL - HOLE.z0) / 2] },
          { kind: 'rect', at: along((WELL_END + WELL.foot) / 2), half: [WELL_SIDE, (WELL_END - WELL.foot) / 2], turn: STAIR },
          { kind: 'rect', at: [0, (STEPS.top + STEPS_CUT) / 2], half: [STEP_HALF, (STEPS.top - STEPS_CUT) / 2] },
          // Beside the back steps, under their stringers and rails (deck.js, out to x 1.06).
          ...[-1, 1].map((sx) => ({ kind: 'rect', at: [sx * (STEP_HALF + 1.2) / 2, (STEPS.top + STEPS.bottom - 0.1) / 2], half: [(1.2 - STEP_HALF) / 2, (STEPS.top - STEPS.bottom + 0.1) / 2] })),
        ],
      },
      // The top tread, level with the pit, from the stair's head to the end of the cut.
      { kind: 'rect', at: along(WELL.head + 0.045), half: [0.62, 0.075], turn: STAIR, y: PIT },
    ],
    blocks: [
      { at: [0, 0], r: 1.3 },
      { at: COAT, r: 0.42 },
      // The right door's leaf where it stands open against the landing (box.js swing): the feet
      // keep the eye's clearance off its face, and the doorway's floor beside it stays clear.
      { at: [0.575, 5.745], half: [0.2, 0.42], turn: 2.963 },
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
    budget: 30000,
    lights: 3,
    spawn: { at: down(WELL.foot - 0.45, UNDER), facing: STAIR + Math.PI },
    shapes: [
      { kind: 'rect', at: along((WELL.head + WELL.foot) / 2), half: [0.62, (WELL.head - WELL.foot) / 2 + 0.05], turn: STAIR, floor: wellY },
      {
        kind: 'circle', at: [0, 0], r: UNDER_R, y: UNDER,
        holes: [{ kind: 'rect', at: along((WELL_CUT + WELL.head + 0.2) / 2), half: [1.0, (WELL.head + 0.2 - WELL_CUT) / 2], turn: STAIR }],
      },
    ],
    blocks: [
      { at: [0, 0], r: 1.5 },                                     // the roots round the rotor's foot
      { at: polar(0.6, 5.5), half: [1.5, 0.5], turn: 0.6 },       // the hammock and its struts
      { at: polar(1.55, 5.75), half: [0.95, 0.4], turn: 1.55 },   // the spare rotor glass in its cradle
      { at: polar(2.3, 5.75), half: [1.0, 0.42], turn: 2.3 },     // the workbench
      { at: polar(2.85, 6.0), half: [0.42, 0.3], turn: 2.85 },    // the tool chest
      { at: polar(3.35, 6.1), half: [0.85, 0.24], turn: 3.35 },   // the shelves of spares
    ],
    anchors: {
      roots: { at: [0, UNDER, 0], facing: 0 },
      foot: { at: down(WELL.foot, UNDER), facing: STAIR + Math.PI },
      workbench: { at: [4.9 * Math.sin(2.3), UNDER, 4.9 * Math.cos(2.3)], facing: 2.3 + Math.PI },
      hammock: { at: [4.6 * Math.sin(0.6), UNDER, 4.6 * Math.cos(0.6)], facing: 0.6 + Math.PI },
      tools: { at: [5.3 * Math.sin(2.85), UNDER, 5.3 * Math.cos(2.85)], facing: 2.85 + Math.PI },
    },
  },
  {
    id: 'hall',
    name: 'Corridor from the console room',
    zone: 'hall',
    origin: [0, LEVEL, -WALL],
    budget: 9000,
    lights: 2,
    spawn: { at: [0, LEVEL, -12.5], facing: 0 },
    // Through the corridor's mouth from the pit, clear of its sides, and round the hub short of its faces.
    shapes: [...hallway(HALLS.hall), { kind: 'rect', at: [0, -(PIT_EDGE + WALL + 0.6) / 2], half: [CORRIDOR.half, (WALL + 0.6 - PIT_EDGE) / 2 + 0.25], y: LEVEL }, { kind: 'circle', at: [0, -16], r: 2.0, y: LEVEL }],
    blocks: [{ at: [0.72, -17.45], r: 0.5 }],         // the chart's lectern by the balcony, round its slanted board
    anchors: { junction: { at: [0, LEVEL, -16], facing: 0 } },
  },
  {
    id: 'west',
    name: 'West corridor',
    zone: 'west',
    origin: [-1.4, LEVEL, -16.4],
    budget: 9000,
    lights: 2,
    spawn: { at: [-10, LEVEL, -20], facing: Math.PI / 2 },
    shapes: [...hallway(HALLS.west, true), through(HALLS.west, 0.7), ...closets('west')],
    blocks: [],
    anchors: { junction: { at: [-14, LEVEL, -20], facing: Math.PI / 2 }, cricket: { at: [-7.5, LEVEL, -19.5], facing: 0 } },
  },
  {
    id: 'east',
    name: 'East corridor',
    zone: 'east',
    origin: [1.4, LEVEL, -16.4],
    budget: 9000,
    lights: 2,
    spawn: { at: [10, LEVEL, -20], facing: -Math.PI / 2 },
    shapes: [...hallway(HALLS.east, true), through(HALLS.east, 0.7), ...hallway(HALLS.eastSpur, true), ...closets('east')],
    blocks: [],
    anchors: { junction: { at: [14, LEVEL, -20], facing: -Math.PI / 2 }, spurEnd: { at: [17, LEVEL, -11], facing: -Math.PI / 2 } },
  },
  {
    id: 'loopWest',
    name: 'West loop',
    zone: 'loopWest',
    origin: [-14, LEVEL, -20.6],
    budget: 9000,
    lights: 2,
    spawn: { at: [-14, LEVEL, -25], facing: 0 },
    shapes: [
      ...hallway(HALLS.loopWest),
      ...hallway(HALLS.westSpur),
      // Up the stair and on along the level landing to its turn, then along the landing to short of its blind end.
      { kind: 'path', points: [HALLS.westSpur[2], UPPER.turn], half: CORRIDOR.half, floor: upperY },
      { kind: 'rect', at: stairAt(TURN_AT, (4.0 - CORRIDOR.clear) / 2), half: [CORRIDOR.half, (4.0 - CORRIDOR.clear) / 2], turn: Math.atan2(UPPER.on[0], UPPER.on[1]), y: LEVEL + UPPER.rise },
      ...closets('loopWest'),
    ],
    blocks: [],
    anchors: {
      spurEnd: { at: [-24, LEVEL, -33], facing: Math.PI },
      stairTop: { at: [stairAt(TURN_AT, 3.3)[0], LEVEL + UPPER.rise, stairAt(TURN_AT, 3.3)[1]], facing: Math.atan2(-UPPER.on[0], -UPPER.on[1]) },
    },
  },
  {
    id: 'loopEast',
    name: 'East loop',
    zone: 'loopEast',
    origin: [14, LEVEL, -20.6],
    budget: 9000,
    lights: 2,
    spawn: { at: [14, LEVEL, -25], facing: 0 },
    shapes: [...hallway(HALLS.loopEast), ...closets('loopEast')],
    blocks: [],
    anchors: {},
  },
  {
    id: 'south',
    name: 'South corridor',
    zone: 'south',
    origin: [0, LEVEL, -34.6],
    budget: 9000,
    lights: 2,
    spawn: { at: [0, LEVEL, -37], facing: 0 },
    shapes: [...hallway(HALLS.south, true), through(HALLS.south, 0.5), { kind: 'circle', at: [0, -34.6], r: 1.65, y: LEVEL }, ...hallway(HALLS.southSpur, true), ...closets('south')],
    blocks: [],
    anchors: { junction: { at: [0, LEVEL, -34.6], facing: 0 }, spurEnd: { at: [SPUR_END[0], LEVEL, SPUR_END[1]], facing: Math.atan2(HALLS.southSpur[1][0] - HALLS.southSpur[0][0], HALLS.southSpur[1][1] - HALLS.southSpur[0][1]) + Math.PI } },
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    zone: 'wardrobe',
    origin: [WARDROBE.at[0], LEVEL, WARDROBE.at[1]],
    budget: 31000,                                  // the wardrobe file's 27,500, the scarf, the hat and what the dress form holds
    lights: 3,
    spawn: { at: [-20.2, LEVEL, -20], facing: Math.PI / 2 },
    shapes: [
      { kind: 'ring', at: WARDROBE.at, r0: WARDROBE.stair[0], r1: WARDROBE.stair[1], a0: WARDROBE.a0, a1: WARDROBE.a0 + WARDROBE.turn, floor: spiralY },
      { kind: 'rect', at: [WARDROBE.at[0] + 2.65 * Math.sin(topOfStair - 0.12), WARDROBE.at[1] + 2.65 * Math.cos(topOfStair - 0.12)], half: [0.62, 1.0], turn: topOfStair - 0.12, y: WARDROBE.gallery },
      { kind: 'ring', at: WARDROBE.at, r0: 3.55, r1: WARDROBE.r - 0.5, y: WARDROBE.gallery },
      { kind: 'circle', at: WARDROBE.at, r: WARDROBE.r - 0.45, y: LEVEL, holes: [{ kind: 'ring', at: WARDROBE.at, r0: 0, r1: WARDROBE.stair[1] + 0.25, a0: WARDROBE.a0 + 0.3, a1: WARDROBE.a0 + WARDROBE.turn + 0.25 }] },
      { kind: 'rect', at: [WARDROBE.at[0] + WARDROBE.r - 0.2, WARDROBE.at[1]], half: [0.6, 0.85], y: LEVEL },
    ],
    blocks: [{ at: WARDROBE.at, r: WARDROBE.column + 0.25 }, { at: [-27.8, -17.6], r: 0.35, low: 2, high: 3 }, ...[-0.7, 0, 0.7].map((k) => ({ at: valetAt(k), r: 0.42, high: 1 }))],
    anchors: {
      door: { at: [WARDROBE.at[0] + WARDROBE.r, LEVEL, WARDROBE.at[1]], facing: Math.PI / 2 },
      stairFoot: { at: [WARDROBE.at[0] + 1.15 * Math.sin(WARDROBE.a0), LEVEL, WARDROBE.at[1] + 1.15 * Math.cos(WARDROBE.a0)], facing: 0 },
      gallery: { at: [WARDROBE.at[0], WARDROBE.gallery, WARDROBE.at[1] - 4.2], facing: Math.PI },
      scarf: { at: [WARDROBE.at[0] - 3.8, WARDROBE.gallery + 1.2, WARDROBE.at[1] + 2.4], facing: -Math.PI / 2 },
      form: { at: [WARDROBE.at[0] + 4.6 * Math.sin(Math.PI + 1.1), LEVEL + 1.15, WARDROBE.at[1] + 4.6 * Math.cos(Math.PI + 1.1)], facing: 1.1 },  // the dress form by the mirror
    },
  },
  {
    id: 'library',
    name: 'Library',
    zone: 'library',
    origin: [LIBRARY.at[0], LEVEL, LIBRARY.at[1]],
    budget: 30000,
    lights: 3,
    spawn: { at: [21.5, LEVEL, -20], facing: -Math.PI / 2 },
    shapes: [
      {
        kind: 'rect', at: LIBRARY.at, half: [LIBRARY.half[0] - KEEP, LIBRARY.half[1] - KEEP], y: LEVEL,
        // Cut away under the stair to its foot, and from beside its open side, whose string stands
        // 15 cm proud, out to the clearance.
        holes: [{ kind: 'rect', at: [(LIBRARY.at[0] - LIBRARY.half[0] + SHELFSTAIR.foot) / 2, LIBRARY.at[1] - LIBRARY.half[1]], half: [(SHELFSTAIR.foot - LIBRARY.at[0] + LIBRARY.half[0]) / 2, SHELFSTAIR.at[1] + SHELFSTAIR.half[1] + 0.15 + LIBRARY.clear - LIBRARY.at[1] + LIBRARY.half[1]] }],
      },
      shelfWay(),
      ...galleries(),
      // The ways in from the corridor and through to the pool, clear of their arches' jambs and,
      // at the eye, of their round heads.
      { kind: 'rect', at: [LIBRARY.at[0] - LIBRARY.half[0] + (KEEP - 0.4) / 2, -20], half: [(KEEP + 0.6) / 2, 0.6], y: LEVEL },
      { kind: 'rect', at: [LIBRARY.at[0], LIBRARY.at[1] - LIBRARY.half[1]], half: [1.0, 1.0], y: LEVEL },
    ],
    blocks: [
      // The stacks: their caps and end panels stand 6 to 8 cm proud, the plate and lamp on each
      // north end 21 cm.
      ...STACKS.map((stack) => ({ ...kept(stack, [0.06, 0.15]), at: [stack.at[0], stack.at[1] + 0.07] })),
      // The stair's newel post.
      { at: [SHELFSTAIR.foot - 0.04, SHELFSTAIR.at[1] + SHELFSTAIR.half[1] - 0.05], half: [0.05 + LIBRARY.clear, 0.05 + LIBRARY.clear], high: FLOOR },
      kept(TABLE, [0, 0.6]),                                                                    // the table with its chairs, pushed back from its sides
      { at: [33.55, -19.85], r: 0.65 + LIBRARY.clear, high: FLOOR },                            // the fireside armchairs (library.js fireside)
      { at: [33.55, -22.15], r: 0.65 + LIBRARY.clear, high: FLOOR },
      { at: [32.9, -21], r: 0.26 + LIBRARY.clear, high: FLOOR },                                // the side table between them
      { at: [35.125, -21], half: [0.375 + LIBRARY.clear, 0.95 + LIBRARY.clear], high: FLOOR },  // the fire's surround and mantel
      { at: [23.6, -19.1], half: [1.8 + LIBRARY.clear, 0.45 + LIBRARY.clear], high: FLOOR },    // the ladder, over the stretch it rolls, foot to rail
      // The reading stand in the gallery's far corner.
      { at: [34.8, -17.75], r: 0.25 + LIBRARY.clear, low: LIBRARY.deck - 0.5, high: LIBRARY.deck + 0.5 },
    ],
    anchors: {
      door: { at: [LIBRARY.at[0] - LIBRARY.half[0], LEVEL, -20], facing: -Math.PI / 2 },
      reading: { at: [29.5, LEVEL, -21], facing: 0 },
      journal: { at: [29.5, LEVEL + 0.85, -21], facing: 0 },
      toPool: { at: [LIBRARY.at[0], LEVEL, LIBRARY.at[1] - LIBRARY.half[1]], facing: 0 },
      gallery: { at: [LIBRARY.at[0] - LIBRARY.half[0] + (KEEP + LIBRARY.ledge - 0.06 - LIBRARY.clear) / 2, LIBRARY.deck, -26], facing: 0 },
      diary: { at: [34.8, LIBRARY.deck + 1.06, -17.75], facing: Math.atan2(34.8 - LIBRARY.at[0], -17.75 - LIBRARY.at[1]) },
    },
  },
  {
    id: 'pool',
    name: 'Swimming pool',
    zone: 'pool',
    origin: [POOL.at[0], LEVEL, POOL.at[1]],
    budget: 22000,
    lights: 3,
    spawn: { at: [POOL.at[0], LEVEL, -33], facing: 0 },
    shapes: [
      { kind: 'rect', at: POOL.at, half: [POOL.half[0] - 0.45, POOL.half[1] - 0.45], y: LEVEL, holes: [{ kind: 'rect', at: POOL.water.at, half: [POOL.water.half[0] + 0.3, POOL.water.half[1] + 0.3] }, MOUNT] },
      // From the shallow end the feet meet the treads as soon as they enter the stair.
      { ...poolSteps, floor: stepsY },
      { kind: 'rect', at: POOL.water.at, half: [POOL.water.half[0] - 0.25, POOL.water.half[1] - 0.25], floor: (x) => bathY(x), holes: [poolSteps] },
      { kind: 'rect', at: [(BOARD.back + BOARD.tip) / 2 + 0.025, POOL.water.at[1]], half: [(BOARD.back - BOARD.tip) / 2 - 0.075, BOARD.half], floor: (x) => BOARD.top - BOARD.bow * (BOARD.back - x) ** 2 },
      { ...MOUNT, y: LEVEL + 0.3 },                                 // the step up onto the board
    ],
    blocks: [
      { at: [33.9, -40], half: [1.15, BOARD.half - 0.01], high: LEVEL + 0.45 },  // under the springboard, at the deck
      ...pots(),                                                                 // the palms' pots, one in each corner
    ],
    anchors: {
      door: { at: [POOL.at[0], LEVEL, POOL.at[1] + POOL.half[1]], facing: 0 },
      water: { at: [POOL.water.at[0], LEVEL - 0.15, POOL.water.at[1]], facing: 0 },
      duck: { at: [POOL.water.at[0] + 1.6, LEVEL - 0.15, POOL.water.at[1] + 0.8], facing: 0 },
    },
  },
  {
    id: 'zero',
    name: 'Bedroom and zero room',
    zone: 'zero',
    origin: [ZERO.at[0], LEVEL, ZERO.at[1]],
    budget: 16000,
    lights: 2,
    spawn: { at: [0, LEVEL, -42], facing: 0 },
    shapes: [
      { kind: 'circle', at: ZERO.at, r: ZERO.r - 0.45, y: LEVEL, holes: [{ kind: 'circle', at: ZERO.at, r: ZERO.field }] },
      { kind: 'circle', at: ZERO.at, r: ZERO.field, floor: fieldY },
      { kind: 'rect', at: [0, ZERO.at[1] + ZERO.r - 0.1], half: [0.6, 0.85], y: LEVEL },
    ],
    blocks: [{ at: [-2.6, ZERO.at[1] - 1.2], half: [1.1, 0.8] }],  // the four-poster, its long side along x
    anchors: {
      door: { at: [0, LEVEL, ZERO.at[1] + ZERO.r], facing: 0 },
      bed: { at: [-2.6, LEVEL, ZERO.at[1] - 1.2], facing: -Math.PI / 2 },
      fobwatch: { at: [-1.7, LEVEL + 0.6, ZERO.at[1] - 2.6], facing: 0 },
    },
  },
];

// The small finds, each at a named anchor of an area: [find, area, anchor, the line it shows when
// pointed at]. eggs.js builds them from this list and the Journal of Impossible Things keeps a
// sketch of each one found.
export const FINDS = [
  ['tool', 'wardrobe', 'form', 'Long brown coat. Deep pockets'],
  ['psychic', 'console', 'paper', 'Psychic paper. It says what you need'],
  ['glasses', 'console', 'bench', '3D glasses. For seeing the Void stuff'],
  ['fobwatch', 'zero', 'fobwatch', 'Fob watch. Someone is hiding in it'],
  ['postcard', 'zero', 'fobwatch', 'Postcard from Barcelona. The planet'],
  ['scarf', 'wardrobe', 'scarf', 'A very long scarf. Mind your feet'],
  ['hat', 'wardrobe', 'scarf', 'A hat. Not a fez'],
  ['cricket', 'west', 'cricket', 'Cricket ball. Owzat?'],
  ['journal', 'library', 'journal', 'Journal of Impossible Things'],
  ['banana', 'library', 'journal', 'A banana. Always take one to a party'],
  ['duck', 'pool', 'duck', 'Rubber duck. Afloat since 1963'],
  ['writing', 'loopWest', 'stairTop', 'Old High Gallifreyan. Nobody reads it now'],
  ['diary', 'library', 'diary', 'A blue diary. Not yours to read'],
];

const TUBE = [2 * CORRIDOR.radius, CORRIDOR.axis + CORRIDOR.radius];  // a corridor's opening: as wide as its round wall, as tall as its crown
// Where two areas meet: the middle of the opening on its floor, how wide and tall it is, and
// `facing` from the first area into the second. A zone is drawn when the owner can see into it
// through a doorway from the zone they are in.
export const DOORWAYS = [
  { id: 'corridor', between: ['console', 'hall'], at: [0, PIT, -WALL], span: [2 * CORRIDOR.radius, CORRIDOR.axis + CORRIDOR.radius], facing: 0 },
  { id: 'well', between: ['console', 'under'], at: down((WELL.head + WELL.foot) / 2, (PIT + UNDER) / 2), span: [2.3, 3.0], facing: STAIR + Math.PI },
  { id: 'hall-west', between: ['hall', 'west'], at: [-1.6, LEVEL, -16.4], span: TUBE, facing: Math.PI / 2 },
  { id: 'hall-east', between: ['hall', 'east'], at: [1.6, LEVEL, -16.4], span: TUBE, facing: -Math.PI / 2 },
  { id: 'west-loop', between: ['west', 'loopWest'], at: [-14, LEVEL, -21], span: TUBE, facing: 0 },
  { id: 'east-loop', between: ['east', 'loopEast'], at: [14, LEVEL, -21], span: TUBE, facing: 0 },
  { id: 'loop-south-west', between: ['loopWest', 'south'], at: [-1.4, LEVEL, -33.8], span: TUBE, facing: -Math.PI / 2 },
  { id: 'loop-south-east', between: ['loopEast', 'south'], at: [1.4, LEVEL, -33.8], span: TUBE, facing: Math.PI / 2 },
  { id: 'bend-south', between: ['loopEast', 'south'], at: [HALLS.southSpur[0][0], LEVEL, HALLS.southSpur[0][1]], span: TUBE, facing: Math.atan2(HALLS.southSpur[0][0] - HALLS.southSpur[1][0], HALLS.southSpur[0][1] - HALLS.southSpur[1][1]) },
  { id: 'wardrobe', between: ['west', 'wardrobe'], at: [WARDROBE.at[0] + WARDROBE.r, LEVEL, WARDROBE.at[1]], span: [2.0, 2.6], facing: Math.PI / 2 },
  { id: 'library', between: ['east', 'library'], at: [LIBRARY.at[0] - LIBRARY.half[0], LEVEL, -20], span: [2.2, 2.8], facing: -Math.PI / 2 },
  { id: 'pool', between: ['library', 'pool'], at: [LIBRARY.at[0], LEVEL, LIBRARY.at[1] - LIBRARY.half[1]], span: [3.0, 3.0], facing: 0 },
  { id: 'grating', between: ['console', 'under'], at: [0, UNDER, 0], span: [2 * UNDER_R, 2.8], facing: 0 },
  { id: 'zero', between: ['south', 'zero'], at: [0, LEVEL, ZERO.at[1] + ZERO.r], span: [1.8, 2.6], facing: 0 },
];

// Each builder file and the most triangles it may add, all zones together. The check holds
// every file to its line and every zone to its area's budget, and no zone together with the
// zones next to it may hold more than `seen` (design.md, "Budgets").
export const BUDGET = {
  room: 36000,                                      // the shell: wall, finned roundels, the bay over the stair, dome, canopy, lamp band, cables, the mouth
  coral: 14000,                                     // the six coral struts and their limbs, crossing into the X and diamonds
  deck: 20000,                                      // the floors: platform, pit, walkway, stairs, gallery, rails, ladder, seat
  doors: 3000,
  sills: 200,
  entry: 2000,
  coatstand: 2000,
  console: 42000,
  eggs: 8000,
  corridors: 60000,
  wardrobe: 27500,
  library: 30000,
  pool: 22000,
  zero: 16000,
  under: 30000,
  seen: 165000,
};

// trueScale: the box is the TARDIS's true size; only its rooms are built smaller than it (world/holofacts.js).
export const PLAN = { climb: 0.45, eye: 1.7, areas: AREAS, doorways: DOORWAYS, threshold: THRESHOLD, porch: PORCH, budget: BUDGET, trueScale: 1 };
