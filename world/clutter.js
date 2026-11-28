// Clutter: everything solid in the hall that a flying ship could run into or a camera watching it
// could look through, as plain boxes worked out from the layout (bowl.js planBowl). sorties.js
// lays its ways round them through bowl.js, and sorties.test.mjs flies every ship past them.
//
// A box is { name, kind, at: [x, y, z], half: [w, h, d], turn }: its middle, its half sizes along
// its own x, y and z, and its turn about y (a floorplan.js rect's turn: its own z along the bearing
// `turn` points). `kind` says what it is; `hung` that it hangs from the roof (a ship can only go
// round it or under it), `see` that it can be seen through (glass), `panel` that it is a board,
// sign or screen that must never cross a camera's view of a ship.
//
// Not here, on purpose: light that is not solid (the beams of waiting berths' beacons, the shaft
// over the podium, glows), what lies flat on the floor (paint, rings, chevrons), the droids on the
// floor (below anything a ship flies at), and ships being towed (they move; tow.js keeps to its
// own ring and the short way round from the stores).
import { CZ, HIGH, RISE, NEAR, STREET, DOOR, MOUTH, LIP, HOLO, DOCK_ARMS, at, bearing, radius, widthOf, lengthOf, rectOf, signOf, holoOf, galleryOf, BAY, BOARD } from './bowl.js';

const TAU = Math.PI * 2;
export const GLASS_RIBS = 20;                       // the wall's posts, one under each of the dome's ribs (deck.js GLASS.ribs)
export const MOUTH_JAMB = 0.5;                      // the lit jamb up each side of the mouth

// A machine's name board, hung from the roof behind its wedge over its tallest ship (fleet.js
// nameBoard), behind where its ships' tails reach as they fly (a footprint's `tail`), so each can
// rise straight up off its berth: its middle, its height, the bearing it faces from, its width
// and height, and its two cables' places along it.
export const NAME_BOARD = { w: 22, h: 3.6, frame: 0.2, deep: 0.2, cable: 0.4 };
export function boardOf(plan, wedge) {
  const mine = plan.berths.filter((berth) => berth.machine === wedge.machine);
  const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
  const back = mine.length ? Math.max(...mine.map((berth) => Math.hypot(berth.x, berth.z - CZ) + Math.max(-berth.foot.minZ, berth.foot.tail ?? 0))) + 3 : plan.r[1] + 4;
  const y = mine.length ? Math.max(RISE + 9, wedge.top + 4.5) : RISE + 7;
  const [x, z] = at(mid, back);
  return { x, y, z, phi: mid, turn: mid + Math.PI, back, w: NAME_BOARD.w, h: NAME_BOARD.h };
}

// The fleet board's ring over the podium (wall.js createRing with deck.js BOARD): it grows with
// the eye's distance up to `most` of its built size from its foot, with a rod from its top to the
// roof at each of four bearings.
export function ringOf() {
  const height = 720;                               // the board's canvas height (createRing's default)
  const r = (BOARD.faces * BOARD.h * (BOARD.width / height)) / TAU;
  const top = r + Math.sin(BOARD.lean) * BOARD.h / 2;
  const foot = BOARD.y - (Math.cos(BOARD.lean) * BOARD.h) / 2;
  const tall = Math.cos(BOARD.lean) * BOARD.h;
  return { r, top, foot, tall, least: 0.75, most: 1.8, rods: [0, Math.PI / 2, Math.PI, Math.PI * 1.5], rod: top * 0.92 };
}

// The stores ship projected over the podium (podium.js): 13 m long, turning, so it sweeps a disc
// a little wider than half that, from the emitter up to its name board.
export const PODIUM = { reach: 8, top: 19.5 };

// Where the station's docking arms stand (station.js): a truss 5 m square from `root` to `tip`.
export const ARM = { square: 5 };

