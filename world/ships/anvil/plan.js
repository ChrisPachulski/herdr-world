// Anvil's floor plan: the lines of its hull, how its rooms line up with them, where the owner stands
// outside, the doorway at the head of the ramp, and every area, doorway, block and fitting of the
// inside. Every file in this folder reads its measurements from here and none changes them. The
// areas and doorways are written here under the file that builds each (AREAS.ramp, AREAS.bay,
// AREAS.deck); that file hands them on as its own AREAS and DOORWAYS, and anvil.js puts them
// together. The hull files (hull.js, drive.js and the stern in ramp.js) build to the same lines.
//
// The hull's coordinates: metres at true size, the nose toward +z, port (the craft's own left)
// toward +x, the hangar deck at y = 0. The room's coordinates are the hull's moved down by DECK so
// the bay's floor is at y = 0: x and z are the same in both (toRoom and toShip below). A facing is
// a yaw: 0 looks toward -z (aft), PI looks toward +z (forward), PI / 2 toward -x, -PI / 2 toward +x.
//
// Anvil is an original design, a dropship. Its kind is the tilt-rotor troop carrier and the
// tactical transport (refs/anvil/board.md: V-22, C-130, CH-47, Mi-8), never a copy of one. One deck:
// the troop bay, walked into up the stern ramp, runs forward to a bulkhead; a short open stair at
// the bulkhead climbs 1.25 m through the hatch onto the raised flight deck in the nose, as a
// tactical transport's flight deck sits up over its nose-gear well.
import { hullMap } from '../../floorplan.js';

