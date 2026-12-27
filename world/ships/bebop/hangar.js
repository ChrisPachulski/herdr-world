// The Bebop's hangar, as the series drew it (frames 15, 16, 19, 20, 21, 22, 39, 40): the head's own
// barrel vault behind the roll-up gate, olive-khaki plating on heavy ribs about every metre, a grey
// plate floor with big pipes along the wall feet, the bridge's underside low over the forward end and
// the bridge's housing standing in the crown above it; the bank of fourteen round lamps on its frame
// overhead; Spike's pink-crimson Swordfish II nose to the gate on its tall gear and chocks, its
// spearhead nose, round pod, long grey cannon and wings crossed over the cockpit; Jet's grey-white Hammerhead
// beside it under the catwalk, its amber dome, pink panels and claw arm folded along its flank; Faye's
// Redtail behind the Swordfish. On the starboard wall the grey workbench with the ship's dog lying on it and the
// rusty drum beside it, and aft of them the ladder corner: a steel ladder up the curved wall to a
// hatch, the strapped crate, the mesh cage and the hanging lamp. On the port side the lockers aft, the
// stair up to the catwalk, the catwalk on its brackets along the wall with its grey pipe rails, and
// the landing across to the bridge's port door. In the end wall the pathway's round door and the
// airlock's porthole door with its rungs; behind it the airlock and its outer hatch, round, riveted
// and grey, in a red bulkhead with a hazard rim.
//
// This file builds the hangar, the catwalk and the airlock (plan.js AREAS.hangar), the inside face
// of the gate (its slats, which roll up into a housing over the opening as the gate on the hull rolls
// up, `doors`), and the hangar's side of the doorways off it. Its controls open the gate, seat the
// owner in Spike's cockpit (the canopy lifts while they sit in it), fire the Hammerhead's claw and
// scratch the dog. `cockpit` hangs the gate's inner lip, the opening's dark backing and two pools of the
// hangar's light on the flight deck round the hull while boarding.
//
// Everything in the room is in the room's coordinates (plan.js): the hangar's floor at y = 0, the
// middle of the gate's sill at the origin, +z out of the gate, port toward +x. `cockpit` alone works
// in the hull's.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, HANGAR, BRIDGE, SWORDFISH_SEAT, GATE, FACE_Z, DECK } from './plan.js';
import {
  bin, quad, block, cube, rod, pipe, mesh, meshes, hitBox, plate, wall, ring, rail, stair, lamp, fill, painted,
  spokes, wallPlate, gate as gateFills, surfaces, unit, hash, grime, gauge, toggles, COLOURS, LAMPS, FACE,
} from './kit.js';
import { wear, occlude, reflect } from '../../../storyboard/shipkit.js';

// The bebop's metal worn as the Falcon's rooms are (storyboard/wear): every mesh of the zone drawn
// in a material `how` names (material to options) takes a worn copy of it, so the materials the
// rooms share stay as they are elsewhere. Nothing is done where there is no page (Node, the tests).
// A material's `rough` and `metal` set its copy's roughness and metalness (the decks take the
// lamps' gloss), and `warm` multiplies its copy's colour.
const BEBOP_WEAR = { ship: 'bebop', room: 'room', ahead: 0, tint: '#FFE0BC', dirt: '#4A2C16', scale: 2, grime: 0.8, chips: 0.025, relief: 0.45, bare: '#9A948C', contrast: 1.4, mirror: 0.3, fill: 0.5 };
// The photographed sets the hangar's surfaces take, each over its own colour.
const PAINTED = { set: 'painted', setScale: 1.3, setStrength: [0.06, 0.7, 0.3] };
// The craft and the gate are kept paint: the same grain, but no patches of bare gloss in it.
const SPRAYED = { set: 'painted', setScale: 1.3, setStrength: [0.04, 0.35, 0.15] };
const PLATED = { set: 'steel', setScale: 1.8, setStrength: [0.6, 1.5, 0.9] };
const BRUSHED = { set: 'metal', setScale: 0.45, setStrength: [1.3, 2, 1.2] };
const CHEQUER = { set: 'plate', setScale: 1.3, setStrength: [0.7, 0.9, 0.5] };
const RUBBER = { set: 'rubber', setScale: 0.6, setStrength: [0.7, 1, 0.8] };
const FUR = { set: 'carpet', setScale: 0.22, setStrength: [0.5, 1.4, 0.5] };
// Returns each material's worn copy.
function wearZone(zone, how) {
  if (typeof globalThis.document?.createElementNS !== 'function') return;
  const made = new Map();
  zone.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !how.has(o.material)) return;
    if (!made.has(o.material)) {
      const { rough, metal, warm, ...with_ } = how.get(o.material);
      const copy = o.material.clone();
      if (rough !== undefined) copy.roughness = rough;
      if (metal !== undefined) copy.metalness = metal;
      if (warm) copy.color.multiply(new THREE.Color(warm));
      made.set(o.material, wear(copy, { ...BEBOP_WEAR, ...with_ }));
    }
    o.material = made.get(o.material);
  });
  return made;
}

export const AREAS = PLAN_AREAS.hangar;
export const DOORWAYS = PLAN_DOORWAYS.hangar;

const TAU = Math.PI * 2;
const PI = Math.PI;

///////////////
// Measures
///////////////

const H = LAYOUT.hangar;                    // the vault: its feet at x -7.4 and 7.4, its ends at z 0 and -20, its crown at 8.1
const U = LAYOUT.under;                     // the bridge's underside over the forward end
const OPEN = LAYOUT.gate;                   // the gate's opening from inside: half width, height
const SF = LAYOUT.swordfish;                // Spike's Swordfish II
const HH = LAYOUT.hammerhead;               // Jet's Hammerhead
const RT = LAYOUT.redtail;                  // Faye's Redtail
const BANK = LAYOUT.bank;                   // the overhead bank of round lamps
const LAMPS_AT = LAYOUT.hangarLamps;        // two under the bank, the hanging lamp in the ladder corner
const BENCH = LAYOUT.bench;                 // the workbench, the dog on it
const DRUM = LAYOUT.drums;                  // the rusty drum forward of it
const LADDER = LAYOUT.ladder;               // the ladder up the starboard wall
const CRATE = LAYOUT.crate;                 // the strapped crate
const CAGE = LAYOUT.cage;                   // the mesh cage
const LOCKERS = LAYOUT.lockers;             // the lockers on the port wall aft
const S = LAYOUT.stair;                     // the stair up to the catwalk
const CW = LAYOUT.catwalk;                  // the catwalk
const LD = LAYOUT.landing;                  // the landing to the bridge's port door
const AD = LAYOUT.airlockDoor;              // the airlock's porthole door in the end wall
const AL = LAYOUT.airlock;                  // the airlock and its outer hatch
const ROUND = LAYOUT.round;                 // every round doorway's radius and middle
const BR = LAYOUT.bridge;                   // the bridge's walls, whose housing stands in the crown
const BD = LAYOUT.bridgeDoor;               // its port door, off the landing
// The pathway's round door in the end wall, and the dog on the bench, his nose aft and toward the aisle.
const PATH = DOORWAYS.find((d) => d.id === 'pathway-fore').at;
const SLATS = GATE.slats;                   // the gate's slats, as the hull has them
const SLAT = OPEN.high / SLATS;             // one slat's height
const ROLL = OPEN.high;                     // the underside of the housing the slats roll up into
const SKIN = 0.012;                         // the bridge's housing stands this far outside the bridge's own walls
const ARM = 3.37;                           // how far along the claw arm the claw sits
const REST = PI + 0.25;                     // the arm's turn at rest: folded aft along the starboard flank
const AIM = TAU - 1.0;                      // its turn to fire: out over the aisle and forward
const SHOT = 2.6;                           // how far the claw flies out on its chain
const LINK = 0.07;                          // one link of the chain
const LINKS = Math.ceil(SHOT / LINK) + 2;
const DOG = { at: BENCH.ein, turn: PI - 0.35 };
const LIFT = 1.0;                           // radians the Swordfish's canopy lifts

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (p) => p * p * (3 - 2 * p);
const span = (p, a, b) => smooth(clamp((p - a) / (b - a)));
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

///////////////
// The vault's section
///////////////

// The head's arch grown by GROW: a superellipse of power H.power, H.x[1] either side at the floor and
// H.rise to its crown, in 18 facets a side spaced evenly round it (so the crown is as round as the
// feet). LINE runs from the starboard foot over the crown to the port foot, each point [x, y].
const HALF = H.x[1];
const RISE = H.rise;
const STEPS = 18;
const ARC = Array.from({ length: STEPS + 1 }, (_, k) => {
  const t = (k / STEPS) * (PI / 2);
  return [HALF * Math.max(0, Math.cos(t)) ** (2 / H.power), RISE * Math.sin(t) ** (2 / H.power)];
});
const LINE = [...ARC.map(([x, y]) => [-x, y]), ...ARC.slice(0, -1).reverse()];
const ALONG = LINE.reduce((s, p, i) => [...s, i ? s[i - 1] + Math.hypot(p[0] - LINE[i - 1][0], p[1] - LINE[i - 1][1]) : 0], []);

// The skin's half width at height y, as drawn (between the facets' corners).
function wallX(y) {
  for (let k = 0; k < STEPS; k += 1) {
    const [a, b] = [ARC[k], ARC[k + 1]];
    if (y <= b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  }
  return 0;
}
// The skin's height over x, as drawn.
function roofY(x) {
  const ax = Math.abs(x);
  for (let k = STEPS; k > 0; k -= 1) {
    const [a, b] = [ARC[k], ARC[k - 1]];
    if (ax <= b[0]) return a[1] + ((b[1] - a[1]) * (ax - a[0])) / (b[0] - a[0]);
  }
  return 0;
}
// The facet whose both corners lie inside the bridge's housing in the crown: the skin and the ribs
// there are left out over the housing, which stands in their place.
const overBridge = (i) => Math.abs(LINE[i][0]) <= BR.side + 0.02 && Math.abs(LINE[i + 1][0]) <= BR.side + 0.02;
const RIB_COUNT = Math.round((H.fore - H.aft - 0.3) / H.ribs) + 1;
const RIBS = Array.from({ length: RIB_COUNT }, (_, k) => H.fore - 0.15 - ((H.fore - H.aft - 0.3) * k) / (RIB_COUNT - 1));

///////////////
// Shapes
///////////////

// One triangle, turned to face `n`.
function tri(into, a, b, c, n) {
  const order = dot(cross(sub(b, a), sub(c, a)), n) >= 0 ? [a, b, c] : [a, c, b];
  for (const p of order) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
  }
}

// How many faces go round a turned part of this radius: `sides` or more.
const sidesOf = (r, sides) => Math.max(sides, r >= 0.3 ? 40 : r >= 0.15 ? 28 : r >= 0.06 ? 20 : r >= 0.025 ? 14 : r >= 0.012 ? 10 : sides);

// A round disc of `sides` or more about c, facing along `axis`: a lid, a wheel's face, a lens.
function disc(into, c, axis, r, sides = 12) {
  const n = unit(axis);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(side, n);
  const count = sidesOf(r, sides);
  const at = (t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  for (let k = 0; k < count; k += 1) tri(into, c, at((k / count) * TAU), at(((k + 1) / count) * TAU), n);
}

// A part turned on a lathe: `profile` a run of [along, radius] from `a` along `axis`, its outside
// facing off that line's left. Neighbouring faces that turn less than `crease` share their normals,
// the longer face counting for more, so a rim rolls the light and a flat stays flat.
function turned(into, a, axis, profile, sides, crease = 1) {
  const along = unit(axis);
  const side = unit(Math.abs(along[1]) > 0.9 ? cross(along, [1, 0, 0]) : cross(along, [0, 1, 0]));
  const up = cross(side, along);
  const faces = profile.slice(1).map(([h1, r1], i) => {
    const [h0, r0] = profile[i];
    const long = Math.hypot(h1 - h0, r1 - r0) || 1;
    return { n: [(h1 - h0) / long, -(r1 - r0) / long], long };
  });
  const shared = (i, j) => {
    const [own, other] = [faces[i], faces[j]];
    if (!other || own.n[0] * other.n[0] + own.n[1] * other.n[1] < Math.cos(crease)) return own.n;
    const sum = [0, 1].map((d) => own.n[d] * own.long + other.n[d] * other.long);
    const long = Math.hypot(...sum) || 1;
    return sum.map((v) => v / long);
  };
  for (let k = 0; k < sides; k += 1) {
    const ways = [k, k + 1].map((i) => [0, 1, 2].map((d) => Math.cos((i / sides) * TAU) * side[d] + Math.sin((i / sides) * TAU) * up[d]));
    const point = ([h, r], way) => [0, 1, 2].map((d) => a[d] + along[d] * h + way[d] * r);
    const tilt = ([out, on], way) => [0, 1, 2].map((d) => way[d] * out + along[d] * on);
    faces.forEach(({ n }, i) => {
      const [from, to] = [profile[i], profile[i + 1]];
      const [n0, n1] = [shared(i, i - 1), shared(i, i + 1)];
      const corners = [[from, 0, n0], [to, 0, n1], [to, 1, n1], [from, 1, n0]].filter(([p], c) => p[1] > 1e-4 || c < 2);
      const facing = tilt(n, unit(add(ways[0], ways[1])));
      const [ps, ns] = [corners.map(([p, w]) => point(p, ways[w])), corners.map(([, w, m]) => tilt(m, ways[w]))];
      if (corners.length === 4) quad(into, ps, facing, undefined, ns);
      else {
        const order = dot(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0])), facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const c of order) {
          into.position.push(...ps[c]);
          into.normal.push(...ns[c]);
          into.uv.push(0, 0);
        }
      }
    });
  }
}

// A drum from a to b: its side, both its ends, and the rims between them rolled over by `ease`.
function drum(into, a, b, r, sides = 12, ease = Math.min(0.014, r * 0.16)) {
  const long = Math.hypot(...sub(b, a));
  const e = Math.min(ease, long * 0.3);
  const near = r >= 0.15 ? [[0, r - e], [e * 0.29, r - e * 0.29], [e, r]] : [[0, r - e], [e, r]];
  const far = near.map(([h, radius]) => [long - h, radius]).reverse();
  turned(into, a, sub(b, a), [[0, 0], ...near, ...far, [long, 0]], sidesOf(r, sides));
}

// A cone's side from a ring of radius ra about a to one of rb about b, shaded round; `both` adds
// its inside: a lamp's shade, a nozzle's bell.
function frustum(into, a, b, ra, rb, least = 12, both = false) {
  const sides = sidesOf(Math.max(ra, rb), least);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const slope = (ra - rb) / Math.hypot(...sub(b, a));
  for (let k = 0; k < sides; k += 1) {
    const d = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((j) => Math.cos(t) * side[j] + Math.sin(t) * up[j]);
    });
    const n = d.map((v) => unit(add(v, mul(axis, slope))));
    const corners = [add(a, mul(d[0], ra)), add(b, mul(d[0], rb)), add(b, mul(d[1], rb)), add(a, mul(d[1], ra))];
    quad(into, corners, unit(add(n[0], n[1])), undefined, [n[0], n[0], n[1], n[1]]);
    if (both) {
      const m = n.map((v) => mul(v, -1));
      quad(into, corners, unit(add(m[0], m[1])), undefined, [m[0], m[0], m[1], m[1]]);
    }
  }
}

// The inside of a round tube from a to b, radius r, shaded round and facing in: a hatch's collar.
function bore(into, a, b, r, least = 16) {
  const sides = sidesOf(r, least);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const d = [k, k + 1].map((i) => [0, 1, 2].map((j) => Math.cos((i / sides) * TAU) * side[j] + Math.sin((i / sides) * TAU) * up[j]));
    const n = d.map((v) => mul(v, -1));
    quad(into, [add(a, mul(d[0], r)), add(b, mul(d[0], r)), add(b, mul(d[1], r)), add(a, mul(d[1], r))], unit(add(n[0], n[1])), undefined, [n[0], n[0], n[1], n[1]]);
  }
}

