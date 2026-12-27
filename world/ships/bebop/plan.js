// The Bebop's floor plan, and the hull's measurements it is laid against: how her rooms line up
// with her hull, where the owner stands outside, the hangar gate in the face of the head, and every
// area, doorway, block and fitting of the inside. Every file in this folder reads its measurements
// from here and none changes them; design.md beside this file says which frames of the
// series each number is read from. The areas and doorways are written here under the file that hands
// them on (AREAS.hangar, DOORWAYS.hangar, ...); that file exports them as its own AREAS and DOORWAYS,
// and bebop.js puts them together.
//
// The hull's coordinates: metres, +z the nose, +y up, +x port, the hangar deck at y = 0. The room's
// coordinates: the hangar's floor at y = 0, the middle of the gate's sill at the origin, +z out of the
// gate (forward, toward the bow), port toward +x, as the hull has them. The rooms are built at GROW
// times the hull, so a point in the hull is a point in the room once it is moved so the sill is at
// the origin and grown by GROW (toRoom and toShip below). The rooms, their furniture and the props
// are at true size; the three small craft in the hangar at 0.85 of theirs.
//
// A facing is a yaw: 0 looks toward -z (aft, into the ship), PI looks toward +z (forward, out of the
// gate and the bridge's glass), -PI / 2 toward +x (port), PI / 2 toward -x (starboard).
//
// Only two things line up between hull and room: the gate, and the bridge's glass bay with the helm.
// The hangar is the head's own vault grown by GROW; the airlock, the pathway, the kitchen and the
// living room are laid out in the room with no window, so they reach past the hull's mapped skin; no
// zone overlaps another in room space, save the bridge, which stands in the crown of the hangar's
// vault over its forward end as the series has it.
//
// The way through: in under the gate to the hangar; up the stair on its port side aft to the catwalk,
// forward along it over the Hammerhead and across the landing to the bridge's port door; aft through
// the round door in the middle of the hangar's end wall and along the pathway tube to the living room,
// the kitchen off the tube's port side through a round door; the airlock behind a round porthole door
// in the end wall, starboard. Kinds of walkable shape, blocks and doorways are as
// world/ships/tardis/plan.js has them.
import { hullMap } from '../../floorplan.js';

export const GROW = 2;  // room metres to one hull metre

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

///////////////
// The hull's measurements
///////////////

// The hull is drawn to these (hull.js) and the plan maps against them. Fitted to the berth's 26.2 m
// from the nozzles' lips to the prow; the proportions are read from the frames (design.md, "The hull").
export const PROW = 13.95;     // the blunt bow face, a tall narrow wedge head-on
export const STERN = -12.332;   // the engine bar's rear face; the nozzles' lips stand 0.1 aft of it
export const DECK = 2.8;       // the flight deck's planking, and the gate's sill
export const KEEL = 0.25;      // the belly under the head and the drum, a hand over the berth on low chocks
export const FACE_Z = 3.0;     // the face of the head, where the flight deck ends aft
export const DECK_END = 12.9;  // where the lilac planking ends forward, at its chamfered point
export const BEAM = 3.7;       // the hull's half-beam at the deck line, the head's arch springing from it
export const DECK_HALF = 1.95; // the planking's half width inside the bulwarks, from the face to z 8.4
export const BULWARK = { high: 0.32, thick: 0.22 };  // the low solid bulwark along both deck edges

// The planking's half width at z: DECK_HALF from the face to z 8.4, then straight in to 0.7 at its
// chamfered forward end (frame 09: a long slender hexagon, about 3.5 to 1, widest at the head).
export function deckHalf(z) {
  if (z <= 8.4) return DECK_HALF;
  return DECK_HALF + (0.7 - DECK_HALF) * clamp((z - 8.4) / (DECK_END - 8.4));
}

// The hull's half-beam at the deck line at z: BEAM under the head, narrowing all the way forward to
// the blunt bow face, 0.75 either side of the middle at the prow (frames 02, 09); outside the
// planking its shoulders fall away to the flanks.
export function beamAt(z) {
  if (z <= FACE_Z) return BEAM;
  const u = clamp((z - FACE_Z) / (PROW - FACE_Z));
  return BEAM + (0.75 - BEAM) * u ** 1.35;
}

// The head's section over the deck: a broad low arch springing from the deck line at BEAM either
// side and rising `rise` to its crown (frames 14, 15), a superellipse of power `power`. archHalf(h) is
// its half width h over the deck.
export const ARCH = { half: BEAM, rise: 2.65, power: 2.0 };
export const archHalf = (h) => ARCH.half * Math.max(0, 1 - (clamp(h, 0, ARCH.rise) / ARCH.rise) ** ARCH.power) ** (1 / ARCH.power);
export const HEAD = { fore: FACE_Z, aft: -4.0 };  // the head runs back from its face to the drum

// The hangar gate in the face of the head: a roll-up shutter of fine lilac-grey slats in a pale-sand
// jamb (frames 14, 15), its sill on the deck.
export const GATE = { half: 1.45, low: DECK, high: DECK + 2.2, slats: 22 };
export const SILL = [0, DECK, FACE_Z];  // the middle of the gate's sill, outside: the room's origin
export const ORIGIN = SILL;


// The ribbed drum behind the head, about the long axis (frames 06, 41): purple-grey ribbing.
export const DRUM = { fore: HEAD.aft, aft: -6.4, y: 2.75, r: 2.35, ribs: 28 };

// The aft hull from the drum to the engine bar, its top a pale grey channel narrowing forward to a
// point over the drum (frames 04, 05).
export const AFT = { fore: DRUM.aft, aft: -9.4, half: 2.6, low: 0.85, top: 5.2 };

// The engine bar across the stern, the widest thing on her (frames 03, 04, 07): `half` either side,
// centred at `y`, bow-tied: `endHigh` tall round each nozzle pair from `end` outward, `high` between
// the small nozzles and `waist` at the middle, where it pinches over the hull's belly.
export const BAR = { fore: AFT.aft, aft: STERN, half: 7.2, y: 3.3, high: 1.6, waist: 1.15, end: 4.9, endHigh: 2.9 };

// Its four nozzles on the rear face, each in a six-sided housing: a large one outboard and a small one
// inboard on each side (frames 03, 04, 05, 07). Mirrored to starboard.
export const NOZZLES = [{ x: 5.77, r: 0.78 }, { x: 4.43, r: 0.5 }];

// The four fixed fins at the bar's ends, one up and one down each side, near equal (frames 03, 04, 07,
// 08): their root chord `root` along z, tapering to `tip`, swept back `rake` from root to tip in a
// curve; `up` and `down` are the tips' heights. Red lamps at the tips.
export const FINS = { x: 6.9, up: 8.02, down: 0.29, root: 2.48, tip: 0.37, rake: 1.83 };

