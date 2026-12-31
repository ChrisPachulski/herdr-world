// The crew aboard: a ship's own people about its rooms while the owner is inside. cast/aboard.json
// beside this file names, by ship id, the figure files that live aboard it, { "<ship>": ["<file>.glb"] }
// (git-ignored as the cast is; a checkout without it, or a file that does not load, has nobody aboard
// and throws nothing). Each figure has a home room in character (HOME, by file name; one not named
// there is given a room of the main deck, every room having somebody before any has two), stands at a
// spot there playing its idles, looks, work and habits on its own random stream (pilots.js streamOf),
// and now and then walks to another spot of its room, or through an open doorway into a room beside it
// on the same deck, drifting back home. It notices the owner near it in its room, turns to them, greets
// once and stands easy facing them until they go.
//
// A plan may give a figure a station instead, by its file name: `stations`, { "<file>.glb": { room, at:
// [x, z], facing, wander } }, a zone of the main deck, a place on its floor, a facing as the plan's
// spawns have it and how many metres it may stray from there (0 or none: it stays put). It leaves
// neither its room nor that reach, and turns back to its facing wherever it stops.
//
// Most of a ship's doors are shut until the owner comes up to them, so where the floor lies is read with
// every door open and each room keeps its own; a door that is shut when a figure comes to it is a wall
// to it. A door is a block of the plan its ship shuts by its `low` (isLeaf). While a figure is in
// an open one the block has `held` true, and the ship's door should not shut on it.
//
// The room is at true size (cabin.js TALL is the plan's eye, 1.7 m), and each figure is in its own
// file's metres, so it stands at its own height and walks at its own walk clip's measured pace, the
// clip played faster or slower with its speed. Nothing here is ship by ship: it reads the plan's
// areas, blocks and doorways (floorplan.js standAt). A spot is taken only where every point of a ring
// of REACH round it can be stood on, so no reach of an arm goes into a wall, a doorframe or a block;
// a way is walked only where every step of it can be stood on with BODY to spare all round. Nobody
// stands in a doorway, where the owner arrives, at an anchor or at a control (keep), on another's
// spot, and one walker at a time goes through a doorway. The crew are no obstacles to the owner's
// feet: a walker stops while the owner is close ahead instead.
//
// Only the main deck (y 0, or the deck the plan's most areas stand on) is used; nobody takes a stair.
// A figure is drawn only while the zone its feet are in is (the room draws zones by what the owner
// can see into, cabin.js frame).
import { THREE } from '../../storyboard/rig.js';
import { standAt, within } from '../floorplan.js';
import { copyOf, clipsOfKind, fetchFigure, envelopeOf, workOnFigure, BINS } from './figure.js';
import { streamOf, pickClip, RATE, HABIT_AFTER, GREET_DELAY, WORK_TURN, PEOPLE, HEAVY, roomFits, easeOf } from './pilots.js';
import { solidBuilder, poseOf } from './solid.js';

export const ABOARD = new URL('./cast/aboard.json', import.meta.url);

// Each figure's home zone by its file name, in character.
export const HOME = {
  'farnsworth.glb': 'bridge',
  'bender.glb': 'galley',
  'amy.glb': 'lounge',
  'hermes.glb': 'passage',
  'zoidberg.glb': 'corridor',
};

export const REACH = 0.45;                          // metres round a standing figure's feet kept standable for its arms out: the hall's 0.6 m saluting elbow at 1.35 scale is 0.44 m at true size
export const STAND = 0.3;                           // metres round a standing figure's feet kept standable at the least: its body and arms at its sides. A plan's floor stops 0.1 to 0.3 m short of its walls (the feet's margin), so the wall is 0.4 m off at least. Where REACH is clear too it may greet and play its habits; where only STAND is, it keeps its arms in
export const BODY = 0.15;                           // metres round a walking figure's feet kept standable. A plan's floor already stops short of its drawn walls by the feet's margin (0.2 m in the Planet Express ship, CLEAR_OF_WALLS), so a wall is 0.35 m off at least, a body's half width at the shoulders; fixed blocks are passed at 0.15 from their edge
export const APART = 1.1;                           // metres: a spot this near another figure's place or goal is taken
export const CLOSE = 0.6;                           // metres: figures with stations, which may be a group's, keep this far from anyone's place and way
const NUDGE = 0.25;                                 // metres: the shortest walk about a station worth taking
const WAIT = 3;                                     // metres: somebody walking this near keeps a figure with a station where it is
export const KEEP = 0.8;                            // metres kept off where the owner arrives, each anchor and each control
export const DOOR_KEEP = 0.15;                      // metres past a doorway's half width, across it, that no spot comes within
export const DOOR_DEEP = 0.85;                      // metres either side of a doorway's plane that no spot comes within, across its width and DOOR_KEEP
const GRID = 0.1;                                  // metres between the spots tried
const STEP = 0.05;                                  // metres between the steps of a way that are tried
const NOTICE = 2.6;                                 // metres: the owner this near, in the figure's room, is noticed
const FORGET = 3.6;                                 // metres: and this far again is let go
const AHEAD = 1.3;                                  // metres: the owner or another figure this near ahead holds a walker
const DOOR_AHEAD = [0.15, 0.3, 0.45];               // metres ahead that a walker looks for a door that has shut
const TURN = 2.4;                                   // radians a second a figure turns
const SQUARE = 0.25;                                // radians: a figure turns on the spot until it faces its way this nearly
const STAY = [8, 20];                              // seconds a figure stands at a spot before it goes on
const GIVE_UP = 5;                                  // seconds a held walker waits before it turns back
const RING = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);   // 16 points round: a corner pokes no more than 9 mm between two at REACH
const between = ([low, high], chance) => low + chance() * (high - low);

// Whether a block is a door's leaf: one its ship opens and shuts by its `low`, Infinity open (it stops
// nothing) and -Infinity shut.
export const isLeaf = (block) => Math.abs(block.low ?? 0) === Infinity;
// The plan with every door open, or every door shut, whichever way they are now.
export const withDoors = (plan, shut) => ({
  ...plan,
  areas: plan.areas.map((area) => ({ ...area, blocks: (area.blocks ?? []).filter((block) => shut || !isLeaf(block)).map((block) => (isLeaf(block) ? { ...block, low: -Infinity } : block)) })),
});