// The rings of a loft, more of them: a monotone curve along z through each of their measures, and at
// an end that `caps` closes, the rim drawn in over its last few centimetres. Rings that do not run
// one way along z are handed back as they are. `rolled` says which ends were drawn in.
function faired(given, caps) {
  const run = given.slice(1).map((r, i) => r.z - given[i].z);
  if (given.length > 9 || run.some((d) => d * run[0] <= 0)) return { rings: given, rolled: [false, false] };
  const names = ['x', 'y', 'w', 'h', 'p'];
  const value = (r, name) => r[name] ?? (name === 'p' ? 2 : 0);
  const last = given.length - 1;
  const slopes = Object.fromEntries(names.map((name) => {
    const d = run.map((dz, i) => (value(given[i + 1], name) - value(given[i], name)) / dz);
    // At a ring the curve's slope is the harmonic mean of the slopes either side, or nought where they turn.
    return [name, given.map((_, i) => (i === 0 ? d[0] : i === last ? d[last - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))];
  }));
  const at = (i, t) => {
    const made = { z: given[i].z + run[i] * t };
    for (const name of names) {
      const [a, b, ma, mb] = [value(given[i], name), value(given[i + 1], name), slopes[name][i] * run[i], slopes[name][i + 1] * run[i]];
      made[name] = a * (2 * t ** 3 - 3 * t ** 2 + 1) + ma * (t ** 3 - 2 * t ** 2 + t) + b * (3 * t ** 2 - 2 * t ** 3) + mb * (t ** 3 - t ** 2);
    }
    return made;
  };
  const rings = [];
  run.forEach((dz, i) => {
    const n = Math.min(3, Math.max(1, Math.round(Math.abs(dz) / 0.2)));
    for (let k = 0; k < n; k += 1) rings.push(at(i, k / n));
  });
  rings.push({ ...given[last] });
  const rolled = [false, false];
  const roll = (end, i, near) => {
    const e = Math.min(0.07, 0.3 * Math.min(end.w, end.h), 0.6 * Math.abs(near.z - end.z));
    if (!caps[i] || Math.min(end.w, end.h) < 0.05 || e < 0.004) return [end];
    rolled[i] = true;
    const way = Math.sign(near.z - end.z);
    const t = e / Math.abs(near.z - end.z);
    const drawn = (deep, into_) => ({ ...end, z: end.z + way * deep, w: end.w + (near.w - end.w) * t * (deep / e) - into_, h: end.h + (near.h - end.h) * t * (deep / e) - into_ });
    return [drawn(0, e), drawn(e * 0.13, e * 0.5), drawn(e * 0.5, e * 0.13), drawn(e, 0)];
  };
  const [head, tail] = [roll(rings[0], 0, rings[1]), roll(rings.at(-1), 1, rings.at(-2))];
  return { rings: [...head, ...rings.slice(1, -1), ...tail.reverse()], rolled };
}

// A body lofted through `rings` in order along it, each { x, y, z, w, h, p }: a superellipse of half
// width w and half height h about [x, y] at z, p its squareness (2 round, 4 and up boxy, under 2 a
// diamond). `arc` [a0, a1] in radians keeps only that part of each ring, for a shell open below (a
// canopy, a panel over a body). Normals come from the grid, so the body shades round; its ends are
// closed while `caps` says.
// The rings given are run through by a smooth curve (`curved`) that never swells past them, and a
// capped end is rolled over at its rim, so a hull has neither facets nor a sawn-off end.
function loft(into, given, { sides: least = 24, arc = null, caps = [true, true], curved = true } = {}) {
  const closed = !arc;
  const sides = Math.max(least, Math.max(...given.map((r) => Math.max(r.w, r.h))) > 0.4 ? 36 : 24);
  const { rings, rolled } = curved ? faired(given, closed ? caps : [false, false]) : { rings: given, rolled: [false, false] };
  const [a0, a1] = arc ?? [0, TAU];
  const around = closed ? sides : sides + 1;
  const grid = rings.map((r) => Array.from({ length: around }, (_, k) => {
    const t = a0 + ((a1 - a0) * k) / sides;
    const [c, s, e] = [Math.cos(t), Math.sin(t), 2 / (r.p ?? 2)];
    return [(r.x ?? 0) + r.w * Math.sign(c) * Math.abs(c) ** e, r.y + r.h * Math.sign(s) * Math.abs(s) ** e, r.z];
  }));
  const centre = (i) => [rings[i].x ?? 0, rings[i].y, rings[i].z];
  const normals = grid.map((ring_, i) => ring_.map((point, k) => {
    const prev = closed ? ring_[(k - 1 + around) % around] : ring_[Math.max(0, k - 1)];
    const next = closed ? ring_[(k + 1) % around] : ring_[Math.min(around - 1, k + 1)];
    const back = grid[Math.max(0, i - 1)][k];
    const fore = grid[Math.min(grid.length - 1, i + 1)][k];
    const n = unit(cross(sub(next, prev), sub(fore, back)));
    return dot(n, sub(point, centre(i))) < 0 ? mul(n, -1) : n;
  }));
  if (rolled[0]) normals[0] = normals[0].map(() => [0, 0, Math.sign(rings[0].z - rings[1].z)]);
  if (rolled[1]) normals[grid.length - 1] = normals[grid.length - 1].map(() => [0, 0, Math.sign(rings.at(-1).z - rings.at(-2).z)]);
  for (let i = 0; i < grid.length - 1; i += 1) {
    for (let k = 0; k < (closed ? around : around - 1); k += 1) {
      const k1 = (k + 1) % around;
      const ns = [normals[i][k], normals[i][k1], normals[i + 1][k1], normals[i + 1][k]];
      quad(into, [grid[i][k], grid[i][k1], grid[i + 1][k1], grid[i + 1][k]], unit(ns.reduce(add, [0, 0, 0])), undefined, ns);
    }
  }
  if (!closed) return;
  for (const [i, j, on] of [[0, 1, caps[0]], [grid.length - 1, grid.length - 2, caps[1]]]) {
    if (!on) continue;
    const n = [0, 0, Math.sign(rings[i].z - rings[j].z) || 1];
    for (let k = 0; k < around; k += 1) tri(into, centre(i), grid[i][k], grid[i][(k + 1) % around], n);
  }
}

// A ball lofted along z: `rings` rings round c, r across, `long` along z.
function ball(into, c, r, { long = r, sides = 24, rings = 16 } = {}) {
  loft(into, Array.from({ length: rings + 1 }, (_, i) => {
    const t = (i / rings) * PI;
    const w = Math.max(0.004, Math.sin(t) * r);
    return { x: c[0], y: c[1], z: c[2] + Math.cos(t) * long, w, h: w * (r ? 1 : 0) };
  }), { sides });
}

// A tapered slab between a root edge and a tip edge (each a leading and a trailing point), `thick`
// at the root and `thin` at the tip, its faces either side of the plane they span: a wing, a fin.
// Its edges are rolled over from each face, but the edges `omit` leaves open (0 the root, 1 the
// trailing edge, 2 the tip, 3 the leading edge), where the next slab carries on.
function slab(into, [rl, rt], [tl, tt], thick, thin, omit = []) {
  const n = unit(cross(sub(tl, rl), sub(rt, rl)));
  const outline = [rl, rt, tt, tl];
  const deep = [thick, thick, thin, thin];
  const middle = mul(outline.reduce(add, [0, 0, 0]), 1 / 4);
  const long = outline.map((p, i) => Math.hypot(...sub(outline[(i + 1) % 4], p)));
  const ease = outline.map((_, i) => (omit.includes(i) ? 0 : Math.min(0.07, Math.max(thick, thin) * 0.45)));
  // Each corner of a face, drawn in from the rolled edges either side of it.
  const inner = outline.map((p, i) => {
    const [j, k] = [(i + 1) % 4, (i + 3) % 4];
    return add(p, add(mul(unit(sub(outline[j], p)), Math.min(ease[k], long[i] * 0.3)), mul(unit(sub(outline[k], p)), Math.min(ease[i], long[k] * 0.3))));
  });
  const half = (p, t, s, k) => add(p, mul(n, (s * t * k) / 2));
  for (const s of [-1, 1]) quad(into, inner.map((p, i) => half(p, deep[i], s, 1)), mul(n, s));
  for (let i = 0; i < 4; i += 1) {
    if (omit.includes(i)) continue;
    const j = (i + 1) % 4;
    const out = unit(sub(mul(add(outline[i], outline[j]), 0.5), middle));
    const edge = unit(sub(outline[j], outline[i]));
    const across = unit(cross(edge, n));
    const away = dot(across, out) >= 0 ? across : mul(across, -1);
    for (const s of [-1, 1]) {
      const lean = unit(add(mul(n, s * 0.8), mul(away, 0.6)));
      const [mi, mj] = [i, j].map((c) => mul(add(mul(inner[c], 0.35), mul(outline[c], 0.65)), 1));
      quad(into, [half(inner[i], deep[i], s, 1), half(inner[j], deep[j], s, 1), half(mj, deep[j], s, 0.8), half(mi, deep[i], s, 0.8)], lean, undefined, [mul(n, s), mul(n, s), lean, lean]);
      const tip = unit(add(mul(n, s * 0.25), away));
      quad(into, [half(mi, deep[i], s, 0.8), half(mj, deep[j], s, 0.8), half(outline[j], deep[j], s, 0.35), half(outline[i], deep[i], s, 0.35)], lean, undefined, [lean, lean, tip, tip]);
    }
    quad(into, [half(outline[i], deep[i], 1, 0.35), half(outline[j], deep[j], 1, 0.35), half(outline[j], deep[j], -1, 0.35), half(outline[i], deep[i], -1, 0.35)], away, undefined, [unit(add(mul(n, 0.25), away)), unit(add(mul(n, 0.25), away)), unit(add(mul(n, -0.25), away)), unit(add(mul(n, -0.25), away))]);
  }
}

// A flat strip on the floor (or a deck) from a to b ([x, z] each) at height y, `w` wide: hazard
// paint, its stripes kept square however long the strip.
function band(into, a, b, y, w) {
  const along = [b[0] - a[0], 0, b[1] - a[1]];
  const long = Math.hypot(along[0], along[2]);
  const side = mul(unit(cross([0, 1, 0], along)), w / 2);
  const p = (q, s) => [q[0] + side[0] * s, y, q[1] + side[2] * s];
  quad(into, [p(a, -1), p(b, -1), p(b, 1), p(a, 1)], [0, 1, 0], [[0, 0], [long / (w * 8), 0], [long / (w * 8), 1], [0, 1]]);
}

// Any baked three.js geometry put into a heap, placed at `at`, turned by the Euler angles `turn` and
// stretched by `scale` (all positive): a dog's rounded body, a cone.
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale));
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.applyMatrix4(m);
  const { position: p, normal: n, uv } = flat.attributes;
  for (let i = 0; i < p.count; i += 1) {
    into.position.push(p.getX(i), p.getY(i), p.getZ(i));
    into.normal.push(n.getX(i), n.getY(i), n.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}
const ovoid = (into, c, r, turn, [w, h]) => {
  const [around, over] = Math.max(...r) >= 0.5 ? [40, 26] : Math.max(...r) >= 0.12 ? [20, 13] : Math.max(...r) >= 0.05 ? [14, 9] : [10, 6];
  put(into, new THREE.SphereGeometry(1, Math.max(w, around), Math.max(h, over)), c, turn, r);
};

// A flat face in a plane across z (or across x, `across` 'x') at `at`, facing `facing` along it: the
// `outline` [[a, y], ...] with `holes` cut out, `a` the x (or the z) along it. Its uv is in metres
// of the vault's plating (TILE), so the face wall and the end wall wear the same panels as the vault.
const TILE = [1.8, 1.0];
function face(into, { across = 'z', at, facing, outline, holes = [], uv = (a, y) => [y / TILE[0], a / TILE[1]] }) {
  const shape = new THREE.Shape(outline.map(([a, y]) => new THREE.Vector2(a, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, y]) => new THREE.Vector2(a, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const point = (k) => (across === 'z' ? [p.getX(k), p.getY(k), at] : [at, p.getY(k), p.getX(k)]);
  const n = across === 'z' ? [0, 0, facing] : [facing, 0, 0];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    const ps = corners.map(point);
    const order = dot(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0])), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...ps[k]);
      into.normal.push(...n);
      into.uv.push(...uv(p.getX(corners[k]), p.getY(corners[k])));
    }
  }
  geometry.dispose();
}

// The points round a circle of radius r about [a, c] from angle t0 to t1, `n` pieces.
const round = (a, c, r, t0, t1, n) => Array.from({ length: n + 1 }, (_, k) => {
  const t = t0 + ((t1 - t0) * k) / n;
  return [a + Math.cos(t) * r, c + Math.sin(t) * r];
});
// The notch a round doorway of radius r about [a, c] cuts in the foot of a wall, from its floor on
// the -a side over the top to its floor on the +a side.
function notch(a, c, r, n = 40) {
  const t = Math.asin(clamp(-c / r, -1, 1));
  return round(a, c, r, PI - t, t, n);
}

// An I-beam from a to b, `deep` and its flanges `wide`.
function ibeam(into, a, b, deep, wide) {
  const along = unit(sub(b, a));
  const side = unit(cross([0, 1, 0], along));
  const up = cross(along, side);
  const long = Math.hypot(...sub(b, a)) / 2;
  const mid = mul(add(a, b), 0.5);
  block(into, mid, [along, up, side], [long, deep / 2 - 0.02, 0.012]);
  for (const s of [-1, 1]) block(into, add(mid, mul(up, s * (deep / 2 - 0.01))), [along, up, side], [long, 0.012, wide / 2]);
}

///////////////
// Words and pictures, drawn once on one canvas
///////////////

// Every stencil, the gate's control face, the lockers' doors, the Swordfish's panel, the hatch's
// rim and the stains on the deck share one canvas, so the hangar draws them all in one call. Each
// cell is [x, y, w, h] in pixels of the 1024 square.
const SHEET = 1024;
const CELLS = {
  gateFace: [0, 0, 176, 256],
  swordPanel: [176, 0, 640, 160],
  bridge: [816, 0, 208, 80],
  airlock: [816, 80, 208, 80],
  caution: [176, 160, 280, 96],
  keep: [456, 160, 288, 96],
  oil: [0, 256, 256, 256],
  tyre: [256, 256, 256, 256],
  locker: [512, 256, 128, 256],
  crate: [640, 256, 384, 128],
  hh: [640, 384, 128, 128],
  gauges: [768, 384, 256, 128],
  outer: [0, 512, 512, 128],
  serial: [512, 512, 512, 128],
  contact: [0, 640, 256, 256],
};

// Words stencilled in the middle of a cell, as large as fit.
function stencil(pen, w, h, words, ink, size = 0.6, weight = 800) {
  text(pen, words, w / 2, h / 2, { font: fitFont(pen, words, w * 0.86, Math.round(h * size), FACE, weight, 3), color: ink, align: 'center', base: 'middle', track: '3px' });
}

function sheet(pen) {
  pen.clearRect(0, 0, SHEET, SHEET);
  const cell = (name, draw) => {
    const [x, y, w, h] = CELLS[name];
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, w, h);
    pen.clip();
    draw(w, h);
    pen.restore();
  };
  // The gate's control face: a grey box's face, its name, the lamp and the button.
  cell('gateFace', (w, h) => {
    pen.fillStyle = '#44484A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#5C6062';
    pen.fillRect(12, 12, w - 24, h - 24);
    text(pen, 'GATE', w / 2, 40, { font: fitFont(pen, 'GATE', w - 44, 32, FACE, 800, 3), color: '#F0E8D0', align: 'center', base: 'middle', track: '3px' });
    pen.fillStyle = '#121614';
    pen.fillRect(w / 2 - 22, 64, 44, 18);
    text(pen, 'POWER', w / 2, 96, { font: `700 13px ${FACE}`, color: '#D8D4C4', align: 'center', base: 'middle', track: '2px' });
    text(pen, 'OPEN / SHUT', w / 2, 128, { font: fitFont(pen, 'OPEN / SHUT', w - 44, 18, FACE, 700, 0), color: '#F0E8D0', align: 'center', base: 'middle' });
    pen.strokeStyle = '#2A2E30';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(w / 2, 180, 32, 0, TAU);
    pen.stroke();
    grime(pen, w, h, 0.4, 8, 5);
  });
  // Spike's panel under the canopy's bow: four cream gauges, a green radar repeater and a row of
  // switches, on a scuffed dark face.
  cell('swordPanel', (w, h) => {
    pen.fillStyle = '#23282A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
    pen.fillRect(0, 0, w, 6);
    const r = h * 0.2;
    [[0.08, 0.36, 0.6, 'SPD'], [0.2, 0.36, 0.3, 'ALT'], [0.8, 0.36, 0.7, 'FUEL'], [0.92, 0.36, 0.45, 'TEMP']].forEach(([fx, fy, v, label]) => gauge(pen, w * fx, h * fy, r, v, label));
    pen.fillStyle = '#060C08';
    pen.fillRect(w * 0.3, h * 0.08, w * 0.4, h * 0.64);
    pen.strokeStyle = COLOURS.crt;
    pen.lineWidth = 2;
    for (const k of [0.33, 0.66, 1]) {
      pen.beginPath();
      pen.arc(w * 0.5, h * 0.36, h * 0.23 * k, 0, TAU);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.36);
    pen.lineTo(w * 0.5 + h * 0.2, h * 0.23);
    pen.stroke();
    text(pen, 'RADAR  RNG 40', w * 0.32, h * 0.67, { font: fitFont(pen, 'RADAR  RNG 40', w * 0.36, Math.round(h * 0.08), FACE, 700, 2), color: COLOURS.crt, base: 'middle', track: '2px' });
    toggles(pen, w * 0.3, h * 0.9, w * 0.4, 8, 0b10110101, [0, 2, 5]);
    toggles(pen, w * 0.02, h * 0.9, w * 0.24, 4, 0b0110, [1]);
    toggles(pen, w * 0.74, h * 0.9, w * 0.24, 4, 0b1010, [2]);
  });
  const words = (name, line, ink, size, weight, ground = null) => cell(name, (w, h) => {
    if (ground) {
      pen.fillStyle = ground;
      pen.fillRect(0, 0, w, h);
    }
    stencil(pen, w, h, line, ink, size, weight);
  });
  words('airlock', 'AIRLOCK', '#DFD9C7', 0.56, 800, '#453840');
  words('outer', 'OUTER HATCH  /  NO ENTRY', '#E7D0B8', 0.46, 750, '#4A2928');
  words('bridge', 'BRIDGE', '#E8E0C8', 0.62, 800, '#2E3230');
  words('caution', 'CAUTION', COLOURS.hazard, 0.6);
  words('keep', 'KEEP CLEAR', COLOURS.hazard, 0.62);
  words('serial', 'HANGAR DECK  BAY 1', '#C8C2B0', 0.55);
  // A locker's door: two rows of vent slots, a latch, a number plate, scuffs.
  cell('locker', (w, h) => {
    pen.fillStyle = '#767B7E';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(20, 22, 24, 0.7)';
    pen.fillRect(0, 0, 3, h);
    pen.fillRect(w - 3, 0, 3, h);
    for (const y0 of [0.08, 0.84]) for (let k = 0; k < 5; k += 1) pen.fillRect(w * 0.2, h * (y0 + k * 0.022), w * 0.6, h * 0.01);
    pen.fillStyle = '#2A2C2E';
    pen.fillRect(w * 0.72, h * 0.44, w * 0.12, h * 0.12);
    pen.fillStyle = '#D8D2BC';
    pen.fillRect(w * 0.25, h * 0.26, w * 0.5, h * 0.07);
    grime(pen, w, h, 0.6, 8, 31);
  });
  // The crate's stencil.
  cell('crate', (w, h) => {
    pen.fillStyle = '#655665';
    pen.fillRect(0, 0, w, h);
    stencil(pen, w, h, 'CARGO  0172', '#B8AE98', 0.42, 700);
    grime(pen, w, h, 0.3, 10, 13);
  });
  // The Hammerhead's number plate (frame 21).
  cell('hh', (w, h) => {
    pen.fillStyle = '#A3A1BC';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3A3846';
    pen.lineWidth = 6;
    pen.strokeRect(8, 8, w - 16, h - 16);
    stencil(pen, w, h, '3', '#3A3846', 0.6, 800);
  });
  // A row of small dials for the airlock's panel.
  cell('gauges', (w, h) => {
    pen.fillStyle = '#2B302D';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i += 1) gauge(pen, w * (0.18 + i * 0.32), h * 0.5, h * 0.32, 0.2 + 0.25 * i, ['PSI', 'O2', 'BAR'][i]);
  });
  cell('contact', (w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const shadow = pen.createRadialGradient(cx, cy, 1, cx, cy, w * 0.47);
    shadow.addColorStop(0, 'rgba(20, 16, 20, 0.55)');
    shadow.addColorStop(0.50, 'rgba(22, 17, 20, 0.36)');
    shadow.addColorStop(1, 'rgba(24, 21, 20, 0)');
    pen.fillStyle = shadow;
    pen.fillRect(0, 0, w, h);
  });
  // Oil on the deck under a craft: dark, uneven pools soaked into the plate, soft at their edges.
  cell('oil', (w, h) => {
    for (let i = 0; i < 14; i += 1) {
      const [x, y] = [w * (0.25 + 0.5 * hash(i * 3.1)), h * (0.25 + 0.5 * hash(i * 5.7 + 1))];
      const [rx, ry] = [w * (0.05 + 0.12 * hash(i * 2.3)), h * (0.04 + 0.08 * hash(i * 1.9))];
      pen.save();
      pen.translate(x, y);
      pen.rotate(hash(i * 7) * PI);
      pen.scale(1, ry / rx);
      const pool = pen.createRadialGradient(0, 0, 0, 0, 0, rx);
      pool.addColorStop(0, `rgba(22, 20, 16, ${0.45 + 0.15 * hash(i)})`);
      pool.addColorStop(0.6, 'rgba(22, 20, 16, 0.3)');
      pool.addColorStop(1, 'rgba(22, 20, 16, 0)');
      pen.fillStyle = pool;
      pen.fillRect(-rx, -rx, rx * 2, rx * 2);
      pen.restore();
    }
  });
  // Splashes of water on the deck where the Swordfish was washed (frame 19).
  cell('tyre', (w, h) => {
    for (let i = 0; i < 26; i += 1) {
      const [rx, ry] = [5 + 18 * hash(i * 1.3), 2 + 4 * hash(i * 3.7)];
      const [x, y] = [rx + (w - 2 * rx) * hash(i * 4.3 + 2), ry + (h - 2 * ry) * hash(i * 2.9 + 5)];
      pen.save();
      pen.translate(x, y);
      pen.scale(1, ry / rx);
      const wet = pen.createRadialGradient(0, 0, 0, 0, 0, rx);
      wet.addColorStop(0, 'rgba(206, 214, 218, 0.34)');
      wet.addColorStop(0.7, 'rgba(206, 214, 218, 0.22)');
      wet.addColorStop(1, 'rgba(206, 214, 218, 0)');
      pen.fillStyle = wet;
      pen.fillRect(-rx, -rx, rx * 2, rx * 2);
      pen.restore();
    }
  });
}

// A stencil or picture from the sheet laid flat at c, `right` and `up` its axes, `w` by `h`.
function decal(into, name, c, right, up, w, h) {
  const [px, py, pw, ph] = CELLS[name];
  const [u0, u1] = [px / SHEET, (px + pw) / SHEET];
  const [v0, v1] = [1 - (py + ph) / SHEET, 1 - py / SHEET];
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + (right[d] * i * w) / 2 + (up[d] * j * h) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}
const FLOOR = [[1, 0, 0], [0, 0, -1]];  // a decal on the floor, read walking aft from the gate

