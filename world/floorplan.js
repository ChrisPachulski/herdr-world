// Walking a floor plan: where the feet may stand inside a ship's rooms, how high the floor is
// there, which zone that is, and which zones can be seen from it. A plan is data written in the
// ship's own folder (for the TARDIS, world/ships/tardis/plan.js, which says what each kind of
// shape is). Nothing here touches the page, so the contract check uses it too.

const TAU = Math.PI * 2;

// How a room's coordinates line up with its hull's. The room is the hull's coordinates moved so
// that the point `ship` falls on the point `room`, turned by `turn` about y (a bearing, as
// atan2(x, z) has it) and grown by `scale` (room metres to one hull metre, above 1 for a hull
// built under true size). A ship walked into says this in its threshold; a ship beamed into, in
// `plan.hull`. Bearings and facings in the room are those in the hull plus `turn`.
export function hullMap(plan) {
  const frame = plan.hull ?? plan.threshold;
  const [sx, sy, sz] = frame.ship;
  const [rx, ry, rz] = frame.room;
  const turn = frame.turn ?? 0;
  const scale = frame.scale ?? 1;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return {
    ship: frame.ship,
    room: frame.room,
    turn,
    scale,
    toRoom([x, y, z]) {
      const dx = x - sx;
      const dz = z - sz;
      return [rx + scale * (dx * c + dz * s), ry + scale * (y - sy), rz + scale * (-dx * s + dz * c)];
    },
    toShip([x, y, z]) {
      const dx = (x - rx) / scale;
      const dz = (z - rz) / scale;
      return [sx + dx * c - dz * s, sy + (y - ry) / scale, sz + dx * s + dz * c];
    },
  };
}

// A doorway's own measure of a point [x, z]: `out`, how far it is beyond the doorway's plane on
// the outer side, and `across`, how far to one side of its middle. `at` is the doorway's middle
// and `bearing` the way out through it.
export function doorwayOf(at, bearing, x, z) {
  const ox = Math.sin(bearing);
  const oz = Math.cos(bearing);
  const dx = x - at[0];
  const dz = z - at[2];
  return { out: dx * ox + dz * oz, across: dx * oz - dz * ox };
}

// Whether a height `y` in the room is on the storey of a walked-in doorway (a plan's
// `threshold`). A doorway marked `storey` has a floor running on over or under it that crosses its
// line without being at it (the Planet Express ship's main deck over its hold's doors): only feet
// within its height, grown by `scale`, of its own floor are at it, or within `storey` metres of
// the room where it is a number, for a doorway taller than the floors over it are high (the Naboo
// starship's, at the foot of a ramp rising through a well in the deck). Every height is at a
// doorway not so marked.
// Half the width of the part of a walked-in doorway that the feet go through, in the hull's
// metres: the whole opening (`half`), or `walk` where the plan says the floor outside is narrower
// than the opening over it (the Wasp's 0.60 m ladder under the 0.84 m open side of its canopy).
// Past that part the doorway's plane is nothing to the feet: they keep to whichever floor they are on.
export const walkedHalf = (threshold) => threshold.walk ?? threshold.half;

export function onStorey(threshold, y, scale = threshold.scale ?? 1) {
  const { storey } = threshold;
  if (!storey) return true;
  return Math.abs(y - threshold.room[1]) < (typeof storey === 'number' ? storey : threshold.high * scale);
}

function segment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - k * dx, z - az - k * dz);
}

// Whether (x, z) is inside a shape or a block, leaving its holes aside.
export function within(shape, x, z) {
  const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
  const [cx, cz] = shape.at ?? [0, 0];
  const dx = x - cx;
  const dz = z - cz;
  if (kind === 'circle') return dx * dx + dz * dz <= shape.r * shape.r;
  if (kind === 'ring') {
    const r = Math.hypot(dx, dz);
    if (r < shape.r0 || r > shape.r1) return false;
    if (shape.a0 === undefined) return true;
    const a = (((Math.atan2(dx, dz) - shape.a0) % TAU) + TAU) % TAU;
    return a <= shape.a1 - shape.a0;
  }
  if (kind === 'rect') {
    const turn = shape.turn ?? 0;
    const u = dx * Math.cos(turn) - dz * Math.sin(turn);
    const v = dx * Math.sin(turn) + dz * Math.cos(turn);
    return Math.abs(u) <= shape.half[0] && Math.abs(v) <= shape.half[1];
  }
  if (kind === 'path') {
    const p = shape.points;
    for (let i = 0; i < p.length - 1; i += 1) if (segment(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]) <= shape.half) return true;
    return false;
  }
  if (kind === 'poly') {
    let hit = false;
    const p = shape.points;
    for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
      if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
    }
    return hit;
  }
  return false;
}

