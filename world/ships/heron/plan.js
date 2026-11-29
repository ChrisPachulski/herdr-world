// The Heron's floor plan and its measure: the hull's sections, fins, engine, glazing and lift in
// hull metres; how the rooms line up with the hull; every area, doorway, block, seat, ladder and
// fitting of the inside; and what the ship is doing in flight, for every part that shows it. Every
// file in this folder reads its measurements from here. The areas and doorways are written here,
// each under the file that builds it (AREAS.lift, DOORWAYS.lift, ...); that file hands them on as
// its own AREAS and DOORWAYS, and heron.js puts them together. design.md beside the worktree is
// the source of record these numbers were taken from.
//
// The hull's coordinates: metres, the hangar deck at y = 0, the ship standing on its tail with its
// nose toward +y, the canopy on the +z face, the crew hatch and the lift on the -x face.
//
// The room's coordinates are the hull's grown by GROW about the origin (toRoom, toShip): the rooms
// are built at true size, for an eye 1.7 m over their floors, and the hull a little under it, for
// the hangar's eye of 2.3 m. So the ship's axis is x = 0, z = 0 in both, and a room height is its
// hull height times GROW.
//
// A facing is a yaw: 0 looks toward -z (aft), PI toward +z (out of the canopy), -PI / 2 toward +x
// (from the hatch into the ship), PI / 2 toward -x (out of the hatch).
import { hullMap } from '../../floorplan.js';

export const GROW = 1.35;                           // room metres to one hull metre: 2.3 / 1.7, the hangar's eye over the room's
export const EYE = 1.7;                             // the owner's eye over the floor
export const CLIMB = 0.45;                          // the highest step the feet take

const PI = Math.PI;
const round = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)));

///////////////
// The hull, in hull metres
///////////////

// The body's half width at each station up its height, a square with its four corners chamfered
// (CHAMFER of the half width cut from each corner along both faces). From the base plate up: the
// thrust section, which flares out a little to the base; the tank section, bare metal; the crew
// section, the three decks inside it; and the nose cone, a faceted ogive from the crew section's
// shoulder to a small flat tip under the spike, the DC-XA's short nose cone (03) and not a flat roof.
export const PROFILE = [[1.55, 2.05], [4.0, 1.9], [9.3, 1.8], [15.8, 1.6], [16.35, 1.42], [16.95, 1.12], [17.55, 0.8], [18.1, 0.5], [18.5, 0.28], [18.65, 0.2]];
export const CHAMFER = 0.3;
export const SECTIONS = { thrust: [1.55, 4.0], tank: [4.0, 9.3], crew: [9.3, 15.8], nose: [15.8, 18.65] };
export const BAND = 0.08;                           // the height of the ring band at each break between sections
export function halfAt(y) {
  const last = PROFILE.length - 1;
  if (y <= PROFILE[0][0]) return PROFILE[0][1];
  if (y >= PROFILE[last][0]) return PROFILE[last][1];
  let i = 0;
  while (y > PROFILE[i + 1][0]) i += 1;
  const [y0, h0] = PROFILE[i];
  const [y1, h1] = PROFILE[i + 1];
  return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
}
// How far out the body's surface stands at height y on bearing a (atan2(x, z)): the face, or the
// chamfer across a corner.
export function reachAt(y, a) {
  const h = halfAt(y);
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const face = h / Math.max(c, s);
  const corner = (h * (2 - CHAMFER)) / (c + s);
  return Math.min(face, corner);
}

// The three fins, which are the legs, at bearings 180 and plus and minus 60 degrees. In each fin's
// own plane, r out from the axis and y up: its root along the body, its tip, the oleo strut down
// from the tip to the dish pad on the deck, and how far the strut strokes as the ship's weight comes
// on it. The fin is thick at the root and thin at the tip (an aerofoil), with a rudder line aft.
export const FINS = {
  bearings: [PI, PI / 3, -PI / 3],
  root: { r: 1.95, y: [1.4, 7.6] },
  tip: { r: 4.35, y: [0.95, 2.6] },
  thick: [0.36, 0.12],
  strut: { r: 4.5, top: 1.0 },
  pad: { r: 4.6, size: 0.5, y: 0 },
  stroke: 0.07,
  registry: ['HN-7 A', 'HN-7 B', 'HN-7 C'],
};

// The engine under the base plate: one main bell with its throat and its exit 0.75 m off the deck,
// gimballed; three small vernier nozzles between the fins; four four-nozzle thruster quads on the
// corners of the nose cap's shoulder, over the dark band and clear of every window head (the
// quarter-lights' glass tops out at 15.3), and a pair of nozzles at each fin's root. The blast plate lies on the
// deck under the bell.
export const ENGINE = {
  base: 1.55,
  bell: { throat: 1.5, exit: 0.75, r: [0.3, 0.78] },
  verniers: { bearings: [0, (2 * PI) / 3, (-2 * PI) / 3], r: 1.25, exit: 1.2, size: 0.17 },
  blast: { r: 1.7, y: 0.03 },
};
export const RCS = {
  quads: { y: 15.98, bearings: [PI / 4, (3 * PI) / 4, -PI / 4, (-3 * PI) / 4] },
  roots: { y: 2.3 },
};

