// The crew aboard: a ship's own people about its rooms while the owner is inside. cast/aboard.json
// beside this file names, by ship id, the figure files that live aboard it, { "<ship>": ["<file>.glb"] }
// (git-ignored as the cast is; a checkout without it, or a file that does not load, has nobody aboard
// and throws nothing). Each figure has a home room in character (HOME, by file name; one not named
// there is given a room of the main deck by its own stream), stands at a spot there playing its
// idles, looks, work and habits on its own random stream (pilots.js streamOf), and now and then
// walks to another spot of its room, or through an open doorway into a room beside it on the same
// deck, drifting back home. It notices the owner near it in its room, turns to them, greets once and
// stands easy facing them until they go.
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
import { standAt } from '../floorplan.js';
import { copyOf, clipsOfKind, fetchFigure, envelopeOf, workOnFigure } from './figure.js';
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
export const KEEP = 0.8;                            // metres kept off where the owner arrives, each anchor and each control
export const DOOR_KEEP = 0.15;                      // metres past a doorway's half width, across it, that no spot comes within
export const DOOR_DEEP = 0.85;                      // metres either side of a doorway's plane that no spot comes within, across its width and DOOR_KEEP
const GRID = 0.1;                                  // metres between the spots tried
const STEP = 0.05;                                  // metres between the steps of a way that are tried
const NOTICE = 2.6;                                 // metres: the owner this near, in the figure's room, is noticed
const FORGET = 3.6;                                 // metres: and this far again is let go
const AHEAD = 1.3;                                  // metres: the owner or another figure this near ahead holds a walker
const TURN = 2.4;                                   // radians a second a figure turns
const SQUARE = 0.25;                                // radians: a figure turns on the spot until it faces its way this nearly
const STAY = [8, 20];                              // seconds a figure stands at a spot before it goes on
const GIVE_UP = 5;                                  // seconds a held walker waits before it turns back
const RING = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);   // 16 points round: a corner pokes no more than 9 mm between two at REACH
const between = ([low, high], chance) => low + chance() * (high - low);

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
// STAND standable (and `wide` where the ring of REACH is too), joined to the rest of the deck (gridOf), off every doorway and every kept place. Map of zone to [{ x, z }].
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
        const zone = clearAt(plan, x, z, STAND, deck);
        if (!zone || zone !== area.zone) continue;
        const wide = clearAt(plan, x, z, REACH, deck) === zone;
        if (nearDoorway(plan, x, z)) continue;
        if (kept.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < KEEP)) continue;
        if (!grid.free[grid.at(x, z)]) continue;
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