const floorOf = (shape, x, z) => (shape.floor ? shape.floor(x, z) : shape.y ?? 0);

// Every floor under (x, z): [{ area, shape, y }], holes left out. Door shapes count only
// while `open` is true, or when its doorway is enabled by the caller's predicate.
export function floorsAt(plan, x, z, open = false) {
  const found = [];
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      if (shape.door && !(typeof open === 'function' ? open(shape.door) : open)) continue;
      if (!within(shape, x, z) || (shape.holes ?? []).some((hole) => within(hole, x, z))) continue;
      found.push({ area, shape, y: floorOf(shape, x, z) });
    }
  }
  return found;
}

function blocked(area, x, z, y) {
  return (area.blocks ?? []).some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));
}

// Where the feet would stand at (x, z), coming from a floor at height `from`: the floor there
// nearest that height and no more than a step up or down from it, clear of every block.
// { area, zone, y }, or null when the feet may not go there.
export function standAt(plan, x, z, from, open = false) {
  let best = null;
  for (const floor of floorsAt(plan, x, z, open)) {
    const rise = Math.abs(floor.y - from);
    if (rise > plan.climb + 1e-6) continue;
    if (!best || rise < Math.abs(best.y - from)) best = floor;
  }
  if (!best || blocked(best.area, x, z, best.y)) return null;
  return { area: best.area.id, zone: best.area.zone ?? best.area.id, y: best.y };
}

