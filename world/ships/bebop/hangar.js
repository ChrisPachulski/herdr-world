// The Bebop's hangar, as the series drew it (frames 15, 16, 19, 20, 21, 22, 39, 40): the head's own
// barrel vault behind the roll-up gate, olive-khaki plating on heavy ribs about every metre, a grey
// plate floor with big pipes along the wall feet, the bridge's underside low over the forward end and
// the bridge's housing standing in the crown above it; the bank of fourteen round lamps on its frame
// overhead; Spike's pink-crimson Swordfish II nose to the gate on its tall gear and chocks, its
// spearhead nose, round pod, long grey cannon and wings folded up in a V; Jet's grey-white Hammerhead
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
  spokes, deckPlate, gate as gateFills, surfaces, unit, hash, grime, gauge, toggles, COLOURS, LAMPS, FACE,
} from './kit.js';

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
const ROLL = 4.3;                           // the underside of the housing the slats roll up into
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
// H.rise to its crown, in 12 facets a side spaced evenly round it (so the crown is as round as the
// feet). LINE runs from the starboard foot over the crown to the port foot, each point [x, y].
const HALF = H.x[1];
const RISE = H.rise;
const STEPS = 12;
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

// A round disc of `sides` about c, facing along `axis`: a lid, a wheel's face, a lens.
function disc(into, c, axis, r, sides = 12) {
  const n = unit(axis);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(side, n);
  const at = (t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  for (let k = 0; k < sides; k += 1) tri(into, c, at((k / sides) * TAU), at(((k + 1) / sides) * TAU), n);
}

// A drum from a to b: its side and both its ends.
function drum(into, a, b, r, sides = 12) {
  rod(into, a, b, r, sides);
  disc(into, b, sub(b, a), r, sides);
  disc(into, a, sub(a, b), r, sides);
}

// A cone's side from a ring of radius ra about a to one of rb about b, shaded round; `both` adds
// its inside: a lamp's shade, a nozzle's bell.
function frustum(into, a, b, ra, rb, sides = 12, both = false) {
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
function bore(into, a, b, r, sides = 16) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const d = [k, k + 1].map((i) => [0, 1, 2].map((j) => Math.cos((i / sides) * TAU) * side[j] + Math.sin((i / sides) * TAU) * up[j]));
    const n = d.map((v) => mul(v, -1));
    quad(into, [add(a, mul(d[0], r)), add(b, mul(d[0], r)), add(b, mul(d[1], r)), add(a, mul(d[1], r))], unit(add(n[0], n[1])), undefined, [n[0], n[0], n[1], n[1]]);
  }
}

