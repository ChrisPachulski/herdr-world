// The TIE fighter's floor plan: the ship's measurements, where the owner stands outside, the
// doorway at the head of the boarding gantry, the two areas of the inside, and where every fitting
// of the hull and the cockpit goes. Every file in this folder reads its measurements from here and
// none changes them; tie.js puts the plan together. design.md beside this file says
// which frame of the films each number is read from.
//
// The hull is built at the TIE/ln's true size (Star Wars: Complete Vehicles: 7.2 m long, 6.7 m
// wide, 8.8 m high; for a TIE the length is the wing's run nose to tail and the height its top edge
// to its bottom edge), and the rooms are in the hull's own coordinates: scale 1, turn 0, so a point
// of the hull is the same point of the room. Metres, +z the nose, +y up, the deck at y = 0, +x port.
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward).
//
// Places on the ball are given as a polar angle `a` from the nose and a bearing `b` round it from
// straight up (b = PI / 2 toward -x, the pilot's right), as kit.js onBall has them.
//
// The way in is from above, through the round hatch on top of the ball (no frame shows a TIE/ln
// boarded; this is the direction already built). A gantry stands on the starboard quarter: a stair
// up its side to a platform level with the hatch, and on the platform a fixed boarding tube (the
// housing) whose telescoping arm runs out over the ball. The doorway is the sliding door at the
// housing's after end; inside are the two areas, the tube (housing and arm) and the cockpit (the
// ball), joined by a ladder down through the hatch.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

///////////////
// The hull
///////////////

export const CY = 4.52;                             // height of the ball's centre and of the wing hubs
export const R = 1.27;                              // the ball's outer radius: 2.54 m across, the wing 3.5 of its diameters tall (02, 04)
export const RI = 1.20;                             // the cockpit's inner radius, to the corners of its faceted lining
export const WX = 3.25;                             // each wing's middle plane, either side
export const HZ = 3.60;                             // half the wing's run, nose to tail, at its two side points (7.2 m)
export const RV = 4.40;                             // hub to the wing's flat top or bottom edge (8.8 m)
export const TOP = 2.40;                            // half the top and bottom edges' run: two thirds of the wing's (11)
export const PANEL = 0.10;                          // the solar panels' thickness

// The wing's outline seen from the side, as [z, y] about its hub, going round: a flat top edge and
// a flat bottom edge, the fore and aft sides each bent out to a shallow point at mid-height (11, 01).
export const HEX = [[-TOP, RV], [TOP, RV], [HZ, 0], [TOP, -RV], [-TOP, -RV], [-HZ, 0]];

// The wing's frame (11, 09, 01): the rim round its edge and the six spars from the hub, one
// horizontal to each side point and four diagonals to the corners of the top and bottom edges.
// Widths are in the wing's plane, depths across it (x); the frame stands proud of both faces.
// The hub is a raised six-sided boss with its corners fore and aft and on the spars' lines,
// layered on both faces. Outside, nothing of a wing stands past x = WX + OUTER (the canon width).
export const FRAME = {
  rim: 0.27,                                        // the rim's width, its outer edge on the panel's
  rimDeep: 0.22,                                    // its depth across the wing
  spar: 0.36,                                       // a spar's width (about 4 percent of the wing's height)
  sparDeep: 0.16,                                   // its depth
  hub: 0.90,                                        // the boss's corner radius: 1.8 m across
  hubInner: 0.62,                                   // the raised second layer
  boss: 0.36,                                       // the round boss at its middle
};
export const OUTER = 0.16;                          // the furthest anything stands outside a wing's middle plane

// The round forward viewport (02, 04, 26, 27): its opening on the ball, the raised collar round it,
// the central octagon (circumradius) and the struts from the octagon's corners to the round frame.
// From inside a flat side of the octagon is on top (26); outside it is the same window, so the same.
export const WINDOW = {
  r: 0.85,                                          // the opening on the ball
  plane: Math.sqrt(R * R - 0.85 * 0.85),            // z of the opening's plane, 0.94
  collar: 0.97,                                     // the raised collar's outer radius (04, 10)
  octagon: 0.46,                                    // the central pane's circumradius: across its flats half the window (04)
  strut: 0.05,                                      // a strut's and an octagon bar's width (26: 6 percent of the octagon)
  outside: Math.PI / 8,                             // a flat side of the octagon on top, seen from outside
  inside: Math.PI / 8,                              // and seen from the seat
};