const PI = Math.PI;
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (p) => {
  const k = clamp(p);
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;
const round = (v) => Math.round(v * 1000) / 1000;

///////////////
// Heights and stations
///////////////

export const DECK = 0.95;               // the bay's floor, in the hull: the belly is 0.25 under it
export const BELLY = 0.7;               // the underside of the body, in the hull
export const SILL_Z = -5.2;             // the ramp's hinge line, across the aft end of the bay floor
export const SILL = [0, DECK, SILL_Z];  // the middle of that sill, in the hull: the room's doorway
export const EYE = 1.7;                 // the owner's eye over the floor
export const CLIMB = 0.45;              // the highest step the feet take

// In the room.
export const FLOOR = 0;       // the bay's floor
export const UP = 1.25;       // the flight deck's floor, up the stair
export const WALL = 2.25;     // where the bay's walls lean in toward its ceiling
export const CEIL = 2.75;     // the bay's ceiling
export const HIGH = 3.35;     // the ceiling over the stair and the flight deck
export const HUMP = 2.0;      // z where the ceiling rises from CEIL to HIGH, over the stair's foot
export const BULKHEAD = 3.6;  // z of the forward bulkhead, the hatch in it, and the flight deck's aft edge
export const HALF = 1.6;      // the bay's walls, either side of the middle
export const OFF = 0.3;       // how far the feet are kept off a wall

///////////////
// The hull's lines
///////////////

// The body and the nose, aft to fore, each an eight-sided section: [z, keel y, keel half, chine y,
// chine half, shoulder y, shoulder half, roof y, roof half]. The flat belly runs keel to keel, the
// lower facets keel to chine, the flanks chine to shoulder, the upper facets shoulder to roof, the
// flat roof across. The roof rises from z 0.9 to 1.9 over the raised flight deck; the windscreen is
// the roof's facet from z 5.5 down to 6.45; the nose closes on a blunt point at NOSE_TIP.
export const OUTER = [
  [SILL_Z, 0.70, 1.60, 1.25, 1.90, 3.35, 1.90, 3.95, 1.15],
  [0.9, 0.70, 1.60, 1.25, 1.90, 3.35, 1.90, 3.95, 1.15],
  [1.9, 0.70, 1.60, 1.25, 1.88, 3.95, 1.86, 4.55, 1.05],
  [4.9, 0.70, 1.60, 1.25, 1.88, 3.92, 1.82, 4.55, 1.02],
  [5.5, 0.75, 1.30, 1.40, 1.72, 3.70, 1.66, 4.38, 1.00],
  [6.45, 0.88, 1.00, 1.62, 1.40, 2.95, 1.30, 3.10, 0.88],
  [7.05, 1.02, 0.66, 1.76, 0.95, 2.62, 0.86, 2.74, 0.52],
  [7.55, 1.28, 0.30, 1.86, 0.52, 2.36, 0.46, 2.46, 0.27],
  [7.85, 1.62, 0.06, 1.86, 0.12, 2.08, 0.10, 2.12, 0.05],
];
export const NOSE_TIP = [0, 1.88, 7.95];

// The tail: the same sections aft of the sill. Between the sill and STERN.end the belly and its lower
// facets are open, closed by the ramp and the upper door; the flanks come down to the shut ramp's
// line (rampLine). Aft of STERN.end the tail cone is closed, its underside sweeping up to the
// stabiliser.
export const TAIL = [
  [-8.2, 3.55, 1.25, 3.60, 1.58, 3.80, 1.58, 4.05, 1.00],
  [-10.4, 3.70, 0.70, 3.75, 0.95, 4.10, 0.95, 4.35, 0.60],
  [-12.0, 3.95, 0.25, 4.00, 0.45, 4.28, 0.45, 4.40, 0.30],
];

// The sponsons: a rounded fairing along each lower flank, from `fore` to `aft`, full from `full[0]`
// to `full[1]`, standing out to `half` either side of the middle between heights `low` and `high`.
// Each houses a main leg (GEAR.main).
export const SPONSON = { fore: 1.0, aft: -3.8, full: [0.4, -3.0], low: 0.62, high: 1.85, half: 2.45 };

// One section, read off the stations at z: { z, keel: [y, half], chine, shoulder, roof }. Between the
// sill and STERN.end it is the tail's, with its keel and chine raised to the shut ramp's line.
function stationsAt(list, z) {
  let i = 0;
  while (i < list.length - 2 && z > list[i + 1][0]) i += 1;
  const [a, b] = [list[i], list[i + 1]];
  const k = clamp((z - a[0]) / (b[0] - a[0]));
  return a.map((v, j) => (j === 0 ? z : lerp(v, b[j], k)));
}
export function sectionAt(z) {
  const row = z >= SILL_Z ? stationsAt(OUTER, z) : stationsAt([OUTER[0], ...TAIL], z);
  const [, ky, kh, cy, ch, sy, sh, ry, rh] = row;
  return { z, keel: [ky, kh], chine: [cy, ch], shoulder: [sy, sh], roof: [ry, rh] };
}

// The section's eight corners, port side first from the keel round over the roof and down the
// starboard side, each as [x, y]; `inset` metres inside the skin.
export function corners(section, inset = 0) {
  const { keel, chine, shoulder, roof } = section;
  const port = [
    [keel[1] - inset * 0.4, keel[0] + inset],
    [chine[1] - inset, chine[0] + inset * 0.4],
    [shoulder[1] - inset, shoulder[0] - inset * 0.4],
    [roof[1] - inset * 0.4, roof[0] - inset],
  ];
  return [...port, ...port.slice().reverse().map(([x, y]) => [-x, y])];
}

// How far the hull's skin reaches either side of the middle at z and height y (0 outside it), and
// `inset` inside it: the walls of a room there.
export function halfAt(z, y, inset = 0) {
  const ring = corners(sectionAt(z), inset).slice(0, 4);
  if (y < ring[0][1] || y > ring[3][1]) return 0;
  for (let i = 0; i < 3; i += 1) {
    const [[x0, y0], [x1, y1]] = [ring[i], ring[i + 1]];
    if (y >= y0 && y <= y1) return y1 === y0 ? Math.max(x0, x1) : lerp(x0, x1, (y - y0) / (y1 - y0));
  }
  return 0;
}

// The facets of a section, by name, as their two corners: one side's lower, flank and upper facets
// (`side` 1 port, -1 starboard), or the roof and belly across. Along a facet `t` runs 0 to 1 from the
// first corner to the second; across the roof and belly from starboard (0) to port (1).
const FACETS = { lower: [0, 1], side: [1, 2], upper: [2, 3] };
export function onFacet(z, facet, side, t, inset = 0) {
  const ring = corners(sectionAt(z), inset);
  let a;
  let b;
  if (facet === 'roof') [a, b] = [ring[4], ring[3]];
  else if (facet === 'belly') [a, b] = [ring[7], ring[0]];
  else {
    const [i, j] = FACETS[facet];
    const half = ring.slice(0, 4).map(([x, y]) => [side * x, y]);
    [a, b] = [half[i], half[j]];
  }
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), z];
}

///////////////
// The ramp and the upper door
///////////////