const box = (name, kind, x, y, z, w, h, d, turn = 0, extra = {}) => ({ name, kind, at: [x, y, z], half: [w, h, d], turn, ...extra });
// A box between two heights, standing on a floorplan.js rect.
const onRect = (name, kind, rect, y0, y1, extra = {}) => box(name, kind, rect.at[0], (y0 + y1) / 2, rect.at[1], rect.half[0], (y1 - y0) / 2, rect.half[1], rect.turn ?? 0, extra);
// A box along a ring between two bearings and two radii, as one chord's worth.
const arcPiece = (name, kind, a0, a1, r0, r1, y0, y1, extra = {}) => {
  const mid = (a0 + a1) / 2;
  const span = a1 - a0;
  const chord = r1 * Math.sin(span / 2);
  const inner = r0 * Math.cos(span / 2);
  const rm = (inner + r1) / 2;
  const [x, z] = at(mid, rm);
  return box(name, kind, x, (y0 + y1) / 2, z, chord, (y1 - y0) / 2, (r1 - inner) / 2, mid, extra);
};
// A disc of radius `r` round (x, z) between two heights, as six boxes turned a twelfth of a turn
// apart, each as long as the disc is wide.
const disc = (name, kind, x, z, r, y0, y1, extra = {}) => Array.from({ length: 6 }, (_, i) => box(name, kind, x, (y0 + y1) / 2, z, r, (y1 - y0) / 2, r * Math.tan(Math.PI / 12), (i * Math.PI) / 6, extra));
// A ring between two bearings (going up from a0 to a1), in pieces no longer than `step` radians.
const arcs = (name, kind, a0, a1, r0, r1, y0, y1, step, extra) => {
  const out = [];
  const n = Math.max(1, Math.ceil((a1 - a0) / step));
  for (let i = 0; i < n; i += 1) out.push(arcPiece(name, kind, a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n, r0, r1, y0, y1, extra));
  return out;
};

