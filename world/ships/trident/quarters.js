// The Trident's galley and crew quarters (design.md section 6; plan.js LAYOUT.galley, counter, stool,
// galleyDoor, lobby, booths, bunk and lamps).
//
// The galley, to starboard of the airlock and open to the bay (no frame shows one; a crewed survey
// ship would have it): a counter along the front bulkhead with a wood edge and a fiddle rail, grey
// cupboard and drawer fronts under it, a food warmer and a sink let into it, cupboards over it with a
// warm strip lamp beneath, a water heater on the bulkhead, a fold-down stool on its pedestal, a flank
// window, the crew's notice board, a stowed table and an extinguisher on the wall against the
// airlock, and one warm lamp in the ceiling.
//
// The crew quarters (frames 40, 41), behind the bay's aft hatch: a small lobby with lockers, a grab
// rail and a jacket on its hook, and a booth to either side, SURVEYOR to port and PILOT to
// starboard. Each is tall and narrow behind blue padded folding doors under its name plate, lined in
// quilted white padding studded with grey hook-and-loop squares, with a bunk along its aft wall under
// a green sleeping bag and its straps, a reading lamp on a gooseneck, a laptop on a wall bracket,
// stowage bags held by a cargo strap, tie-down cords, and a flank window over the bunk.
//
// Each booth's folding doors are a control (trident-booth-*): on each jamb a fold of two padded
// panels, the outer panel's free edge running in the head track, so the pair folds flat out of the
// doorway. A shut door's doorway has no floor (plan.js STATE.booths).
//
// What this file gives:
//   AREAS and DOORWAYS     the galley and the crew quarters; the galley's opening to the bay
//   build, controls, idle, cockpit   as rooms() in stock.js wants them
import { THREE, std, box, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { wear, relief, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECK, CEILING, PORTS, STATE, BUNKS, STOOL } from './plan.js';
import { surfaces, rounded, rail, lamp, hitBox, placard as plate, switches, hash, lit, COLOURS, LAMPS, SCREEN, FACE } from './kit.js';

export const AREAS = PLAN_AREAS.quarters;
export const DOORWAYS = PLAN_DOORWAYS.quarters;

const PI = Math.PI;
const F = DECK.main;       // the main deck's floor
const TOP = CEILING.main;  // and its ceiling
const G = LAYOUT.galley;
const C = LAYOUT.counter;
const D = LAYOUT.galleyDoor;
const O = LAYOUT.lobby;
const K = LAYOUT.bunk;
const DOOR_HIGH = 1.92;     // a booth's doorway, floor to head
const HINGE = 0.715;        // |x| of the line the booth doors hang on, just proud of the lobby wall
const READING = '#FFE7C6';  // the reading lamps' light on the quilting, warm but not amber

// [z, y] of the galley's flank window and the booths'.
const [GALLEY_PORT, BOOTH_PORT] = [PORTS.at[0], PORTS.at[3]];

const sideName = (booth) => booth.name.toLowerCase();
const ease = (p) => p * p * (3 - 2 * p);
const span = (a, b) => [Math.min(a, b), Math.max(a, b)];

///////////////
// Making
///////////////

// Triangles gathered corner by corner, each corner a place and the way it faces; a corner may carry
// where it lies on a drawing.
const gathered = () => ({ position: [], normal: [], uv: [] });
// The flat through the corners in order round it, turned to face the way they do; one with no width
// is left out.
function facet(into, ...corners) {
  const turns = corners.slice(2).map(([p], i) => {
    const [u, v] = [corners[i + 1][0], p].map((end) => end.map((k, axis) => k - corners[0][0][axis]));
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  });
  const facing = [0, 1, 2].map((axis) => corners.reduce((sum, [, n]) => sum + n[axis], 0));
  const out = turns.reduce((sum, turn) => sum + dot(turn, facing), 0) >= 0;
  turns.forEach((turn, i) => {
    if (Math.hypot(...turn) < 1e-10) return;
    const [a, b, c] = [corners[0], corners[i + 1], corners[i + 2]];
    for (const [p, n, t] of out ? [a, b, c] : [a, c, b]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(...(t ?? [0, 0]));
    }
  });
}
const solid = ({ position, normal, uv }) => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A box, its half sizes given, with its edges rolled over by r: one face to an edge, lit from the flat
// either side of it. A side named in `open` ('-z', '+x-y') lies against something and is left off, its
// edges square.
function eased(half, r, open = '') {
  const shut = (axis, side) => open.includes((side > 0 ? '+' : '-') + 'xyz'[axis]);
  const into = gathered();
  // The corner of the face across `axis` nearest the box's corner at the signs s.
  const corner = (axis, s) => [s.map((k, i) => k * (half[i] - (i === axis || shut(i, k) ? 0 : r))), s.map((k, i) => (i === axis ? k : 0))];
  const signs = [-1, 1];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const at = (a, b, c) => {
      const s = [0, 0, 0];
      [s[axis], s[u], s[v]] = [a, b, c];
      return s;
    };
    for (const a of signs) {
      if (shut(axis, a)) continue;
      facet(into, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(axis, at(a, b, c))));
      if (r > 0) for (const b of signs) if (!shut(u, b)) facet(into, corner(axis, at(a, b, -1)), corner(axis, at(a, b, 1)), corner(u, at(a, b, 1)), corner(u, at(a, b, -1)));
    }
  }
  if (r > 0) for (const a of signs) for (const b of signs) for (const c of signs) if (!shut(0, a) && !shut(1, b) && !shut(2, c)) facet(into, ...[0, 1, 2].map((axis) => corner(axis, [a, b, c])));
  return solid(into);
}

// A box between two corners, each range in either order, its edges eased by `ease`, or by a share of
// its thinnest side when not given.
function slab(parent, material, x, y, z, { ease: r = null, open = '' } = {}) {
  const ends = [x, y, z].map(([a, b]) => span(a, b));
  const half = ends.map(([a, b]) => (b - a) / 2);
  return put(parent, eased(half, r ?? Math.min(Math.min(...half) * 0.56, 0.009), open), material, ...ends.map(([a, b]) => (a + b) / 2));
}

// The way each facing lies in the room: [u, v], the directions a sheet's texture runs across and up.
const AXES = {
  '+x': [[0, 0, -1], [0, 1, 0]],
  '-x': [[0, 0, 1], [0, 1, 0]],
  '+z': [[1, 0, 0], [0, 1, 0]],
  '-z': [[-1, 0, 0], [0, 1, 0]],
  '+y': [[1, 0, 0], [0, 0, -1]],
  '-y': [[1, 0, 0], [0, 0, 1]],
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A flat sheet of wall, floor or ceiling facing `facing`, lying on the plane `at` along its own
// axis, from a0 to a1 and b0 to b1 along the other two (z and y for a wall across x, x and y for one
// across z, x and z for a floor). Its texture is laid in room metres, so the pieces of one wall
// meet pattern to pattern.
function sheet(parent, material, facing, at, [a0, a1], [b0, b1]) {
  const [U, V] = AXES[facing];
  const axis = facing[1];
  const point = (a, b) => (axis === 'x' ? [at, b, a] : axis === 'z' ? [a, b, at] : [a, at, b]);
  const corners = [point(a0, b0), point(a1, b0), point(a1, b1), point(a0, b1)].map((p) => ({ p, u: dot(p, U), v: dot(p, V) }));
  const us = corners.map((c) => c.u);
  const vs = corners.map((c) => c.v);
  const find = (u, v) => corners.find((c) => Math.abs(c.u - u) < 1e-9 && Math.abs(c.v - v) < 1e-9);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const order = [find(u0, v0), find(u1, v0), find(u1, v1), find(u0, v0), find(u1, v1), find(u0, v1)];
  const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((c) => c.p), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(order.flatMap(() => n), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((c) => [c.u, c.v]), 2));
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// A wall of sheets with openings cut in it: each hole { a: [a0, a1], b: [b0, b1] } on the wall's
// own axes, none overlapping along a.
function wall(parent, material, facing, at, a, b, holes = []) {
  const [lo, hi] = span(...a);
  let start = lo;
  for (const hole of [...holes].sort((p, q) => p.a[0] - q.a[0])) {
    if (hole.a[0] > start) sheet(parent, material, facing, at, [start, hole.a[0]], b);
    if (hole.b[0] > b[0]) sheet(parent, material, facing, at, hole.a, [b[0], hole.b[0]]);
    if (hole.b[1] < b[1]) sheet(parent, material, facing, at, hole.a, [hole.b[1], b[1]]);
    start = hole.a[1];
  }
  if (hi > start) sheet(parent, material, facing, at, [start, hi], b);
}

// Set a geometry made facing +z with its back on z = 0 onto the plane `at` facing `facing`, its middle
// at (a, b) of the plane's own axes, as sheet() has them.
function onto(parent, geometry, material, facing, at, a, b) {
  const [U, V] = AXES[facing];
  const axis = facing[1];
  const made = put(parent, geometry, material, ...(axis === 'x' ? [at, b, a] : axis === 'z' ? [a, b, at] : [a, at, b]));
  const N = new THREE.Vector3(...U).cross(new THREE.Vector3(...V));
  made.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...U), new THREE.Vector3(...V), N));
  return made;
}

// The outline of a rectangle w by h with corners of radius r, `fine` faces to a corner, as points in
// order round it, each with its way out.
function outline(w, h, r, fine) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) => Array.from({ length: fine + 1 }, (_, i) => {
    const a = (corner + (fine ? i / fine : 0.5)) * (PI / 2);
    const way = [Math.cos(a), Math.sin(a)];
    return { at: [sx * (w / 2 - r) + way[0] * r, sy * (h / 2 - r) + way[1] * r], way };
  }));
}

// The skin over rings of one outline, each [out, z, over, up]: the outline moved `out` along its way
// out, at height z, facing `over` of that way and `up` of +z. `shut` closes the last ring flat, and
// `back` the first. A drawing lies once over the whole w by h.
function loft(w, h, r, fine, rings, { shut = true, back = false } = {}) {
  const points = outline(w, h, r, fine);
  const into = gathered();
  const at = ([out, z, over, up], { at: p, way }) => {
    const [x, y] = [p[0] + way[0] * out, p[1] + way[1] * out];
    return [[x, y, z], [way[0] * over, way[1] * over, up], [x / w + 0.5, y / h + 0.5]];
  };
  for (let k = 1; k < rings.length; k += 1) {
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      facet(into, at(rings[k - 1], point), at(rings[k - 1], next), at(rings[k], next), at(rings[k], point));
    });
  }
  if (shut) facet(into, ...points.map((p) => at([rings.at(-1)[0], rings.at(-1)[1], 0, 1], p)));
  if (back) facet(into, ...points.map((p) => at([rings[0][0], rings[0][1], 0, -1], p)));
  return solid(into);
}

// A moulded panel w by h standing `deep` out of the face it is on, its corners round and the edge of
// its face rolled over: a cupboard's front, a plate, a pull.
function moulding(w, h, deep, { r = Math.min(0.018, Math.min(w, h) * 0.3), fine = 2, ease = Math.min(deep * 0.6, fine ? r * 0.8 : deep, 0.008) } = {}) {
  return loft(w, h, r, fine, [[0, 0, 1, 0], [0, deep - ease, 1, 0], [-ease, deep, 0, 1]]);
}
// One laid on a wall, from a0 to a1 and b0 to b1 of its plane.
const front = (parent, material, facing, at, a, b, deep, o) => onto(parent, moulding(Math.abs(a[1] - a[0]), Math.abs(b[1] - b[0]), deep, o), material, facing, at, (a[0] + a[1]) / 2, (b[0] + b[1]) / 2);
// A raised rim round an opening w by h, `band` wide and `deep` proud, its lips rolled over.
function rim(w, h, r, band, deep, fine = 2) {
  const e = Math.min(band * 0.35, deep * 0.5);
  return loft(w, h, r, fine, [[band, 0, 1, 0], [band, deep - e, 1, 0], [band - e, deep, 0, 1], [e, deep, 0, 1], [0, 0, -1, 0]], { shut: false });
}