// A continuous beveled collar strip, with u running around the circumference.
function collar(into, [x, y], [z0, r0], [z1, r1], { sides = 64, toward = 1, tiles = 1, floor = 0.025 } = {}) {
  const slope = unit([Math.abs(z1 - z0), Math.abs(r1 - r0), 0]);
  const radial = z1 === z0 ? 0 : -toward * Math.sign((z1 - z0) * (r1 - r0) || z1 - z0);
  const point = (radius, z, t) => [x + Math.cos(t) * radius, y + Math.sin(t) * radius, z];
  for (let k = 0; k < sides; k += 1) {
    const t0 = k * TAU / sides;
    const t1 = (k + 1) * TAU / sides;
    const tm = (t0 + t1) / 2;
    if (y + Math.sin(tm) * Math.min(r0, r1) < floor) continue;
    const n = (t) => [radial * slope[0] * Math.cos(t), radial * slope[0] * Math.sin(t), toward * slope[1]];
    quad(into, [point(r0, z0, t0), point(r0, z0, t1), point(r1, z1, t1), point(r1, z1, t0)], n(tm),
      [[k * tiles / sides, 0], [(k + 1) * tiles / sides, 0], [(k + 1) * tiles / sides, 1], [k * tiles / sides, 1]],
      [n(t0), n(t1), n(t1), n(t0)]);
  }
}

///////////////
// Paint of the hangar's own
///////////////

// The colours the shared materials do not hold: the three craft, the bench, the drum, the crate,
// the lockers, the ladder. Each is a heap; at the end every heap of a kind is joined into one mesh
// with the colour on its corners, so they cost two draw calls. [colour, kind (KINDS)].
const PAINT = {
  pink: ['#C94A64', 'paint'],         // the Swordfish II (frames 19, 20)
  pinkFlat: ['#BA4058', 'paint'],    // its flat blades
  gunmetal: ['#5D646D', 'metal'],     // its cannon, its engine
  dark: ['#1E2124', 'paint'],         // mouths, nozzles, wells
  strut: ['#C7C6BE', 'paint'],        // gear struts
  olive: ['#6F6C38', 'paint'],       // the oleos
  tyre: ['#1A1A1A', 'paint'],
  lavender: ['#B2B5D1', 'paint'],     // the Hammerhead (frame 21)
  lavenderFlat: ['#A3A9C7', 'paint'],
  lilacDark: ['#62687F', 'paint'],    // its keel, joints and legs
  hhPink: ['#C4497B', 'paint'],       // its pink panels
  rtRed: ['#B0262E', 'paint'],        // the Redtail
  rtWhite: ['#D8D4CA', 'paint'],
  rusty: ['#795142', 'paint'],        // the drum (frame 19)
  bench: ['#6F7478', 'paint'],       // the workbench (frame 19)
  drawer: ['#A7ABAE', 'metal'],
  crate: ['#655665', 'paint'],       // the crate (frame 22)
  strap: ['#8A2A22', 'paint'],
  locker: ['#6E7376', 'paint'],      // the lockers (frame 20)
  ladder: ['#586571', 'metal'],       // the ladder (frame 22)
  latch: ['#B8392C', 'paint'],       // its red latch
};
// Paint, bare metal, and the dog's coat: [roughness, metalness].
const FINISH = { paint: [0.55, 0.18], metal: [0.48, 0.3], fur: [0.95, 0] };
const KINDS = new Map();
function paintKind(kind) {
  const [roughness, metalness] = FINISH[kind];
  if (!KINDS.has(kind)) KINDS.set(kind, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }));
  return KINDS.get(kind);
}
// Every heap of `heaps` ({ paint: bin }) joined into one mesh per kind in `parent`, named `name`;
// a heap named by a colour of its own is of kind `plain`.
function paintMeshes(parent, heaps, name, plain = 'paint') {
  const made = [];
  for (const kind of Object.keys(FINISH)) {
    const position = [];
    const normal = [];
    const color = [];
    const c = new THREE.Color();
    for (const [paint, into] of Object.entries(heaps)) {
      const [hex, own] = PAINT[paint] ?? [paint, plain];
      if (own !== kind || !into.position.length) continue;
      c.set(hex);
      position.push(...into.position);
      normal.push(...into.normal);
      for (let i = 0; i < into.position.length / 3; i += 1) color.push(c.r, c.g, c.b);
    }
    if (!position.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.computeBoundingSphere();
    const made_ = new THREE.Mesh(geometry, paintKind(kind));
    made_.name = `${name}-${kind}`;
    parent.add(made_);
    made.push(made_);
  }
  return made;
}
const paints = () => Object.fromEntries(Object.keys(PAINT).map((name) => [name, bin()]));

// The plating of the vault, the face wall and the end wall (frames 16, 19, 22): olive-khaki panels in
// rows up the arch between the ribs, their seams dark with a lit lip, rivets along them, grime. One
// tile is TILE metres: across it (u) round the arch, down it (v) along the hangar.
function plating(pen, w, h) {
  pen.fillStyle = '#807958';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(26, 24, 14, 0.7)';
  for (const x of [0, w / 2]) pen.fillRect(x, 0, 3, h);
  pen.fillRect(0, 0, w, 3);
  pen.fillStyle = 'rgba(196, 188, 130, 0.28)';
  for (const x of [3, w / 2 + 3]) pen.fillRect(x, 0, 2, h);
  pen.fillRect(0, 3, w, 2);
  pen.fillStyle = 'rgba(30, 28, 18, 0.55)';
  for (let k = 0; k < 6; k += 1) {
    for (const x of [8, w / 2 + 8]) {
      pen.beginPath();
      pen.arc(x, 10 + (k * h) / 6, 1.8, 0, TAU);
      pen.fill();
    }
    pen.beginPath();
    pen.arc(12 + (k * w) / 6, 9, 1.8, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 42; i += 1) {
    const x = [4, w / 2 + 4, w - 7][i % 3] + 7 * hash(i * 3.3);
    const y = h * hash(i * 1.7 + 4);
    pen.fillStyle = i % 4 ? 'rgba(51, 41, 25, 0.22)' : 'rgba(210, 196, 140, 0.30)';
    pen.fillRect(x, y, 1 + 4 * hash(i * 2.9), 1 + 5 * hash(i * 1.5));
  }
}

// The airlock's red bulkhead (frame 40): raised panels round the hatch, their edges caught light and
// shadow, grey chips where the paint is worn, grime. One picture over its 2.6 m width.
function bulkhead(pen, w, h) {
  pen.fillStyle = '#9A2A26';
  pen.fillRect(0, 0, w, h);
  const glow_ = pen.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w * 0.6);
  glow_.addColorStop(0, 'rgba(210, 60, 50, 0.35)');
  glow_.addColorStop(1, 'rgba(40, 6, 6, 0.35)');
  pen.fillStyle = glow_;
  pen.fillRect(0, 0, w, h);
  for (const [x, y, pw, ph] of [[0.04, 0.05, 0.28, 0.4], [0.68, 0.05, 0.28, 0.4], [0.04, 0.55, 0.28, 0.4], [0.68, 0.55, 0.28, 0.4]]) {
    pen.fillStyle = 'rgba(30, 4, 4, 0.55)';
    pen.fillRect(w * x, h * (y + ph) - 4, w * pw, 4);
    pen.fillRect(w * (x + pw) - 4, h * y, 4, h * ph);
    pen.fillStyle = 'rgba(240, 140, 120, 0.4)';
    pen.fillRect(w * x, h * y, w * pw, 3);
    pen.fillRect(w * x, h * y, 3, h * ph);
  }
  pen.fillStyle = 'rgba(150, 152, 158, 0.75)';
  for (let i = 0; i < 70; i += 1) {
    const [x, y] = [w * hash(i * 2.3 + 7), h * hash(i * 5.1 + 3)];
    const r = 1 + 3 * hash(i * 1.1) ** 2;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + r * 1.6, y + r * 0.3);
    pen.lineTo(x + r * 0.7, y + r * 1.2);
    pen.fill();
  }
  grime(pen, w, h, 0.5, 12, 19);
}

// A chain-link mesh, the cage's walls (frame 22): diamonds of wire on nothing.
function chainLink(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#8E948E';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(w, h);
  pen.moveTo(w, 0);
  pen.lineTo(0, h);
  pen.stroke();
}

// One metre of the hangar's floor in `base`: the seams of its plates, scuffs and oil. Its raised
// chequer is photographed (CHEQUER), not drawn.
function floorPlate(pen, w, h, base) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(16, 16, 15, 0.6)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  pen.fillStyle = 'rgba(190, 186, 176, 0.14)';
  pen.fillRect(0, 2, w, 1);
  pen.fillRect(2, 0, 1, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 5 ? 'rgba(24, 24, 20, 0.14)' : 'rgba(170, 168, 160, 0.12)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 12 * hash(i + 77), 1);
  }
  grime(pen, w, h, 0, 4, 17);
}

function hatchStripes(pen, w, h) {
  pen.fillStyle = '#4A4B55';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#83423D';
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(w * 0.46, 0);
  pen.lineTo(w * 0.62, h);
  pen.lineTo(w * 0.16, h);
  pen.fill();
  grime(pen, w, h, 0, 16, 28);
}

function frost(pen, w, h) {
  const cloud = pen.createRadialGradient(w * 0.43, h * 0.35, 0, w / 2, h / 2, w * 0.60);
  cloud.addColorStop(0, '#95B2C1');
  cloud.addColorStop(0.75, '#607E97');
  cloud.addColorStop(1, '#41576E');
  pen.fillStyle = cloud;
  pen.fillRect(0, 0, w, h);
}

let ownMaterials = null;
function materials() {
  ownMaterials ??= {
    plating: painted(plating, [512, 256], { rough: 0.8, metal: 0.2, bump: 0.012 }),
    bulkhead: painted(bulkhead, [512, 512], { rough: 0.7, metal: 0.2, bump: 0.01 }),
    aircraft: aircraftPaint(),
    hatchStripe: painted(hatchStripes, [128, 96], { rough: 0.77, metal: 0.18, bump: 0.006 }),
    frostGlass: painted(frost, [128, 128], { rough: 0.62, metal: 0.08 }),
    hatchFace: painted((pen, w, h) => wallPlate(pen, w, h, '#686B77'), [256, 256], { rough: 0.62, metal: 0.30, bump: 0.008 }),
    amber: std('#8B5A31', { rough: 0.21, metal: 0.13, flat: false }),
    redtailGlass: std('#394759', { rough: 0.28, metal: 0.18, flat: false }),
    canopy: std('#79684F', { rough: 0.25, metal: 0.15, opacity: 0.78, side: THREE.DoubleSide, flat: false }),
    net: painted(chainLink, [32, 32], { rough: 0.5, metal: 0.5, alpha: true }),
  };
  ownMaterials.canopy.depthWrite = false;
  return ownMaterials;
}

///////////////
// The vault, its walls and the bridge's housing
///////////////

// The way into the hangar off the skin at [x, y].
const inward = ([x, y]) => unit([-Math.sign(x) * Math.abs(x / HALF) ** (H.power - 1) / HALF, -((y / RISE) ** (H.power - 1)) / RISE, 0]);

// The skin: each facet of the section the length of the hangar, those over the bridge's housing only
// aft of it; its uv round the arch and along it in metres of the plating.
function vaultSkin(into) {
  for (let i = 0; i < LINE.length - 1; i += 1) {
    const [a, b] = [LINE[i], LINE[i + 1]];
    const n = unit([b[1] - a[1], -(b[0] - a[0]), 0]);
    const facing = dot(n, [-(a[0] + b[0]), RISE - (a[1] + b[1]), 0]) >= 0 ? n : mul(n, -1);
    const normal = inward;
    const fore = overBridge(i) ? U.z[1] : H.fore;
    const uv = (s, z) => [s / TILE[0], z / TILE[1]];
    quad(into, [[a[0], a[1], fore], [b[0], b[1], fore], [b[0], b[1], H.aft], [a[0], a[1], H.aft]], facing, [uv(ALONG[i], fore), uv(ALONG[i + 1], fore), uv(ALONG[i + 1], H.aft), uv(ALONG[i], H.aft)], [normal(a), normal(b), normal(b), normal(a)]);
  }
}

// The heavy ribs round the vault about every metre, 0.18 proud and 0.2 wide, each swept whole round
// the arch with its two edges rolled over; only the inner face and the two sides are drawn. Left out
// where they would stand inside the bridge's housing.
function vaultRibs(into) {
  const [deep, half, ease] = [0.18, 0.1, 0.03];
  const lean = Math.SQRT1_2;
  // The section from the skin round to the skin: [off the skin, along z, normal off the skin, normal along z].
  const section = [
    [0, -half, 0, -1], [deep - ease, -half, 0, -1], [deep - ease * 0.29, -half + ease * 0.29, lean, -lean], [deep, -half + ease, 1, 0],
    [deep, half - ease, 1, 0], [deep - ease * 0.29, half - ease * 0.29, lean, lean], [deep - ease, half, 0, 1], [0, half, 0, 1],
  ];
  for (const z of RIBS) {
    for (let i = 0; i < LINE.length - 1; i += 1) {
      if (overBridge(i) && z > U.z[1] - 0.15) continue;
      const [a, b] = [LINE[i], LINE[i + 1]].map((p) => {
        const n = inward(p);
        return section.map(([off, along, no, nz]) => [[p[0] + n[0] * off, p[1] + n[1] * off, z + along], [n[0] * no, n[1] * no, nz]]);
      });
      for (let k = 0; k < section.length - 1; k += 1) {
        const four = [a[k], a[k + 1], b[k + 1], b[k]];
        quad(into, four.map(([p]) => p), unit(four.reduce((s, [, m]) => add(s, m), [0, 0, 0])), undefined, four.map(([, m]) => m));
      }
    }
  }
}

// The face wall round the gate, from inside: the vault's section with the gate's opening cut in its
// foot and its crown left open where the bridge stands in it over the gate.
function faceWall(into) {
  const top = BR.x[1];
  const shoulder = roofY(top);
  const port = ARC.slice(1).filter(([x]) => x > top);
  const outline = [
    [-HALF, 0], [-OPEN.half, 0], [-OPEN.half, OPEN.high], [OPEN.half, OPEN.high], [OPEN.half, 0], [HALF, 0],
    ...port,
    [top, shoulder], [top, U.low], [-top, U.low], [-top, shoulder],
    ...[...port].reverse().map(([x, y]) => [-x, y]),
  ];
  face(into, { at: H.fore, facing: -1, outline });
}

// The end wall: the section closed, the pathway's round door at its middle and the airlock's
// porthole to starboard cut from its foot.
function endWall(into) {
  const up = ARC.slice(1);                                           // up the port side to the crown
  const down = ARC.slice(1, -1).reverse().map(([x, y]) => [-x, y]);  // and down the starboard side
  const floor = [[-HALF, 0], ...notch(AD.at[0], ROUND.y, AD.r), ...notch(PATH[0], ROUND.y, ROUND.r), [HALF, 0]];
  face(into, { at: H.aft, facing: 1, outline: [...floor, ...up, ...down] });
}

// The bridge's housing as the hangar sees it, its walls SKIN outside the bridge's own: the
// underside over the forward end, its slab's edge, its sides and its aft face up to the vault, the
// opening in its port side where the landing meets the bridge's door, a grey frame round that.
function housing(b) {
  const [fx, ax] = [BR.x[1] + SKIN, BR.side + SKIN];
  const flare = BAY_CORNER - SKIN;
  const plan = [[-fx, H.fore], [-fx, flare], [-ax, BR.flare], [-ax, BR.aft - SKIN], [ax, BR.aft - SKIN], [ax, BR.flare], [fx, flare], [fx, H.fore]];
  plate(b.underside, plan, U.low, -1);
  // The slab's edge, and each wall from the underside up to the skin.
  for (let i = 0; i < plan.length - 1; i += 1) {
    const [p, q] = [plan[i], plan[i + 1]];
    const out = unit([q[1] - p[1], 0, -(q[0] - p[0])]);
    const n = dot(out, [p[0] + q[0], 0, p[1] + q[1] + 6]) >= 0 ? out : mul(out, -1);
    quad(b.rib, [[p[0], U.low, p[1]], [q[0], U.low, q[1]], [q[0], BRIDGE, q[1]], [p[0], BRIDGE, p[1]]], n);
    if (Math.abs(p[0]) === ax && Math.abs(q[0]) === ax && p[1] !== q[1] && p[0] > 0) {
      const [d0, d1] = [LD.z[1], LD.z[0]];
      const door = [[d0, BRIDGE], [d0, BRIDGE + 2.1], [d1, BRIDGE + 2.1], [d1, BRIDGE]];
      face(b.plating, { across: 'x', at: ax, facing: 1, outline: [[p[1], BRIDGE], ...door, [q[1], BRIDGE], [q[1], roofY(ax)], [p[1], roofY(ax)]] });
    } else if (p[1] === q[1] && p[0] !== q[0]) {
      const xs = LINE.filter(([x]) => Math.abs(x) < ax).map(([x, y]) => [x, y]);
      face(b.plating, { at: p[1], facing: -1, outline: [[-ax, BRIDGE], [ax, BRIDGE], [ax, roofY(ax)], ...[...xs].reverse(), [-ax, roofY(ax)]] });
    } else {
      const corners = [[p[0], BRIDGE, p[1]], [q[0], BRIDGE, q[1]], [q[0], roofY(q[0]), q[1]], [p[0], roofY(p[0]), p[1]]];
      quad(b.plating, corners, n, corners.map(([x, y, z]) => [y / TILE[0], (Math.abs(x) + z) / TILE[1]]));
    }
  }
  // The grey frame round the opening to the bridge's door, on the wall outside it.
  const [z0, z1] = [LD.z[1], LD.z[0]];
  const top = BRIDGE + 2.1;
  for (const z of [z0 - 0.07, z1 + 0.07]) block(b.jamb, [ax + 0.03, (BRIDGE + top) / 2 + 0.04, z], AXES, [0.03, (top - BRIDGE) / 2 + 0.04, 0.07]);
  block(b.jamb, [ax + 0.03, top + 0.07, (z0 + z1) / 2], AXES, [0.03, 0.07, (z1 - z0) / 2 + 0.14]);
  // Beams under the underside, and two lit strips between them over the gate.
  for (const z of [-1.4, -3.0, -4.6]) ibeam(b.rib, [-fx + 0.05, U.low - 0.09, z], [fx - 0.05, U.low - 0.09, z], 0.18, 0.12);
  for (const x of [-1.6, 0, 1.6]) {
    cube(b.panel, 0.24, 0.05, 2.6, x, U.low - 0.03, -2.2);
    cube(b.bulb, 0.1, 0.02, 2.4, x, U.low - 0.065, -2.2);
  }
}
const BAY_CORNER = -0.8;  // where the bridge's outer panes meet its walls, from plan.js BAY.corners

// The plating's ribs on the flat walls: uprights up the face wall either side of the gate and up the
// end wall between its doors, and a girder across the end wall over them.
function wallRibs(into) {
  for (const x of [-6.0, -4.4, 4.4, 6.0]) cube(into, 0.2, roofY(x) - 0.1, 0.16, x, (roofY(x) - 0.1) / 2, H.fore - 0.08, ['+w']);
  for (const x of [-3.6, -2.2, 2.2, 3.6, 5.2, 6.6]) cube(into, 0.2, roofY(x) - 0.1, 0.16, x, (roofY(x) - 0.1) / 2, H.aft + 0.08, ['-w']);
  cube(into, 2 * wallX(3.3) - 0.2, 0.3, 0.18, 0, 3.3, H.aft + 0.25, ['-w']);
}