// Everything in the hall for a layout. `own` is a berth to leave out (a ship's own, for its flight).
export function clutterOf(plan, { own = null } = {}) {
  const out = [];
  const { wall, terrace } = plan;

  // Every other docked ship, as the box it stands in.
  for (const berth of plan.berths) {
    if (berth === own) continue;
    out.push(onRect(`ship ${berth.machine}:${berth.id}`, 'ship', rectOf(berth), berth.y - berth.foot.below, berth.y + berth.foot.top));
  }

  // Every berth's sign and the projection over it (a projection only while a session there is
  // waiting; taken as always there). A floor sign leans back on a plinth before the nose; a
  // terrace one hangs from the terrace's edge on brackets.
  for (const berth of plan.berths) {
    const sign = signOf(berth);
    if (sign.hung) {
      const [x, z] = at(berth.phi, sign.r);
      out.push(box(`sign ${berth.id}`, 'sign', x, (sign.low - 0.1 + berth.y) / 2, z, sign.w / 2 + 0.2, (berth.y - sign.low + 0.1) / 2, 0.45, berth.phi, { panel: true }));
    } else {
      out.push(box(`sign ${berth.id}`, 'sign', sign.foot.at[0], berth.y + 0.65, sign.foot.at[1], sign.foot.half[0] + 0.05, 0.65, sign.foot.half[1], berth.phi, { panel: true }));
    }
    const holo = holoOf(berth);
    out.push(box(`projection ${berth.id}`, 'projection', holo.x, holo.y, holo.z, HOLO.w / 2, HOLO.h / 2, 0.1, berth.phi, { panel: true }));
    // Its emitter and the beacon's post, on the floor before the nose (fleet.js hologram).
    const f = berth.foot;
    const mid = (f.minX + f.maxX) / 2;
    const c = Math.cos(berth.yaw);
    const s = Math.sin(berth.yaw);
    const local = (lx, lz) => [berth.x + lx * c + lz * s, berth.z - lx * s + lz * c];
    const nose = f.maxZ + (berth.nose - sign.r);
    const beacon = berth.tier ? local(mid - sign.w / 2 - 0.9, f.maxZ + 0.75) : local(mid + HOLO.w / 2 + 0.9, nose + 1.1);
    out.push(box(`beacon ${berth.id}`, 'beacon', beacon[0], berth.y + 2.35, beacon[1], 0.3, 2.35, 0.3, berth.phi));
    // The fine lines from the emitter to the panel's lower corners: a thin sheet under the panel.
    const foot = berth.tier ? local(mid + sign.w / 2 + 0.9, f.maxZ + 0.75) : local(mid, nose + 1.7);
    const low = berth.y + HOLO.y - HOLO.h / 2;
    out.push(box(`emitter ${berth.id}`, 'projection', (foot[0] + holo.x) / 2, (berth.y + low) / 2, (foot[1] + holo.z) / 2, HOLO.w / 2 + 0.3, (low - berth.y) / 2, Math.max(0.3, Math.hypot(foot[0] - holo.x, foot[1] - holo.z) / 2), berth.phi));
  }

  // Each machine's name board, hung from the roof, and its two cables.
  for (const wedge of plan.wedges) {
    const b = boardOf(plan, wedge);
    const half = (NAME_BOARD.w + 2 * NAME_BOARD.frame) / 2;
    out.push(box(`board ${wedge.machine}`, 'board', b.x, b.y, b.z, half, (NAME_BOARD.h + 2 * NAME_BOARD.frame) / 2, NAME_BOARD.deep / 2 + 0.08, b.turn, { hung: true, panel: true }));
    for (const side of [-1, 1]) {
      const along = side * NAME_BOARD.cable * NAME_BOARD.w;
      const cx = b.x + along * Math.cos(b.turn);
      const cz = b.z - along * Math.sin(b.turn);
      const y0 = b.y + NAME_BOARD.h / 2;
      out.push(box(`cable ${wedge.machine}`, 'cable', cx, (y0 + HIGH) / 2, cz, 0.06, (HIGH - y0) / 2, 0.06, b.turn, { hung: true }));
    }
  }

  // The podium: its dais and emitter column, and the stores ship turning over it (hidden while
  // the owner is aboard, but there for anyone on the deck).
  out.push(...disc('dais', 'podium', 0, CZ, 10.75, 0, 0.9));
  out.push(...disc('dais', 'podium', 0, CZ, 2.6, 0, 2));
  out.push(...disc('podium projection', 'podium', 0, CZ, PODIUM.reach, 2, PODIUM.top, { panel: true }));

  // The fleet board's ring over it, at the largest it grows to, and the rods from its top to the
  // roof, which come in toward the middle as it shrinks.
  const ring = ringOf();
  const R = ring.top * ring.most;
  for (const piece of arcs('fleet board', 'ring', 0, TAU, ring.r * ring.least * 0.8, R, ring.foot, ring.foot + ring.tall * ring.most, Math.PI / 12, { hung: true, panel: true })) out.push(piece);
  for (const a of ring.rods) {
    const r0 = ring.rod * ring.least;
    const r1 = ring.rod * ring.most;
    const y0 = ring.foot + ring.tall * ring.least;
    const [x, z] = at(a, (r0 + r1) / 2);
    out.push(box('fleet board rod', 'rod', x, (y0 + HIGH) / 2, z, 0.1, (HIGH - y0) / 2, (r1 - r0) / 2 + 0.1, a, { hung: true }));
  }

  // The glass wall from the terrace to the dome, broken by the mouth and the stores bridge; its
  // posts; the mouth's lit jambs.
  const lane = Math.asin(Math.min(1, (STREET + 1.6) / wall));
  const mouth = Math.asin(Math.min(0.95, (MOUTH.half + 1) / wall));
  for (const [a0, a1] of [[lane, Math.PI - mouth], [Math.PI + mouth, TAU - lane]]) {
    out.push(...arcs('glass', 'glass', a0, a1, wall - 0.15, wall + 0.15, RISE, HIGH, 0.05, { see: true }));
  }
  for (let i = 0; i < GLASS_RIBS; i += 1) {
    const a = ((i + 0.5) / GLASS_RIBS) * TAU;
    const inRun = (a > lane + 0.01 && a < Math.PI - mouth - 0.01) || (a > Math.PI + mouth + 0.01 && a < TAU - lane - 0.01);
    if (!inRun) continue;
    const [x, z] = at(a, wall - 0.12);
    out.push(box('post', 'post', x, (RISE + HIGH) / 2, z, 0.11, (HIGH - RISE) / 2, 0.17, a));
  }
  for (const a of [Math.PI - mouth, Math.PI + mouth]) {
    const [x, z] = at(a, wall - 0.3);
    out.push(box('mouth jamb', 'post', x, (RISE + HIGH) / 2, z, MOUTH_JAMB / 2, (HIGH - RISE) / 2, MOUTH_JAMB / 2, a));
  }

  // The terrace: its deck from its edge to the wall, the crew gallery under it, the rail along its
  // edge; cut by the stores lane. And each bay's grand ramp up to it, with its glass rails.
  const laneEdge = Math.asin(Math.min(1, (STREET + 0.6) / (terrace.r0 - 0.5)));
  out.push(...arcs('terrace rail', 'terrace', laneEdge, TAU - laneEdge, terrace.r0 - 0.5, terrace.r0 + 0.5, 0, RISE + 1.2, 0.04));
  out.push(...arcs('terrace', 'terrace', laneEdge, TAU - laneEdge, terrace.r0 + 0.5, wall, 0, RISE + 0.1, 0.04));
  for (const ramp of plan.ramps) {
    const mid = (ramp.from + ramp.to) / 2;
    const [x, z] = at(ramp.phi, mid);
    out.push(box(`ramp ${ramp.machine}`, 'ramp', x, (RISE + 1.2) / 2, z, ramp.half + 0.95, (RISE + 1.2) / 2, (ramp.to - ramp.from) / 2, ramp.phi));
  }

  // The stores lane through the terrace and the bridge out to the doors: its walls, the bridge's
  // glazed sides and roof, the doorway's frame and leaves, the chart over it.
  const g = galleryOf(plan);
  const z0 = CZ + Math.sqrt(Math.max(0, (g.r0 + BAY.d) ** 2 - STREET * STREET));
  const z1 = CZ + Math.sqrt(Math.max(0, wall * wall - STREET * STREET));
  for (const side of [-1, 1]) {
    out.push(box('lane wall', 'lane', side * (STREET + 0.3), RISE / 2, (z0 + z1) / 2, 0.3, RISE / 2, Math.max(0.1, (z1 - z0) / 2), 0));
    const from = CZ + Math.sqrt(Math.max(0, wall * wall - (STREET + 1.6) ** 2)) - 1;
    out.push(box('bridge side', 'lane', side * (STREET + 1.6), (DOOR.h + 1.2) / 2, (from + NEAR) / 2, 0.25, (DOOR.h + 1.2) / 2, Math.max(0.1, (NEAR - from) / 2), 0, { see: true }));
    out.push(box('door jamb', 'lane', side * 14.6, 12.2, NEAR + 0.5, 0.9, 12.2, 1.1, 0));
  }
  {
    const from = CZ + Math.sqrt(Math.max(0, wall * wall - (STREET + 1.6) ** 2)) - 1;
    out.push(box('bridge roof', 'lane', 0, DOOR.h + 1.4, (from + NEAR) / 2, STREET + 1.8, 0.4, Math.max(0.1, (NEAR - from) / 2), 0, { see: true }));
  }
  out.push(box('chart', 'chart', 0, 34, NEAR - 0.5, 17.4, 7.4, 0.3, 0, { panel: true }));
  out.push(box('stores', 'lane', 0, (DOOR.h + 20.5) / 2, NEAR + 0.4 + 2, 21, (DOOR.h + 20.5) / 2, 2, 0));

  // The station's docking arms, where they reach inside the glass.
  for (const { root, tip } of DOCK_ARMS) {
    const length = Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]);
    for (let d = 0; d < length; d += 3) {
      const k = d / length;
      const p = [root[0] + (tip[0] - root[0]) * k, root[1] + (tip[1] - root[1]) * k, root[2] + (tip[2] - root[2]) * k];
      if (radius(p[0], p[2]) - ARM.square > wall + 1) break;
      out.push(box('docking arm', 'station', p[0], p[1], p[2], ARM.square / 2 + 0.5, ARM.square / 2 + 0.5, ARM.square / 2 + 0.5, Math.atan2(tip[0] - root[0], tip[2] - root[2])));
    }
  }
  return out;
}