// A round part turned about y: its profile [r, y] from the foot up, the light rolling over every edge
// blunter than a right angle.
function turned(parent, material, profile, sides, x, y, z) {
  const whole = smoothed(new THREE.LatheGeometry(profile.map(([r, up]) => new THREE.Vector2(r, up)), sides), 0.95);
  // A profile that starts or ends on the axis leaves a ring of empty triangles there.
  const { position, normal } = whole.attributes;
  const into = gathered();
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, i + k));
    if (b.clone().sub(a).cross(c.clone().sub(a)).length() < 1e-10) continue;
    [a, b, c].forEach((p, k) => {
      into.position.push(p.x, p.y, p.z);
      into.normal.push(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k));
      into.uv.push(0, 0);
    });
  }
  return put(parent, solid(into), material, x, y, z);
}

// Something stuffed, w by h and `deep` full, facing +z with its back on z = 0: full in the middle,
// round at the corners, tucked in at the back. `across` and `up` are how many faces it has each way
// (or, for `across`, where they part, -1 to 1); `gather` narrows it, by its height; `press` lowers it
// where something holds it down; `crease` ruffles it.
function stuffed(w, h, deep, { across = 6, up = 5, gather = () => 1, press = () => 1, crease = 0, seed = 1 } = {}) {
  const stops = (n) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 - 1;
    return 0.45 * t + 0.55 * Math.sin((t * PI) / 2);
  });
  const [us, vs] = [Array.isArray(across) ? across : stops(across), stops(up)];
  const swell = (t) => (1 - Math.abs(t) ** 3.4) ** 0.42;
  const place = (u, v, tuck) => {
    const bulge = 0.32 + 0.68 * swell(u) * swell(v);
    const ruffle = crease * Math.sin(u * 7.3 + v * 2.1 + seed) * Math.cos(v * 5.7 + u * 1.7 + seed * 2);
    const k = (tuck ? 0.9 : 1) * (1 - 0.1 * (u * v) ** 4);
    return [(w / 2) * u * k * gather(v), (h / 2) * v * k, tuck ? 0 : (deep * bulge + ruffle) * press(u, v)];
  };
  const rows = [[vs[0], true], ...vs.map((v) => [v, false]), [vs.at(-1), true]];
  const columns = [[us[0], true], ...us.map((u) => [u, false]), [us.at(-1), true]];
  const corner = ([u, tu], [v, tv]) => ({ p: place(u, v, tu || tv), t: [u / 2 + 0.5, v / 2 + 0.5] });
  const [position, uv] = [[], []];
  for (let i = 1; i < columns.length; i += 1) {
    for (let j = 1; j < rows.length; j += 1) {
      const ends = [i === 1 || i === columns.length - 1, j === 1 || j === rows.length - 1];
      if (ends[0] && ends[1]) continue;
      const [a, b, c, d] = [corner(columns[i - 1], rows[j - 1]), corner(columns[i], rows[j - 1]), corner(columns[i], rows[j]), corner(columns[i - 1], rows[j])];
      for (const { p, t } of [a, b, c, a, c, d]) {
        position.push(...p);
        uv.push(...t);
      }
    }
  }
  return smoothed(new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), 1.4);
}
const soft = (parent, material, facing, at, a, b, w, h, deep, o) => onto(parent, stuffed(w, h, deep, o), material, facing, at, a, b);

// A flat strap of webbing drawn taut through the points, `wide` across and `thick` through, its
// width lying along x ('x': a strap over a bunk) or up the wall ('y': a strap round bags on a wall),
// its edges rolled over.
function strap(parent, material, points, wide, thick, across, runs = 12, toward = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const side = new THREE.Vector3(...(across === 'x' ? [1, 0, 0] : [0, 1, 0]));
  // Its outer side is the one away from what it is drawn over: up, or `toward` +z or -z off a wall.
  const way = Math.sign(curve.getTangent(0.5).cross(side).getComponent(across === 'x' ? 1 : 2)) * toward;
  const rows = Array.from({ length: runs + 1 }, (_, i) => {
    const p = curve.getPoint(i / runs);
    const out = curve.getTangent(i / runs).cross(side).normalize().multiplyScalar(way);
    const at = (s, lift, n) => [p.clone().addScaledVector(side, s).addScaledVector(out, lift).toArray(), n.toArray()];
    const back = side.clone().negate();
    return [at(-wide / 2, -thick / 2, back), at(-wide / 2 + thick * 0.4, thick / 2, out), at(wide / 2 - thick * 0.4, thick / 2, out), at(wide / 2, -thick / 2, side)];
  });
  const into = gathered();
  for (let i = 1; i < rows.length; i += 1) for (let k = 1; k < 4; k += 1) facet(into, rows[i - 1][k - 1], rows[i - 1][k], rows[i][k], rows[i][k - 1]);
  return put(parent, solid(into), material);
}

// Everything that never moves, gathered into one mesh for each material and put into the zone: a
// zone of a few hundred parts drawn in a few dozen calls.
function merge(from, into) {
  from.updateMatrixWorld(true);
  const inverse = from.matrixWorld.clone().invert();
  const bins = new Map();
  from.traverse((child) => {
    if (!child.isMesh) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!bins.has(child.material)) bins.set(child.material, []);
    bins.get(child.material).push(geometry);
  });
  for (const [material, list] of bins) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const g of list) {
      position.set(g.attributes.position.array, at * 3);
      normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    into.add(new THREE.Mesh(geometry, material));
  }
  from.removeFromParent();
}

///////////////
// Surfaces
///////////////

// What the rooms are made of close to: a photographed set (storyboard/wear/sets) laid over the colour
// each surface has, under the light handling dirt of the ship's shared surfaces (kit.js). None glows
// by itself: the fill stands in for what the white quilting throws back.
const KEPT = { ship: 'trident', room: 'room', ahead: 0, scale: 1.3, grime: 0.16, chips: 0, relief: 0.06, spread: 0.08, dirt: '#2C2B2A', mirror: 0.03 };
const MADE = {
  padding: { set: 'canvas', setScale: 0.3, setStrength: [0.5, 1.2, 0.7], fill: 1.5 },               // the liner's cloth face
  carpet: { set: 'carpet', setScale: 0.5, setStrength: [0.9, 1.6, 0.6], grime: 0.28 },
  tread: { set: 'plate', setScale: 0.5, setStrength: [1.1, 1.8, 1], grime: 0.3, mirror: 0.15 },      // the galley's non-slip deck
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.6, 1.4], mirror: 0.2 },              // painted and moulded parts
  under: { set: 'plastic', setScale: 0.6, setStrength: [0.8, 1.4, 1], fill: 4, tint: '#FFE3B8' },    // beside the strip lamp, over the pale worktop
  brushed: { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.4], mirror: 0.5 },                // bare steel
  glazed: { set: 'plastic', setScale: 0.6, setStrength: [0.4, 0.6, 1], mirror: 0.7 },                // the mirrors, the warmer's glass
  cloth: { set: 'canvas', setScale: 0.2, setStrength: [0.8, 1.3, 0.8], fill: 1.6 },                  // bags, bedding, webbing
  print: { set: 'plastic', setScale: 0.5, setStrength: [0.8, 1.6, 1.2], mirror: 0.1, fill: 3 },      // printed plates and cards
};
const worn = (material, as) => wear(material, { ...KEPT, ...MADE[as] });

// A material drawn on a canvas, repeated every `tile` metres over a sheet; or drawn once over each
// face of a part when `tile` is 0. `bumps` is its relief, repeated every `every` metres.
function painted(draw, w, h, tile, as, { rough = 0.9, bumps = null, every = tile, strength = 0 } = {}) {
  const map = canvasTex(w, h, draw);
  const repeat = (texture, metres) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / metres, 1 / metres);
  };
  if (tile) repeat(map, tile);
  const made = std('#FFFFFF', { rough, flat: false });
  made.map = map;
  const cut = bumps ?? (strength ? relief(map.image, { strength, wrap: tile > 0 }) : null);
  if (cut) {
    if (tile) repeat(cut, every);
    made.normalMap = cut;
  }
  return worn(made, as);
}

// Padding as a normal map: one cushion w by h metres, `puff` full in the middle and drawn down to its
// seams (the higher `flat`, the flatter its middle), the cloth puckered along them; `columns` by
// `rows` of them on the drawing. Null where there is no page to draw in.
function quilting(w, h, puff, { flat = 6, columns = 1, rows = 1, size = [128, 128], pucker = 0.0006 } = {}) {
  if (typeof document.createElementNS !== 'function') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  const pen = canvas.getContext('2d');
  const pixels = pen.createImageData(...size);
  const swell = (t) => 1 - Math.abs(2 * t - 1) ** flat;
  const seam = (t, metres) => Math.exp((-Math.min(t, 1 - t) * metres) / Math.min(0.035, metres * 0.16));
  const waves = (metres) => Math.max(3, Math.round(metres / 0.046));
  const high = (x, y) => {
    const [fx, fy] = [((x / w) % 1 + 1) % 1, ((y / h) % 1 + 1) % 1];
    const ruck = seam(fy, h) * Math.sin(fx * PI * 2 * waves(w) + 1.7 * Math.sin(fx * PI * 6)) + seam(fx, w) * Math.sin(fy * PI * 2 * waves(h) + 1.9 * Math.sin(fy * PI * 4));
    return puff * swell(fx) * swell(fy) + pucker * ruck;
  };
  const step = Math.min(w, h) / 400;
  for (let j = 0; j < size[1]; j += 1) {
    for (let i = 0; i < size[0]; i += 1) {
      const [x, y] = [((i + 0.5) / size[0]) * w * columns, (1 - (j + 0.5) / size[1]) * h * rows];
      const n = [high(x - step, y) - high(x + step, y), high(x, y - step) - high(x, y + step), 2 * step];
      const long = Math.hypot(...n);
      for (let k = 0; k < 3; k += 1) pixels.data[(j * size[0] + i) * 4 + k] = 127.5 * (1 + n[k] / long);
      pixels.data[(j * size[0] + i) * 4 + 3] = 255;
    }
  }
  pen.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

// A drawn card (sign() makes them flat and lit by nothing) as a moulded plate standing `deep` out of
// what it is on, its drawing cut into it, lit by the room.
function printed(card, { deep = 0.005, r = 0.006, fine = 1, strength = 0.9, as = 'print', rough = 0.6, metal = 0, geometry = null } = {}) {
  const { width, height } = card.geometry.parameters;
  const { map } = card.material;
  card.geometry.dispose();
  card.material.dispose();
  card.geometry = geometry ?? moulding(width, height, deep, { r, fine });
  const face = std('#FFFFFF', { rough, metal, flat: false });
  face.map = map;
  const cut = strength ? relief(map.image, { strength }) : null;
  if (cut) face.normalMap = cut;
  card.material = worn(face, as);
  return card;
}
const placard = (...how) => printed(plate(...how), { fine: 0, r: 0 });

// The galley's liner: padded white panels 0.6 m square between stitched seams (a 1.2 m tile).
function drawPadding(pen, w, h) {
  const s = w / 2;
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const [cx, cy] = [i * s + s / 2, j * s + s / 2];
      const shade = pen.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.78);
      shade.addColorStop(0, '#F2F1EB');
      shade.addColorStop(1, '#D6D5CC');
      pen.fillStyle = shade;
      pen.fillRect(i * s, j * s, s, s);
      pen.strokeStyle = '#C3C2B9';
      pen.lineWidth = 1;
      pen.setLineDash([5, 4]);
      pen.strokeRect(i * s + 9, j * s + 9, s - 18, s - 18);
      pen.setLineDash([]);
    }
  }
  pen.strokeStyle = '#A9A89F';
  pen.lineWidth = 3;
  for (let k = 0; k <= 2; k += 1) {
    pen.beginPath();
    pen.moveTo(k * s, 0);
    pen.lineTo(k * s, h);
    pen.moveTo(0, k * s);
    pen.lineTo(w, k * s);
    pen.stroke();
  }
}