// The nose: the antenna spike and its lamp, the small dish on its boom off the shoulder, two whips,
// and the landing radar housing on the +z face under the canopy, between the chin windows over it
// and the mid deck's portholes under it.
export const NOSE = {
  spike: { y: [18.65, 19.1], lamp: 19.15 },
  dish: { bearing: (3 * PI) / 4, y: 16.2, r: 0.32, boom: 0.8 },
  whips: { bearings: [-PI / 2 + 0.3, PI / 2], y: 16.6, long: 0.9 },
  radar: { y: 13.4, wide: 0.7 },
};

// The docking port on the +x face, opposite the crew hatch, at the mid deck: a ring with a target
// over it. From inside it is the round hatch in the mid deck's +x wall.
export const DOCK = { y: 12.6, r: 0.5, ring: 0.62 };

// Fold-flat radiator panels on the tank section's -z and +x faces, opened in orbit.
export const RADIATORS = { faces: [PI, PI / 2], y: [5.0, 8.4], wide: 1.6, open: 0.9 };

// The landing lights: two under the canopy aimed down and ahead at the deck, one on each fin root.
export const LIGHTS = { canopy: { y: 12.6, x: 0.95 }, fins: { r: 2.3, y: 2.9 } };

// Markings, all this ship's own: the name in block letters on two faces, the registry on each fin.
export const MARKS = { name: 'HERON', registry: 'HN-7', faces: [0, -PI / 2] };

///////////////
// Heights and decks, in the room
///////////////

// Each deck's floor and ceiling, the half width of its walls (an octagon, the hull's section) and
// the chamfer cut from its corners; and the lift cage's floor at the deck. The decks lie in the
// crew section: the equipment bay at the bottom, the mid deck at the crew hatch, the flight deck at
// the canopy. A ladder through a hatch in each floor joins them, in one column aft.
export const DECKS = { cage: 0.162, bay: 12.89, mid: 15.73, flight: 18.56 };
export const CEILING = { bay: 15.39, mid: 18.23, flight: 21.13 };
export const HALF = { bay: 2.2, mid: 2.12, flight: 2.04 };
export const CORNER = 0.62;                         // the chamfer cut from a deck's corners, along both walls
export const SLAB = 0.33;                           // a deck's floor slab, under its floor
export const EDGE = 0.1;                            // how far in from the walls a deck's floor is drawn
export const WALKED = 0.27;                         // how far in from the walls the feet may go: the eye stays clear of the lining by more than the near plane
export const PAD = 0.17;                            // how far a block stands off the prop it keeps the feet from, for the same reason

///////////////
// The way aboard, in hull metres
///////////////

// The crew hatch on the -x face, its sill level with the mid deck's floor; the door hinged on its
// sill drops outward to lie level as the gangway.
export const SILL = round(DECKS.mid / GROW);
export const FACE = round(halfAt(SILL));            // the -x face's distance from the axis at the sill
export const HATCH = { wide: 0.9, high: 1.6, corner: 0.15, thick: 0.12 };
export const GANGWAY = { x0: -FACE, x1: round(-FACE - HATCH.high) };

// The lift cage: hung on four falls from a spreader beam under two booms, its floor on the deck at
// the foot, its gate on the outboard (-x) end and open toward the hull, which the gangway reaches.
// Stowed, it folds flat into the recess under the hatch.
export const CAGE = { x0: -4.95, x1: -3.25, z: 0.7, floor: 0.12, high: 2.15, mesh: 1.05 };
export const GATE = { half: 0.5, high: 1.95 };
export const BOOM = { y: 13.95, z: 0.62, reach: round(FACE - (CAGE.x0 + CAGE.x1) / 2) };
export const RECESS = { y: [9.35, 11.5], z: 0.75, deep: 0.3 };
export const SHEAVE = round(BOOM.y - 0.12);         // the falls leave the spreader beam's sheaves here

// The way back down if the lift fails: recessed rungs up the edge of the -60 degree fin and up the
// -x face to beside the hatch, with grab rails each side of it.
export const RUNGS = { fin: -PI / 3, pitch: 0.3 };

///////////////
// How the rooms line up with the hull
///////////////