// The two fan nacelles, one each side, joining the bar's ends: a flared bell mouth facing forward with
// a bladed fan inside, narrowing aft into the bar (frames 02, 06, 41). Mirrored to starboard.
export const NACELLES = { x: 5.78, y: BAR.y - 0.55, mouth: -5.4, r: 1.95, throat: 1.25, fan: 13 };

// The two deck cranes on top behind the head, port and starboard (frames 02, 07, 11, 14): each two
// chunky light-grey box beams side by side, `beam` [wide, deep] each, from the clamp head at `pivot`
// [z, y] forward and up to their rounded ends at `tip` [z, y], standing clear over the head's
// shoulders either side of its peak. Mirrored to starboard.
export const CRANES = { x: 2.75, pivot: [-8.7, 5.75], tip: [-3.0, 6.3], beam: [0.5, 0.78] };

// The ball turret on each bow flank at the deck edge, in a raised collar (frames 01, 09, 41).
export const TURRETS = { z: 10.8, y: DECK - 0.2, r: 0.42, collar: 0.56 };

// The dock stair on the berth beside the port bow, up to the flight deck: ground equipment, not the
// ship's (contract.md, "What it stands on"); the series shows no gangway. Its treads rise aft from its
// foot to its head, `risers` of `rise` on runs of `run`; its top platform crosses the hull's shoulder
// through the gap `gap` [z, z] in the port bulwark onto the planking.
export const DOCK = { x: [4.15, 5.05], head: 5.6, risers: 13, rise: DECK / 13, run: 0.34, top: { x: [DECK_HALF, 5.05], z: [3.35, 5.6] }, gap: [3.35, 5.6] };
DOCK.foot = DOCK.head + DOCK.risers * DOCK.run;
// The height of the dock stair's tread at z.
export const dockY = (z) => DOCK.rise * clamp(Math.ceil((DOCK.foot - z) / DOCK.run - 1e-9), 0, DOCK.risers);

// The dock cradles under her belly, ground equipment: each a pair of padded chocks across at z, their
// tops at `top`.
export const CRADLES = [{ z: 6.0, top: KEEL + 0.1 }, { z: -1.5, top: KEEL }, { z: -8.0, top: AFT.low }];

///////////////
// Heights in the room
///////////////

export const HANGAR = 0;               // the hangar's floor, the airlock's and the pathway's
export const BRIDGE = 4.75;            // the bridge and the catwalk, over the gate's 4.4 m and the bridge's floor
export const PLATFORM = 0;             // the living room's entry platform, level with the pathway and the kitchen
export const LOUNGE = -0.9;            // the living room's main floor, three steps down from the platform
export const GALLERY = LOUNGE + 2.2;   // the living room's gallery landing over its aft end, head height over the seats
export const EYE = 1.7;                // the owner's eye over the floor
export const CLIMB = 0.45;             // the highest step the feet take
export const OFF = 0.3;                // how far a floor stops short of a wall across it: its ribs and fittings stand out up to 0.15, and the eye keeps 0.15 clear of them
export const NOSE = 0.02;              // how far a tread's nosing reaches over the step below, where the plan puts the step's edge
export const SIDE = 0.15;              // how far the feet keep in from a stair's or a landing's rail
export const JAMB = 0.2;               // how far the feet keep in from a doorway's jambs as they pass through
export const AFT_OFF = 0.4;            // the hangar floor's stop short of its end wall, hung with pipes and lockers
export const SPARE = 0.16;             // how far a block reaches past what is drawn of the thing it stands for: the eye stays 0.15 clear of it
export const STEP = BRIDGE + 0.225;    // LEGACY: the old helm dais's step; remove with the LEGACY block below
export const DAIS = BRIDGE + 0.45;     // LEGACY: the old helm dais
const GATE_WALK_HALF = GATE.half * GROW - JAMB - 0.1;

///////////////
// The gate, and how the room lines up with the hull
///////////////

// The doorway is the hangar gate in the face of the head, its sill on the flight deck. It faces
// forward (`out`, a bearing in the hull). `half` and `high` are the opening's half width and height in
// hull metres; `hollow` the space behind it that shows the hangar from outside, kept inside the head.
// `storey`: the bridge and the catwalk run over the doorway (BRIDGE is over high * scale, 4.4) and are
// not the way out.
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, 0],
  out: 0,
  turn: 0,
  scale: GROW,
  half: GATE.half,
  high: GATE.high - GATE.low,
  hollow: { wide: 2 * GATE.half, high: GATE.high - GATE.low, deep: 2.0 },
  storey: true,
  shutter: { depth: 0.24, headroom: 0.15 },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Outside
///////////////

// In the hull's coordinates. The hangar deck round the hull; the dock stair's treads and its top
// platform; the planking inside the bulwarks, a hand clear of them; the gate's fixed sill; nothing
// under the hull. Where boarding brings the owner to stand: on the
// hangar deck out to port of the bow, looking up past the dock stair to the gate, the glass bay at the
// crown and the cranes behind; the way round to there from the aisle; how far away walking gets them
// out. A straight line from there to the gate runs up the stair and over its top platform, never under
// the hull, so the way up keeps the eye clear of it.
const onDeck = (x, z) => z >= FACE_Z && z <= DECK_END - 0.25 && Math.abs(x) <= deckHalf(z) - 0.2;
const onTop = (x, z) => x >= DOCK.top.x[0] - 0.25 && x <= DOCK.top.x[1] - 0.12 && z >= DOCK.top.z[0] + 0.12 && z <= DOCK.top.z[1];
const onDock = (x, z) => x >= DOCK.x[0] + 0.08 && x <= DOCK.x[1] - 0.08 && z > DOCK.top.z[1] && z <= DOCK.foot;
const underHull = (x, z) => (Math.abs(x) <= beamAt(z) + 0.1 && z >= AFT.fore - 0.1 && z <= PROW + 0.1)
  || (Math.abs(x) <= AFT.half + 0.1 && z >= AFT.aft && z <= AFT.fore)
  || (Math.abs(x) <= BAR.half + 0.2 && z >= STERN - 0.2 && z <= AFT.aft)
  || (Math.abs(Math.abs(x) - NACELLES.x) <= NACELLES.r + 0.1 && z >= AFT.aft && z <= NACELLES.mouth + 0.2);