// Lines and circles containing a shape's edges. Their extensions only add a floor
// probe. Cache individual footprints so opening a hatch takes effect on the next step.
const outlines = new WeakMap();
function outline(shape) {
  if (outlines.has(shape)) return outlines.get(shape);
  const edges = [];
  const centre = shape.at ?? [0, 0];
  const line = (at, nx, nz, offset = 0) => edges.push({ at, nx, nz, offset });
  const circle = (at, r) => { if (r > 0) edges.push({ at, r }); };
  const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
  if (kind === 'circle') circle(centre, shape.r);
  if (kind === 'ring') {
    circle(centre, shape.r0);
    circle(centre, shape.r1);
    if (shape.a0 !== undefined) {
      for (const a of [shape.a0, shape.a1]) line(centre, Math.cos(a), -Math.sin(a));
    }
  }
  if (kind === 'rect') {
    const c = Math.cos(shape.turn ?? 0), s = Math.sin(shape.turn ?? 0);
    for (const side of [-1, 1]) {
      line(centre, c, -s, side * shape.half[0]);
      line(centre, s, c, side * shape.half[1]);
    }
  }
  if (kind === 'poly' || kind === 'path') {
    const points = shape.points;
    const end = kind === 'poly' ? points.length : points.length - 1;
    for (let i = 0; i < end; i += 1) {
      const a = points[i], b = points[(i + 1) % points.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (!length) continue;
      if (kind === 'poly') line(a, dz / length, -dx / length);
      else for (const side of [-1, 1]) line(a, dz / length, -dx / length, side * shape.half);
    }
    if (kind === 'path') for (const at of points) circle(at, shape.half);
  }
  outlines.set(shape, edges);
  return edges;
}

// Only boundaries within this frame's stride can cut one of its candidate steps.
function nearbyEdges(plan, feet, length) {
  const nearby = [];
  function collect(shape) {
    for (const edge of outline(shape)) {
      const x = feet.x - edge.at[0], z = feet.z - edge.at[1];
      if (edge.r !== undefined) {
        if (Math.abs(Math.hypot(x, z) - edge.r) <= length) nearby.push({ edge, x, z });
      } else {
        const gap = edge.offset - x * edge.nx - z * edge.nz;
        if (Math.abs(gap) <= length) nearby.push({ edge, gap });
      }
    }
  }
  for (const area of plan?.areas ?? []) {
    for (const shape of area.shapes) {
      if (!shape.floor && Math.abs((shape.y ?? 0) - feet.y) > plan.climb + 1e-6) continue;
      collect(shape);
      for (const hole of shape.holes ?? []) collect(hole);
    }
    for (const block of area.blocks ?? []) {
      if (feet.y + plan.climb < (block.low ?? -Infinity) - 1e-6 || feet.y - plan.climb > (block.high ?? Infinity) + 1e-6) continue;
      collect(block);
    }
  }
  return nearby;
}

// Split at each boundary so even a short chord through a curved hole or a gap
// between two floors gets checked. standing() resolves overlaps, doors and height.
function stepCuts(edges, dx, dz) {
  const cuts = [0, 1];
  const add = (t) => { if (t > 0 && t < 1) cuts.push(t); };
  for (const { edge, x, z, gap } of edges) {
    if (edge.r === undefined) {
      add(gap / (dx * edge.nx + dz * edge.nz));
    } else {
      const length2 = dx * dx + dz * dz;
      const dot = x * dx + z * dz;
      const cross = x * dz - z * dx;
      const disc = length2 * edge.r * edge.r - cross * cross;
      if (disc < 0) continue;
      const root = Math.sqrt(disc);
      add((-dot - root) / length2);
      add((-dot + root) / length2);
    }
  }
  return cuts.sort((a, b) => a - b);
}

const slideTurns = [15, 30, 45, 60, 75, 80].map((degrees) => {
  const a = degrees * Math.PI / 180;
  return { along: Math.cos(a) ** 2, across: Math.cos(a) * Math.sin(a) };
});
const headOn = Math.tan(10 * Math.PI / 180);

// A frame of walking from feet by (dx, dz), or null when blocked. Every query uses
// the starting height, so neither turning nor crossing a seam grants an extra climb.
export function walkStep(feet, dx, dz, standing, plan) {
  const length = Math.hypot(dx, dz);
  if (!length) return null;
  const edges = nearbyEdges(plan, feet, length);
  let clear = 0, blocked = 1;
  function step(u, v) {
    const cuts = stepCuts(edges, u, v);
    clear = 0;
    for (let i = 1; i < cuts.length; i += 1) {
      if (cuts[i] - cuts[i - 1] < 1e-10) continue;
      // At a stair's side the tread can begin above climb and return within
      // reach farther along the interval. Check both lips as well as its middle.
      const a = cuts[i - 1], b = cuts[i], inset = Math.min((b - a) / 4, 1e-7);
      for (const t of [a + inset, (a + b) / 2, b - inset]) {
        blocked = t;
        if (!standing(feet.x + u * t, feet.z + v * t)) return null;
        clear = t;
      }
    }
    blocked = 1;
    const x = feet.x + u, z = feet.z + v;
    const floor = standing(x, z);
    return floor ? { x, z, y: floor.y, zone: floor.zone } : null;
  }
  const straight = step(dx, dz);
  if (straight) return straight;

  // Find the contact, then probe just past it to either side of the heading. At a
  // head-on wall both probes are blocked. At a glancing edge one side opens up.
  for (let i = 0; i < 16; i += 1) {
    const mid = (clear + blocked) / 2;
    if (standing(feet.x + dx * mid, feet.z + dz * mid)) clear = mid;
    else blocked = mid;
  }
  const x = feet.x + dx * blocked, z = feet.z + dz * blocked;
  const scale = 0.001 / length;
  const opens = (side) => standing(x + (headOn * dx - side * dz) * scale, z + (headOn * dz + side * dx) * scale);
  const left = opens(1), right = opens(-1);
  if (!left && !right) return null;
  for (const { along, across } of slideTurns) {
    const next = (left && step(dx * along - dz * across, dz * along + dx * across))
      || (right && step(dx * along + dz * across, dz * along - dx * across));
    if (next) return next;
  }
  return null;
}

// ---- on foot about a ship: its porch, its room and the doorways between them ----

export const WALK = 5.5;                            // metres a second on foot inside a room
export const STROLL = 5.5;                          // metres a second on foot before a ship's doors: the room's own pace, so the step aboard keeps it
export const FRAME = 0.05;                          // seconds: the longest frame the world moves by at once (main.js), so the longest stride is a pace times this
export const STRIDE = 0.1;                          // metres: the longest stride taken in one piece; a longer frame's walk is taken in several, as quicker frames would take it
export const OVERSTEP = 0.001;                      // metres past a doorway's plane that a stride cut at the doorway sets the feet down
export const BLEND = 2.5;                           // metres in from a doorway over which a room grown from its hull comes to its own measure

// Where the feet may go on the porch of a ship walked into, coming from a floor at height
// `from`: { y, zone } or null. Round a hull that is a box with its doorway in the front
// (porch.body) the feet keep out of the box but for the doorway's own width, up to 0.6 m in, while
// `pass` says the doors are open far enough to go through. Where the room's floor inside is
// narrower than that (porch.body.sill, half its width at the sill in the hull's metres), the way up
// to the doorway narrows from the doorway's width, where the box's footprint begins, to the floor's
// at the sill: feet that come at the doorway to one side of it slide in to where the floor inside
// is, and none are let onto the sill where they could not step off it. Round any other hull they
// go a step at a time over the porch's floor, told how far `open` the doors are, clear of its
// blocks; `side` is the floor a side way in gives there in place of the porch's (undefined where
// it gives none).
export function porchAt(plan, x, z, from, pass = true, open = 1, side = undefined) {
  const { porch } = plan;
  if (porch.body) {
    const { half, ship } = plan.threshold;
    const body = porch.body.half;
    const inBox = Math.abs(x) < body[0] + 0.3 && Math.abs(z) < body[1] + 0.3;
    const wide = half - 0.25;
    const sill = Math.min(wide, porch.body.sill ?? wide);
    const mouth = body[1] + 0.3 - ship[2];
    const through = sill + (wide - sill) * Math.min(1, Math.max(0, (z - ship[2]) / mouth));
    if (inBox && !(pass && Math.abs(x - ship[0]) < through && z > ship[2] - 0.6)) return null;
    return { y: porch.floor(x, z), zone: null };
  }
  const y = side === undefined ? porch.floor(x, z, open) : side;
  if (y === null || y === undefined || Math.abs(y - from) > plan.climb + 1e-6 || blocked(porch, x, z, y)) return null;
  return { y, zone: null };
}

// How far a room grown from its hull is from its own measure at (x, y, z): 1 for a room the size
// of its hull and anywhere off the doorway's storey, and near the doorway the hull's measure
// (`map.scale`), coming to 1 over BLEND metres in. `bearing` is the way out in the room.
export function grownAt(threshold, map, bearing, x, y, z) {
  if (map.scale === 1) return 1;
  const d = doorwayOf(threshold.room, bearing, x, z);
  if (Math.abs(d.across) > threshold.half * map.scale + 1 || d.out < -BLEND || d.out > 0.1 || !onStorey(threshold, y, map.scale)) return 1;
  const p = Math.min(1, Math.max(0, -d.out) / BLEND);
  return map.scale + (1 - map.scale) * p * p * (3 - 2 * p);
}

// A doorway as a stride meets it: { at, bearing, half, way, lands }. `at` and `bearing` are as
// doorwayOf has them, in the coordinates the feet are walking in, and `half` is half its width
// there. `way` is 1 when a stride through it goes out and -1 when it comes in. `lands(feet)` says
// whether feet set down at { x, y, z } past its plane have a floor under them on the far side now,
// and `lands(feet, true)` whether they would with the doors fully open (a ramp still coming down
// has none yet).

// Whether feet that walked from `was` to `now` went through the doorway.
export function wentThrough(door, was, now) {
  const before = doorwayOf(door.at, door.bearing, was.x, was.z);
  const after = doorwayOf(door.at, door.bearing, now.x, now.z);
  return before.out * door.way <= 0 && after.out * door.way > 0 && Math.abs(after.across) < door.half;
}

// How much of a stride from (x, z) by (dx, dz) sets the feet down `over` metres past the doorway's
// plane, within its width: a fraction of the stride, or null when the stride does not start
// before the plane and end further past it than that.
export function strideOver(door, x, z, dx, dz, over = OVERSTEP) {
  const a = doorwayOf(door.at, door.bearing, x, z);
  const b = doorwayOf(door.at, door.bearing, x + dx, z + dz);
  const from = a.out * door.way;
  const to = b.out * door.way;
  if (from > 0 || to <= over) return null;
  const t = (over - from) / (to - from);
  return Math.abs(a.across + (b.across - a.across) * t) < door.half ? t : null;
}

// A stride from feet by (dx, dz) where `doors` lead to another floor: walkStep, but for a stride
// that passes a doorway. The feet change floors only when they are set down past the doorway's
// plane, and a stride with no floor under its end is not taken, so a floor that runs on past the
// plane for less than the stride (a door's strip, a sill) once stopped the owner at an open
// door. Such a stride is cut just past the plane, where both floors are, and the result says
// how much of it was taken (`cut`, a fraction); the rest is walked on the far floor. No stride
// takes the feet through a doorway to where no floor comes even with the doors fully open.
export function walkThrough(feet, dx, dz, standing, plan, doors = []) {
  const whole = walkStep(feet, dx, dz, standing, plan);
  const straight = (step, t) => !!step && Math.hypot(step.x - feet.x - dx * t, step.z - feet.z - dz * t) < 1e-9;
  for (const door of doors) {
    const t = strideOver(door, feet.x, feet.z, dx, dz);
    if (t === null) continue;
    if (straight(whole, 1) && wentThrough(door, feet, whole) && door.lands(whole)) return whole;
    const part = walkStep(feet, dx * t, dz * t, standing, plan);
    if (straight(part, t) && door.lands(part)) return { ...part, cut: t };
  }
  if (whole && doors.some((door) => wentThrough(door, feet, whole) && !door.lands(whole, true))) return null;
  return whole;
}

// The floor nearest height `near` at (x, z), however far: for putting the owner down somewhere.
export function placeAt(plan, x, z, near, open = false) {
  let best = null;
  for (const floor of floorsAt(plan, x, z, open)) if (!best || Math.abs(floor.y - near) < Math.abs(best.y - near)) best = floor;
  return best ? { area: best.area.id, zone: best.area.zone ?? best.area.id, y: best.y } : null;
}

export const zoneOf = (plan, id) => {
  const area = plan.areas.find((entry) => entry.id === id);
  return area ? area.zone ?? area.id : null;
};

// Every zone with a floor under (x, z) within a step of height `y`. Two areas' floors overlap
// where a doorway joins them, and standAt names the first one's zone only; feet there stand in both.
export function zonesAt(plan, x, z, y, open = false) {
  const zones = new Set();
  for (const floor of floorsAt(plan, x, z, open)) if (Math.abs(floor.y - y) <= plan.climb + 1e-6) zones.add(floor.area.zone ?? floor.area.id);
  return [...zones];
}

// The zones drawn when the owner is in `zone` (or in each of a list of zones): that one, and
// those seen through its doorways, up to `depth` doorways deep. The plan can set the default
// with `sightDepth`. `sees(doorway)` says whether a doorway is in view; without it
// every doorway is. A doorway may carry `seen(from, to)`, its own word on whether `to` shows
// through it from `from` just now: a way that is shut and hidden shows nothing.
export function seenFrom(plan, zone, sees = () => true, depth = plan.sightDepth ?? 2) {
  const shown = new Set([zone].flat());
  let edge = [...shown];
  for (let step = 0; step < depth; step += 1) {
    const next = [];
    for (const doorway of plan.doorways) {
      const [a, b] = doorway.between.map((id) => zoneOf(plan, id));
      for (const [from, to] of [[a, b], [b, a]]) {
        if (!edge.includes(from) || shown.has(to) || !sees(doorway)) continue;
        if (doorway.seen && !doorway.seen(from, to)) continue;
        shown.add(to);
        next.push(to);
      }
    }
    edge = next;
  }
  return shown;
}

// Every place the feet can reach from `start` ([x, y, z], y the floor), walking on a grid of
// `step` metres with the doors open. `links` are ways of being carried from one place to another
// that are not walked, such as a lift or a ladder: [{ at: [x, y, z], reach, to: [x, y, z] }]; when
// the feet reach a floor within `reach` of `at` (and no more than 2.6 m below it), walking goes on
// from `to`. Returns the areas reached and a test for whether a point was reached.
export function reachable(plan, start, step = 0.3, links = []) {
  const key = (i, j, y) => `${i},${j},${Math.round(y * 4)}`;
  const seen = new Set();
  const areas = new Set();
  const cells = new Map();
  const queue = [];
  // Each cell is stepped onto from up to eight neighbours, most often all on one floor: where
  // the feet land from a height is worked out once.
  const landed = new Map();
  const land = (i, j, y) => {
    const k = `${i},${j},${y}`;
    if (!landed.has(k)) landed.set(k, standAt(plan, i * step, j * step, y, true));
    return landed.get(k);
  };
  const begin = (point) => {
    const first = standAt(plan, point[0], point[2], point[1], true);
    if (!first) return;
    const cell = [Math.round(point[0] / step), Math.round(point[2] / step), first.y];
    if (seen.has(key(...cell))) return;
    seen.add(key(...cell));
    areas.add(first.area);
    const flat = `${cell[0]},${cell[1]}`;
    if (!cells.has(flat)) cells.set(flat, []);
    cells.get(flat).push(first.y);
    queue.push(cell);
  };
  const walk = () => {
    while (queue.length) {
      const [i, j, y] = queue.pop();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const at = land(i + di, j + dj, y);
        if (!at) continue;
        const k = key(i + di, j + dj, at.y);
        if (seen.has(k)) continue;
        seen.add(k);
        areas.add(at.area);
        const cell = `${i + di},${j + dj}`;
        if (!cells.has(cell)) cells.set(cell, []);
        cells.get(cell).push(at.y);
        queue.push([i + di, j + dj, at.y]);
      }
    }
  };
  // Whether a reached floor lies within `reach` of `at`, seen from above, and not far under it.
  const near = (at, reach) => {
    const n = Math.ceil(reach / step);
    const [ci, cj] = [Math.round(at[0] / step), Math.round(at[2] / step)];
    for (let di = -n; di <= n; di += 1) {
      for (let dj = -n; dj <= n; dj += 1) {
        if (Math.hypot(di, dj) * step > reach) continue;
        const ys = cells.get(`${ci + di},${cj + dj}`);
        if (ys?.some((h) => h <= at[1] + 0.5 && h >= at[1] - 2.6)) return true;
      }
    }
    return false;
  };
  begin(start);
  walk();
  const taken = new Set();
  for (let more = true; more;) {
    more = false;
    links.forEach((link, i) => {
      if (taken.has(i) || !near(link.at, link.reach ?? 1)) return;
      taken.add(i);
      more = true;
      begin(link.to);
      walk();
    });
  }
  const reached = (x, y, z) => {
    for (let di = -1; di <= 1; di += 1) {
      for (let dj = -1; dj <= 1; dj += 1) {
        const ys = cells.get(`${Math.round(x / step) + di},${Math.round(z / step) + dj}`);
        if (ys?.some((h) => Math.abs(h - y) <= plan.climb)) return true;
      }
    }
    return false;
  };
  return { areas, reached };
}

