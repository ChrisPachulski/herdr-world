// Airway: the way a ship flies out of the hangar and home again, laid round everything in the hall
// (clutter.js). sorties.js flies it; sorties.test.mjs flies every ship along it.
//
// A way is the same out and in. Out: the ship rises straight off its berth to the height it
// flies at and flies the curve nose first, in toward the plaza, round it and out through the
// mouth to the jump point. Home: it flies the curve back nose first and slows to a hover a little
// in from its berth, where it has room to turn round, turns there until its nose points the way
// its berth faces, eases back the few metres over its berth and settles. A berth on the terrace
// stands a few metres from the glass under its bay's name board, with no room over it for a hull
// to turn in; the hover is as near the berth as the turn is clear.
//
// For every point of a way and every solid in the hall, the heights at which the hull would come
// within its margin of the solid are one span of heights. The way is the one of a few ring sizes
// and lines through the mouth whose heights, laid point by point, keep out of every span lowest
// and most evenly, all things weighed: under the fleet board over the plaza, say, and up over a
// bay's projections toward the mouth.
import { THREE } from '../storyboard/rig.js';
import { CZ, HALL, HIGH, CLEAR, at, bearing, radius } from './bowl.js';
import { clutterOf, solidOf, boundsOf } from './clutter.js';

export const AWAY = 150;                            // metres past the hall's wall where the way out ends
export const PITCH = Math.atan(0.3);                // the steepest a way climbs or comes down
export const PITCH_SHARE = 0.3;                     // the share of a way's climb a hull pitches by
export const SETTLE = { level: 6, upright: 12, home: 24 }; // metres along the way over which a hull turns from its berth's heading onto the curve (an upright one tips onto its back), and home over which an upright one stands up again
export const YAW = 0.9;                             // radians a second a hovering hull turns at
export const LEAST_TURN = 1.4;                      // seconds the shortest turn where it hovers takes
export const BERTH_GAP = 0.3;                       // metres a hull keeps off what stands round its berth as it rises or settles
const STEP = 1.5;                                   // metres between the points a way is tried at
const CELL = 8;                                     // metres on a side of the squares the hall's solids are filed in
const TIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

// The rotation that points a hull's nose along `dir`. An upright ship's nose is its top.
export function facing(dir, upright) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PITCH_SHARE * Math.min(PITCH, Math.max(-PITCH, Math.asin(Math.min(1, Math.max(-1, dir.y))))), Math.atan2(dir.x, dir.z), 0, 'YXZ'));
  return upright ? q.multiply(TIP) : q;
}

// The air a hull keeps round itself as it flies (`span` the diagonal of its box): more for a
// bigger hull. Off its berth it keeps only what it kept standing there (BERTH_GAP), and opens to
// the whole of it over most of a hull's length as it moves away (`away`, metres from over its
// berth).
export const marginOf = (span) => Math.max(CLEAR, 0.06 * span);
export const marginAt = (span, away) => BERTH_GAP + (marginOf(span) - BERTH_GAP) * smoothstep(0, Math.max(6, span * 0.8), away);

// A hull's box as far as it reaches either way along its nose: the room it takes flying either
// way along a curve, pitched up or down as far as it ever pitches on a way. An upright ship flies
// tipped, its height along the curve.
export function evenOf(hull, upright) {
  const min = hull.min.clone();
  const max = hull.max.clone();
  const k = upright ? 'y' : 'z';
  const v = upright ? 'z' : 'y';
  const long = Math.max(-min[k], max[k]);
  const thick = Math.max(-min[v], max[v]);
  const cos = Math.cos(PITCH * PITCH_SHARE);
  const sin = Math.sin(PITCH * PITCH_SHARE);
  const reach = long * cos + thick * sin;
  min[k] = -reach;
  max[k] = reach;
  const lo = min[v] * cos - long * sin;
  const hi = max[v] * cos + long * sin;
  min[v] = lo;
  max[v] = hi;
  const side = Math.max(-min.x, max.x);
  min.x = -side;
  max.x = side;
  return { min, max };
}

// A hull's box in its own coordinates, at rest (bowl.js's footprint) and as far as its own moving
// parts reach while it is in the hangar (a ship's flight `hangarBounds`).
export function hullOf(foot, bounds = null) {
  const min = new THREE.Vector3(foot.minX, -foot.below, foot.minZ);
  const max = new THREE.Vector3(foot.maxX, foot.top, foot.maxZ);
  if (bounds) {
    min.min(new THREE.Vector3(-bounds.half, -bounds.below, -bounds.aft));
    max.max(new THREE.Vector3(bounds.half, bounds.tall, bounds.fore));
  }
  return { min, max };
}