// The booths' quilting (frame 40): white cells 0.15 m square, stitched, with grey hook-and-loop
// squares on them where things are stuck (a 0.6 m tile).
function drawQuilt(pen, w, h) {
  const n = 4;
  const s = w / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [cx, cy] = [i * s + s / 2, j * s + s / 2];
      const shade = pen.createRadialGradient(cx - s * 0.1, cy - s * 0.1, s * 0.05, cx, cy, s * 0.75);
      shade.addColorStop(0, '#F4F3EE');
      shade.addColorStop(1, '#D9D8D0');
      pen.fillStyle = shade;
      pen.fillRect(i * s, j * s, s, s);
      if ((i + 2 * j) % 4 === 1) {
        const q = s * 0.36;
        pen.fillStyle = '#C9C6B9';
        pen.fillRect(cx - q / 2, cy - q / 2, q, q);
        pen.strokeStyle = '#A9A698';
        pen.lineWidth = 2;
        pen.strokeRect(cx - q / 2, cy - q / 2, q, q);
      }
    }
  }
  pen.strokeStyle = '#BDBCB3';
  pen.lineWidth = 2;
  pen.setLineDash([4, 3]);
  for (let k = 0; k <= n; k += 1) {
    pen.beginPath();
    pen.moveTo(k * s, 0);
    pen.lineTo(k * s, h);
    pen.moveTo(0, k * s);
    pen.lineTo(w, k * s);
    pen.stroke();
  }
  pen.setLineDash([]);
}

// One panel of a booth's padded folding door (frame 41): deep blue padding, rows of stitching and
// a white piped edge, drawn once over each face of the panel.
function drawDoor(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, '#163F94');
  shade.addColorStop(0.5, '#2459BE');
  shade.addColorStop(1, '#163F94');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5C88D8';
  pen.lineWidth = 2;
  pen.setLineDash([5, 4]);
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.12, (h * k) / 6);
    pen.lineTo(w * 0.88, (h * k) / 6);
    pen.stroke();
  }
  pen.strokeRect(w * 0.16, h * 0.02, w * 0.68, h * 0.96);
  pen.setLineDash([]);
  pen.strokeStyle = '#F1F1EC';
  pen.lineWidth = Math.max(3, w * 0.07);
  pen.strokeRect(2, 2, w - 4, h - 4);
}

// The sleeping bag's top (frame 40): pale green nylon quilted in channels across it, white tabs,
// the zip along its side.
function drawBag(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#7FA876');
  shade.addColorStop(0.5, '#9CC392');
  shade.addColorStop(1, '#7AA271');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let x = 35; x < w; x += 38) {
    pen.strokeStyle = '#5F8757';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, h * 0.08);
    pen.lineTo(x + 6, h * 0.92);
    pen.stroke();
    pen.strokeStyle = '#B7D9AC';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x + 5, h * 0.08);
    pen.lineTo(x + 11, h * 0.92);
    pen.stroke();
  }
  pen.fillStyle = '#EEF0E6';
  for (const [x, y] of [[0.18, 0.3], [0.46, 0.7], [0.72, 0.36], [0.9, 0.62]]) pen.fillRect(w * x, h * y, w * 0.035, h * 0.12);
  pen.strokeStyle = '#4E5F4A';
  pen.lineWidth = 3;
  pen.setLineDash([3, 3]);
  pen.beginPath();
  pen.moveTo(0, h * 0.94);
  pen.lineTo(w, h * 0.94);
  pen.stroke();
  pen.setLineDash([]);
}

// The quarters' deck: blue carpet, flecked (a 0.5 m tile).
function drawCarpet(pen, w, h) {
  pen.fillStyle = '#34476E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = hash(k * 3 + 1) > 0.5 ? '#4A5E88' : '#26355A';
    pen.fillRect(hash(k) * w, hash(k + 0.5) * h, 2, 2);
  }
}

// Shaded by the normals its parts carry, so an eased edge rolls the light and a tube reads round.
const finished = (colour, as, o) => worn(std(colour, { flat: false, ...o }), as);

let made = null;
function materials() {
  if (made) return made;
  made = {
    padding: painted(drawPadding, 256, 256, 1.2, 'padding', { bumps: quilting(0.6, 0.6, 0.016, { size: [256, 256] }), every: 0.6 }),
    quilt: painted(drawQuilt, 256, 256, 0.6, 'padding', { bumps: quilting(0.15, 0.15, 0.0075, { flat: 3, pucker: 0.0003 }), every: 0.15 }),
    carpet: painted(drawCarpet, 128, 128, 0.5, 'carpet', { rough: 0.95 }),
    door: painted(drawDoor, 48, 560, 0, 'cloth', { rough: 0.7, bumps: quilting(0.16, 0.315, 0.011, { flat: 4, rows: 6, size: [64, 768] }) }),
    bag: painted(drawBag, 512, 128, 0, 'cloth', { rough: 0.75, bumps: quilting(0.115, 0.44, 0.009, { flat: 3, pucker: 0.0004, columns: 512 / 38, size: [512, 128] }) }),
    tread: finished('#666D74', 'tread', { rough: 0.7, metal: 0.25 }),
    carcass: finished('#767D84', 'enamel', { rough: 0.6, metal: 0.2 }),
    under: finished('#B5AA98', 'under', { rough: 0.7 }),
    laptop: finished('#A9AFB5', 'brushed', { rough: 0.5, metal: 0.15 }),
    shade: finished('#5E646B', 'enamel', { rough: 0.5, metal: 0.15 }),
    worktop: finished('#C4C8CA', 'enamel', { rough: 0.45 }),
    steel: finished('#B4BAC0', 'brushed', { rough: 0.35, metal: 0.55 }),
    basin: finished('#8A929A', 'brushed', { rough: 0.35, metal: 0.5 }),
    glassDark: finished('#141A20', 'glazed', { rough: 0.15, metal: 0.4 }),
    white: finished('#EFEFEA', 'enamel', { rough: 0.5 }),
    linen: finished('#EFEFEA', 'cloth', { rough: 0.9 }),
    mattress: finished('#E2E3DE', 'cloth', { rough: 0.95 }),
    base: finished('#C7C9C6', 'enamel', { rough: 0.7 }),
    trim: finished('#D3D3CC', 'enamel', { rough: 0.7 }),
    webbing: finished('#3A3E44', 'cloth', { rough: 0.9 }),
    navy: finished('#24407E', 'cloth', { rough: 0.85 }),
    cloth: finished('#DCDBD2', 'cloth', { rough: 0.95 }),
    pouch: finished('#4A4F57', 'cloth', { rough: 0.9 }),
    jacket: finished('#1F2C4A', 'cloth', { rough: 0.95 }),
    overall: finished(COLOURS.panelDark, 'cloth', { rough: 0.95 }),
    lining: finished('#E8EEE2', 'cloth', { rough: 0.9 }),
    extinguisher: finished('#C42B22', 'enamel', { rough: 0.4, metal: 0.2 }),
    warm: lit(LAMPS.warm),
    tell: lit(LAMPS.green),
    heaterOn: lit(LAMPS.amber),
    heaterOff: std('#5A4420', { rough: 0.5 }),
  };
  return made;
}

///////////////
// Drawn faces
///////////////

// A plate's lettering, fitted to `wide` pixels and no taller than `tall`.
function letter(pen, words, x, y, wide, tall, { color = '#14171C', align = 'left', weight = 700 } = {}) {
  const size = fitFont(pen, words, wide, tall, FACE, weight, 1);
  text(pen, words, x, y, { font: `${weight} ${size}px ${FACE}`, color, align, base: 'middle', track: '1px' });
}

// A booth's name plate (frame 41): a navy patch with a gold border, the ship's own mark (a
// three-tined fork in a ring) and the berth's name.
const namePlate = (name) => (pen, w, h) => {
  pen.fillStyle = '#1C2C5A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E3B53A';
  pen.lineWidth = h * 0.07;
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
  const [cx, cy, r] = [h * 0.6, h / 2, h * 0.28];
  pen.lineWidth = h * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx, cy + r * 0.75);
  pen.lineTo(cx, cy - r * 0.6);
  for (const dx of [-0.42, 0.42]) {
    pen.moveTo(cx + dx * r, cy - r * 0.6);
    pen.lineTo(cx + dx * r, cy - r * 0.05);
    pen.lineTo(cx, cy + r * 0.1);
  }
  pen.stroke();
  letter(pen, name, (h * 1.05 + w - h * 0.2) / 2, h * 0.53, w - h * 1.45, h * 0.5, { color: '#F4F1E4', align: 'center' });
};

// A laptop's screen: a survey track over the ground's contours, and the readings beside it.
const laptopScreen = (seed, label, lines) => (pen, w, h) => {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#123049';
  pen.fillRect(0, 0, w, h * 0.13);
  letter(pen, label, w * 0.03, h * 0.066, w * 0.6, h * 0.09, { color: SCREEN.caption });
  const map = [w * 0.03, h * 0.17, w * 0.6, h * 0.78];
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = 1;
  pen.strokeRect(...map);
  for (let k = 0; k < 6; k += 1) {
    pen.strokeStyle = k % 2 ? '#2F7F6A' : '#3E9C83';
    pen.lineWidth = 1.5;
    pen.beginPath();
    for (let a = 0; a <= 24; a += 1) {
      const t = (a / 24) * PI * 2;
      const r = (0.1 + k * 0.065) * (1 + 0.18 * Math.sin(t * 3 + seed + k));
      const x = map[0] + map[2] * (0.45 + r * Math.cos(t) * 1.1);
      const y = map[1] + map[3] * (0.5 + r * Math.sin(t) * 1.3);
      if (a) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
  }
  pen.strokeStyle = SCREEN.amber;
  pen.lineWidth = 2;
  pen.beginPath();
  for (let k = 0; k < 5; k += 1) {
    const y = map[1] + map[3] * (0.15 + k * 0.17);
    pen.moveTo(map[0] + map[2] * (k % 2 ? 0.92 : 0.08), y);
    pen.lineTo(map[0] + map[2] * (k % 2 ? 0.08 : 0.92), y);
  }
  pen.stroke();
  lines.forEach((line, i) => {
    letter(pen, line, w * 0.67, h * (0.26 + i * 0.17), w * 0.3, h * 0.1, { color: i ? SCREEN.dim : SCREEN.green, weight: 600 });
  });
};

// The laptop's keys, seen from above.
function drawKeys(pen, w, h) {
  pen.fillStyle = '#2C3036';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [12, 5];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      pen.fillStyle = '#4A5058';
      pen.fillRect(w * 0.06 + (c * w * 0.88) / cols + 1, h * 0.06 + (r * h * 0.56) / rows + 1, (w * 0.88) / cols - 2, (h * 0.56) / rows - 2);
    }
  }
  pen.fillStyle = '#3A3F46';
  pen.fillRect(w * 0.36, h * 0.7, w * 0.28, h * 0.24);
}