export const PORCH = {
  stand: [7.6, EYE, 7.4],
  look: [0.6, DECK + 2.6, 1.0],
  floor(x, z) {
    if (onDock(x, z)) return dockY(z);
    if (onTop(x, z) || onDeck(x, z)) return DECK;
    if (z >= FACE_Z - 0.3 && z < FACE_Z && Math.abs(x) <= GATE_WALK_HALF / GROW) return DECK;
    if (underHull(x, z)) return null;
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, (PROW + AFT.fore) / 2], half: [BEAM + 0.1, (PROW - AFT.fore) / 2 + 0.1], high: 0.5 },     // the bow, the head and the drum, on the hangar deck
    { kind: 'rect', at: [0, (AFT.fore + AFT.aft) / 2], half: [AFT.half + 0.1, (AFT.fore - AFT.aft) / 2], high: 0.5 },  // the aft hull
    { kind: 'rect', at: [0, (STERN + AFT.aft) / 2], half: [BAR.half + 0.2, (AFT.aft - STERN) / 2 + 0.2], high: 0.5 },  // the engine bar and its fins
    ...[-1, 1].map((s) => ({ kind: 'rect', at: [s * NACELLES.x, (AFT.aft + NACELLES.mouth) / 2], half: [NACELLES.r + 0.1, (NACELLES.mouth - AFT.aft) / 2 + 0.2], high: 0.5 })),  // the nacelles
  ],
  via: [[11, EYE, 15], [9.6, EYE, 10.6]],
  away: 20,
  hint: 'Climb the dock stair to the flight deck, or press F to raise the hangar gate',
};

///////////////
// The helm and the other seats
///////////////

// Jet's seat at the helm, in the room: on the bridge's centreline behind the mustard console, its eye
// 1.2 m over the floor, looking straight out through the middle pane and down over the flight deck
// (frames 23, 25). `stand` is beside it to port.
export const HELM = {
  eye: [0, BRIDGE + 1.2, -2.4],
  look: [0, BRIDGE + 1.2 - 20.4 * Math.tan(0.18), 18],
  stand: [0.95, BRIDGE, -2.75],
};
// The same seat in the hull, for the view from the bridge before anyone is inside.
export const HULL_SEAT = { eye: toShip(HELM.eye), look: toShip(HELM.look), keepHull: true, light: { color: '#FFD9A8', intensity: 1.05 } };

// The starboard couch: stretched out on it like Spike, low and leaning back, looking forward past the
// end of the table at the TV. `stand` is off its aft end.
export const COUCH = { eye: [-1.6, LOUNGE + 0.95, -36.9], look: [1.6, LOUNGE + 0.8, -32.1], stand: [-1.6, LOUNGE, -38.25] };

// Spike's cockpit in the Swordfish II: its floor (a seat of its own, never walked to), the eye in the
// round pod, looking forward out of the gate, and where the owner stands up beside it in the aisle.
export const SWORDFISH_SEAT = { floor: 1.6, eye: [-3.15, 2.75, -5.65], look: [-3.15, 2.55, 16.0], stand: [-0.75, HANGAR, -5.65] };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the eye
// is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; `facing`
// 1 for a seat looking forward, -1 for one looking aft.
export const seatBlocks = ([x, z], wide = 0.6, facing = 1) => [
  { at: [x, z - facing * 0.2], half: [wide / 2 + 0.1, 0.15] },
  { at: [x, z + facing * 0.195], half: [wide / 2 + 0.1, 0.145] },
  { at: [x - wide / 2 + 0.03, z], half: [0.15, 0.07] },
  { at: [x + wide / 2 - 0.03, z], half: [0.15, 0.07] },
];

///////////////
// The bridge's glass bay
///////////////