// The two laser cannons: no barrel is readable in any frame (02, 04, 05); two small muzzles are set
// into the ball's lower rim just under the viewport's collar, low left and low right of the octagon
// as seen from the seat (28), and the bolts leave them twin and parallel (20).
export const MUZZLES = [-1, 1].map((side) => {
  const a = 0.92;
  const b = Math.PI + side * 0.45;
  return [-R * Math.sin(a) * Math.sin(b), CY + R * Math.sin(a) * Math.cos(b), R * Math.cos(a)];
});
export const MUZZLE = { r: 0.05, collar: 0.085 };    // a muzzle's bore and the collar round it

// The crown (16): the hatch lid nearly flush, a ring of dark slots round it, and a small raised
// panel of ribs on the upper flank either side, toward the after quarter.
export const CROWN = {
  slots: 12,                                        // how many slots in the ring
  from: 0.56,                                       // the ring's top and foot, as angles down from straight up
  to: 0.74,
  wide: 0.06,                                       // a slot's width
  // The rib panel: its middle (a, b), its width and height, and how many ribs.
  ribs: { a: 2.05, b: 0.95, w: 0.34, h: 0.24, count: 5 },
};

// The after face (16): a raised round boss with a six-sided dark opening at its middle, nearly half
// its width, and two small red lamps low on the ball under the boss's line. No engine glow is seen
// from behind in any frame: the lamps are what glows, faintly, in flight.
export const STERN = {
  boss: 0.51,                                       // the boss's radius
  rise: 0.08,                                       // how far it stands off the ball
  opening: 0.23,                                    // the six-sided opening's corner radius
  lamps: [-1, 1].map((side) => [side * 0.42, CY - 0.72, -Math.sqrt(R * R - 0.42 * 0.42 - 0.72 * 0.72)]),
  lamp: 0.035,                                      // a lamp's radius
};

// The pylons (02, 07, 16): flat-plated wedges, deep where they leave the ball and tapering hard to
// the wing, low stepped plates on each near the ball and a short round cuff at the wing end.
export const PYLON = {
  root: [1.50, 0.80],                               // [tall, deep] where it leaves the ball: 60 percent of the ball's height
  tip: [0.34, 0.32],                                // the narrow neck where it meets the cuff
  from: 0.98,                                       // x where it leaves the ball's surface (inside the skin)
  to: 2.71,                                        // x where the full-width cuff begins
  block: { at: 1.58, size: [0.52, 0.12, 0.56] },    // the stepped plates near the ball: their middle's x and the lower one's [x, y, z] size
  cuff: { r: 0.325, long: 0.20 },                   // the cuff's flat, between its bevels
  shoe: { at: 3.09, size: [0.24, 0.76, 0.70] },    // the larger fitting next to the wing
};

// The top hatch: the hole in the ball, the lid over it and its hinge along the forward edge, and
// `open`, the lid's turn about x when open, up and a little forward. LIP is the height of the rim
// the lid shuts on, on the ball's own curve (published plans and 03-gap).
export const HATCH = { hole: 0.45, lid: 0.48, hinge: 0.48, open: 1.75 };
export const LIP = CY + Math.sqrt(R * R - 0.25);   // on the ball's curve at the collar's 0.5 m, 5.69
export const FLOOR = CY - 1.10;                     // the cockpit's floor plate, 3.42

///////////////
// The gantry
///////////////

export const DECK = LIP + 0.06;                     // the platform, the housing and the arm floor, 5.75
export const STAIR = {
  z0: -5.45,                                        // the stair's band, aft edge
  z1: -4.45,                                        // and forward edge
  foot: -8.85,                                      // x of its foot, on the deck
  head: -0.85,                                      // x of its head, at the platform
  risers: 28,
  skirt: 0.55,                                      // how far the solid side panels hang under the treads
};
STAIR.rise = DECK / STAIR.risers;                        // 0.20
STAIR.tread = (STAIR.head - STAIR.foot) / STAIR.risers;  // 0.286
// The tread's height at x along the stair.
export const stairY = (x) => Math.min(DECK, Math.max(0, Math.floor((x - STAIR.foot) / STAIR.tread + 1e-9) * STAIR.rise));

