// The Halo's floor plan: the ship's measurements, where the owner stands outside, the boarding
// ladder that runs out of the port flank, the doorway at the open side of the raised canopy, and
// the one area of the inside, the cockpit tub. Every file in this folder reads its measurements
// from here and none changes them; halo.js puts the plan together.
//
// The Halo is an original design, a ring scout: a long slim spine with a one-seat canopy ahead of
// one big ring of airfoil section, coaxial with the spine and held on four faired spokes, four
// thruster pods on the ring's outside, four concentric ring engines on its trailing edge at the
// diagonals and one main engine at the end of the spine. Real craft of its kind set the
// proportions (refs/halo/board.md): the X-15 for the spine and its canopy (a body nine to ten
// times as long as it is wide, the canopy barely breaking its line, a nose cone tapering over the
// front third), the Coleoptere and the X-22A duct for the ring (a chord about a third of its
// diameter, an airfoil section, fins on its trailing edge), Hall thrusters for the ring engines,
// the Hornet's own slanted ladder for the way up, the X-15's deep narrow tub for the cockpit.
//
// The rooms are in the hull's own coordinates: scale 1, turn 0, so a point of the hull is the same
// point of the room. Metres, +z the nose, +y up, the deck at y = 0. The pilot's left, the port
// side, is +x; starboard is -x. (shipkit.js `mark` calls -x 'port'; this ship does not use it.)
// A facing is a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 looks toward
// -x (starboard). An angle round the spine, `a`, runs from the top (+y) toward port (+x): a point
// at radius r is [r sin a, AXIS + r cos a].
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

const TAU = Math.PI * 2;

///////////////
// The spine
///////////////

export const AXIS = 6.2;                            // the height of the spine's axis, which is the ring's axis too

// The spine's cross-sections from the nose to the stern: [z, half-width, centre height, height
// above the centre, depth below it, squareness]. Each section is a superellipse: a point at
// angle t round it is [w s |sin t|^(2/n), cy + (up or down) |cos t|^(2/n)] with n the squareness
// (2 round, 4 a rounded box). It is wider than it is tall everywhere aft of the nose cone; the ball
// tip and the ogive over the front third (z 9.7 to 4.4); the parallel mid-body, deepest and
// squarest at the cockpit so the tub sinks a full 0.95 m under the sill; and the boat-tail over
// the last 1.4 m into the engine mounting ring. hull.js lofts it with the chines below.
export const BODY = [
  [9.70, 0.07, 6.12, 0.07, 0.07, 2.0],
  [9.30, 0.20, 6.13, 0.19, 0.18, 2.0],
  [8.60, 0.37, 6.14, 0.34, 0.32, 2.1],
  [7.80, 0.53, 6.16, 0.46, 0.43, 2.3],
  [6.90, 0.67, 6.18, 0.55, 0.50, 2.6],
  [5.90, 0.78, 6.19, 0.61, 0.53, 3.1],
  [5.00, 0.84, 6.20, 0.64, 0.55, 3.6],
  [4.40, 0.86, 6.20, 0.645, 0.55, 4.0],
  [3.50, 0.86, 6.20, 0.645, 0.55, 4.0],
  [0.20, 0.86, 6.20, 0.645, 0.55, 4.0],
  [-0.90, 0.85, 6.20, 0.62, 0.55, 3.6],
  [-2.00, 0.83, 6.20, 0.58, 0.54, 3.2],
  [-5.00, 0.82, 6.20, 0.57, 0.54, 3.2],
  [-5.70, 0.74, 6.20, 0.52, 0.50, 2.8],
  [-6.40, 0.60, 6.20, 0.43, 0.42, 2.4],
];
export const NOSE = { tip: 9.70, ball: 0.085, radome: 8.30, ogive: 4.40 };   // the ball tip, the radome's joint line, where the ogive ends
export const STERN = { boat: -5.0, mount: -6.40 };  // where the boat-tail starts, and the engine mounting ring at the spine's end
// The chine: a fairing along each flank from the canopy aft, at `y` (just under the axis), standing
// `out` proud of the flank and `thick` deep, faired out to nothing over `fade` at each end.
export const CHINE = { fore: 3.40, aft: -5.20, y: AXIS - 0.04, out: 0.16, thick: 0.13, fade: 1.2 };

// The spine's surface at x on the section at station z: its top and its bottom, or null past its
// side. hull.js builds from BODY; the other files use this to sit things on the skin.
export function section(z) {
  const last = BODY.length - 1;
  if (z >= BODY[0][0]) return BODY[0];
  if (z <= BODY[last][0]) return BODY[last];
  let i = 0;
  while (BODY[i + 1][0] > z) i += 1;
  const [a, b] = [BODY[i], BODY[i + 1]];
  const k = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, c) => v + (b[c] - v) * k);
}
export function skin(x, z) {
  const [, w, cy, up, down, n] = section(z);
  const s = Math.abs(x) / w;
  if (s > 1) return null;
  const k = (1 - s ** n) ** (1 / n);
  return { top: cy + up * k, bottom: cy - down * k };
}