// Three tall panes, the middle one square across the bridge's front, the outer two raked back from
// its edges (frames 23, 24, 27), each with a wheel frame inside it: a ring of radius `ring`, a bar
// across and a hub. In the room: the sill and the head over the bridge floor, each pane leaning back
// `rake` from its sill to its head, the middle pane's head notched down in a V to `notch` at its
// middle, under the hood (frame 24). `corners` are the bay's plan at the sill, starboard to port.
export const BAY = {
  sill: BRIDGE + 0.41,
  head: BRIDGE + 2.7,
  notch: BRIDGE + 1.93,
  rake: 0.68,
  ring: 0.9,
  corners: [[-3.1, -0.8], [-1.2, 0.6], [1.2, 0.6], [3.1, -0.8]],
};
// Each pane's four corners [x, y, z] in the room: lower starboard, lower port, upper port, upper
// starboard, the upper ones pulled back `rake` toward the room.
export const PANES = BAY.corners.slice(0, -1).map(([ax, az], i) => {
  const [bx, bz] = BAY.corners[i + 1];
  const l = Math.hypot(bx - ax, bz - az);
  const [nx, nz] = [(bz - az) / l, -(bx - ax) / l];  // across the pane, toward the room
  const top = (x, z) => [x + nx * BAY.rake, BAY.head, z + nz * BAY.rake];
  return [[ax, BAY.sill, az], [bx, BAY.sill, bz], top(bx, bz), top(ax, az)];
});
const notchFraction = (BAY.notch - BAY.sill) / (BAY.head - BAY.sill);
export const BAY_NOTCH = [0, BAY.notch, BAY.corners[1][1] - BAY.rake * notchFraction];
// The hull uses the same glazing, including its centre notch, at hull scale.
export const HULL_PANES = PANES.map((pane, i) => {
  const [a, b, c, d] = pane;
  return (i === 1 ? [a, b, c, BAY_NOTCH, d] : pane).map(toShip);
});
// The band as the old bridge read it: its sill and head, a post's width, the posts' x, and how far
// forward the middle pane is at room height y.
export const BAND = {
  sill: BAY.sill,
  head: BAY.head,
  post: 0.16,
  posts: BAY.corners.map(([x]) => x),
  zAt: (y) => BAY.corners[1][1] - (BAY.rake * (y - BAY.sill)) / (BAY.head - BAY.sill),
};

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers. `half` is half the size along x and z; a facing is a yaw as above.
// The hangar's vault rises higher than the head's low step outside: she is bigger on the inside there,
// as the series draws her, so the bridge still stands in its crown.
const VAULT = 8.1;
const NEW = {
  // hangar.js: the hangar, the head's own ribbed vault grown by GROW (frames 16, 19, 22), its gate from
  // inside, the three craft, the catwalk and its stair, the props, and the airlock.
  hangar: { x: [-ARCH.half * GROW, ARCH.half * GROW], fore: 0, aft: -20.0, rise: VAULT, power: 2.6, roof: VAULT, ribs: 1.0, floor: 6.9 },  // the vault's feet, its ends, its crown; a rib every `ribs`; the floor's half width
  under: { x: [-3.1, 3.1], z: [0, -6.0], low: BRIDGE - 0.15 },                                  // the bridge's underside over the forward end
  gate: { half: GATE.half * GROW, high: (GATE.high - GATE.low) * GROW },                        // the gate from inside
  gateBox: [-3.7, 1.3, -0.15],                                                                   // the gate's grey control box on the face wall, starboard of the gate
  // Each craft's `parts` are what is drawn of it under head height, as x and z spans about its `at`:
  // its blocks are these, SPARE wider. The Swordfish's part marked `seat` holds Spike's cockpit.
  swordfish: { at: [-3.15, -8.05], facing: Math.PI, parts: [                                    // Spike's Swordfish II, nose to the gate, wings folded up over it
    { x: [-0.44, 0.44], z: [3.52, 5.85] },                                                       // the red nose
    { x: [-1.31, 1.31], z: [-0.49, 3.53], seat: true },                                          // the pod, the folded wings' roots and the gear
    { x: [-0.70, 0.70], z: [-1.03, -0.49] },                                                     // the engine block
  ] },
  hammerhead: { at: [2.9, -7.75], facing: Math.PI, parts: [                                     // Jet's Hammerhead, nose to the gate, beside the catwalk
    { x: [-0.91, 0.91], z: [3.05, 4.51] },                                                       // the amber bubble and its collar
    { x: [-1.94, 1.94], z: [-3.54, 3.06] },                                                      // the hull, the pods and the claw arm
    { x: [-0.67, 0.67], z: [-4.07, -3.53] },                                                     // the tail
  ] },
  harpoon: [2.9, 2.2, -4.35],                                                                    // the root of its claw arm, folded along its flank at rest
  redtail: { at: [-3.0, -15.95], facing: Math.PI, parts: [                                      // Faye's Redtail, behind the Swordfish
    { x: [-1.30, 1.30], z: [-2.21, 2.31] },                                                      // the body and its wings
  ] },
  bank: { at: [-3.6, 6.04, -7.93], ranks: [5, 5, 4], pitch: 0.62 },                                // the overhead bank of 14 round lamps over the Swordfish, aft of the bridge housing
  hangarLamps: [[-1.25, 6.9, -7.85], [-1.25, 6.9, -10.45], [-6.0, 3.6, -12.4]],                 // two under the bank, the hanging lamp in the ladder corner; a fourth is free
  bench: { at: [-6.4, -3.6], half: [0.3, 1.0], top: 0.85, ein: [-6.4, 0.85, -3.9] },            // the grey workbench on the starboard wall, Ein lying on it
  drums: { at: [-6.35, -1.6], r: 0.36 },                                                          // the rusty drum forward of it
  ladder: { at: [-6.95, -12.4], top: 5.2 },                                                       // the steel ladder up the curved starboard wall to a hatch
  crate: { at: [-6.35, -11.0], half: [0.4, 0.5] },                                               // the dark strapped crate
  cage: { at: [-6.35, -14.8], half: [0.45, 0.45] },                                              // the mesh cage
  lockers: { x: [5.7, 6.35], z: [-14.6, -18.8] },                                                // the lockers along the port wall aft, behind the stair
  stair: { x: [4.0, 5.0], foot: -18.4, head: -13.3, risers: 17, rise: BRIDGE / 17, run: 0.3 },   // up the port side to the catwalk, rising forward
  catwalk: { x: [3.9, 5.0], z: [-4.4, -13.3] },                                                   // along the port side over the Hammerhead, at BRIDGE
  landing: { x: [2.6, 5.0], z: [-4.4, -5.6] },                                                    // across from the catwalk to the bridge's port door
  airlockDoor: { at: [-5.9, -20.0], r: 1.15 },                                                    // the round porthole door in the end wall
  airlock: { x: [-7.2, -4.6], z: [-20.0, -22.8], ceiling: 2.6, hatch: [-5.9, 1.2, -22.8], r: 0.85 },  // the chamber, and its outer hatch in the red bulkhead
  // bridge.js: the bridge in the crown of the head.
  bridge: { x: [-3.1, 3.1], fore: 0.6, aft: -6.0, roof: BRIDGE + 2.9, side: 2.6, flare: -1.6 },     // widest at the bay; the side walls at `side` aft of `flare`
  helmConsole: { at: [0, -1.45], half: [0.75, 0.3], top: BRIDGE + 0.95 },                         // the mustard console before the helm: two slabs, a ribbed seam, red lamps
  consoles: { at: [0, 0.18], half: [1.05, 0.22], top: BRIDGE + 0.5 },                             // the low console along the middle pane's foot, its four screens
  grid: { at: [-2.0, -3.4], half: [0.45, 0.9], top: BRIDGE + 0.95, knob: [-1.75, BRIDGE + 1.05, -2.75] },  // the mustard console with the glowing grid in its top, and its dome knob
  screens: { x: -2.05, y: BRIDGE + 2.15, z: [-2.6, -3.4, -4.2], wide: 0.75, tall: 0.55 },        // the three blue screens hung overhead in a row over it, facing port
  stool: { at: [-1.15, -4.2], r: 0.26 },                                                          // the red-seated stool with its ring foot rest
  bridgeDoor: { at: [2.6, -5.0], wide: 1.0, tall: 2.0 },                                          // the octagonal hatch in the port wall, its round door swung open
  bridgeLamps: [[0, BRIDGE + 2.75, -2.6], [-2.0, BRIDGE + 2.7, -3.4], [1.6, BRIDGE + 2.6, -5.0]],  // over the helm, over the grid console, by the door
  // living.js: the pathway tube, the kitchen off it, the living room and its gallery.
  pathway: { x: 0, fore: -20.0, aft: -30.0, r: 1.7, axis: 1.2, walk: 1.2, span: 1.4, hoops: 1.0 },  // the tube, its floor's half width at y 0, its doors' width, a ribbed hoop every `hoops`
  round: { r: 1.25, y: 1.0 },                                                                      // every round doorway: its radius and its middle over the floor
  kitchenDoor: { at: [1.8, -27.4], x: 1.8, z: -27.4, wide: 1.2 },                                  // the round door in the tube's port wall
  kitchen: { x: [1.9, 6.7], z: [-25.2, -29.6], ceiling: 2.6 },
  stove: { at: [4.4, -29.2], half: [0.7, 0.32] },                                                 // the range against the aft wall
  counter: { at: [6.3, -27.3], half: [0.32, 1.7] },                                               // the steel counter and the sink along the port wall
  fridge: { at: [2.65, -29.2], half: [0.4, 0.32] },                                               // the white fridge
  kitchenTable: { at: [4.5, -26.5], half: [0.45, 0.45], chairs: 0.35 },
  kitchenLamps: [[4.3, 2.45, -27.4], [4.4, 1.05, -29.0]],                                         // the tube light; the stove's flame
  living: { x: [-3.2, 3.2], fore: -30.0, aft: -41.0, edge: -32.4, ceiling: 3.4 },                 // walls, close round the seats; the platform's edge; the low ceiling over both floors
  livingStair: { x: [-3.0, -1.9], top: -32.4, foot: -33.3, risers: 3, rise: 0.3, run: 0.3 },      // the steps down from the platform, starboard, falling aft
  couch: { at: [-1.6, -36.6], half: [0.45, 1.1], facing: -Math.PI / 2 },                         // the starboard couch, facing port across the table
  couch2: { at: [1.6, -36.6], half: [0.45, 1.0], facing: Math.PI / 2 },                          // the port couch, facing starboard
  table: { at: [0, -36.6], half: [0.42, 0.95], top: LOUNGE + 0.5 },                               // the long grey steel box table between them
  armchair: { at: [0, -38.9], half: [0.45, 0.42], facing: Math.PI },                             // the armchair at its aft end, facing the TV
  tv: { at: [0, -34.5], r: 0.42, half: [0.4, 0.3], tall: 1.2, facing: 0 },                       // the tall dark-grey set at its fore end, its screen aft
  cabinets: [{ x: [2.65, 3.2], z: [-33.2, -39.4] }, { x: [-3.2, -2.65], z: [-34.2, -39.4] }],     // the built-in grey cabinets tight behind the couches
  bonsai: [2.92, LOUNGE + 0.92, -35.4],                                                           // Jet's bonsai, on the port cabinet
  galleryStair: { z: [-40.0, -41.0], foot: -2.2, head: 0.6, risers: 9, rise: (GALLERY - LOUNGE) / 9, run: 0.31 },  // the wooden stair along the aft wall, rising to port
  gallery: { x: [0.6, 3.2], z: [-39.6, -41.0] },                                                  // the landing at GALLERY, its wooden rail along the room
  hatch: { at: [1.95, GALLERY, -41.0], wide: 1.4, tall: 1.8, lamp: [1.95, GALLERY + 1.95, -40.95] },  // the octagonal hatch on the landing, its spoked wheel door, the round lamp over it
  livingLamps: [[0, LOUNGE + 2.9, -36.6], [1.95, GALLERY + 1.95, -40.7], [-2.8, 1.4, -31.0]],      // the pool over the couches, the round lamp, the teal spill by the platform
};