// The galley's notice board: the meal hours, the watch, and what to stow before lift.
function drawNotice(pen, w, h) {
  pen.fillStyle = '#F3EFE2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1F2F5C';
  pen.fillRect(0, 0, w, h * 0.17);
  letter(pen, 'GALLEY  TR-05', w * 0.05, h * 0.085, w * 0.9, h * 0.11, { color: '#F3EFE2' });
  const rows = [['MEALS', '0700  1300  1900'], ['WATCH', 'SURVEYOR 06-18'], ['', 'PILOT 18-06'], ['HOT WATER', '85 C'], ['BEFORE LIFT', 'STOW ALL ITEMS']];
  rows.forEach(([key, value], i) => {
    const y = h * (0.28 + i * 0.145);
    if (key) letter(pen, key, w * 0.05, y, w * 0.36, h * 0.085, { color: '#7A2E22' });
    letter(pen, value, w * 0.44, y, w * 0.52, h * 0.085, { color: '#22262C', weight: 600 });
    pen.fillStyle = '#D4CFBE';
    pen.fillRect(w * 0.05, y + h * 0.06, w * 0.9, 1);
  });
}

// A round gauge on a dark plate: the water heater's temperature.
function drawGauge(pen, w, h) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, w * 0.42];
  pen.fillStyle = '#F1F0EA';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.fill();
  pen.strokeStyle = '#1A1D21';
  pen.lineWidth = 2;
  for (let k = 0; k <= 8; k += 1) {
    const a = PI * 0.75 + (k / 8) * PI * 1.5;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    pen.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    pen.stroke();
  }
  pen.strokeStyle = '#C8322A';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.cos(PI * 1.9) * r * 0.8, cy + Math.sin(PI * 1.9) * r * 0.8);
  pen.stroke();
}

// The food warmer's display: its temperature in amber digits.
function drawWarmer(pen, w, h) {
  pen.fillStyle = '#101418';
  pen.fillRect(0, 0, w, h);
  letter(pen, 'WARM 65', w * 0.08, h * 0.52, w * 0.84, h * 0.7, { color: SCREEN.amber });
}

// A net pouch held to the wall over what is stowed in it: packets, a torch, a flannel.
const drawNet = (seed) => (pen, w, h) => {
  pen.fillStyle = '#CFCEC5';
  pen.fillRect(0, 0, w, h);
  const colours = ['#C8642E', '#3C6FB8', '#B9BEC4', '#E7E2C8', '#5B8F5A', '#8A6A48'];
  for (let k = 0; k < 7; k += 1) {
    const c = colours[Math.floor(hash(seed * 31 + k) * colours.length)];
    const x = w * (0.05 + hash(seed + k * 7) * 0.62);
    const y = h * (0.12 + hash(seed * 3 + k) * 0.5);
    pen.fillStyle = c;
    pen.fillRect(x, y, w * (0.14 + hash(k + seed) * 0.16), h * (0.2 + hash(k * 5 + seed) * 0.2));
  }
  pen.strokeStyle = '#2B2E33';
  pen.lineWidth = 2;
  for (let k = -h; k < w + h; k += w / 9) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k + h, 0);
    pen.lineTo(k, h);
    pen.stroke();
  }
  pen.strokeStyle = '#F1F1EC';
  pen.lineWidth = Math.max(4, h * 0.06);
  pen.strokeRect(2, 2, w - 4, h - 4);
};

// Cards held to the quilting with tape: the ground the ship surveyed, a ringed planet, a list.
const drawCards = (seed) => (pen, w, h) => {
  pen.fillStyle = '#E4E3DC';
  pen.fillRect(0, 0, w, h);
  const card = (x, y, cw, ch, turn, paint) => {
    pen.save();
    pen.translate(x + cw / 2, y + ch / 2);
    pen.rotate(turn);
    pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
    pen.fillRect(-cw / 2 + 3, -ch / 2 + 3, cw, ch);
    pen.fillStyle = '#FBFAF4';
    pen.fillRect(-cw / 2, -ch / 2, cw, ch);
    paint(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10);
    pen.restore();
  };
  card(w * 0.04, h * 0.08, w * 0.42, h * 0.5, -0.05, (x, y, cw, ch) => {
    const sky = pen.createLinearGradient(0, y, 0, y + ch);
    sky.addColorStop(0, '#7FA9D6');
    sky.addColorStop(1, '#E7D3A8');
    pen.fillStyle = sky;
    pen.fillRect(x, y, cw, ch);
    pen.fillStyle = '#5A5F66';
    pen.beginPath();
    pen.moveTo(x, y + ch);
    for (let k = 0; k <= 6; k += 1) pen.lineTo(x + (cw * k) / 6, y + ch * (0.45 + 0.3 * hash(seed + k)));
    pen.lineTo(x + cw, y + ch);
    pen.fill();
  });
  card(w * 0.52, h * 0.14, w * 0.42, h * 0.48, 0.06, (x, y, cw, ch) => {
    pen.fillStyle = '#0D1420';
    pen.fillRect(x, y, cw, ch);
    pen.fillStyle = seed % 2 ? '#C98E4C' : '#6FA3C9';
    pen.beginPath();
    pen.arc(x + cw / 2, y + ch / 2, ch * 0.28, 0, PI * 2);
    pen.fill();
    pen.strokeStyle = '#E8DDBE';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.ellipse(x + cw / 2, y + ch / 2, ch * 0.45, ch * 0.1, -0.3, 0, PI * 2);
    pen.stroke();
  });
  card(w * 0.22, h * 0.6, w * 0.5, h * 0.34, 0.02, (x, y, cw, ch) => {
    pen.fillStyle = '#9097A0';
    for (let k = 0; k < 4; k += 1) pen.fillRect(x, y + (ch * (k + 0.3)) / 4.4, cw * (0.6 + 0.35 * hash(seed + k * 3)), 2);
  });
  pen.fillStyle = 'rgba(240, 230, 190, 0.75)';
  for (const [x, y] of [[0.2, 0.06], [0.7, 0.12], [0.45, 0.58]]) pen.fillRect(w * x, h * y, w * 0.1, h * 0.04);
};

// A mirror: pale sky reflected in it, in a thin frame.
function drawMirror(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, '#E6EEF3');
  shade.addColorStop(0.55, '#AEBDC8');
  shade.addColorStop(1, '#D6E0E7');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6E757C';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
}

// A pouch rack on the galley's aft wall: drink pouches, each with its coloured cap.
function drawPouches(pen, w, h) {
  pen.fillStyle = '#C9C8BF';
  pen.fillRect(0, 0, w, h);
  const caps = ['#C8322A', '#3A6FC4', '#F2C230', '#3E7A4A'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const x = w * (0.04 + c * 0.16);
      const y = h * (0.06 + r * 0.32);
      pen.fillStyle = '#D9DDE0';
      pen.fillRect(x, y + h * 0.05, w * 0.13, h * 0.22);
      pen.fillStyle = '#A9AFB5';
      pen.fillRect(x, y + h * 0.2, w * 0.13, h * 0.02);
      pen.fillStyle = caps[(r * 6 + c) % caps.length];
      pen.fillRect(x + w * 0.045, y, w * 0.04, h * 0.05);
    }
    pen.fillStyle = '#2B2E33';
    pen.fillRect(0, h * (0.3 + r * 0.32), w, h * 0.025);
  }
}

// A small grey switch plate with one rocker.
function drawSwitch(pen, w, h) {
  pen.fillStyle = '#8C9399';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2E33';
  pen.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.5);
  pen.fillStyle = '#E4E4DC';
  pen.fillRect(w * 0.38, h * 0.24, w * 0.24, h * 0.2);
}

///////////////
// Fittings both rooms share
///////////////

// A flank window on a wall facing `s` along x (+1: +x): its black bolted frame, and the clear pane
// marked as a window (world/outside.js), named `name`. `fixed` takes the frame and the bolts.
function flankWindow(zone, fixed, mats, x, s, [z, y], name) {
  const ry = s * PI / 2;
  const wallward = s > 0 ? '+x' : '-x';
  onto(fixed, rim(PORTS.w, PORTS.h, PORTS.corner, 0.06, 0.05, 11), mats.frame, wallward, x, z, y);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PORTS.w, PORTS.h, PORTS.corner), 11), mats.glass);
  pane.position.set(x - s * 0.012, y, z);
  pane.rotation.y = ry;
  pane.name = name;
  pane.userData.outside = 'window';
  zone.add(pane);
  const [hw, hh] = [PORTS.w / 2 + 0.03, PORTS.h / 2 + 0.03];
  const bolts = [[-hw, -0.15], [-hw, 0], [-hw, 0.15], [hw, -0.15], [hw, 0], [hw, 0.15], [-0.1, -hh], [0.1, -hh], [-0.1, hh], [0.1, hh]];
  for (const [u, v] of bolts) {
    const bolt = turned(fixed, mats.dark, [[0.0095, 0], [0.007, 0.007], [0, 0.0085]], 6, x + s * 0.049, y + v, z - s * u);
    bolt.rotation.z = -s * PI / 2;
  }
  return pane;
}

// A ceiling vent, w by h: a rolled rim round a dark hollow, its louvres raked across it.
function vent(fixed, mats, x, z, w, h) {
  onto(fixed, rim(w - 0.05, h - 0.05, 0, 0.025, 0.014, 0), mats.panel, '-y', TOP, x, z);
  sheet(fixed, mats.dark, '-y', TOP - 0.002, [x - w / 2 + 0.02, x + w / 2 - 0.02], [z - h / 2 + 0.02, z + h / 2 - 0.02]);
  for (let k = 0; k < 6; k += 1) {
    const louvre = slab(fixed, mats.panel, [x - w / 2 + 0.02, x + w / 2 - 0.02], [TOP - 0.013, TOP - 0.008], [z - h / 2 + 0.03 + (k * (h - 0.06)) / 6, z - h / 2 + 0.03 + ((k + 0.72) * (h - 0.06)) / 6], { ease: 0, open: '-x+x+y' });
    louvre.rotation.x = 0.45;
  }
}

// A pull on a front facing `facing`: a rounded bar `wide` across, standing `deep` off it.
const pull = (fixed, material, facing, at, a, b, wide = 0.14, deep = 0.022) => onto(fixed, eased([wide / 2, 0.009, deep / 2], 0.0065, '-z').translate(0, 0, deep / 2), material, facing, at, a, b);

// A mug standing at (x, y, z), its handle toward `turn`; `full` of something dark.
function mug(fixed, material, mats, x, y, z, turn, full) {
  turned(fixed, material, [[0.033, 0], [0.038, 0.09], [0.036, 0.094], ...(full ? [[0.0335, 0.09], [0.0325, 0.076]] : [])], 18, x, y, z);
  if (full) turned(fixed, mats.dark, [[0.033, 0.078], [0, 0.078]], 18, x, y, z);
  const handle = put(fixed, new THREE.TorusGeometry(0.023, 0.0048, 5, 9, PI), material, x + Math.cos(turn) * 0.034, y + 0.047, z - Math.sin(turn) * 0.034);
  handle.rotation.set(0, turn, -PI / 2, 'YXZ');
}

// A round grab rail between two points, on standoffs reaching `out` back to the wall.
function grabRail(fixed, mats, from, to, out) {
  rail(fixed, [from, to], 0.016, mats.hatch);
  for (const k of [0.08, 0.92]) {
    const p = from.map((v, i) => v + (to[i] - v) * k);
    rail(fixed, [p, p.map((v, i) => v - out[i])], 0.01, mats.track);
  }
}