// How far along the way out a ship is at a share `s` of the time it takes (it eases off its
// hover), and the share of the time at a point along it. Home, it eases onto its hover.
export const outAlong = (s) => 0.3 * s + 0.7 * s * s;
export const outTime = (p) => (-0.3 + Math.sqrt(0.09 + 2.8 * p)) / 1.4;
export const inAlong = (s) => {
  const left = 1 - s;
  return 1.6 * left * left - 0.6 * left * left * left;
};
const smoothstep = (from, to, p) => {
  const k = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

// The hull's turn at a point of the way out (`p`, a share of its length): nose along the curve,
// turned onto it from its berth's heading over the first few metres.
const tangent = new THREE.Vector3();
export function outTurn(way, p, upright) {
  way.curve.getTangentAt(p, tangent);
  const along = p * (way.length ??= way.curve.getLength());
  return way.dock.clone().slerp(facing(tangent, upright), smoothstep(0, upright ? SETTLE.upright : SETTLE.level, along));
}
// The hull's turn at a point of the way home: nose first along the curve. An upright one stands
// up again over its last few metres to where it hovers (`way.rest`, a share of the curve).
export function inTurn(way, p, upright) {
  way.curve.getTangentAt(p, tangent).negate();
  const q = facing(tangent, upright);
  if (!upright) return q;
  const length = (way.length ??= way.curve.getLength());
  return way.dock.clone().slerp(q, smoothstep(0, SETTLE.home, (p - (way.rest ?? 0)) * length));
}
// Its turn where it hovers on the way home, a share `k` through: from the way it came in to the
// way its berth faces.
export const hoverIn = (way, k) => way.last.clone().slerp(way.dock, k);
// Seconds a turn of `angle` radians takes, hovering.
export const turnTime = (angle) => Math.max(LEAST_TURN, angle / YAW);

///////////////
// Heights a hull can be at
///////////////

// A hull's box in the world as a clutter.js solid, its origin at `p` (x, z; its height 0) and
// turned by `q`. One is kept and filled again for each hull tried: it is done with before the next.
const turned = new THREE.Matrix4();
const HULL = { c: [0, 0, 0], u: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], e: [0, 0, 0] };
function hullSolid(x, z, q, hull) {
  turned.makeRotationFromQuaternion(q);
  const m = turned.elements;
  const { c, u, e } = HULL;
  c[0] = x;
  c[1] = 0;
  c[2] = z;
  for (let k = 0; k < 3; k += 1) {
    const axis = k === 0 ? 'x' : k === 1 ? 'y' : 'z';
    const lc = (hull.min[axis] + hull.max[axis]) / 2;
    e[k] = (hull.max[axis] - hull.min[axis]) / 2;
    for (let j = 0; j < 3; j += 1) {
      u[k][j] = m[k * 4 + j];
      c[j] += u[k][j] * lc;
    }
  }
  return HULL;
}