// The doorway is the cage's gate, on its -x end on the deck. `half` and `high` are its opening in
// hull metres; `hollow` the space behind it that shows the cage from outside. `storey`: the cage's
// floor at the top of its ride and the gangway lie over the gate's footprint, and are not the way
// out.
export const THRESHOLD = {
  ship: [CAGE.x0, CAGE.floor, 0],
  room: [round(CAGE.x0 * GROW), round(CAGE.floor * GROW), 0],
  out: -PI / 2,
  turn: 0,
  scale: GROW,
  half: GATE.half,
  high: GATE.high,
  hollow: { wide: 1.4, high: 2.1, deep: 1.7 },
  storey: true,
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;
const R = (v) => round(v * GROW);

///////////////
// Where each part of the inside goes, in the room
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
const F = DECKS.flight;
const M = DECKS.mid;
const B = DECKS.bay;
export const LAYOUT = {
  // The ladder well: one column aft through the mid deck's and the flight deck's floors, its rungs on
  // the aft (-z) face; a climb sets off from `foot` under the hatch and steps out at `head` past its
  // +z edge, facing forward.
  well: { x: [0.6, 1.4], z: [-1.85, -0.95] },
  ladder: { x: 1.0, rungs: -1.8, rails: [0.7, 1.3], foot: -1.4, head: -0.65 },

  // lift.js: the cage in the room (its floor at the deck and at the hatch), its gate, the call box on
  // its inboard +z post, the gangway, the crew hatch and the airlock inside it.
  cage: { x: [R(CAGE.x0), R(CAGE.x1)], z: R(CAGE.z), mid: R((CAGE.x0 + CAGE.x1) / 2), gate: R(CAGE.x0), high: R(CAGE.high) },
  callBox: [R(CAGE.x1) - 0.14, 1.25, R(CAGE.z) - 0.1],
  gangway: { x: [R(GANGWAY.x1), R(GANGWAY.x0)], half: R(HATCH.wide / 2) - 0.08 },
  hatch: { x: R(-FACE), wide: R(HATCH.wide), high: R(HATCH.high), port: 1.5 },
  airlock: { x: [-HALF.mid, -0.86], wall: [-0.86, -0.74] },
  inner: { x: -0.8, wide: 1.0, high: 2.0 },             // the inner hatch, in the wall between the airlock and the mid deck
  suits: [[-1.62, 1.45], [-1.62, -1.45]],                 // the two suit stands, [x, z], backs to the hull at the airlock's ends
  keypad: [-0.9, M + 1.4, 0.95],                          // the airlock's display and keypad, on the inner wall
  shaft: { x: [R(CAGE.x0) - 0.06, R(CAGE.x1) + 0.06], z: R(CAGE.z) + 0.06, top: M + 3.2 },  // the window planes round the cage's column

  // cockpit.js: the flight deck. The helm seat in the middle facing the canopy; the console under
  // the canopy with its shelf and hand controllers; the jump seat aft on the -x side; the equipment
  // racks on the side walls; the optical sight hanging over the console; the overhead window.
  seat: { at: [0, F, -0.3], wide: 0.7, deep: 0.9, pivot: [0, F + 1.2, -0.3] },  // the gimbal's trunnion axis runs along x through the pilot's ear line
  console: { x: 0.8, z: [1.0, HALF.flight], shelf: F + 0.78, top: F + 1.0 },
  jump: { at: [-1.6, F, -1.0], wide: 0.6 },
  racks: { port: { x: [-HALF.flight, -1.6], z: [0.1, 1.2] }, starboard: { x: [1.6, HALF.flight], z: [-0.6, 1.2] } },
  sight: [0, F + 2.12, 0.75],
  hook: [1.85, F + 1.75, -0.85],                          // the suit and helmet on their hook, aft on the +x wall

  // deck.js: the mid deck and the equipment bay.
  bench: { x: [-0.6, 1.2], z: [1.45, HALF.mid], top: M + 0.45 },
  galley: { x: [-0.74, -0.05], z: [-HALF.mid, -1.55] },
  docking: { y: R(DOCK.y), r: R(DOCK.r) },               // the docking hatch, round in the +x wall
  bunks: { x: [1.3, HALF.bay], z: [-0.2, 1.9], tops: [B + 0.55, B + 1.45] },
  avionics: { x: [-1.5, -0.05], z: [-HALF.bay, -1.6] },
  batteries: { x: [-1.2, 0.6], z: [1.65, HALF.bay], top: B + 1.2 },
  stowage: { x: [-HALF.bay, -1.92], z: R(RECESS.z) + 0.05 },  // the back of the lift's recess, standing into the bay's -x wall
  engineCover: { at: [-0.5, 0.5], r: 0.5 },              // the engine access cover in the bay's floor

  // Each deck's lamps, [x, y, z]: few, and where they count.
  lamps: {
    lift: [[R((CAGE.x0 + CAGE.x1) / 2), R(CAGE.floor + CAGE.high) - 0.15, 0], [R(-FACE) - 0.35, M + 2.45, 0]],
    airlock: [[-1.45, M + 2.3, 0]],
    mid: [[0.7, M + 2.35, 0.45], [0.2, M + 2.35, -1.3]],
    bay: [[0, B + 2.35, 0.5], [0.6, B + 2.35, -1.3]],
    flight: [[0, F + 2.45, 0.6], [0, F + 2.45, -1.2], [0, F + 0.7, 1.2]],
  },
};

// The glazing, in the room: the flight deck's signature faceted canopy (a centre pane in the +z
// wall, a quarter-light in each +z chamfer, two chin windows low either side of the console and the
// overhead rendezvous window), the mid deck's two portholes and the port in the crew hatch. The
// hull cuts the same openings at toShip of these, so what is glass inside is glass outside.
export const GLASS = {
  canopy: { x: 0.72, y: [F + 1.02, F + 2.22] },
  quarter: { y: [F + 1.05, F + 2.1], along: [0.12, 0.74] },   // along each +z chamfer from its +z end
  chin: { x: [0.82, 1.32], y: [F + 0.28, F + 0.98] },
  overhead: { x: 0.45, z: [0.3, 1.2], top: F + 2.85 },        // a short light well up to the pane in the nose cap's +z slope
  ports: { x: [-0.25, 0.75], y: M + 1.45, r: 0.2 },          // both over the bench, clear of the airlock's wall at x -0.86 to -0.74
  hatch: { y: M + 1.5, r: 0.12 },
};

///////////////
// Seats
///////////////

// Where each seat puts the owner's eye in the room, what it looks at, and where it stands them up.
export const HELM = { eye: [0, F + 1.34, -0.3], look: [0, F + 0.62, 20], stand: [0.95, F, -0.3] };  // the eye over the trunnions so the panel keeps to the bottom third; up on the ladder's side
export const JUMP = { eye: [-1.55, F + 1.15, -1.0], look: [-0.5, F + 0.95, 12], stand: [-0.95, F, -0.45] };
export const BUNK = { eye: [1.72, B + 0.85, 0.85], look: [-0.6, B + 2.4, 0.85], stand: [0.85, B, 0.85] };

///////////////
// The ladder and the lift
///////////////

// The ladder from deck y0 up to deck y1, and back down: in to its foot under the hatch, up the rungs
// and out on the deck above past the hatch's +z edge, the body coming round from the rungs to face
// forward as it goes. Both ends lie so that the eye passes through the hatch and never the slab.
const L = LAYOUT.ladder;
export const LADDER = (y0, y1) => ({
  up: { at: [L.x, y1, L.head], from: [L.x, y0, L.foot], facing: PI, pitch: 0, seconds: 2.4, how: 'climb', turn: true },
  down: { at: [L.x, y0, L.head], from: [L.x, y1, L.foot], facing: PI, pitch: 0, seconds: 2.2, how: 'climb', turn: true },
});

// The lift: up the side in the cage to the gangway, and back down to the deck. 15.6 m in 10 s.
export const RIDE = 10;
const C = LAYOUT.cage;
export const LIFT = {
  up: { at: [C.mid, DECKS.mid, 0], from: [C.mid, DECKS.cage, 0], facing: -PI / 2, pitch: 0, seconds: RIDE, how: 'climb' },
  down: { at: [C.mid, DECKS.cage, 0], from: [C.mid, DECKS.mid, 0], facing: PI / 2, pitch: 0, seconds: RIDE, how: 'climb' },
};

///////////////
// What changes as the ship flies
///////////////

// The values of the plan that change. lift.js's idle writes `afloat` (whether the ship is off its
// berth: the gangway and the hatch have no floor then, so the airlock cannot be walked out of in
// flight); lift.js's stow writes `deployed` (how far the hull's lift is let down, 0 stowed to 1 on
// the deck: the porch has the cage's floor only once it is down).
// heron.js's idle writes `now`, the latest flightState (below), before any part's idle runs, so every
// part reads the same moment of the flight.
// lift.js's idle also writes `hatch` and `inner`, how far the crew hatch and the inner hatch are shut
// (0 open to 1 shut): the strip through each has no floor while its hatch is not fully open.
// cockpit.js's idle writes `landing`, whether the landing lights' switch is on (hull.js lights them).
export const STATE = { afloat: false, deployed: 1, now: null, hatch: 0, inner: 0, landing: false };

// Where the eye stands, in the hull's coordinates, when a picture is taken from inside the rooms:
// in the crew section (the decks, the airlock), or in the cage's column from the deck to the top of
// its ride. The hull's parts leave out of such pictures what the eye is inside of (kit.js watched).
export const inCrew = ([x, y, z]) => y > SECTIONS.crew[0] && y < SECTIONS.nose[1] && Math.abs(x) < halfAt(y) + 0.05 && Math.abs(z) < halfAt(y) + 0.05;
export const inColumn = ([x, y, z]) => x > CAGE.x0 - 0.1 && x < CAGE.x1 + 0.1 && Math.abs(z) < CAGE.z + 0.1 && y > 0 && y < SILL + CAGE.high + 0.4;

///////////////
// Floors and blocks
///////////////

const rect = (x0, x1, z0, z1, extra = {}) => ({ kind: 'rect', at: [round((x0 + x1) / 2), round((z0 + z1) / 2)], half: [round(Math.abs(x1 - x0) / 2), round(Math.abs(z1 - z0) / 2)], ...extra });

// A block round a prop: its footprint grown by PAD.
const solid = (x0, x1, z0, z1, extra = {}) => rect(x0 - PAD, x1 + PAD, z0 - PAD, z1 + PAD, extra);

// A block from x0 to x1 and z0 to z1 with a gap `g` either side of a seated or lying eye at [ex, ez]
// in it, as four blocks round the gap: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.02) {
  return [rect(x0, x1, z0, ez - g), rect(x0, x1, ez + g, z1), rect(x0, ex - g, ez - g, ez + g), rect(ex + g, x1, ez - g, ez + g)];
}