// The deck as a grid of cells GRID apart, each true where feet may be there with BODY all round:
// { at(x, z) -> cell index or -1, free: Uint8Array, cols, rows, x0, z0 }. Read once a plan.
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
  for (let i = 0; i < cols; i += 1) {
    for (let k = 0; k < rows; k += 1) {
      free[k * cols + i] = clearAt(plan, x0 + i * GRID, z0 + k * GRID, BODY, deck) ? 1 : 0;
      if (k % CELLS === CELLS - 1) yield;
    }
    yield;
  }
  // the cells joined to the most others: the deck's one walkable whole, so no figure is left where it
  // cannot walk to the rest (a corner cut off by furniture at the body's width)
  const part = new Int32Array(free.length).fill(-1);
  let best = -1;
  let most = 0;
  for (let c = 0, n = 0; c < free.length; c += 1) {
    if (!free[c] || part[c] >= 0) continue;
    const stack = [c];
    part[c] = n;
    let size = 0;
    while (stack.length) {
      const cell = stack.pop();
      size += 1;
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
    if (size > most) {
      most = size;
      best = n;
    }
    n += 1;
  }
  for (let c = 0; c < free.length; c += 1) if (part[c] !== best) free[c] = 0;
  const grid = { x0, z0, cols, rows, free, deck, point: (cell) => ({ x: x0 + (cell % cols) * GRID, z: z0 + Math.floor(cell / cols) * GRID }) };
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

// The zones beside a zone, through the plan's doorways on the deck.
export function besideOf(plan, zone, deck = deckOf(plan)) {
  const zoneOf = new Map(plan.areas.map((area) => [area.id, area.zone]));
  return [...new Set((plan.doorways ?? []).filter((door) => Math.abs(door.at[1] - deck) < 0.05).map((door) => door.between.map((id) => zoneOf.get(id) ?? id)).filter((pair) => pair.includes(zone)).map((pair) => pair.find((other) => other !== zone)))];
}

// A way from a figure's place to a spot, as points to walk through, or null when none is clear or it
// is longer than most metres: the shortest over the grid's free cells, pulled straight wherever every
// step between two of its points is clear (clearWay). A point in a doorway's way carries its id (door).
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
// most spots; else one of the deck's zones by the file's own stream. spots is spotsOf's.
export function homeOf(name, spots, plan = { areas: [], doorways: [] }) {
  const own = HOME[name];
  if (own && spots.get(own)?.length) return own;
  if (own) {
    const zoneOf = new Map(plan.areas.map((area) => [area.id, area.zone]));
    const beside = (plan.doorways ?? []).map((door) => door.between.map((id) => zoneOf.get(id) ?? id)).filter((pair) => pair.includes(own)).map((pair) => pair.find((zone) => zone !== own));
    const best = beside.filter((zone) => spots.get(zone)?.length).sort((a, b) => spots.get(b).length - spots.get(a).length)[0];
    if (best) return best;
  }
  const zones = [...spots.keys()];
  return zones.length ? zones[Math.floor(streamOf('home:' + name)() * zones.length)] : null;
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
// The figures aboard one ship, read once a ship and kept: [] when there is no manifest or no entry.
export function figuresAboard(ship, fetchJson = async (url) => {
  const response = await fetch(url).catch(() => null);
  return response?.ok ? response.json() : null;
}, load = fetchFigure) {
  if (!loaded.has(ship)) {
    loaded.set(ship, (async () => {
      try {
        const manifest = await fetchJson(ABOARD);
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
const PREP = 4;                                     // milliseconds a tick of working out the room's spots and grid (spotsSteps), until they are done
const clock = () => globalThis.performance?.now?.() ?? Date.now();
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
export function createAboard({ scene, zones = new Map(), plan, ship, keep = [], figures = figuresAboard(ship) }) {
  const crew = [];
  let gone = false;
  if (!plan?.areas) return { tick() {}, where: () => [], dispose() {}, ready: Promise.resolve([]) };
  const deck = deckOf(plan);
  // The spots and the deck's grid, worked out only once there is someone to place, and then
  // PREP milliseconds a tick (spotsSteps), so boarding a big room is not held up by them.
  let candidates = null;
  let grid = null;
  let preparing = null;
  const prepare = function* prepare() {
    const found = yield* spotsSteps(plan, keptOf(plan, keep), deck);
    grid = gridOf(plan, deck);
    candidates = found;
  };
  const groups = new Set(zones.values());
  const builder = solidBuilder(scene, deck, { counted: (object) => groups.has(object) || !!object.userData?.zone });
  let solid = null;
  const pose = poseOf(scene);
  const doors = new Map();                          // doorway id -> the figure going through it
  let waiting = [];                                 // figures read, not yet in: { figure, chance }
  let settle;
  const ready = new Promise((resolve) => { settle = resolve; });
  const take = (list) => {
    if (gone) return;
    waiting = (list ?? []).map((figure, i) => ({ figure, file: figure.file ?? 'figure-' + i }));
    if (!waiting.length) settle(crew);
  };
  if (Array.isArray(figures)) take(figures);
  else Promise.resolve(figures).then(take).catch(() => settle(crew));

  // A figure's own spots, by zone: the plan's candidates where its ease fits at every heading.
  function spotsFor(fit, figure) {
    const out = new Map();
    for (const [zone, list] of candidates) {
      const own = list.filter((spot) => fit.every(easeOf(figure), spot.x, spot.z, MARGIN)).map((spot) => ({ ...spot }));
      if (own.length) out.set(zone, own);
    }
    return out;
  }

  function place(entry) {
    const { figure, file } = entry;
    const fit = fitOf(solid, pose, figure);
    const spots = spotsFor(fit, figure);
    const home = homeOf(file, spots, plan);
    if (!home) return false;
    const chance = streamOf('aboard:' + ship + ':' + file);
    const free = (s) => crew.every((o) => Math.hypot(s.x - o.x, s.z - o.z) >= APART);
    // a spot of home with a way on from it, else any free spot of home
    const list = (spots.get(home) ?? []).filter(free);
    if (!list.length) return false;
    let at = null;
    for (let tries = 0; tries < 12 && !at; tries += 1) {
      const spot = list[Math.floor(chance() * list.length)];
      const probe = { x: spot.x, z: spot.z, zone: spot.zone, home };
      if (nextSpot(plan, grid, spots, probe, crew, chance, (me, way) => wayFits(fit, figure, me, way))) at = spot;
    }
    at ??= list[Math.floor(chance() * list.length)];
    const copy = copyOf(figure);
    if (figure.triangles > HEAVY) copy.root.traverse((part) => part.isMesh && part.layers.set(PEOPLE));
    scene.add(copy.root);
    const rate = between(RATE, chance);
    const pace = figure.gait?.speed > 0.1 ? figure.gait.speed : 1;
    const m = { file, figure, copy, fit, spots, chance, rate, pace, home, zone: at.zone, x: at.x, z: at.z, heading: chance() * Math.PI * 2, speed: 0, state: 'stand', until: 0, kind: 'idle', last: {}, clip: null, habitAt: 0, habitOn: false, habitUntil: 0, way: null, goal: null, held: 0, owner: false, greeted: false, greetAt: Infinity, greetUntil: -Infinity, walked: 0, rooms: new Set([at.zone]), started: false };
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
  // A standing clip that fits where the figure stands at its heading: an idle, look or work, by its stream; else its ease.
  function standClip(m, seconds) {
    const kinds = ['idle', 'look', 'work'].filter((kind) => clipsOf(m, kind).some((name) => m.fit.at(name, m.x, m.z, m.heading)));
    m.kind = kinds[Math.floor(m.chance() * kinds.length)] ?? 'ease';
    const fitting = m.kind === 'ease' ? [] : clipsOf(m, m.kind).filter((name) => m.fit.at(name, m.x, m.z, m.heading));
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
  function setOff(m, next) {
    m.goal = next.spot;
    m.way = next.way;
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
        const greet = ['greet', 'salute', ...clipsOf(m, 'look')].find((name) => m.figure.clips.has(name) && m.fit.at(name, m.x, m.z, m.heading));
        if (greet) {
          play(m, greet, 0.25);
          m.greetUntil = seconds + m.figure.clips.get(greet).duration / m.rate - 0.3;
        }
      }
      return;
    }
    if (m.state === 'stand') {
      if (m.habitOn && seconds >= m.habitUntil) {
        m.habitOn = false;
        standClip(m, seconds);
      }
      if (!m.habitOn && seconds >= m.habitAt) {
        const habit = pickClip(clipsOf(m, 'habit').filter((name) => m.fit.at(name, m.x, m.z, m.heading)), m.last.habit, m.chance);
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
        const next = nextSpot(plan, grid, m.spots, m, crew.filter((o) => o !== m), m.chance, check(m));
        if (next) setOff(m, next);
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
    const ahead = (x, z) => {
      const dx = x - m.x;
      const dz = z - m.z;
      const far = Math.hypot(dx, dz);
      return far < AHEAD && (dx * Math.sin(m.heading) + dz * Math.cos(m.heading)) > far * 0.4;
    };
    let hold = (owner && ahead(owner.x, owner.z)) || crew.some((o) => o !== m && ahead(o.x, o.z) && (o.state !== 'walk' || o.held > 0 || o.speed < m.speed + 0.05));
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
      const other = nextSpot(plan, grid, m.spots, m, crew.filter((o) => o !== m), m.chance, check(m));
      if (other) {
        setOff(m, other);
        return;
      }
    }
    const far = Math.hypot(target.x - m.x, target.z - m.z);
    const top = hold ? 0 : m.pace * Math.min(1, Math.max(0.35, m.way.length > 1 ? 1 : far / 0.6));
    m.speed += (top - m.speed) * Math.min(1, dt * 5);
    play(m, 'walk', 0.3);
    const move = Math.min(far, m.speed * dt);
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
        standClip(m, seconds);
      }
    }
  }

  return {
    ready,
    tick(dt, seconds, owner = null) {
      if (gone) return;
      if (!waiting.length && !crew.length) return;
      if (waiting.length && !candidates) {
        preparing ??= prepare();
        const until = clock() + PREP;
        while (!candidates && clock() < until) preparing.next();
      }
      if (!solid) solid = builder.build(MAP_SHARE);
      if (solid && candidates && waiting.length) {
        let budget = POSES;
        for (const entry of waiting) {
          if (budget <= 0) break;
          const f = entry.figure;
          const first = [easeOf(f), 'walk', 'greet', 'salute', ...clipsOfKind(f.clips, 'idle'), ...clipsOfKind(f.clips, 'look'), ...clipsOfKind(f.clips, 'work'), ...clipsOfKind(f.clips, 'habit')];
          budget -= workOnFigure(f, 1, budget, first);
        }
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
    dispose() {
      gone = true;
      for (const m of crew) {
        m.copy.mixer.stopAllAction();
        m.copy.mixer.uncacheRoot(m.copy.root);
        m.copy.root.removeFromParent();
      }
      crew.length = 0;
      doors.clear();
      settle?.([]);
    },
  };
}