const ENTRY = { near: 4, steps: [1.2, 2, 3, 0.6] };  // metres: how near the doors the first spawn must be, and the steps in from the sill to try; 0.6 last, for a cockpit too small for the others (the Wasp's)

// Where boarding sets the owner down inside, on floor that is there with the doors shut: on
// the room's pad; or at the first area's spawn when that is just inside the doors; or a step
// in from the sill, facing in; or failing those at the area's spawn that is nearest the doors.
export function boardingSpot(plan, map) {
  const first = plan.areas[0].spawn;
  if (plan.pads) return { at: plan.pads.room.at, facing: plan.pads.room.facing ?? first.facing };
  const [x, y, z] = plan.threshold.room;
  const firm = ([a, b, c]) => placeAt(plan, a, c, b, false);
  const off = ({ at }) => Math.hypot(at[0] - x, at[2] - z);
  if (off(first) <= ENTRY.near && firm(first.at)) return { at: first.at, facing: first.facing };
  const into = (plan.threshold.out ?? 0) + map.turn;
  for (const step of ENTRY.steps) {
    const at = [x - step * Math.sin(into), y, z - step * Math.cos(into)];
    if (firm(at)) return { at, facing: into };
  }
  const spawns = plan.areas.map((area) => area.spawn).filter((spawn) => firm(spawn.at));
  return spawns.sort((a, b) => off(a) - off(b))[0] ?? first;
}