export const PLATFORM = { x: 0.85, z0: -5.65, z1: -4.00 };
export const HOUSING = { z0: -4.00, z1: -1.70, outer: [1.4, 2.5], inner: [1.1, 2.2] };  // [wide, tall], floor at DECK
// The arm telescopes out of the housing: `out` is where its after and forward ends are when run
// out over the hatch, `back` how far it slides aft to nest in the housing. A slit viewport runs
// along each of its sides at eye height, from z0 to z1 when run out. Inside, the slits are dark
// glass, not windows (userData.outside): a live window draws the whole hangar again every frame,
// and in the tube that cost most of the frame rate (measured 2026-11-18 in the rig, same pose:
// 13 to 121 fps with the slits as windows, 170 to 288 without, the Falcon's corridor 140 to 191);
// and with the hull left out of what windows show they would never show the wing beside them.
export const ARM = { long: 2.3, outer: [1.08, 2.18], inner: [1.0, 2.1], out: [-1.60, 0.70], back: 2.25, slit: { y: DECK + 1.55, high: 0.16, z0: -1.30, z1: 0.30 } };
// The door across the housing's after end. It slides down through a slot in the floor into the
// sill box under the platform's forward edge, out of the way of the gantry's roofline. The slot
// runs from z to z + slot.
export const DOOR = { z: -4.00, wide: 1.0, high: 2.05, travel: -2.1, slot: 0.10 };
// What holds the gantry up: two solid
// panelled piers under the platform's sides, open between them so the ball's after face is seen
// from astern, and a pair of braces from them under the housing's forward run. A pier is [x, z]
// of its middle and its half sizes.
export const PIERS = [-1, 1].map((side) => ({ at: [side * (PLATFORM.x - 0.14), (PLATFORM.z0 + PLATFORM.z1) / 2], half: [0.09, (PLATFORM.z1 - PLATFORM.z0) / 2 - 0.05] }));
export const BRACES = { x: 0.55, foot: [DECK - 2.2, PLATFORM.z1], head: -2.0 };
// The gantry's footprint on the deck, for the walks: the piers' corners.
export const LEGS = PIERS.flatMap(({ at: [x, z], half: [, hz] }) => [[x, z - hz], [x, z + hz]]);
// The cradles the wings stand in, one under each wing's flat bottom edge: ground equipment, left
// on the berth (no TIE/ln is seen landed in any frame, and it has no legs).
export const CRADLE = { high: CY - RV, wide: 0.42, long: 2 * TOP + 0.4 };

// Run out the arm and seat its seal before uncovering the doorway. The same timing in reverse
// shuts the door and clears the hatch lid before lifting the seal and retracting the arm.
export const TIMING = {
  arm: [0.0, 0.31],
  seal: [0.31, 0.41],
  door: [0.41, 0.58],
  lid: [0.41, 0.85],
};

///////////////
// The inside
///////////////

// The seat at the helm: the eye 1.20 m over the floor plate and 1.22 m behind the window's plane,
// level with the octagon's middle, looking out through it a little down.
export const HELM = { eye: [0, CY + 0.10, -0.28], look: [0, CY - 0.55, 20] };
// Where the ladders set the owner down, and the head of the ladder over the middle of the hatch,
// where each climb goes straight up or down (to.from).
export const LANDING = {
  floor: [0, FLOOR, 0.05],                          // the cockpit's floor plate, facing the window
  arm: [0, DECK, -1.30],                            // in the arm, facing aft, near enough the door to open it
  top: [0, DECK, -0.02],                            // the ladder's head, over the hatch's middle
  foot: [0, FLOOR, 0.0],                            // its foot
};
export const LADDER_APPROACH = -2.15;               // open the interior lid on the approach from the housing
// The pilot's seat. The ball is too low to stand in, so the climb down the ladder ends in it, and
// getting up from it on the berth is the climb back up to the arm.
export const CLIMB_UP = { at: LANDING.arm, from: LANDING.top, facing: 0, seconds: 3.5, how: 'climb' };
export const PILOT = { eye: HELM.eye, look: HELM.look, helm: true, stand: [0, FLOOR, 0.1], up: CLIMB_UP };
// The status display on the pilot's right, low in the forward view, which the room's monitor is.
export const STATUS = [-0.56, CY - 0.30, 0.30];