// LEGACY: what the old part files read and the rebuilt ones do not, kept only so hangar.js, living.js
// and bridge.js as they stood keep loading until each is rebuilt to the plan above. Remove this block,
// STEP and DAIS once the last of them is rebuilt.
const LEGACY = {
  door: { x: [1.6, 2.6], z: -6.0 },
  hoist: { rail: -12.0, hook: [-0.9, 6.4, -12.0] },
  ein: { at: [4.3, -40.2], half: [0.5, 0.4] },
  fan: [-1.6, LOUNGE + 3.6, -36.6],
  chart: { at: [1.6, -4.4], half: [0.4, 0.3] },
  comms: { at: [-2.2, -3.4], half: [0.3, 0.7], screen: [-2.5, BRIDGE + 1.85, -3.4] },
  dais: { x: [-0.8, 0.8], z: [-1.9, -3.2], step: 0.3 },
  handset: [0.7, BRIDGE + 1.0, -1.5],
  notices: [0, BRIDGE + 1.55, -5.95],
  radar: { at: [-2.0, -1.6], half: [0.35, 0.4] },
};

export const LAYOUT = { ...LEGACY, ...NEW };

// The sessions are shown on the middle of the three overhead screens.
export const MONITOR = [NEW.screens.x, NEW.screens.y, NEW.screens.z[1]];

///////////////
// Floors
///////////////

const PI_ = Math.PI;
const box = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2] });
const rect = (at, half) => ({ kind: 'rect', at, half });
// A block round a thing drawn `half` about `at`, reaching SPARE past it.
const hold = (at, half) => rect(at, half.map((h) => h + SPARE));
// A block round a thing drawn from x0 to x1 and z0 to z1.
const spans = ({ x, z }) => hold([(x[0] + x[1]) / 2, (z[0] + z[1]) / 2], [Math.abs(x[1] - x[0]) / 2, Math.abs(z[0] - z[1]) / 2]);
// A craft's parts in the room: each drawn x and z span moved to where the craft stands.
export const craftParts = ({ at: [ax, az], parts }) => parts.map(({ x, z, seat }) => ({ x: x.map((v) => ax + v), z: z.map((v) => az + v), seat: !!seat }));

// A block from x0 to x1 and z0 to z1 with a hole `g` either side of a seated eye at [ex, ez] in it,
// as four blocks round the hole: the eye is over the floor though the feet cannot reach it.
function pierced(x0, x1, z0, z1, [ex, ez], g = 0.06) {
  const [xa, xb, za, zb] = [Math.min(x0, x1) - SPARE, Math.max(x0, x1) + SPARE, Math.min(z0, z1) - SPARE, Math.max(z0, z1) + SPARE];
  return [box(xa, xb, za, ez - g), box(xa, xb, ez + g, zb), box(xa, ex - g, ez - g, ez + g), box(ex + g, xb, ez - g, ez + g)];
}

// A stair's tread height: the number of treads whose edge (NOSE short of its riser) lies behind u,
// from the foot `from` with `run` a tread, up to `most`.
const treads = (u, from, run, most) => Math.min(most, Math.max(0, Math.floor((u - from + NOSE) / run) + 1));

// The catwalk stair, rising forward from its foot on the hangar floor to the catwalk: the height of
// its tread at z.
const G = NEW.stair;
export const catwalkY = (z) => G.rise * treads(z, G.foot, G.run, G.risers);
export const galleryY = catwalkY;

// The living room's steps, falling aft from the platform's edge to the main floor: its treads, each
// edged with a nosing over the one below, and the platform's own edge for the top step.
const L = NEW.livingStair;
const LOW = L.top - (L.risers - 1) * L.run;  // where the lowest tread's riser stands on the main floor
export const livingStairY = (z) => (z >= L.top ? PLATFORM : LOUNGE + L.rise * treads(z, LOW, L.run, L.risers - 1));
const UNDER_STEPS = L.top - L.run * Math.floor((PLATFORM - LOUNGE - 0.2) / L.rise + 1e-9) - NOSE - 0.03;  // past where those steps stand 0.2 m over the main floor