// A deck's octagon, half width h with corners cut by k, as [x, z] corners going round.
export function octagon(h, k) {
  return [[h, -h + k], [h, h - k], [h - k, h], [-h + k, h], [-h, h - k], [-h, -h + k], [-h + k, -h], [h - k, -h]].map(([x, z]) => [round(x), round(z)]);
}

// The octagon cut to x >= cut (keep 1) or x <= cut (keep -1).
function clipX(points, cut, keep) {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const [ina, inb] = [(a[0] - cut) * keep >= 0, (b[0] - cut) * keep >= 0];
    if (ina) out.push(a);
    if (ina !== inb) {
      const k = (cut - a[0]) / (b[0] - a[0]);
      out.push([round(cut), round(a[1] + (b[1] - a[1]) * k)]);
    }
  }
  return out;
}

// Each deck's walked floor: its octagon less EDGE all round.
const floorOf = (deck) => octagon(HALF[deck] - WALKED, CORNER - 0.04);
const W = LAYOUT.well;
export const WELL = rect(W.x[0], W.x[1], W.z[0], W.z[1]);
// The well's guard rails on its two x sides, out to the aft wall; its +z side is left open, where a
// climb steps out, and its -z side is the rungs against the wall.
const GUARD = (h) => [solid(W.x[0] - 0.14, W.x[0], -h, W.z[1] + 0.08), solid(W.x[1], W.x[1] + 0.14, -h, W.z[1] + 0.08)];
// The ladder's rails and rungs where it stands on the bay's floor.
const LADDER_FOOT = solid(W.x[0], W.x[1], -HALF.bay, -1.7);