// ---- boxes against boxes and lines ----

// A box with its axes: { c: [x, y, z], u: [[...], [...], [...]], e: [w, h, d] }.
export function solidOf(item) {
  const c = Math.cos(item.turn ?? 0);
  const s = Math.sin(item.turn ?? 0);
  return { c: item.at, u: [[c, 0, -s], [0, 1, 0], [s, 0, c]], e: item.half, item };
}

// The world-space box round a solid, for a quick first test.
export function boundsOf(solid) {
  const lo = [0, 0, 0];
  const hi = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    const reach = Math.abs(solid.u[0][k]) * solid.e[0] + Math.abs(solid.u[1][k]) * solid.e[1] + Math.abs(solid.u[2][k]) * solid.e[2];
    lo[k] = solid.c[k] - reach;
    hi[k] = solid.c[k] + reach;
  }
  return { lo, hi };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Whether two solids come within `margin` metres of each other (separating axes).
export function touches(a, b, margin = 0) {
  const d = [b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]];
  const axes = [...a.u, ...b.u];
  for (const p of a.u) for (const q of b.u) {
    const n = cross(p, q);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l > 1e-6) axes.push([n[0] / l, n[1] / l, n[2] / l]);
  }
  for (const n of axes) {
    const ra = a.e[0] * Math.abs(dot(a.u[0], n)) + a.e[1] * Math.abs(dot(a.u[1], n)) + a.e[2] * Math.abs(dot(a.u[2], n));
    const rb = b.e[0] * Math.abs(dot(b.u[0], n)) + b.e[1] * Math.abs(dot(b.u[1], n)) + b.e[2] * Math.abs(dot(b.u[2], n));
    if (Math.abs(dot(d, n)) > ra + rb + margin) return false;
  }
  return true;
}