// The probes: the pitot on the nose ball, and one each side of the nose cone, each with a base
// fairing and a vane. [x, y, z] of where each leaves the skin, and its length forward.
export const PROBES = [
  { at: [0, 6.12, NOSE.tip], long: 1.15 },
  { at: [0.42, 6.06, 7.70], long: 0.85 },
  { at: [-0.42, 6.06, 7.70], long: 0.85 },
];
// The two landing lamps under the nose (ER-2, frame 07).
export const LANDING_LAMPS = [[0.24, 5.72, 7.0], [-0.24, 5.72, 7.0]];

///////////////
// The ring
///////////////

// The ring: coaxial with the spine, its chord line at radius r from the axis, from its leading edge
// at `lead` to its trailing edge at `trail` (chord 2.6 m, a third of its 8.6 m diameter, as the
// X-22A duct). Its section is an airfoil `thick` deep at its thickest, a rounded lip forward and a
// sharp trailing edge, its flatter face inward. `segments` round it, enough to read round.
export const RING = { at: [0, AXIS, -3.40], r: 4.30, lead: -2.10, trail: -4.70, thick: 0.44, segments: 72 };
RING.outer = RING.r + RING.thick / 2;               // 4.52: the outer skin at its thickest
RING.inner = RING.r - RING.thick / 2;               // 4.08
// The four spokes, faired struts from the spine to the ring's inner face at the top, port, bottom
// and starboard, each `chord` along z centred on `z`, `thick` across; a root fairing at each end.
export const SPOKES = { angles: [0, TAU / 4, TAU / 2, (3 * TAU) / 4], z: -3.30, chord: 1.5, thick: 0.22 };
// The four control vanes at the ring's exit, in line with the spokes, hinged on a post behind each
// spoke, red-tipped (X-22A, frames 12, 13): `z` their hinge line, `chord` behind it.
export const VANES = { z: -4.15, chord: 0.75, thick: 0.08 };
// The four thruster pods on the ring's outside, at the spokes' angles: a pylon off the ring's
// outer skin, the pod's middle at radius `r`, `long` along z centred on `z`, `rad` its radius. The
// port, starboard and bottom pods each carry a downward lift nozzle cluster (`lift`), lit as the
// ship rises; each pod has a quad of small reaction nozzles. The nav lamps sit on the side pods'
// outer tips: red on port (+x), green on starboard (-x).
export const PODS = { angles: SPOKES.angles, r: 5.00, z: -3.45, long: 2.0, rad: 0.34, lift: [TAU / 4, TAU / 2, (3 * TAU) / 4] };
export const NAV = { port: [5.40, AXIS, -3.45], starboard: [-5.40, AXIS, -3.45], red: '#FF4B3E', green: '#52FF8A' };

///////////////
// The engines
///////////////

// The four ring engines on the ring's trailing edge at the diagonals: concentric Hall thrusters
// (frames 15, 16), `r` their outer radius, the housing from `z0` forward to the face at `face`.
export const RING_ENGINES = { angles: [TAU / 8, (3 * TAU) / 8, (5 * TAU) / 8, (7 * TAU) / 8], at: RING.r, r: 0.55, z0: -4.20, face: -5.35 };
// The main engine at the end of the spine: a bell set in the riveted mounting ring at STERN.mount,
// its throat radius, its exit radius and where the exit is; a small reaction-jet pipe each side.
export const MAIN = { mount: STERN.mount, throat: 0.34, exit: 0.70, end: -7.55, pipes: [[0.78, AXIS + 0.08], [-0.78, AXIS + 0.08]] };

// The point on a circle round the axis at angle a and radius r, at z.
export const round = (a, r, z) => [r * Math.sin(a), AXIS + r * Math.cos(a), z];

///////////////
// The landing gear
///////////////

// Three legs. The nose leg under the spine's nose: an oleo strut from its gear well to twin wheels
// on the deck, a drag brace to the belly, torque links; it telescopes up into its well (into). The
// two ring legs off the ring's lower arc (a = 2 PI / 3 either side), splayed out to skid shoes on
// the deck well outside the ring, each with a brace to the bottom spoke's root; each folds up into
// its root on the ring.
export const GEAR = {
  nose: { at: [0, 5.20], top: 5.65, wheel: 0.30, track: 0.36, well: [4.55, 5.85] },
  ring: {
    root: [3.91, 3.94, -3.40],
    foot: [5.10, 0, -3.40],
    shoe: { long: 1.9, wide: 0.34, high: 0.16 },
  },
};
GEAR.nose.into = [0, GEAR.nose.top, GEAR.nose.at[1]];

