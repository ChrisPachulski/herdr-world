// The observatory's measures, for its builder (observatory.js) and the floor plan (plan.js) alike, in
// the room's own coordinates: x across it, to the right going in, and d in from its door. The drum's
// bearings are in degrees about its middle: 0 looks back toward the door's side, 90 to the right
// going in, 180 to the far side.
const RAD = Math.PI / 180;
const CLEAR = 0.36;                                   // what plan.js keeps between the walk and a drawn face

export const DRUM = { x: 4.5, d: 7.75, r: 5.6, spring: 5.0, tall: 9.0 };   // its middle, its wall, where the dome springs and its crown
export const MOUTH = { from: -75, to: -28, spring: 2.95, crown: 4.05 };    // the arch from the porch into the drum
export const PORCH = { left: -1.15, right: 1.87, front: 2, tall: 4.3 };    // the corner between the passage and the drum
export const LOFT = { y: 3.1, r: 3.9, from: -24, to: 185, thick: 0.24 };   // the ring gallery: its floor, its inner edge, its two ends
export const FLIGHT = { foot: -122, head: -175, r: 3.9, treads: 17 };       // the stair round the wall up to it
export const WINDOW = { a: 159, y: 1.6, r: 0.86 };                        // the round window, and the bearing it is at
export const SCOPE = { x: 4.5, d: 8.15, y: 3.3, off: -0.62, lift: 47, tail: 2.55, nose: 3.5, pier: 7.7 };   // where the great telescope's two axes cross, how far its tube hangs to one side, its tilt and its reach either way
export const CASE = 0.38;                              // how deep the bookcases stand
const CORNICE = 0.215;                                // how far the cornice stands out, at the eye's height on the gallery

// A point r out from the drum's middle at a bearing, as [x, d].
export const spot = (r, a) => [DRUM.x + r * Math.sin(a * RAD), DRUM.d - r * Math.cos(a * RAD)];
// The stair's height at a point, a smooth slope under its treads.
export const climb = (x, d) => {
  const a = Math.atan2(x - DRUM.x, DRUM.d - d) / RAD;
  const on = a > 90 ? a - 360 : a;
  return LOFT.y * Math.min(1, Math.max(0, (FLIGHT.foot - on) / (FLIGHT.foot - FLIGHT.head)));
};

// A stretch of a ring from bearing a0 round to a1, less than half a turn: a round floor less its
// middle and less all that lies past either end.
const past = (a, s) => {
  const n = [s * Math.cos(a * RAD), s * Math.sin(a * RAD)];
  return { at: [DRUM.x + n[0] * 12, DRUM.d + n[1] * 12], half: [24, 12], turn: Math.atan2(-n[0], n[1]) };
};
const arc = (r0, r1, a0, a1, how) => ({ at: [DRUM.x, DRUM.d], r: r1, holes: [{ at: [DRUM.x, DRUM.d], r: r0 }, past(a0, -1), past(a1, 1)], ...how });

const RAIL = LOFT.r + 0.1 + CLEAR;                    // the walk's edge along the gallery's rail and the stair's
const INNER = LOFT.r - 0.21 - CLEAR;                  // and on the floor beside the stair, clear of the drawer that stands open in its side
const SHELVED = DRUM.r - CASE - 0.075 - CLEAR;        // along the bookcases and the piers between them
export const WAYS = [
  { at: [0.045, 3.95], half: [0.595, 2.05], y: 0 },                        // through the porch
  { at: [0.95, 3.5], half: [0.45, 1.1], y: 0 },
  { at: [DRUM.x, DRUM.d], r: INNER, y: 0 },                                // the drum's floor
  arc(INNER - 0.3, SHELVED, FLIGHT.foot - 0.9, 52, { y: 0 }),
  arc(INNER - 0.3, SHELVED, 47, FLIGHT.head + 351.8, { y: 0 }),           // short of the panelled wall the stair's head stands on
  arc(RAIL, DRUM.r - CORNICE - CLEAR, FLIGHT.head - 1, FLIGHT.foot, { floor: climb }),
  arc(RAIL, DRUM.r - CORNICE - CLEAR, LOFT.from + 4.5, 105, { y: LOFT.y }),
  arc(RAIL, DRUM.r - CORNICE - CLEAR, 100, LOFT.to, { y: LOFT.y }),
];

// What stands on the floor and what on the gallery, each keeping only its own storey's feet off it.
const low = (x, d, size, more) => ({ x, d, ...(typeof size === 'number' ? { r: size } : { half: size }), high: 0.4, ...more });
const at = (r, a, size, more) => low(...spot(r, a), size, more);
const up = (r, a, size, more) => at(r, a, size, { low: LOFT.y - 0.4, high: LOFT.y + 0.4, ...more });
export const STANDING = { chair: [2.95, 8.3], spheres: [7.35, 5.55], desk: 78, seat: [4.05, 80], globe: -18, orrery: 78, wheel: 172 };
export const FURNISHED = [
  low(SCOPE.x, SCOPE.pier, 0.8),                                            // the pier on its step
  low(SCOPE.x + SCOPE.off, 6.75, [0.34, 0.62]),                             // the tail of the telescope
  low(...STANDING.chair, 0.5),                                            // the observer's chair
  low(...STANDING.spheres, 0.61),                                          // the armillary spheres
  ...[-12, -6, 0, 6, 12].map((a) => at(5.25, STANDING.desk + a, 0.46)),    // the desk and its chair
  at(...STANDING.seat, 0.3),
  at(FLIGHT.r + 0.03, FLIGHT.foot + 0.6, 0.125),                           // the newel at the stair's foot
  up(5.24, STANDING.orrery, 0.34),                                        // on the gallery: the orrery, the star globe, the dome's wheel
  up(4.95, STANDING.globe, 0.45),
  up(5.35, STANDING.wheel, 0.3),
];