// The heights of `a`'s origin (a hull at height 0) at which it comes within `margin` of `b`, as
// [lo, hi], or null if at none. Along each of the fifteen axes that part two boxes (each box's
// faces and every pair of their edges, R the turn between them), `a` is within reach of `b` over
// one span of heights; the heights within reach along all of them. `b`'s faces are tried first:
// two of a hall solid's stand upright, and part the boxes at every height or at none, so most
// solids a hull is nowhere near are done with there.
const R = new Float64Array(9);
const AR = new Float64Array(9);
let LO = 0;
let HI = 0;
// One axis: `s` the gap between the boxes' middles along it, `reach` how near they may come,
// `ny` how far up it points. False when the boxes are apart along it at every height left.
function along(s, reach, ny) {
  if (Math.abs(ny) < 1e-9) return Math.abs(s) <= reach;
  let y0 = (s - reach) / ny;
  let y1 = (s + reach) / ny;
  if (y0 > y1) {
    const swap = y0;
    y0 = y1;
    y1 = swap;
  }
  if (y0 > LO) LO = y0;
  if (y1 < HI) HI = y1;
  return LO <= HI;
}
// Whether there are such heights: they are left in LO and HI.
function reaches(a, b, margin) {
  const au = a.u;
  const bu = b.u;
  const ae = a.e;
  const be = b.e;
  const dx = b.c[0] - a.c[0];
  const dy = b.c[1] - a.c[1];
  const dz = b.c[2] - a.c[2];
  LO = -Infinity;
  HI = Infinity;
  for (let j = 0; j < 3; j += 1) {
    const n = bu[j];
    for (let i = 0; i < 3; i += 1) {
      const r = au[i][0] * n[0] + au[i][1] * n[1] + au[i][2] * n[2];
      R[i * 3 + j] = r;
      AR[i * 3 + j] = Math.abs(r);
    }
    const reach = ae[0] * AR[j] + ae[1] * AR[3 + j] + ae[2] * AR[6 + j] + be[j] + margin;
    if (!along(dx * n[0] + dy * n[1] + dz * n[2], reach, n[1])) return false;
  }
  for (let i = 0; i < 3; i += 1) {
    const n = au[i];
    const reach = ae[i] + be[0] * AR[i * 3] + be[1] * AR[i * 3 + 1] + be[2] * AR[i * 3 + 2] + margin;
    if (!along(dx * n[0] + dy * n[1] + dz * n[2], reach, n[1])) return false;
  }
  for (let i = 0; i < 3; i += 1) {
    const p = au[i];
    const i1 = (i + 1) % 3;
    const i2 = (i + 2) % 3;
    for (let j = 0; j < 3; j += 1) {
      const q = bu[j];
      const nx = p[1] * q[2] - p[2] * q[1];
      const ny = p[2] * q[0] - p[0] * q[2];
      const nz = p[0] * q[1] - p[1] * q[0];
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 1e-6) continue;
      const j1 = (j + 1) % 3;
      const j2 = (j + 2) % 3;
      const reach = (ae[i1] * AR[i2 * 3 + j] + ae[i2] * AR[i1 * 3 + j] + be[j1] * AR[i * 3 + j2] + be[j2] * AR[i * 3 + j1]) / l + margin;
      if (!along((dx * nx + dy * ny + dz * nz) / l, reach, ny / l)) return false;
    }
  }
  return true;
}
export const blockedHeights = (a, b, margin) => (reaches(a, b, margin) ? [LO, HI] : null);

// The hall's solids, filed by squares of the floor for finding those near a point.
const squareOf = (i, j) => i * 4096 + j;
export function fieldOf(plan, own) {
  const items = clutterOf(plan, { own });
  const solids = items.map((item) => {
    const solid = solidOf(item);
    return { solid, bounds: boundsOf(solid), mine: own ? item.name.endsWith(` ${own.id}`) && !item.name.startsWith('ship ') : false, seen: 0 };
  });
  const cells = new Map();
  for (const entry of solids) {
    for (let i = Math.floor(entry.bounds.lo[0] / CELL); i <= Math.floor(entry.bounds.hi[0] / CELL); i += 1) {
      for (let j = Math.floor(entry.bounds.lo[2] / CELL); j <= Math.floor(entry.bounds.hi[2] / CELL); j += 1) {
        const key = squareOf(i, j);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(entry);
      }
    }
  }
  return { solids, cells, stamp: 0, wall: plan.wall };
}

// The heights a hull at (x, z), turned by `q`, cannot be at: [lo, hi] spans, pushed onto `out`.
// It keeps `margin` off everything (its own berth's sign, projection and beacon left out when
// `own` is false), off the floor and under the roof, inside the hall. Gives [least, most].
export function blockAt(field, x, z, q, hull, margin, out, own = true) {
  const a = hullSolid(x, z, q, hull);
  const tall = Math.abs(a.u[0][1]) * a.e[0] + Math.abs(a.u[1][1]) * a.e[1] + Math.abs(a.u[2][1]) * a.e[2];
  const below = tall - a.c[1];
  const above = tall + a.c[1];
  const reachX = Math.abs(a.u[0][0]) * a.e[0] + Math.abs(a.u[1][0]) * a.e[1] + Math.abs(a.u[2][0]) * a.e[2];
  const reachZ = Math.abs(a.u[0][2]) * a.e[0] + Math.abs(a.u[1][2]) * a.e[1] + Math.abs(a.u[2][2]) * a.e[2];
  const loX = a.c[0] - reachX - margin;
  const hiX = a.c[0] + reachX + margin;
  const loZ = a.c[2] - reachZ - margin;
  const hiZ = a.c[2] + reachZ + margin;
  field.stamp += 1;
  for (let i = Math.floor(loX / CELL); i <= Math.floor(hiX / CELL); i += 1) {
    for (let j = Math.floor(loZ / CELL); j <= Math.floor(hiZ / CELL); j += 1) {
      const filed = field.cells.get(squareOf(i, j));
      if (!filed) continue;
      for (const entry of filed) {
        if (entry.seen === field.stamp) continue;
        entry.seen = field.stamp;
        if (!own && entry.mine) continue;
        const o = entry.bounds;
        if (o.lo[0] > hiX || o.hi[0] < loX || o.lo[2] > hiZ || o.hi[2] < loZ) continue;
        if (reaches(a, entry.solid, margin)) out.push([LO, HI, entry.solid.item.name]);
      }
    }
  }
  const inside = radius(x, z) < field.wall + 2;
  return [inside ? below + margin : -Infinity, inside ? HIGH - above - margin : Infinity];
}