// Whether the straight line from `p` to `q` passes through a solid (grown by `grow`).
export function crosses(solid, p, q, grow = 0) {
  let t0 = 0;
  let t1 = 1;
  const o = [p[0] - solid.c[0], p[1] - solid.c[1], p[2] - solid.c[2]];
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  for (let k = 0; k < 3; k += 1) {
    const s = dot(o, solid.u[k]);
    const w = dot(v, solid.u[k]);
    const e = solid.e[k] + grow;
    if (Math.abs(w) < 1e-12) {
      if (Math.abs(s) > e) return false;
      continue;
    }
    let a = (-e - s) / w;
    let b = (e - s) / w;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

// A set of solids with their bounds, for testing many shapes against.
export function fieldOf(items) {
  return items.map((item) => {
    const solid = solidOf(item);
    return { solid, bounds: boundsOf(solid) };
  });
}
// Every solid of a field a shape (a solid) comes within `margin` of.
export function hitsIn(field, shape, margin = 0, keep = () => true) {
  const b = boundsOf(shape);
  const found = [];
  for (const entry of field) {
    const o = entry.bounds;
    if (o.lo[0] > b.hi[0] + margin || o.hi[0] < b.lo[0] - margin || o.lo[1] > b.hi[1] + margin || o.hi[1] < b.lo[1] - margin || o.lo[2] > b.hi[2] + margin || o.hi[2] < b.lo[2] - margin) continue;
    if (!keep(entry.solid.item)) continue;
    if (touches(shape, entry.solid, margin)) found.push(entry.solid.item);
  }
  return found;
}
// Every solid of a field the line from p to q passes through.
export function linesIn(field, p, q, keep = () => true) {
  const lo = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2])];
  const hi = [Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.max(p[2], q[2])];
  const found = [];
  for (const entry of field) {
    const o = entry.bounds;
    if (o.lo[0] > hi[0] || o.hi[0] < lo[0] || o.lo[1] > hi[1] || o.hi[1] < lo[1] || o.lo[2] > hi[2] || o.hi[2] < lo[2]) continue;
    if (!keep(entry.solid.item)) continue;
    if (crosses(entry.solid, p, q)) found.push(entry.solid.item);
  }
  return found;
}