// A body lofted through `rings` in order along it, each { x, y, z, w, h, p }: a superellipse of half
// width w and half height h about [x, y] at z, p its squareness (2 round, 4 and up boxy, under 2 a
// diamond). `arc` [a0, a1] in radians keeps only that part of each ring, for a shell open below (a
// canopy, a panel over a body). Normals come from the grid, so the body shades round; its ends are
// closed while `caps` says.
function loft(into, rings, { sides = 24, arc = null, caps = [true, true] } = {}) {
  const closed = !arc;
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
function ball(into, c, r, { long = r, sides = 18, rings = 10 } = {}) {
  loft(into, Array.from({ length: rings + 1 }, (_, i) => {
    const t = (i / rings) * PI;
    const w = Math.max(0.004, Math.sin(t) * r);
    return { x: c[0], y: c[1], z: c[2] + Math.cos(t) * long, w, h: w * (r ? 1 : 0) };
  }), { sides });
}

// A tapered slab between a root edge and a tip edge (each a leading and a trailing point), `thick`
// at the root and `thin` at the tip, its faces either side of the plane they span: a wing, a fin.
function slab(into, [rl, rt], [tl, tt], thick, thin) {
  const n = unit(cross(sub(tl, rl), sub(rt, rl)));
  const off = (p, d) => add(p, mul(n, d / 2));
  const top = [off(rl, thick), off(rt, thick), off(tt, thin), off(tl, thin)];
  const bot = [off(rl, -thick), off(rt, -thick), off(tt, -thin), off(tl, -thin)];
  const middle = mul([0, 1, 2].map((d) => [...top, ...bot].reduce((s, p) => s + p[d], 0)), 1 / 8);
  quad(into, top, n);
  quad(into, bot, mul(n, -1));
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const mid = mul(add(add(top[i], top[j]), add(bot[i], bot[j])), 0.25);
    quad(into, [top[i], top[j], bot[j], bot[i]], unit(sub(mid, middle)));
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
const ovoid = (into, c, r, turn, [w, h]) => put(into, new THREE.SphereGeometry(1, w, h), c, turn, r);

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
function notch(a, c, r, n = 18) {
  const t = Math.asin(clamp(-c / r, -1, 1));
  return round(a, c, r, PI - t, t, n);
}

// A ring frame round a circle, as kit.ring has it but standing only on one side of its wall: its
// back face, which lies in the wall's plane, left off. Centre c, the plane of u and v, its face
// toward u x v; `r` to the middle of the band.
function frameRing(into, c, [u, v], r, { thick = 0.16, deep = 0.2, sides = 20 } = {}) {
  const w = unit(cross(u, v));
  const piece = (2 * r * Math.tan(PI / sides)) / 2 + thick * 0.02;
  for (let k = 0; k < sides; k += 1) {
    const a = ((k + 0.5) / sides) * TAU;
    const along = [0, 1, 2].map((d) => -Math.sin(a) * u[d] + Math.cos(a) * v[d]);
    const out = [0, 1, 2].map((d) => Math.cos(a) * u[d] + Math.sin(a) * v[d]);
    const at = add(add(c, mul(out, r * Math.cos(PI / sides))), mul(w, deep / 2));
    if (at[1] < -thick) continue;  // wholly under the floor
    block(into, at, [along, out, w], [piece, thick / 2, deep / 2], ['-w']);
  }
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
  stripes: [744, 160, 280, 96],
  oil: [0, 256, 256, 256],
  tyre: [256, 256, 256, 256],
  locker: [512, 256, 128, 256],
  crate: [640, 256, 384, 128],
  hh: [640, 384, 128, 128],
  gauges: [768, 384, 256, 128],
  outer: [0, 512, 512, 128],
  serial: [512, 512, 512, 128],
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
  words('bridge', 'BRIDGE', '#E8E0C8', 0.62, 800, '#2E3230');
  words('caution', 'CAUTION', COLOURS.hazard, 0.6);
  words('keep', 'KEEP CLEAR', COLOURS.hazard, 0.62);
  words('serial', 'HANGAR DECK  BAY 1', '#C8C2B0', 0.55);
  // Red and grey stripes, the outer hatch's worn rim (frame 40).
  cell('stripes', (w, h) => {
    pen.fillStyle = '#4C4E52';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#9E2E26';
    for (let x = -h; x < w + h; x += h * 0.9) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h * 0.5, 0);
      pen.lineTo(x + h * 0.95, 0);
      pen.lineTo(x + h * 0.45, h);
      pen.fill();
    }
    grime(pen, w, h, 0, 12, 9);
  });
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
    pen.fillStyle = '#4E4442';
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
    pen.fillStyle = 'rgba(214, 222, 226, 0.75)';
    for (let i = 0; i < 26; i += 1) {
      const [x, y] = [w * hash(i * 4.3 + 2), h * hash(i * 2.9 + 5)];
      pen.fillRect(x, y, 6 + 40 * hash(i * 1.3), 2 + 4 * hash(i * 3.7));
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

// A ring of the sheet's `name` cell round a circle, `share` of the cell's width on each of its pieces:
// the hatch's striped rim. In the plane of u and v about c, from r0 to r1, facing u x v.
function decalRing(into, name, c, [u, v], r0, r1, sides = 24, share = 1) {
  const [px, py, pw, ph] = CELLS[name];
  const [u0, u1] = [px / SHEET, (px + pw * share) / SHEET];
  const [v0, v1] = [1 - (py + ph) / SHEET, 1 - py / SHEET];
  const n = unit(cross(u, v));
  const at = (t, r) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]));
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    quad(into, [at(t0, r0), at(t1, r0), at(t1, r1), at(t0, r1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }
}

///////////////
// Paint of the hangar's own
///////////////

// The colours the shared materials do not hold: the three craft, the bench, the drum, the crate,
// the lockers, the ladder. Each is a heap; at the end every heap of a kind is joined into one mesh
// with the colour on its corners, so they cost two draw calls. [colour, shaded round].
const PAINT = {
  pink: ['#C94A64', true],         // the Swordfish II (frames 19, 20)
  pinkFlat: ['#BA4058', false],    // its flat blades
  wing: ['#D85870', false],        // its folded wings, lighter so their shaded outer faces still read pink
  gunmetal: ['#5D646D', true],     // its cannon, its engine
  dark: ['#1E2124', true],         // mouths, nozzles, wells
  strut: ['#C7C6BE', true],        // gear struts
  olive: ['#6F6C38', false],       // the oleos
  tyre: ['#1A1A1A', true],
  lavender: ['#9C9CBC', true],     // the Hammerhead (frame 21)
  lavenderFlat: ['#9092B2', false],
  lilacDark: ['#6C6C86', true],    // its keel, joints and legs
  hhPink: ['#CF5781', true],       // its pink panels
  amber: ['#B67624', true],        // its dome
  rtRed: ['#B0262E', true],        // the Redtail
  rtWhite: ['#D8D4CA', true],
  rtGlass: ['#26323F', true],
  rusty: ['#5C3B2E', true],        // the drum (frame 19)
  bench: ['#6F7478', false],       // the workbench (frame 19)
  drawer: ['#A7ABAE', false],
  crate: ['#4E4442', false],       // the crate (frame 22)
  strap: ['#8A2A22', false],
  locker: ['#6E7376', false],      // the lockers (frame 20)
  ladder: ['#2A2C2E', true],       // the ladder (frame 22)
  white: ['#E4E6E2', false],
  frost: ['#6E8CA8', true],        // the porthole door's frosted glass (frame 39)
  latch: ['#B8392C', false],       // its red latch
};
const KINDS = new Map();
function paintKind(smooth_) {
  if (!KINDS.has(smooth_)) KINDS.set(smooth_, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.18, flatShading: !smooth_ }));
  return KINDS.get(smooth_);
}
// Every heap of `heaps` ({ paint: bin }) joined into one mesh per kind in `parent`, named `name`.
function paintMeshes(parent, heaps, name) {
  const made = [];
  for (const smooth_ of [true, false]) {
    const position = [];
    const normal = [];
    const color = [];
    const c = new THREE.Color();
    for (const [paint, into] of Object.entries(heaps)) {
      const [hex, round_] = PAINT[paint] ?? [paint, true];
      if (round_ !== smooth_ || !into.position.length) continue;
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
    const made_ = new THREE.Mesh(geometry, paintKind(smooth_));
    made_.name = `${name}-${smooth_ ? 'round' : 'flat'}`;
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
  pen.fillStyle = COLOURS.vault;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i += 1) {
    const [x, y, r] = [w * hash(i * 3.3 + 1), h * hash(i * 1.7 + 4), w * (0.05 + 0.12 * hash(i * 2.9))];
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    const light = i % 3 === 0;
    stain.addColorStop(0, light ? 'rgba(170, 160, 104, 0.18)' : 'rgba(40, 36, 20, 0.2)');
    stain.addColorStop(1, light ? 'rgba(170, 160, 104, 0)' : 'rgba(40, 36, 20, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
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
  grime(pen, w, h, 0, 8, 7);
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

let ownMaterials = null;
function materials() {
  ownMaterials ??= {
    plating: painted(plating, [256, 128], { rough: 0.8, metal: 0.2, bump: 0.012 }),
    bulkhead: painted(bulkhead, [256, 256], { rough: 0.7, metal: 0.2, bump: 0.01 }),
    net: painted(chainLink, [32, 32], { rough: 0.5, metal: 0.5, alpha: true }),
  };
  return ownMaterials;
}

///////////////
// The vault, its walls and the bridge's housing
///////////////

// The skin: each facet of the section the length of the hangar, those over the bridge's housing only
// aft of it; its uv round the arch and along it in metres of the plating.
function vaultSkin(into) {
  for (let i = 0; i < LINE.length - 1; i += 1) {
    const [a, b] = [LINE[i], LINE[i + 1]];
    const n = unit([b[1] - a[1], -(b[0] - a[0]), 0]);
    const facing = dot(n, [-(a[0] + b[0]), RISE - (a[1] + b[1]), 0]) >= 0 ? n : mul(n, -1);
    const fore = overBridge(i) ? U.z[1] : H.fore;
    const uv = (s, z) => [s / TILE[0], z / TILE[1]];
    quad(into, [[a[0], a[1], fore], [b[0], b[1], fore], [b[0], b[1], H.aft], [a[0], a[1], H.aft]], facing, [uv(ALONG[i], fore), uv(ALONG[i + 1], fore), uv(ALONG[i + 1], H.aft), uv(ALONG[i], H.aft)], [facing, facing, facing, facing]);
  }
}

// The heavy ribs round the vault about every metre, 0.18 proud and 0.2 wide; only their inner face
// and their two sides are drawn. Left out where they would stand inside the bridge's housing.
function vaultRibs(into) {
  const [deep, wide] = [0.18, 0.2];
  for (const z of RIBS) {
    for (let i = 0; i < LINE.length - 1; i += 1) {
      if (overBridge(i) && z > U.z[1] - 0.15) continue;
      const [a, b] = [LINE[i], LINE[i + 1]];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const along = unit([b[0] - a[0], b[1] - a[1], 0]);
      const toward = unit([-mid[0], RISE * 0.4 - mid[1], 0]);
      const out = dot(toward, [-along[1], along[0], 0]) >= 0 ? [-along[1], along[0], 0] : [along[1], -along[0], 0];
      block(into, [mid[0] + (out[0] * deep) / 2, mid[1] + (out[1] * deep) / 2, z], [along, out, [0, 0, 1]], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 0.012, deep / 2, wide / 2], ['-v', '+u', '-u']);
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
  plate(b.plating, plan, U.low, -1);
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
    block(b.jamb, [s * (OPEN.half + 0.08), ROLL / 2, -0.11], AXES, [0.08, ROLL / 2, 0.09], ['+w']);
    block(b.rib, [s * (OPEN.half + 0.24), U.low / 2, -0.1], AXES, [0.08, U.low / 2, 0.08], ['+w']);
  }
  block(b.panel, [0, (ROLL + U.low) / 2, -0.22], AXES, [OPEN.half + 0.3, (U.low - ROLL) / 2, 0.2], ['+v', '+w']);
  block(b.rib, [0, ROLL + 0.03, -0.43], AXES, [OPEN.half + 0.3, 0.03, 0.02], ['+w']);
  const [x, y, z] = LAYOUT.gateBox;
  block(b.steel, [x, y, z + 0.08], AXES, [0.2, 0.28, 0.07], ['+w']);
  block(b.rib, [x, y, z + 0.11], AXES, [0.23, 0.31, 0.04], ['+w']);
  decal(b.label, 'gateFace', [x, y, z + 0.009], [-1, 0, 0], [0, 1, 0], 0.34, 0.5);
  pipe(b.pipe, [[x + 0.12, y + 0.28, z + 0.08], [x + 0.12, U.low - 0.2, z + 0.08], [x + 0.12, U.low - 0.2, -0.3]], 0.025, 5);
  // Small blue-white lamps up the face of the second rib on both sides, to its shoulders (frame 16).
  const z0 = RIBS[2] + 0.104;
  for (const s of [-1, 1]) for (let y = 0.6; y < 6.6; y += 0.4) disc(b.cool, [s * (wallX(y) - 0.09), y, z0], [0, 0, 1], 0.065, 10);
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

// Fourteen round lamps, two rows of seven, in cups in a dark frame hung from the crown and tipped
// toward the aisle (frame 19); two of them dark. Their two lights hang under it.
function lampBank(b) {
  const tip = 0.3;
  const across = [Math.cos(tip), Math.sin(tip), 0];
  const down = [Math.sin(tip), -Math.cos(tip), 0];
  const along = [0, 0, 1];
  const c = BANK.at;
  const [wide, long] = [(BANK.rows * BANK.pitch) / 2 + 0.12, (BANK.cols * BANK.pitch) / 2 + 0.12];
  block(b.rib, c, [across, down, along], [wide, 0.07, long]);
  block(b.panel, add(c, mul(down, 0.075)), [across, down, along], [wide - 0.06, 0.006, long - 0.06]);
  for (let r = 0; r < BANK.rows; r += 1) {
    for (let k = 0; k < BANK.cols; k += 1) {
      const at = add(add(c, mul(across, (r - (BANK.rows - 1) / 2) * BANK.pitch)), mul(along, (k - (BANK.cols - 1) / 2) * BANK.pitch));
      const face_ = add(at, mul(down, 0.09));
      frustum(b.shade, add(at, mul(down, 0.06)), add(at, mul(down, 0.16)), 0.25, 0.28, 12, true);
      disc([3, 9].includes(r * BANK.cols + k) ? b.panel : b.bulb, face_, down, 0.24, 14);
    }
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const at = add(add(c, mul(across, s * (wide - 0.05))), mul(along, e * (long - 0.1)));
    rod(b.rib, at, [at[0], roofY(at[0]) - 0.02, at[2]], 0.025, 5);
  }
}

///////////////
// Spike's Swordfish II
///////////////

// At 0.85 of true size, nose to the gate (frames 19, 20): the pink-crimson spearhead of a nose rising
// to a horn before the cockpit, the round pod under the cockpit, the long grey cannon along its port
// side reaching out past the nose, the body behind it to the big grey engine, the two wings folded up
// over it in a V with a spearhead barb and a fin at each tip, the gear tall on its chocks. Built in
// its own measures, nose toward +z, then moved to its bay. The canopy is built apart, on its hinge.
const SFO = [SF.at[0], 0, SF.at[1]];
const sw = ([x, y, z]) => [SFO[0] + x, y, SFO[2] + z];
const swAt = (rings) => rings.map((r) => ({ ...r, x: SFO[0] + (r.x ?? 0), z: SFO[2] + r.z }));
const SW_EYE = SWORDFISH_SEAT.eye[2] - SFO[2];  // the seated eye along the body
const POD = { c: [0, 1.42, 2.0], r: 0.62 };     // the small round pod slung under the cockpit
const RIM = 2.45;                               // the cockpit's sill
const CANOPY = { front: 3.0, back: 1.7 };

function swordfish(p, b) {
  // The round pod, and the cockpit's tub over its forward half, flowing into the nose.
  ball(p.pink, sw(POD.c), POD.r * 0.86, { long: POD.r * 0.98, sides: 22, rings: 12 });
  loft(p.pink, swAt([
    { z: 1.35, y: 2.0, w: 0.3, h: 0.3, p: 2.4 },
    { z: 1.6, y: 2.0, w: 0.5, h: 0.45, p: 2.6 },
    { z: 2.4, y: 2.0, w: 0.55, h: 0.45, p: 2.8 },
    { z: 3.0, y: 2.0, w: 0.5, h: 0.48, p: 2.4 },
  ]), { sides: 20, caps: [true, false] });
  // The spearhead nose: a broad flat blade, far wider than it is deep, flaring out past the pod and
  // drawing in to its point, lens-shaped in section (frames 16, 19, 22).
  loft(p.pink, swAt([
    { z: 3.0, y: 2.0, w: 0.5, h: 0.48, p: 2.4 },
    { z: 3.3, y: 2.08, w: 1.45, h: 0.2, p: 1.5 },
    { z: 4.0, y: 2.2, w: 1.55, h: 0.14, p: 1.4 },
    { z: 4.7, y: 2.34, w: 0.95, h: 0.1, p: 1.3 },
    { z: 5.45, y: 2.5, w: 0.005, h: 0.005, p: 2 },
  ]), { sides: 16, caps: [false, true] });
  // The spearhead's barbs, swept back from its widest corners along the tub, and the panel lines
  // scored down its top (frame 20).
  for (const s of [-1, 1]) {
    slab(p.pinkFlat, [sw([s * 1.2, 2.12, 3.6]), sw([s * 0.5, 2.1, 3.0])], [sw([s * 1.05, 2.06, 2.15]), sw([s * 0.98, 2.06, 2.25])], 0.1, 0.03);
    rod(p.dark, sw([s * 0.62, 2.29, 3.25]), sw([s * 0.3, 2.45, 5.0]), 0.01, 3);
    rod(p.dark, sw([s * 1.05, 2.23, 3.55]), sw([s * 0.62, 2.36, 4.55]), 0.01, 3);
    rod(p.dark, sw([s * 0.25, 2.31, 3.2]), sw([s * 0.25, 2.31, 3.75]), 0.01, 3);
    // The round lamp on the side of the tub, ahead of the canopy, in its dark rim.
    disc(p.dark, sw([s * 0.505, 2.02, 2.55]), [s, 0, 0], 0.15, 14);
    disc(p.strut, sw([s * 0.515, 2.02, 2.55]), [s, 0, 0], 0.1, 14);
  }
  // The horn before the canopy, and the keel ridge under the nose.
  slab(p.pinkFlat, [sw([0, 2.4, 3.0]), sw([0, 2.4, 3.55])], [sw([0, 2.78, 3.05]), sw([0, 2.78, 3.15])], 0.1, 0.04);
  slab(p.pinkFlat, [sw([0, 1.56, 2.9]), sw([0, 1.76, 4.4])], [sw([0, 1.42, 2.95]), sw([0, 1.5, 3.7])], 0.08, 0.05);
  // The body aft of the pod to the engine, narrow and deep under the wings' hinges, and the spine
  // where they hinge.
  loft(p.pink, swAt([
    { z: 1.4, y: 1.78, w: 0.36, h: 0.42, p: 3.2 },
    { z: 0.4, y: 1.82, w: 0.34, h: 0.44, p: 3.4 },
    { z: -0.9, y: 1.82, w: 0.34, h: 0.42, p: 3.4 },
    { z: -2.1, y: 1.66, w: 0.4, h: 0.42, p: 3.2 },
    { z: -2.7, y: 1.5, w: 0.48, h: 0.42, p: 3 },
  ]), { sides: 22 });
  loft(p.pink, swAt([
    { z: 1.0, y: 2.1, w: 0.12, h: 0.08, p: 2.4 },
    { z: 0.2, y: 2.18, w: 0.5, h: 0.16, p: 3 },
    { z: -1.9, y: 2.16, w: 0.5, h: 0.16, p: 3 },
    { z: -2.6, y: 2.0, w: 0.2, h: 0.08, p: 2.4 },
  ]), { sides: 16 });
  // The big grey engine aft, its intake ring forward and the dark bell of its nozzle.
  loft(p.pink, swAt([
    { z: -2.4, y: 1.45, w: 0.6, h: 0.6, p: 2 },
    { z: -2.6, y: 1.45, w: 0.82, h: 0.82, p: 2 },
    { z: -4.1, y: 1.45, w: 0.84, h: 0.84, p: 2 },
    { z: -4.3, y: 1.45, w: 0.76, h: 0.76, p: 2 },
  ]), { sides: 24, caps: [false, false] });
  frustum(p.dark, sw([0, 1.45, -4.3]), sw([0, 1.45, -4.7]), 0.7, 0.62, 20, true);
  disc(p.dark, sw([0, 1.45, -4.35]), [0, 0, -1], 0.7, 20);
  disc(p.gunmetal, sw([0, 1.45, -4.4]), [0, 0, -1], 0.24, 12);
  // The wings, folded up over the body in a V from their hinges on the spine: the port one raked
  // forward and the starboard one aft, so from either side they cross in an X (frames 19, 20). Each
  // is a thick blade narrowing to its tip, then a spearhead that flares and runs to a point, with a
  // fin turned out from its trailing corner; the hinge drums with their round caps. Everything over
  // the bridge's underside stays aft of its edge (local z 1.57), so no point runs into the housing.
  for (const s of [-1, 1]) {
    const lean = [s * Math.sin(0.45), Math.cos(0.45), 0];
    const rake = s > 0 ? 1.2 : -1.6;                       // the tip's shift along the body
    const rootL = [s * 0.42, 2.2, 0.75];
    const rootT = [s * 0.42, 2.2, -2.25];
    const tipC = add(add([s * 0.42, 2.2, -0.8], mul(lean, 3.4)), [0, 0, rake]);
    const along = unit(add(mul(lean, 3.4), [0, 0, rake]));
    const [tipL, tipT] = [add(tipC, [0, 0, 0.5]), add(tipC, [0, 0, -0.5])];
    const [flareL, flareT] = [add(add(tipC, mul(along, 0.3)), [0, 0, 0.9]), add(add(tipC, mul(along, 0.3)), [0, 0, -0.9])];
    const point = add(tipC, mul(along, 1.1 + 0.25 * Math.sign(rake)));
    slab(p.wing, [sw(rootL), sw(rootT)], [sw(tipL), sw(tipT)], 0.16, 0.1);
    slab(p.wing, [sw(tipL), sw(tipT)], [sw(flareL), sw(flareT)], 0.16, 0.12);
    slab(p.wing, [sw(flareL), sw(flareT)], [sw(add(point, [0, 0, 0.02])), sw(add(point, [0, 0, -0.02]))], 0.12, 0.02);
    slab(p.pinkFlat, [sw(add(tipT, mul(along, -0.5))), sw(tipT)], [sw(add(tipT, [s * 0.45, -0.25, -0.3])), sw(add(tipT, [s * 0.45, -0.1, -0.5]))], 0.08, 0.03);
    // The barbs on the trailing edge, each a hooked tooth swept aft, so the panel reads barbed.
    for (const f of [0.3, 0.62]) {
      const edge = mix(rootT, tipT, f);
      slab(p.wing, [sw(add(edge, mul(along, -0.32))), sw(add(edge, mul(along, 0.04)))], [sw(add(edge, [0, 0, -0.55])), sw(add(edge, [0, 0.03, -0.6]))], 0.1, 0.02);
    }
    rod(p.dark, sw(add(rootL, mul(lean, 0.3))), sw(add(tipL, mul(along, -0.2))), 0.02, 4);
    rod(p.dark, sw(add(rootT, mul(lean, 0.3))), sw(add(tipT, mul(along, -0.2))), 0.02, 4);
    drum(p.gunmetal, sw([s * 0.42, 2.2, 0.45]), sw([s * 0.42, 2.2, -2.05]), 0.12, 10);
    disc(p.gunmetal, sw([s * 0.56, 2.05, -0.9]), [s, 0, 0], 0.2, 14);
  }
  // The long grey cannon under the nose (frames 19, 20): its bulbous breech coming out of the pod's
  // front, a collar where it narrows, the barrel run out under the blade past its point, the muzzle.
  loft(p.gunmetal, swAt([
    { z: 2.2, y: 1.2, w: 0.2, h: 0.2 },
    { z: 2.6, y: 1.2, w: 0.27, h: 0.25, p: 2.3 },
    { z: 3.2, y: 1.21, w: 0.26, h: 0.24, p: 2.3 },
    { z: 3.5, y: 1.22, w: 0.15, h: 0.15 },
  ]), { sides: 16, caps: [false, false] });
  drum(p.dark, sw([0, 1.22, 3.42]), sw([0, 1.22, 3.56]), 0.165, 14);
  frustum(p.gunmetal, sw([0, 1.22, 3.5]), sw([0, 1.32, 5.55]), 0.11, 0.08, 10);
  drum(p.gunmetal, sw([0, 1.32, 5.5]), sw([0, 1.33, 5.8]), 0.1, 10);
  disc(p.dark, sw([0, 1.33, 5.801]), [0, 0, 1], 0.05, 8);
  // The cockpit's sill and its dark well, the panel's hood at its bow with Spike's gauges on its face
  // toward his eye, the stick.
  const rim = Array.from({ length: 25 }, (_, k) => {
    const t = (k / 24) * TAU;
    return sw([Math.sin(t) * 0.44, RIM + 0.02, (CANOPY.front + CANOPY.back) / 2 + Math.cos(t) * ((CANOPY.front - CANOPY.back) / 2)]);
  });
  pipe(p.dark, rim, 0.045, 5);
  loft(p.dark, swAt([
    { z: CANOPY.front - 0.05, y: RIM + 0.012, w: 0.08, h: 0.002 },
    { z: 2.6, y: RIM + 0.012, w: 0.4, h: 0.002 },
    { z: 2.0, y: RIM + 0.012, w: 0.42, h: 0.002 },
    { z: CANOPY.back + 0.05, y: RIM + 0.012, w: 0.1, h: 0.002 },
  ]), { sides: 16, arc: [0, PI], caps: [false, false] });
  const tilt = [[1, 0, 0], unit([0, 1, 0.5]), unit([0, -0.5, 1])];
  const hood = [0, RIM + 0.14, SW_EYE + 0.46];  // high enough that the seated eye sees the whole face
  block(p.dark, sw(hood), tilt, [0.34, 0.09, 0.05]);
  decal(b.label, 'swordPanel', sw(add(hood, mul(tilt[2], -0.056))), [-1, 0, 0], tilt[1], 0.66, 0.165);
  rod(p.dark, sw([0, RIM - 0.1, SW_EYE + 0.22]), sw([0, RIM + 0.15, SW_EYE + 0.26]), 0.016, 5);
  // The gear, tall: the nose leg under the pod and the two main legs under the engine, white-grey
  // struts with olive oleos, their wheels, and hazard chocks before and behind every wheel.
  for (const [x, z, r, top] of [[0, 2.45, 0.2, 0.9], [-0.6, -3.3, 0.26, 1.1], [0.6, -3.3, 0.26, 1.1]]) {
    rod(p.strut, sw([x, top, z]), sw([x * 1.05, r + 0.25, z]), 0.055, 8);
    rod(p.olive, sw([x * 1.05, r + 0.55, z]), sw([x * 1.05, r + 0.08, z]), 0.075, 8);
    rod(p.strut, sw([x * 0.5, top - 0.05, z + (x ? 0.55 : -0.5)]), sw([x * 1.05, r + 0.5, z]), 0.03, 6);
    for (const e of [-1, 1]) drum(p.tyre, sw([x * 1.05 + e * 0.07 - 0.05, r, z]), sw([x * 1.05 + e * 0.07 + 0.05, r, z]), r, 14);
  }
}

// The chocks, in the floor's hazard paint (frames 19, 20).
function chocks(b) {
  for (const [x, z, r] of [[0, 2.45, 0.2], [-0.6, -3.3, 0.26], [0.6, -3.3, 0.26]]) {
    for (const e of [-1, 1]) {
      const at = sw([x * 1.05, 0.09, z + e * (r + 0.13)]);
      block(b.hazard, at, [[1, 0, 0], unit([0, 1, -e * 0.6]), unit([0, e * 0.6, 1])], [0.2, 0.09, 0.07]);
    }
  }
}

// The canopy on its hinge at the back of the sill: a brown-tinted bubble (frame 20), its frame (the
// sill ring, a bow over the middle and a spine), built about the hinge so it lifts its front up.
function canopy(zone) {
  const hinge = new THREE.Group();
  hinge.name = 'bebop-swordfish-canopy';
  const at = sw([0, RIM, CANOPY.back]);
  hinge.position.set(...at);
  zone.add(hinge);
  const shape = [[CANOPY.front, 0.05, 0.05], [2.8, 0.3, 0.42], [2.5, 0.42, 0.66], [2.2, 0.44, 0.74], [1.95, 0.4, 0.62], [CANOPY.back, 0.28, 0.32]];
  const local = (x, y, z) => [x, y - RIM, z - CANOPY.back];
  const glass = bin();
  const frame = paints();
  loft(glass, shape.map(([z, w, h]) => ({ z: z - CANOPY.back, y: 0, w, h })), { sides: 18, arc: [0, PI], caps: [false, false] });
  for (const s of [-1, 1]) pipe(frame.pink, shape.map(([z, w]) => local(s * w, RIM + 0.01, z)), 0.03, 4);
  pipe(frame.pink, Array.from({ length: 9 }, (_, k) => local(Math.cos((k / 8) * PI) * 0.445, RIM + Math.sin((k / 8) * PI) * 0.745, 2.2)), 0.025, 4);
  pipe(frame.pink, shape.map(([z, , h]) => local(0, RIM + h + 0.006, z)), 0.014, 4);
  const clear = std('#9A7240', { rough: 0.08, metal: 0.3, opacity: 0.45, side: THREE.DoubleSide, flat: false });
  clear.depthWrite = false;
  mesh(hinge, glass, clear, 'bebop-swordfish-canopy-glass');
  paintMeshes(hinge, frame, 'bebop-swordfish-canopy-frame');
  hitBox(hinge, 'bebop-swordfish-canopy-reach', 1.2, 1.1, 1.8, 0, 0.4, 0.6);
  return hinge;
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
  // The dome and its collar.
  ball(p.amber, hh([0, 1.3, 3.75]), 0.72, { sides: 20, rings: 10 });
  loft(p.lilacDark, hhAt([
    { z: 3.55, y: 1.35, w: 0.8, h: 0.78 },
    { z: 3.35, y: 1.38, w: 0.92, h: 0.86, p: 2.4 },
    { z: 3.1, y: 1.42, w: 0.95, h: 0.8, p: 2.6 },
  ]), { sides: 22, caps: [false, false] });
  // The hull.
  loft(p.lavender, hhAt([
    { z: 3.2, y: 1.45, w: 0.9, h: 0.72, p: 3 },
    { z: 2.6, y: 1.45, w: 1.02, h: 0.74, p: 3.2 },
    { z: -1.6, y: 1.45, w: 1.02, h: 0.74, p: 3.2 },
    { z: -2.8, y: 1.42, w: 0.86, h: 0.64, p: 3 },
    { z: -3.9, y: 1.4, w: 0.7, h: 0.5, p: 2.8 },
  ]), { sides: 24 });
  // The pods down each flank, their pink panels, their grab handles; the pylons that hold them.
  for (const s of [-1, 1]) {
    const x = s * 1.48;
    loft(p.lavender, hhAt([
      { x, z: 2.65, y: 1.15, w: 0.12, h: 0.14 },
      { x, z: 2.45, y: 1.15, w: 0.4, h: 0.48 },
      { x, z: 1.9, y: 1.15, w: 0.52, h: 0.62, p: 2.4 },
      { x, z: -2.4, y: 1.15, w: 0.5, h: 0.6, p: 2.4 },
      { x, z: -3.3, y: 1.15, w: 0.34, h: 0.4 },
      { x, z: -3.55, y: 1.15, w: 0.08, h: 0.08 },
    ]), { sides: 20 });
    loft(p.hhPink, hhAt([
      { x, z: 1.5, y: 1.15, w: 0.535, h: 0.635, p: 2.4 },
      { x, z: -0.5, y: 1.15, w: 0.535, h: 0.635, p: 2.4 },
    ]), { sides: 20, arc: s > 0 ? [-0.9, 0.7] : [PI - 0.7, PI + 0.9], caps: [false, false] });
    for (const z of [0.4, -1.6]) {
      const o = s * 2.04;
      rod(p.strut, hh([o, 1.45, z + 0.25]), hh([o, 1.45, z - 0.25]), 0.03, 6);
      for (const e of [-0.25, 0.25]) rod(p.strut, hh([o, 1.45, z + e]), hh([o - s * 0.1, 1.45, z + e]), 0.022, 4);
    }
    block(p.lilacDark, hh([s * 0.98, 1.3, 0.2]), AXES, [0.12, 0.2, 1.4]);
    // A leg forward and aft under each pod, on its pad.
    for (const z of [1.6, -2.4]) {
      rod(p.lilacDark, hh([x, 0.7, z]), hh([x + s * 0.15, 0.1, z + 0.15]), 0.06, 6);
      drum(p.lilacDark, hh([x + s * 0.15, 0.0, z + 0.15]), hh([x + s * 0.15, 0.08, z + 0.15]), 0.17, 10);
    }
    // A nozzle at the back of each pod.
    frustum(p.dark, hh([x, 1.15, -3.45]), hh([x, 1.15, -3.75]), 0.15, 0.2, 10, true);
  }
  // The keel under it, two nozzles aft, a hatch and a lamp on top, its number plate.
  block(p.lilacDark, hh([0, 0.72, 0.2]), AXES, [0.55, 0.08, 2.4]);
  for (const s of [-1, 1]) {
    frustum(p.dark, hh([s * 0.32, 1.4, -3.85]), hh([s * 0.32, 1.4, -4.3]), 0.24, 0.3, 12, true);
    disc(p.dark, hh([s * 0.32, 1.4, -3.9]), [0, 0, -1], 0.24, 12);
  }
  block(p.lavenderFlat, hh([0, 2.19, 0.6]), AXES, [0.45, 0.03, 0.8]);
  block(p.lilacDark, hh([0, 2.2, -1.6]), AXES, [0.28, 0.04, 0.28]);
  disc(b.bulb, hh([0, 1.62, 4.47]), [0, 0, 1], 0.06, 8);
  decal(b.label, 'hh', hh([-0.99, 1.75, 1.4]), [0, 0, -1], [0, 1, 0], 0.3, 0.3);
  decal(b.label, 'hh', hh([0.99, 1.75, 1.4]), [0, 0, 1], [0, 1, 0], 0.3, 0.3);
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
  block(p.gunmetal, [0, 0.22, 0.05], AXES, [0.16, 0.12, 0.22]);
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
  block(shape.lilacDark, [0, 0.03, 0.18], AXES, [0.035, 0.03, 0.18]);
  block(shape.lilacDark, [0, -0.03, 0.38], [[1, 0, 0], unit([0, 1, 0.8]), unit([0, -0.8, 1])], [0.03, 0.03, 0.09]);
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

function redtail(p) {
  loft(p.rtRed, rtAt([
    { z: 2.25, y: 1.2, w: 0.02, h: 0.02 },
    { z: 1.8, y: 1.22, w: 0.26, h: 0.24 },
    { z: 0.9, y: 1.28, w: 0.46, h: 0.42, p: 2.3 },
    { z: -0.6, y: 1.3, w: 0.5, h: 0.46, p: 2.4 },
    { z: -1.5, y: 1.34, w: 0.38, h: 0.36 },
    { z: -1.95, y: 1.38, w: 0.16, h: 0.16 },
  ]), { sides: 20 });
  loft(p.rtGlass, rtAt([
    { z: 1.35, y: 1.6, w: 0.08, h: 0.06 },
    { z: 1.0, y: 1.6, w: 0.3, h: 0.3 },
    { z: 0.2, y: 1.62, w: 0.32, h: 0.36 },
    { z: -0.35, y: 1.62, w: 0.12, h: 0.12 },
  ]), { sides: 16, arc: [0, PI], caps: [false, false] });
  for (const s of [-1, 1]) {
    const x = s * 0.98;
    loft(p.rtWhite, rtAt([
      { x, z: 0.95, y: 1.05, w: 0.1, h: 0.1 },
      { x, z: 0.75, y: 1.05, w: 0.28, h: 0.28 },
      { x, z: -1.6, y: 1.05, w: 0.3, h: 0.3 },
      { x, z: -1.95, y: 1.05, w: 0.24, h: 0.24 },
    ]), { sides: 16, caps: [true, false] });
    loft(p.rtRed, rtAt([{ x, z: -0.2, y: 1.05, w: 0.305, h: 0.305 }, { x, z: -0.6, y: 1.05, w: 0.305, h: 0.305 }]), { sides: 16, caps: [false, false] });
    frustum(p.dark, rt([x, 1.05, -1.9]), rt([x, 1.05, -2.2]), 0.2, 0.25, 12, true);
    frustum(p.gunmetal, rt([x, 1.05, 0.9]), rt([x * 0.8, 1.0, 2.3]), 0.1, 0.025, 8);
    slab(p.rtRed, [rt([s * 0.4, 1.2, 0.3]), rt([s * 0.4, 1.2, -1.2])], [rt([s * 0.8, 1.08, 0.1]), rt([s * 0.8, 1.08, -1.0])], 0.1, 0.08);
  }
  // The tail boom rising aft, its red fin and two small planes.
  frustum(p.rtRed, rt([0, 1.45, -1.5]), rt([0, 2.35, -2.3]), 0.14, 0.07, 10);
  slab(p.rtRed, [rt([0, 1.9, -1.75]), rt([0, 2.2, -2.3])], [rt([0, 2.85, -2.05]), rt([0, 2.95, -2.35])], 0.06, 0.03);
  for (const s of [-1, 1]) slab(p.rtWhite, [rt([0, 2.3, -2.0]), rt([0, 2.35, -2.32])], [rt([s * 0.55, 2.25, -2.15]), rt([s * 0.55, 2.28, -2.3])], 0.04, 0.03);
  // The legs.
  for (const [x, z] of [[0, 1.4], [-0.98, -1.2], [0.98, -1.2]]) {
    rod(p.strut, rt([x, x ? 0.8 : 1.0, z]), rt([x * 1.05, 0.08, z]), 0.04, 6);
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
  block(p.bench, [cx, top - 0.03, cz], AXES, [hx, 0.03, hz]);
  for (const x of [cx - hx + 0.04, cx + hx - 0.04]) for (const z of [cz - hz + 0.04, cz + hz - 0.04]) cube(p.bench, 0.05, top - 0.06, 0.05, x, (top - 0.06) / 2, z);
  block(p.bench, [cx, top - 0.2, cz], AXES, [hx - 0.04, 0.13, hz - 0.05]);
  for (let k = 0; k < 3; k += 1) {
    const z = cz - hz + 0.05 + ((2 * hz - 0.1) * (k + 0.5)) / 3;
    block(p.drawer, [cx + hx - 0.03, top - 0.2, z], AXES, [0.012, 0.1, (2 * hz - 0.1) / 6 - 0.03]);
    block(p.dark, [cx + hx - 0.015, top - 0.19, z], AXES, [0.01, 0.012, 0.08]);
  }
  block(p.bench, [cx, 0.2, cz], AXES, [hx - 0.04, 0.015, hz - 0.05]);
  cube(p.crate, 0.4, 0.26, 0.5, cx - 0.05, 0.345, cz + 0.4);
  // The lamp: a stand, an arm, a white tube tipped toward the bench.
  const foot = [cx - 0.12, top, cz + hz - 0.15];
  drum(p.dark, foot, add(foot, [0, 0.03, 0]), 0.07, 10);
  rod(p.dark, foot, add(foot, [0.05, 0.42, -0.05]), 0.012, 4);
  rod(b.bulb, add(foot, [0.05, 0.42, -0.05]), add(foot, [0.22, 0.36, -0.3]), 0.022, 6);
}

// The rusty drum forward of the bench (frame 19): tall, round-topped, banded.
function rustyDrum(p) {
  const [x, z] = DRUM.at;
  const r = DRUM.r;
  rod(p.rusty, [x, 0, z], [x, 1.45, z], r, 18);
  for (const y of [0.35, 1.1]) rod(p.dark, [x, y - 0.02, z], [x, y + 0.02, z], r + 0.012, 18);
}

// The drum's domed top, as a stack of rings shrinking up to its crown.
function drumTop(p) {
  const [x, z] = DRUM.at;
  const r = DRUM.r;
  const cut = 5;
  for (let k = 0; k < cut; k += 1) {
    const [a0, a1] = [(k / cut) * (PI / 2), ((k + 1) / cut) * (PI / 2)];
    frustum(p.rusty, [x, 1.45 + 0.24 * Math.sin(a0), z], [x, 1.45 + 0.24 * Math.sin(a1), z], r * Math.cos(a0), Math.max(0.002, r * Math.cos(a1)), 18);
  }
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
    paintMeshes(group, h, name);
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
      put(h.tan, new THREE.ConeGeometry(0.045, 0.12, 8), [0, 0.06, 0], [0, 0, 0], [1, 1, 0.5]);
      put(h.white, new THREE.ConeGeometry(0.026, 0.07, 6), [0, 0.04, 0.012], [0, 0, 0], [1, 1, 0.3]);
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
  const head = [-6.12, 5.45];
  const at = (y) => (y <= knee ? foot : foot + ((head[0] - foot) * (y - knee)) / (head[1] - knee));
  for (const e of [-0.24, 0.24]) pipe(p.ladder, [[foot, 0, z + e], [foot, knee, z + e], [head[0], head[1], z + e]], 0.024, 6);
  for (let y = 0.3; y < head[1] - 0.1; y += 0.3) rod(p.ladder, [at(y), y, z - 0.24], [at(y), y, z + 0.24], 0.016, 5);
  for (const y of [1.2, 3.6]) for (const e of [-0.24, 0.24]) rod(p.ladder, [at(y), y, z + e], [-wallX(y) + 0.02, y, z + e], 0.018, 4);
  // The hatch on the vault over it: a frame, a plate door, a handle.
  const [a, c] = [ARC[6], ARC[7]].map(([x, y]) => [-x, y]);
  const along = unit([c[0] - a[0], c[1] - a[1], 0]);
  const inward = along[1] * 1 > 0 ? unit([along[1], -along[0], 0]) : unit([-along[1], along[0], 0]);
  const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z];
  block(p.ladder, add(mid, mul(inward, 0.06)), [along, inward, [0, 0, 1]], [0.46, 0.05, 0.33]);
  block(p.locker, add(mid, mul(inward, 0.1)), [along, inward, [0, 0, 1]], [0.37, 0.02, 0.27]);
  rod(p.strut, add(add(mid, mul(inward, 0.14)), mul(along, -0.2)), add(add(mid, mul(inward, 0.14)), mul(along, 0.2)), 0.02, 4);
  // The crate: dark, two red straps over it, a handle plate and a dial lock on its face (frame 22).
  const [kx, kz] = CRATE.at;
  const [ex, ez] = CRATE.half;
  const tall = 0.95;
  cube(p.crate, ex * 2, tall, ez * 2, kx, tall / 2, kz);
  for (const dz of [-ez * 0.5, ez * 0.5]) {
    cube(p.strap, ex * 2 + 0.02, 0.012, 0.07, kx, tall + 0.006, kz + dz, ['-v']);
    for (const s of [-1, 1]) cube(p.strap, 0.012, tall, 0.07, kx + s * (ex + 0.006), tall / 2, kz + dz, [s > 0 ? '-u' : '+u']);
  }
  block(p.strut, [kx + ex + 0.012, tall * 0.62, kz], AXES, [0.012, 0.05, 0.16], ['-u']);
  disc(p.strut, [kx + ex + 0.006, tall * 0.4, kz + 0.2], [1, 0, 0], 0.06, 10);
  decal(b.label, 'crate', [kx + ex + 0.004, tall * 0.82, kz], [0, 0, -1], [0, 1, 0], 0.36, 0.12);
  // The cage: posts and rails round a chain-link mesh, crates in it.
  const [gx, gz] = CAGE.at;
  const [hx, hz] = CAGE.half;
  const high = 1.7;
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
  for (const dz of [-0.2, 0.2]) cube(p.strap, 0.012, high - 0.1, 0.05, gx + hx - 0.01, high / 2, gz + dz, ['-u']);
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
  ball(glowing, [0, y - arm, 0], 0.15, { sides: 12, rings: 8 });
  mesh(pivot, glowing, basic('#EAF2F4'), 'bebop-hangar-hanging-lamp-ball');
  lamp(pivot, [0, y - arm - 0.1, 0], LAMPS.cool, { power: 7, reach: 9, decay: 1.3 });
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
  cube(p.locker, x1 - x0, tall, z0 - z1, (x0 + x1) / 2, tall / 2, (z0 + z1) / 2);
  const n = Math.round((z0 - z1) / 0.7);
  for (let k = 0; k < n; k += 1) {
    const z = z0 - ((z0 - z1) * (k + 0.5)) / n;
    decal(b.label, 'locker', [x0 - 0.004, 1.05, z], [0, 0, 1], [0, 1, 0], (z0 - z1) / n - 0.04, 1.85);
    block(p.strut, [x0 - 0.02, 1.05, z + ((z0 - z1) / n) * 0.3], AXES, [0.02, 0.09, 0.012]);
  }
  cube(p.dark, 0.04, 0.1, z0 - z1, x0 - 0.02, 0.05, (z0 + z1) / 2);
}

// The stair up to the catwalk, rising forward from its foot by the lockers to the catwalk's end:
// steel treads, stringers and grey pipe rails both sides; a strut from each stringer to the wall. The
// hazard band at its foot is painted on the hangar's floor, in the hangar's heap `b`.
function catwalkStair(c, b) {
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
  const [lx, lzf, lza] = [BR.side + SKIN, LD.z[0], LD.z[1]];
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
  for (let x = x0 + 0.25; x < x1; x += 0.3) cube(c.tread, 0.05, 0.01, zf - za - 0.1, x, BRIDGE + 0.005, (zf + za) / 2);
  // The rails: the open side and round the landing's aft edge; the wall side and round its fore edge.
  const [ri, ro] = [S.x[0] + 0.02, S.x[1] - 0.02];
  rail(c.rail, [[ri, za], [ri, lza + 0.03], [lx + 0.08, lza + 0.03]], BRIDGE, { high: 1.0, every: 1.2 });
  rail(c.rail, [[ro, za], [ro, zf - 0.03], [lx + 0.08, zf - 0.03]], BRIDGE, { high: 1.0, every: 1.2 });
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

// The hangar's side of the end wall's doors: a heavy bolted ring round each (frame 39), the rungs and
// the handle by the porthole, AIRLOCK over it, a hazard band before it.
function endDoors(b) {
  for (const [x, r] of [[PATH[0], ROUND.r], [AD.at[0], AD.r]]) {
    frameRing(b.hatchGrey, [x, ROUND.y, H.aft + 0.005], [[1, 0, 0], [0, 1, 0]], r + 0.08, { thick: 0.2, deep: 0.22, sides: 20 });
    for (let k = 0; k < 12; k += 1) {
      const t = ((k + 0.5) / 12) * TAU;
      if (ROUND.y + Math.sin(t) * (r + 0.08) < 0.08) continue;
      cube(b.clamp, 0.06, 0.06, 0.04, x + Math.cos(t) * (r + 0.08), ROUND.y + Math.sin(t) * (r + 0.08), H.aft + 0.245);
    }
  }
  const x = AD.at[0] + AD.r + 0.55;
  for (let y = 0.45; y < 3.3; y += 0.36) {
    for (const e of [-0.2, 0.2]) rod(b.rib, [x + e, y, H.aft + 0.005], [x + e, y, H.aft + 0.16], 0.016, 4);
    rod(b.rib, [x - 0.2, y, H.aft + 0.16], [x + 0.2, y, H.aft + 0.16], 0.018, 5);
  }
  for (const e of [0.75, 1.3]) rod(b.rib, [AD.at[0] + AD.r + 0.25, e, H.aft + 0.005], [AD.at[0] + AD.r + 0.25, e, H.aft + 0.11], 0.016, 4);
  rod(b.rib, [AD.at[0] + AD.r + 0.25, 0.75, H.aft + 0.11], [AD.at[0] + AD.r + 0.25, 1.3, H.aft + 0.11], 0.02, 5);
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
  frameRing(a.hatchGrey, [AD.at[0], ROUND.y, z0 - 0.005], [[-1, 0, 0], [0, 1, 0]], AD.r + 0.04, { thick: 0.08, deep: 0.14, sides: 20 });
  // The porthole's door, swung in flat against the port wall on its hinges (frame 39): frosted blue
  // glass in a heavy grey ring, a red latch on its edge.
  const leaf = [x1 - 0.08, ROUND.y, z0 - 0.22 - 1.0];
  ring(a.hatchGrey, leaf, [[0, 0, 1], [0, 1, 0]], 0.93, { thick: 0.14, deep: 0.08, sides: 22 });
  for (const s of [-1, 1]) disc(a.frost, add(leaf, [s * 0.012, 0, 0]), [s, 0, 0], 0.87, 22);
  cube(a.latch, 0.05, 0.12, 0.07, leaf[0] - 0.05, leaf[1] - 0.05, leaf[2] + 0.82);
  for (const dy of [-0.5, 0.5]) drum(a.clamp, [x1 - 0.06, ROUND.y + dy - 0.1, z0 - 0.21], [x1 - 0.06, ROUND.y + dy + 0.1, z0 - 0.21], 0.04, 8);
  // The red bulkhead and the outer hatch set into it.
  const [hx, hy, hz] = AL.hatch;
  const r = AL.r;
  const hole = round(hx, hy, r + 0.05, 0, TAU, 24).slice(0, -1);
  face(a.bulkhead, { at: z1, facing: 1, outline: [[x0, 0], [x1, 0], [x1, top], [x0, top]], holes: [hole], uv: (x, y) => [(x - x0) / (x1 - x0), y / top] });
  bore(a.hatchGrey, [hx, hy, hz], [hx, hy, hz - 0.2], r + 0.05, 24);
  decalRing(a.label, 'stripes', [hx, hy, hz + 0.006], [[1, 0, 0], [0, 1, 0]], r + 0.05, r + 0.3, 24, (CELLS.stripes[3] * 0.9) / CELLS.stripes[2]);  // one stripe a piece
  const door = [hx, hy, hz - 0.2];
  disc(a.hatchGrey, door, [0, 0, 1], r - 0.02, 24);
  disc(a.dark, add(door, [0, 0, 0.004]), [0, 0, 1], 0.26, 16);
  // The lever's slot, a wedge cut dark into the door; the hub and the lever in it.
  for (let k = 0; k < 6; k += 1) {
    const [t0, t1] = [0.2 - 0.42 * (k / 6), 0.2 - 0.42 * ((k + 1) / 6)];
    tri(a.dark, add(door, [0, 0, 0.004]), add(door, [Math.cos(t0) * 0.6, Math.sin(t0) * 0.6, 0.004]), add(door, [Math.cos(t1) * 0.6, Math.sin(t1) * 0.6, 0.004]), [0, 0, 1]);
  }
  drum(a.steel, add(door, [0, 0, 0.004]), add(door, [0, 0, 0.09]), 0.16, 16);
  rod(a.steel, add(door, [0.1, -0.02, 0.06]), add(door, [0.56, -0.05, 0.06]), 0.035, 8);
  for (const [count, at] of [[24, r - 0.1], [16, 0.34]]) {
    for (let k = 0; k < count; k += 1) {
      const t = ((k + 0.5) / count) * TAU;
      cube(a.clamp, 0.035, 0.035, 0.02, hx + Math.cos(t) * at, hy + Math.sin(t) * at, hz - 0.19, ['-w']);
    }
  }
  // Ribs up the starboard wall and beams across the ceiling, a handrail along the starboard wall on
  // its standoffs, and a valve wheel on the starboard pipe.
  for (const z of [z0 - 0.45, z1 + 0.45, (z0 + z1) / 2 - 0.45]) cube(a.rib, 0.06, top, 0.14, x0 + 0.03, top / 2, z, ['-u']);
  for (const z of [z0 - 0.55, (z0 + z1) / 2 - 0.55, z1 + 0.55]) ibeam(a.rib, [x0 + 0.02, top - 0.08, z], [x1 - 0.02, top - 0.08, z], 0.16, 0.1);  // clear of the lamp
  pipe(a.rail, [[x0 + 0.1, 1.0, z0 - 0.3], [x0 + 0.1, 1.0, z1 + 0.3]], 0.025, 8);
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
  lamp(zone, add(lampAt, [0, -0.35, 0]), '#DCE8F0', { power: 5, reach: 6, decay: 1.4 });
}

///////////////
// Build
///////////////

const COOL = basic('#D8E8FF');  // the small lamps up the gate's rib, blue-white (frame 16)
const STATIC = ['plate', 'deck', 'hazard', 'rib', 'vaultRib', 'steel', 'hose', 'jamb', 'tread', 'nosing', 'stringer', 'rail', 'pipe', 'clamp', 'panel', 'bulb', 'shade', 'hatchGrey', 'hangarWall', 'plating', 'bulkhead'];
const tally = (bins) => Object.values(bins).reduce((sum, into) => sum + into.position.length / 9, 0);
function triangles(root) {
  let n = 0;
  root.traverse((o) => {
    if (o.isMesh) n += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(n);
}

export function build({ zones }) {
  const zone = zones.hangar;
  const lock = zones.airlock;
  const shared = { ...surfaces(), ...materials() };
  const sheetMaterial = std('#FFFFFF', { rough: 0.8, metal: 0.1, flat: false });
  sheetMaterial.map = canvasTex(SHEET, SHEET, sheet);
  // Blended, not cut out, so the oil and the splashes fade into the deck; it never writes depth, so
  // nothing behind a decal is lost.
  sheetMaterial.transparent = true;
  sheetMaterial.depthWrite = false;
  const heaps = () => Object.fromEntries([...STATIC, 'label', 'dark', 'frost', 'latch', 'net', 'cool'].map((name) => [name, bin()]));
  const before = { hangar: triangles(zone), airlock: triangles(lock) };
  const b = heaps();
  const p = paints();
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
  swordfish(p, b);
  chocks(b);
  hammerhead(p, b);
  redtail(p);
  workbench(p, b);
  rustyDrum(p);
  drumTop(p);
  ladderCorner(p, b, b.net);
  lockers(p, b);
  endDoors(b);
  decal(b.label, 'oil', [SF.at[0], HANGAR + 0.008, SF.at[1] + 2.0], ...FLOOR, 2.2, 2.6);
  decal(b.label, 'oil', [HH.at[0], HANGAR + 0.008, HH.at[1] - 1.0], [0, 0, 1], [1, 0, 0], 2.8, 2.2);
  decal(b.label, 'tyre', [SF.at[0] + 1.4, HANGAR + 0.008, SF.at[1] + 3.6], ...FLOOR, 2.0, 2.4);
  // The catwalk.
  catwalkStair(c, b);
  catwalk(c);
  const catwalkSpent = Math.round(tally(c));
  // The airlock.
  airlock(a, lock);

  // The catwalk's dark grey plate and teal-grey pipe rails (frame 21), and the hangar's floor, a
  // darker grey plate than the shared one, as the floor reads under the bank (frames 19, 20).
  const CATWALK = { rail: std('#46596A', { rough: 0.5, metal: 0.4, flat: false }), deck: painted((pen, w, h) => deckPlate(pen, w, h, '#45424A'), [128, 128], { rough: 0.8, metal: 0.25, bump: 0.008, metre: true }) };
  const FLOORING = { plate: painted((pen, w, h) => deckPlate(pen, w, h, '#45464A'), [192, 192], { rough: 0.82, metal: 0.25, bump: 0.01, metre: true }) };
  const join = (group, bins, prefix, own = {}) => {
    meshes(group, Object.fromEntries(STATIC.filter((name) => bins[name].position.length).map((name) => [name, bins[name]])), { ...shared, ...own }, prefix);
    paintMeshes(group, { dark: bins.dark, frost: bins.frost, latch: bins.latch }, `bebop-${prefix}-dark`);
    mesh(group, bins.label, sheetMaterial, `bebop-${prefix}-labels`);
    mesh(group, bins.net, shared.net, `bebop-${prefix}-net`);
    mesh(group, bins.cool, COOL, `bebop-${prefix}-cool`);
  };
  join(zone, b, 'hangar', FLOORING);
  join(zone, c, 'catwalk', CATWALK);
  paintMeshes(zone, p, 'bebop-hangar-paint');
  join(lock, a, 'airlock', FLOORING);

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
  light.position.set(0, 0.107, -0.004);
  box.add(light);
  hitBox(box, 'bebop-gate-box-reach', 0.5, 0.7, 0.3, 0, 0, -0.1);
  const lid = canopy(zone);
  const arm = clawArm(zone);
  const dog = shipDog(zone);
  const hanging = hangingLamp(zone);

  // The lights: the lamp bank throws one pool down over the Swordfish, a spot whose cone stays under
  // the bridge's floor, so the bridge over the forward end is never lit from here (frames 19, 22);
  // a faint cool wash inside the gate; the hanging lamp's is its own. The ends of the vault fall
  // dark. A fill in each zone, on only while the owner stands in it, kept low.
  for (const dz of [-0.1, -1.0]) {
    const [at, aim] = [[BANK.at[0], BANK.at[1] - 0.3, BANK.at[2] + dz], [SF.at[0] + 0.4, 0, SF.at[1] + dz - 0.5]];
    const pool = new THREE.SpotLight(LAMPS.bank, 20, 15, 0.7, 0.65, 1.3);
    pool.position.set(...at);
    pool.target.position.set(...aim);
    zone.add(pool, pool.target);
  }
  lamp(zone, [0, 3.0, -1.6], '#CFDCE8', { power: 2.5, reach: 6, decay: 1.5 });
  // The hangar's fill: olive from above and violet off the floor, as the source's dim vault reads
  // (frames 19 to 22), strong enough that the whole ribbed vault, the catwalk and the Hammerhead
  // read under the pool; the folded wings' turned faces with them.
  const fills = { hangar: fill(zone, 1.15, '#A6A47E', '#5C4E70'), airlock: fill(lock, 0.6, '#E0D8D8', '#3A2A28') };

  const parts = { slats: gateSlats, button, light, canopy: lid, harpoon: arm, dog, hanging, fills, ajar: 0, lift: 0, seated: false, last: null };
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
  const ajar = drive.ajar ?? parts.ajar ?? 0;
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