// The big pipes along the wall feet (frame 19), clamped to the floor every 2.5 m, and on the
// starboard side diving into the floor round the ladder's foot.
function footPipes(b) {
  const gap = [LADDER.at[1] + 0.5, LADDER.at[1] - 0.5];  // where the starboard pipes dive under the ladder's foot
  for (const s of [-1, 1]) {
    const runs = s < 0 ? [[H.fore - 0.3, gap[0]], [gap[1], H.aft + 0.3]] : [[H.fore - 0.3, H.aft + 0.3]];
    for (const [z0, z1] of runs) {
      const diveFore = s < 0 && z0 === gap[1];
      const diveAft = s < 0 && z1 === gap[0];
      for (const [x, y, r] of [[7.12, 0.22, 0.17], [7.22, 0.54, 0.085]]) {
        const run = [[s * x, y, z0], [s * x, y, z1]];
        if (diveFore) run.unshift([s * x, -0.1, z0 + 0.3]);
        if (diveAft) run.push([s * x, -0.1, z1 - 0.3]);
        pipe(b.hose, run, r, 10);
      }
      for (let z = z0 - 0.5; z > z1 + 0.3; z -= 2.5) block(b.clamp, [s * 7.12, 0.2, z], AXES, [0.18, 0.2, 0.06]);
    }
  }
}

///////////////
// The gate, from inside
///////////////

// The jambs either side of the opening, the housing the slats roll up into over it, hazard paint
// across the floor inside the sill and KEEP CLEAR before it; the control box on the face wall to
// starboard with its conduit; the row of small lamps up the first rib (frame 16).
function gateFrame(b) {
  for (const s of [-1, 1]) {
    block(b.jamb, [s * (OPEN.half + 0.14), ROLL / 2, -0.24], AXES, [0.14, ROLL / 2, 0.22], ['+w']);
    block(b.rib, [s * (OPEN.half + 0.29), U.low / 2, -0.26], AXES, [0.075, U.low / 2, 0.20], ['+w']);
    for (let k = 0; k < 8; k += 1) {
      const y = 0.3 + k * 0.54;
      block(b.steel, [s * (OPEN.half + 0.16), y, -0.47], AXES, [0.10, 0.093, 0.024], ['+w']);
      disc(b.clamp, [s * (OPEN.half + 0.16), y, -0.498], [0, 0, -1], 0.025, 8);
    }
    rod(b.pipe, [s * (OPEN.half + 0.34), 0.22, -0.44], [s * (OPEN.half + 0.34), ROLL - 0.08, -0.44], 0.033, 8);
  }
  block(b.panel, [0, (ROLL + U.low) / 2, -0.22], AXES, [OPEN.half + 0.3, (U.low - ROLL) / 2, 0.2], ['+v', '+w']);
  block(b.rib, [0, ROLL + 0.03, -0.43], AXES, [OPEN.half + 0.3, 0.03, 0.02], ['+w']);
  band(b.hazard, [-OPEN.half, -0.52], [OPEN.half, -0.52], HANGAR + 0.006, 0.28);
  decal(b.label, 'keep', [0, HANGAR + 0.008, -0.96], ...FLOOR, 1.36, 0.24);
  const [x, y, z] = LAYOUT.gateBox;
  block(b.rib, [x, y + 0.43, z + 0.076], AXES, [0.21, 0.064, 0.023], ['+w']);
  decal(b.label, 'serial', [x, y + 0.43, z + 0.05], [-1, 0, 0], [0, 1, 0], 0.40, 0.10);
  block(b.steel, [x, y, z + 0.08], AXES, [0.23, 0.31, 0.075], ['+w']);
  block(b.rib, [x, y, z + 0.04], AXES, [0.18, 0.255, 0.037], ['+w']);
  decal(b.label, 'gateFace', [x, y, z - 0.002], [-1, 0, 0], [0, 1, 0], 0.34, 0.5);
  pipe(b.pipe, [[x + 0.12, y + 0.28, z + 0.08], [x + 0.12, U.low - 0.2, z + 0.08], [x + 0.12, U.low - 0.2, -0.3]], 0.025, 5);
  // Small blue-white lamps up the face of the second rib on both sides, to its shoulders (frame 16).
  const z0 = RIBS[2] + 0.14;
  for (const s of [-1, 1]) {
    for (let y = 0.75; y < 7.3; y += 0.6) {
      const at = [s * (wallX(y) - 0.16), y, z0];
      drum(b.shade, add(at, [0, 0, -0.04]), at, 0.068, 10);
      disc(b.cool, add(at, [0, 0, 0.003]), [0, 0, 1], 0.045, 10);
    }
  }
}

// The slats: one instanced mesh of SLATS lilac-grey slats in the opening, each a plate with a
// rib, so the gate is one draw call. roll() places them.
function slats(zone) {
  const into = bin();
  block(into, [0, 0, -0.1], AXES, [OPEN.half + 0.05, SLAT / 2 - 0.004, 0.02]);
  block(into, [0, -SLAT / 4, -0.125], AXES, [OPEN.half, 0.015, 0.006], ['+w']);
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(into[name], name === 'uv' ? 2 : 3));
  const made = new THREE.InstancedMesh(geometry, std(COLOURS.lilac, { rough: 0.65, metal: 0.2 }), SLATS);
  made.name = 'bebop-gate-slats';
  made.frustumCulled = false;
  zone.add(made);
  return made;
}

// The slats with the gate `ajar` open: each rides up by the same and is gone once into the housing,
// as hull.js rolls the outside ones.
const SLATE = new THREE.Object3D();
function roll(slatMesh, ajar) {
  const rise = OPEN.high * clamp(ajar);
  for (let i = 0; i < SLATS; i += 1) {
    const base = i * SLAT + rise;
    const shown = Math.min(SLAT, ROLL - base);
    SLATE.scale.set(1, shown > 0.01 ? shown / SLAT : 0, shown > 0.01 ? 1 : 0);
    SLATE.position.set(0, base + Math.max(0, shown) / 2, 0);
    SLATE.updateMatrix();
    slatMesh.setMatrixAt(i, SLATE.matrix);
  }
  slatMesh.instanceMatrix.needsUpdate = true;
}

///////////////
// The overhead lamp bank
///////////////

// Three ranks of five, five and four work lamps, with two dark lenses (frame 19).
function lampBank(b) {
  const tip = 0.19;
  const across = [Math.cos(tip), -Math.sin(tip), 0];
  const down = [-Math.sin(tip), -Math.cos(tip), 0];
  const along = [0, 0, 1];
  const c = BANK.at;
  const wide = 1.61;
  const long = 1.0;
  block(b.rib, c, [across, down, along], [wide, 0.065, long]);
  block(b.panel, add(c, mul(down, 0.071)), [across, down, along], [wide - 0.055, 0.006, long - 0.055]);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    block(b.steel, add(add(c, mul(along, k * BANK.pitch)), mul(down, 0.105)), [across, down, along], [wide - 0.02, 0.018, 0.018]);
  }
  for (const [r, count] of BANK.ranks.entries()) {
    for (let k = 0; k < count; k += 1) {
      const at = add(add(c, mul(across, (k - (count - 1) / 2) * BANK.pitch)), mul(along, (r - 1) * BANK.pitch));
      frustum(b.shade, add(at, mul(down, 0.07)), add(at, mul(down, 0.22)), 0.22, 0.275, 16, true);
      const face = add(at, mul(down, 0.206));
      const off = (r === 0 && k === 1) || (r === 1 && k === 3);
      disc(off ? b.dark : b.bulb, face, down, 0.243, 18);
      disc(off ? b.hatchGrey : b.bulb, add(face, mul(down, 0.009)), down, 0.172, 14);
    }
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const at = add(add(c, mul(across, s * (wide - 0.08))), mul(along, e * (long - 0.08)));
    rod(b.rib, at, [at[0], roofY(at[0]) - 0.02, at[2]], 0.036, 6);
    rod(b.clamp, at, add(at, [-s * 0.55, 0.45, 0]), 0.027, 6);
  }
}

///////////////
// Spike's Swordfish II
///////////////

const SFO = [SF.at[0], 0, SF.at[1]];
const SW_EYE = SWORDFISH_SEAT.eye[2] - SFO[2];
const POD = [0, 1.69, 2.29];
const RIM = 2.33;
const CANOPY = { front: 3.12, back: 1.69 };
const WHEELS = [[0, 2.96, 0.18, 1.15], [-0.86, 0.1, 0.23, 1.68], [0.86, 0.1, 0.23, 1.68]];

function aircraftPaint() {
  return painted((pen, w, h) => {
    pen.fillStyle = '#BC3E54';
    pen.fillRect(0, 0, w, h);
    const shade = pen.createLinearGradient(0, 0, w, h);
    shade.addColorStop(0, '#BD4B52');
    shade.addColorStop(0.48, '#A33644');
    shade.addColorStop(1, '#812C37');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    for (const x of [w * 0.24, w * 0.48, w * 0.68, w * 0.91]) {
      pen.fillStyle = '#752F3B';
      pen.fillRect(x, 0, 2, h);
      pen.fillStyle = '#DE6877';
      pen.fillRect(x + 2, 0, 1, h);
      for (let k = 0; k < 28; k += 1) {
        const y = h * hash(x + k * 1.83);
        const chip = hash(x + k * 4.91);
        pen.fillStyle = k % 3 ? '#672C34' : '#C58378';
        pen.fillRect(x - 5 * chip, y, 2 + 9 * chip, 1 + 2 * chip);
      }
    }
    for (let i = 0; i < 64; i += 1) {
      const x = w * hash(i * 4.12 + 9);
      const y = h * (i % 2 ? 0.17 * hash(i * 2.8) : 1 - 0.27 * hash(i * 0.9));
      const length = 2 + 8 * hash(i * 1.7);
      pen.fillStyle = i % 3 ? '#823447' : '#DFA0A3';
      pen.fillRect(x, y, length, 1 + (i % 5 === 0));
    }
  }, [1024, 512], { rough: 0.67, metal: 0.12, bump: 0.003 });
}

// Map the seams along the body and from hinge to tip, keeping them continuous across faces.
function skinUV(into, start, along, across, length, width) {
  for (let j = start; j < into.position.length; j += 3) {
    const v = into.position.slice(j, j + 3);
    into.uv[j / 3 * 2] = dot(v, along) / length;
    into.uv[j / 3 * 2 + 1] = dot(v, across) / width;
  }
}

function foldingWing(into, p, side) {
  const root = [side * 1.02, 2.00, 1.66 + side * 0.52];
  const tip = [-side * 1.14, 3.87, 1.47 + side * 1.3];
  const axis = unit(sub(tip, root));
  const chord = (c, a, b) => [add(c, [0, 0, a]), add(c, [0, 0, b])];
  const shoulder = mix(root, tip, 0.67);
  const blade = mix(root, tip, 0.92);
  const edges = [
    chord(root, 0.72, -0.61),
    chord(shoulder, 0.64, -0.59),
    chord(blade, 1.05, -0.74),
    chord(tip, 0.34, -1.17),
  ];
  const start = into.position.length;
  slab(into, edges[0], edges[1], 0.21, 0.16, [2]);
  slab(into, edges[1], edges[2], 0.16, 0.11, [0, 2]);
  slab(into, edges[2], edges[3], 0.11, 0.055, [0]);
  // The narrow spar extends past the broad hinged end panel.
  const spike = add(blade, [side * -0.07, 0.065, 1.78]);
  slab(into, chord(blade, 0.39, -0.2), [spike, add(spike, [0.045, 0, -0.03])], 0.12, 0.02);
  skinUV(into, start, axis, [0, 0, 1], 2.95, 2.4);
  const normal = unit(cross(axis, [0, 0, 1]));
  for (const sign of [-1, 1]) {
    const n = mul(normal, sign);
    const cap = add(blade, mul(n, 0.08));
    drum(p.gunmetal, cap, add(cap, mul(n, 0.045)), 0.22, 16);
    drum(p.pinkFlat, add(cap, mul(n, 0.048)), add(cap, mul(n, 0.078)), 0.16, 14);
    rod(p.dark, add(cap, mul(n, 0.08)), add(add(cap, mul(n, 0.08)), [0, 0, 0.18]), 0.019, 5);
    const seam = add(mix(root, tip, 0.45), mul(n, 0.104));
    rod(p.dark, add(seam, [0, 0, -0.51]), add(seam, [0, 0, 0.68]), 0.009, 8);
  }
  drum(p.dark, add(root, [0, 0, -0.63]), add(root, [0, 0, 0.73]), 0.16, 14);
  for (const dz of [-0.61, 0.59]) drum(p.gunmetal, add(root, [0, 0, dz]), add(root, [0, 0, dz + 0.09]), 0.185, 14);
}

function swordfish(parent, sheetMaterial, { parked = true } = {}) {
  const root = new THREE.Group();
  root.name = 'bebop-swordfish';
  parent.add(root);
  const p = paints();
  const pod = bin();
  const skin = bin();
  const wings = bin();
  const labels = bin();
  const lenses = bin();
  ovoid(pod, POD, [0.78, 0.84, 0.88], [0, 0, 0], [24, 14]);
  skinUV(pod, 0, [0, 0, 1], [1, 0.6, 0], 1.76, 1.56);
  // The broad red nose tapers to one point, with the cockpit molded into its shoulder.
  loft(skin, [
    { z: 1.28, y: 1.98, w: 0.46, h: 0.29, p: 2.4 },
    { z: 2.01, y: 2.02, w: 0.77, h: 0.32, p: 2.8 },
    { z: 2.72, y: 2.04, w: 1.15, h: 0.29, p: 1.8 },
    { z: 3.20, y: 2.02, w: 1.27, h: 0.26, p: 1.65 },
    { z: 3.38, y: 2.14, w: 1.11, h: 0.17, p: 1.65 },
    { z: 4.08, y: 2.13, w: 0.94, h: 0.145, p: 1.65 },
    { z: 4.85, y: 2.23, w: 0.52, h: 0.078, p: 1.6 },
    { z: 5.34, y: 2.31, w: 0.006, h: 0.007 },
  ], { sides: 22 });
  skinUV(skin, 0, [0, 0, 1], [1, 0.6, 0], 2.6, 2.5);
  for (const s of [-1, 1]) {
    slab(p.pinkFlat, [[s * 0.96, 2.04, 3.45], [s * 0.75, 1.97, 2.43]], [[s * 1.30, 1.99, 3.16], [s * 1.08, 1.87, 2.18]], 0.14, 0.035);
    const at = [s * 0.78, 2.19, 2.78];
    const n = unit([s, 0.42, 0.2]);
    const u = unit(cross([0, 1, 0], n));
    block(p.gunmetal, at, [u, cross(n, u), n], [0.22, 0.16, 0.084]);
    drum(p.dark, add(at, mul(n, 0.076)), add(at, mul(n, 0.13)), 0.134, 16);
    drum(p.strut, add(at, mul(n, 0.132)), add(at, mul(n, 0.146)), 0.105, 16);
    disc(lenses, add(at, mul(n, 0.15)), n, 0.079, 14);
    // Visible gearbox and the red cowling wrap immediately behind the spherical pod.
    ovoid(p.gunmetal, [s * 0.64, 1.49, 0.52], [0.28, 0.43, 0.78], [0, 0, 0], [14, 8]);
    rod(p.strut, [s * 0.87, 1.54, 1.06], [s * 0.89, 1.54, 0.03], 0.035, 8);
    for (let i = 0; i < 5; i += 1) {
      const z = 0.18 + 0.105 * i;
      rod(p.dark, [s * 0.906, 1.43, z], [s * 0.906, 1.62, z + 0.065], 0.019, 4);
    }
    foldingWing(wings, p, s);
  }
  loft(p.pink, [
    { z: 1.53, y: 1.65, w: 0.54, h: 0.45, p: 2.7 },
    { z: 1.13, y: 1.64, w: 0.83, h: 0.51, p: 3.2 },
    { z: 0.65, y: 1.65, w: 0.94, h: 0.64, p: 2.75 },
    { z: -0.26, y: 1.64, w: 0.81, h: 0.64, p: 2.4 },
    { z: -0.68, y: 1.64, w: 0.63, h: 0.55, p: 2.2 },
  ], { sides: 24, caps: [true, false] });
  const engine = (into, z0, z1, r0, r1) => frustum(into, [0, 1.64, z0], [0, 1.64, z1], r0, r1, 24);
  engine(p.gunmetal, -0.58, -0.82, 0.57, 0.61);
  engine(p.dark, -0.82, -1.02, 0.61, 0.53);
  bore(p.gunmetal, [0, 1.64, -1.02], [0, 1.64, -0.84], 0.49, 24);
  disc(p.dark, [0, 1.64, -0.84], [0, 0, -1], 0.49, 24);
  disc(p.gunmetal, [0, 1.64, -0.86], [0, 0, -1], 0.22, 14);
  // A flattened breech and long grey cannon sit below the spearhead.
  loft(p.gunmetal, [
    { z: 2.58, y: 1.39, w: 0.31, h: 0.29, p: 2.7 },
    { z: 2.94, y: 1.42, w: 0.34, h: 0.29, p: 2.7 },
    { z: 3.60, y: 1.49, w: 0.18, h: 0.13, p: 2.3 },
    { z: 5.84, y: 1.60, w: 0.088, h: 0.085, p: 2.5 },
  ], { sides: 14, caps: [true, false] });
  bore(p.dark, [0, 1.60, 5.68], [0, 1.60, 5.84], 0.064, 12);
  frustum(p.gunmetal, [0, 1.60, 5.842], [0, 1.60, 5.84], 0.064, 0.085, 12);
  disc(p.dark, [0, 1.60, 5.682], [0, 0, 1], 0.064, 12);
  for (const s of [-1, 1]) {
    drum(p.gunmetal, [s * 0.22, 1.28, 2.98], [s * 0.38, 1.28, 2.98], 0.17, 12);
    drum(p.strut, [s * 0.374, 1.28, 2.98], [s * 0.397, 1.28, 2.98], 0.104, 10);
    drum(p.dark, [s * 0.392, 1.28, 2.98], [s * 0.405, 1.28, 2.98], 0.055, 8);
  }

  // Seat, panel and stick share the established seat coordinates.
  const rim = Array.from({ length: 25 }, (_, k) => {
    const t = (k / 24) * TAU;
    return [Math.sin(t) * 0.52, RIM, (CANOPY.front + CANOPY.back) / 2 + Math.cos(t) * ((CANOPY.front - CANOPY.back) / 2)];
  });
  pipe(p.dark, rim, 0.042, 6);
  const tilt = [[1, 0, 0], unit([0, 1, 0.5]), unit([0, -0.5, 1])];
  const hood = [0, RIM + 0.13, SW_EYE + 0.57];
  block(p.dark, hood, tilt, [0.35, 0.095, 0.053]);
  decal(labels, 'swordPanel', add(hood, mul(tilt[2], -0.059)), [-1, 0, 0], tilt[1], 0.66, 0.165);
  cube(p.dark, 0.49, 0.18, 0.43, 0, 2.05, SW_EYE - 0.15);
  cube(p.dark, 0.38, 0.35, 0.09, 0, 2.29, SW_EYE - 0.36);
  rod(p.gunmetal, [0, 2.05, SW_EYE + 0.27], [0, 2.49, SW_EYE + 0.32], 0.022, 6);
  drum(p.dark, [-0.055, 2.49, SW_EYE + 0.32], [0.055, 2.49, SW_EYE + 0.32], 0.035, 8);

  // Pale articulated legs, olive torque links and wheel hubs.
  const gear = paints();
  for (const [x, z, r, top] of WHEELS) {
    const side = Math.sign(x);
    const foot = [x + side * 0.14, r, z + 0.15];
    const knee = add(foot, [-side * 0.09, 0.50, -0.16]);
    drum(gear.strut, [x * 0.72, top, z - 0.14], knee, 0.066, 10);
    drum(gear.strut, [x * 0.72, top - 0.15, z + 0.4], knee, 0.055, 8);
    drum(gear.olive, knee, add(foot, [0, 0.08, -0.06]), 0.085, 8);
    drum(gear.strut, add(knee, [0.02, -0.09, 0.04]), add(foot, [0.02, 0.06, 0.03]), 0.033, 8);
    drum(gear.gunmetal, add(knee, [-0.105, 0, 0]), add(knee, [0.105, 0, 0]), 0.089, 10);
    drum(gear.tyre, add(foot, [-0.1, 0, 0]), add(foot, [0.1, 0, 0]), r, 32, 0.05);
    for (const s of [-1, 1]) {
      drum(gear.strut, add(foot, [s * 0.103, 0, 0]), add(foot, [s * 0.125, 0, 0]), r * 0.64, 14);
      disc(gear.gunmetal, add(foot, [s * 0.129, 0, 0]), [s, 0, 0], r * 0.27, 10);
    }
  }
  const skinMaterial = materials().aircraft;
  mesh(root, pod, skinMaterial, 'bebop-swordfish-pod');
  mesh(root, skin, skinMaterial, 'bebop-swordfish-nose');
  mesh(root, wings, skinMaterial, 'bebop-swordfish-folded-wings');
  mesh(root, labels, sheetMaterial, 'bebop-swordfish-instruments');
  mesh(root, lenses, COOL, 'bebop-swordfish-lamps');
  paintMeshes(root, p, 'bebop-swordfish-fittings');
  const undercarriage = new THREE.Group();
  root.add(undercarriage);
  paintMeshes(undercarriage, gear, 'bebop-swordfish-gear');
  const lid = canopy(root, parked);
  return { root, lid, undercarriage };
}