// A fire extinguisher in its wall bracket, its foot at [x, y, z].
function extinguisher(fixed, own, [x, y, z]) {
  turned(fixed, own.extinguisher, [[0.045, 0], [0.055, 0.012], [0.055, 0.325], [0.046, 0.355], [0.026, 0.375], [0.02, 0.41]], 18, x, y, z);
  slab(fixed, own.webbing, [x - 0.025, x + 0.025], [y + 0.4, y + 0.46], [z - 0.02, z + 0.02], { open: '-y' });
  rail(fixed, [[x + 0.02, y + 0.43, z], [x + 0.06, y + 0.3, z], [x + 0.06, y + 0.12, z]], 0.008, own.webbing);
  for (const h of [0.1, 0.28]) turned(fixed, own.webbing, [[0.0575, -0.01], [0.0575, 0.01]], 18, x, y + h, z);
}

///////////////
// The galley
///////////////

function galley(zone, mats, own) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const [x0, x1] = G.x;    // the starboard wall, the wall against the airlock
  const [zf, za] = G.z;    // the front bulkhead, the bay's forward bulkhead
  const face = za + 0.04;  // the galley's face of the bay's bulkhead
  const edge = C.z[1];     // the counter's front
  const top = C.top;

  // The shell: the non-slip floor, padded ceiling and walls, the flank window's opening and the
  // doorway to the bay.
  sheet(fixed, own.tread, '+y', F, [x0, x1], [za, zf]);
  sheet(fixed, own.padding, '-y', TOP, [x0, x1], [za, zf]);
  wall(fixed, own.padding, '-z', zf, [x0, x1], [F, TOP]);
  wall(fixed, own.padding, '-x', x1, [za, zf], [F, TOP]);
  const [wz, wy] = GALLEY_PORT;
  wall(fixed, own.padding, '+x', x0, [za, zf], [F, TOP], [{ a: [wz - PORTS.w / 2, wz + PORTS.w / 2], b: [wy - PORTS.h / 2, wy + PORTS.h / 2] }]);
  wall(fixed, own.padding, '+z', face, [x0, x1], [F, TOP], [{ a: [D.x - D.half, D.x + D.half], b: [F, F + D.high] }]);
  slab(fixed, mats.panelDark, [x0, x1], [F, F + 0.08], [face, face + 0.012], { ease: 0, open: '-x+x-y-z' });  // kick strips along the walls
  slab(fixed, mats.panelDark, [x1 - 0.012, x1], [F, F + 0.08], [za, zf], { ease: 0, open: '+x-y-z+z' });
  own.window = flankWindow(zone, fixed, mats, x0, 1, GALLEY_PORT, 'trident-galley-window');

  // The opening to the bay: a pale lined reveal through the bulkhead, trimmed on both faces, a
  // threshold strip, and GALLEY beside it on the bay's side.
  const [d0, d1] = [D.x - D.half, D.x + D.half];
  const head = F + D.high;
  for (const [a, b] of [[d0 - 0.05, d0], [d1, d1 + 0.05]]) slab(fixed, own.trim, [a, b], [F, head + 0.05], [za - 0.09, face + 0.02], { open: '-y+y' });
  slab(fixed, own.trim, [d0 - 0.05, d1 + 0.05], [head, head + 0.05], [za - 0.09, face + 0.02], { open: '-x+x+y' });
  for (const z of [za - 0.1, face + 0.025]) {
    for (const [a, b] of [[d0 - 0.11, d0 - 0.04], [d1 + 0.04, d1 + 0.11]]) slab(fixed, mats.panel, [a, b], [F, head + 0.11], [z - 0.008, z + 0.008], { ease: 0.006, open: '-y' });
    slab(fixed, mats.panel, [d0 - 0.05, d1 + 0.05], [head + 0.04, head + 0.11], [z - 0.008, z + 0.008], { ease: 0.006, open: '-x+x' });
  }
  slab(fixed, mats.track, [d0, d1], [F, F + 0.01], [za - 0.1, face + 0.03], { ease: 0.004, open: '-x+x-y' });
  placard(zone, 'GALLEY', 0.36, 0.1, { ground: '#1F2F5C', ink: '#F2F2EC', x: d1 + 0.34, y: F + 1.5, z: za - 0.026, ry: PI });

  // The counter along the front bulkhead: a recessed kick, the carcass, grey fronts, a grey
  // worktop with its wood edge, and a fiddle rail on posts along the front.
  const [cx0, cx1] = C.x;
  slab(fixed, mats.panelDark, [cx0, cx1], [F, F + 0.1], [zf, edge + 0.08], { ease: 0, open: '-x-y+y+z' });
  const sink = { x: cx0 + 1.5, z: -2.9 };
  sheet(fixed, mats.panelDark, '-z', edge + 0.02, [cx0, cx1], [F + 0.1, top - 0.04]);
  slab(fixed, mats.panel, [cx1 - 0.015, cx1], [F + 0.1, top - 0.04], [zf, edge + 0.02], { ease: 0.005, open: '-x+y+z' });
  wall(fixed, own.worktop, '+y', top, [cx0, cx1], [edge - 0.02, zf], [{ a: [sink.x - 0.2, sink.x + 0.2], b: [sink.z - 0.16, sink.z + 0.16] }]);
  slab(fixed, mats.wood, [cx0, cx1 + 0.03], [top - 0.05, top + 0.006], [edge - 0.02, edge - 0.055], { ease: 0.013, open: '-x' });
  slab(fixed, mats.wood, [cx1, cx1 + 0.03], [top - 0.05, top + 0.006], [zf, edge - 0.02], { ease: 0.011, open: '-z+z' });
  rail(fixed, [[cx0 + 0.04, top + 0.05, edge - 0.035], [cx1 - 0.04, top + 0.05, edge - 0.035]], 0.008, own.steel);
  for (let k = 0; k <= 4; k += 1) {
    const x = cx0 + 0.04 + ((cx1 - cx0 - 0.08) * k) / 4;
    rail(fixed, [[x, top, edge - 0.035], [x, top + 0.05, edge - 0.035]], 0.007, own.steel);
  }
  // The fronts, section by section from the starboard wall: a cupboard under a drawer, the food
  // warmer, the cupboard under the sink, a stack of three drawers.
  const door = (a, b, y0, y1) => {
    front(fixed, mats.panel, '-z', edge + 0.02, [a + 0.004, b - 0.004], [y0, y1], 0.02);
    pull(fixed, own.steel, '-z', edge, (a + b) / 2, y1 - y0 > 0.3 ? y1 - 0.05 : (y0 + y1) / 2);
  };
  const rows = { drawer: [top - 0.2, top - 0.05], door: [F + 0.12, top - 0.22] };
  for (const a of [cx0, cx0 + 1.2]) {
    door(a, a + 0.6, ...rows.drawer);
    door(a, a + 0.6, ...rows.door);
  }
  for (const [y0, y1] of [[F + 0.12, F + 0.36], [F + 0.38, F + 0.6], [F + 0.62, top - 0.05]]) door(cx0 + 1.8, cx1, y0, y1);
  const warmer = [cx0 + 0.6, cx0 + 1.2];
  front(fixed, mats.panelDark, '-z', edge + 0.02, [warmer[0] + 0.004, warmer[1] - 0.004], [F + 0.12, top - 0.05], 0.024);
  onto(fixed, rim(0.45, 0.29, 0.03, 0.014, 0.008, 5), own.steel, '-z', edge - 0.004, (warmer[0] + warmer[1]) / 2, F + 0.45);
  front(fixed, own.glassDark, '-z', edge - 0.004, [warmer[0] + 0.075, warmer[1] - 0.075], [F + 0.305, F + 0.595], 0.004, { r: 0.03, fine: 5 });
  pull(fixed, own.steel, '-z', edge - 0.004, (warmer[0] + warmer[1]) / 2, F + 0.638, 0.36, 0.028);
  sign(zone, 0.16, 0.045, drawWarmer, { x: warmer[0] + 0.19, y: top - 0.1, z: edge - 0.006, ry: PI, ppm: 900, fog: false });
  for (const dx of [0.36, 0.46]) {
    const knob = turned(fixed, mats.dark, [[0.021, 0], [0.017, 0.006], [0.015, 0.024], [0.011, 0.027], [0, 0.027]], 10, warmer[0] + dx, top - 0.1, edge - 0.004);
    knob.rotation.x = -PI / 2;
  }
  // The sink let into the worktop and its tap, and what stands on the counter: a board with a
  // meal pouch on it, two mugs.
  onto(fixed, loft(0.4, 0.32, 0.055, 6, [[0.018, 0, 1, 0], [0.015, 0.006, 0, 1], [0.002, 0.006, 0, 1], [-0.004, -0.006, -1, 0], [-0.012, -0.112, -0.95, 0.3], [-0.022, -0.131, -0.7, 0.7], [-0.045, -0.14, 0, 1]]), own.basin, '+y', top, sink.x, sink.z);
  turned(fixed, mats.dark, [[0.026, 0], [0.02, 0.004], [0, 0.002]], 12, sink.x, top - 0.14, sink.z);
  turned(fixed, own.steel, [[0.024, 0], [0.022, 0.006], [0.013, 0.012]], 16, sink.x, top, zf - 0.07);
  const neck = Array.from({ length: 10 }, (_, k) => [sink.x, top + 0.225 + 0.075 * Math.sin((k / 9) * PI * 1.06), zf - 0.145 + 0.075 * Math.cos((k / 9) * PI * 1.06)]);
  rail(fixed, [[sink.x, top, zf - 0.07], ...neck], 0.012, own.steel);
  slab(fixed, own.steel, [sink.x + 0.01, sink.x + 0.09], [top + 0.16, top + 0.175], [zf - 0.065, zf - 0.085], { ease: 0.005, open: '-x' });
  onto(fixed, moulding(0.32, 0.25, 0.016, { r: 0.028, fine: 4, ease: 0.006 }), mats.wood, '+y', top, cx0 + 0.91, -2.875);
  soft(fixed, own.steel, '+y', top + 0.016, cx0 + 0.88, -2.86, 0.13, 0.17, 0.026, { across: 8, up: 9, crease: 0.002 });
  for (const [x, z, turn] of [[cx1 - 0.22, -2.8, 0.4], [cx1 - 0.12, -2.9, -0.9]]) mug(fixed, own.white, mats, x, top, z, turn, true);

  // The cupboards over the counter, labelled, their underside lit by the warm strip lamp along
  // it, and mugs hung on hooks beneath.
  const up = { x: [-2.45, cx1], y: [3.35, 3.95], z: [zf, -2.95] };
  slab(fixed, own.carcass, up.x, up.y, up.z, { open: '-y+z' });
  const third = (up.x[1] - up.x[0]) / 3;
  ['CUPS', 'MEALS', 'SPARES'].forEach((words, k) => {
    const [a, b] = [up.x[0] + k * third, up.x[0] + (k + 1) * third];
    front(fixed, mats.panel, '-z', up.z[1], [a + 0.005, b - 0.005], [up.y[0] + 0.01, up.y[1] - 0.01], 0.02);
    pull(fixed, own.steel, '-z', up.z[1] - 0.02, (a + b) / 2, up.y[0] + 0.048, 0.16, 0.02);
    placard(zone, words, 0.2, 0.055, { x: (a + b) / 2, y: up.y[1] - 0.08, z: up.z[1] - 0.02, ry: PI });
  });
  sheet(fixed, own.under, '-y', up.y[0] - 0.002, up.x, [up.z[1], up.z[0]]);
  slab(fixed, own.warm, [up.x[0] + 0.05, up.x[1] - 0.05], [up.y[0] - 0.012, up.y[0]], [up.z[1] + 0.05, up.z[1] + 0.08]);
  for (let k = 0; k < 4; k += 1) {
    const x = -2.2 + k * 0.14;
    rail(fixed, [[x, up.y[0], -2.75], [x, up.y[0] - 0.05, -2.75]], 0.004, own.steel);
    mug(fixed, k % 2 ? own.white : mats.hatch, mats, x, up.y[0] - 0.145, -2.75, PI / 2 + (k - 1.5) * 0.3, false);
  }

  // The water heater on the bulkhead over the counter's starboard end: a steel tank on two bands,
  // its tap over the worktop, the gauge, the heating lamp (idle), the hot and cold pipes to the
  // ceiling and its plate.
  const tank = { x: -2.78, z: zf - 0.17, y: [2.95, 3.55], r: 0.14 };
  const tall = tank.y[1] - tank.y[0];
  turned(fixed, own.steel, [[0, -0.045], [0.06, -0.041], [0.105, -0.026], [0.131, -0.003], [tank.r, 0.03], [tank.r, tall - 0.03], [0.131, tall + 0.006], [0.105, tall + 0.03], [0.06, tall + 0.046], [0, tall + 0.05]], 28, tank.x, tank.y[0], tank.z);
  for (const y of [tank.y[0] + 0.06, tank.y[1] - 0.04]) {
    turned(fixed, mats.dark, [[tank.r + 0.007, -0.015], [tank.r + 0.007, 0.015]], 28, tank.x, y, tank.z);
    slab(fixed, mats.dark, [tank.x - 0.03, tank.x + 0.03], [y - 0.015, y + 0.015], [zf, tank.z], { ease: 0, open: '-z+z' });
  }
  rail(fixed, [[tank.x, tank.y[0] - 0.04, tank.z - 0.06], [tank.x, tank.y[0] - 0.08, tank.z - 0.12], [tank.x, top + 0.1, tank.z - 0.12]], 0.011, own.steel);
  slab(fixed, mats.dark, [tank.x - 0.035, tank.x + 0.035], [tank.y[0] - 0.08, tank.y[0] - 0.05], [tank.z - 0.12, tank.z - 0.16], { open: '+z' });
  onto(fixed, rim(0.082, 0.082, 0.041, 0.01, 0.018, 6), mats.dark, '-z', tank.z - tank.r + 0.006, tank.x, 3.27);
  printed(sign(zone, 0.09, 0.09, drawGauge, { x: tank.x, y: 3.27, z: tank.z - tank.r - 0.002, ry: PI, ppm: 900, fog: false }), { geometry: new THREE.CircleGeometry(0.043, 28), as: 'print', strength: 0 });
  own.heaterLamp = box(zone, 0.03, 0.03, 0.012, own.heaterOn, tank.x, 3.15, tank.z - tank.r - 0.004, false);
  const wrap = tank.r + 0.002;  // the plate is bent round the tank
  printed(plate(zone, 'HOT WATER', 0.15, 0.05, { ground: '#F2C230', x: tank.x, y: 3.41, z: tank.z - wrap, ry: PI }), { geometry: new THREE.CylinderGeometry(wrap, wrap, 0.05, 8, 1, true, -0.075 / wrap, 0.15 / wrap).translate(0, 0, -wrap) });
  for (const [dx, material] of [[-0.06, mats.red], [0.06, mats.hatch]]) rail(fixed, [[tank.x + dx, tank.y[1] + 0.04, tank.z + 0.04], [tank.x + dx, tank.y[1] + 0.12, zf - 0.04], [tank.x + dx, TOP, zf - 0.04]], 0.013, material);

  // The fold-down stool at STOOL: a floor plate, a pedestal with a foot ring, the hinge head, the
  // padded seat folded down and its yellow release tab.
  const [sx, sz] = LAYOUT.stool;
  turned(fixed, mats.dark, [[0.18, 0], [0.172, 0.014], [0.035, 0.022]], 32, sx, F, sz);
  turned(fixed, own.steel, [[0.034, 0.02], [0.034, 0.57]], 16, sx, F, sz);
  const ring = put(fixed, new THREE.TorusGeometry(0.15, 0.011, 6, 32), own.steel, sx, F + 0.24, sz);
  ring.rotation.x = PI / 2;
  for (const a of [0, 2.1, 4.2]) rail(fixed, [[sx, F + 0.24, sz], [sx + Math.cos(a) * 0.15, F + 0.24, sz + Math.sin(a) * 0.15]], 0.007, own.steel);
  slab(fixed, mats.dark, [sx - 0.07, sx + 0.07], [F + 0.55, F + 0.6], [sz - 0.05, sz + 0.05], { open: '+y' });
  turned(fixed, mats.dark, [[0.186, 0.6], [0.2, 0.62]], 32, sx, F, sz);
  turned(fixed, mats.seat, [[0.194, 0.618], [0.205, 0.638], [0.196, 0.663], [0.165, 0.678], [0, 0.684]], 32, sx, F, sz);
  slab(fixed, mats.handle, [sx - 0.02, sx + 0.02], [F + 0.565, F + 0.585], [sz + 0.05, sz + 0.11], { ease: 0.006 });
  hitBox(zone, 'trident-stool', 0.5, 0.8, 0.5, sx, F + 0.4, sz);

  // The wall against the airlock: the notice board, a grab rail, the table folded flat on its
  // hinge, the extinguisher.
  onto(fixed, rim(0.58, 0.43, 0, 0.024, 0.016, 0), mats.wood, '-x', x1, -3.2, 3.18);
  printed(sign(zone, 0.6, 0.45, drawNotice, { x: x1, y: 3.18, z: -3.2, ry: -PI / 2, ppm: 420, fog: false }), { strength: 0.35 });
  grabRail(fixed, mats, [x1 - 0.06, 3.62, -2.85], [x1 - 0.06, 3.62, -4.35], [-0.06, 0, 0]);
  const table = { z: [-3.65, -4.3], y: [2.35, 2.85] };
  front(fixed, mats.wood, '-x', x1, [table.z[0] + 0.012, table.z[1] - 0.012], [table.y[0] - 0.012, table.y[1] + 0.012], 0.034, { r: 0.04, ease: 0.012 });
  front(fixed, mats.panel, '-x', x1 - 0.034, [table.z[0] - 0.012, table.z[1] + 0.012], [table.y[0] + 0.012, table.y[1] - 0.012], 0.005, { r: 0.028 });
  rail(fixed, [[x1 - 0.02, table.y[0] - 0.01, table.z[0]], [x1 - 0.02, table.y[0] - 0.01, table.z[1]]], 0.012, own.steel);
  for (const z of [table.z[0] - 0.08, table.z[1] + 0.08]) slab(fixed, mats.handle, [x1 - 0.06, x1 - 0.035], [table.y[1] - 0.06, table.y[1] - 0.02], [z - 0.02, z + 0.02], { ease: 0.007, open: '+x' });
  placard(zone, 'TABLE', 0.14, 0.045, { x: x1 - 0.039, y: (table.y[0] + table.y[1]) / 2, z: (table.z[0] + table.z[1]) / 2, ry: -PI / 2 });
  extinguisher(fixed, own, [x1 - 0.08, F + 0.06, -4.48]);
  placard(zone, 'FIRE', 0.12, 0.05, { ground: '#C8322A', ink: '#F2F2EC', x: x1, y: F + 0.72, z: -4.48, ry: -PI / 2 });

  // The aft wall either side of the opening: the drink pouches in their rack over a ledge, the
  // waste flap.
  onto(fixed, rim(0.69, 0.44, 0, 0.016, 0.03, 0), mats.panel, '+z', face, -0.75, 3.05);
  printed(sign(zone, 0.7, 0.45, drawPouches, { x: -0.75, y: 3.05, z: face, ppm: 360, fog: false }), { strength: 2.4, deep: 0.004 });
  slab(fixed, mats.panelDark, [-1.11, -0.39], [2.775, 2.8], [face, face + 0.06], { ease: 0.007, open: '-z' });
  front(fixed, mats.panel, '+z', face, [-2.95, -2.45], [F + 0.08, F + 0.6], 0.02, { r: 0.03 });
  pull(fixed, own.steel, '+z', face + 0.02, -2.7, F + 0.528, 0.16, 0.02);
  placard(zone, 'WASTE', 0.18, 0.05, { x: -2.7, y: F + 0.4, z: face + 0.02 });

  // The ceiling: the lamp's housing and its warm lens over the stool, a vent and a smoke head.
  const [lx, ly, lz] = LAYOUT.lamps.galley[0];
  onto(fixed, rim(0.56, 0.2, 0.03, 0.04, 0.05), mats.panelDark, '-y', TOP, lx, lz);
  front(fixed, own.warm, '-y', TOP, [lx - 0.285, lx + 0.285], [lz - 0.105, lz + 0.105], 0.036, { r: 0.03 });
  vent(fixed, mats, -0.55, -4.15, 0.3, 0.22);
  turned(fixed, own.white, [[0, -0.034], [0.042, -0.029], [0.055, -0.004]], 14, -2.5, TOP, -4.2);
  lamp(zone, [lx, ly, lz], LAMPS.warm, { power: 4.5, distance: 5.5, lens: false });
  zone.add(new THREE.HemisphereLight('#FFF1DC', '#8C8276', 0.4));

  merge(fixed, zone);
}