// The strips through the crew hatch and the inner hatch, and the gangway: floors while the ship is
// on its berth, none in reach in flight.
const onBerth = (y, door = null) => () => (STATE.afloat || (door && STATE[door] > 0.02) ? 1e6 : y);
const G = LAYOUT.gangway;
const GANG = { ...rect(G.x[0] - 0.06, G.x[1] + 0.04, -Math.min(G.half, 0.44), Math.min(G.half, 0.44)), floor: onBerth(M, 'hatch') };
const HATCHWAY = { ...rect(LAYOUT.hatch.x - 0.04, -HALF.mid + WALKED + 0.02, -0.44, 0.44), floor: onBerth(M, 'hatch') };
const INNER = { ...rect(LAYOUT.airlock.wall[0] - 0.3, LAYOUT.airlock.wall[1] + 0.32, -0.34, 0.34), floor: onBerth(M, 'inner') };

// The cage's floor inside its posts and its shut gate; the strip in the gate, walked only while it is
// open, on past the gate by OVERRUN so a stride out crosses it.
const CAGEWALK = { x: [C.gate + 0.23, C.x[1] - 0.3], z: C.z - 0.22 };
// How far the gate's strip runs on past the sill. A stride out must land on a floor of the room past
// the sill to cross to the porch (a stride with no floor under it is not taken at all), so the strip
// is longer than the longest stride: 4.2 m/s at the doorway (the porch's pace, grown) over a frame
// held to 0.05 s, 0.21 m. The feet never stop on it, since past the sill they are on the porch.
export const OVERRUN = 0.25;
const CALL = { at: [LAYOUT.callBox[0], LAYOUT.callBox[2]], r: 0.16 + PAD };

const SEAT = LAYOUT.seat;
const HELMSEAT = pierced(-SEAT.wide / 2 - 0.1 - PAD, SEAT.wide / 2 + 0.1 + PAD, SEAT.at[2] - 0.45 - PAD, SEAT.at[2] + 0.45 + 0.35, [HELM.eye[0], HELM.eye[2]]);
const JUMPSEAT = pierced(-HALF.flight, -1.25 + PAD, -1.4 - PAD - 0.06, -0.6 + PAD, [JUMP.eye[0], JUMP.eye[2]]);
const BK = LAYOUT.bunks;
const BUNKS = pierced(BK.x[0] - 0.09 - PAD, BK.x[1] + PAD, BK.z[0] - PAD - 0.06, BK.z[1] + PAD, [BUNK.eye[0], BUNK.eye[2]]);

///////////////
// The areas, by the file that builds them
///////////////