// The cockpit's lining (21-25): flat triangular plates between heavy frames, close round the
// pilot. Rings of eight corners on the sphere of radius RI at the polar angles `rings`, each ring
// turned half a step (PI / 8) from the one before, so each band between two rings is sixteen
// triangles, their middles at every PI / 8 of bearing. The first ring's corners are on the strut
// lines of the window (WINDOW.inside); the last is the rear hatch's rim. kit.js facets() builds the
// plates, and facetAt(a, b) finds the plate a fitting goes on.
export const LINING = {
  round: 8,
  rings: [0.80, 1.28, 1.78, 2.26, Math.PI - Math.asin(0.46 / RI)],
  frame: 0.05,                                      // the frames' width along the plates' edges
  stand: 0.035,                                     // how far the frames stand off the plates
};
// The seat (seat and controls are not readable in any frame): low-backed so the rear hatch reads
// behind the pilot's head (24). The cushion's top, its middle, its width, the back's top.
export const SEAT = { top: FLOOR + 0.44, z: -0.42, wide: 0.48, back: CY - 0.18 };
// The rear hatch on the after wall (24): its middle, its opening and the rim of segmented bolted
// plates round it out to the lining's last ring.
export const REAR = { at: [0, CY, -RI * Math.cos(Math.asin(0.46 / RI))], r: 0.34, rim: 0.12 };
// Fittings on the lining, each on the plate whose middle is at (a, b); no two share a plate.
//   GLYPHS     black triangular panels low on both walls, lit with red glyphs (21-25); each is its
//              plate, inset, `seed` picking its glyphs (bars, crosses, L shapes)
//   CANISTERS  the clusters of red glass cylinders with chrome caps in the two upper corners (21-23),
//              with the coiled conduits that run down the walls from them to `to`
//   PANES      the four tall dark panes in heavy frames in a ring round the pilot's head (23): dark
//              glass with stars painted in, not windows (which wall they are on is not certain)
//   LAMPS      the round lamps either side of the rear hatch, red on the pilot's right (-x) and
//              pale yellow on the left (24)
//   GAUGES     the round gauge high on each side (21, 23), and the row of chrome studs by it
//   AMBER      Rogue One's column of amber lamps at the right edge of the forward view (29)
//   STALK      the thin upright stalk with a small box and a red lamp at the bottom middle of the
//              view through the octagon (26-28): the targeting computer, raised; its box's size
const STEP = Math.PI / 8;
export const GLYPHS = [
  { a: 1.53, b: 5 * STEP, seed: 1 }, { a: 2.02, b: 5 * STEP, seed: 2 }, { a: 1.53, b: 6 * STEP, seed: 3 },
  { a: 1.53, b: -5 * STEP, seed: 4 }, { a: 2.02, b: -5 * STEP, seed: 5 }, { a: 1.53, b: -6 * STEP, seed: 6 },
];
export const CANISTERS = [-1, 1].map((side) => ({ a: 2.02, b: side * 2 * STEP, count: 5, r: 0.032, long: 0.24 }));
export const PANES = [{ a: 2.48, b: STEP }, { a: 2.48, b: -STEP }, { a: 2.48, b: 3 * STEP }, { a: 2.48, b: -3 * STEP }];
export const LAMPS = [{ a: 2.48, b: 4 * STEP, color: '#FF2A1C' }, { a: 2.48, b: -4 * STEP, color: '#FFF0A8' }];
export const GAUGES = [-1, 1].map((side) => ({ a: 2.02, b: side * 3 * STEP, r: 0.06, studs: { a: 2.02, b: side * 4 * STEP, count: 4 } }));
export const AMBER = { a: 1.04, b: 4 * STEP, count: 6, pitch: 0.045 };
export const STALK = { box: [0.07, 0.11, 0.06], stalk: 0.012, lamp: 0.012 };

// The cockpit's light (21, 22, 23): dark, the walls neutral near-black and cold grey-blue under a
// faint cool fill that reaches the window; red only near the glyph panels and canisters, from two
// weak practicals low on the walls.
export const LIGHT = {
  fill: { color: '#B6C9E3', power: 2.05, reach: 2.8, decay: 1.55, at: [-0.27, CY + 0.77, -0.12] },
  practical: { colors: ['#FF2A20', '#FF9C54'], power: 0.80, reach: 1.26, decay: 1.5, at: [[-0.60, CY - 0.06, -0.67], [0.64, CY - 0.29, -0.59]] },
  air: { sky: '#5C6676', ground: '#15171B', power: 0.34 },
};