///////////////
// The crew quarters
///////////////

// A booth's folding doors (frame 41): on each jamb a leaf of two padded panels, the inner hung on
// the jamb, the outer hinged to it with its free edge in the head track. Opening, each leaf first
// folds out of the doorway into a pair standing square to the wall, then the pair swings on round
// its jamb to lie flat against the lobby's wall beside the opening, clear of where the feet go.
// `set(o)`: 0 shut, 1 open.
function foldingDoors(zone, own, s, [z0, z1]) {
  const x = s * HINGE;
  const thick = 0.035;
  const wide = (Math.abs(z1 - z0) / 2 - 0.002) / 2;
  const tall = DOOR_HIGH - 0.03;
  const jambs = [{ z: z0, d: Math.sign(z1 - z0) }, { z: z1, d: Math.sign(z0 - z1) }];
  // Padding both sides of a stiff core, its edges rolled over.
  const padded = loft(wide, tall, 0.012, 1, [[-0.01, -thick / 2, 0, -1], [0, 0.01 - thick / 2, 1, 0], [0, thick / 2 - 0.01, 1, 0], [-0.01, thick / 2, 0, 1]], { back: true });
  const panel = () => put(zone, padded, own.door);
  const panels = jambs.map(() => [panel(), panel()]);
  const stand = (mesh, [ax, az], [bx, bz]) => {
    mesh.position.set((ax + bx) / 2, F + 0.015 + tall / 2, (az + bz) / 2);
    mesh.rotation.y = Math.atan2(-(bz - az), bx - ax);
  };
  const set = (o) => {
    const k = Math.min(1, Math.max(0, o));
    const fold = ease(Math.min(1, k * 2));          // the leaf folding up, 0 to 1
    const swing = ease(Math.max(0, k * 2 - 1));     // the folded pair swinging back to the wall, 0 to 1
    const turn = (PI / 2) * (fold + swing * 0.96);  // the inner panel's turn from shut
    jambs.forEach(({ z, d }, i) => {
      // A point `along` the doorway toward its middle and `off` out into the lobby, from the jamb.
      const at = (along, off) => [x - s * off, z + d * along];
      const [c, n] = [Math.cos(turn), Math.sin(turn)];
      const lift = thick * Math.max(Math.sin(fold * PI / 2), swing);  // the outer panel lies on the inner one's face
      const knee = [wide * c, wide * n];
      stand(panels[i][0], at(0, 0), at(...knee));
      if (swing > 0) stand(panels[i][1], at(knee[0] + n * lift, knee[1] - c * lift), at(n * lift, -c * lift));
      else stand(panels[i][1], at(knee[0] + lift, knee[1]), at(2 * wide * c + lift, 0));
    });
  };
  return { panels, set };
}