function chocks(b) {
  for (const [x, z, r] of WHEELS) {
    for (const e of [-1, 1]) {
      const at = add(SFO, [x + Math.sign(x) * 0.14, 0.09, z + 0.15 + e * (r + 0.13)]);
      block(b.hazard, at, [[1, 0, 0], unit([0, 1, -e * 0.6]), unit([0, e * 0.6, 1])], [0.19, 0.09, 0.07]);
    }
  }
}

function canopy(parent, parked) {
  const hinge = new THREE.Group();
  hinge.name = 'bebop-swordfish-canopy';
  hinge.position.set(0, RIM, CANOPY.back);
  parent.add(hinge);
  const shape = [[CANOPY.front, 0.02, 0.012], [2.96, 0.32, 0.27], [2.65, 0.48, 0.46], [2.35, 0.52, 0.49], [2.05, 0.45, 0.38], [CANOPY.back, 0.08, 0.02]];
  const glass = bin();
  const frame = paints();
  loft(glass, shape.map(([z, w, h]) => ({ z: z - CANOPY.back, y: 0, w, h })), { sides: 20, arc: [0, PI], curved: false });
  for (const s of [-1, 1]) pipe(frame.gunmetal, shape.map(([z, w]) => [s * w, 0.01, z - CANOPY.back]), 0.022, 6);
  pipe(frame.strut, Array.from({ length: 13 }, (_, k) => {
    const t = (k / 12) * PI;
    return [Math.cos(t) * 0.32, Math.sin(t) * 0.275, 2.96 - CANOPY.back];
  }), 0.017, 5);
  mesh(hinge, glass, materials().canopy, 'bebop-swordfish-canopy-glass');
  paintMeshes(hinge, frame, 'bebop-swordfish-canopy-frame');
  if (parked) hitBox(hinge, 'bebop-swordfish-canopy-reach', 1.3, 1.15, 1.8, 0, 0.38, 0.6);
  return hinge;
}

// Preview only: align with the sill before the nose arrives and pitch up once the tail is clear.
export function swordfishLaunch(parent) {
  const { root, undercarriage } = swordfish(parent, decals(), { parked: false });
  const frame = (p) => {
    const forward = span(p, 0.21, 1);
    const climb = span(p, 0.68, 0.94);
    const turn = span(p, 0.72, 0.96);
    const crosswind = Math.sin(turn * PI);
    const back = span(p, 0.82, 1);
    root.position.set(SFO[0] * (1 - span(p, 0, 0.21)) + 4.3 * crosswind,
      0.14 * span(p, 0.04, 0.23) + 11.2 * climb, SFO[2] + 26 * forward - 21 * back);
    root.rotation.set(-0.39 * climb * (1 - back), turn * PI, -0.54 * crosswind);
    undercarriage.scale.y = 1 - 0.72 * span(p, 0.36, 0.76);
  };
  frame(0);
  return { root, frame };
}

///////////////
// Jet's Hammerhead
///////////////

// At 0.85 of its size, nose to the gate, under the catwalk (frame 21): a bulky grey-white to
// lavender tug, its amber dome at the nose in a grey collar, the rounded hull behind it, a big
// rounded pod down each flank with a pink panel and grab handles, short legs on pads, two nozzles
// aft. The claw arm, built apart on its turret behind the dome, lies folded aft along the starboard
// flank.
const HHO = [HH.at[0], 0, HH.at[1]];
const hh = ([x, y, z]) => [HHO[0] + x, y, HHO[2] + z];
const hhAt = (rings) => rings.map((r) => ({ ...r, x: HHO[0] + (r.x ?? 0), z: HHO[2] + r.z }));

function hammerhead(p, b) {
  // The bronze bubble projects below the hood and its segmented collar.
  ovoid(b.amber, hh([0, 1.44, 3.82]), [0.69, 0.65, 0.68], [0, 0, 0], [24, 14]);
  loft(p.lilacDark, hhAt([
    { z: 3.80, y: 1.42, w: 0.71, h: 0.66 },
    { z: 3.38, y: 1.43, w: 0.87, h: 0.75, p: 2.4 },
    { z: 3.09, y: 1.46, w: 0.90, h: 0.74, p: 2.6 },
  ]), { sides: 24, caps: [false, false] });
  loft(p.lavender, hhAt([
    { z: 3.93, y: 1.99, w: 0.53, h: 0.19 },
    { z: 3.48, y: 2.12, w: 0.80, h: 0.35, p: 2.5 },
    { z: 2.91, y: 2.15, w: 0.91, h: 0.42, p: 3.1 },
    { z: 1.81, y: 2.14, w: 0.86, h: 0.36, p: 3.1 },
    { z: 1.42, y: 2.11, w: 0.78, h: 0.30, p: 3.1 },
  ]), { sides: 22 });
  loft(p.hhPink, hhAt([
    { z: 1.91, y: 1.76, w: 0.92, h: 0.76, p: 3.0 },
    { z: 0.84, y: 1.73, w: 1.07, h: 0.76, p: 3.2 },
    { z: 0.62, y: 1.69, w: 1.05, h: 0.73, p: 3.1 },
  ]), { sides: 24 });
  loft(p.lavender, hhAt([
    { z: 3.22, y: 1.37, w: 0.86, h: 0.69, p: 2.7 },
    { z: 2.32, y: 1.48, w: 0.98, h: 0.76, p: 3.1 },
    { z: 0.63, y: 1.49, w: 0.98, h: 0.72, p: 3.2 },
    { z: -1.34, y: 1.49, w: 1.09, h: 0.78, p: 3.35 },
    { z: -2.6, y: 1.42, w: 0.87, h: 0.65, p: 3.05 },
    { z: -3.68, y: 1.37, w: 0.64, h: 0.49, p: 2.7 },
  ]), { sides: 24 });
  for (const s of [-1, 1]) {
    const x = s * 1.34;
    loft(p.lavender, hhAt([
      { x, z: 3.03, y: 1.15, w: 0.23, h: 0.25 },
      { x, z: 2.71, y: 1.19, w: 0.45, h: 0.39 },
      { x, z: 2.21, y: 1.24, w: 0.59, h: 0.52, p: 2.7 },
      { x, z: 0.45, y: 1.2, w: 0.56, h: 0.60, p: 2.9 },
      { x, z: -0.12, y: 1.16, w: 0.48, h: 0.49, p: 2.4 },
    ]), { sides: 20 });
    loft(p.lilacDark, hhAt([
      { x, z: 0.03, y: 1.16, w: 0.50, h: 0.51, p: 2.45 },
      { x, z: -0.30, y: 1.16, w: 0.5, h: 0.51, p: 2.45 },
      { x, z: -2.64, y: 1.15, w: 0.51, h: 0.52, p: 2.65 },
      { x, z: -3.16, y: 1.12, w: 0.34, h: 0.36 },
    ]), { sides: 20 });
    loft(p.lavender, hhAt([
      { x, z: -0.23, y: 1.18, w: 0.51, h: 0.52 },
      { x, z: -0.53, y: 1.18, w: 0.55, h: 0.55, p: 2.5 },
      { x, z: -2.49, y: 1.15, w: 0.53, h: 0.55, p: 2.6 },
      { x, z: -3.01, y: 1.14, w: 0.37, h: 0.38 },
    ]), { sides: 18, arc: s > 0 ? [-0.45, 2.55] : [0.60, PI + 0.45] });
    for (const [z, y] of [[1.56, 1.77], [-1.65, 1.69]]) {
      const at = (d, h) => hh([x + s * 0.11, y + h, z + d]);
      pipe(p.gunmetal, [at(-0.24, -0.04), at(-0.19, 0.09), at(0.19, 0.09), at(0.24, -0.04)], 0.035, 7);
      for (const e of [-1, 1]) cube(p.lavenderFlat, 0.132, 0.045, 0.12, ...at(e * 0.24, -0.012));
    }
    for (const [z, r] of [[2.58, 0.086], [2.34, 0.063]]) {
      const at = hh([x + s * 0.25, 1.25, z]);
      drum(p.gunmetal, add(at, [0, 0, -0.03]), at, r + 0.019, 10);
      disc(b.cool, add(at, [0, 0, 0.01]), [0, 0, 1], r, 10);
    }
    block(p.lilacDark, hh([s * 0.98, 1.3, 0.2]), AXES, [0.12, 0.2, 1.4]);
    for (const z of [1.6, -2.4]) {
      drum(p.strut, hh([x, 0.74, z]), hh([x + s * 0.15, 0.1, z + 0.15]), 0.074, 8);
      drum(p.lilacDark, hh([x - s * 0.23, 0.81, z - 0.34]), hh([x + s * 0.15, 0.33, z + 0.10]), 0.064, 8);
      drum(p.lilacDark, hh([x + s * 0.15, 0.0, z + 0.15]), hh([x + s * 0.15, 0.08, z + 0.15]), 0.17, 10);
    }
    frustum(p.gunmetal, hh([x, 1.13, -3.12]), hh([x, 1.13, -3.45]), 0.30, 0.26, 16);
    disc(p.dark, hh([x, 1.13, -3.43]), [0, 0, -1], 0.23, 16);
    const hatch = hh([s * 0.39, 2.53, 2.65]);
    cube(p.strut, 0.25, 0.024, 0.37, ...hatch);
    disc(p.gunmetal, add(hatch, [0, 0.016, 0]), [0, 1, 0], 0.05, 10);
  }
  block(p.lilacDark, hh([0, 0.72, 0.2]), AXES, [0.55, 0.08, 2.4]);
  for (const s of [-1, 1]) {
    frustum(p.gunmetal, hh([s * 0.32, 1.4, -3.64]), hh([s * 0.32, 1.4, -4.06]), 0.24, 0.29, 14, true);
    disc(p.dark, hh([s * 0.32, 1.4, -3.79]), [0, 0, -1], 0.225, 14);
  }
  block(p.lavenderFlat, hh([0, 2.28, -1.75]), AXES, [0.45, 0.03, 0.57]);
  for (let k = 0; k < 5; k += 1) cube(p.gunmetal, 0.72, 0.027, 0.035, ...hh([0, 2.317, -1.45 - 0.13 * k]));
  decal(b.label, 'hh', hh([0, 2.578, 2.76]), [1, 0, 0], [0, 0, -1], 0.29, 0.29);
}

// The claw arm on its turret behind the dome (frame 21): a grey telescopic arm in three collared
// sections with the claw at its end, three hooked jaws round a hub, which flies out along the arm's
// line on its chain and snaps shut. At rest it lies folded aft along the starboard flank.
function clawArm(zone) {
  const turret = new THREE.Group();
  turret.name = 'bebop-hammerhead-harpoon';
  turret.position.set(...LAYOUT.harpoon);
  turret.rotation.y = REST;
  zone.add(turret);
  const p = paints();
  drum(p.lilacDark, [0, -0.12, 0], [0, 0.1, 0], 0.26, 14);
  block(p.lilacDark, [0, 0.19, 0.31], AXES, [0.23, 0.16, 0.34]);
  drum(p.gunmetal, [-0.27, 0.25, 0.33], [0.27, 0.25, 0.33], 0.17, 16);
  for (const s of [-1, 1]) disc(p.strut, [s * 0.274, 0.25, 0.33], [s, 0, 0], 0.10, 12);
  for (const s of [-1, 1]) {
    slab(p.lavenderFlat, [[s * 0.20, 0.16, 0.36], [s * 0.20, 0.34, 0.36]], [[s * 0.12, 0.19, 1.78], [s * 0.12, 0.37, 1.66]], 0.072, 0.038);
    rod(p.strut, [s * 0.15, 0.37, 0.71], [s * 0.10, 0.37, 2.58], 0.039, 8);
    for (const z of [1.37, 2.54]) drum(p.gunmetal, [s * 0.11, 0.37, z - 0.08], [s * 0.11, 0.37, z + 0.08], 0.062, 10);
  }
  block(p.lilacDark, [0, 0.16, 2.81], AXES, [0.17, 0.08, 0.26]);
  for (const [z0, z1, r] of [[0.15, 1.45, 0.12], [1.45, 2.45, 0.095], [2.45, 3.2, 0.078]]) {
    rod(p.gunmetal, [0, 0.25, z0], [0, 0.25, z1], r, 12);
    drum(p.lilacDark, [0, 0.25, z1 - 0.06], [0, 0.25, z1 + 0.04], r + 0.03, 12);
  }
  for (let k = 0; k < 5; k += 1) drum(p.dark, [0, 0.25, 0.35 + k * 0.22], [0, 0.25, 0.39 + k * 0.22], 0.128, 12);
  drum(p.gunmetal, [0, 0.25, 3.15], [0, 0.25, ARM - 0.02], 0.13, 12);
  paintMeshes(turret, p, 'bebop-hammerhead-arm');
  const claw = new THREE.Group();
  claw.name = 'bebop-hammerhead-claw';
  claw.position.set(0, 0.25, ARM);
  turret.add(claw);
  const hub = paints();
  drum(hub.gunmetal, [0, 0, 0], [0, 0, 0.2], 0.1, 10);
  frustum(hub.gunmetal, [0, 0, 0.2], [0, 0, 0.3], 0.1, 0.03, 10);
  paintMeshes(claw, hub, 'bebop-hammerhead-claw-hub');
  const shape = paints();
  block(shape.lilacDark, [0, 0.03, 0.18], AXES, [0.066, 0.05, 0.18]);
  block(shape.lilacDark, [0, -0.035, 0.39], [[1, 0, 0], unit([0, 1, 0.8]), unit([0, -0.8, 1])], [0.051, 0.041, 0.10]);
  rod(shape.strut, [0, 0.066, 0.058], [0, 0.066, 0.34], 0.022, 6);
  const jawMesh = paintMeshes(new THREE.Group(), shape, 'jaw')[0];
  const jaws = [0, 1, 2].map((k) => {
    const spoke = new THREE.Group();
    spoke.rotation.z = (k / 3) * TAU;
    claw.add(spoke);
    const jaw = new THREE.Group();
    jaw.position.set(0, 0.09, 0.18);
    spoke.add(jaw);
    const made = new THREE.Mesh(jawMesh.geometry, jawMesh.material);
    made.name = 'bebop-hammerhead-jaw';
    jaw.add(made);
    return jaw;
  });
  hitBox(claw, 'bebop-hammerhead-claw-reach', 0.8, 0.8, 1.2, 0, 0, -0.3);
  hitBox(turret, 'bebop-hammerhead-arm-reach', 0.5, 0.5, 3.2, 0, 0.25, 1.7);
  const chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.03, 0.01, 4, 8), std('#8C9590', { rough: 0.45, metal: 0.5 }), LINKS);
  chain.name = 'bebop-hammerhead-chain';
  chain.count = 0;
  chain.visible = false;
  chain.frustumCulled = false;
  turret.add(chain);
  spread(jaws, 0.12);
  return { turret, claw, jaws, chain };
}

// Jaws apart by `open` radians, swung out from the hub.
function spread(jaws, open) {
  for (const jaw of jaws) jaw.rotation.x = -open;
}

// The shot at p of the lever's run: the arm swings out over the aisle, the claw flies out with its
// jaws spread, snaps them shut, is reeled back, and the arm folds back along the flank.
const CHAIN = new THREE.Object3D();
function fire(parts, p) {
  const h = parts?.harpoon;
  if (!h) return;
  const swing = span(p, 0, 0.24) - span(p, 0.8, 1);
  h.turret.rotation.y = REST + (AIM - REST) * swing;
  const out = p < 0.5 ? 1 - (1 - clamp((p - 0.26) / 0.16)) ** 3 : 1 - span(p, 0.52, 0.78);
  const reach = SHOT * out;
  h.claw.position.z = ARM + reach;
  let open = 0.12;
  if (p > 0.22 && p < 0.46) open = 0.12 + 0.6 * span(p, 0.22, 0.28);
  else if (p >= 0.46 && p < 0.86) open = 0.72 - 0.68 * span(p, 0.46, 0.5);
  else if (p >= 0.86) open = 0.04 + 0.08 * span(p, 0.86, 1);
  spread(h.jaws, open);
  const n = Math.min(LINKS, Math.floor(reach / LINK));
  for (let i = 0; i < n; i += 1) {
    CHAIN.position.set(0, 0.25, ARM + 0.02 + (i + 0.5) * LINK);
    CHAIN.rotation.set((i % 2) * (PI / 2), PI / 2, 0);
    CHAIN.updateMatrix();
    h.chain.setMatrixAt(i, CHAIN.matrix);
  }
  h.chain.count = n;
  h.chain.visible = n > 0;  // no draw call while it is reeled in
  h.chain.instanceMatrix.needsUpdate = true;
}

///////////////
// Faye's Redtail
///////////////

// Behind the Swordfish, nose to the gate (the registry, frame 44, lists it; no frame shows it here):
// a slim red fuselage with a dark bubble canopy, a white engine pod either side on stub wings with a
// red band and a dark nozzle, a grey prong forward of each pod, the tall swept tail boom and its red
// fin that give it its name, three legs on pads.
const RTO = [RT.at[0], 0, RT.at[1]];
const rt = ([x, y, z]) => [RTO[0] + x, y, RTO[2] + z];
const rtAt = (rings) => rings.map((r) => ({ ...r, x: RTO[0] + (r.x ?? 0), z: RTO[2] + r.z }));