export const AREAS = {
  lift: [
    {
      id: 'lift',
      name: 'The lift',
      zone: 'lift',
      budget: 9000,
      lights: 2,
      spawn: { at: [C.mid, DECKS.cage, 0], facing: -PI / 2 },
      // The cage's floor on the deck and the same at the hatch: the cage carries the owner between
      // them (LIFT). At the foot, the strip in the gate. At the top, the gangway on to the hatch.
      shapes: [
        { ...rect(CAGEWALK.x[0], CAGEWALK.x[1], -CAGEWALK.z, CAGEWALK.z), y: DECKS.cage },
        { ...rect(C.gate - OVERRUN, CAGEWALK.x[0] + 0.01, -0.46, 0.46), y: DECKS.cage, door: true },
        { ...rect(CAGEWALK.x[0], G.x[0] + 0.04, -CAGEWALK.z, CAGEWALK.z), y: DECKS.mid },
        GANG,
      ],
      blocks: [CALL, rect(C.gate - 0.1, CAGEWALK.x[0] + 0.85, 0.5, CAGEWALK.z + 0.1, { high: DECKS.cage + 0.3 })],   // the call box's post; the gate's leaf, swung in against the cage's +z side while the cage is at the deck
      anchors: {
        gate: { at: [C.gate + 0.5, DECKS.cage, 0], facing: PI / 2 },
        top: { at: [C.mid, DECKS.mid, 0], facing: -PI / 2 },
        gangway: { at: [round((G.x[0] + G.x[1]) / 2), DECKS.mid, 0], facing: -PI / 2 },
      },
    },
    {
      id: 'airlock',
      name: 'The airlock',
      zone: 'airlock',
      budget: 6000,
      lights: 1,
      spawn: { at: [-1.45, DECKS.mid, 0], facing: -PI / 2 },
      // Inside the hatch, to the wall with the inner hatch; the strip through the crew hatch; the
      // strip through the inner hatch.
      shapes: [{ kind: 'poly', points: clipX(floorOf('mid'), LAYOUT.airlock.wall[0] - 0.3, -1), y: DECKS.mid }, HATCHWAY, INNER],
      blocks: LAYOUT.suits.map(([x, z]) => solid(-HALF.mid, x + 0.36, z - 0.42, z + 0.42)),
      anchors: { hatch: { at: [-1.75, DECKS.mid, 0], facing: PI / 2 }, inner: { at: [-1.15, DECKS.mid, 0], facing: -PI / 2 } },
    },
  ],
  cockpit: [
    {
      id: 'flight',
      name: 'The flight deck',
      zone: 'flight',
      budget: 27000,
      lights: 3,
      spawn: { at: [-0.75, DECKS.flight, -0.75], facing: PI },
      shapes: [{ kind: 'poly', points: floorOf('flight'), y: DECKS.flight, holes: [WELL] }],
      blocks: [
        solid(-LAYOUT.console.x, LAYOUT.console.x, LAYOUT.console.z[0], HALF.flight),          // the console and its shelf
        solid(LAYOUT.console.x, 1.45, 1.55, HALF.flight),                                       // the chin windows' sills and ducts
        solid(-1.45, -LAYOUT.console.x, 1.55, HALF.flight),
        solid(...LAYOUT.racks.port.x, ...LAYOUT.racks.port.z),                                  // the equipment racks
        solid(...LAYOUT.racks.starboard.x, ...LAYOUT.racks.starboard.z),
        solid(1.62, HALF.flight, -1.1, -0.6),                                                   // the suit on its hook
        ...HELMSEAT,
        ...JUMPSEAT,
        ...GUARD(HALF.flight),
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI },
        well: { at: [L.x, DECKS.flight, L.head], facing: 0 },
        sight: { at: [0, DECKS.flight, 0.55], facing: PI },
      },
    },
  ],
  deck: [
    {
      id: 'mid',
      name: 'The mid deck',
      zone: 'mid',
      budget: 12000,
      lights: 2,
      spawn: { at: [0.2, DECKS.mid, 0.35], facing: -PI / 2 },
      shapes: [{ kind: 'poly', points: clipX(floorOf('mid'), LAYOUT.airlock.wall[1] + 0.32, 1), y: DECKS.mid, holes: [WELL] }],
      blocks: [
        solid(...LAYOUT.bench.x, LAYOUT.bench.z[0], HALF.mid),                                  // the bench along the +z wall
        solid(...LAYOUT.galley.x, ...LAYOUT.galley.z),                                          // the galley lockers aft
        solid(1.9, HALF.mid, -0.62, 0.62),                                                      // the docking hatch's frame and wheel
        ...GUARD(HALF.mid),
      ],
      anchors: {
        bench: { at: [0.3, DECKS.mid, 1.0], facing: PI },
        docking: { at: [1.2, DECKS.mid, 0], facing: -PI / 2 },
        well: { at: [L.x, DECKS.mid, L.head], facing: 0 },
      },
    },
    {
      id: 'bay',
      name: 'The equipment bay',
      zone: 'bay',
      budget: 10000,
      lights: 2,
      spawn: { at: [0.25, DECKS.bay, -0.1], facing: PI },
      shapes: [{ kind: 'poly', points: floorOf('bay'), y: DECKS.bay }],
      blocks: [
        ...BUNKS,                                                                              // the two bunks, one over the other
        solid(LAYOUT.avionics.x[0], LAYOUT.avionics.x[1], LAYOUT.avionics.z[0] - 0.04, LAYOUT.avionics.z[1] + 0.1),                                      // the avionics racks aft
        solid(LAYOUT.batteries.x[0], LAYOUT.batteries.x[1], LAYOUT.batteries.z[0] - 0.04, LAYOUT.batteries.z[1] + 0.04),                                    // the batteries and the air plant forward
        solid(LAYOUT.stowage.x[0], LAYOUT.stowage.x[1] + 0.07, -LAYOUT.stowage.z, LAYOUT.stowage.z),   // the back of the lift's recess
        LADDER_FOOT,
      ],
      anchors: {
        bunk: { at: BUNK.stand, facing: -PI / 2 },
        cover: { at: [-0.5, DECKS.bay, 0.05], facing: PI },
        ladder: { at: [L.x, DECKS.bay, L.head], facing: 0 },
      },
    },
  ],
};