///////////////
// The cockpit and the canopy
///////////////

export const SILL = 6.80;                           // the canopy rail and the sill step: the top of the spine at the cockpit
export const SEAT_PAN = 6.37;                       // the seat cushion, one step (0.43) under the sill
export const TUB = { floor: 5.85, half: 0.50, z0: 0.20, z1: 3.45, well: 3.30 };  // the tub: its floor 0.95 under the sill, its walls, fore and aft, the footwell's end under the panel
// The canopy: hinged on its back lower edge, the hinge line across the spine at `hinge`; it runs
// forward to the windscreen's foot at `front`, its rails at `rail` either side on the sill, its
// crown `crown` high over the eye; it lifts up and back by `open` radians. It barely breaks the
// spine's line and fairs into a turtledeck behind it, which runs on aft to `deck`.
export const CANOPY = { hinge: [0, SILL, 0.10], front: 3.55, rail: 0.62, crown: 7.50, open: 1.2, deck: -1.2 };
export const OPENING = { half: 0.60, z0: TUB.z0, z1: TUB.z1 };   // the hole in the spine's top the tub is reached through

// The seat at the helm: the eye 0.82 m over the seat cushion, looking out over the nose.
export const HELM = { eye: [0, 7.19, 1.15], look: [0, 6.99, 21.15] };
// The panel ahead of the knees and the screen on it that the room's monitor is (the pilot's right
// is -x, so it sits right of the centre).
export const PANEL = { z: 2.25, top: 7.00, bottom: 6.40, half: 0.46 };
export const STATUS = [-0.24, 6.82, 2.22];

///////////////
// The way in
///////////////

// The boarding ladder, the ship's own: six flat slotted sections nested in a bay in the port
// flank under the sill. The bay door opens, the pack slides out of the flank at its slant, and the
// sections run down one inside the next until the bottom one stands on the deck; a step folds out
// at the sill. Its band along z, x of its head (the sill step) and of its foot on the deck, and its
// risers from the deck to the sill. It rises toward -x, a slanted boarding ladder of 69 degrees.
export const LADDER = { z0: 1.12, z1: 1.68, head: 1.00, foot: 3.56, risers: 16, sections: 6 };
LADDER.rise = SILL / LADDER.risers;                                   // 0.425
LADDER.tread = (LADDER.foot - LADDER.head) / LADDER.risers;           // 0.16
// The tread's height at x along the ladder: 0 at its foot, SILL at its head.
export const ladderY = (x) => Math.min(SILL, Math.max(0, Math.floor((LADDER.foot - x) / LADDER.tread + 1e-9) * LADDER.rise));
export const LANDING = { x0: 0.62, x1: LADDER.head };  // the sill step at the ladder's head, out to the canopy rail
// The tongue: the plate that runs out of the sill step across the left console, level with the sill, to the seat's edge.
export const BRIDGE = { x0: 0.20, x1: 0.46, z0: 1.10, z1: 1.70 };
// The ladder as built: the slant line its rails run on, from the foot on the deck to the head at
// the sill, and how far its rails stand on above the sill as handholds. The pack slides `slide`
// outboard along x from inside the flank. The bay door in the flank under the sill: its z band,
// and the heights of its top and bottom edges.
export const SLANT = { foot: [LADDER.foot + 0.06, 0], head: [LADDER.head - 0.02, SILL], over: 0.12, slide: 0.72 };
export const BAY = { z0: LADDER.z0 - 0.07, z1: LADDER.z1 + 0.07, top: SILL - 0.06, bottom: 5.80 };

// When each part of the way in moves as the doors open (ajar 0 shut to 1 open): the bay door, the
// pack sliding out, the sections running down (walkable from `walk`), the sill step, and the
// canopy lifting. Shutting runs the same the other way.
export const TIMING = {
  bay: [0.0, 0.14],
  slide: [0.08, 0.28],
  run: [0.26, 0.58],
  step: [0.30, 0.50],
  tongue: [0.50, 0.58],
  canopy: [0.45, 0.95],
  walk: 0.6,
};

// The doorway is the open side of the raised canopy, facing port (out, a bearing) over the sill
// step at the ladder's head. `hollow` is the tub behind it.
export const THRESHOLD = {
  ship: [LANDING.x0, SILL, 1.40],
  room: [LANDING.x0, SILL, 1.40],
  out: Math.PI / 2,
  turn: 0,
  scale: 1,
  half: 0.42,
  high: 2.0,
  hollow: { wide: 0.84, high: 1.0, deep: 1.1 },
};

///////////////
// The inside
///////////////