// The gallery stair along the aft wall, rising toward port from its foot on the main floor to the
// landing: its tread height at x, and where it first stands 0.2 m over the main floor.
const GS = NEW.galleryStair;
export const galleryStairY = (x) => LOUNGE + GS.rise * treads(x, GS.foot, GS.run, GS.risers);
const UNDER_GALLERY = GS.foot + GS.run * (Math.ceil(0.2 / GS.rise - 1e-9) - 1) - NOSE - 0.03;

const H = NEW.hangar;
const SF = NEW.swordfish;
const P = NEW.pathway;
const K = NEW.kitchen;
const LV = NEW.living;
const BR = NEW.bridge;
const AL = NEW.airlock;
const KD = NEW.kitchenDoor;
const AD = NEW.airlockDoor;
const BD = NEW.bridgeDoor;
const FACE_FITTINGS = -0.8;     // where the floor outside the gate's opening starts: the jamb ribs, the conduit and the lamps stand out of the face wall to z -0.4
const FLOOR = H.aft + AFT_OFF;  // where the hangar floor stops short of the end wall

// The bridge floor's outline, inside its walls: along the bay across the front, flaring to its widest
// at the outer panes' rear edges, then the side walls aft.
const inset = (x, by) => Math.sign(x) * (Math.abs(x) - by);
const BRIDGE_FLOOR = [
  [-0.95, BAY.corners[1][1] - OFF - 0.16],
  [0.95, BAY.corners[2][1] - OFF - 0.16],
  [inset(BAY.corners[3][0], OFF + 0.54), BAY.corners[3][1] - 0.18],
  [inset(BR.side, OFF), BR.flare],
  [inset(BR.side, OFF), BR.aft + OFF],
  [-inset(BR.side, OFF), BR.aft + OFF],
  [-inset(BR.side, OFF), BR.flare],
  [inset(BAY.corners[0][0], OFF + 0.54), BAY.corners[0][1] - 0.18],
];

///////////////
// The areas, by the file that hands them on
///////////////