// The doorways: the crew hatch between the gangway and the airlock, the inner hatch between the
// airlock and the mid deck, and the ladder's hatches, each across its hatch with its middle in the
// slab, there so that a deck is drawn when it is looked at through the hatch from the next.
const hatchway = (lower, upper) => ({ id: `well-${upper}`, between: [lower, upper], at: [L.x, DECKS[upper] - 0.15, round((W.z[0] + W.z[1]) / 2)], span: [1.0, 1.2], facing: 0 });
export const DOORWAYS = {
  lift: [
    { id: 'hatch', between: ['lift', 'airlock'], at: [LAYOUT.hatch.x, DECKS.mid + LAYOUT.hatch.high / 2, 0], span: [LAYOUT.hatch.wide, LAYOUT.hatch.high], facing: -PI / 2 },
    { id: 'inner', between: ['airlock', 'mid'], at: [LAYOUT.inner.x, DECKS.mid + LAYOUT.inner.high / 2, 0], span: [LAYOUT.inner.wide, LAYOUT.inner.high], facing: -PI / 2 },
  ],
  cockpit: [],
  deck: [hatchway('bay', 'mid'), hatchway('mid', 'flight')],
};

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck; and the cage's floor through the gate, on past the sill so a
// stride can cross it, there only once the lift is down and the gate well open. The thrust section
// over the deck, the fins and their pads, the cage's body and the gate's posts stand in the way.
// Boarding brings the owner to stand a few steps out from the gate, looking up the side at the
// hatch and the booms.
const finBlocks = FINS.bearings.flatMap((a) => {
  const mid = (FINS.root.r + FINS.pad.r) / 2;
  return [
    { kind: 'rect', at: [round(mid * Math.sin(a)), round(mid * Math.cos(a))], half: [0.3, round((FINS.pad.r - FINS.root.r) / 2 + 0.1)], turn: round(a), high: 3.0 },
    { at: [round(FINS.pad.r * Math.sin(a)), round(FINS.pad.r * Math.cos(a))], r: round(FINS.pad.size + 0.15), high: 3.0 },
  ];
});
export const PORCH = {
  stand: [round(CAGE.x0 - 3.0), EYE, 0.3],
  look: [round(-FACE), SILL + 0.9, 0],
  floor(x, z, open = 0) {
    if (x > CAGE.x0 - 0.02 && x < CAGE.x1 && Math.abs(z) < CAGE.z) return open >= 0.6 && STATE.deployed >= 0.999 ? CAGE.floor : null;
    return 0;
  },
  blocks: [
    { at: [0, 0], r: 2.35, high: 3.0 },                                                                                    // the thrust section and the engine over the deck
    ...finBlocks,                                                                                                          // the fins, their struts and pads
    { kind: 'rect', at: [round((CAGE.x0 + 0.45 + CAGE.x1) / 2 + 0.02), 0], half: [round((CAGE.x1 - CAGE.x0 - 0.45) / 2 + 0.02), round(CAGE.z + 0.06)], high: 3.0 },  // the cage's body, all but its gate end
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [CAGE.x0, round(s * (GATE.half + 0.1))], half: [0.06, 0.1], high: 3.0 })),  // the gate's posts
  ],
  via: [[-7.5, EYE, 9.0], [-8.4, EYE, 4.0]],
  away: 18,
  hint: 'Step into the lift, or press F to open its gate',
};

///////////////
// Flight
///////////////

// The camera the flight deck's screen shows, on the boom roots looking down the -x flank: the lift
// and the deck on the berth, the plume and the ground falling away as it lifts; in orbit, down past
// the tail at the planet.
// Narrow (30 degrees): a picture of the lift and its patch of deck, not of the hangar, which the
// windows already draw once (flight5/rate2.log: 58 degrees cost the seat a fifth of its frame rate).
export const SCREEN = {
  at: [-2.25, 14.4, 1.05],
  look: [-4.2, 0, 2.0],
  fov: 30,
  orbit: { at: [-2.25, 14.4, 1.05], look: [-6.0, -30, 4.0], fov: 40 },
};

// The screen with the sessions on it; walking further than `reach` from it puts the list away.
export const MONITOR = [0, F + 1.0, 1.85];

// The flight effect's course, p from 0 to 1 over FLIGHT.seconds (burn.js): the climb, the pitch over
// toward the canopy's side, the cruise burn looking down at the station left behind, the flip to
// tail first, the braking burn with the planet rising in the chin windows, and the coast into the
// path round it.
//   pitch    the nose's tilt from straight up toward the canopy's side, radians (PI / 2 is level,
//            nose first; 3 PI / 2 tail first)
//   main     the main engine, 0 cold to 1 full
//   rcs      the thruster quads, 0 quiet to 1 firing hard
//   leg      'climb', 'pitch', 'cruise', 'flip', 'brake', 'coast'
export const FLIGHT = { seconds: 12 };
export function course(p) {
  const q = clamp(p);
  const pitch = (PI / 2) * ease(0.1, 0.28, q) + PI * ease(0.52, 0.68, q);
  const main = Math.max(1 - ease(0.1, 0.16, q), ease(0.26, 0.32, q) * (1 - ease(0.48, 0.53, q)), ease(0.68, 0.72, q) * (1 - ease(0.9, 0.95, q)));
  const turning = (q > 0.09 && q < 0.3) || (q > 0.5 && q < 0.7);
  const rcs = turning ? 0.5 + 0.5 * Math.abs(Math.sin(q * 90)) : 0.08 * (q > 0.95 ? 1 : 0);
  const leg = q < 0.1 ? 'climb' : q < 0.28 ? 'pitch' : q < 0.52 ? 'cruise' : q < 0.68 ? 'flip' : q < 0.92 ? 'brake' : 'coast';
  return { pitch, main: clamp(main), rcs, leg };
}