// The deck the crew keep to: 0 when an area stands there, else the height most areas' spawns stand at.
export function deckOf(plan) {
  const heights = plan.areas.map((area) => area.spawn?.at?.[1] ?? 0);
  if (heights.some((y) => Math.abs(y) < 0.05)) return 0;
  const count = new Map();
  for (const y of heights) count.set(y, (count.get(y) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

// Whether feet may be at (x, z) on the deck with r metres all round standable, all in one zone; the zone or null.
export function clearAt(plan, x, z, r, deck = 0) {
  const mid = standAt(plan, x, z, deck);
  if (!mid || Math.abs(mid.y - deck) > 0.05) return null;
  for (const [u, v] of RING) {
    const at = standAt(plan, x + u * r, z + v * r, deck);
    if (!at || Math.abs(at.y - deck) > 0.05) return null;
  }
  return mid.zone ?? null;
}

// Whether (x, z) is in a doorway's way: within its half width and `more` across it, and DOOR_DEEP
// either side of its plane, so a figure's ring never reaches into the way through.
export function nearDoorway(plan, x, z, more = DOOR_KEEP, deep = DOOR_DEEP) {
  return (plan.doorways ?? []).some((door) => {
    const f = door.facing ?? 0;
    const dx = x - door.at[0];
    const dz = z - door.at[2];
    const out = -dx * Math.sin(f) - dz * Math.cos(f);
    const across = dx * Math.cos(f) - dz * Math.sin(f);
    return Math.abs(across) < door.span[0] / 2 + more && Math.abs(out) < deep;
  });
}

// The places kept clear of the crew: each area's spawn and anchors, and any more given ([x, z]).
export function keptOf(plan, more = []) {
  const out = [...more];
  for (const area of plan.areas) {
    if (area.spawn) out.push([area.spawn.at[0], area.spawn.at[2]]);
    for (const anchor of Object.values(area.anchors ?? {})) out.push([anchor.at[0], anchor.at[2]]);
  }
  if (plan.threshold?.room) out.push([plan.threshold.room[0], plan.threshold.room[2]]);
  return out;
}

// The spots a figure may stand at, by zone: a grid over each area of the deck, each with the ring of
// STAND standable even with the doors shut (and `wide` where the ring of REACH is too), on the room's one
// walkable whole (gridOf), off every doorway and every kept place. Map of zone to [{ x, z }].
// spotsOf works it out at once; spotsSteps is the same work a row of the grid at a time, yielding between rows.
export function spotsOf(plan, kept = keptOf(plan), deck = deckOf(plan)) {
  return finish(spotsSteps(plan, kept, deck));
}

export function* spotsSteps(plan, kept = keptOf(plan), deck = deckOf(plan)) {
  const out = new Map();
  const grid = yield* gridSteps(plan, deck);
  for (const area of plan.areas) {
    if (Math.abs((area.spawn?.at?.[1] ?? deck) - deck) > 0.05) continue;
    const box = boundsOf(area);
    if (!box) continue;
    for (let i = Math.ceil(box[0] / GRID); i * GRID <= box[2]; i += 1) {
      for (let k = Math.ceil(box[1] / GRID); k * GRID <= box[3]; k += 1) {
        if (k % CELLS === 0) yield;
        const x = +(i * GRID).toFixed(3);
        const z = +(k * GRID).toFixed(3);
        // the cheap tests first: off the room's walkable whole, in a doorway's way or by a kept place, no ring is tried
        if (!grid.free[grid.at(x, z)]) continue;
        if (nearDoorway(plan, x, z)) continue;
        if (kept.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < KEEP)) continue;
        const zone = clearAt(grid.shut, x, z, STAND, deck);
        if (!zone || zone !== area.zone) continue;
        const wide = clearAt(grid.shut, x, z, REACH, deck) === zone;
        if (!out.has(zone)) out.set(zone, []);
        out.get(zone).push({ x, z, zone, wide });
      }
      yield;
    }
  }
  return out;
}

// A generator's steps all taken at once; its value.
function finish(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

function boundsOf(area) {
  let box = null;
  const grow = (x, z) => {
    box = box ? [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)] : [x, z, x, z];
  };
  for (const shape of area.shapes ?? []) {
    if (shape.points) for (const [x, z] of shape.points) grow(x, z);
    else if (!shape.at) continue;                  // a shape of a kind with no middle (a floor by function) is left out of the bounds
    else if (shape.half) {
      grow(shape.at[0] - shape.half[0], shape.at[1] - shape.half[1]);
      grow(shape.at[0] + shape.half[0], shape.at[1] + shape.half[1]);
    } else if (shape.r) {
      grow(shape.at[0] - shape.r, shape.at[1] - shape.r);
      grow(shape.at[0] + shape.r, shape.at[1] + shape.r);
    }
  }
  return box;
}

// Whether every STEP of the straight way from a to b can be stood on with BODY all round.
export function clearWay(plan, a, b, deck = 0) {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const parts = Math.max(1, Math.ceil(far / STEP));
  for (let i = 0; i <= parts; i += 1) {
    if (!clearAt(plan, a.x + ((b.x - a.x) * i) / parts, a.z + ((b.z - a.z) * i) / parts, BODY, deck)) return false;
  }
  return true;
}

// The deck as a grid of cells GRID apart, each true where feet may be there with BODY all round when the
// doors are open: { at(x, z) -> cell index or -1, free: Uint8Array, leaf: Uint8Array (a door's leaf
// reaches the cell when shut), shut: the plan with its doors shut, cols, rows, x0, z0 }. Read once a plan.
// gridOf works it out at once; gridSteps is the same work a column at a time, yielding between columns.
const grids = new WeakMap();
export function gridOf(plan, deck = deckOf(plan)) {
  return finish(gridSteps(plan, deck));
}

export function* gridSteps(plan, deck = deckOf(plan)) {
  if (grids.has(plan)) return grids.get(plan);
  let box = null;
  for (const area of plan.areas) {
    if (Math.abs((area.spawn?.at?.[1] ?? deck) - deck) > 0.05) continue;
    const b = boundsOf(area);
    if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b;
  }
  box ??= [0, 0, 0, 0];
  const x0 = Math.floor(box[0] / GRID) * GRID;
  const z0 = Math.floor(box[1] / GRID) * GRID;
  const cols = Math.round((box[2] - x0) / GRID) + 2;
  const rows = Math.round((box[3] - z0) / GRID) + 2;
  const free = new Uint8Array(cols * rows);
  const leaf = new Uint8Array(cols * rows);
  const zone = new Array(cols * rows).fill(null);
  const [open, shut] = [withDoors(plan, false), withDoors(plan, true)];
  // Shut, the plan differs from open only by its doors' leaves, and a leaf stops feet only where it is: a cell
  // further from every leaf than the leaf's own reach and BODY stands shut as it does open, and is not asked.
  const leaves = shut.areas.flatMap((area) => (area.blocks ?? []).filter(isLeaf)).map((block) => ({ at: block.at ?? [0, 0], reach: (block.half ? Math.hypot(...block.half) : block.r ?? Infinity) + BODY + 1e-6 }));
  const byLeaf = (x, z) => leaves.some(({ at, reach }) => Math.hypot(x - at[0], z - at[1]) <= reach);
  for (let i = 0; i < cols; i += 1) {
    for (let k = 0; k < rows; k += 1) {
      const c = k * cols + i;
      zone[c] = clearAt(open, x0 + i * GRID, z0 + k * GRID, BODY, deck);
      free[c] = zone[c] ? 1 : 0;
      leaf[c] = zone[c] && byLeaf(x0 + i * GRID, z0 + k * GRID) && !clearAt(shut, x0 + i * GRID, z0 + k * GRID, BODY, deck) ? 1 : 0;
      if (k % CELLS === CELLS - 1) yield;
    }
    yield;
  }
  // of each room, the joined stretch of floor that has the most of its cells: the room's one walkable
  // whole, so no figure is left where it cannot walk to the rest of it (a corner cut off by furniture at
  // the body's width), and no room is left out for being cut off from the others
  const part = new Int32Array(free.length).fill(-1);
  const best = new Map();                           // zone -> { part, size }
  for (let c = 0, n = 0; c < free.length; c += 1) {
    if (!free[c] || part[c] >= 0) continue;
    const stack = [c];
    part[c] = n;
    const sizes = new Map();
    while (stack.length) {
      const cell = stack.pop();
      sizes.set(zone[cell], (sizes.get(zone[cell]) ?? 0) + 1);
      const i = cell % cols;
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (i + di < 0 || i + di >= cols) continue;
        const next = cell + dk * cols + di;
        if (next >= 0 && next < free.length && free[next] && part[next] < 0) {
          part[next] = n;
          stack.push(next);
        }
      }
    }
    for (const [id, size] of sizes) if (size > (best.get(id)?.size ?? 0)) best.set(id, { part: n, size });
    n += 1;
  }
  for (let c = 0; c < free.length; c += 1) if (free[c] && part[c] !== best.get(zone[c]).part) free[c] = 0;
  const grid = { x0, z0, cols, rows, free, leaf, shut, deck, point: (cell) => ({ x: x0 + (cell % cols) * GRID, z: z0 + Math.floor(cell / cols) * GRID }) };
  grid.at = (x, z) => {
    const i = Math.round((x - x0) / GRID);
    const k = Math.round((z - z0) / GRID);
    return i < 0 || k < 0 || i >= cols || k >= rows ? -1 : k * cols + i;
  };
  grids.set(plan, grid);
  return grid;
}

// The doorway (its id) that (x, z) is in the way through, or null.
export function doorwayAt(plan, x, z) {
  return (plan.doorways ?? []).find((door) => {
    const f = door.facing ?? 0;
    const dx = x - door.at[0];
    const dz = z - door.at[2];
    return Math.abs(dx * Math.cos(f) - dz * Math.sin(f)) < door.span[0] / 2 + 0.1 && Math.abs(-dx * Math.sin(f) - dz * Math.cos(f)) < 0.5;
  })?.id ?? null;
}

// The zones beside a zone, through the plan's doorways on the deck that no shut door stands in.
export function besideOf(plan, zone, deck = deckOf(plan)) {
  const zoneOf = new Map(plan.areas.map((area) => [area.id, area.zone]));
  const shut = plan.areas.flatMap((area) => (area.blocks ?? []).filter((block) => block.low === -Infinity));
  return [...new Set((plan.doorways ?? []).filter((door) => Math.abs(door.at[1] - deck) < 0.05 && !shut.some((block) => within(block, door.at[0], door.at[2]))).map((door) => door.between.map((id) => zoneOf.get(id) ?? id)).filter((pair) => pair.includes(zone)).map((pair) => pair.find((other) => other !== zone)))];
}

// A way from a figure's place to a spot, as points to walk through, or null when none is clear or it
// is longer than most metres: the shortest over the grid's free cells, round any door that is shut now,
// pulled straight wherever every step between two of its points is clear (clearWay). A point in a doorway's way carries its id (door).
export function wayTo(plan, grid, from, to, most = 16) {
  const start = grid.at(from.x, from.z);
  const end = grid.at(to.x, to.z);
  if (start < 0 || end < 0 || !grid.free[end]) return null;
  if (clearWay(plan, from, to, grid.deck)) return [{ x: to.x, z: to.z, door: doorwayAt(plan, (from.x + to.x) / 2, (from.z + to.z) / 2) }].map(tag(plan, from));
  const came = new Int32Array(grid.free.length).fill(-1);
  const cost = new Float32Array(grid.free.length).fill(Infinity);
  cost[start] = 0;
  let edge = [start];
  const { cols } = grid;
  while (edge.length && cost[end] === Infinity) {
    const next = [];
    for (const cell of edge) {
      const i = cell % cols;
      for (const [di, dk, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) {
        if (i + di < 0 || i + di >= cols) continue;
        const to2 = cell + dk * cols + di;
        if (to2 < 0 || to2 >= grid.free.length || !grid.free[to2]) continue;
        if (grid.leaf[to2] && cost[to2] === Infinity && !clearAt(plan, grid.point(to2).x, grid.point(to2).z, BODY, grid.deck)) continue;
        if (di && dk && (!grid.free[cell + di] || !grid.free[cell + dk * cols])) continue;
        // breadth first, each cell taken once from the first that reaches it (the way is pulled straight after)
        const c = cost[cell] + d * GRID;
        if (cost[to2] === Infinity && c <= most) {
          cost[to2] = c;
          came[to2] = cell;
          next.push(to2);
        }
      }
    }
    edge = next;
  }
  if (cost[end] === Infinity) return null;
  const cells = [];
  for (let cell = end; cell !== -1 && cell !== start; cell = came[cell]) cells.unshift(cell);
  const points = cells.map(grid.point);
  points[points.length - 1] = { x: to.x, z: to.z };
  // pull it straight
  const out = [];
  let at = from;
  let i = 0;
  // forward from each kept point as far as the line stays clear (the first that is not ends it), so
  // a long way costs its length times the points kept, not its length squared
  while (i < points.length) {
    let far = i;
    for (let j = i + 1; j < points.length && clearWay(plan, at, points[j], grid.deck); j += 1) far = j;
    if (far === i && !clearWay(plan, at, points[i], grid.deck)) return null;
    out.push(points[far]);
    at = points[far];
    i = far + 1;
  }
  return out.map(tag(plan, from));
}

// Each point of a way with the doorway its leg to it goes through, if any.
function tag(plan, from) {
  let at = from;
  return (point) => {
    let door = null;
    const far = Math.hypot(point.x - at.x, point.z - at.z);
    for (let s = 0; s <= far && !door; s += 0.1) door = doorwayAt(plan, at.x + ((point.x - at.x) * s) / (far || 1), at.z + ((point.z - at.z) * s) / (far || 1));
    at = point;
    return { x: point.x, z: point.z, door };
  };
}

// A home zone for a figure file: HOME's when it has a spot; else, where HOME's has none (a room too
// small to stand in clear of its walls and doorways), the room through a doorway from it with the
// most spots; else the room nobody lives in with the most spots, and once somebody lives in each, the
// one with the most to each who would live there. Nobody is given a room that is lived in while
// another is not. spots is spotsOf's; taken, how many live in each zone already.
export function homeOf(name, spots, plan = { areas: [], doorways: [] }, taken = new Map()) {
  const zones = [...spots.keys()].filter((zone) => spots.get(zone).length);
  const living = (zone) => taken.get(zone) ?? 0;
  const bare = zones.some((zone) => !living(zone));
  const has = (zone) => !!spots.get(zone)?.length && !(bare && living(zone));
  const own = HOME[name];
  if (own && has(own)) return own;
  if (own) {
    const zoneOf = new Map(plan.areas.map((area) => [area.id, area.zone]));
    const beside = (plan.doorways ?? []).map((door) => door.between.map((id) => zoneOf.get(id) ?? id)).filter((pair) => pair.includes(own)).map((pair) => pair.find((zone) => zone !== own));
    const best = beside.filter(has).sort((a, b) => spots.get(b).length - spots.get(a).length)[0];
    if (best) return best;
  }
  const share = (zone) => spots.get(zone).length / (living(zone) + 1);
  return zones.filter(has).sort((a, b) => share(b) - share(a))[0] ?? null;
}

// The next spot for a figure: one free spot (APART from every other figure's place and goal) of its
// own zone, of a zone beside it or of home, whichever its stream picks, with a way to it; or null.
export function nextSpot(plan, grid, spots, me, others, chance, check = () => true) {
  const beside = besideOf(plan, me.zone, grid.deck).filter((zone) => spots.get(zone)?.length);
  const away = me.zone !== me.home;
  let wants;
  const roll = chance();
  if (away && roll < 0.6 && beside.includes(me.home)) wants = [me.home];
  else if (roll < 0.3) wants = [me.zone];
  else wants = beside.length ? [beside[Math.floor(chance() * beside.length)]] : [me.zone];
  wants.push(me.zone);
  const free = (spot) => others.every((other) => Math.hypot(spot.x - other.x, spot.z - other.z) >= APART && (!other.goal || Math.hypot(spot.x - other.goal.x, spot.z - other.goal.z) >= APART));
  for (const zone of wants) {
    const list = (spots.get(zone) ?? []).filter(free);
    for (let tries = 0; tries < 10 && list.length; tries += 1) {
      const spot = list.splice(Math.floor(chance() * list.length), 1)[0];
      if (Math.hypot(spot.x - me.x, spot.z - me.z) < 0.8) continue;
      const way = wayTo(plan, grid, me, spot);
      if (way && check(me, way)) return { spot, way };
    }
  }
  return null;
}

// The least distance between the straight way from a to b and a point.
function gapOf(a, b, p) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}

// Whether two figures reach into one another, each { x, z, heading, room }, its room the one its clip needs
// (figure.js envelopeOf): some point of one, in some slab, no farther than margin from the other's.
export function meet(a, b, margin = SKIN) {
  if (Math.hypot(a.x - b.x, a.z - b.z) >= a.room.most + b.room.most + margin) return false;
  const width = (2 * Math.PI) / BINS;
  const into = (p, q) => {
    for (let s = 0; s < p.room.reach.length; s += 1) {
      if (!p.room.reach[s] || !q.room.reach[s]) continue;
      for (let k = 0; k < BINS; k += 1) {
        const angle = p.heading - Math.PI + (k + 0.5) * width;
        for (let far = p.room.sectors[s * BINS + k]; far > 0; far -= STEP) {
          const dx = p.x + Math.sin(angle) * far - q.x;
          const dz = p.z + Math.cos(angle) * far - q.z;
          const bin = Math.floor((Math.atan2(dx, dz) - q.heading + Math.PI) / width);
          const reach = q.room.sectors[s * BINS + (((bin % BINS) + BINS) % BINS)];
          if (reach && Math.hypot(dx, dz) <= reach + margin) return true;
        }
      }
    }
    return false;
  };
  return into(a, b) || into(b, a);
}

// The next spot for a figure with a station: one of its spots, all of them by its station, straight there
// and apart(other) at least from everybody all the way; or null, as it is while somebody near is walking.
export function nextByStation(plan, list, me, others, chance, check = () => true, deck = 0, apart = () => CLOSE) {
  if (others.some((other) => other.way && Math.hypot(other.x - me.x, other.z - me.z) < WAIT)) return null;
  const left = list.filter((spot) => Math.hypot(spot.x - me.x, spot.z - me.z) >= NUDGE && others.every((other) => gapOf(me, spot, other) >= apart(other)));
  for (let tries = 0; tries < 10 && left.length; tries += 1) {
    const spot = left.splice(Math.floor(chance() * left.length), 1)[0];
    const way = [{ x: spot.x, z: spot.z, door: null }];
    if (clearWay(plan, me, spot, deck) && check(me, way)) return { spot, way };
  }
  return null;
}

// The ships' aboard figures from the manifest: a Map of ship id to its figures, each with its file
// name (figure.file). A file that does not load is said once and left out.
export async function readAboard(manifest, load, base = ABOARD) {
  const out = new Map();
  for (const [ship, files] of Object.entries(manifest ?? {})) {
    const figures = [];
    for (const name of [files].flat()) {
      try {
        figures.push(Object.assign(await load(new URL(name, base)), { file: name }));
      } catch (error) {
        console.warn('The crew member ' + name + ' aboard ' + ship + ' did not load; they are left out.', error);
      }
    }
    out.set(ship, figures);
  }
  return out;
}

const loaded = new Map();
const listed = new Map();                           // ship -> a promise of whether the manifest lists a crew for it, kept long before its figures are read
export const crewListed = (ship) => listed.get(ship) ?? Promise.resolve(false);
// The figures aboard one ship, read once a ship and kept: [] when there is no manifest or no entry.
export function figuresAboard(ship, fetchJson = async (url) => {
  const response = await fetch(url).catch(() => null);
  return response?.ok ? response.json() : null;
}, load = fetchFigure) {
  if (!loaded.has(ship)) {
    const read = (async () => fetchJson(ABOARD))();
    listed.set(ship, read.then((all) => [all?.[ship] ?? []].flat().length > 0, () => false));
    loaded.set(ship, (async () => {
      try {
        const manifest = await read;
        if (!manifest?.[ship]) return [];
        return (await readAboard({ [ship]: manifest[ship] }, load)).get(ship) ?? [];
      } catch (error) {
        console.warn('The crew aboard ' + ship + ' did not load.', error);
        return [];
      }
    })());
  }
  return loaded.get(ship);
}

// How a figure fits in a room's solid (solid.js, the room's own triangles), at true size (scale 1),
// as pilots.js clearanceOf has it for the hall: a clip fits where no square the room marks in a
// slab lies within the clip's reach in that slab (figure.js envelopeOf), at every heading or at
// one heading and so far either side. A clip whose reach is not worked out yet does not fit.
export const MARGIN = 0.08;                         // metres a figure standing easy keeps from the room past its reach (pilots.js)
export const SKIN = 0.03;                           // metres any other clip keeps past its reach (pilots.js)
export const STRIDE = 0.125;                        // metres: a way's walk is fitted at the middle of each piece this long (pilots.js)
export const SWAY = 0.3;                            // radians either side of a way's heading its walk is fitted at (pilots.js)
export const TIGHT = 0.1;                           // radians either side, where it does not fit SWAY (pilots.js)
export const SETTLE = 0.15;                         // radians either side of its heading a standing clip is fitted at (pilots.js)
const SQUARE_UP = 0.05;                             // radians: a figure turns on the spot until it faces its way this nearly, and walks the way at its heading
const POSES = 8;                                    // poses of the crew's clips worked out a tick (figure.js workOnFigure), as the hall's pilots
const CELLS = 8;                                    // points of the grid worked out between hand-backs (spotsSteps, gridSteps)
export const PREP = 4;                              // milliseconds a sixtieth of a second of working out the room's spots and grid (spotsSteps), until they are done
const PREP_MOST = 3;                                // times PREP a tick at the most: a tick that stands for more time (the page ticks half as often while the owner rests) works as much longer
const shareOf = (dt) => PREP * Math.min(PREP_MOST, Math.max(1, dt * 60));   // milliseconds of that work a tick of dt seconds

// The hall's pilots who are aboard with the owner too: those whose figure is read from the same file as one
// of the crew now in the rooms (digests, createAboard's). A ship's pilots may be among its crew, as Fry and
// Leela are the Planet Express ship's, and nobody is in two places at once: the hangar puts these out of
// sight while the owner is inside (hangar.js).
export function twinsOf(pilots, digests) {
  if (!digests.length) return [];
  const aboard = new Set(digests);
  return pilots.filter((pilot) => aboard.has(pilot.figure?.digest));
}

// A room's solid begun ahead of boarding (prepareAboard): the crew then made in that room goes on with it.
const solidsAhead = new WeakMap();                  // a room's scene -> { builder, solid }
const builderOf = (scene, zones, deck) => {
  const groups = new Set(zones.values());
  return solidBuilder(scene, deck, { counted: (object) => groups.has(object) || !!object.userData?.zone });
};

// A tick's share of some figures' clips' reach (figure.js workOnFigure): POSES poses, the first figure's first
// and of each its ease and walk before the rest. Gives whether any was left to work out.
function workPoses(figures) {
  let budget = POSES;
  for (const f of figures) {
    if (budget <= 0) break;
    const first = [easeOf(f), 'walk', 'greet', 'salute', ...clipsOfKind(f.clips, 'idle'), ...clipsOfKind(f.clips, 'look'), ...clipsOfKind(f.clips, 'work'), ...clipsOfKind(f.clips, 'habit')];
    budget -= workOnFigure(f, 1, budget, first);
  }
  return budget < POSES;
}

// A crew's way made ready ahead of boarding (cabin.js ready), a share a tick as the crew aboard would: the
// ship's figures begin to be read at once, and once the manifest says it has a crew its spots are worked
// out, the room's solid is made (given its scene and zones) and each figure read has its clips' reach
// worked out. The crew made after goes on from wherever this got to. tick(dt) gives true once there is
// nothing more to do here: all of it done, or nobody aboard.
export function prepareAboard({ scene = null, zones = new Map(), plan, ship, keep = [], figures = figuresAboard(ship), now = clock }) {
  if (!plan?.areas) return { tick: () => true };
  let list = Array.isArray(figures) ? figures : null;                // the figures, once read
  let wanted = list ? list.length > 0 : null;                        // null until the manifest is read
  if (!list) {
    crewListed(ship).then((yes) => { wanted = yes && wanted !== false; }, () => { wanted = false; });
    Promise.resolve(figures).then((read) => {
      list = read ?? [];
      if (!list.length) wanted = false;
    }, () => {
      list = [];
      wanted = false;
    });
  }
  const deck = deckOf(plan);
  let work = null;
  let made = null;
  return {
    tick(dt) {
      if (wanted === null) return false;
      if (!wanted) return true;
      work ??= spotsOfPlan(plan, keptOf(plan, keep), deck);
      const spots = workSpots(work, now, now() + shareOf(dt));
      if (scene && !made) {
        if (!solidsAhead.has(scene)) solidsAhead.set(scene, { builder: builderOf(scene, zones, deck), solid: null });
        made = solidsAhead.get(scene);
      }
      if (made && !made.solid) made.solid = made.builder.build(MAP_SHARE);
      const posed = !!list && !workPoses(list);
      return !!spots && (!made || !!made.solid) && posed;
    },
  };
}
const clock = () => globalThis.performance?.now?.() ?? Date.now();
// A plan's spots, by the places kept clear in it: { found, steps }. Whoever wants them works the same steps
// (the crew aboard, or the room made ready ahead of boarding), and once found they are kept: nothing changes them.
const spotsKept = new WeakMap();
function spotsOfPlan(plan, kept, deck) {
  const key = kept.map(([x, z]) => x.toFixed(2) + ',' + z.toFixed(2)).join(' ') + '|' + deck;
  if (!spotsKept.has(plan)) spotsKept.set(plan, new Map());
  const byKept = spotsKept.get(plan);
  if (!byKept.has(key)) byKept.set(key, { found: null, steps: spotsSteps(plan, kept, deck) });
  return byKept.get(key);
}
// A share of that work: its steps until the spots are found or the clock passes `until`. Gives the spots, or null.
function workSpots(work, now, until) {
  while (!work.found && now() < until) {
    const { done, value } = work.steps.next();
    if (done) work.found = value;
  }
  return work.found;
}
const MAP_SHARE = 3000;                             // triangles of the room's solid drawn a tick (solid.js solidBuilder), as the hall's pilots
export function fitOf(solid, pose, figure) {
  const room = (name) => envelopeOf(figure, name, 1);
  const every = new Map();
  return {
    ready: () => !!room(easeOf(figure)) && !!room('walk'),
    // the clip fits at every heading
    every(name, x, z, margin = SKIN) {
      const key = name + ':' + Math.round(x * 100) + ',' + Math.round(z * 100);
      if (!every.has(key)) {
        const r = room(name);
        if (!r) return false;
        every.set(key, roomFits(solid, pose, r, x, z, 0, { margin }));
      }
      return every.get(key);
    },
    // the clip fits at this heading, spread either side
    at(name, x, z, heading, spread = SETTLE, slack = 0) {
      const r = room(name);
      return !!r && roomFits(solid, pose, r, x, z, heading, { spread, slack, margin: SKIN });
    },
  };
}

// Whether a figure may walk a way from where it stands: each leg's walk fitted at the leg's heading
// (SWAY either side, else TIGHT) at the middle of every STRIDE of it, and at each corner its ease
// fitted through the turn it makes there on the spot.
export function wayFits(fit, figure, from, way) {
  let at = from;
  let heading = null;
  for (const point of way) {
    const far = Math.hypot(point.x - at.x, point.z - at.z);
    if (far < 1e-6) continue;
    const next = Math.atan2(point.x - at.x, point.z - at.z);
    if (heading !== null) {
      const turn = Math.atan2(Math.sin(next - heading), Math.cos(next - heading));
      if (!fit.at(easeOf(figure), at.x, at.z, heading + turn / 2, Math.abs(turn) / 2 + SETTLE)) return false;
    }
    const pieces = Math.max(1, Math.ceil(far / STRIDE));
    for (let i = 0; i < pieces; i += 1) {
      const x = at.x + ((point.x - at.x) * (i + 0.5)) / pieces;
      const z = at.z + ((point.z - at.z) * (i + 0.5)) / pieces;
      if (!fit.at('walk', x, z, next, SWAY, STRIDE / 2) && !fit.at('walk', x, z, next, TIGHT, STRIDE / 2)) return false;
    }
    heading = next;
    at = point;
  }
  return true;
}

// The crew in a room: { scene, zones, plan } of the room (cabin.js roomOf), the ship's id, places to
// keep clear ([x, z], the controls), and the figures (a promise or a list; figuresAboard by default).
// The room's solid is made a share a tick from its own triangles, zone groups counted as shown, and
// each figure's clips' reach a few poses a tick; a figure is put in once its ease and walk are worked
// out, at a spot of its own where its ease fits. Gives { ready, tick(dt, seconds, owner), where(), dispose() };
// owner is { x, z, zone } or null. ready resolves to the crew once every figure is in.
export function createAboard({ scene, zones = new Map(), plan, ship, keep = [], figures = figuresAboard(ship), now = clock }) {
  const crew = [];
  let gone = false;
  if (!plan?.areas) return { tick() {}, where: () => [], dispose() {}, ready: Promise.resolve([]) };
  const deck = deckOf(plan);
  // The spots and the deck's grid, worked out only once there is someone to place, and then
  // PREP milliseconds a sixtieth of a second (spotsSteps), so boarding a big room is not held up by them. The
  // milliseconds are read off `now`: the machine's clock on the page; a test hands in its own, which
  // gives every tick the same share of the work however busy the machine is.
  // The work is the plan's own (spotsOfPlan): a room made ready ahead has begun it, and a ship boarded
  // again has its spots at once.
  let candidates = null;
  let grid = null;
  const work = spotsOfPlan(plan, keptOf(plan, keep), deck);
  let coming = false;                               // a ship with a crew, its figures still being read: the spots and the solid are begun meanwhile
  // The room's solid: the one begun ahead of boarding for this scene (prepareAboard), gone on with here, or
  // one of its own. A later boarding makes its own again, of the room as it then stands.
  const made = solidsAhead.get(scene) ?? { builder: builderOf(scene, zones, deck), solid: null };
  solidsAhead.delete(scene);
  let solid = made.solid;
  const pose = poseOf(scene);
  const doors = new Map();                          // doorway id -> the figure going through it
  const leaves = [...new Set(plan.areas.filter((area) => Math.abs((area.spawn?.at?.[1] ?? deck) - deck) <= 0.05).flatMap((area) => (area.blocks ?? []).filter(isLeaf)))];
  // Whether a body at (x, z) reaches a leaf.
  const touches = (leaf, x, z) => within(leaf, x, z) || RING.some(([u, v]) => within(leaf, x + u * BODY, z + v * BODY));
  const barred = (x, z) => leaves.some((leaf) => leaf.low === -Infinity && touches(leaf, x, z));
  const stationOf = (file) => plan.stations?.[file] ?? null;
  let posts = [];                                   // the stations of those aboard, which the others keep off
  let waiting = [];                                 // figures read, not yet in: { figure, chance }
  let settle;
  const ready = new Promise((resolve) => { settle = resolve; });
  let taken = false;
  const take = (list) => {
    taken = true;
    coming = false;
    if (gone) return;
    waiting = (list ?? []).map((figure, i) => ({ figure, file: figure.file ?? 'figure-' + i }));
    posts = waiting.map(({ file }) => stationOf(file)).filter(Boolean);
    if (!waiting.length) settle(crew);
  };
  if (Array.isArray(figures)) take(figures);
  else {
    crewListed(ship).then((yes) => { coming = yes && !taken && !gone; });
    Promise.resolve(figures).then(take).catch(() => { coming = false; settle(crew); });
  }

  // A figure's own spots, by zone: the plan's candidates where its ease fits at every heading, off the others' stations.
  function spotsFor(fit, figure) {
    const out = new Map();
    for (const [zone, list] of candidates) {
      const own = list.filter((spot) => posts.every(({ at }) => Math.hypot(spot.x - at[0], spot.z - at[1]) >= APART) && fit.every(easeOf(figure), spot.x, spot.z, MARGIN)).map((spot) => ({ ...spot }));
      if (own.length) out.set(zone, own);
    }
    return out;
  }

  // A figure's spots by its station, the nearest to it first: the station itself, though an anchor or a
  // control be near, and the plan's candidates no farther from it than it may stray.
  function spotsBy(station, fit, figure) {
    const { room, at: [x, z], wander = 0 } = station;
    const off = (spot) => Math.hypot(spot.x - x, spot.z - z);
    const post = clearAt(grid.shut, x, z, STAND, deck) === room && !nearDoorway(plan, x, z) ? [{ x, z, zone: room }] : [];
    const list = [...post, ...(candidates.get(room) ?? []).filter((spot) => off(spot) <= wander)];
    return list.filter((spot) => fit.every(easeOf(figure), spot.x, spot.z, MARGIN)).sort((a, b) => off(a) - off(b));
  }

  function place(entry) {
    const { figure, file } = entry;
    const fit = fitOf(solid, pose, figure);
    const chance = streamOf('aboard:' + ship + ':' + file);
    const station = stationOf(file);
    if (station) {
      const list = spotsBy(station, fit, figure);
      if (list.length) return enter(entry, { fit, chance, station, spots: new Map([[station.room, list]]), home: station.room, at: list[0], heading: station.facing + Math.PI });
      console.warn('The crew member ' + file + ' aboard ' + ship + ' cannot stand at its station; it is given a room.');
    }
    const spots = spotsFor(fit, figure);
    const free = (s) => crew.every((o) => Math.hypot(s.x - o.x, s.z - o.z) >= APART);
    const taken = new Map();
    for (const { home } of crew) taken.set(home, (taken.get(home) ?? 0) + 1);
    const left = new Map([...spots].map(([zone, own]) => [zone, own.filter(free)]));
    const home = homeOf(file, left, plan, taken);
    if (!home) return false;
    // a spot of home with a way on from it, else any free spot of home
    const list = left.get(home);
    let at = null;
    for (let tries = 0; tries < 12 && !at; tries += 1) {
      const spot = list[Math.floor(chance() * list.length)];
      const probe = { x: spot.x, z: spot.z, zone: spot.zone, home };
      if (nextSpot(plan, grid, spots, probe, crew, chance, (me, way) => wayFits(fit, figure, me, way))) at = spot;
    }
    at ??= list[Math.floor(chance() * list.length)];
    return enter(entry, { fit, chance, station: null, spots, home, at });
  }

  // A figure put in at a spot, at a heading.
  function enter({ figure, file }, { fit, chance, station, spots, home, at, heading = null }) {
    const copy = copyOf(figure);
    if (figure.triangles > HEAVY) copy.root.traverse((part) => part.isMesh && part.layers.set(PEOPLE));
    scene.add(copy.root);
    const rate = between(RATE, chance);
    const pace = figure.gait?.speed > 0.1 ? figure.gait.speed : 1;
    const m = { file, figure, copy, fit, spots, station, chance, rate, pace, home, zone: at.zone, x: at.x, z: at.z, heading: heading ?? chance() * Math.PI * 2, speed: 0, state: 'stand', until: 0, kind: 'idle', last: {}, clip: null, habitAt: 0, habitOn: false, habitUntil: 0, way: null, goal: null, held: 0, owner: false, greeted: false, greetAt: Infinity, greetUntil: -Infinity, walked: 0, rooms: new Set([at.zone]), started: false };
    for (const [name, action] of copy.actions) action.timeScale = name === 'walk' ? 1 : rate;
    crew.push(m);
    return true;
  }

  const clipsOf = (m, kind) => clipsOfKind(m.figure.clips, kind);
  const ease = (m) => easeOf(m.figure);
  function play(m, name, fade = 0.4) {
    if (!name || m.clip === name) return;
    m.clip = name;
    m.copy.play(name, fade, name === 'walk' || name === 'greet' || /^habit/.test(name) ? 0 : m.chance());
  }
  // A standing clip that fits where the figure stands at its heading, off whoever is near: an idle, look or work, by its stream; else its ease.
  function standClip(m, seconds) {
    const kinds = ['idle', 'look', 'work'].filter((kind) => clipsOf(m, kind).some((name) => fits(m, name)));
    m.kind = kinds[Math.floor(m.chance() * kinds.length)] ?? 'ease';
    const fitting = m.kind === 'ease' ? [] : clipsOf(m, m.kind).filter((name) => fits(m, name));
    const name = pickClip(fitting, m.last[m.kind], m.chance) ?? ease(m);
    m.last[m.kind] = name;
    play(m, name);
    m.turnUntil = seconds + between(WORK_TURN, m.chance);
  }
  function turnTo(m, yaw, dt) {
    let off = Math.atan2(Math.sin(yaw - m.heading), Math.cos(yaw - m.heading));
    const step = TURN * dt;
    m.heading += Math.abs(off) <= step ? off : Math.sign(off) * step;
    off = Math.atan2(Math.sin(yaw - m.heading), Math.cos(yaw - m.heading));
    return Math.abs(off);
  }
  const check = (m) => (me, way) => wayFits(m.fit, m.figure, me, way);
  // Whether a clip at a place and heading reaches nobody else as they stand, or walk and where they are going.
  const clearOf = (m, name, { x, z, heading } = m) => {
    const room = envelopeOf(m.figure, name, 1);
    return !!room && crew.every((o) => {
      if (o === m) return true;
      const walk = o.way && envelopeOf(o.figure, 'walk', 1);
      const theirs = walk ? [{ x: o.x, z: o.z, heading: o.heading, room: walk }, { x: o.goal.x, z: o.goal.z, heading: o.heading, room: walk }] : [{ x: o.x, z: o.z, heading: o.heading, room: envelopeOf(o.figure, o.clip ?? ease(o), 1) }];
      return theirs.every((other) => !meet({ x, z, heading, room }, other));
    });
  };
  const fits = (m, name) => m.fit.at(name, m.x, m.z, m.heading) && clearOf(m, name);
  // A straight way clear of the others, walking it and standing at its end.
  const clearAll = (m, [{ x, z }]) => {
    const heading = Math.atan2(x - m.x, z - m.z);
    const parts = Math.ceil(Math.hypot(x - m.x, z - m.z) / STRIDE);
    for (let i = 1; i <= parts; i += 1) if (!clearOf(m, 'walk', { x: m.x + ((x - m.x) * i) / parts, z: m.z + ((z - m.z) * i) / parts, heading })) return false;
    return true;
  };
  const most = (m) => envelopeOf(m.figure, ease(m), 1)?.most ?? 0;
  const next = (m) => {
    const others = crew.filter((o) => o !== m);
    return m.station ? nextByStation(plan, m.spots.get(m.home), m, others, m.chance, (me, way) => check(m)(me, way) && clearAll(m, way), deck, (o) => Math.max(CLOSE, most(m) + most(o) + SKIN)) : nextSpot(plan, grid, m.spots, m, others, m.chance, check(m));
  };
  function setOff(m, { spot, way }) {
    m.goal = spot;
    m.way = way;
    m.state = 'turn';
    m.habitOn = false;
  }

  function step(m, dt, seconds, owner) {
    const ownerNear = owner && owner.zone === m.zone && Math.hypot(owner.x - m.x, owner.z - m.z) < (m.owner ? FORGET : NOTICE);
    if (m.state === 'stand') {
      if (ownerNear && !m.owner) {
        m.owner = true;
        m.greeted = false;
        m.habitOn = false;
        m.greetAt = seconds + between(GREET_DELAY, m.chance);
        play(m, ease(m), 0.3);
      } else if (!ownerNear && m.owner && seconds >= m.greetUntil) {
        m.owner = false;
        m.until = seconds + between([4, 10], m.chance);
        standClip(m, seconds);
      }
    }
    if (m.owner && m.state === 'stand') {
      if (seconds < m.greetUntil) return;       // the greeting plays out at the heading it fitted at
      const yaw = Math.atan2(owner.x - m.x, owner.z - m.z);
      if (m.clip !== ease(m)) play(m, ease(m), 0.3);
      const off = turnTo(m, yaw, dt);           // its ease fits at every heading at its spot
      if (!m.greeted && seconds >= m.greetAt && off <= SETTLE / 2) {
        m.greeted = true;
        const greet = ['greet', 'salute', ...clipsOf(m, 'look')].find((name) => m.figure.clips.has(name) && fits(m, name));
        if (greet) {
          play(m, greet, 0.25);
          m.greetUntil = seconds + m.figure.clips.get(greet).duration / m.rate - 0.3;
        }
      }
      return;
    }
    if (m.state === 'stand') {
      const facing = m.station ? m.station.facing + Math.PI : m.heading;
      if (!m.habitOn && Math.abs(Math.sin((facing - m.heading) / 2)) > 1e-3) {
        play(m, ease(m), 0.3);                  // back to its station's facing, from its walk or from the owner
        if (turnTo(m, facing, dt) < 1e-3) standClip(m, seconds);
        return;
      }
      if (m.habitOn && seconds >= m.habitUntil) {
        m.habitOn = false;
        standClip(m, seconds);
      }
      if (!m.habitOn && seconds >= m.habitAt) {
        const habit = pickClip(clipsOf(m, 'habit').filter((name) => fits(m, name)), m.last.habit, m.chance);
        m.habitAt = seconds + between(HABIT_AFTER, m.chance);
        if (habit) {
          m.last.habit = habit;
          m.habitOn = true;
          play(m, habit, 0.3);
          m.habitUntil = seconds + m.figure.clips.get(habit).duration / m.rate - 0.3;
        }
      }
      if (!m.habitOn && seconds >= m.turnUntil) standClip(m, seconds);
      if (seconds >= m.until && !m.habitOn) {
        const on = next(m);
        if (on) setOff(m, on);
        else m.until = seconds + between([2, 5], m.chance);
      }
      return;
    }
    const target = m.way[0];
    const yaw = Math.atan2(target.x - m.x, target.z - m.z);
    if (m.state === 'turn') {
      play(m, ease(m), 0.3);
      if (turnTo(m, yaw, dt) <= SQUARE_UP) {
        m.heading = yaw;
        m.state = 'walk';
      }
      return;
    }
    // walking at the leg's heading: held by the owner or another figure close ahead, or by a doorway another is going through
    const ahead = (x, z, near = AHEAD) => {
      const dx = x - m.x;
      const dz = z - m.z;
      const far = Math.hypot(dx, dz);
      return far < near && (dx * Math.sin(m.heading) + dz * Math.cos(m.heading)) > far * 0.4;
    };
    let hold = (owner && ahead(owner.x, owner.z)) || crew.some((o) => o !== m && ahead(o.x, o.z, m.station ? CLOSE - 0.01 : AHEAD) && (o.state !== 'walk' || o.held > 0 || o.speed < m.speed + 0.05));
    // a door shut since it set off is not gone through; one it is already in is walked on out of
    const far = Math.hypot(target.x - m.x, target.z - m.z);
    const caught = barred(m.x, m.z);
    if (!caught && DOOR_AHEAD.some((d) => barred(m.x + Math.sin(m.heading) * Math.min(d, far), m.z + Math.cos(m.heading) * Math.min(d, far)))) hold = true;
    const door = m.way.find((p) => p.door)?.door;
    if (door) {
      const holder = doors.get(door);
      if (holder && holder !== m) hold = true;
      else doors.set(door, m);
    }
    m.held = hold ? m.held + dt : 0;
    if (m.held > GIVE_UP) {
      // turn back the way it came, to where it last stood, or go on to another spot
      m.held = 0;
      for (const [id, holder] of doors) if (holder === m) doors.delete(id);
      const back = m.from ? wayTo(plan, grid, m, m.from) : null;
      if (back && wayFits(m.fit, m.figure, m, back)) {
        setOff(m, { spot: m.from, way: back });
        return;
      }
      const other = next(m);
      if (other) {
        setOff(m, other);
        return;
      }
    }
    const top = hold ? 0 : m.pace * Math.min(1, Math.max(0.35, m.way.length > 1 ? 1 : far / 0.6));
    m.speed += (top - m.speed) * Math.min(1, dt * 5);
    play(m, 'walk', 0.3);
    let move = Math.min(far, m.speed * dt);
    if (!caught && barred(m.x + Math.sin(m.heading) * move, m.z + Math.cos(m.heading) * move)) {
      move = 0;
      m.speed = 0;
    }
    if (far > 1e-6) {
      m.x += ((target.x - m.x) / far) * move;
      m.z += ((target.z - m.z) / far) * move;
      m.walked += move;
      const zone = standAt(plan, m.x, m.z, deck)?.zone;
      if (zone) m.zone = zone;
      m.rooms.add(m.zone);
    }
    if (far - move < 0.02) {
      m.x = target.x;
      m.z = target.z;
      const left = m.way.shift();
      if (left.door && doors.get(left.door) === m) doors.delete(left.door);
      if (m.way.length) {
        m.state = 'turn';                       // a corner: it stops and turns on the spot to the next leg
        m.speed = 0;
      } else {
        for (const [id, holder] of doors) if (holder === m) doors.delete(id);
        m.zone = m.goal.zone;
        m.rooms.add(m.zone);
        m.from = { ...m.goal };
        m.goal = null;
        m.way = null;
        m.speed = 0;
        m.state = 'stand';
        m.until = seconds + between(STAY, m.chance) * (m.zone === m.home ? 1 : 0.6);
        if (m.station) play(m, ease(m), 0.3);   // it turns to its station's facing first
        else standClip(m, seconds);
      }
    }
  }

  return {
    ready,
    tick(dt, seconds, owner = null) {
      if (gone) return;
      if (!waiting.length && !crew.length && !coming) return;
      if ((waiting.length || coming) && !candidates) {
        const found = workSpots(work, now, now() + shareOf(dt));
        if (found) {
          grid = gridOf(plan, deck);
          candidates = found;
        }
      }
      if (!solid) solid = made.solid ??= made.builder.build(MAP_SHARE);
      // each figure's clips' reach, a few poses a tick, beside the spots and the solid, not after them
      if (waiting.length) workPoses(waiting.map((entry) => entry.figure));
      if (solid && candidates && waiting.length) {
        // a figure is put in once every one of its clips' reach is worked out, one a tick
        const done = waiting.find((entry) => [...entry.figure.clips.keys()].every((name) => envelopeOf(entry.figure, name, 1)));
        if (done) {
          waiting = waiting.filter((entry) => entry !== done);
          if (!place(done)) console.warn('The crew member ' + done.file + ' aboard ' + ship + ' has nowhere to stand; left out.');
          if (!waiting.length) settle(crew);
        }
      }
      for (const m of crew) {
        if (!m.started) {
          m.started = true;
          m.until = seconds + between([3, 10], m.chance);
          m.habitAt = seconds + between(HABIT_AFTER, m.chance);
          m.from = { x: m.x, z: m.z, zone: m.zone };
          standClip(m, seconds);
        }
        step(m, Math.min(dt, 0.1), seconds, owner);
        const root = m.copy.root;
        root.position.set(m.x, deck, m.z);
        root.rotation.y = m.heading;
        const walk = m.copy.actions.get('walk');
        if (walk) walk.timeScale = m.clip === 'walk' ? Math.max(0.2, m.speed / m.pace) : 1;
        root.visible = zones.get(m.zone)?.visible ?? true;
        if (root.visible) m.copy.mixer.update(dt);
      }
      for (const leaf of leaves) leaf.held = leaf.low === Infinity && crew.some((m) => m.way && touches(leaf, m.x, m.z));
    },
    // Each figure's file, zone, place and what it does, for probes.
    where: () => crew.map((m) => ({ file: m.file, zone: m.zone, home: m.home, x: +m.x.toFixed(2), z: +m.z.toFixed(2), heading: +m.heading.toFixed(3), state: m.state, clip: m.clip, walked: +m.walked.toFixed(1), rooms: [...m.rooms], goal: m.goal && { x: m.goal.x, z: m.goal.z, zone: m.goal.zone }, visible: m.copy.root.visible })),
    // Every zone's spots that some figure may stand at, for probes: { zone: [{ x, z, zone, wide }] }; and each figure's own (spotsOf).
    spots: () => {
      const out = new Map();
      for (const m of crew) {
        for (const [zone, list] of m.spots) {
          if (!out.has(zone)) out.set(zone, new Map());
          for (const spot of list) out.get(zone).set(spot.x + ',' + spot.z, spot);
        }
      }
      return new Map([...out].map(([zone, list]) => [zone, [...list.values()]]));
    },
    spotsOf: () => new Map(crew.map((m) => [m.file, m.spots])),
    solid: () => solid,
    // The figures now in the rooms, each by the digest of its file (figure.js): for twinsOf.
    digests: () => crew.map((m) => m.figure.digest).filter(Boolean),
    spotsFound: () => !!candidates,                   // for probes and tests: whether the plan's spots are worked out yet
    dispose() {
      gone = true;
      for (const m of crew) {
        m.copy.mixer.stopAllAction();
        m.copy.mixer.uncacheRoot(m.copy.root);
        m.copy.root.removeFromParent();
      }
      crew.length = 0;
      for (const leaf of leaves) leaf.held = false;
      doors.clear();
      settle?.([]);
    },
  };
}