function redtail(p, b) {
  loft(p.rtRed, rtAt([
    { z: 2.25, y: 1.2, w: 0.02, h: 0.02 },
    { z: 1.8, y: 1.22, w: 0.26, h: 0.24 },
    { z: 0.9, y: 1.28, w: 0.46, h: 0.42, p: 2.3 },
    { z: -0.6, y: 1.3, w: 0.5, h: 0.46, p: 2.4 },
    { z: -1.5, y: 1.34, w: 0.38, h: 0.36 },
    { z: -1.95, y: 1.38, w: 0.16, h: 0.16 },
  ]), { sides: 20 });
  loft(b.redtailGlass, rtAt([
    { z: 1.35, y: 1.6, w: 0.08, h: 0.06 },
    { z: 1.0, y: 1.6, w: 0.3, h: 0.3 },
    { z: 0.2, y: 1.62, w: 0.32, h: 0.36 },
    { z: -0.35, y: 1.62, w: 0.12, h: 0.12 },
  ]), { sides: 16, arc: [0, PI], caps: [false, false], curved: false });
  for (const s of [-1, 1]) {
    const x = s * 0.98;
    pipe(p.gunmetal, [[1.30, 0.071], [1.0, 0.30], [0.20, 0.32], [-0.34, 0.12]].map(([z, wx]) => rt([s * wx, 1.615, z])), 0.019, 6);
    loft(p.rtWhite, rtAt([
      { x, z: 0.95, y: 1.05, w: 0.1, h: 0.1 },
      { x, z: 0.75, y: 1.05, w: 0.28, h: 0.28 },
      { x, z: -1.6, y: 1.05, w: 0.3, h: 0.3 },
      { x, z: -1.95, y: 1.05, w: 0.24, h: 0.24 },
    ]), { sides: 16, caps: [true, false] });
    loft(p.rtRed, rtAt([{ x, z: -0.2, y: 1.05, w: 0.305, h: 0.305 }, { x, z: -0.6, y: 1.05, w: 0.305, h: 0.305 }]), { sides: 16, caps: [false, false] });
    frustum(p.gunmetal, rt([x, 1.05, -1.9]), rt([x, 1.05, -2.2]), 0.22, 0.25, 16);
    bore(p.dark, rt([x, 1.05, -1.95]), rt([x, 1.05, -2.2]), 0.19, 14);
    disc(p.lilacDark, rt([x, 1.05, -2.02]), [0, 0, -1], 0.185, 14);
    for (const dz of [-1.46, 0.48]) {
      cube(p.lilacDark, 0.13, 0.015, 0.17, ...rt([x, 1.361, dz]));
      disc(p.strut, rt([x, 1.371, dz]), [0, 1, 0], 0.022, 8);
    }
    disc(b.cool, rt([s * 1.055, 1.05, 0.98]), [0, 0, 1], 0.055, 9);
    frustum(p.gunmetal, rt([x, 1.05, 0.9]), rt([x * 0.8, 1.0, 2.3]), 0.1, 0.025, 8);
    slab(p.rtRed, [rt([s * 0.4, 1.2, 0.3]), rt([s * 0.4, 1.2, -1.2])], [rt([s * 0.8, 1.08, 0.1]), rt([s * 0.8, 1.08, -1.0])], 0.1, 0.08);
  }
  // The tail boom rising aft, its red fin and two small planes.
  frustum(p.rtRed, rt([0, 1.45, -1.5]), rt([0, 2.35, -2.3]), 0.14, 0.07, 10);
  slab(p.rtRed, [rt([0, 1.9, -1.75]), rt([0, 2.2, -2.3])], [rt([0, 2.85, -2.05]), rt([0, 2.95, -2.35])], 0.06, 0.03);
  for (const s of [-1, 1]) slab(p.rtWhite, [rt([0, 2.3, -2.0]), rt([0, 2.35, -2.32])], [rt([s * 0.55, 2.25, -2.15]), rt([s * 0.55, 2.28, -2.3])], 0.04, 0.03);
  // The legs.
  for (const [x, z] of [[0, 1.4], [-0.98, -1.2], [0.98, -1.2]]) {
    drum(p.strut, rt([x, x ? 0.8 : 1.0, z]), rt([x * 1.05, 0.08, z]), 0.04, 6);
    drum(p.lilacDark, rt([x * 1.05, 0.0, z]), rt([x * 1.05, 0.07, z]), 0.12, 10);
  }
}

///////////////
// The starboard wall: the workbench and the dog, the drum, the ladder corner
///////////////

// The grey workbench (frame 19): a steel top on thin legs, a row of pale drawers under it facing the
// aisle, a shelf low down; a white work lamp on its arm at the forward end.
function workbench(p, b) {
  const [cx, cz] = BENCH.at;
  const [hx, hz] = BENCH.half;
  const top = BENCH.top;
  block(p.bench, [cx, top - 0.036, cz], AXES, [hx, 0.036, hz]);
  cube(p.drawer, 0.025, 0.018, 2 * hz - 0.06, cx + hx + 0.008, top - 0.027, cz);
  for (const x of [cx - hx + 0.046, cx + hx - 0.046]) {
    for (const z of [cz - hz + 0.05, cz + hz - 0.05]) {
      cube(p.bench, 0.074, top - 0.071, 0.076, x, (top - 0.071) / 2, z);
      cube(p.gunmetal, 0.115, 0.025, 0.12, x, 0.014, z);
    }
  }
  block(p.bench, [cx, top - 0.31, cz], AXES, [hx - 0.044, 0.234, hz - 0.066]);
  for (let k = 0; k < 4; k += 1) {
    const y = top - 0.125 - 0.105 * k;
    cube(p.gunmetal, 0.025, 0.09, 2 * hz - 0.17, cx + hx - 0.032, y, cz);
    cube(p.bench, 0.018, 0.077, 2 * hz - 0.19, cx + hx - 0.013, y + 0.003, cz);
    const x = cx + hx + 0.021;
    pipe(p.drawer, [[x - 0.016, y, cz - 0.12], [x, y, cz - 0.10], [x, y, cz + 0.10], [x - 0.016, y, cz + 0.12]], 0.011, 5);
    for (const d of [-0.85, 0.85]) disc(p.drawer, [cx + hx, y, cz + d], [1, 0, 0], 0.015, 8);
  }
  block(p.bench, [cx, 0.17, cz], AXES, [hx - 0.04, 0.016, hz - 0.05]);
  const tool = [cx - 0.075, top, cz + 0.25];
  cube(p.crate, 0.31, 0.13, 0.42, ...add(tool, [0, 0.067, 0]));
  cube(p.bench, 0.32, 0.035, 0.43, ...add(tool, [0, 0.142, 0]));
  for (const dz of [-0.12, 0.12]) cube(p.drawer, 0.019, 0.044, 0.038, ...add(tool, [0.16, 0.094, dz]));
  pipe(p.ladder, [add(tool, [0, 0.156, -0.094]), add(tool, [0, 0.198, -0.07]), add(tool, [0, 0.198, 0.07]), add(tool, [0, 0.156, 0.094])], 0.013, 6);
  const foot = [cx + 0.015, top, cz + hz - 0.16];
  cube(p.dark, 0.18, 0.032, 0.21, ...add(foot, [0, 0.016, 0]));
  const a = add(foot, [0.075, 0.095, -0.06]);
  const c = add(foot, [-0.048, 0.46, 0.025]);
  rod(p.ladder, add(foot, [-0.065, 0.033, 0.067]), c, 0.02, 6);
  const up = unit(sub(c, a));
  const right = unit(cross(up, [1, 0, -0.3]));
  const out = cross(right, up);
  const axis = [right, up, out];
  const mid = mix(a, c, 0.5);
  block(p.gunmetal, mid, axis, [0.068, 0.215, 0.032]);
  block(b.bulb, add(mid, mul(out, 0.034)), axis, [0.043, 0.18, 0.003]);
}

// The rusty drum forward of the bench (frame 19): tall, round-topped, banded.
function rustyDrum(p) {
  const [x, z] = DRUM.at;
  const r = DRUM.r;
  rod(p.rusty, [x, 0, z], [x, 1.45, z], r, 40);
  for (const [y, wide] of [[0.065, 0.044], [1.22, 0.028], [1.44, 0.036]]) {
    frustum(p.gunmetal, [x, y - wide, z], [x, y, z], r, r + 0.018, 24);
    frustum(p.rusty, [x, y, z], [x, y + wide, z], r + 0.018, r, 24);
  }
  for (let k = 0; k < 10; k += 1) {
    const a = k * TAU / 10;
    const out = [Math.cos(a), 0, Math.sin(a)];
    const at = add([x, 1.22, z], mul(out, r + 0.015));
    disc(p.dark, at, out, 0.019, 7);
  }
}

// The drum's domed top, turned in one piece up to its crown.
function drumTop(p) {
  const [x, z] = DRUM.at;
  turned(p.rusty, [x, 1.45, z], [0, 1, 0], Array.from({ length: 11 }, (_, k) => [0.24 * Math.sin((k / 10) * (PI / 2)), k === 10 ? 0 : DRUM.r * Math.cos((k / 10) * (PI / 2))]), 40);
}

// The ship's dog, a corgi, lying on the bench with his head up (frame 19): a long low body on short
// legs, a tan coat with a darker saddle, a white chest, belly, paws and muzzle, a dark nose, two big
// upright ears and a short tail. Built about his own middle with his nose toward +z, in groups that
// move: his body (which breathes), his head (which lifts and turns), each ear and the tail. He is the
// one animal aboard; no one else is modelled.
function shipDog(zone) {
  const root = new THREE.Group();
  root.position.set(...DOG.at);
  root.rotation.y = DOG.turn;
  root.name = 'bebop-dog-bench';
  zone.add(root);
  const dog = { tan: ['#B87A3E', true], white: ['#EDE4CF', true], black: ['#1A1714', true], ear: ['#9A6232', true] };
  const dress = (group, draw, name) => {
    const h = Object.fromEntries(Object.keys(dog).map((k) => [dog[k][0], bin()]));
    draw({ tan: h[dog.tan[0]], white: h[dog.white[0]], black: h[dog.black[0]], ear: h[dog.ear[0]] });
    paintMeshes(group, h, name, 'fur');
  };
  const body = new THREE.Group();
  root.add(body);
  dress(body, (h) => {
    ovoid(h.tan, [0, 0.13, -0.02], [0.13, 0.11, 0.25], [0, 0, 0], [14, 9]);
    ovoid(h.white, [0, 0.1, 0.16], [0.1, 0.095, 0.11], [0, 0, 0], [10, 7]);
    ovoid(h.white, [0, 0.07, 0.0], [0.105, 0.06, 0.2], [0, 0, 0], [10, 6]);
    for (const s of [-1, 1]) {
      ovoid(h.tan, [s * 0.085, 0.1, -0.15], [0.07, 0.08, 0.1], [0, 0, 0], [10, 6]);
      ovoid(h.white, [s * 0.11, 0.03, -0.06], [0.035, 0.028, 0.07], [0, s * 0.3, 0], [8, 5]);
      ovoid(h.white, [s * 0.06, 0.04, 0.27], [0.036, 0.034, 0.12], [0, 0, 0], [8, 6]);
      ovoid(h.white, [s * 0.06, 0.03, 0.39], [0.04, 0.028, 0.05], [0, 0, 0], [8, 5]);
    }
    ovoid(h.tan, [0, 0.17, 0.15], [0.085, 0.09, 0.1], [0.3, 0, 0], [10, 7]);
    ovoid(h.ear, [0, 0.2, -0.06], [0.1, 0.05, 0.17], [0, 0, 0], [10, 6]);  // the darker saddle
  }, 'bebop-dog-body');
  const tail = new THREE.Group();
  tail.position.set(0, 0.15, -0.25);
  root.add(tail);
  dress(tail, (h) => {
    ovoid(h.tan, [0, 0.01, -0.04], [0.045, 0.045, 0.06], [0, 0, 0], [8, 6]);
    ovoid(h.white, [0, 0.012, -0.085], [0.03, 0.03, 0.03], [0, 0, 0], [6, 4]);
  }, 'bebop-dog-tail');
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.2);
  root.add(head);
  dress(head, (h) => {
    ovoid(h.tan, [0, 0, 0.11], [0.085, 0.075, 0.085], [0, 0, 0], [12, 8]);
    ovoid(h.white, [0, -0.026, 0.2], [0.044, 0.04, 0.09], [0, 0, 0], [10, 6]);
    for (const s of [-1, 1]) ovoid(h.white, [s * 0.042, -0.035, 0.15], [0.04, 0.035, 0.05], [0, 0, 0], [8, 5]);
    ovoid(h.black, [0, -0.01, 0.285], [0.019, 0.015, 0.013], [0, 0, 0], [8, 5]);
    for (const s of [-1, 1]) ovoid(h.black, [s * 0.04, 0.018, 0.178], [0.012, 0.013, 0.01], [0, 0, 0], [6, 4]);
  }, 'bebop-dog-head');
  head.rotation.x = 0.08;
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.Group();
    ear.position.set(s * 0.045, 0.055, 0.09);
    ear.rotation.z = -s * 0.28;
    head.add(ear);
    dress(ear, (h) => {
      put(h.tan, new THREE.ConeGeometry(0.045, 0.12, 18), [0, 0.06, 0], [0, 0, 0], [1, 1, 0.5]);
      put(h.white, new THREE.ConeGeometry(0.026, 0.07, 14), [0, 0.04, 0.012], [0, 0, 0], [1, 1, 0.3]);
    }, 'bebop-dog-ear');
    return ear;
  });
  hitBox(zone, 'bebop-hangar-dog', 0.6, 0.45, 0.85, DOG.at[0], DOG.at[1] + 0.2, DOG.at[2] - 0.05);
  return { root, body, head, ears, tail, alert: 0, wag: 0, look: 0, pitch: 0 };
}

// The dog every frame: breathing, an ear flicked every 7.3 s, his head toward the owner when they come
// within 2.5 m, and, when scratched, head up, ears up and a wag.
function dogIdle(dog, t, drive, dt) {
  const breath = Math.sin(t * TAU * 0.4);
  dog.body.scale.set(1 + 0.01 * breath, 1 + 0.02 * breath, 1);
  let want = 0;
  let up = 0;
  const feet = drive.feet;
  if (feet && Number.isFinite(feet.x)) {
    const hx = DOG.at[0] + Math.sin(DOG.turn) * 0.2;
    const hz = DOG.at[2] + Math.cos(DOG.turn) * 0.2;
    const near = Math.hypot(feet.x - hx, feet.z - hz);
    if (near < 2.5) {
      let rel = Math.atan2(feet.x - hx, feet.z - hz) - DOG.turn;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      want = clamp(rel, -0.9, 0.9);
      up = 0.18 * (1 - near / 2.5);
    }
  }
  const k = Math.min(1, dt * 3);
  dog.look += (want - dog.look) * k;
  dog.pitch += (up - dog.pitch) * k;
  const a = dog.alert;
  dog.head.rotation.y = dog.look;
  dog.head.rotation.x = 0.08 - dog.pitch - 0.4 * a;
  dog.head.position.y = 0.2 + 0.04 * a;
  const flick = t % 7.3;
  dog.ears.forEach((ear, i) => {
    const s = i ? 1 : -1;
    const twitch = i === 0 && flick < 0.4 ? Math.sin((flick / 0.4) * TAU) * 0.45 : 0;
    ear.rotation.x = -0.2 * (1 - a) + twitch;
    ear.rotation.z = -s * (0.28 - 0.12 * a);
  });
  dog.tail.rotation.y = Math.sin(t * 17) * 0.6 * dog.wag;
  dog.tail.rotation.x = -0.4 * dog.wag;
}

// The ladder corner (frame 22): a black steel ladder up the curved wall, standing straight from the
// floor and then leaning in with the vault to the hatch over it; the hatch; the strapped crate; the
// mesh cage with crates in it; the hanging lamp on its bracket.
function ladderCorner(p, b, net) {
  const z = LADDER.at[1];
  const foot = -7.18;
  const knee = 2.4;
  const head = [-wallX(LADDER.top) + 0.18, LADDER.top];
  const at = (y) => (y <= knee ? foot : foot + ((head[0] - foot) * (y - knee)) / (head[1] - knee));
  for (const e of [-0.24, 0.24]) pipe(p.ladder, [[foot, 0, z + e], [foot, knee, z + e], [head[0], head[1], z + e]], 0.024, 6);
  for (let y = 0.3; y < head[1] - 0.1; y += 0.3) rod(p.ladder, [at(y), y, z - 0.24], [at(y), y, z + 0.24], 0.016, 5);
  for (const y of [1.2, 3.6]) for (const e of [-0.24, 0.24]) rod(p.ladder, [at(y), y, z + e], [-wallX(y) + 0.02, y, z + e], 0.018, 4);
  // The hatch on the vault over it: a frame, a plate door, a handle.
  const yHead = LADDER.top + 0.37;
  const [a, c] = [yHead - 0.32, yHead + 0.32].map((y) => [-wallX(y), y]);
  const along = unit([c[0] - a[0], c[1] - a[1], 0]);
  const inward = [along[1], -along[0], 0];
  const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z];
  block(p.ladder, add(mid, mul(inward, 0.06)), [along, inward, [0, 0, 1]], [0.46, 0.05, 0.33]);
  block(p.locker, add(mid, mul(inward, 0.1)), [along, inward, [0, 0, 1]], [0.37, 0.02, 0.27]);
  const handle = add(mid, mul(inward, 0.146));
  pipe(p.strut, [add(handle, [0, 0, -0.155]), add(add(handle, mul(inward, 0.041)), [0, 0, -0.125]), add(add(handle, mul(inward, 0.041)), [0, 0, 0.125]), add(handle, [0, 0, 0.155])], 0.022, 6);
  for (const dz of [-0.25, 0.25]) {
    const lip = add(add(mid, mul(inward, 0.133)), [0, 0, dz]);
    for (const d of [-0.32, 0.32]) disc(p.gunmetal, add(lip, mul(along, d)), inward, 0.031, 8);
  }
  pipe(b.pipe, [[-wallX(1.62) + 0.105, 1.62, z - 3.3], [-wallX(1.62) + 0.105, 1.62, z - 0.35]], 0.032, 8);
  for (const dz of [-2.5, -1.0]) {
    rod(b.clamp, [-wallX(1.62), 1.62, z + dz], [-wallX(1.62) + 0.13, 1.62, z + dz], 0.044, 8);
  }
  // The crate: dark, two red straps over it, a handle plate and a dial lock on its face (frame 22).
  const [kx, kz] = CRATE.at;
  const [ex, ez] = CRATE.half;
  const tall = 0.95;
  cube(p.crate, ex * 2 - 0.025, tall - 0.04, ez * 2 - 0.025, kx, tall / 2, kz);
  for (const y of [0.055, tall - 0.036]) cube(p.lilacDark, ex * 2, 0.055, ez * 2, kx, y, kz);
  for (const dz of [-ez + 0.033, ez - 0.033]) {
    cube(p.lilacDark, 0.048, tall - 0.068, 0.05, kx + ex - 0.014, tall / 2, kz + dz);
    disc(p.gunmetal, [kx + ex + 0.013, tall - 0.075, kz + dz], [1, 0, 0], 0.017, 8);
  }
  for (const dz of [-ez * 0.5, ez * 0.5]) {
    cube(p.strap, ex * 2 + 0.02, 0.012, 0.07, kx, tall + 0.006, kz + dz, ['-v']);
    for (const s of [-1, 1]) cube(p.strap, 0.012, tall, 0.07, kx + s * (ex + 0.006), tall / 2, kz + dz, [s > 0 ? '-u' : '+u']);
  }
  block(p.strut, [kx + ex + 0.012, tall * 0.62, kz], AXES, [0.012, 0.05, 0.16], ['-u']);
  block(p.dark, [kx + ex + 0.026, tall * 0.62, kz], AXES, [0.003, 0.027, 0.13], ['-u']);
  rod(p.drawer, [kx + ex + 0.035, tall * 0.62, kz - 0.108], [kx + ex + 0.035, tall * 0.62, kz + 0.108], 0.02, 7);
  disc(p.strut, [kx + ex + 0.006, tall * 0.4, kz + 0.2], [1, 0, 0], 0.06, 10);
  decal(b.label, 'crate', [kx + ex + 0.004, tall * 0.82, kz], [0, 0, -1], [0, 1, 0], 0.36, 0.12);
  // The cage: posts and rails round a chain-link mesh, crates in it.
  const [gx, gz] = CAGE.at;
  const [hx, hz] = CAGE.half;
  const high = 1.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(p.ladder, 0.05, high, 0.05, gx + sx * (hx - 0.025), high / 2, gz + sz * (hz - 0.025));
  for (const y of [0.04, high - 0.02]) {
    for (const s of [-1, 1]) {
      cube(p.ladder, 2 * hx, 0.04, 0.04, gx, y, gz + s * (hz - 0.025));
      cube(p.ladder, 0.04, 0.04, 2 * hz, gx + s * (hx - 0.025), y, gz);
    }
  }
  const tiles = (w) => w / 0.12;
  for (const s of [-1, 1]) {
    const x = gx + s * (hx - 0.025);
    quad(net, [[x, 0.06, gz - hz + 0.05], [x, 0.06, gz + hz - 0.05], [x, high - 0.04, gz + hz - 0.05], [x, high - 0.04, gz - hz + 0.05]], [s, 0, 0], [[0, 0], [tiles(2 * hz), 0], [tiles(2 * hz), tiles(high)], [0, tiles(high)]]);
    const zz = gz + s * (hz - 0.025);
    quad(net, [[gx - hx + 0.05, 0.06, zz], [gx + hx - 0.05, 0.06, zz], [gx + hx - 0.05, high - 0.04, zz], [gx - hx + 0.05, high - 0.04, zz]], [0, 0, s], [[0, 0], [tiles(2 * hx), 0], [tiles(2 * hx), tiles(high)], [0, tiles(high)]]);
  }
  quad(net, [[gx - hx + 0.05, high - 0.02, gz - hz + 0.05], [gx + hx - 0.05, high - 0.02, gz - hz + 0.05], [gx + hx - 0.05, high - 0.02, gz + hz - 0.05], [gx - hx + 0.05, high - 0.02, gz + hz - 0.05]], [0, 1, 0], [[0, 0], [tiles(2 * hx), 0], [tiles(2 * hx), tiles(2 * hz)], [0, tiles(2 * hz)]]);
  cube(p.crate, 0.6, 0.5, 0.6, gx - 0.05, 0.25, gz + 0.05);
  cube(p.rusty, 0.4, 0.34, 0.4, gx + 0.05, 0.67, gz - 0.05);
  for (const dz of [-0.2, 0.2]) {
    cube(p.strap, 0.016, high - 0.1, 0.051, gx + hx - 0.012, high / 2, gz + dz, ['-u']);
    cube(p.gunmetal, 0.022, 0.102, 0.062, gx + hx - 0.002, 0.30, gz + dz, ['-u']);
    cube(p.strap, 2 * hx - 0.05, 0.017, 0.051, gx, high - 0.002, gz + dz, ['-v']);
  }
  for (const dz of [-hz + 0.07, hz - 0.07]) cube(p.lilacDark, 2 * hx - 0.06, 0.07, 0.08, gx, 0.055, gz + dz);
}