// The lowest height at or over `least` and at or under `most` that no span of `spans` takes, or
// null.
function lowestFree(spans, least, most) {
  spans.sort((a, b) => a[0] - b[0]);
  let y = least;
  for (const [lo, hi] of spans) {
    if (lo > y) break;
    if (hi >= y) y = hi + 1e-3;
  }
  return y <= most ? y : null;
}

///////////////
// The way
///////////////

// The shape of a way over the floor, as points from over the berth to past the mouth: in to a
// ring of radius `ring` round the plaza, round it the short way (or the long way, `long`) and out
// along the line x = `line` through the mouth.
function flatOf(home, ring, line, wall, long = false) {
  const phi = bearing(home.x, home.z);
  const flat = [[home.x, home.z], at(phi, ring)];
  const to = Math.PI - Math.asin(line / ring);
  let turn = to - phi;
  if (long) turn += turn > 0 ? -2 * Math.PI : 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(turn) / 0.22));
  for (let i = 1; i <= n; i += 1) flat.push(at(phi + (turn * i) / n, ring));
  const z0 = CZ - Math.sqrt(ring * ring - line * line);
  for (let z = z0 - 12; CZ - z < wall - 4; z -= 12) flat.push([line, z]);
  flat.push([line, CZ - Math.max(wall + 2, CZ - z0 + 6)], [line, CZ - (HALL + 12)], [line, CZ - (HALL + AWAY)]);
  return flat;
}

// How much a way costs: its length and how much it turns, in metres flown.
function costOf(curve) {
  let bend = 0;
  const n = 80;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  curve.getTangentAt(0, a);
  for (let i = 1; i <= n; i += 1) {
    curve.getTangentAt(i / n, b);
    bend += a.angleTo(b);
    a.copy(b);
  }
  return curve.getLength() + 12 * bend;
}
const RISE_COST = 2.5;                              // what a metre of climb off the berth costs, against a metre flown
const CLIMB_COST = 3;                               // what a metre of climb or descent along the way costs
const LOW_COST = 0.03;                              // what a metre higher costs, for every metre flown
const BACK_COST = 8;                                // what a metre eased back onto the berth costs
const BACKS = [0, 2, 4, 6.5, 9, 12, 15];            // the distances in from its berth a hull may turn round at, nearest first
const SLOPE = Math.tan(PITCH);                      // the steepest a way climbs or comes down, metres up for a metre along
const LINES = [0, 8, -8, 16, -16, 12, -12]; // where a way crosses the mouth, x metres from its middle
const LEEWAY = 0.15;                                // metres more a laid way keeps when tried again, for a hull flown between those points
const FINE = 0.25;                                  // metres between the points a laid way is tried again at
const BIN = 0.5;                                    // metres between the heights a way is tried at
const SLACK = 0.3;                                  // metres a laid height keeps inside what is clear, for the curve through the heights and the hull's pitch on it
const KNOT = 4;                                     // points of a way between the heights its curve is laid through
export const BACK_SPEED = 1.5;                      // metres a second a hull eases back onto its berth at, at the most