// The doorway at the head of the gantry, outside and in, and how the room lines up with the hull.
// It faces aft (out, a bearing) onto the platform. `hollow` is the tube behind it.
export const THRESHOLD = {
  ship: [0, DECK, DOOR.z],
  room: [0, DECK, DOOR.z],
  out: Math.PI,
  turn: 0,
  scale: 1,
  half: DOOR.wide / 2,
  high: DOOR.high,
  hollow: { wide: HOUSING.inner[0], high: HOUSING.inner[1], deep: ARM.out[1] - DOOR.z + 0.05 },
};

// The two areas. The tube: the housing, with a strip past the doorway that is floor only while
// the door is open (it is what the feet stand on as they cross), and the arm, with the hatch cut
// out of it. The cockpit: the floor plate in the ball. The hatchway is a doorway only so that each
// is drawn when looked at from the other.
export const TUBE = {
  id: 'tube',
  name: 'Boarding tube',
  zone: 'tube',
  origin: [0, DECK, -2.0],
  budget: 35000,
  lights: 2,
  spawn: { at: [0, DECK, -3.30], facing: Math.PI },
  shapes: [
    { kind: 'rect', at: [0, -2.70], half: [0.30, 1.00], y: DECK },
    { kind: 'rect', at: [0, -3.95], half: [0.30, 0.25], y: DECK, door: true },
    { kind: 'rect', at: [0, -0.59], half: [0.30, 1.11], y: DECK, holes: [{ kind: 'circle', at: [0, 0], r: 0.5 }] },
  ],
  anchors: {
    door: { at: [0, DECK, -3.70], facing: 0 },
    hatch: { at: [0, DECK, -0.70], facing: Math.PI },
  },
};
// The floor plate runs on aft under the pilot's seat (cockpit.js lays the deck out to the ball's
// lining), and the seated eye is over that part of it. The feet never stand there: the seat blocks
// it, all but a gap round the eye, its blocks reaching 1 cm past that floor on every side, and
// stop 1 cm short of the plate the feet do stand on. `seat: true` marks a floor that is sat over,
// not walked.
const UNDER_SEAT = { x: 0.24, z: [-0.40, -0.13], gap: 0.06, inset: 0.01 };
const strip = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2] });
const [EX, , EZ] = HELM.eye;
export const COCKPIT = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cockpit',
  origin: [0, CY, 0],
  budget: 65000,
  lights: 3,
  spawn: { at: LANDING.floor, facing: Math.PI },
  shapes: [
    { kind: 'rect', at: [0, 0.02], half: [0.24, 0.14], y: FLOOR },
    { ...strip(-UNDER_SEAT.x + UNDER_SEAT.inset, UNDER_SEAT.x - UNDER_SEAT.inset, UNDER_SEAT.z[0] + UNDER_SEAT.inset, UNDER_SEAT.z[1] - UNDER_SEAT.inset), y: FLOOR, seat: true },
  ],
  blocks: [
    strip(-UNDER_SEAT.x, UNDER_SEAT.x, UNDER_SEAT.z[0], EZ - UNDER_SEAT.gap),
    strip(-UNDER_SEAT.x, UNDER_SEAT.x, EZ + UNDER_SEAT.gap, UNDER_SEAT.z[1]),
    strip(-UNDER_SEAT.x, EX - UNDER_SEAT.gap, EZ - UNDER_SEAT.gap, EZ + UNDER_SEAT.gap),
    strip(EX + UNDER_SEAT.gap, UNDER_SEAT.x, EZ - UNDER_SEAT.gap, EZ + UNDER_SEAT.gap),
  ],
  anchors: {
    seat: { at: [0, FLOOR, 0.1], facing: Math.PI },
  },
};
export const HATCHWAY = { id: 'hatchway', between: ['tube', 'cockpit'], at: [0, LIP - 0.6, 0], span: [0.9, 1.4], facing: Math.PI };