export const AREAS = {
  hangar: [
    {
      id: 'hangar',
      name: 'The hangar',
      zone: 'hangar',
      budget: 38800,
      lights: 4,
      spawn: { at: [0, HANGAR, -1.2], facing: 0 },
      shapes: [
        // The floor, cut away under the catwalk stair, and a fixed strip running past the sill.
        // Spike's cockpit has a floor of its own the feet never reach.
        { ...box(-H.floor, H.floor, FACE_FITTINGS, FLOOR), y: HANGAR, holes: [box(G.x[0] - 0.25, H.floor + 0.1, G.foot - NOSE - 0.03, G.head + 0.05)] },
        { ...box(-GATE_WALK_HALF, GATE_WALK_HALF, 0.45, FACE_FITTINGS - 0.01), y: HANGAR },
        { ...rect([SWORDFISH_SEAT.eye[0], SWORDFISH_SEAT.eye[2]], [0.3, 0.3]), y: SWORDFISH_SEAT.floor },
      ],
      blocks: [
        ...craftParts(SF).flatMap((p) => (p.seat ? pierced(p.x[0], p.x[1], p.z[0], p.z[1], [SWORDFISH_SEAT.eye[0], SWORDFISH_SEAT.eye[2]]) : [spans(p)])),
        ...craftParts(NEW.hammerhead).map(spans),
        ...craftParts(NEW.redtail).map(spans),
        hold(NEW.bench.at, NEW.bench.half),
        { at: NEW.drums.at, r: NEW.drums.r + SPARE },
        hold(NEW.crate.at, NEW.crate.half),
        hold(NEW.cage.at, NEW.cage.half),
        spans(NEW.lockers),
      ],
      anchors: {
        gate: { at: [0, HANGAR, -1.2], facing: 0 },
        stair: { at: [(G.x[0] + G.x[1]) / 2, HANGAR, FLOOR + 0.12], facing: PI_ },
        swordfish: { at: SWORDFISH_SEAT.stand, facing: PI_ / 2 },
        bench: { at: [-5.75, HANGAR, -3.6], facing: PI_ / 2 },
        aisle: { at: [0, HANGAR, -10.0], facing: 0 },
        airlock: { at: [AD.at[0], HANGAR, FLOOR + 0.1], facing: 0 },
      },
    },
    {
      id: 'catwalk',
      name: 'The catwalk',
      zone: 'hangar',
      budget: 4100,
      lights: 0,
      spawn: { at: [4.45, BRIDGE, -9.0], facing: PI_ },
      shapes: [
        // The stair inside its rails, running on over the catwalk's end; the catwalk inside its rails;
        // the landing across to the bridge's door.
        { ...box(G.x[0] + SIDE, G.x[1] - SIDE, G.foot - NOSE - 0.05, G.head + 0.45), floor: (x, z) => catwalkY(z) },
        { ...box(NEW.catwalk.x[0] + SIDE, NEW.catwalk.x[1] - SIDE, NEW.catwalk.z[1] - 0.02, NEW.catwalk.z[0] - SIDE), y: BRIDGE },
        { ...box(NEW.landing.x[0] + 0.02, NEW.catwalk.x[0] + SIDE + 0.05, NEW.landing.z[1] + SIDE, NEW.landing.z[0] - SIDE), y: BRIDGE },
      ],
      anchors: { catwalk: { at: [4.45, BRIDGE, -9.0], facing: PI_ }, door: { at: [3.3, BRIDGE, BD.at[1]], facing: PI_ / 2 } },
    },
    {
      id: 'airlock',
      name: 'The airlock',
      zone: 'airlock',
      budget: 4200,
      lights: 1,
      spawn: { at: [AD.at[0], HANGAR, -21.4], facing: 0 },
      shapes: [
        { ...box(AL.x[0] + OFF, AL.x[1] - OFF, AL.z[0] - OFF, AL.z[1] + OFF), y: HANGAR },
        { ...box(AD.at[0] - 0.7 + JAMB, AD.at[0] + 0.7 - JAMB, FLOOR + 0.01, AL.z[0] - OFF - 0.01), y: HANGAR },
      ],
      anchors: { hatch: { at: [AL.hatch[0], HANGAR, AL.z[1] + OFF + 0.4], facing: 0 } },
    },
  ],
  bridge: [
    {
      id: 'bridge',
      name: 'The bridge',
      zone: 'bridge',
      budget: 24000,
      lights: 3,
      spawn: { at: [1.0, BRIDGE, -4.6], facing: PI_ },
      shapes: [
        // The floor inside the bay and the walls; the strip through the port door from the landing.
        { kind: 'poly', points: BRIDGE_FLOOR, y: BRIDGE },
        { ...box(BR.side - OFF - 0.01, BR.side + OFF + 0.01, BD.at[1] + BD.wide / 2 - JAMB, BD.at[1] - BD.wide / 2 + JAMB), y: BRIDGE },
      ],
      blocks: [
        ...pierced(-0.32, 0.32, -2.15, -2.75, [HELM.eye[0], HELM.eye[2]]),  // the helm seat as drawn
        hold(NEW.helmConsole.at, NEW.helmConsole.half),
        hold(NEW.consoles.at, NEW.consoles.half),
        hold(NEW.grid.at, NEW.grid.half),
        { at: NEW.stool.at, r: NEW.stool.r + SPARE },
      ],
      anchors: {
        helm: { at: HELM.stand, facing: PI_ },
        door: { at: [1.9, BRIDGE, BD.at[1]], facing: PI_ / 2 },
        grid: { at: [-1.1, BRIDGE, -3.2], facing: PI_ / 2 },
      },
    },
  ],
  living: [
    {
      id: 'pathway',
      name: 'The pathway',
      zone: 'pathway',
      budget: 11000,
      lights: 1,
      spawn: { at: [P.x, PLATFORM, -24.0], facing: 0 },
      shapes: [{ ...box(P.x - P.span / 2 + JAMB, P.x + P.span / 2 - JAMB, FLOOR + 0.01, LV.fore - OFF - 0.01), y: PLATFORM }],
      anchors: { middle: { at: [P.x, PLATFORM, -24.0], facing: 0 } },
    },
    {
      id: 'kitchen',
      name: 'The kitchen',
      zone: 'kitchen',
      budget: 19000,
      lights: 2,
      spawn: { at: [3.4, PLATFORM, -27.4], facing: -PI_ / 2 },
      shapes: [
        { ...box(K.x[0] + OFF, K.x[1] - OFF, K.z[0] - OFF, K.z[1] + OFF), y: PLATFORM },
        { ...box(P.x + P.span / 2 - JAMB - 0.05, K.x[0] + OFF + 0.01, KD.z + KD.wide / 2 - JAMB, KD.z - KD.wide / 2 + JAMB), y: PLATFORM },
      ],
      blocks: [
        hold(NEW.stove.at, NEW.stove.half),
        hold(NEW.counter.at, NEW.counter.half),
        hold(NEW.fridge.at, [NEW.fridge.half[0], NEW.fridge.half[1] + 0.05]),  // and its door's handle
        hold(NEW.kitchenTable.at, NEW.kitchenTable.half.map((h) => h + NEW.kitchenTable.chairs)),
      ],
      anchors: { stove: { at: [4.4, PLATFORM, -28.3], facing: 0 } },
    },
    {
      id: 'living',
      name: 'The living room',
      zone: 'living',
      budget: 52000,
      lights: 3,
      spawn: { at: [P.x, PLATFORM, -30.9], facing: 0 },
      shapes: [
        // The platform at the pathway's door; the main floor four steps down, cut away under the steps
        // and under the gallery stair where they stand 0.2 m over it; the steps.
        { ...box(LV.x[0] + OFF, LV.x[1] - OFF, LV.fore - OFF, LV.edge + OFF), y: PLATFORM },
        { ...box(LV.x[0] + OFF, LV.x[1] - OFF, LV.edge - OFF, LV.aft + OFF), y: LOUNGE, holes: [box(L.x[0] - 0.25, L.x[1] + 0.25, L.top, UNDER_STEPS), box(UNDER_GALLERY, GS.head + 0.6, GS.z[0] + 0.25, LV.aft)] },
        { ...box(L.x[0] + SIDE, L.x[1] - SIDE, L.top + OFF + 0.01, L.foot), floor: (x, z) => livingStairY(z) },
      ],
      blocks: [
        ...pierced(NEW.couch.at[0] - NEW.couch.half[0], NEW.couch.at[0] + NEW.couch.half[0], NEW.couch.at[1] - NEW.couch.half[1], NEW.couch.at[1] + NEW.couch.half[1], [COUCH.eye[0], COUCH.eye[2]]),
        hold(NEW.couch2.at, NEW.couch2.half),
        hold(NEW.table.at, NEW.table.half),
        hold(NEW.armchair.at, NEW.armchair.half),
        hold(NEW.tv.at, NEW.tv.half),
        ...NEW.cabinets.map(spans),
      ],
      anchors: {
        platform: { at: [P.x, PLATFORM, -30.9], facing: 0 },
        couch: { at: COUCH.stand, facing: PI_ / 2 },
        tv: { at: [0, LOUNGE, -38.0], facing: PI_ },
        bonsai: { at: [2.2, LOUNGE, -34.7], facing: -PI_ / 2 },
      },
    },
    {
      id: 'gallery',
      name: 'The gallery',
      zone: 'living',
      budget: 11000,
      lights: 0,
      spawn: { at: [2.7, GALLERY, -40.3], facing: 0 },
      shapes: [
        // The wooden stair inside its rail and the wall, running on over the landing's end; the landing
        // inside its rail.
        { ...box(GS.foot - NOSE - 0.05, GS.head + 0.45, GS.z[0] - SIDE, GS.z[1] + OFF), floor: (x) => galleryStairY(x) },
        { ...box(NEW.gallery.x[0], NEW.gallery.x[1] - OFF, NEW.gallery.z[0] - SIDE, NEW.gallery.z[1] + OFF), y: GALLERY },
      ],
      anchors: { hatch: { at: [2.7, GALLERY, -40.3], facing: 0 } },
    },
  ],
};

// The doorways, under the file that hands each on; `at` is the middle of the sill, `facing` the way
// through from the first area to the second. Which file draws each frame is in design.md.
export const DOORWAYS = {
  hangar: [
    { id: 'bridge-door', between: ['catwalk', 'bridge'], at: [BD.at[0], BRIDGE, BD.at[1]], span: [BD.wide, BD.tall], facing: PI_ / 2 },
    { id: 'pathway-fore', between: ['hangar', 'pathway'], at: [P.x, HANGAR, H.aft], span: [P.span, 2.25], facing: 0 },
    { id: 'airlock-door', between: ['hangar', 'airlock'], at: [AD.at[0], HANGAR, AD.at[1]], span: [1.4, 2.2], facing: 0 },
  ],
  bridge: [],
  living: [
    { id: 'pathway-aft', between: ['pathway', 'living'], at: [P.x, PLATFORM, P.aft], span: [P.span, 2.25], facing: 0 },
    { id: 'kitchen-door', between: ['pathway', 'kitchen'], at: [KD.x, PLATFORM, KD.z], span: [KD.wide, 2.2], facing: -PI_ / 2 },
  ],
};

