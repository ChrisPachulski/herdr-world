// The measures of the architectural reconfiguration room, read by plan.js (what is walked) and by
// reconfiguration.js (what is drawn), so the two cannot part. All in the room's own coordinates:
// x across it, to the right going in, d in from the door, heights over the door's floor.

export const DROP = 5;                                // how far the hall lies below the door
export const TREE = [1.1, 3.45];                     // where the trunk stands
export const UPPER = { x: [-3.5, 5.5], d: [0.5, 5], y: 7 };             // the open shaft over the gallery
export const LOWER = { x: [-4, 6], d: [0.5, 9.5], y: -0.72 };           // the hall, its ceiling where the shaft is not over it
export const EDGE = { front: 2.63, right: 0.82, left: -1.5, bay: [-1.0, 3.5] };   // the gallery's edge over the drop: before the door (as far right as the stair), down the left, and the bay at its end

// The stair: from the gallery to the right of the door along the front wall, round and down the right
// wall, and round behind the tree to its roots. Its middle line is straights and quarter rounds.
export const STAIR = { half: 0.75, walk: 0.285, risers: 30, x: 1.25 };
const LINE = [
  { from: [STAIR.x, 1.19], to: [2.89, 1.19] },
  { mid: [2.89, 3.09], r: 1.9, a0: -Math.PI / 2, a1: 0 },
  { from: [4.79, 3.09], to: [4.79, 5.0] },
  { mid: [3.09, 5.0], r: 1.7, a0: 0, a1: Math.PI / 2 },
  { from: [3.09, 6.7], to: [2.2, 6.7] },
].map((run) => ({ ...run, long: run.r ? run.r * (run.a1 - run.a0) : Math.hypot(run.to[0] - run.from[0], run.to[1] - run.from[1]) }));
export const LONG = LINE.reduce((sum, run) => sum + run.long, 0);

// The stair's middle at s metres along it: { at: [x, d], way: [x, d] } the way it runs there.
export function stairAt(s) {
  let left = s;
  for (const run of LINE) {
    if (left <= run.long || run === LINE.at(-1)) {
      if (run.r) {
        const a = run.a0 + left / run.r;
        return { at: [run.mid[0] + Math.cos(a) * run.r, run.mid[1] + Math.sin(a) * run.r], way: [-Math.sin(a), Math.cos(a)] };
      }
      const way = [(run.to[0] - run.from[0]) / run.long, (run.to[1] - run.from[1]) / run.long];
      const on = left;
      return { at: [run.from[0] + way[0] * on, run.from[1] + way[1] * on], way };
    }
    left -= run.long;
  }
  return null;
}
// The height of the stair's smooth slope s metres along it, and how far along it is at a height.
export const stairY = (s) => -DROP * Math.min(1, Math.max(0, s / LONG));
export const alongAt = (y) => (-y / DROP) * LONG;

// The stair cut into short straight pieces, each { at, half, turn, s } about its own middle.
const pieces = (from, to, each, half, over) => {
  const n = Math.ceil((to - from) / each);
  const long = (to - from) / n;
  return Array.from({ length: n }, (_, k) => {
    const s = from + long * (k + 0.5);
    const { at, way } = stairAt(s);
    return { at, half: [half, long / 2 + over], turn: Math.atan2(-way[0], way[1]), s, way };
  });
};
const steps = pieces(-0.12, LONG + 0.12, 0.36, STAIR.walk, 0.06).map(({ at, half, turn, s, way }) => ({
  at, half, turn, floor: (x, d) => stairY(s + (x - at[0]) * way[0] + (d - at[1]) * way[1]),
}));

const OFF = 0.36;                                     // how far the walk keeps from anything drawn (plan.js CLEAR)
const RAIL = 0.05 + OFF;                              // and from the middle of a rail
export const SHUT = 4.9;                              // from here on along it the stair is closed in below, to the floor
// What is walked: the gallery, the stair and the hall.
export const WAYS = [
  { at: [0, 0.9], half: [0.44, 0.04], y: 0 },          // where the rounded way through the door gives on it,
  { at: [0.4, 1.06], r: 0.2, y: 0 },                   // round to the right with no corner to stop at,
  { at: [0.853, 0.9125], half: [0.357, 0.0265], y: 0 },// and along the wall as far as the stair
  { at: [(-3.04 + EDGE.right - RAIL) / 2, (0.88 + EDGE.front - RAIL) / 2], half: [(EDGE.right - RAIL + 3.04) / 2, (EDGE.front - RAIL - 0.88) / 2], y: 0 },
  { at: [STAIR.x / 2, 1.19], half: [STAIR.x / 2 + 0.02, STAIR.walk], y: 0 },
  { at: [(-3.04 + EDGE.left - RAIL) / 2, (0.88 + 4.46) / 2], half: [(EDGE.left - RAIL + 3.04) / 2, (4.46 - 0.88) / 2], y: 0 },
  { at: [(-3.04 + EDGE.bay[0] - RAIL) / 2, (EDGE.bay[1] + RAIL + 4.46) / 2], half: [(EDGE.bay[0] - RAIL + 3.04) / 2, (4.46 - EDGE.bay[1] - RAIL) / 2], y: 0 },
  ...steps,
  { at: [1.01, 4.22], half: [4.18, 3.22], y: -DROP, holes: [
    ...pieces(SHUT, LONG - 0.42, 0.36, STAIR.half + OFF + 0.02, 0.02),
    { at: [4.9, 5.39], half: [1.21, 2.52] },           // between the stair's lower flight and the right wall
    { at: [3.6, 7.2], half: [1.14, 0.6] },             // and behind its foot
  ] },
];
// What stands in it, by storey.
const up = { low: -0.4, high: 0.4 };
const down = { low: -DROP - 0.1, high: -DROP + 0.4 };
export const STANDS = [
  { x: -2.86, d: 4.3, r: 0.44, ...up },                // the model of the ship
  { x: -2.35, d: 0.5, half: [0.4, 0.12], ...up }, { x: -2.35, d: 0.5, half: [0.76, -0.24], ...up }, { x: -1.59, d: 0.62, r: 0, ...up }, // the drawings by the door, their corner rounded
  { x: TREE[0], d: TREE[1], r: 1.42, ...down },        // the roots
  { x: -3.4, d: 3.85, half: [0.45, 1.08], ...down },     // the bench
  { x: -1.55, d: 0.83, half: [1.5, 0.33], ...down },   // the seedling pods in their bed, and the still that feeds them
  { x: -2.15, d: 6.35, half: [0.62, 0.62], ...down },  // the cradle and what has been taken out of its pod
];