// The one area: the sill strip just inside the doorway, and the seat cushion a step down from it.
// Standing on the seat before sitting is what pilots do. There is no footwell area: standing in
// it would put the head inside a shut canopy.
export const COCKPIT = {
  id: 'cockpit',
  name: 'Cockpit',
  zone: 'cockpit',
  budget: 17400,
  lights: 2,
  spawn: { at: [0.58, SILL, 1.40], facing: Math.PI / 2 },
  shapes: [
    { kind: 'rect', at: [0.61, 1.40], half: [0.15, 0.30], y: SILL },      // the ledge under the canopy rail and the sill step, level with the doorway
    { kind: 'rect', at: [(BRIDGE.x0 + BRIDGE.x1) / 2, (BRIDGE.z0 + BRIDGE.z1) / 2], half: [(BRIDGE.x1 - BRIDGE.x0) / 2, (BRIDGE.z1 - BRIDGE.z0) / 2], y: SILL },   // the tongue over the console, out while the canopy is up
    { kind: 'rect', at: [0, 1.22], half: [0.20, 0.18], y: SEAT_PAN },     // the flat of the seat cushion
  ],
  anchors: {
    seat: { at: [0, SEAT_PAN, 1.20], facing: Math.PI },
  },
};

///////////////
// Outside
///////////////

// Outside, in the hull's coordinates. The deck; the ladder's treads on its band and the sill step
// at its head, there only once the ladder stands on the deck (open TIMING.walk), so the ladder's
// sides are walls by the step rule. The nose leg, the ring legs and their skid shoes, the bottom
// of the ring and the bottom pod, at head height, and the ladder's feet are blocks. Boarding brings
// the owner to stand off the port bow, about 4 m out from the doorway: the nose, the canopy, the
// ladder bay and the ring towering behind.
const onLadder = (x, z) => z >= LADDER.z0 && z <= LADDER.z1 && x >= LANDING.x0 - 0.2 && x < LADDER.foot;
export const PORCH = {
  stand: [4.90, 1.7, 5.20],
  look: [0.4, 6.0, 0.6],
  floor(x, z, open = 0) {
    if (onLadder(x, z)) return open >= TIMING.walk ? ladderY(x) : null;
    return 0;
  },
  blocks: [
    { at: GEAR.nose.at, r: 0.5, high: 1 },
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * GEAR.ring.foot[0], GEAR.ring.foot[2]], half: [0.45, GEAR.ring.shoe.long / 2 + 0.1], high: 1 })),
    ...[-1, 1].map((side) => ({ kind: 'rect', at: [side * 4.75, GEAR.ring.root[2]], half: [0.35, 0.5], high: 1 })),
    { kind: 'rect', at: [0, RING.at[2]], half: [1.6, 1.5], high: 1 },    // the ring's bottom and the bottom pod, under a head
    ...[LADDER.z0, LADDER.z1].map((z) => ({ at: [SLANT.foot[0], z], r: 0.08, high: 1 })),
    // The rails, low and out to either side of the band: a wall to the feet while the rail is within a head's height, with the eye's clearance of the rail outside it. The corner at the foot is chamfered, so an approach that drifts to one side slides along it into the band.
    ...[-1, 1].map((side) => {
      const edge = side < 0 ? LADDER.z0 : LADDER.z1;
      return { kind: 'poly', high: 2.2, points: [[2.90, edge], [3.54, edge], [3.54, edge + side * 0.04], [3.18, edge + side * 0.22], [2.90, edge + side * 0.22]] };
    }),
  ],
  via: [[9.5, 1.7, 11.0], [7.2, 1.7, 7.8]],
  away: 18,
  hint: 'Press F to run out the ladder and lift the canopy, then climb aboard',
};

// Each file and the most triangles it may add: the room's pieces, as stock.js rooms() counts them,
// and what is built round the hull outside while boarding. The hull's own pieces are held to HULL
// by the ship's tests; together they stay under the contract's 12,000.
export const BUDGET = {
  boarding: 400,                                    // the window round the cockpit
  cockpit: 13500,                                   // the tub, seat, panel, consoles, scope, footwell, placards and lamps
  canopy: 3500,                                     // the room's canopy: frame, bow, mirrors, grab handle, glazing (the windows)
  entry: 800,                                       // what is built round the hull outside while boarding
  seen: 17400,
};
export const HULL = {
  boarding: 1000,                                   // the ladder, its bay door, the sill step, the canopy's hinge groups
  hull: 4300,                                       // the spine, nose, stern, chines, underside, probes, lamps, nose leg and well, markings
  ring: 3500,                                       // the ring, spokes, vanes, pods, ring legs and shoes, nav lamps
  engines: 2000,                                    // four ring engines, the main engine, pipes, glows, plumes, lift jets
  canopy: 1000,                                     // the canopy shell outside and in, frame, stay strut, hinge arms
};