// The heights along a way, one for each of its points (`rows`: { spans, least, most }, a metre
// apart), from `floor` up to `top`: the cheapest that keeps out of every span and between each
// point's least and most, climbs or comes down no steeper than SLOPE, and rises off the berth
// (at `home`) to a height `rises` allows. Gives { heights, cost } or null.
function profileOf(rows, floor, top, rises, home) {
  const bins = Math.max(1, Math.floor((top - floor) / BIN) + 1);
  const count = rows.length;
  const free = new Uint8Array(count * bins);           // whether each height is clear, one point of the way after another
  for (let i = 0; i < count; i += 1) {
    const row = rows[i];
    const at = i * bins;
    for (let j = 0; j < bins; j += 1) {
      const y = floor + j * BIN;
      free[at + j] = y >= row.least + SLACK && y <= row.most - SLACK ? 1 : 0;
    }
    for (const [lo, hi] of row.spans) {
      const j0 = Math.max(0, Math.ceil((lo - SLACK - floor) / BIN));
      const j1 = Math.min(bins - 1, Math.floor((hi + SLACK - floor) / BIN));
      for (let j = j0; j <= j1; j += 1) free[at + j] = 0;
    }
  }
  const k = Math.max(1, Math.floor((SLOPE * STEP) / BIN));
  let cost = new Float64Array(bins).fill(Infinity);
  let next = new Float64Array(bins);
  const from = new Int16Array(count * bins).fill(-1);  // the height each was come to from, at the point before
  for (let j = 0; j < bins; j += 1) {
    const y = floor + j * BIN;
    if (free[j] && rises(y)) cost[j] = RISE_COST * (y - home);
  }
  for (let i = 1; i < count; i += 1) {
    const at = i * bins;
    next.fill(Infinity);
    for (let j = 0; j < bins; j += 1) {
      if (!free[at + j]) continue;
      let low = Infinity;
      let pick = -1;
      for (let d = -k; d <= k; d += 1) {
        const c = cost[j + d];
        if (c === undefined || c === Infinity) continue;
        const total = c + CLIMB_COST * Math.abs(d) * BIN;
        if (total < low) {
          low = total;
          pick = j + d;
        }
      }
      if (pick < 0) continue;
      next[j] = low + LOW_COST * (floor + j * BIN) * STEP;
      from[at + j] = pick;
    }
    const swap = cost;
    cost = next;
    next = swap;
  }
  let end = -1;
  for (let j = 0; j < bins; j += 1) if (cost[j] < Infinity && (end < 0 || cost[j] < cost[end])) end = j;
  if (end < 0) return null;
  const heights = new Array(count);
  let j = end;
  for (let i = count - 1; i >= 0; i -= 1) {
    heights[i] = floor + j * BIN;
    j = from[i * bins + j];
  }
  return { heights, cost: cost[end] };
}