function quarters(zone, mats, own) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const [lx0, lx1] = O.x;
  const [lf, la] = O.z;  // the lobby's forward face (the bay's aft bulkhead) and its aft wall
  const H = LAYOUT.aftHatch;

  // The lobby: carpet, padded ceiling and walls, the opening of the bay's aft hatch (its surround is
  // the bay's) and the booths' doorways.
  sheet(fixed, own.carpet, '+y', F, O.x, [la, lf]);
  sheet(fixed, own.padding, '-y', TOP, O.x, [la, lf]);
  wall(fixed, own.padding, '-z', lf, O.x, [F, TOP], [{ a: [H.x - H.half, H.x + H.half], b: [F, F + H.high] }]);
  wall(fixed, own.padding, '+z', la, O.x, [F, TOP]);
  for (const b of LAYOUT.booths) wall(fixed, own.padding, b.s > 0 ? '-x' : '+x', b.s > 0 ? lx1 : lx0, [la, lf], [F, TOP], [{ a: span(...b.door), b: [F, F + DOOR_HIGH] }]);
  for (const x of [lx0, lx1]) slab(fixed, mats.panelDark, [x - 0.012, x + 0.012], [F, F + 0.08], [la, lf], { ease: 0, open: '-y-z+z' });
  slab(fixed, mats.panelDark, O.x, [F, F + 0.08], [la, la + 0.012], { ease: 0, open: '-x+x-y-z' });

  // The lobby's aft wall: three lockers, the jacket on its hook, a grab rail, the lighting panel
  // and its plate, the extinguisher; a warm strip lamp down the ceiling.
  const lw = (lx1 - lx0 - 0.12) / 3;
  ['LINEN', 'O2 MASKS', 'SPARES'].forEach((words, k) => {
    const a = lx0 + 0.06 + k * lw;
    front(fixed, mats.panel, '+z', la, [a + 0.006, a + lw - 0.006], [3.3, 3.98], 0.025);
    pull(fixed, mats.handle, '+z', la + 0.025, a + lw / 2, 3.375, 0.07, 0.018);
    placard(zone, words, lw * 0.8, 0.055, { x: a + lw / 2, y: 3.88, z: la + 0.025 });
  });
  const coat = { x: -0.33, y: 3.2, z: la + 0.07 };
  rail(fixed, [[coat.x, coat.y + 0.04, la], [coat.x, coat.y + 0.04, coat.z], [coat.x, coat.y + 0.07, coat.z + 0.01]], 0.007, own.steel);
  rail(fixed, [[coat.x - 0.07, coat.y - 0.06, coat.z], [coat.x, coat.y + 0.03, coat.z], [coat.x + 0.07, coat.y - 0.06, coat.z]], 0.005, own.webbing);
  // Hung by its collar: narrow at the shoulders, its folds falling open toward the hem.
  const falls = (v) => (v > 0.3 ? 1 - 0.42 * ((v - 0.3) / 0.7) ** 1.6 : 1);
  soft(fixed, own.jacket, '+z', la + 0.02, coat.x, coat.y - 0.36, 0.38, 0.62, 0.1, { across: 10, up: 7, gather: falls, crease: 0.007, seed: 3 });
  soft(fixed, own.jacket, '+z', la + 0.06, coat.x, coat.y - 0.07, 0.19, 0.075, 0.062, { across: 7, up: 5 });
  slab(fixed, own.cloth, [coat.x - 0.004, coat.x + 0.004], [coat.y - 0.57, coat.y - 0.12], [coat.z + 0.03, coat.z + 0.053], { ease: 0, open: '-z-y+y' });
  for (const s of [-1, 1]) {
    const sleeve = soft(fixed, own.jacket, '+z', la + 0.025, coat.x + s * 0.2, coat.y - 0.36, 0.1, 0.52, 0.09, { across: 6, up: 8, crease: 0.004, seed: 5 + s });
    sleeve.rotation.z = s * 0.12;
  }
  grabRail(fixed, mats, [0.06, F + 1.0, la + 0.07], [lx1 - 0.1, F + 1.0, la + 0.07], [0, 0, 0.07]);
  printed(sign(zone, 0.24, 0.2, (pen, w, h) => switches(pen, w, h, { seed: 41, title: 'QTRS' }), { x: 0.4, y: 3.05, z: la, ppm: 500, fog: false }), { strength: 1.8, deep: 0.012, r: 0.012 });
  placard(zone, 'CREW QUARTERS', 0.3, 0.06, { x: 0.4, y: 3.21, z: la });
  extinguisher(fixed, own, [0.45, F + 0.06, la + 0.08]);
  slab(fixed, mats.panelDark, [-0.06, 0.06], [TOP - 0.03, TOP], [la + 0.2, lf - 0.2], { ease: 0.01, open: '+y' });
  slab(fixed, own.warm, [-0.04, 0.04], [TOP - 0.038, TOP - 0.028], [la + 0.22, lf - 0.22], { ease: 0.005, open: '+y' });

  // Each booth.
  own.booths = [];
  LAYOUT.booths.forEach((b, i) => {
    const s = b.s;
    const X = (v) => s * v;  // a distance out from the middle, on this booth's side
    const [inner, outer] = [X(0.8), X(3.0)];
    const [bf, ba] = b.z;                                // the booth's forward and aft walls
    const facing = s > 0 ? ['+x', '-x'] : ['-x', '+x'];  // the inner wall's face, the outer wall's
    const door = span(...b.door);

    // The shell, quilted all round: the doorway in the inner wall, the window in the outer.
    sheet(fixed, own.carpet, '+y', F, b.x, [ba, bf]);
    sheet(fixed, own.quilt, '-y', TOP, b.x, [ba, bf]);
    wall(fixed, own.quilt, facing[0], inner, [ba, bf], [F, TOP], [{ a: door, b: [F, F + DOOR_HIGH] }]);
    const [wz, wy] = BOOTH_PORT;
    wall(fixed, own.quilt, facing[1], outer, [ba, bf], [F, TOP], [{ a: [wz - PORTS.w / 2, wz + PORTS.w / 2], b: [wy - PORTS.h / 2, wy + PORTS.h / 2] }]);
    wall(fixed, own.quilt, '-z', bf, b.x, [F, TOP]);
    wall(fixed, own.quilt, '+z', ba, b.x, [F, TOP]);
    const pane = flankWindow(zone, fixed, mats, outer, -s, BOOTH_PORT, `trident-booth-window-${sideName(b)}`);

    // The doorway: a white lining between the lobby's wall and the booth's, a threshold strip, the
    // name plate over it on the lobby's side, and the folding doors.
    const lining = span(X(0.725), X(0.825));
    for (const [a, c] of [[door[0] - 0.035, door[0]], [door[1], door[1] + 0.035]]) slab(fixed, own.trim, lining, [F, F + DOOR_HIGH + 0.035], [a, c], { ease: 0.01, open: '-y+y' });
    slab(fixed, own.trim, lining, [F + DOOR_HIGH, F + DOOR_HIGH + 0.035], [door[0] - 0.035, door[1] + 0.035], { ease: 0.01, open: '-z+z' });
    slab(fixed, mats.track, lining, [F, F + 0.008], door, { ease: 0.003, open: '-y-z+z' });
    printed(sign(zone, 0.5, 0.16, namePlate(b.name), { x: X(0.75), y: F + DOOR_HIGH + 0.15, z: (door[0] + door[1]) / 2, ry: -s * PI / 2, ppm: 600, fog: false }), { deep: 0.006, r: 0.014, fine: 2, strength: 1.2, as: 'cloth' });
    const doors = foldingDoors(zone, own, s, b.door);
    doors.set(STATE.booths[i] ? 1 : 0);
    hitBox(zone, `trident-booth-${sideName(b)}`, 0.2, 1.8, door[1] - door[0], X(0.76), F + 1.0, (door[0] + door[1]) / 2);

    // The bunk along the aft wall: its base with two drawers, the mattress and its padded lee
    // rail, the green sleeping bag with its hood and two restraint straps, the pillow at the
    // outboard end where the head lies.
    const bz = [ba, K.z[0] - 0.02];
    slab(fixed, own.base, span(X(0.81), X(2.99)), [F, F + 0.42], bz, { ease: 0.01, open: '-x+x-y-z' });
    for (const [a, c] of [[1.05, 1.85], [2.0, 2.8]]) {
      sheet(fixed, mats.panelDark, '+z', bz[1] + 0.002, span(X(a - 0.012), X(c + 0.012)), [F + 0.068, F + 0.372]);
      front(fixed, own.trim, '+z', bz[1] + 0.003, span(X(a), X(c)), [F + 0.08, F + 0.36], 0.016);
      pull(fixed, own.webbing, '+z', bz[1] + 0.019, X((a + c) / 2), F + 0.315, 0.12, 0.014);
    }
    put(fixed, roundedBox(2.14, 0.13, Math.abs(bz[1] - ba) - 0.02, 0.04, 2), own.mattress, X(1.9), F + 0.485, (ba + bz[1]) / 2);
    put(fixed, roundedBox(2.08, 0.16, 0.04, 0.019, 1), own.mattress, X(1.9), F + 0.58, bz[1] + 0.015);
    // The bag lies lofted, drawn down under its two straps; its top is turned back at the open mouth.
    const held = [1.25, 2.05].map((a) => (X(a) - X(1.675)) / 0.775);
    const lies = [...held, ...[-1, -0.93, -0.78, -0.3, -0.1, 0.1, 0.3, 0.78, 0.93, 1], ...held.flatMap((u) => [u - 0.1, u + 0.1])].sort((p, q) => p - q);
    const pressed = (u) => 1 - 0.26 * Math.max(...held.map((at) => Math.exp(-(((u - at) / 0.075) ** 2))));
    soft(fixed, own.bag, '+y', F + 0.545, X(1.675), -10.24, 1.55, 0.44, 0.155, { across: lies, up: 7, press: pressed, crease: 0.006, seed: i + 1 });
    // The lining turned back over it: as full as the bag itself and a little prouder, so it lies on it.
    soft(fixed, own.lining, '+y', F + 0.545, X(2.26), -10.24, 0.3, 0.456, 0.168, { across: 8, up: 9, crease: 0.003, seed: i + 7 });
    // Lived in: two pouches clipped to the aft wall over the bunk, and a jacket hung by its collar on a strap.
    soft(fixed, own.webbing, '+z', ba, X(2.25), F + 0.98, 0.22, 0.17, 0.095, { across: 7, up: 6 });
    soft(fixed, own.linen, '+z', ba, X(1.98), F + 1.0, 0.18, 0.14, 0.08, { across: 7, up: 6 });
    const jacket = soft(fixed, own.overall, '+z', ba, X(0.98), F + 1.05, 0.42, 0.5, 0.09, { across: 10, up: 7, gather: falls, crease: 0.007, seed: i + 11 });
    jacket.rotation.z = s * 0.05;
    slab(fixed, own.webbing, span(X(0.96), X(1.0)), [F + 1.26, F + 1.42], [ba, ba + 0.012], { ease: 0, open: '-z' });
    for (const a of [1.25, 2.05]) {
      strap(fixed, own.webbing, [[X(a), F + 0.5, -10.49], [X(a), F + 0.61, -10.458], [X(a), F + 0.655, -10.39], [X(a), F + 0.667, -10.24], [X(a), F + 0.655, -10.09], [X(a), F + 0.61, -10.022], [X(a), F + 0.5, -9.985]], 0.045, 0.006, 'x', 12);
      slab(fixed, own.steel, span(X(a - 0.032), X(a + 0.032)), [F + 0.664, F + 0.678], [-10.27, -10.21], { open: '-y' });
    }
    soft(fixed, own.linen, '+y', F + 0.545, X(2.8), -10.24, 0.3, 0.43, 0.13, { across: 9, up: 9, crease: 0.005, seed: i + 2 });
    hitBox(zone, `trident-bunk-${sideName(b)}`, 1.2, 0.6, 0.6, X(2.2), K.top, (K.z[0] + K.z[1]) / 2);

    // The aft wall over the bunk (frame 40): the laptop open on its bracket, the blue stowage bag
    // and the white one held by a cargo strap, a dark wash kit, tie-down cords crossed over the
    // quilting.
    const wallZ = ba;
    const lap = { x: X(1.55), y: 3.06, z: [wallZ + 0.06, wallZ + 0.29] };
    slab(fixed, mats.dark, span(X(1.5), X(1.6)), [lap.y - 0.14, lap.y - 0.01], [wallZ, wallZ + 0.012], { ease: 0, open: '-z' });
    for (const dx of [-0.12, 0.12]) slab(fixed, own.shade, span(X(1.55 + dx - 0.01), X(1.55 + dx + 0.01)), [lap.y - 0.03, lap.y - 0.01], [wallZ, lap.z[1] - 0.02], { ease: 0, open: '+y-z' });
    slab(fixed, own.laptop, span(X(1.38), X(1.72)), [lap.y - 0.01, lap.y + 0.006], lap.z);
    printed(sign(zone, 0.32, 0.2, drawKeys, { x: lap.x, y: lap.y + 0.0055, z: (lap.z[0] + lap.z[1]) / 2, rx: -PI / 2, ppm: 600, fog: false }), { deep: 0.0015, strength: 1.8 });
    const lid = new THREE.Group();
    lid.position.set(lap.x, lap.y + 0.006, lap.z[0] + 0.005);
    lid.rotation.x = -0.2;
    fixed.add(lid);
    slab(lid, own.laptop, [-0.17, 0.17], [0, 0.23], [-0.005, 0.005], { ease: 0.004 });
    const lines = s > 0 ? ['SWATH 14/22', 'DEPTH 412 M', 'GAIN 0.8'] : ['FUEL 82 PCT', 'ORBIT 3 OF 5', 'NEXT BURN T-41'];
    sign(lid, 0.31, 0.2, laptopScreen(i + 2, s > 0 ? 'SURVEY LINES' : 'FLIGHT PLAN', lines), { x: 0, y: 0.115, z: 0.0055, ppm: 900, fog: false });
    soft(fixed, own.navy, '+z', wallZ, X(1.08), 3.8, 0.44, 0.26, 0.185, { across: 10, up: 8, crease: 0.006, seed: i + 4 });
    printed(sign(zone, 0.1, 0.05, (pen, w, h) => {
      pen.fillStyle = '#F2F2EC';
      pen.fillRect(0, 0, w, h);
      letter(pen, s > 0 ? 'SURV-2' : 'PLT-1', w * 0.08, h * 0.52, w * 0.84, h * 0.7);
    }, { x: X(1.08), y: 3.738, z: wallZ + 0.187, ppm: 600, fog: false }), { deep: 0.003, strength: 0, as: 'cloth' });
    soft(fixed, own.cloth, '+z', wallZ, X(2.0), 3.78, 0.42, 0.3, 0.18, { across: 10, up: 8, crease: 0.006, seed: i + 7 });
    strap(fixed, own.webbing, [[X(0.84), 3.78, wallZ + 0.008], [X(0.9), 3.78, wallZ + 0.17], [X(1.15), 3.78, wallZ + 0.196], [X(1.56), 3.78, wallZ + 0.196], [X(2.0), 3.78, wallZ + 0.193], [X(2.22), 3.78, wallZ + 0.16], [X(2.3), 3.78, wallZ + 0.008]], 0.04, 0.006, 'y', 14);
    slab(fixed, own.steel, span(X(1.52), X(1.6)), [3.75, 3.81], [wallZ + 0.194, wallZ + 0.21], { open: '-z' });
    for (const a of [0.84, 2.3]) slab(fixed, own.steel, span(X(a - 0.02), X(a + 0.02)), [3.74, 3.82], [wallZ, wallZ + 0.014], { open: '-z' });
    soft(fixed, own.pouch, '+z', wallZ, X(2.78), 3.62, 0.21, 0.13, 0.1, { across: 7, up: 6, seed: i + 9 });
    for (const [a, c] of [[[1.95, 2.62], [2.9, 3.42]], [[1.95, 3.42], [2.9, 2.62]]]) {
      rail(fixed, [[X(a[0]), a[1], wallZ + 0.012], [X(c[0]), c[1], wallZ + 0.012]], 0.004, own.webbing);
      for (const [u, v] of [a, c]) slab(fixed, own.steel, span(X(u - 0.015), X(u + 0.015)), [v - 0.015, v + 0.015], [wallZ, wallZ + 0.02], { ease: 0.007, open: '-z' });
    }

    // The inner wall over the bunk: cards taped to the quilting and the lamp's switch with its
    // green tell-tale. The outer wall ahead of the window: a net pouch of odds and ends.
    const toInner = facing[0] === '+x' ? PI / 2 : -PI / 2;
    printed(sign(zone, 0.42, 0.34, drawCards(i + 1), { x: inner, y: 3.35, z: -10.22, ry: toInner, ppm: 420, fog: false }), { strength: 0.5 });
    printed(sign(zone, 0.07, 0.1, drawSwitch, { x: inner, y: 2.86, z: -10.02, ry: toInner, ppm: 600, fog: false }), { deep: 0.01, strength: 1.8 });
    box(zone, 0.008, 0.012, 0.012, own.tell, inner + s * 0.008, 2.94, -10.02, false);
    printed(sign(zone, 0.36, 0.42, drawNet(i + 3), { x: outer, y: 2.78, z: -9.42, ry: -toInner, ppm: 360, fog: false }), { as: 'cloth', rough: 0.85, strength: 1.2, geometry: stuffed(0.36, 0.42, 0.075, { across: 9, up: 9, crease: 0.005, seed: i }) });

    // The forward wall: a tall garment bag on a strap, a mirror, a grab rail.
    soft(fixed, own.cloth, '-z', bf, X(2.62), 3.0, 0.38, 1.3, 0.1, { across: 8, up: 9, gather: falls, crease: 0.007, seed: i + 11 });
    strap(fixed, own.webbing, [[2.415, 0.004], [2.45, 0.075], [2.53, 0.104], [2.71, 0.104], [2.79, 0.075], [2.825, 0.004]].map(([x, off]) => [X(x), 3.2, bf - off]), 0.04, 0.005, 'y', 10, -1);
    rail(fixed, [[X(2.62), 3.62, bf - 0.045], [X(2.62), 3.72, bf - 0.01]], 0.006, own.steel);
    onto(fixed, rim(0.26, 0.34, 0.03, 0.016, 0.018), own.steel, '-z', bf, X(1.55), 3.4);
    printed(sign(zone, 0.28, 0.36, drawMirror, { x: X(1.55), y: 3.4, z: bf, ry: PI, ppm: 300, fog: false }), { as: 'glazed', rough: 0.06, metal: 0.55, strength: 0, deep: 0.006, r: 0.04 });
    grabRail(fixed, mats, [X(1.1), 2.95, bf - 0.07], [X(2.15), 2.95, bf - 0.07], [0, 0, -0.07]);

    // The reading lamp on its gooseneck from the ceiling, its warm lens lit; the booth's point
    // light is the lamp's (plan.js LAYOUT.lamps.bunks). A vent beside it.
    const [ax, ay, az] = LAYOUT.lamps.bunks[i];
    turned(fixed, mats.panelDark, [[0, -0.018], [0.044, -0.01], [0.052, 0]], 12, ax, TOP, az - 0.12);
    rail(fixed, new THREE.CatmullRomCurve3([[ax, TOP, az - 0.12], [ax, TOP - 0.06, az - 0.125], [ax, ay + 0.1, az - 0.06], [ax, ay + 0.04, az - 0.012]].map((p) => new THREE.Vector3(...p))).getPoints(6).map((p) => p.toArray()), 0.0078, mats.dark);
    const shade = turned(fixed, own.shade, [[0.045, -0.036], [0.05, -0.042], [0.049, -0.018], [0.034, 0.024], [0.02, 0.038], [0, 0.042]], 12, ax, ay + 0.01, az);
    shade.rotation.x = 0.35;
    const lens = turned(zone, own.warm, [[0, -0.006], [0.028, -0.004], [0.046, 0.003]], 14, ax, ay - 0.024, az - 0.012);
    lens.rotation.x = 0.35;
    glow(zone, LAMPS.warm, 0.22, ax, ay - 0.05, az + 0.02, 0.5);
    lamp(zone, [ax, ay, az], READING, { power: 3.2, distance: 4.5, lens: false });
    vent(fixed, mats, X(2.55), -9.5, 0.26, 0.2);

    own.booths.push({ pane, doors });
  });
  zone.add(new THREE.HemisphereLight('#FFF1DC', '#8C8276', 0.42));

  merge(fixed, zone);
}