// The ramp hinges at the sill and is as wide as the bay. Shut, it rises aft at `shut` as the
// underside of the tail, its walking face toward the bay; down, its lip rests on the deck, its slope
// `tilt` (16.7 degrees). `half` is the tread walked on, inside the kerbs. The upper door hangs from
// its hinge under the tail cone down to the shut ramp's lip and swings up and forward into the tail
// as the ramp goes down. Angles turn the hinge group about x: positive lifts the lip.
const LONG = 3.3;
const TILT = Math.asin(DECK / LONG);
const SHUT = (32 * PI) / 180;
export const RAMP = {
  hinge: SILL,
  long: LONG,   // hinge to lip, along the walking face
  wide: 3.2,    // edge to edge
  half: 1.42,   // half the tread, inside the kerbs
  thick: 0.12,  // walking face to underside
  tilt: TILT,
  shut: SHUT,                                                              // hinge angle shut
  down: -TILT,                                                             // hinge angle down
  slope: Math.tan(TILT),                                                   // its fall for each metre aft of the hinge, down
  foot: SILL_Z - LONG * Math.cos(TILT),                                    // z where its lip rests on the deck
  lip: [0, DECK + LONG * Math.sin(SHUT), SILL_Z - LONG * Math.cos(SHUT)],  // the lip, shut
  toe: 0.3,                                                                // the hinged toe plates past the lip
};
export const UPPER = {
  hinge: [0, 3.55, -8.2],  // its top edge, under the tail cone
  open: -1.45,             // hinge angle open, swung up and forward into the tail
};
UPPER.long = Math.hypot(UPPER.hinge[1] - RAMP.lip[1], UPPER.hinge[2] - RAMP.lip[2]);
UPPER.shut = Math.atan2(UPPER.hinge[2] - RAMP.lip[2], UPPER.hinge[1] - RAMP.lip[1]);  // hanging to the lip

// How far the ramp and the upper door have turned with the doors `ajar` open: the upper door lifts
// over the first 0.4 while the ramp starts down, the ramp is down by 1.
export const rampTurn = (ajar) => lerp(RAMP.shut, RAMP.down, smooth(ajar));
export const upperTurn = (ajar) => lerp(UPPER.shut, UPPER.open, smooth(ajar / 0.4));

// The tread's height in the hull at z once the ramp is down, from the sill aft to its foot.
export const rampY = (z) => DECK - Math.max(0, SILL_Z - z) * RAMP.slope;

// The underside of the shut ramp at z, in the hull: the line the tail's flanks come down to.
export const rampLine = (z) => DECK - RAMP.thick / Math.cos(SHUT) + Math.max(0, SILL_Z - z) * Math.tan(SHUT);

// Where the opening at the stern ends aft, under the upper door's hinge.
export const STERN = { end: UPPER.hinge[2], top: UPPER.hinge[1] };

///////////////
// The doorway at the sill, and how the room lines up with the hull
///////////////

// The doorway is across the bay at the ramp's hinge, its sill on the bay's floor. It faces aft,
// down the ramp (`out`, a bearing in the hull). `half` and `high` are the opening's half width and
// height; `hollow` the space behind it that shows the bay from outside, kept inside the bay's walls
// and under its ceiling.
export const THRESHOLD = {
  ship: SILL,
  room: [0, 0, SILL_Z],
  out: PI,
  turn: 0,
  scale: 1,
  half: 1.45,
  high: 2.6,
  hollow: { wide: 3.1, high: 2.68, deep: BULKHEAD - SILL_Z - 0.4 },
};
export const MAP = hullMap({ threshold: THRESHOLD });
export const toRoom = MAP.toRoom;
export const toShip = MAP.toShip;

///////////////
// Windows, doors and the glazing
///////////////

// The flight deck's glazing, one shell seen from both sides: each pane is a quad on a facet of the
// nose, between z[0] and z[1] and from t[0] to t[1] across the facet (onFacet). hull.js lays the
// hull's glass and frames on these at the skin; deck.js lays the room's windows on them at INSET
// inside it and its frames round them. Two windscreen panes split by a slim post, a side pane of the
// windscreen each side, two eyebrow panes over it, a big side window each side, a lower-quarter
// pane under each, and a chin pane each side of the nose at the pilots' feet.
export const INSET = 0.06;  // the room's panes inside the hull's skin
export const GLAZING = [
  { id: 'screen-port', facet: 'roof', side: 1, z: [5.53, 6.42], t: [0.52, 0.97] },
  { id: 'screen-starboard', facet: 'roof', side: -1, z: [5.53, 6.42], t: [0.03, 0.48] },
  { id: 'quarter-port', facet: 'upper', side: 1, z: [5.53, 6.42], t: [0.06, 0.94] },
  { id: 'quarter-starboard', facet: 'upper', side: -1, z: [5.53, 6.42], t: [0.06, 0.94] },
  { id: 'eyebrow-port', facet: 'roof', side: 1, z: [4.95, 5.46], t: [0.53, 0.95] },
  { id: 'eyebrow-starboard', facet: 'roof', side: -1, z: [4.95, 5.46], t: [0.05, 0.47] },
  { id: 'side-port', facet: 'side', side: 1, z: [3.95, 5.45], t: [0.62, 0.9] },
  { id: 'side-starboard', facet: 'side', side: -1, z: [3.95, 5.45], t: [0.62, 0.9] },
  { id: 'low-port', facet: 'side', side: 1, z: [4.55, 5.95], t: [0.4, 0.58] },
  { id: 'low-starboard', facet: 'side', side: -1, z: [4.55, 5.95], t: [0.4, 0.58] },
  { id: 'chin-port', facet: 'side', side: 1, z: [6.5, 7.0], t: [0.5, 0.95] },
  { id: 'chin-starboard', facet: 'side', side: -1, z: [6.5, 7.0], t: [0.5, 0.95] },
];
// A pane's four corners in the hull, `inset` inside the skin: aft-low, fore-low, fore-high, aft-high.
export function paneCorners(pane, inset = 0) {
  const at = (z, t) => onFacet(z, pane.facet, pane.side, t, inset);
  return [at(pane.z[0], pane.t[0]), at(pane.z[1], pane.t[0]), at(pane.z[1], pane.t[1]), at(pane.z[0], pane.t[1])];
}

// The windows in the bay's walls, in the room: round portholes (r) and square windows (w by h),
// their middles at [x, y, z] on the wall, facing out to `side`. Two portholes to port over the seats;
// to starboard the crew door's window (DOORS.crew.window) and a square window aft of it. hull.js
// lays the glass and its frame on the skin at the same z and height; bay.js lays the room's window.
export const FLANK = [
  { id: 'port-fore', side: 1, at: [HALF, 1.55, 0.85], r: 0.2 },
  { id: 'port-aft', side: 1, at: [HALF, 1.55, -1.65], r: 0.2 },
  { id: 'starboard-aft', side: -1, at: [-HALF, 1.55, -1.9], w: 0.4, h: 0.42 },
];

// The two side doors, each a plug door that steps out of its frame and slides along a track on the
// skin: the crew door forward on the starboard flank, just aft of the flight deck's hump, sliding
// aft; the jump door aft on the port flank, sliding forward. `z` the opening fore and aft, `high`
// its height over the bay floor (room), `window` the middle and size of the window in the leaf, its
// height in the room. slideOf(open) is how far the leaf has moved with the door `open` 0 to 1:
// `out` from the skin, then `along` the flank (toward `way`).
export const DOORS = {
  crew: { side: -1, z: [0.45, 1.45], high: 1.9, way: -1, window: { y: 1.45, z: 0.95, w: 0.36, h: 0.4 } },
  jump: { side: 1, z: [-4.65, -3.65], high: 1.9, way: 1, window: { y: 1.45, z: -4.15, w: 0.3, h: 0.36 } },
};
export const slideOf = (open) => ({ out: 0.07 * smooth(open / 0.2), along: 1.08 * smooth((open - 0.2) / 0.8) });

///////////////
// Outside
///////////////

// In the hull's coordinates. The deck, and the ramp's tread while it is down (nothing while it
// moves); the body and its sponsons, too low to walk under, the tail's flanks beside the ramp's
// upper end, and the engine pods' nozzles, which the feet go round; where boarding brings the owner
// to stand, 3.7 m out from the sill just past the ramp's toe plates, looking up it into the lit bay;
// the way round to there from the aisle, outboard of the port pod; and how far away walking gets
// them out.
const STAND = [0, EYE, -8.9];
export const PORCH = {
  stand: STAND,
  look: [0, 1.8, -1.5],
  floor(x, z, open = 0) {
    if (Math.abs(x) <= RAMP.half && z >= RAMP.foot && z <= SILL_Z + 0.3) {
      if (open >= 0.97) return rampY(z);
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the tread would come down more than a step
      // above the feet: someone standing there when it opened could walk neither up nor out.
      if (rampY(z) > CLIMB || z > SILL_Z) return null;
    }
    return 0;
  },
  blocks: [
    { kind: 'rect', at: [0, 1.4], half: [1.95, 6.6], high: 0.5 },     // the body, sill to nose, low enough only on the deck to fence the ramp's upper treads in
    { kind: 'rect', at: [0, -1.4], half: [2.5, 2.4], high: 0.5 },     // the sponsons and the main legs
    { kind: 'rect', at: [1.75, -5.9], half: [0.3, 0.8], high: 0.5 },  // the tail's flanks beside the ramp's upper end, too low to pass under
    { kind: 'rect', at: [-1.75, -5.9], half: [0.3, 0.8], high: 0.5 },
    { at: [8.65, -0.6], r: 1.2 },  // the engine pods, standing on end
    { at: [-8.65, -0.6], r: 1.2 },
  ],
  via: [[10.6, EYE, 9], [10.6, EYE, -10.6]],
  away: 18,
  hint: 'Walk up the ramp, or press F to lower it',
};

///////////////
// The seats
///////////////

// The pilot's seat, the left-hand (port) one of the two on the flight deck, in the hull: its eye
// 1.2 m over the flight deck's floor, looking out through the windscreen a little down. plan's HELM
// is the same in the room.
export const SEAT = { eye: [0.55, DECK + UP + 1.2, 4.55], look: [0.55, DECK + UP + 0.65, 24.55], light: { color: '#FFE6C8', intensity: 0.9 } };
export const HELM = { eye: toRoom(SEAT.eye), look: toRoom(SEAT.look), stand: [0.55, UP, 3.92] };
export const COPILOT = { eye: [-0.55, UP + 1.2, 4.55], look: [-0.55, UP + 0.65, 24.55], stand: [-0.55, UP, 3.92] };

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the eye
// is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye; `facing` is
// the seat's facing (a yaw), so a jump seat facing across the bay is blocked the same way.
export function seatBlocks([x, z], wide = 0.6, facing = PI) {
  const f = [-Math.sin(facing), -Math.cos(facing)];  // the way the seat looks, [x, z]
  const r = [-f[1], f[0]];                           // across it
  const at = (back, across) => [x + f[0] * back + r[0] * across, z + f[1] * back + r[1] * across];
  const rect = (c, along, side) => ({ kind: 'rect', at: c, half: Math.abs(f[0]) > 0.5 ? [along, side] : [side, along] });
  return [
    rect(at(-0.2, 0), 0.15, wide / 2 + 0.1),
    rect(at(0.195, 0), 0.145, wide / 2 + 0.1),
    rect(at(0, -wide / 2 + 0.03), 0.07, 0.15),
    rect(at(0, wide / 2 - 0.03), 0.07, 0.15),
  ];
}

///////////////
// Where each part of the inside goes
///////////////

// Points and sizes in the room. These are the joints between the files: each file builds what is
// named for it and places it here, and the blocks and controls of the plan are placed by the same
// numbers.
export const LAYOUT = {
  // ramp.js: the sill and the doorway's frame inside, the shut ramp's face, the crew chief's
  // station on the starboard wall at the ramp (his seat facing aft, his panel with the ramp lever),
  // and the jump lamps over the doorway.
  door: [0, 0, SILL_Z],
  frame: { half: 1.45, high: 2.6, deep: 0.18 },  // the doorway's frame, its inner faces
  chief: { seat: [-1.28, -4.45], panel: [-1.57, 1.25, -4.05], lever: [-1.52, 1.1, -3.85], block: { at: [-1.33, -4.45], half: [0.27, 0.6] } },
  jumpLamps: [[0.62, 2.5, SILL_Z + 0.08], [-0.62, 2.5, SILL_Z + 0.08]],  // red (port) and green (starboard), over the doorway
  floods: [[1.25, 2.45, SILL_Z + 0.15], [-1.25, 2.45, SILL_Z + 0.15]],   // the door floods, on the frame's upper corners, lighting the ramp
  rampLamp: [0, 2.55, -4.6],                                             // the ramp area's light
  // bay.js: the troop bay, its seats, doors, overhead, the stair and the bulkhead.
  bay: { half: HALF, aft: SILL_Z, fore: BULKHEAD, clear: OFF },
  // The jump seat rows along both walls, facing in: each seat `pitch` wide, its pan `pan` over the
  // floor, its front edge at `front` from the middle. Port runs unbroken from the lockers' aft end
  // to the jump door; starboard from the crew door aft to the crew chief's station. `sit` are the
  // seated eyes of the two seats that can be sat in, [x, z].
  seats: {
    port: { z: [-3.15, 1.85], count: 10 },
    starboard: { z: [-3.75, 0.25], count: 8 },
    pitch: 0.5, pan: 0.45, front: 1.08, back: HALF,
    sit: { port: [1.3, 0.6], starboard: [-1.3, -1.75] },
  },
  // The overhead spine down the middle of the ceiling (ducts, cable trays, lamp fittings, the hoist's
  // rail), and the bay's lamps on it.
  spine: { y: CEIL, z: [-5.0, 1.9], half: 0.32 },
  bayLamps: [[0, 2.6, -2.6], [0, 2.6, 0.4], [0, 3.15, 2.55]],
  hoist: { y: CEIL - 0.08, z: [-4.7, 1.2], park: -4.2, hook: 0.95, pendant: [0.55, 1.3, -3.4] },
  // The stair: an open-tread ship's ladder up the middle from `foot` to the bulkhead, `steps` risers,
  // `half` wide either side of the middle, its rails at `rail`.
  stair: { foot: 2.0, head: BULKHEAD, steps: 4, half: 0.45, rail: 0.5 },
  // Against the bulkhead: a bank of lockers to port of the stair; to starboard, low, the avionics
  // bay's grille and the nose-gear well's access panel, above them the breaker panel, the intercom
  // and the extinguisher, and a fold-down seat on the starboard wall.
  lockers: { x: [0.62, 1.55], z: [3.0, BULKHEAD], high: 1.9 },
  avionics: { x: [-1.55, -0.62], y: [0.1, 1.15], z: BULKHEAD },
  breakers: { at: [-1.1, 1.75, BULKHEAD], size: [0.6, 0.5] },
  intercom: [-0.7, 1.45, BULKHEAD],
  extinguisher: [-1.45, 0.55, 2.4],
  foldSeat: { at: [-1.3, 2.55], facing: -PI / 2 },
  // deck.js: the flight deck.
  deck: { aft: BULKHEAD, fore: 6.55, floor: UP, ceiling: HIGH },
  pilot: [HELM.eye[0], HELM.eye[2]],  // the pilot's seat, [x, z] of the seated eye
  copilot: [COPILOT.eye[0], COPILOT.eye[2]],
  panel: { z: [5.3, 5.62], half: 0.82, top: 2.25, bottom: 1.5 },  // the main panel under its glare shield
  pedestal: { at: [0, 4.95], half: [0.18, 0.5], top: 2.0 },       // between the seats
  overhead: { x: [-0.3, 0.3], z: [3.9, 5.0], low: 3.12 },         // the overhead switch panel on the roof between the seats
  consoles: [[1.12, 4.55], [-1.12, 4.55]],                        // the side consoles outboard of each seat
  monitor: [0, 1.95, 5.45],                                       // the centre display, where the sessions are shown
  deckLamps: [[0, 3.2, 4.2], [0, 2.0, 5.05], [0.95, 2.9, 4.15]],  // the dome lamp, the panel's back-light, the map lamp
};

///////////////
// Floors
///////////////

const box = (x0, x1, z0, z1) => ({ kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2] });

// The stair's floor at z: the bay's floor aft of its foot, then one riser for each tread up to the
// flight deck at the bulkhead.
const S = LAYOUT.stair;
const GOING = (S.head - S.foot) / S.steps;
export const stairY = (z) => (z < S.foot ? FLOOR : (UP * Math.min(S.steps, Math.floor((z - S.foot) / GOING) + 1)) / S.steps);

// The flight deck's floor, inside the nose's skin.
const deckReach = (z) => round(Math.min(1.25, halfAt(z, DECK + UP + 0.3, 0.18), halfAt(z, DECK + UP + EYE, 0.18) + 0.25));

// A seat row's block, with a hole round the seated eye of the seat that can be sat in.
function row(x0, x1, z0, z1, eye) {
  if (!eye || eye[1] < z0 || eye[1] > z1) return [box(x0, x1, z0, z1)];
  const g = 0.06;
  const [ex, ez] = eye;
  return [box(x0, x1, z0, ez - g), box(x0, x1, ez + g, z1), box(x0, ex - g, ez - g, ez + g), box(ex + g, x1, ez - g, ez + g)];
}

///////////////
// The areas, by the file that builds them
///////////////

const L = LAYOUT;
const SEATS = L.seats;
const PORT_ROW = row(SEATS.front, HALF, SEATS.port.z[0], SEATS.port.z[1], SEATS.sit.port);
const STAR_ROW = row(-HALF, -SEATS.front, SEATS.starboard.z[0], SEATS.starboard.z[1], SEATS.sit.starboard);
const DECK_FORE = L.panel.z[0] - 0.05;
const HATCH = 0.3;  // the feet's width through the hatch, 15 cm off its jambs, and the deck's floor kept that far off the bulkhead beside it

export const AREAS = {
  ramp: [
    {
      id: 'ramp',
      name: 'The ramp',
      zone: 'bay',
      budget: 26000,
      lights: 1,
      spawn: { at: [0, FLOOR, SILL_Z + 0.5], facing: PI },
      shapes: [
        // The sill, across the doorway on the bay's floor, and past it the top of the ramp, walked
        // only while the ramp is down.
        { ...box(-THRESHOLD.half + 0.15, THRESHOLD.half - 0.15, SILL_Z, SILL_Z + 0.6), y: FLOOR },
        { ...box(-RAMP.half + 0.02, RAMP.half - 0.02, SILL_Z - 0.45, SILL_Z), floor: (x, z) => rampY(z) - DECK, door: true },
      ],
      blocks: [{ kind: 'rect', at: L.chief.block.at, half: L.chief.block.half }],
      anchors: {
        door: { at: L.door, facing: PI },
        chief: { at: [-0.75, FLOOR, -4.2], facing: -PI / 2 },
      },
    },
  ],
  bay: [
    {
      id: 'bay',
      name: 'The troop bay',
      zone: 'bay',
      budget: 96000,
      lights: 3,
      spawn: { at: [0, FLOOR, -1.0], facing: PI },
      shapes: [
        // The floor between the walls, cut away under the stair, and a strip either side of the
        // stair's foot up to the lockers and the bulkhead.
        { ...box(-HALF + OFF, HALF - OFF, SILL_Z + 0.1, BULKHEAD - OFF), y: FLOOR, holes: [box(-S.half - 0.05, S.half + 0.05, S.foot, BULKHEAD)] },
      ],
      blocks: [
        ...PORT_ROW,
        ...STAR_ROW,
        box(L.lockers.x[0], HALF, L.lockers.z[0], BULKHEAD),  // the lockers
        { kind: 'rect', at: L.chief.block.at, half: L.chief.block.half },  // the crew chief's station, over the bay's floor too
        box(S.half + 0.02, S.rail + 0.06, S.foot, BULKHEAD),  // the stair's rails, so its treads are climbed from its foot
        box(-S.rail - 0.06, -S.half - 0.02, S.foot, BULKHEAD),
      ],
      anchors: {
        aft: { at: [0, FLOOR, -4.0], facing: PI },
        fore: { at: [0, FLOOR, 1.6], facing: PI },
        stairFoot: { at: [0, FLOOR, S.foot - 0.4], facing: PI },
        portSeat: { at: [SEATS.sit.port[0] - 0.55, FLOOR, SEATS.sit.port[1]], facing: -PI / 2 },
        starboardSeat: { at: [SEATS.sit.starboard[0] + 0.55, FLOOR, SEATS.sit.starboard[1]], facing: PI / 2 },
      },
    },
    {
      id: 'crewdoor',
      name: 'The crew door',
      zone: 'bay',
      budget: 6000,
      lights: 0,
      spawn: { at: [-1.38, FLOOR, 0.95], facing: PI / 2 },
      shapes: [{ ...box(-HALF + 0.12, -HALF + OFF + 0.02, DOORS.crew.z[0] + 0.15, DOORS.crew.z[1] - 0.15), y: FLOOR }],
      anchors: { door: { at: [-1.1, FLOOR, 0.95], facing: PI / 2 } },
    },
    {
      id: 'jumpdoor',
      name: 'The jump door',
      zone: 'bay',
      budget: 6000,
      lights: 0,
      spawn: { at: [1.38, FLOOR, -4.15], facing: -PI / 2 },
      shapes: [{ ...box(HALF - OFF - 0.02, HALF - 0.12, DOORS.jump.z[0] + 0.15, DOORS.jump.z[1] - 0.15), y: FLOOR }],
      anchors: { door: { at: [1.1, FLOOR, -4.15], facing: -PI / 2 } },
    },
    {
      id: 'stair',
      name: 'The stair',
      zone: 'bay',
      budget: 8000,
      lights: 0,
      spawn: { at: [0, FLOOR, S.foot - 0.15], facing: PI },
      shapes: [{
        // The treads, narrowing to the hatch's width a few steps below it so the feet keep off its jambs.
        kind: 'poly',
        points: [[-S.half, S.foot - 0.3], [S.half, S.foot - 0.3], [S.half, BULKHEAD - 0.5], [HATCH, BULKHEAD - 0.35], [HATCH, BULKHEAD + 0.02], [-HATCH, BULKHEAD + 0.02], [-HATCH, BULKHEAD - 0.35], [-S.half, BULKHEAD - 0.5]],
        floor: (x, z) => stairY(z),
      }],
      anchors: { head: { at: [0, UP, BULKHEAD - 0.2], facing: PI } },
    },
  ],
  deck: [
    {
      id: 'deck',
      name: 'The flight deck',
      zone: 'deck',
      budget: 104000,
      lights: 3,
      spawn: { at: [0, UP, 3.95], facing: PI },
      shapes: [
        {
          kind: 'poly',
          points: [[HATCH, BULKHEAD - 0.02], [HATCH, BULKHEAD + 0.25], [deckReach(BULKHEAD + 0.25), BULKHEAD + 0.25], [deckReach(4.9), 4.9], [deckReach(DECK_FORE), DECK_FORE], [-deckReach(DECK_FORE), DECK_FORE], [-deckReach(4.9), 4.9], [-deckReach(BULKHEAD + 0.25), BULKHEAD + 0.25], [-HATCH, BULKHEAD + 0.25], [-HATCH, BULKHEAD - 0.02]],
          y: UP,
        },
      ],
      blocks: [
        ...seatBlocks(L.pilot),
        ...seatBlocks(L.copilot),
        { kind: 'rect', at: L.pedestal.at, half: L.pedestal.half },
        ...L.consoles.map(([x, z]) => ({ kind: 'rect', at: [x + Math.sign(x) * 0.12, z], half: [0.2, 0.55] })),
      ],
      anchors: {
        hatch: { at: [0, UP, BULKHEAD + 0.255], facing: PI },
        helm: { at: HELM.stand, facing: PI },
        copilot: { at: COPILOT.stand, facing: PI },
      },
    },
  ],
};