// A way as it is flown: over the floor exactly along the shape it was laid on (`flat`, at height
// 0), at the heights laid for its points (`heights`, `step` metres apart along it), eased between
// every KNOT-th of them without overshooting either, and level past the last. Its shares run
// evenly along the floor.
class Way extends THREE.Curve {
  constructor(flat, heights, step) {
    super();
    this.flat = flat;
    this.heights = heights;
    this.step = step;
    this.length = flat.getLength();
    const at = [];
    for (let i = 0; i < heights.length; i += KNOT) at.push(i);
    if ((heights.length - 1) % KNOT) at.push(heights.length - 1);
    this.xs = at.map((i) => i * step);
    this.ys = at.map((i) => heights[i]);
    this.ms = slopesOf(this.xs, this.ys);
  }
  height(s) {
    const { xs, ys, ms } = this;
    if (s <= xs[0]) return ys[0];
    const last = xs.length - 1;
    if (s >= xs[last]) return ys[last];
    let k = 0;
    while (xs[k + 1] < s) k += 1;
    const h = xs[k + 1] - xs[k];
    const t = (s - xs[k]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * ms[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * ms[k + 1];
  }
  // The height at a share `t` of the way.
  heightAt(t) {
    return this.height(Math.min(1, Math.max(0, t)) * this.length);
  }
  getPoint(t, target = new THREE.Vector3()) {
    this.flat.getPointAt(Math.min(1, Math.max(0, t)), target);
    target.y = this.heightAt(t);
    return target;
  }
  getPointAt(u, target) {
    return this.getPoint(u, target);
  }
  getTangentAt(u, target) {
    return this.getTangent(u, target);
  }
  getLength() {
    return this.length;
  }
}

// The slopes at a run of heights (`ys` at `xs`) that keep a cubic through them from overshooting
// any of them (Fritsch and Carlson).
function slopesOf(xs, ys) {
  const n = xs.length;
  const d = [];
  for (let k = 0; k < n - 1; k += 1) d.push((ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]));
  const ms = new Array(n).fill(0);
  if (n < 2) return ms;
  ms[0] = d[0];
  ms[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k += 1) ms[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
  for (let k = 0; k < n - 1; k += 1) {
    if (d[k] === 0) {
      ms[k] = 0;
      ms[k + 1] = 0;
      continue;
    }
    const a = ms[k] / d[k];
    const b = ms[k + 1] / d[k];
    const h = a * a + b * b;
    if (h > 9) {
      const tau = 3 / Math.sqrt(h);
      ms[k] = tau * a * d[k];
      ms[k + 1] = tau * b * d[k];
    }
  }
  return ms;
}

// The way for a ship: `home` its berth's place (a Vector3), `dock` the turn it stands at there,
// `own` its berth in the plan, `hull` hullOf() and `upright` whether it flies tipped onto its
// back. Gives { up (where it hovers over its berth), curve (from there out past the mouth), dock,
// rest (the share of the curve where it turns round on the way home), back (metres from there
// to over its berth), last (its turn as it comes to that hover), turnIn and backTime (seconds it
// takes to turn there and to ease back), rise (metres up off its berth), height (over its berth),
// margin, clear (whether every point of it is clear) }. The shapes are tried cheapest first, and
// none is tried that could not cost less than the best found even at the least height.
export function wayFor(plan, { home, dock, own, hull, upright, lifting = [], field = fieldOf(plan, own), explain = null }) {
  const span = hull.max.clone().sub(hull.min).length();
  const margin = marginOf(span);
  // How high it can rise straight off its berth: to the first thing over it.
  const column = [];
  const [floorLeast] = blockAt(field, home.x, home.z, dock, hull, BERTH_GAP, column, false);
  let lift = HIGH;
  for (const [lo, hi] of column) if (lo > home.y + 0.05 && hi > home.y) lift = Math.min(lift, lo);
  const least = Math.max(home.y + 0.5, floorLeast);
  // As it rises its own parts may move (`lifting`, its parts' boxes at shares of the rise,
  // sorties.js liftPoses): a height it can rise to keeps each pose clear at the height it is at
  // then, of all but its own berth's things and the deck under it.
  const poses = lifting.map(([share, pieces]) => {
    const spans = [];
    let most = Infinity;
    for (const [turn, min, max] of pieces) {
      const q = dock.clone().multiply(new THREE.Quaternion(...turn));
      most = Math.min(most, blockAt(field, home.x, home.z, q, { min: new THREE.Vector3(...min), max: new THREE.Vector3(...max) }, BERTH_GAP, spans, false)[1]);
    }
    return { share, most, spans: spans.filter((span) => span[2] !== 'terrace') };
  });
  const rises = (y) => y <= lift && poses.every(({ share, most, spans }) => {
    const at = home.y + (y - home.y) * share;
    return at <= most && !spans.some(([lo, hi]) => at >= lo && at <= hi);
  });
  const r = radius(home.x, home.z);
  const even = evenOf(hull, upright);
  const shapes = [];
  const rings = [];
  for (let ring = 14; ring < Math.min(r - 2, plan.r[1]); ring += 2.5) rings.push(ring);
  for (let ring = r + 6; ring < plan.terrace.r0 - 2; ring += 5) rings.push(ring);
  for (const ring of rings) {
    for (const line of LINES) {
      if (Math.abs(line) > ring - 4) continue;
      for (const long of [false, true]) {
        const flat = flatOf(home, ring, line, plan.wall, long);
        const curve = new THREE.CatmullRomCurve3(flat.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
        curve.arcLengthDivisions = Math.max(200, Math.ceil(curve.getLength() / 0.5));
        const cost = costOf(curve);
        const inside = Math.max(0, curve.getLength() - (HALL + AWAY - plan.wall - 40));
        shapes.push({ ring, line, long, flat, curve, cost, bound: cost + RISE_COST * (least - home.y) + LOW_COST * least * Math.max(0, inside - STEP) });
      }
    }
  }
  shapes.sort((a, b) => a.bound - b.bound);
  let best = null;
  for (const shape of shapes) {
    if (best && shape.bound >= best.cost) break;
    // Its points STEP apart over the floor, as far as past the glass, and at each the heights a
    // hull cannot be at flying along it either way: near the berth, where it turns onto the way
    // out (and home, may ease back nose in), the hull as it is flying out and as it is flying
    // home; further on, the hull as far as it reaches either way.
    const flatWay = { curve: shape.curve, dock };
    const length = shape.curve.getLength();
    const n = Math.ceil(length / STEP);
    const points = [];
    const out = [];
    let shut = false;
    const near = BACKS[BACKS.length - 1] + (upright ? SETTLE.home : SETTLE.level);
    for (let i = 0; i <= n; i += 1) {
      const p = i / n;
      const point = shape.curve.getPointAt(p);
      if (radius(point.x, point.z) > plan.wall + 40) break;
      points.push(point);
      const along = p * length;
      const air = marginAt(span, along);
      const tried = (q, box) => {
        const spans = [];
        const [l, m] = blockAt(field, point.x, point.z, q, box, air, spans);
        return { spans, least: Math.max(least, l), most: m };
      };
      const row = along < near ? { out: tried(outTurn(flatWay, p, upright), hull), in: tried(inTurn(flatWay, p, upright), hull), eased: tried(dock, hull) } : { even: tried(outTurn(flatWay, p, upright), even) };
      row.along = along;
      out.push(row);
      const tightest = row.out ?? row.even;
      if (lowestFree([...tightest.spans], tightest.least, tightest.most) === null) {
        shut = true;
        break;
      }
    }
    // What its heights cost at the least, wherever it turns round: laid against only what the hull
    // flying out must keep clear of, which every laying below must too. With no such heights, or
    // none that could cost less than the best way found, the shape is done with.
    const floor = shut ? null : profileOf(out.map((row) => row.out ?? row.even), least, HIGH, rises, home.y);
    if (!floor || (best && shape.cost + floor.cost >= best.cost)) {
      explain?.({ ...shape, back: null, rows: out, height: null });
      continue;
    }
    // Past the berth the hull is tried again as far as it reaches either way, turned as the shape
    // over the floor turns it: what it cannot be at there hangs on no height laid, so each such
    // point is found once for the shape (`far`), whatever the heights tried and wherever it turns
    // round.
    const far = [];
    // Where on its way in it turns round: as near its berth as the turn is clear; from there it
    // eases back along the curve as it stands on its berth. The heights are laid, then the hull is tried along the curve through them as it
    // will fly it, nose up as it climbs, and any point it would not clear is laid again.
    for (const back of BACKS) {
      if (back > Math.min(0.4 * length, (points.length - 1) * STEP)) break;
      // Turning round this far in, or further, it could not cost less than the best way found.
      if (best && shape.cost + floor.cost + BACK_COST * back >= best.cost) break;
      const at = Math.min(points.length - 1, Math.round(back / STEP));
      const rest = back / length;
      const restWay = { curve: shape.curve, dock, rest };
      const last = inTurn(restWay, rest, upright);
      const rows = out.map((row, i) => {
        if (row.even) return { spans: [...row.even.spans], least: row.even.least, most: row.even.most, box: 'even' };
        if (row.along < back - 1e-6) return { spans: [...row.out.spans, ...row.eased.spans], least: Math.max(row.out.least, row.eased.least), most: Math.min(row.out.most, row.eased.most), box: 'eased' };
        let home_ = row.in;
        if (upright) {
          // An upright hull's turn home hangs on where it hovers.
          const spans = [];
          const [l, m] = blockAt(field, points[i].x, points[i].z, inTurn(restWay, row.along / length, upright), hull, marginAt(span, row.along), spans);
          home_ = { spans, least: Math.max(least, l), most: m };
        }
        return { spans: [...row.out.spans, ...home_.spans], least: Math.max(row.out.least, home_.least), most: Math.min(row.out.most, home_.most), box: 'both' };
      });
      const turning = [];
      for (let k = 0; k <= 24; k += 1) {
        const [l, m] = blockAt(field, points[at].x, points[at].z, hoverIn({ last, dock }, k / 24), hull, CLEAR, turning);
        rows[at].least = Math.max(rows[at].least, l);
        rows[at].most = Math.min(rows[at].most, m);
      }
      rows[at].spans.push(...turning);
      let laid = null;
      let before = null;
      const missed = [];
      const same = () => laid.heights.every((y, i) => y === before[i]);
      for (let round = 0; round < 6; round += 1) {
        laid = profileOf(rows, least, HIGH, rises, home.y);
        // The same heights as the round before fail where those did: what was missed is between
        // two of the heights the curve is laid through, and laying against it at the nearest point
        // moved neither. It is laid against at every point from the one to the other, so the
        // curve between them keeps out of it. Still the same heights, and they always will be.
        if (laid && before && same()) {
          for (const { from, to, spans, l, m } of missed) {
            for (let i = from; i <= to; i += 1) {
              rows[i].spans.push(...spans);
              rows[i].least = Math.max(rows[i].least, l);
              rows[i].most = Math.min(rows[i].most, m);
            }
          }
          laid = profileOf(rows, least, HIGH, rises, home.y);
          if (laid && same()) laid = null;
        }
        if (!laid) break;
        before = laid.heights;
        missed.length = 0;
        const curve = new Way(shape.curve, laid.heights, length / n);
        const way = { curve, dock, rest: back / curve.getLength() };
        let ok = true;
        // The hull tried again every FINE metres along the curve through the heights, as it will
        // fly it (near its berth nose up or down as it climbs); what it would not clear is laid
        // against at the nearest point.
        const rowStep = length / n;
        const last = (points.length - 1) * rowStep;
        let k = 0;
        for (let a = 0; a <= last + 1e-6; a += FINE, k += 1) {
          const row = rows[Math.min(points.length - 1, Math.round(a / rowStep))];
          const p = a / length;
          const from = Math.min(points.length - 1, Math.floor(a / rowStep / KNOT) * KNOT);
          // At the height `y`, within what it cannot be at there (`spans`, and under `l` or over `m`)?
          const tried = (y, spans, l, m) => {
            if (y >= l + LEEWAY && y <= m - LEEWAY && !spans.some(([lo, hi]) => y >= lo - LEEWAY && y <= hi + LEEWAY)) return;
            ok = false;
            row.spans.push(...spans);
            row.least = Math.max(row.least, l);
            row.most = Math.min(row.most, m);
            missed.push({ from, to: Math.min(points.length - 1, from + KNOT), spans, l, m });
          };
          if (row.box === 'even') {
            if (!far[k]) {
              const point = shape.curve.getPointAt(Math.min(1, Math.max(0, p)));
              const spans = [];
              const [l, m] = blockAt(field, point.x, point.z, outTurn(flatWay, p, upright), even, marginAt(span, a) + LEEWAY, spans);
              far[k] = { spans, l, m };
            }
            tried(curve.heightAt(p), far[k].spans, far[k].l, far[k].m);
            continue;
          }
          const point = curve.getPointAt(p);
          for (const q of [outTurn(way, p, upright), row.box === 'eased' ? dock : inTurn(way, p, upright)]) {
            const spans = [];
            const [l, m] = blockAt(field, point.x, point.z, q, hull, marginAt(span, a) + LEEWAY, spans);
            tried(point.y, spans, l, m);
          }
        }
        if (ok) break;
        laid = null;
      }
      explain?.({ ...shape, back, rows, height: laid ? laid.heights[0] : null });
      if (!laid) continue;
      const cost = shape.cost + laid.cost + BACK_COST * back;
      if (!best || cost < best.cost) best = { ...shape, cost, heights: laid.heights, step: length / n, back };
      break;
    }
  }
  const clear = !!best;
  let curve;
  if (best) curve = new Way(best.curve, best.heights, best.step);
  else {
    // Nothing is clear: in to the plaza and round, as high as the roof allows.
    const ring = Math.max(14, Math.min(r - 3, plan.r0 - 4));
    const height = Math.min(lift, HIGH - (hull.max.y + margin));
    best = { back: 0, ring, line: 0 };
    curve = new THREE.CatmullRomCurve3(flatOf(home, ring, 0, plan.wall).map(([x, z]) => new THREE.Vector3(x, height, z)), false, 'centripetal');
  }
  const up = curve.getPointAt(0);
  const way = { curve, dock: dock.clone(), up, height: up.y, clear, margin, rest: best.back / curve.getLength(), back: best.back, ring: best.ring, line: best.line, long: !!best.long };
  way.last = inTurn(way, way.rest, upright);
  way.turnIn = turnTime(way.last.angleTo(dock));
  way.backTime = way.back > 0.05 ? Math.max(LEAST_TURN, (2 * way.back) / BACK_SPEED) : 0;
  way.rise = up.y - home.y;
  return way;
}

///////////////
// Ways sent between threads
///////////////

const vec = (v) => [v.x, v.y, v.z];
const quat = (q) => [q.x, q.y, q.z, q.w];
const curveData = (curve) => (curve instanceof Way
  ? { flat: curve.flat.points.map(vec), divisions: curve.flat.arcLengthDivisions, heights: curve.heights, step: curve.step }
  : { points: curve.points.map(vec) });
function curveOf(data) {
  const at = (points) => points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  if (!data.flat) return new THREE.CatmullRomCurve3(at(data.points), false, 'centripetal');
  const flat = new THREE.CatmullRomCurve3(at(data.flat), false, 'centripetal');
  flat.arcLengthDivisions = data.divisions;
  return new Way(flat, data.heights, data.step);
}

// wayFor()'s question and its answer as plain data, for a worker (routeworker.js), and back.
export const askData = ({ home, dock, own, hull, upright, lifting = [] }) => ({ home: vec(home), dock: quat(dock), own, hull: { min: vec(hull.min), max: vec(hull.max) }, upright, lifting });
export const askOf = (data) => ({
  home: new THREE.Vector3(...data.home),
  dock: new THREE.Quaternion(...data.dock),
  own: data.own,
  hull: { min: new THREE.Vector3(...data.hull.min), max: new THREE.Vector3(...data.hull.max) },
  upright: data.upright,
  lifting: data.lifting,
});
export function wayData(way) {
  const { curve, dock, up, last, ...rest } = way;
  delete rest.length;
  return { ...rest, curve: curveData(curve), dock: quat(dock), up: vec(up), last: quat(last) };
}
export function wayOf(data) {
  return { ...data, curve: curveOf(data.curve), dock: new THREE.Quaternion(...data.dock), up: new THREE.Vector3(...data.up), last: new THREE.Quaternion(...data.last) };
}