// The hanging lamp in the ladder corner (frame 22): a glowing ball on a cord from a bracket arm off
// the wall. In a group of its own, which sways (idle); its light hangs with it.
function hangingLamp(zone) {
  const [x, y, z] = LAMPS_AT[2];
  const arm = 4.4;
  const pivot = new THREE.Group();
  pivot.name = 'bebop-hangar-hanging-lamp';
  pivot.position.set(x, arm, z);
  zone.add(pivot);
  const p = paints();
  rod(p.ladder, [0, 0, 0], [-wallX(arm) - x + 0.02, 0, 0], 0.02, 5);
  rod(p.ladder, [0, 0, 0], [0, y - arm + 0.2, 0], 0.006, 3);
  drum(p.ladder, [0, y - arm + 0.2, 0], [0, y - arm + 0.12, 0], 0.05, 8);
  paintMeshes(pivot, p, 'bebop-hangar-hanging-lamp-cord');
  const glowing = bin();
  ball(glowing, [0, y - arm, 0], 0.13);
  mesh(pivot, glowing, basic('#B4C7CD'), 'bebop-hangar-hanging-lamp-ball');
  lamp(pivot, [0, y - arm - 0.1, 0], LAMPS.cool, { power: 4.4, reach: 7, decay: 1.3 });
  return pivot;
}

///////////////
// The port side: the lockers, the stair, the catwalk and the landing
///////////////

// The lockers along the port wall aft (frame 20): a row of tall grey doors facing the hangar, vented,
// with latches and number plates, a plinth and a top.
function lockers(p, b) {
  const [x0, x1] = LOCKERS.x;
  const [z0, z1] = [Math.max(...LOCKERS.z), Math.min(...LOCKERS.z)];
  const tall = 2.1;
  cube(p.locker, x1 - x0 - 0.016, tall, z0 - z1, (x0 + x1) / 2 + 0.008, tall / 2, (z0 + z1) / 2);
  const n = Math.round((z0 - z1) / 0.7);
  for (let k = 0; k < n; k += 1) {
    const z = z0 - ((z0 - z1) * (k + 0.5)) / n;
    block(p.locker, [x0 + 0.02, 1.05, z], AXES, [0.02, 0.955, (z0 - z1) / n / 2 - 0.008], ['+u']);
    decal(b.label, 'locker', [x0 - 0.004, 1.05, z], [0, 0, 1], [0, 1, 0], (z0 - z1) / n - 0.05, 1.85);
    block(p.strut, [x0 - 0.02, 1.05, z + ((z0 - z1) / n) * 0.3], AXES, [0.02, 0.09, 0.012]);
  }
  cube(p.dark, 0.04, 0.1, z0 - z1, x0 - 0.02, 0.05, (z0 + z1) / 2);
}

// The stair up to the catwalk, rising forward from its foot by the lockers to the catwalk's end:
// steel treads, stringers and grey pipe rails both sides; a strut from each stringer to the wall. The
// hazard band at its foot is painted on the hangar's floor, in the hangar's heap `b`.
function catwalkStair(c) {
  const mid = (S.x[0] + S.x[1]) / 2;
  stair(c, [mid, HANGAR, S.foot], { risers: S.risers, rise: S.rise, run: S.run, wide: S.x[1] - S.x[0], dir: 1, rails: [true, true], high: 1.0 });
  for (const z of [-16.0, -14.2]) {
    const y = (S.rise * (z - S.foot)) / S.run - 0.25;
    rod(c.stringer, [S.x[1] - 0.03, y, z], [wallX(y - 0.6) - 0.05, y - 0.6, z], 0.035, 5);
  }
}

// The catwalk along the port side and the landing across to the bridge's door, one deck at the
// bridge's height (frame 21): plate on top, its underside, a channel along each edge; grey pipe rails
// along its open side and its wall side and round the landing; brackets from the vault's ribs under
// it, each a beam out to the deck and a strut up to it.
function catwalk(c) {
  const [x0, x1] = CW.x;
  const [zf, za] = [CW.z[0], CW.z[1]];
  const [lx, , lza] = [BR.side + SKIN, LD.z[0], LD.z[1]];
  const deck = [[x0, za], [x1, za], [x1, zf], [lx, zf], [lx, lza], [x0, lza]];
  plate(c.deck, deck, BRIDGE);
  plate(c.panel, deck, BRIDGE - 0.14, -1);
  for (let i = 0; i < deck.length; i += 1) {
    const [p, q] = [deck[i], deck[(i + 1) % deck.length]];
    if (p[0] === lx && q[0] === lx) continue;
    const out = unit([q[1] - p[1], 0, -(q[0] - p[0])]);
    const n = dot(out, [p[0] + q[0] - 2 * 4.2, 0, p[1] + q[1] + 2 * 8.5]) >= 0 ? out : mul(out, -1);
    quad(c.rib, [[p[0], BRIDGE - 0.14, p[1]], [q[0], BRIDGE - 0.14, q[1]], [q[0], BRIDGE - 0.004, q[1]], [p[0], BRIDGE - 0.004, p[1]]], n);
  }
  for (let z = za + 0.8; z < zf - 0.6; z += 1.1) {
    cube(c.stringer, x1 - x0 - 0.16, 0.008, 0.022, (x0 + x1) / 2, BRIDGE + 0.004, z, ['-v']);
  }
  // The rails: the open side and round the landing's aft edge; the wall side and round its fore edge.
  const [ri, ro] = [S.x[0] + 0.02, S.x[1] - 0.02];
  rail(c.rail, [[ri, za], [ri, lza + 0.03], [lx + 0.08, lza + 0.03]], BRIDGE, { high: 1.0, every: 1.2 });
  rail(c.rail, [[ro, za], [ro, zf - 0.03], [lx + 0.08, zf - 0.03]], BRIDGE, { high: 1.0, every: 1.2 });
  // The rails' ends and turns closed with round knuckles, and the stair rails' feet.
  for (const x of [ri, ro]) {
    const z = x === ri ? lza + 0.03 : zf - 0.03;
    for (const [at, y] of [[za, BRIDGE], [z, BRIDGE]]) for (const up of [0.5, 1.0]) ovoid(c.rail, [x, y + up, at], [0.0285, 0.0285, 0.0285], [0, 0, 0], [12, 8]);
    for (const up of [0.5, 1.0]) ovoid(c.rail, [lx + 0.08, BRIDGE + up, z], [0.0285, 0.0285, 0.0285], [0, 0, 0], [12, 8]);
    ovoid(c.rail, [x, HANGAR + 1.0, S.foot], [0.0285, 0.0285, 0.0285], [0, 0, 0], [12, 8]);
  }
  // The brackets, on the ribs under the deck, clear of the Hammerhead.
  for (const z of RIBS.filter((r) => r < zf - 0.3 && r > za + 0.3)) {
    const y = BRIDGE - 0.2;
    ibeam(c.rib, [x0 + 0.05, y, z], [wallX(y) - 0.17, y, z], 0.2, 0.1);
    rod(c.rib, [5.2, y - 0.08, z], [wallX(3.2) - 0.16, 3.2, z], 0.04, 5);
  }
}

///////////////
// The end wall's doors, and the airlock
///////////////

// The pathway and airlock collars, fitted with inset rims and round heads.
function endDoors(b) {
  const z = H.aft;
  for (const [x, r] of [[PATH[0], ROUND.r], [AD.at[0], AD.r]]) {
    const at = [x, ROUND.y];
    collar(b.clamp, at, [z + 0.005, r + 0.18], [z + 0.19, r + 0.15]);
    collar(b.hatchGrey, at, [z + 0.19, r + 0.15], [z + 0.213, r + 0.045]);
    collar(b.jamb, at, [z + 0.213, r + 0.045], [z + 0.185, r + 0.012]);
    bore(b.rib, [x, at[1], z + 0.185], [x, at[1], z - 0.01], r + 0.012, 64);
    for (let k = 0; k < 10; k += 1) {
      const t = (k + 0.35) * TAU / 10;
      const y = at[1] + Math.sin(t) * (r + 0.096);
      if (y < 0.05) continue;
      ovoid(b.steel, [x + Math.cos(t) * (r + 0.096), y, z + 0.213], [0.034, 0.034, 0.023], [0, 0, 0], [8, 4]);
    }
  }
  const x = AD.at[0];
  block(b.rib, [x, 2.56, z + 0.035], AXES, [0.32, 0.088, 0.033], ['-w']);
  decal(b.label, 'airlock', [x, 2.56, z + 0.071], [1, 0, 0], [0, 1, 0], 0.60, 0.155);
  for (const side of [-1, 1]) {
    const xx = x + side * (AD.r + 0.23);
    pipe(b.steel, [[xx, 0.76, z + 0.022], [xx, 0.80, z + 0.115], [xx, 1.28, z + 0.115], [xx, 1.32, z + 0.022]], 0.023, 8);
  }
  pipe(b.steel, [[x - 0.48, 0.044, z + 0.03], [x - 0.41, 0.058, z + 0.13], [x + 0.41, 0.058, z + 0.13], [x + 0.48, 0.044, z + 0.03]], 0.022, 8);
  // The wall steps stop short of the crown and the airlock approach.
  for (let y = 0.39; y < 2.5; y += 0.35) {
    const lx = x + AD.r + 0.48;
    pipe(b.rail, [[lx - 0.16, y, z + 0.018], [lx - 0.14, y, z + 0.17], [lx + 0.14, y, z + 0.17], [lx + 0.16, y, z + 0.018]], 0.018, 7);
  }
}

const AIRLOCK_OPEN = -PI / 2;
function pressureLeaf(zone) {
  const hinge = new THREE.Group();
  hinge.name = 'bebop-airlock-pressure-leaf';
  hinge.position.set(AL.x[1] - 0.041, ROUND.y, AL.z[0] - 0.24);
  hinge.rotation.y = AIRLOCK_OPEN;
  zone.add(hinge);
  const centre = [AD.at[0] - hinge.position.x, 0, 0];
  const p = paints();
  const windows = bin();
  const r = 1.09;
  const [x] = centre;
  ring(p.gunmetal, centre, [[1, 0, 0], [0, 1, 0]], r - 0.065, { thick: 0.13, deep: 0.083, sides: 48 });
  for (const side of [-1, 1]) {
    collar(p.strut, [x, 0], [side * 0.043, r - 0.072], [side * 0.055, r - 0.115], { toward: side, sides: 72, floor: -Infinity });
    const outline = round(x, 0, r - 0.103, 0, TAU, 72).slice(0, -1);
    face(windows, { at: side * 0.048, facing: side, outline, uv: (a, y) => [0.5 + (a - x) / (2 * r), 0.5 + y / (2 * r)] });
    cube(p.latch, 0.12, 0.16, 0.043, x - r + 0.12, -0.09, side * 0.065);
    cube(p.dark, 0.035, 0.073, 0.022, x - r + 0.12, -0.083, side * 0.088);
  }
  for (const y of [-0.54, 0.54]) drum(p.gunmetal, [0, y - 0.12, 0], [0, y + 0.12, 0], 0.046, 10);
  paintMeshes(hinge, p, 'bebop-airlock-leaf');
  mesh(hinge, windows, materials().frostGlass, 'bebop-airlock-frosted-glass');
  return hinge;
}

// The airlock: a chamber behind the porthole, its walls riveted grey-green plate, its floor plate,
// its ceiling with a caged lamp; the porthole's ring on this side and its round door swung in
// against the port wall; and the outer hatch in its red bulkhead (frame 40), round and grey, set
// back in a collar inside a red-and-grey striped rim, riveted, with a lever in its slot.
function airlock(a, zone) {
  const [x0, x1] = AL.x;
  const [z0, z1] = AL.z;
  const top = AL.ceiling;
  plate(a.plate, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], HANGAR);
  plate(a.hangarWall, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], top, -1);
  wall(a.hangarWall, { across: 'x', at: x0, from: z0, to: z1, low: 0, high: top, facing: 1 });
  wall(a.hangarWall, { across: 'x', at: x1, from: z0, to: z1, low: 0, high: top, facing: -1 });
  face(a.hangarWall, { at: z0, facing: -1, outline: [[x0, 0], ...notch(AD.at[0], ROUND.y, AD.r), [x1, 0], [x1, top], [x0, top]] });
  const [dx] = AD.at;
  const inner = [dx, ROUND.y];
  collar(a.hatchGrey, inner, [z0 - 0.005, AD.r + 0.11], [z0 - 0.14, AD.r + 0.025], { toward: -1 });
  collar(a.rib, inner, [z0 - 0.14, AD.r + 0.025], [z0 - 0.028, AD.r - 0.005], { toward: -1 });

  // The scuffed red bulkhead and three layers of the outer hatch.
  const [hx, hy, hz] = AL.hatch;
  const r = AL.r;
  const at = [hx, hy];
  const relief = hz - 0.164;
  const ringAt = (radius) => round(hx, hy, radius, 0, TAU, 64).slice(0, -1);
  face(a.bulkhead, { at: z1, facing: 1, outline: [[x0, 0], [x1, 0], [x1, top], [x0, top]], holes: [ringAt(r + 0.16)], uv: (x, y) => [(x - x0) / (x1 - x0), y / top] });
  bore(a.rib, [hx, hy, hz], [hx, hy, relief + 0.14], r + 0.16, 64);
  collar(a.hatchStripe, at, [relief + 0.14, r + 0.16], [relief + 0.28, r + 0.055], { tiles: 20 });
  collar(a.steel, at, [relief + 0.28, r + 0.055], [relief + 0.293, r + 0.014]);
  collar(a.hatchGrey, at, [relief + 0.293, r + 0.014], [relief + 0.236, r - 0.006]);
  const door = [hx, hy, relief + 0.232];
  const slot = [...round(hx, hy, 0.235, 0.52, TAU - 0.52, 40), [hx + 0.63, hy - 0.13], [hx + 0.63, hy + 0.16]];
  const uv = (x, y) => [0.5 + (x - hx) * 0.55, 0.5 + (y - hy) * 0.55];
  face(a.hatchFace, { at: door[2], facing: 1, outline: ringAt(r - 0.008), holes: [slot], uv });
  face(a.dark, { at: door[2] - 0.073, facing: 1, outline: slot });
  for (let k = 0; k < slot.length; k += 1) {
    const [x, y] = slot[k];
    const [tx, ty] = slot[(k + 1) % slot.length];
    const n = unit([y - ty, tx - x, 0]);
    const z = door[2];
    quad(a.rib, [[x, y, z - 0.073], [tx, ty, z - 0.073], [tx, ty, z], [x, y, z]], n);
  }
  drum(a.steel, add(door, [0, 0, -0.06]), add(door, [0, 0, 0.009]), 0.158, 20);
  frustum(a.hatchGrey, add(door, [0, 0, 0.010]), add(door, [0, 0, 0.047]), 0.147, 0.115, 18);
  disc(a.hatchGrey, add(door, [0, 0, 0.047]), [0, 0, 1], 0.115, 18);
  block(a.steel, add(door, [0.29, -0.018, 0.027]), AXES, [0.19, 0.048, 0.044]);
  drum(a.hatchGrey, add(door, [0.47, -0.018, 0.067]), add(door, [0.58, -0.018, 0.085]), 0.048, 12);
  cube(a.panel, 0.19, 0.035, 0.013, hx + 0.40, hy - 0.018, door[2] + 0.071);
  for (let k = 0; k < 14; k += 1) {
    const t = (k + 0.5) * TAU / 14;
    const rr = r - 0.11;
    ovoid(a.steel, [hx + Math.cos(t) * rr, hy + Math.sin(t) * rr, door[2] + 0.01], [0.025, 0.025, 0.018], [0, 0, 0], [7, 4]);
  }
  block(a.rib, [hx, 2.35, hz + 0.023], AXES, [0.44, 0.073, 0.022], ['-w']);
  decal(a.label, 'outer', [hx, 2.35, hz + 0.048], [1, 0, 0], [0, 1, 0], 0.84, 0.13);
  // Ribs up the starboard wall and beams across the ceiling, a handrail along the starboard wall on
  // its standoffs, and a valve wheel on the starboard pipe.
  for (const z of [z0 - 0.45, z1 + 0.45, (z0 + z1) / 2 - 0.45]) cube(a.rib, 0.06, top, 0.14, x0 + 0.03, top / 2, z, ['-u']);
  for (const z of [z0 - 0.55, (z0 + z1) / 2 - 0.55, z1 + 0.55]) ibeam(a.rib, [x0 + 0.02, top - 0.08, z], [x1 - 0.02, top - 0.08, z], 0.16, 0.1);  // clear of the lamp
  drum(a.rail, [x0 + 0.1, 1.0, z0 - 0.3], [x0 + 0.1, 1.0, z1 + 0.3], 0.025, 14);
  for (const z of [z0 - 0.4, (z0 + z1) / 2, z1 + 0.4]) rod(a.rail, [x0, 1.0, z], [x0 + 0.1, 1.0, z], 0.018, 5);
  const valve = [x0 + 0.24, top - 0.2, z0 - 0.75];
  rod(a.steel, [x0 + 0.1, top - 0.2, valve[2]], valve, 0.02, 6);
  ring(a.steel, valve, [[0, 1, 0], [0, 0, 1]], 0.13, { thick: 0.025, deep: 0.025, sides: 12 });
  spokes(a.steel, valve, [[0, 1, 0], [0, 0, 1]], 0.12, { count: 4, thick: 0.02, hub: 0.05 });
  // A pipe along each wall under the ceiling, the panel of dials by the door, the caged lamp.
  for (const [x, s] of [[x0 + 0.1, 1], [x1 - 0.1, -1]]) pipe(a.pipe, [[x, top - 0.2, z0 - 0.1], [x, top - 0.2, z1 + 0.1]], 0.05, 8);
  cube(a.panel, 0.04, 0.3, 0.6, x0 + 0.02, 1.5, (z0 + z1) / 2 + 0.3);
  decal(a.label, 'gauges', [x0 + 0.042, 1.5, (z0 + z1) / 2 + 0.3], [0, 0, -1], [0, 1, 0], 0.56, 0.28);
  const lampAt = [hx, top, (z0 + z1) / 2];
  drum(a.shade, add(lampAt, [0, -0.02, 0]), add(lampAt, [0, -0.1, 0]), 0.16, 12);
  disc(a.bulb, add(lampAt, [0, -0.105, 0]), [0, -1, 0], 0.12, 12);
  for (let k = 0; k < 4; k += 1) {
    const t = (k / 4) * TAU;
    rod(a.rib, add(lampAt, [Math.cos(t) * 0.15, -0.1, Math.sin(t) * 0.15]), add(lampAt, [Math.cos(t) * 0.06, -0.2, Math.sin(t) * 0.06]), 0.008, 3);
  }
  lamp(zone, add(lampAt, [-0.32, -0.40, -0.15]), '#DFE5FD', { power: 5, reach: 6, decay: 1.4 });
  return pressureLeaf(zone);
}