// Living's rebuilt joins. The former layout remains available to the other round-two parts.
const mirrorGalley = ({ at: [x, z], ...fitting }) => ({ ...fitting, at: [-x, z] });
const livingAft = -38.65;
const livingShift = livingAft - LV.aft;
const towardPit = ([x, y, z]) => [x, y, z + livingShift];
export const LIVING_LAYOUT = {
  ...LAYOUT,
  kitchenDoor: { ...KD, at: [-KD.x, KD.z], x: -KD.x },
  kitchen: { ...K, x: K.x.map((x) => -x) },
  stove: mirrorGalley(NEW.stove),
  counter: mirrorGalley(NEW.counter),
  fridge: mirrorGalley(NEW.fridge),
  kitchenTable: mirrorGalley(NEW.kitchenTable),
  kitchenLamps: NEW.kitchenLamps.map(([x, y, z]) => [-x, y, z]),
  living: { ...LV, aft: livingAft, ceiling: 3.48 },
  couch: { at: [1.02, -37.18], half: [1.08, 0.45], facing: 0 },
  couch2: { at: [1.07, -34.46], half: [1.06, 0.42], facing: PI_ },
  table: { at: [1.04, -35.78], half: [1.03, 0.42], top: LOUNGE + 0.55 },
  armchair: { at: [-0.66, -35.78], half: [0.42, 0.43], facing: PI_ / 2 },
  tv: { ...NEW.tv, at: [-0.60, -33.94], tall: 0.98 },
  cabinets: [{ x: [2.65, 3.2], z: [-34.1, -36.2] }, { x: [-3.2, -2.65], z: [-34.7, -36.7] }],
  bonsai: [2.91, LOUNGE + 0.92, -35.22],
  galleryStair: { ...GS, z: GS.z.map((z) => z + livingShift) },
  gallery: { ...NEW.gallery, z: NEW.gallery.z.map((z) => z + livingShift) },
  hatch: { ...NEW.hatch, at: towardPit(NEW.hatch.at), lamp: [2.77, GALLERY + 1.94, livingAft + 0.05] },
  livingLamps: [[0.85, 2.58, -35.7], [2.56, 3.12, livingAft + 0.75], [-2.42, 1.46, -31.9]],
};

export const LIVING_COUCH = {
  eye: [1.24, LOUNGE + 0.98, -37.04],
  look: [-0.60, LOUNGE + 0.72, -33.94],
  stand: [-0.4, LOUNGE, -37.02],
};

const [tubeArea, galleyArea, pitArea, upperArea] = AREAS.living;
const { living: pit, kitchen: galley, kitchenDoor: galleyDoor, couch: couchAft, galleryStair: pitStair, gallery: pitGallery } = LIVING_LAYOUT;
const reflectFacing = ({ at: [x, y, z], facing }) => ({ at: [-x, y, z], facing: -facing });
export const LIVING_AREAS = [
  tubeArea,
  {
    ...galleyArea,
    spawn: reflectFacing(galleyArea.spawn),
    anchors: { stove: reflectFacing(galleyArea.anchors.stove) },
    shapes: [
      { ...box(galley.x[0] - OFF, galley.x[1] + OFF, galley.z[0] - OFF, galley.z[1] + OFF), y: PLATFORM },
      { ...box(P.x - P.span / 2 + JAMB + 0.05, galley.x[0] - OFF - 0.01, galleyDoor.z + galleyDoor.wide / 2 - JAMB, galleyDoor.z - galleyDoor.wide / 2 + JAMB), y: PLATFORM },
    ],
    blocks: galleyArea.blocks.map((shape) => ({ ...shape, at: [-shape.at[0], shape.at[1]] })),
  },
  {
    ...pitArea,
    shapes: [pitArea.shapes[0], {
      ...box(pit.x[0] + OFF, pit.x[1] - OFF, pit.edge - OFF, pit.aft + OFF),
      y: LOUNGE,
      holes: [pitArea.shapes[1].holes[0], box(UNDER_GALLERY, pitStair.head + 0.6, pitStair.z[0] + 0.25, pit.aft)],
    }, pitArea.shapes[2]],
    blocks: [
      ...pierced(couchAft.at[0] - couchAft.half[0], couchAft.at[0] + couchAft.half[0], couchAft.at[1] - couchAft.half[1], couchAft.at[1] + couchAft.half[1], [LIVING_COUCH.eye[0], LIVING_COUCH.eye[2]]),
      ...['couch2', 'table', 'armchair', 'tv'].map((name) => hold(LIVING_LAYOUT[name].at, LIVING_LAYOUT[name].half)),
      ...LIVING_LAYOUT.cabinets.map(spans),
    ],
    anchors: {
      ...pitArea.anchors,
      couch: { at: LIVING_COUCH.stand, facing: PI_ / 2 },
      tv: { at: [-1.35, LOUNGE, -34.45], facing: PI_ },
      bonsai: { at: [2.3, LOUNGE, -35.18], facing: -PI_ / 2 },
    },
  },
  {
    ...upperArea,
    spawn: { ...upperArea.spawn, at: towardPit(upperArea.spawn.at) },
    shapes: [
      { ...box(pitStair.foot - NOSE - 0.05, pitStair.head + 0.45, pitStair.z[0] - SIDE, pitStair.z[1] + OFF), floor: (x) => galleryStairY(x) },
      { ...box(pitGallery.x[0], pitGallery.x[1] - OFF, pitGallery.z[0] - SIDE, pitGallery.z[1] + OFF), y: GALLERY },
    ],
    anchors: { hatch: { ...upperArea.anchors.hatch, at: [1.25, GALLERY, livingAft + 0.8] } },
  },
];

export const LIVING_DOORWAYS = [DOORWAYS.living[0], {
  ...DOORWAYS.living[1], at: [galleyDoor.x, PLATFORM, galleyDoor.z], facing: PI_ / 2,
}];

///////////////
// Budgets
///////////////

// Each file and the most triangles it may add, all its zones together; what is hung round the hull
// outside while boarding; and the most any zone with the zones through its doorways may hold.
export const BUDGET = {
  hangar: 45500,  // the hangar, the catwalk and the airlock
  bridge: 24000,
  living: 90000,  // the pathway, the kitchen, the living room and the gallery
  entry: 2500,
  seen: 130000,
};
// The hull, ground equipment included: contract.md allows 12,000.
export const HULL_BUDGET = 11500;

// The hull's own extent, for the tests.
export const HULL = { prow: PROW, stern: STERN, deck: DECK };