///////////////
// The piece
///////////////

export function build({ zones }) {
  const mats = surfaces();
  const own = { ...materials() };
  galley(zones.galley, mats, own);
  quarters(zones.bunks, mats, own);
  return { heaterLamp: own.heaterLamp, galleyWindow: own.window, booths: own.booths };
}

export const controls = [
  { id: 'trident-stool', part: 'trident-stool', kind: 'seat', act: 'sit', label: 'Galley stool: sit', seat: { eye: STOOL.eye, look: STOOL.look, stand: STOOL.stand } },
  ...LAYOUT.booths.flatMap((b, i) => [
    { id: `trident-bunk-${sideName(b)}`, part: `trident-bunk-${sideName(b)}`, kind: 'seat', act: 'sit', label: `${b.name} bunk: lie down`, seat: { eye: BUNKS[i].eye, look: BUNKS[i].look, stand: BUNKS[i].stand } },
    {
      id: `trident-booth-${sideName(b)}`,
      part: `trident-booth-${sideName(b)}`,
      kind: 'door',
      label: `${b.name} booth: open or shut`,
      tip: () => `${b.name} booth: ${STATE.booths[i] ? 'shut' : 'open'} the doors`,
      seconds: 1.1,
      // A click shuts the open doors, the next opens them; the doorway has no floor once they are
      // shut, and has it back once they are open.
      move: (p, own, state) => {
        const open = !state.on;
        if (p >= 1) STATE.booths[i] = open;
        own?.booths?.[i]?.doors.set(open ? p : 1 - p);
      },
    },
  ]),
];

// The water heater's lamp is lit while it heats: six seconds in every ten.
export function idle(t, own) {
  if (!own?.heaterLamp || !made) return;
  own.heaterLamp.material = t % 10 < 6 ? made.heaterOn : made.heaterOff;
}

export function cockpit() {
  return {};
}