///////////////
// Build
///////////////

const COOL = basic('#D8E8FF');  // the small lamps up the gate's rib, blue-white (frame 16)
const STATIC = ['plate', 'deck', 'hazard', 'rib', 'vaultRib', 'steel', 'hose', 'jamb', 'tread', 'nosing', 'stringer', 'rail', 'pipe', 'clamp', 'panel', 'bulb', 'shade', 'hatchGrey', 'hangarWall', 'plating', 'bulkhead', 'hatchStripe', 'hatchFace', 'underside'];
const tally = (bins) => Object.values(bins).reduce((sum, into) => sum + into.position.length / 9, 0);
function triangles(root) {
  let n = 0;
  root.traverse((o) => {
    if (o.isMesh) n += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(n);
}

let sheetMaterial;
function decals() {
  if (sheetMaterial) return sheetMaterial;
  sheetMaterial = std('#FFFFFF', { rough: 0.8, metal: 0.1, flat: false });
  sheetMaterial.map = canvasTex(SHEET, SHEET, sheet);
  // Blended, not cut out, so the oil and the splashes fade into the deck; it never writes depth, so
  // nothing behind a decal is lost.
  sheetMaterial.transparent = true;
  sheetMaterial.depthWrite = false;
  return sheetMaterial;
}

export function build({ zones }) {
  const zone = zones.hangar;
  const lock = zones.airlock;
  const shared = { ...surfaces(), ...materials() };
  // The housing's underside is plated as the vault is, but worn without relief or mirror: seen
  // edge-on under the lamps, the plating's dents read there as a blotch.
  shared.underside = shared.plating.clone();
  const sheetMaterial = decals();
  const heaps = () => Object.fromEntries([...STATIC, 'label', 'dark', 'net', 'cool'].map((name) => [name, bin()]));
  const before = { hangar: triangles(zone), airlock: triangles(lock) };
  const b = heaps();
  const p = paints();
  b.amber = bin();
  b.redtailGlass = bin();
  const c = heaps();
  const a = heaps();

  // The hangar.
  vaultSkin(b.plating);
  vaultRibs(b.vaultRib);
  faceWall(b.plating);
  endWall(b.plating);
  wallRibs(b.vaultRib);
  plate(b.plate, [[-HALF, H.fore], [HALF, H.fore], [HALF, H.aft], [-HALF, H.aft]], HANGAR);
  housing(b);
  footPipes(b);
  gateFrame(b);
  lampBank(b);
  chocks(b);
  hammerhead(p, b);
  redtail(p, b);
  workbench(p, b);
  rustyDrum(p);
  drumTop(p);
  ladderCorner(p, b, b.net);
  lockers(p, b);
  endDoors(b);
  for (const [craft, fore, wide, length] of [[SF, 1.60, 3.8, 7.6], [HH, 0.22, 4.5, 8.8], [RT, 0, 2.7, 4.8]]) {
    decal(b.label, 'contact', [craft.at[0], HANGAR + 0.007, craft.at[1] + fore], ...FLOOR, wide, length);
  }
  decal(b.label, 'oil', [SF.at[0], HANGAR + 0.008, SF.at[1] + 2.0], ...FLOOR, 2.2, 2.6);
  decal(b.label, 'oil', [HH.at[0], HANGAR + 0.008, HH.at[1] - 1.0], [0, 0, 1], [1, 0, 0], 2.8, 2.2);
  decal(b.label, 'tyre', [SF.at[0] + 1.4, HANGAR + 0.008, SF.at[1] + 3.6], ...FLOOR, 2.0, 2.4);
  // The catwalk.
  catwalkStair(c);
  catwalk(c);
  const catwalkSpent = Math.round(tally(c));
  // The airlock.
  const leaf = airlock(a, lock);

  // The catwalk's dark grey plate and teal-grey pipe rails (frame 21), and the hangar's floor, a
  // darker grey plate than the shared one, as the floor reads under the bank (frames 19, 20).
  const CATWALK = { rail: std('#68808D', { rough: 0.45, metal: 0.21, flat: false }), deck: painted((pen, w, h) => floorPlate(pen, w, h, '#5C5863'), [256, 256], { rough: 0.8, metal: 0.25, bump: 0.008, metre: true }) };
  const FLOORING = { plate: painted((pen, w, h) => floorPlate(pen, w, h, '#514C50'), [256, 256], { rough: 0.82, metal: 0.25, bump: 0.01, metre: true }) };
  // The airlock's walls, their seams and rivets drawn at half the shared plate's size.
  const LINING = { ...FLOORING, hangarWall: painted((pen, w, h) => wallPlate(pen, w, h), [256, 256], { rough: 0.8, metal: 0.2, bump: 0.008, metre: true }) };
  const join = (group, bins, prefix, own = {}) => {
    meshes(group, Object.fromEntries(STATIC.filter((name) => bins[name].position.length).map((name) => [name, bins[name]])), { ...shared, ...own }, prefix);
    paintMeshes(group, { dark: bins.dark }, `bebop-${prefix}-dark`);
    mesh(group, bins.label, sheetMaterial, `bebop-${prefix}-labels`);
    mesh(group, bins.net, shared.net, `bebop-${prefix}-net`);
    mesh(group, bins.cool, COOL, `bebop-${prefix}-cool`);
  };
  join(zone, b, 'hangar', FLOORING);
  mesh(zone, b.amber, shared.amber, 'bebop-hammerhead-canopy');
  mesh(zone, b.redtailGlass, shared.redtailGlass, 'bebop-redtail-canopy');
  join(zone, c, 'catwalk', CATWALK);
  paintMeshes(zone, p, 'bebop-hangar-paint');
  join(lock, a, 'airlock', LINING);

  // The moving parts: the gate's slats, the control box's button and lamp, the canopy, the claw arm,
  // the dog, the hanging lamp.
  const gateSlats = slats(zone);
  const box = new THREE.Group();
  box.name = 'bebop-gate-box';
  box.position.set(...LAYOUT.gateBox);
  zone.add(box);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 14), std('#B8321E', { rough: 0.45, metal: 0.1, flat: false }));
  button.rotation.x = PI / 2;
  button.position.set(0, -0.1, -0.02);
  box.add(button);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.012), new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false }));
  light.position.set(0, 0.107, -0.009);
  box.add(light);
  hitBox(box, 'bebop-gate-box-reach', 0.5, 0.7, 0.3, 0, 0, -0.1);
  const fighter = swordfish(zone, sheetMaterial);
  fighter.root.position.set(...SFO);
  const arm = clawArm(zone);
  const dog = shipDog(zone);
  const hanging = hangingLamp(zone);

  // The hangar's metal and the craft's paint worn (wear.js): grime over the vault, deck and walls,
  // paint chipped on the craft, ribs, rails and stair; glass, lamps, labels and the net left as
  // they are. Then the room's shade (shade.js), cast by all but
  // what moves: the gate's slats, its box, the canopy, the claw, the dog and the hanging lamp.
  const craft = { ...SPRAYED, grime: 0.6, chips: 0.03, relief: 0.3, scale: 2.4, mirror: 0.35, bare: '#A8A49C' };
  const fittings = { ...BRUSHED, grime: 0.5, chips: 0, relief: 0.2, mirror: 0.55 };
  const floor = { ...CHEQUER, scale: 1.4, grime: 1, chips: 0.035, relief: 0.4, low: 0.4, tint: '#FFD8B0', rough: 0.2, metal: 0.5, warm: '#F0DCC4' };
  const worn = wearZone(zone, new Map([
    [shared.plating, { ...PLATED, scale: 1.6, grime: 0.9, relief: 0.5, tint: '#FFDDB0', contrast: 1.6 }],
    [shared.underside, { ...PLATED, setStrength: [0.5, 0, 0.6], grime: 0.7, chips: 0, relief: 0, mirror: 0 }], [shared.bulkhead, { ...PAINTED, grime: 0.9 }], [shared.hangarWall, { ...PLATED, grime: 0.9 }],
    [FLOORING.plate, { ...floor, mirror: 1.2 }], [shared.deck, { ...CHEQUER, scale: 1.4, grime: 1, mirror: 0.5 }],
    [CATWALK.deck, { ...CHEQUER, grime: 0.9, chips: 0.04 }], [CATWALK.rail, { ...PAINTED, chips: 0.05, mirror: 0.4 }],
    [shared.rib, { ...PAINTED, chips: 0.03 }], [shared.vaultRib ?? null, { ...PAINTED, chips: 0.03 }], [shared.steel, { ...BRUSHED, chips: 0.03, mirror: 0.5 }], [shared.pipe, { ...PAINTED, mirror: 0.5 }],
    [shared.clamp, { ...BRUSHED, chips: 0.04 }], [shared.panel, PAINTED], [shared.jamb, { ...PAINTED, chips: 0.05 }], [shared.tread, { ...CHEQUER, grime: 0.9, chips: 0.05 }],
    [shared.stringer, PAINTED], [shared.rail, { ...PAINTED, chips: 0.05, mirror: 0.4 }], [shared.hazard, { ...PAINTED, grime: 0.95, chips: 0.04 }], [shared.nosing, { ...PAINTED, chips: 0.05 }],
    [shared.hatchGrey ?? null, BRUSHED], [shared.hatchFace, PLATED], [shared.hatchStripe, { ...PAINTED, chips: 0.04 }], [shared.hose, { ...RUBBER, chips: 0, relief: 0.25 }],
    [sheetMaterial, { ...SPRAYED, grime: 0.3, chips: 0, relief: 0.15, mirror: 0 }], [shared.shade, { ...PAINTED, chips: 0.03 }], [gateSlats.material, { ...SPRAYED, setScale: 1.7, grime: 0.35, chips: 0.015, relief: 0.3 }],
    [shared.swordfish, craft], [shared.cream, craft], [shared.khaki, craft], [shared.grey, craft], [shared.hhBody, craft], [shared.hhYellow, craft],
    [shared.hhUnder, craft], [shared.engine, { ...fittings, mirror: 0.5 }], [shared.aircraft, craft], [shared.drum, { ...PAINTED, grime: 0.9, chips: 0.05 }],
    [paintKind('paint'), craft], [paintKind('metal'), fittings], [paintKind('fur'), { ...FUR, grime: 0.2, chips: 0, relief: 0, mirror: 0 }],
  ].filter(([m]) => m)));
  // The airlock's floor and its door take the same; its walls and hatch are worn as the kit wears them.
  wearZone(lock, new Map([[FLOORING.plate, { ...floor, warm: undefined, mirror: 0.4 }], [paintKind('paint'), craft], [paintKind('metal'), fittings], [shared.frostGlass, { set: 'plastic', setScale: 0.5, setStrength: [0.8, 1.6, 1], grime: 0.45, chips: 0, relief: 0.1 }]]));
  const moving = [gateSlats, box, fighter.lid, arm, dog, hanging].flat().map((x) => (x?.isObject3D ? x : x?.root ?? x?.turret ?? x?.pivot ?? x?.group)).filter((x) => x?.isObject3D);
  occlude(zone, { skip: moving });
  // The deck mirrors the hangar itself (probe.js): its lamp bank, the craft and the open gate.
  const decks = new Set([worn?.get(FLOORING.plate), worn?.get(shared.deck)].filter(Boolean));
  if (decks.size) reflect(zone, { only: (o) => decks.has(o.material), mirror: 3, bulbs: 0.1, glow: 40, warm: '#FFC890', dim: 1, sharp: 0.8, streak: 0.12 });

  // The bank lights the parked fighter. A lower lamp reaches the tug and the
  // catwalk rail, while the blue work lights carry through the open gate.
  lamp(zone, [SF.at[0] - 0.88, 5.75, SF.at[1] + 0.92], '#FFEFDC', { power: 43, reach: 13, decay: 1.45 });
  lamp(zone, [HH.at[0] - 1.85, 4.6, HH.at[1] + 2.7], '#CFDEFF', { power: 21, reach: 13, decay: 1.55 });
  lamp(zone, [-3.05, 3.35, -1.7], '#C4D9FF', { power: 17, reach: 11, decay: 1.55 });
  const fills = { hangar: fill(zone, 0.79, '#B7B8AE', '#77715D'), airlock: fill(lock, 0.86, '#D5D9EE', '#9A858C') };

  const parts = { slats: gateSlats, button, light, canopy: fighter.lid, leaf, harpoon: arm, dog, hanging, fills, ajar: 0, lift: 0, seated: false, last: null };
  roll(gateSlats, 0);
  // An unseen speck that is always drawn: it tells the canopy whether the eye is in Spike's seat.
  const speck = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  speck.frustumCulled = false;
  speck.name = 'bebop-swordfish-eye';
  zone.add(speck);
  const eye = new THREE.Vector3();
  const seat = new THREE.Vector3(...SWORDFISH_SEAT.eye);
  speck.onBeforeRender = (renderer, scene, camera) => {
    camera.getWorldPosition(eye);
    zone.worldToLocal(eye);
    parts.seated = eye.distanceTo(seat) < 0.35;
  };
  parts.spent = { hangar: triangles(zone) - before.hangar - catwalkSpent, catwalk: catwalkSpent, airlock: triangles(lock) - before.airlock };
  return parts;
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hangar-gate',
    part: 'bebop-gate-box',
    kind: 'button',
    act: 'doors',
    label: 'Gate control: open or shut the hangar gate',
    seconds: 0.6,
    move: (p, parts) => {
      if (parts?.button) parts.button.position.z = -0.02 + 0.025 * Math.sin(PI * p);
    },
  },
  {
    id: 'hangar-swordfish',
    part: 'bebop-swordfish-canopy',
    kind: 'seat',
    act: 'sit',
    label: 'Swordfish II: climb into the cockpit',
    seconds: 1.2,
    seat: { eye: SWORDFISH_SEAT.eye, look: SWORDFISH_SEAT.look, stand: SWORDFISH_SEAT.stand },
  },
  {
    id: 'hangar-harpoon',
    part: 'bebop-hammerhead-claw',
    kind: 'lever',
    label: "Hammerhead: fire the claw",
    seconds: 2.4,
    move: (p, parts) => fire(parts, p),
  },
  {
    id: 'hangar-dog',
    part: 'bebop-hangar-dog',
    kind: 'pet',
    label: 'The dog: scratch behind his ears',
    seconds: 2.0,
    move: (p, parts) => {
      if (!parts?.dog) return;
      parts.dog.alert = span(p, 0, 0.18) * (1 - span(p, 0.75, 1));
      parts.dog.wag = span(p, 0.15, 0.3) * (1 - span(p, 0.7, 0.9));
    },
  },
];

// The gate's slats kept with the gate on the hull, `ajar` open; and the pools on the flight deck
// outside, which cockpit keeps on the hull's parts, brighter as the gate rolls up.
export function doors(ajar, parts, hull = {}) {
  for (const pool of hull.pools ?? []) pool.material.opacity = 0.16 + 0.5 * clamp(ajar);
  if (!parts?.slats) return;
  parts.ajar = ajar;
  roll(parts.slats, ajar);
}

const AMBER = new THREE.Color('#FFB23A');
const GREEN = new THREE.Color('#5BFF8E');
const RED = new THREE.Color('#FF3A24');
const DARK = new THREE.Color('#3A2A10');

// Every frame: the fills, the slats with the gate, the control box's lamp (amber shut, blinking as
// the gate moves, green open, red in orbit), the canopy lifted while the owner sits in Spike's seat,
// the dog, and the hanging lamp swaying a little.
export function idle(t, parts, drive = {}) {
  if (!parts?.slats) return;
  gateFills(parts.fills, drive);
  if (drive.where === 'porch') parts.fills.hangar.visible = true;
  const ajar = drive.ajarShown ?? drive.ajar ?? parts.ajar;
  if (ajar !== parts.ajar) doors(ajar, parts);
  let colour = AMBER;
  if (drive.outside === 'orbit') colour = RED;
  else if (ajar >= 0.99) colour = GREEN;
  else if (ajar > 0.01) colour = Math.floor(t * 4) % 2 ? AMBER : DARK;
  parts.light.material.color.copy(colour);
  const dt = clamp(t - (parts.last ?? t), 0, 0.1);
  parts.last = t;
  parts.lift = clamp(parts.lift + (parts.seated && drive.seated !== false ? 1 : -1) * (dt / 1.2));
  parts.canopy.rotation.x = -LIFT * smooth(parts.lift);
  dogIdle(parts.dog, t, drive, dt);
  parts.hanging.rotation.z = 0.025 * Math.sin(t * 0.9) + (drive.shake ?? 0) * 0.08 * Math.sin(t * 7.3);
  parts.hanging.rotation.x = 0.015 * Math.sin(t * 0.7 + 1.0);
}

///////////////
// Outside, while boarding
///////////////

// In the hull's coordinates: the gate's inner lip, a dark steel reveal just inside the opening where
// the face's skin stops short of the doorway's picture; the dark backing round the opening behind
// the face; and two pools of the hangar's light on the flight deck before the sill, which brighten as
// the gate rolls up (doors).
export function cockpit(g, m, hull = {}) {
  const into = { lip: bin(), backing: bin() };
  const [x, y0, y1, z] = [GATE.half + 0.004, GATE.low, GATE.high, FACE_Z];
  for (const s of [-1, 1]) {
    quad(into.lip, [[s * x, y0, z + 0.01], [s * x, y0, z - 0.06], [s * x, y1, z - 0.06], [s * x, y1, z + 0.01]], [-s, 0, 0]);
    quad(into.backing, [[s * x, y0 - 0.1, z - 0.06], [s * (x + 0.35), y0 - 0.1, z - 0.06], [s * (x + 0.35), y1 + 0.3, z - 0.06], [s * x, y1 + 0.3, z - 0.06]], [0, 0, 1]);
  }
  quad(into.lip, [[-x, y1 - 0.004, z + 0.01], [x, y1 - 0.004, z + 0.01], [x, y1 - 0.004, z - 0.06], [-x, y1 - 0.004, z - 0.06]], [0, -1, 0]);
  quad(into.backing, [[-x - 0.35, y1, z - 0.06], [x + 0.35, y1, z - 0.06], [x + 0.35, y1 + 0.3, z - 0.06], [-x - 0.35, y1 + 0.3, z - 0.06]], [0, 0, 1]);
  mesh(g, into.lip, std('#2E3330', { rough: 0.6, metal: 0.4 }), 'bebop-gate-lip');
  mesh(g, into.backing, basic('#0B0E10', { fog: false }), 'bebop-gate-backing');
  const pool = canvasTex(128, 128, (pen, w, h) => {
    const r = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255, 255, 255, 1)');
    r.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    r.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  });
  hull.pools = [-1, 1].map((s) => {
    const made = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshBasicMaterial({ map: pool, color: LAMPS.bank, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    made.rotation.x = -PI / 2;
    made.position.set(s * 1.3, DECK + 0.014, FACE_Z + 0.95);
    made.name = 'bebop-gate-pool';
    g.add(made);
    return made;
  });
  return {};
}