// What the ship is doing at a moment aboard, for every part that shows it: the hull's burn and
// thrusters, the legs taking the weight, the cockpit's tapes, ball, fuel, program and gear lamps.
// `drive` is what the cabin hands idle (contract.md, "Walking in"); `jump` is how far into the
// flight effect the ship is, 0 to 1, when the caller keeps it (null otherwise).
//   main     the main engine's thrust, 0 cold to 1 full
//   vapour   vapour venting round the feet before ignition, 0 to 1
//   wash     the blast's wash spreading on the deck under the ship, 0 to 1
//   rcs      the thruster quads, 0 quiet to 1 firing hard
//   sway     the hull's small controlled wobble, radians, about x and z: [ax, az]
//   stroke   how far the legs' struts are pressed in by the ship's weight, 0 off the deck to 1 on it
//   alt      height above the deck or the surface, metres, as the tape shows it
//   rate     climb (+) or sink (-), metres a second
//   fuel     the share of propellant left, 0 to 1
//   prog     the guidance program running: 0 on the berth, 12 ascent, 30 cruise, 63 braking, 64 approach, 66 landing, 68 landed
//   pitch    the ship's pitch, radians, as `course` has it (0 upright)
//   gear     whether the legs are down and locked: the three gear lamps
export function flightState(drive = {}, t = 0, jump = null) {
  const phase = drive.phase ?? 'docked';
  const f = clamp(drive.flight ?? 0);
  const wobble = (k) => [k * 0.012 * Math.sin(t * 2.3), k * 0.01 * Math.sin(t * 1.7 + 1.1)];
  const base = { phase, main: 0, vapour: 0, wash: 0, rcs: 0, sway: [0, 0], stroke: 1, alt: 0, rate: 0, fuel: 0.92, prog: 0, pitch: 0, gear: true };
  if (phase === 'lift') {
    // Winding up for the first 0.3, the vapour venting and the engine lighting; off the deck by
    // 0.58, the legs easing out; then flying out of the hangar on a steady burn.
    const vapour = ease(0, 0.12, f) * (1 - ease(0.3, 0.45, f));
    const main = Math.max(0.35 * ease(0.16, 0.26, f), ease(0.26, 0.34, f) * (1 - 0.15 * ease(0.6, 0.8, f)));
    const off = ease(0.3, 0.58, f);
    return { ...base, main, vapour, wash: ease(0.2, 0.32, f) * (1 - ease(0.5, 0.8, f)), rcs: 0.25 * off, sway: wobble(off), stroke: 1 - off, alt: 40 * off * off, rate: 12 * off, fuel: 0.92 - 0.04 * f, prog: f < 0.3 ? 0 : 12 };
  }
  if (phase === 'jump') {
    const now = course(jump ?? 0.5);
    const p = clamp(jump ?? 0.5);
    return { ...base, main: now.main, rcs: now.rcs, stroke: 0, alt: 200 + 90000 * Math.sin(PI * p), rate: 400 * Math.cos(PI * p), fuel: 0.88 - 0.5 * p, prog: now.leg === 'brake' ? 63 : now.leg === 'cruise' || now.leg === 'flip' ? 30 : 12, pitch: now.pitch, gear: false };
  }
  if (phase === 'drop') return { ...base, main: 0.55 * f, rcs: 0.35, sway: wobble(0.5), stroke: 0, alt: 90 + 400 * f, rate: -25 * f, fuel: 0.36, prog: 64, gear: false };
  if (phase === 'land') {
    // Settling: a short landing burn and its wash on the deck, the legs taking the load at contact,
    // the engine cut.
    const down = 1 - clamp(f / 0.6);
    const contact = ease(0.75, 0.95, down);
    return { ...base, main: 0.75 * (1 - ease(0.88, 0.98, down)), wash: ease(0.2, 0.6, down) * (1 - ease(0.95, 1, down)), rcs: 0.4 * (1 - contact), sway: wobble(1 - contact), stroke: contact, alt: 30 * (1 - down) ** 2, rate: -6 * (1 - contact), fuel: 0.3, prog: contact >= 1 ? 68 : 66 };
  }
  if (phase === 'orbit') return { ...base, rcs: (t % 7) < 0.35 ? 0.4 : 0, stroke: 0, alt: 180000, rate: 0, fuel: 0.36, prog: 30, gear: false };
  return base;
}

///////////////
// Budgets
///////////////

// Each part and the most triangles it may add: the room's parts, all their zones together, and what
// is hung round the hull outside while boarding (entry); the most any zone with the zones through
// its doorways may hold (seen). HULL holds the hull's parts to theirs (body.js), within the hull's
// 12,000.
export const BUDGET = {
  lift: 15000,     // the cage and its column's window planes, the gangway, the airlock
  cockpit: 26000,  // the flight deck
  deck: 23000,     // the mid deck, the equipment bay and the ladder column, its head in the flight deck too
  entry: 1500,     // the lamp over the gate, outside, while boarding
  seen: 60000,
};
export const HULL = { hull: 6400, engine: 2700, lift: 2700 };