// Outside, in the hull's coordinates. The deck; the stair's treads on its band and the platform at
// its head, so the stair's sides and the platform's edges are walls by the step rule; past the
// door, the housing's floor while the door is open. The lower part of each wing with its cradle,
// the gantry's piers and the newels at the stair's foot are blocks. Boarding brings the
// owner to stand on the starboard quarter astern, 4 m aft of the door's plane, where the line to
// the ball passes clear of the starboard wing and under the stair: the ball between its two wings
// and its after face, the stair rising to the right toward the arm. The stair's foot is 5 m off.
// The parapets stand on the platform's edges and the housing's after wall closes the doorway's
// sides, so the feet keep 0.2 m in from the edges and 0.15 m from that wall; the stair's head is
// the one opening, on the starboard side, and the doorway is as wide as the tube.
const EDGE = 0.2;
const DOORX = 0.30;                                 // the doorway's half width for the feet
const onPlatform = (x, z) => {
  const gap = z >= STAIR.z0 && z <= STAIR.z1;
  const aft = Math.abs(x) <= DOORX ? PLATFORM.z1 : PLATFORM.z1 - 0.15;
  return x <= PLATFORM.x - EDGE && x >= (gap ? -PLATFORM.x : -PLATFORM.x + EDGE) && z >= PLATFORM.z0 + EDGE && z <= aft;
};
const onStair = (x, z) => z >= STAIR.z0 + 0.15 && z <= STAIR.z1 - 0.15 && x >= STAIR.foot && x < STAIR.head;
export const STRINGER = 1.0;                               // the stringers start this far up the stair: its first treads are bare
const UNDER = (1.8 + STAIR.skirt) / (DECK / (STAIR.head - STAIR.foot));
export const PORCH = {
  stand: [-5.3, 1.7, -8.0],
  look: [0, 4.4, 0],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= DOORX && z > PLATFORM.z1 && z <= PLATFORM.z1 + 0.6) return open >= 0.6 ? DECK : null;
    if (onPlatform(x, z)) return DECK;
    if (onStair(x, z)) return stairY(x);
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [WX, 0], half: [0.4, 2.9], high: 1 },
    { kind: 'rect', at: [-WX, 0], half: [0.4, 2.9], high: 1 },
    ...PIERS.map(({ at, half }) => ({ kind: 'rect', at, half, high: 1 })),
    ...[STAIR.z0, STAIR.z1].map((z) => ({ at: [STAIR.foot, z], r: 0.1, high: 1 })),  // the newel posts at the stair's foot
    // the stringers, from the foot to where their lower edge is over a head: the feet keep 0.15 m
    // inside them (see onStair) and 0.3 m off their outer faces
    { kind: 'rect', at: [STAIR.foot + (STRINGER + UNDER) / 2 - 0.15, STAIR.z0 - 0.11], half: [(UNDER - STRINGER) / 2 + 0.15, 0.26], high: 1 },
    { kind: 'rect', at: [STAIR.foot + (STRINGER + UNDER) / 2 - 0.15, STAIR.z1 + 0.11], half: [(UNDER - STRINGER) / 2 + 0.15, 0.26], high: 1 },
  ],
  via: [[-10.5, 1.7, 6.0], [-11.0, 1.7, -3.0], [-9.0, 1.7, -8.4]],
  away: 18,
  hint: 'Climb the gantry to the hatch, or press F to run out the boarding arm',
};

// Each file of the inside and the most triangles it may add, all zones together; and the most any
// zone with the zones through its doorways may hold. HULL holds what is built outside, under the
// contract's 12,000: the hull itself (hull.js) and the gantry and cradles (gantry.js).
export const BUDGET = {
  boarding: 35000,                                  // the tube: housing, arm, the ladder's head
  cockpit: 39000,                                   // the ball's shell: lining, window, seat, hatches, console, stalk, the gun game
  fittings: 26000,                                  // on the lining: glyph panels, canisters, conduits, panes, gauges, lamps
  entry: 1500,                                      // what is built round the hull outside while boarding
  seen: 101000,
};
export const HULL = { hull: 9200, gantry: 2600 };

// Ownership of the walkable areas and their joins. The threshold above links the porch to tube.
export const AREAS = { boarding: [TUBE], cockpit: [COCKPIT] };
export const DOORWAYS = { cockpit: [HATCHWAY] };
export const PLAN = { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET };
