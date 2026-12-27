// The Milano's floor plan (the lane's design.md says which frame each
// measure is read from): the hull's envelope round the rooms, the canopy, the wings and the four
// engine pods, where the owner stands outside, the belly hatch and its ladder, every area and
// doorway of the inside, the seats, how the wings move in flight, and the tape in Quill's deck.
// Every file in this folder reads its measurements from here and none changes them; milano.js puts
// the parts together and hands each the areas and doorways given here under its own name.
//
// The hull and the rooms are both at true size in the hull's own coordinates, so a point of the hull
// is the same point of the room (THRESHOLD maps one to the other as they stand). The nose is toward
// +z, port is +x (the pilot's left), starboard -x. A facing is a yaw: 0 looks toward -z (aft), PI
// toward +z (forward).
//
// Two decks. The main deck runs the length of the body: the lounge in the middle, and under the
// cockpit at the front Quill's quarters to port and the hatch bay to starboard, where the belly hatch
// comes up through the floor. The cockpit is the upper deck, under the canopy at the nose; a ladder
// climbs to it up the middle of the lounge's forward wall and through a hatch in its floor.
//
// Kinds of walkable shape, blocks and doorways are as world/ships/tardis/plan.js has them.

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

///////////////
// The decks
///////////////

export const EYE = 1.7;                             // the owner's eye over the floor, standing
export const MAX_STEP = 0.5;                        // the highest step the owner can walk
export const BELLY = 1.85;                          // the underside of the body under the rooms
export const DECK = 2.2;                            // the main deck's floor
export const ROOF = 4.7;                            // the main deck's ceiling
export const COCKPIT = 4.85;                        // the cockpit's floor, over the lounge's forward end
export const WAIST = 3.4;                           // where the main deck's walls stand furthest out
export const WALL = 0.16;                           // a bulkhead's thickness

// Along the main deck, aft to fore.
export const STERN = -4.6;                          // the lounge's aft wall, with the window of triangles
export const RING = -1.2;                           // the great ring frame between the drums and the table
export const FORE = 4.6;                            // the lounge's forward wall: hex door, ladder, arch
export const BAY_END = 7.6;                         // the hatch bay's forward bulkhead
export const QUARTERS_END = 8.4;                    // the quarters' forward wall, the stereo wall

// The main deck's lining: [z, half-width at the floor, at WAIST, at the ceiling]. The body is
// broadest by the table; under the cockpit it narrows toward the nose.
export const LINING = [
  [-4.6, 2.3, 2.7, 1.6],
  [-3.0, 2.8, 3.1, 1.9],
  [2.0, 2.95, 3.2, 2.1],
  [4.6, 2.8, 3.0, 2.0],
  [6.5, 2.5, 2.65, 1.8],
  [8.4, 2.05, 2.2, 1.5],
];

// A row of a table of rows [z, ...], in rising z, at any z, read between the rows either side.
export function rowAt(rows, z) {
  const last = rows[rows.length - 1];
  if (z >= last[0]) return [z, ...last.slice(1)];
  if (z <= rows[0][0]) return [z, ...rows[0].slice(1)];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const [a, b] = [rows[i], rows[i + 1]];
    if (z <= b[0]) return a.map((value, j) => value + ((b[j] - value) * (z - a[0])) / (b[0] - a[0]));
  }
  return last;
}

// How far out from the middle the main deck's lining is at height y, at z.
export function wallAt(z, y) {
  const [, floor, waist, roof] = rowAt(LINING, z);
  if (y <= WAIST) return floor + ((waist - floor) * (y - DECK)) / (WAIST - DECK);
  return waist + ((roof - waist) * (y - WAIST)) / (ROOF - WAIST);
}

///////////////
// The hull round the rooms
///////////////

// The hull part's skin stands outside the lining by at least SKIN all round, its belly flat at
// BELLY under the main deck from the stern to the chin, so the owner walks under it to the hatch.
// These are the measures the frames give it (design.md, "The hull").
export const SKIN = 0.2;
export const HULL = {
  nose: [0, 1.06, 12.0],                            // the tip of the pointed nose
  stern: -5.4,                                      // the after end of the body, just behind the wings
  top: 4.95,                                        // the spine over the lounge, as low as the ceiling under it allows
  shoulder: 3.55,                                   // the body's half-width at its broadest, at WAIST
  chin: 8.6,                                        // forward of this the belly sweeps up to the nose
};

// The canopy's arches, aft to fore: [z, half-width at the sill, sill y, crown y]. One tall clear
// bubble over the whole cockpit, the Vol. 1 canopy (frames 02, 20, 21, 28): one centre bar inside
// from the crown down to the console, one heavy hoop across its front outside, and a long side pane
// each side.
export const CANOPY = [
  [3.8, 0.9, 6.06, 6.45],
  [4.4, 1.35, 5.78, 6.7],
  [5.4, 1.65, 5.59, 6.95],
  [6.6, 1.74, 5.47, 7.05],
  [7.8, 1.75, 5.38, 7.05],
  [8.8, 1.73, 5.28, 6.94],
  [9.6, 1.58, 5.19, 6.67],
  [10.2, 1.18, 5.12, 6.30],
  [10.55, 0.77, 5.03, 5.82],
  [10.75, 0.31, 4.92, 5.23],
];
export const ARCH = 11;                                   // points round each canopy arch, sill to sill
export const BAR = { half: 0.07, from: 6.2, to: 9.85 };   // the centre bar, along the crown and down the front to the console
export const HOOP = { z: 9.80, half: 0.15, deep: 0.12 };  // the heavy blue-grey hoop across the front, outside

// One canopy arch as points from the starboard sill over the crown to the port one. `grow` pushes
// it out (or, below zero, in).
export function arch([z, w, yb, ya], grow = 0) {
  const points = [];
  for (let i = 0; i < ARCH; i += 1) {
    const f = (Math.PI * i) / (ARCH - 1);
    points.push([-(w + grow) * Math.cos(f), yb + (ya - yb + grow) * Math.sin(f), z]);
  }
  return points;
}

// The canopy's arch at any z.
export const canopyAt = (z) => rowAt(CANOPY, z);

export const CANOPY_FRAME = { cross: HOOP.z, junction: 7.8, rail: 0.49 };

// The front hoop sweeps aft toward the crown, keeping its shoulders on the forward sill.
export const frontFrameAt = (angle) => CANOPY_FRAME.cross - 0.12 - 0.34 * Math.sin(angle) ** 2;

// Angle measured across the glazing from the starboard sill to the port sill.
export function canopyPoint(z, angle, grow = 0) {
  const [, w, sill, crown] = canopyAt(z);
  return [-(w + grow) * Math.cos(angle), sill + (crown - sill + grow) * Math.sin(angle), z];
}

// The main wings: one each side, a deep-chord slab swept back from beside the canopy, hinged along
// the body's shoulder (`root`, [x, y]; the hinge runs along z). `outline` is its top-view outline in
// the wing's own frame, [out from the hinge, z], leading edge out to the tip then the trailing edge
// back in; `thick` its thickness at the root and the tip. The white ring (`ring`, [out, z], radius)
// lies on its upper face near the tip, nearly the chord wide (04). The blades (BLADES) hang from
// its tip.
export const WING = {
  root: [3.35, 4.1],
  outline: [[0, 3.4], [2.4, 1.6], [5.2, -1.6], [7.3, -4.3], [7.4, -5.6], [6.3, -5.9], [3.6, -4.6], [0, -4.4]],
  thick: [0.85, 0.32],
  ring: { at: [5.95, -4.2], r: 0.95, band: 0.2 },
  rest: 0.78,                                       // raised high in a V on the berth, radians (01, 12)
  lift: 0.60,                                       // the open V while it lifts off and climbs away
  cruise: 0.0,                                      // flat and wide in cruise
};

// The blades: three long thin blades each side, pivoted together under the wing's tip at `pivot`
// ([out, z] in the wing's frame), stowed at rest along the wing's trailing edge pointing inboard,
// and fanned out past the tip in flight, where they make the silhouette head-on and from astern
// (frames 06, 07, 11, 14). `long` is each one's length, `wide` its chord at the root. Each one's
// line is a turn about the wing's normal from +out toward -z. The transit fan sweeps aft within
// the berth's width until the wing tips can spread outside the hangar.
export const BLADES = {
  pivot: [7.3, -5.6],
  long: [5.8, 6.3, 6.8],
  wide: 0.78,
  thick: 0.12,
  stow: [3.26, 3.2, 3.14],
  lift: [1.09, 1.31, 1.52],
  transit: [1.41, 1.57, 1.76],
  spread: [-0.33, 0.10, 0.55],
  rise: [0.25, 0, -0.25],
  liftRise: [0.045, -0.065, -0.19],
};

// The four engine pods, two each side under and behind the wings, the rear pair lower and further
// out, so all four nozzles are seen from astern (frames 04, 05, 14), each about the canopy's size: the middle of each ([x, y, z], port; starboard mirrors), its radius and length. Each turns
// about its middle to point its nozzle down to lift (SWIVEL); its intake glows blue-white from ahead
// (frames 06, 07) and its nozzle white from astern (14).
export const PODS = [
  { at: [4.27, 3.16, 0.16], r: 0.85, long: 2.9 },
  { at: [5.98, 2.30, -5.31], r: 0.92, long: 3.04 },
];

// The landing gear: short stout legs under the body, folding into it (design.md, "Landed").
export const PADS = [[2.3, 9.2], [-2.3, 9.2], [2.55, -2.2], [-2.55, -2.2]];

///////////////
// The belly hatch, the way in
///////////////

// A round hatch in the hatch bay's floor with a lit tube down through the belly (frame 18). Outside,
// its round door is hinged at the tube's aft rim and swings down; a ladder slides down out of the
// tube to the deck, its foot at the forward rim and its head at the aft rim, so the owner climbs it
// facing aft and comes up through the floor looking aft into the bay, the way 18's climber faces
// away from the door behind him. Inside, a round ribbed door hinged at the forward rim lifts to
// stand against the bay's forward bulkhead.
//
// The feet walk only the ladder's bottom rungs (STEP), at an easy pitch that keeps one step within
// the climb at any frame rate, which brings the eye up into the tube; from there the ladder carries
// the owner straight up through the hatch onto the bay's floor (CLIMB.hatch), and back down.
export const HATCH = { at: [-1.25, 6.6], r: 0.55, rim: 0.78 };
export const LADDER = {
  foot: HATCH.at[1] + HATCH.r,                      // z of its foot, on the hangar deck
  head: HATCH.at[1] - HATCH.r,                      // z of its head, level with the bay's floor
  half: 0.3,                                        // half the width the feet keep to: the eye clear of the tube's wall
  rail: 0.5,                                        // half its width out to its rails
};
export const STEP = {
  from: LADDER.foot + 0.05,                         // where the feet first rise off the deck
  to: 6.3,                                          // the last of it, under the hatch's middle
  pitch: 0.65,                                      // metres up a metre along: the ladder's own, 2.2 m up over 1.1 m
};

// What the feet stand on along the ladder at z: the hangar deck forward of it, its bottom rungs.
export const tread = (z) => STEP.pitch * clamp(STEP.from - z, 0, STEP.from - STEP.to);

// The doorway is across the ladder where the eye of someone climbing it passes up into the belly,
// which is under the hatch. It faces down the ladder (`out`, a bearing: 0 is toward +z). `hollow`
// is the tube over it.
export const SILL = STEP.from - (BELLY - EYE) / STEP.pitch;
export const BOARDING_LANE = {
  x: HATCH.at[0],
  half: 0.45,
  z: [SILL, 10.25],
  ceiling: (z) => tread(z) + EYE + 0.02,
};
export const FORE_KEEL = { at: [0.23, 10], half: [0.79, 2.0] };
export const THRESHOLD = {
  ship: [HATCH.at[0], tread(SILL), SILL],
  room: [HATCH.at[0], tread(SILL), SILL],
  out: 0,
  turn: 0,
  scale: 1,
  half: 0.42,                                       // the opening across the tube, wider than the rungs the feet keep to
  high: 2.03,
  storey: 0.55,                                     // feet on the bay floor are above the exterior portal
  hollow: { wide: 2 * HATCH.r, high: 2.03, deep: SILL - STEP.to + 0.1 },
};

// Outside, in the hull's coordinates. The deck, and the ladder's bottom rungs while it is down
// (nothing while it moves, nothing aft of them under the hatch, and nothing beside them under its
// rails); the landing legs, the low machinery under the after body and the rear pods, and the
// hatch's door hanging under the belly, which the feet go round; where boarding brings the owner to
// stand, under the nose 3 m forward of the ladder's foot, looking up at the lit tube; the way round
// to there from the aisle; and how far away walking gets them out.
export const PORCH = {
  stand: [BOARDING_LANE.x, EYE, BOARDING_LANE.z[1]],
  look: [HATCH.at[0], 1.9, HATCH.at[1]],
  floor(x, z, open = 0) {
    if (Math.abs(x - HATCH.at[0]) <= LADDER.rail && z >= LADDER.head - 0.1 && z <= STEP.from) {
      const on = Math.abs(x - HATCH.at[0]) <= LADDER.half;
      if (open >= 0.97) return on && z >= STEP.to ? tread(z) : null;
      if (open > 0.03) return null;
      // Shut, the deck under it is kept clear where the rungs would come down more than a step
      // above the feet: someone standing there when it came down could climb neither up nor out.
      if (tread(z) > 0.45) return null;
    }
    return 0;
  },
  blocks: [
    FORE_KEEL,                                                  // the deep prow beside the approach
    ...PADS.map((at) => ({ at, r: 0.55 })),                        // the landing legs
    { at: [0, -1.6], half: [3.4, 4.4] },                           // the machinery under the after body, z -6.0 to 2.8
    { at: [4.65, -4.2], half: [2.0, 1.6] },                        // the port rear pod and its pylon
    { at: [-4.65, -4.2], half: [2.0, 1.6] },                       // and the starboard one
    { at: [HATCH.at[0], LADDER.head - 0.05], half: [0.6, 0.08] },  // the hatch's door hanging open
  ],
  via: [[-5.5, EYE, 13.3], [-2.8, EYE, 11.8]],
  away: 16,
  hint: 'Climb up through the belly hatch, or press F to open it',
};

///////////////
// The seats
///////////////

// The cockpit, frames 20 to 27: two front seats with the console between them, a raised centre seat
// behind them in the aisle, two rear stations further back, the floor hatch at the aft end. The seat
// at the helm is Quill's, the pilot's to port; standing up, the owner steps back between the front
// seats.
export const SEATS = {
  pilot: [0.78, COCKPIT, 8.55],
  copilot: [-0.78, COCKPIT, 8.55],
  centre: [0, COCKPIT + 0.3, 7.25],                 // on a plinth 0.3 m high
  rear: [[0.9, COCKPIT, 5.9], [-0.9, COCKPIT, 5.9]],
};
export const HELM = {
  seat: SEATS.pilot,
  eye: [SEATS.pilot[0], COCKPIT + 1.2, SEATS.pilot[2] - 0.04],
  look: [SEATS.pilot[0] - 1.75, COCKPIT + 1.86, SEATS.pilot[2] + 20.05],
  stand: [0, COCKPIT, 8.05],
  part: 'milano-pilot-seat',                        // the name the cockpit gives the pilot's seat
};

// A seat's blocks: its back, the front of its cushion and its arms round a gap where the seated eye
// is, so the eye is over the floor though the feet cannot walk into the seat.
export const seatBlocks = ([x, , z]) => [
  { at: [x, z - 0.4], half: [0.42, 0.12] },
  { at: [x, z + 0.38], half: [0.42, 0.12] },
  { at: [x - 0.38, z], half: [0.08, 0.26] },
  { at: [x + 0.38, z], half: [0.08, 0.26] },
];

///////////////
// Where each thing goes
///////////////

// The joints between the files: every fitting another file lines up with, by name.
export const LAYOUT = {
  // The lounge, frames 30 to 36.
  window: { z: STERN, half: 1.3, y: [2.6, 4.4] },                     // the window of triangles in the aft wall
  drums: { x: 1.7, r: 0.9, y: 3.15, z: [-4.3, -1.6], grille: 0.32 },  // one each side, end faces forward
  ring: { z: RING, y: 3.0, r: 1.55, outer: 1.85 },                    // the great ring frame
  table: { at: [0, 2.0], half: [0.48, 1.1], top: DECK + 0.76 },       // lit glass on one pedestal
  chairs: [[1.05, 1.4], [1.05, 2.6], [-1.05, 2.4]],                   // orange-cushioned swivel chairs
  screen: { at: [-0.9, 3.9, 3.35], w: 1.4, h: 0.8 },                  // the holo screen over the table's forward end
  bench: { at: [-2.55, 0.2], half: [0.35, 0.8] },                     // the padded bench, starboard
  workbench: { at: [-2.65, 3.0], half: [0.28, 0.5] },                 // in the side run to the hex door
  sideChair: [-2.45, 1.45],                                           // the side run's padded chair
  groot: { at: [2.65, 3.7], half: [0.3, 0.45], top: DECK + 0.95 },    // the console Groot's pot stands on, by the arch
  // The forward wall's openings.
  hex: { x: -1.9, half: 0.5, high: 2.1 },                                  // the blue hexagonal door into the hatch bay
  ladder: { x: 0, z: FORE - 0.17, half: 0.3 },                             // up the middle of the wall to the cockpit
  shaft: { z: [4.05, 4.55], half: 0.42 },                                  // the hatch over it, in the cockpit's floor
  arch: { x: 1.5, half: 0.6, high: 2.1, r: 1.15 },                         // the round arch into the quarters
  // The quarters, frames 37 to 39.
  stereo: { at: [1.25, 3.45, QUARTERS_END - 0.06], w: 0.7, h: 0.33 },      // the wood panel set into the forward wall
  rolls: { y: [DECK + 0.5, ROOF - 0.15] },                                 // the padded rolls round it
  rollChair: [1.2, 7.3],                                                   // the orange roll-cushion chair before it
  redWall: { x: 0.12, z: [5.8, 7.0] },                                     // the red padded wall inboard, with its ladder
  berth: { at: [2.17, 6.15], half: [0.35, 0.925], turn: -0.15 },           // the berth under the port shoulder
  // The cockpit, frames 20 to 28.
  console: { z: [9.05, 9.95], half: 0.36, top: COCKPIT + 1.05 },           // the pedestal under the centre bar
  sides: { x: [1.05, 1.35], z: [8.0, 9.6], top: COCKPIT + 0.75 },          // the side consoles by each front seat
  // The hatch bay, frame 18.
  hatchDoor: { z: LADDER.foot, thick: 0.12 },                              // the inner door, standing open on its hinge
  hatchSwitch: [-2.25, DECK + 1.25, 5.3],                                  // the box on the bay's wall that works it
};

// The stepped outline and the triangulated leadwork in the lounge's aft window (frame 33).
export const AFT_WINDOW = {
  points: [
    [-0.92, 4.4], [-0.12, 4.26], [0.92, 4.4],
    [-1.3, 3.65], [-0.47, 3.55], [0.50, 3.70], [1.3, 3.65],
    [-0.38, 2.6], [0, 2.6], [0.38, 2.6],
  ],
  rim: [0, 1, 2, 6, 9, 8, 7, 3],
  panes: [[0, 3, 4], [0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 6],
    [3, 7, 4], [7, 8, 4], [4, 8, 5], [8, 9, 5], [5, 9, 6]],
  insert: 7,
};

///////////////
// The areas
///////////////

const span = (from, to) => [(from + to) / 2, (to - from) / 2];
const flat = (y) => () => y;
const ROOM = 0.4;                                   // how far an edge of the floor stands off a wall: the eye keeps the near plane and more from any face

// The main deck's floor between stations, a quarter metre in from the lining at its narrowest between the floor and the eye: both sides (side 0),
// or from x0 out to the port side (1) or the starboard side (-1).
function between(stations, side = 0, x0 = 0) {
  const out = stations.map((z) => [Math.max(0.3, Math.min(wallAt(z, DECK), wallAt(z, DECK + EYE)) - ROOM), z]);
  if (side === 0) return [...out, ...out.slice().reverse().map(([x, z]) => [-x, z])];
  const edge = out.map(([x, z]) => [side * x, z]);
  return [...edge, [side * x0, stations[stations.length - 1]], [side * x0, stations[0]]];
}

const [ladderMid, ladderHalf] = span(STEP.to, SILL);
const [outMid, outHalf] = span(SILL, SILL + 0.5);
const NEAR = FORE - WALL / 2;                       // the lounge's face of the forward wall
const FAR = FORE + WALL / 2;                        // the other rooms' face of it
// A tongue of floor through an opening in the forward wall, overlapping the floors either side.
const tongue = ({ x, half }, inset = 0.2) => ({ kind: 'rect', at: [x, FORE], half: [half - inset, WALL / 2 + 0.3], floor: flat(DECK) });

// The ways in and between the decks (ways.js): the ladder's bottom rungs under the belly hatch,
// and the hatch bay it climbs into.
const WAYS_AREAS = [
  {
    id: 'bay',
    name: 'The hatch bay',
    zone: 'hatch',
    budget: 18000,
    lights: 1,
    spawn: { at: [-0.45, DECK, 5.17], facing: 2.01 },
    shapes: [{
      kind: 'poly',
      points: between([FAR + 0.25, 6.0, BAY_END - WALL / 2 - 0.05], -1, 0.35),
      floor: flat(DECK),
      holes: [
        { kind: 'circle', at: HATCH.at, r: HATCH.rim + 0.1 },
        { kind: 'rect', at: HATCH.at, half: [LADDER.half + 0.01, HATCH.r + 0.01] },
      ],
    }],
    blocks: [
      { at: [HATCH.at[0], LADDER.foot + 0.2], half: [HATCH.rim, 0.25] },   // the inner door standing open, and the corner behind it
    ],
    anchors: {
      hatch: { at: [HATCH.at[0], DECK, 5.6], facing: 0 },
    },
  },
  {
    id: 'tube',
    name: 'The belly hatch',
    zone: 'hatch',
    budget: 4500,
    lights: 1,
    spawn: { at: [HATCH.at[0], tread(6.4), 6.4], facing: 0 },
    // The ladder's bottom rungs, only while the hatch is open: shut, its door closes the tube.
    shapes: [
      { kind: 'rect', at: [HATCH.at[0], ladderMid], half: [LADDER.half - 0.1, ladderHalf], floor: (x, z) => tread(z), door: true },
      { kind: 'rect', at: [HATCH.at[0], outMid], half: [LADDER.half - 0.1, outHalf], floor: (x, z) => tread(z), door: true },   // narrower under the tube's lip
    ],
    anchors: {
      door: { at: THRESHOLD.room, facing: 0 },
    },
  },
];

// The lounge (deck.js): the drums and the aisle to the window aft, the ring frame, the table, the
// side run to the hex door, the forward wall with the ladder.
const DECK_AREAS = [
  {
    id: 'lounge',
    name: 'The lounge',
    zone: 'lounge',
    budget: 88000,
    lights: 3,
    spawn: { at: [-2.0, DECK, 4.1], facing: 0 },
    shapes: [
      { kind: 'poly', points: between([STERN + 0.35, -3.0, 2.0, FORE + 0.01]), floor: flat(DECK) },   // into the wall, which the blocks along it keep the feet out of
      tongue(LAYOUT.hex, 0.3),
      tongue(LAYOUT.arch),
    ],
    blocks: [
      ...[1, -1].map((side) => ({ at: [side * LAYOUT.drums.x, -2.95], half: [LAYOUT.drums.r + 0.08, 1.41] })),  // the drums
      ...[1, -1].map((side) => ({ at: [side * 2.4, RING], half: [1.3, 0.35] })),                                // the ring frame's feet
      { at: LAYOUT.table.at, half: [LAYOUT.table.half[0] + 0.05, LAYOUT.table.half[1] + 0.05] },                // the table
      ...LAYOUT.chairs.map((at) => ({ at, r: 0.3 })),                                                           // its chairs
      { at: LAYOUT.bench.at, half: [LAYOUT.bench.half[0] + 0.1, LAYOUT.bench.half[1] + 0.05] },                 // the bench and the rails behind it
      { at: LAYOUT.workbench.at, half: [LAYOUT.workbench.half[0] + 0.12, LAYOUT.workbench.half[1] + 0.12] },     // the workbench
      { at: LAYOUT.sideChair, r: 0.3 },                                                                         // and its chair
      { at: [LAYOUT.groot.at[0], LAYOUT.groot.at[1] - 0.05], half: [LAYOUT.groot.half[0] + 0.05, LAYOUT.groot.half[1] + 0.1] },                                                         // Groot's console
      { at: [LAYOUT.ladder.x, LAYOUT.ladder.z], half: [LAYOUT.ladder.half + 0.05, 0.09] },                      // the ladder
      { at: [-0.3, NEAR - 0.11], half: [1.4, 0.23] },                                                          // the forward wall between the hex door and the arch, and its dressing
      { at: [2.5, NEAR - 0.11], half: [0.6, 0.23] },                                                           // and outboard of the arch
      { at: [-2.65, NEAR - 0.21], half: [0.55, 0.33] },                                                         // and outboard of the hex door, round its frame
    ],
    anchors: {
      table: { at: [0, DECK, -0.2], facing: Math.PI },
      ladder: { at: [0, DECK, 3.75], facing: Math.PI },
      window: { at: [0, DECK, -3.2], facing: 0 },
      groot: { at: [1.9, DECK, 3.1], facing: -Math.PI / 2 },
    },
  },
];

// Quill's quarters (quarters.js), through the round arch under the cockpit to port: the stereo wall
// forward, the red padded wall and its ladder inboard, the roll chair.
const QUARTERS_AREAS = [
  {
    id: 'quarters',
    name: "Quill's quarters",
    zone: 'quarters',
    budget: 32500,
    lights: 2,
    spawn: { at: [1.3, DECK, 5.4], facing: Math.PI },
    shapes: [{ kind: 'poly', points: between([FAR + 0.05, 6.5, QUARTERS_END - 0.3], 1, 0.3), floor: flat(DECK) }],
    blocks: [
      { at: [0.65, FAR + 0.17], half: [0.45, 0.17] },                                                           // the forward wall's face either side of the arch
      { at: [2.4, FAR + 0.17], half: [0.5, 0.17] },  
      { at: [0.9, 7.5], half: [0.06, 0.06] },                                                                  // the stereo cabinet's feet, under its overhang
      { at: [1.5, 7.5], half: [0.06, 0.06] },
      { at: LAYOUT.rollChair, r: 0.35 },                                                                       // the roll chair
      { ...LAYOUT.berth, half: LAYOUT.berth.half.map((side) => side + 0.19) },                                  // the berth and camera clearance around its curtain
      { at: [LAYOUT.redWall.x + 0.25, (LAYOUT.redWall.z[0] + LAYOUT.redWall.z[1]) / 2], half: [0.12, 0.35] },  // the ladder on the red wall
    ],
    anchors: {
      stereo: { at: [1.25, DECK, 7.55], facing: Math.PI },
    },
  },
];

// The cockpit (cockpit.js): one long room on a grey plate floor, the floor hatch at its aft end.
const COCKPIT_AREAS = [
  {
    id: 'cockpit',
    name: 'The cockpit',
    zone: 'cockpit',
    budget: 79000,
    lights: 2,
    spawn: { at: [0, COCKPIT, 4.8], facing: Math.PI },
    shapes: [{
      kind: 'poly',
      // Forward of the hatch, and kept in from the sides so a standing eye stays under the canopy's
      // arch, which leans in toward the crown.
      points: [[-0.55, 4.62], [0.55, 4.62], [0.6, 4.8], [0.66, 5.25], [0.78, 5.4], [0.86, 6.2], [0.86, 6.75], [0.9, 7.2], [0.9, 8.0], [1.05, 8.9], [1.05, 9.9], [-1.05, 9.9], [-1.05, 8.9], [-0.9, 8.0], [-0.9, 7.2], [-0.86, 6.75], [-0.86, 6.2], [-0.78, 5.4], [-0.66, 5.25], [-0.6, 4.8]],
      floor: flat(COCKPIT),
    },
    // Under each rear station, walled round by its blocks, so a seated eye is over a floor.
    ...SEATS.rear.map(([x, , z]) => ({ kind: 'rect', at: [x, z], half: [0.3, 0.24], floor: flat(COCKPIT) }))],
    blocks: [
      ...seatBlocks(SEATS.pilot),
      ...seatBlocks(SEATS.copilot),
      ...SEATS.rear.flatMap(seatBlocks),
      ...seatBlocks(SEATS.centre).map((b) => ({ ...b, half: [b.half[0] + 0.1, b.half[1] + 0.1] })),                                                                              // the raised centre seat, walled round like the others so its eye is over a floor
      { at: [0, (LAYOUT.console.z[0] + LAYOUT.console.z[1]) / 2], half: [LAYOUT.console.half, (LAYOUT.console.z[1] - LAYOUT.console.z[0]) / 2] },
      ...[1, -1].map((side) => ({ at: [side * 1.2, 8.75], half: [0.17, 0.92] })),                               // the side consoles
      { at: [0, SEATS.centre[2] - 0.49], half: [0.36, 0.12] },                                                   // the raised centre seat's back
    ],
    anchors: {
      seat: { at: HELM.stand, facing: Math.PI },
      hatch: { at: [0, COCKPIT, 4.8], facing: Math.PI },
    },
  },
];

// Each part's areas, by the name milano.js builds it under. The hull has none.
export const AREAS = { ways: WAYS_AREAS, deck: DECK_AREAS, quarters: QUARTERS_AREAS, cockpit: COCKPIT_AREAS };

// The doorways between the zones: the hex door from the hatch bay into the lounge (ways.js builds
// it) and the round arch from the lounge into the quarters (quarters.js builds it). The cockpit has
// none: it is reached by the ladder, which carries the owner rather than being walked.
export const DOORWAYS = {
  ways: [{ id: 'hex', between: ['bay', 'lounge'], at: [LAYOUT.hex.x, DECK, FORE], span: [2 * LAYOUT.hex.half, LAYOUT.hex.high], facing: 0 }],
  deck: [],
  quarters: [{ id: 'arch', between: ['lounge', 'quarters'], at: [LAYOUT.arch.x, DECK, FORE], span: [2 * LAYOUT.arch.half, LAYOUT.arch.high], facing: Math.PI }],
  cockpit: [],
};

// The ladders, as their controls carry the owner (ways.js): from the bottom rungs of the belly's
// ladder straight up through the hatch onto the bay's floor, facing aft as 18's climber does, and
// down again, coming round to face out; from the foot of the lounge's ladder up through the hatch in
// the cockpit's floor, and down again, facing the ladder.
const HEAD = [HATCH.at[0], DECK, STEP.to - 0.05];   // the belly ladder's head, over the hatch
export const CLIMB = {
  board: { at: [HATCH.at[0], DECK, 5.7], facing: 0, how: 'climb', from: HEAD, pitch: 0, seconds: 2.6, openDoors: true },
  leave: { at: [HATCH.at[0], tread(6.45), 6.45], facing: Math.PI, how: 'climb', from: HEAD, pitch: -0.15, turn: true, seconds: 2.6, openDoors: true },
  up: { at: [0, COCKPIT, 4.8], facing: Math.PI, how: 'climb', from: [0, DECK, 4.1], pitch: 0, seconds: 3.2 },
  down: { at: [0, DECK, 4.05], facing: Math.PI, how: 'climb', from: [0, COCKPIT, 4.3], pitch: 0, seconds: 3.2 },
};

export const ROOM_PLAN = { climb: MAX_STEP, eye: EYE, threshold: THRESHOLD, porch: PORCH };

// Each file and the most triangles it may add, all zones together; and the most any zone with the
// zones through its doorways may hold.
export const BUDGET = {
  ways: 27000,                                      // the tube, the hatch bay, the hex door, the ladder and its hatch
  deck: 84000,                                      // the lounge
  quarters: 32500,
  cockpit: 79000,
  entry: 1500,                                      // what is built round the hull outside while boarding
  seen: 129000,
};

///////////////
// The wings and pods in flight
///////////////

export const LIFT_K = 0.4;                          // where in the pose the high V is
export const OPEN = 1.3;                            // flat, the blades fanned wide: only clear of the hangar
export const HANGAR_BOUNDS = { half: 11, fore: 12.1, aft: 12.5, tall: 13.25, below: 0.3 };

// How the hull is posed `k` of the way from on its berth (0) through the high V of lifting off
// (LIFT_K) to flat in the hangar (1), and on, once out of it, to the blades fanned wide (OPEN): each
// wing's raise about its hinge, how far its blades are fanned (0 stowed, 1 wide), and each blade's
// turn about the wing's normal.
export function pose(k) {
  const s = clamp(k, 0, OPEN);
  const raise = s <= LIFT_K
    ? WING.rest + (WING.lift - WING.rest) * smooth(0, LIFT_K, s)
    : WING.lift + (WING.cruise - WING.lift) * smooth(LIFT_K, 1, s);
  const mix = (from, to, f) => (f >= 1 ? to.slice() : from.map((v, i) => v + (to[i] - v) * f));
  const blades = s <= LIFT_K ? mix(BLADES.stow, BLADES.lift, smooth(0, LIFT_K, s))
    : s <= 1 ? mix(BLADES.lift, BLADES.transit, smooth(LIFT_K, 1, s))
      : mix(BLADES.transit, BLADES.spread, smooth(1, OPEN, s));
  return { raise, fan: smooth(0, LIFT_K, s), blades };
}

export const RATE = 0.3;                            // the most of the pose made in a second

// Where the pose should be for what the cabin is doing (`drive`, contract.md): on the berth while
// docked; the high V as it lifts off the berth and climbs, flattening as it flies out of the hangar;
// the blades fanned wide in the jump, in orbit and coming out of the jump at the planet; the high V
// again as it flies into the hangar and comes down, and as on the berth once it has settled.
export function poseTarget(drive = {}) {
  const hangar = (drive.outside ?? 'hangar') === 'hangar';
  const f = clamp(drive.flight ?? 0);
  switch (drive.phase) {
    case 'lift': return hangar ? LIFT_K + (1 - LIFT_K) * smooth(0.5, 1, f) : OPEN;
    case 'jump':
    case 'vortex':
    case 'orbit': return OPEN;
    case 'drop': return hangar ? LIFT_K : OPEN;
    case 'land': return hangar ? LIFT_K : OPEN;
    default: return 0;
  }
}

export const SWIVEL = 1.2;                          // how far the pods turn nozzle-down to hold the hop

// How far the four pods are turned nozzle-down, 0 level to 1 straight down: down over the first part
// of lifting off, back level as it flies away down the hangar; and the other way as it settles.
export function swivel(drive = {}) {
  const phase = drive.phase ?? 'docked';
  if (phase !== 'lift' && phase !== 'land') return 0;
  if ((drive.outside ?? 'hangar') !== 'hangar') return 0;
  const f = clamp(drive.flight ?? 0);
  return smooth(0, 0.12, f) * (1 - smooth(0.35, 0.6, f));
}

///////////////
// The tape
///////////////

// Awesome Mix Vol. 1, the cassette in Quill's deck, side by side: title and artist.
export const TRACKS = [
  ['Hooked on a Feeling', 'Blue Swede'],
  ['Go All the Way', 'Raspberries'],
  ['Spirit in the Sky', 'Norman Greenbaum'],
  ['Moonage Daydream', 'David Bowie'],
  ['Fooled Around and Fell in Love', 'Elvin Bishop'],
  ["I'm Not in Love", '10cc'],
  ['I Want You Back', 'The Jackson 5'],
  ['Come and Get Your Love', 'Redbone'],
  ['Cherry Bomb', 'The Runaways'],
  ['Escape (The Pina Colada Song)', 'Rupert Holmes'],
  ['O-o-h Child', 'The Five Stairsteps'],
  ["Ain't No Mountain High Enough", 'Marvin Gaye and Tammi Terrell'],
];