// The doorways, under the file that builds each; `at` is the middle of the sill, `facing` the way
// through from the first area to the second.
export const DOORWAYS = {
  ramp: [],
  bay: [],
  deck: [{ id: 'hatch', between: ['stair', 'deck'], at: [0, UP, BULKHEAD], span: [0.9, 1.95], facing: PI }],
};

///////////////
// Budgets
///////////////

// Each file of the inside and the most triangles it may add, all zones together; what is hung round
// the hull outside while boarding; and the most any zone with the zones through its doorways may
// hold.
export const BUDGET = {
  ramp: 26000,  // the sill, the doorway's frame, the shut ramp, the crew chief's station
  bay: 114000,  // the bay, its doors, the stair and the bulkhead
  deck: 104000,
  entry: 3000,
  seen: 247000,
};

// The coded hull's triangles, by the file that builds them. The drive and the stern share the
// kit's boxes and rods with the rooms, and grew when those got rounded edges.
export const HULL_BUDGET = {
  body: 6600,   // hull.js: body, nose, tail, beam, fins, doors, windows, lamps, markings
  drive: 4900,  // drive.js: the engine pods, the landing gear, the wash
  stern: 3100,  // ramp.js: the ramp, the upper door, the stern's lining and lamps
};

///////////////
// The drive
///////////////

// The beam over the bay and the pods at its tips. Each pod turns on its pivot about x: `up` stands
// it on end, intake up, as it rests on the berth and lifts; 0 lies it level, intake forward, as it
// flies. GEAR is where the legs stand: the nose leg under the flight deck, a main leg in each sponson.
export const BEAM = { z: [-1.9, 0.7], y: [4.05, 4.47], tip: 8.0, root: [-2.3, 1.1] };
export const POD = { x: 8.65, y: 4.26, z: -0.6, r: 0.95, fore: 1.5, aft: 2.7, up: -PI / 2 };
export const GEAR = { nose: [0, 5.4], main: [[2.1, -1.4], [-2.1, -1.4]], wheel: 0.33 };

// The aft monitor's camera, on the beam by the port pod's root looking out at the pod: the pod's
// tilt and its plume fill the picture.
export const SCREEN = { at: [2.6, 5.5, -3.4], look: [8.65, 4.2, 0.4], fov: 50 };

export { TAU };
