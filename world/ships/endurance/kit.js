// What every file of the Endurance's inside shares: its materials, as the film dressed its sets
// (frames in design.md): small white square tiles and black bolted frames in the cryo module (24,
// 25); teal tile and teal quilting where the windows are (27, 34); brown quilting in the comms module
// (30); grey quilting with white bags netted to it in the lab (32); white quilted cargo bags held by
// beige straps in the connecting module (21); a dark cockpit of black seats and small lit panels
// (36, 37); brushed steel for TARS (28, 37). The rooms are dim and cool, lit by their own lamps:
// rectangular lamps in white frames, oval lamps, a fluorescent tube. Nothing is striped for hazard
// and nothing is stencilled large: the sets carry small labels and a small flag at most.
//
// Also: the heaps many small parts are gathered into so each room draws in a few calls, the join of
// those heaps zone by zone, and the makers for what recurs: the round hatchway in its thick black
// bolted rim, the rounded-square window in its thick white frame, a strapped cargo bag, a lamp;
// how a display shows the sessions of a space, and the blink of a tell-tale while a session waits on
// the owner; and the plain stand-in a part builds until it is built for real (blockout).
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, canvasTex, sign } from '../../../storyboard/rig.js';
import { wear, palette, smoothed } from '../../../storyboard/shipkit.js';
import { ROOMS, OPENINGS, HATCHWAY, DOOR, OPENING, GROW, CLEAR, TUBE } from './plan.js';

const WELL = TUBE.well;

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// The inside, as the frames show it.
export const COLOURS = {
  tile: '#E4E6E3',     // the cryo module's small white square tiles (24)
  grout: '#CED2D0',    // shallow scored joints between the tiles
  teal: '#4D7778',     // teal tile and teal quilting round the windows and in the lab's seating side (27, 34)
  brown: '#6A5948',    // the comms module's quilted padding (30)
  quilt: '#7D8385',    // the lab's grey quilted squares (32)
  bag: '#E2E0D8',      // white quilted cargo bags (21, 32)
  strap: '#BFAE8A',    // their beige straps
  frame: '#EDEDE8',    // thick white window frames and round-cornered pressure doors (27, 33)
  door: '#9EA3A5',     // the grey pressure door in the cryo module's middle recess (24)
  rim: '#17191B',      // the thick black bolted rims of hatchways and recesses (21, 24)
  bolt: '#3A3D40',
  floor: '#55595D',    // the dark grey deck
  dark: '#1C1F22',     // the cockpit's panels and bezels (36, 37)
  seat: '#151719',     // the cockpit's black upholstered seats (36)
  blue: '#2F5590',     // the lab's blue seats (34)
  desk: '#5A97BE',     // the lab's pale-blue desk (32)
  steel: '#B8BCBF',    // TARS's brushed blocks (37)
  rail: '#8A9095',     // grab rails and ladder rungs (20)
  green: '#BFEFD0',    // the cockpit's green-white lit panels (36)
  amber: '#E8A33A',    // amber lamp clusters (37), the comms lamps (30)
  cyan: '#5FD6E8',     // screens and TARS's text (28, 37)
  red: '#D9432F',      // red lamps on the comms rack (31), the emergency bags (29)
  yellow: '#E2B935',   // the arrow decals on the pressure door (24), the defibrillator (25)
  ink: '#1C1F23',      // labels
  screen: '#06100E',   // a screen switched off
};

// The lamps of the inside: practical lamps, few and dim.
export const LAMPS = {
  cool: '#E6EEF2',     // the rectangular ceiling lamps in white frames (24)
  oval: '#F0EEE4',     // the lab's oval ceiling lamps (32)
  tube: '#E8F4EE',     // the docking tube's fluorescent lamp (20)
  warm: '#FFC861',     // the comms console's yellow lamps (30)
  panel: '#9FE0C0',    // the cockpit's glow off its lit panels (36)
  alarm: '#FF5A3C',    // tell-tales; never a point light
  transit: '#CFE4FF',  // the wash of bent starlight through the wormhole
};

///////////////
// Batching
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// A heap of triangles for one material, made into one mesh at the end. `eased` keeps where a box or a
// rod lies in it and how to make it again with soft edges, for a mesh of the rooms (mesh below); the
// hull's own heaps stay as plain as they were counted.
export function bin() {
  return { position: [], normal: [], uv: [] };
}
const easedLater = (into, start, make) => (into.eased ??= []).push({ start, end: into.position.length / 3, first: into.position.slice(start * 3, start * 3 + 3), make });

// One flat piece through four corners, turned to face `facing`; normals per corner if given, for a
// surface that curves on.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : dot(n, facing) >= 0 ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w').
export function block(into, c, axes, half, skip = []) {
  const [u, v, w] = axes.map(unit);
  const corner = (i, j, k) => [0, 1, 2].map((d) => c[d] + i * half[0] * u[d] + j * half[1] * v[d] + k * half[2] * w[d]);
  const faces = [
    ['+u', u, [corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)]],
    ['-u', u.map((x) => -x), [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)]],
    ['+v', v, [corner(-1, 1, -1), corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1)]],
    ['-v', v.map((x) => -x), [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)]],
    ['+w', w, [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)]],
    ['-w', w.map((x) => -x), [corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), corner(1, -1, -1)]],
  ];
  const start = into.position.length / 3;
  for (const [name, facing, corners] of faces) if (!skip.includes(name)) quad(into, corners, facing);
  const [thin, mid] = [...half].sort((p, q) => p - q);
  if (thin >= EASE.thin && mid >= EASE.mid) easedLater(into, start, (heap) => easedBlock(heap, c, [u, v, w], half, skip));
}

// The boxes that are eased: at least this thick and this wide (half sizes, metres). A smaller one is a
// bolt head or a trim line: its edge hardly shows, and the rooms' triangles go to the larger ones.
const EASE = { thin: 0.02, mid: 0.05, most: 0.02 };

// The same box with its edges cut back and the light rolled round them: each face keeps its own
// normal, and the narrow faces between run from one face's normal to the next one's. An edge of a face
// left off stays square, so a box still closes against what it stands on.
function easedBlock(into, c, axes, half, skip) {
  const r = Math.min(EASE.most, Math.min(...half) * 0.55);
  const name = (axis, side) => `${side > 0 ? '+' : '-'}${'uvw'[axis]}`;
  const there = (axis, side) => !skip.includes(name(axis, side));
  const facing = (axis, side) => axes[axis].map((x) => x * side);
  // The corner `s` (three signs) of the face across `axis`.
  const at = (axis, s) => [0, 1, 2].map((d) => c[d] + [0, 1, 2].reduce((sum, k) => sum + s[k] * (half[k] - (k !== axis && there(k, s[k]) ? r : 0)) * axes[k][d], 0));
  const signs = (pairs) => {
    const s = [0, 0, 0];
    for (const [axis, side] of pairs) s[axis] = side;
    return s;
  };
  for (let a = 0; a < 3; a += 1) {
    const [b, e] = [(a + 1) % 3, (a + 2) % 3];
    for (const i of [-1, 1]) {
      if (there(a, i)) quad(into, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([j, k]) => at(a, signs([[a, i], [b, j], [e, k]]))), facing(a, i));
      for (const j of [-1, 1]) {
        if (!there(a, i) || !there(b, j)) continue;
        const [p, q] = [facing(a, i), facing(b, j)];
        const end = (face, k) => at(face, signs([[a, i], [b, j], [e, k]]));
        quad(into, [end(a, -1), end(a, 1), end(b, 1), end(b, -1)], unit([0, 1, 2].map((d) => p[d] + q[d])), [[0, 0], [1, 0], [1, 0.02], [0, 0.02]], [p, p, q, q]);
      }
    }
  }
  const hand = Math.sign(dot(cross(axes[0], axes[1]), axes[2]));  // axes given left-handed turn a corner's order round
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) {
    const s = [i, j, l];
    if (![0, 1, 2].every((axis) => there(axis, s[axis]))) continue;
    for (const axis of i * j * l * hand > 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...at(axis, s));
      into.normal.push(...facing(axis, s[axis]));
      into.uv.push(0, 0);
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, with `sides` faces: a pipe, a rail, a rung. One thick enough for its
// corners to show has more of them in the rooms.
export function rod(into, a, b, radius, sides = 6) {
  const start = into.position.length / 3;
  rodOf(into, a, b, radius, sides);
  const round = radius >= 0.03 ? 14 : radius >= 0.014 ? 10 : sides;
  if (round > sides) easedLater(into, start, (heap) => rodOf(heap, a, b, radius, round));
}
function rodOf(into, a, b, radius, sides) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [
      [0, 1, 2].map((d) => a[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring[1][d] * radius),
    ];
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A rod along a run of points.
export function pipe(into, points, radius, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides);
}

// A heap with its boxes and rods made again with soft edges, wherever the heap has been moved to since.
function easing(into) {
  if (!into.eased?.length) return into;
  const made = bin();
  const fixed = into.fixed?.map((run) => [...run]);
  const take = (from, to) => {
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) for (let i = from * size; i < to * size; i += 1) made[name].push(into[name][i]);
  };
  let done = 0;
  for (const { start, end, first, make } of into.eased) {
    take(done, start);
    const from = made.position.length / 3;
    make(made);
    (made.kept ??= []).push([from, made.position.length / 3]);
    const moved = first.map((v, d) => into.position[start * 3 + d] - v);
    if (moved.some((v) => v !== 0)) for (let i = from * 3; i < made.position.length; i += 1) made.position[i] += moved[i % 3];
    const more = made.position.length / 3 - from - (end - start);
    into.fixed?.forEach((run, n) => run.forEach((at, k) => { if (at >= end) fixed[n][k] += more; }));
    done = end;
  }
  take(done, into.position.length / 3);
  if (fixed) made.fixed = fixed;
  return made;
}

// The light rolled over whatever turns gently in a mesh: a corner that still has its own flat face's
// normal takes the mean of the faces round it that turn less than `crease` from it. Corners given a
// normal by their maker keep it, and so do the `kept` runs of corners (eased boxes and rods).
function rolled(geometry, kept = [], crease = 0.85) {
  const at = geometry.attributes.position.array;
  const given = geometry.attributes.normal.array;
  const soft = smoothed(geometry.clone(), crease).attributes.normal.array;
  const own = new Uint8Array(at.length / 3);
  for (const [from, to] of kept) own.fill(1, from, to);
  for (let i = 0; i < at.length; i += 9) {
    if (own[i / 3]) continue;
    const n = unit(cross([0, 1, 2].map((d) => at[i + 3 + d] - at[i + d]), [0, 1, 2].map((d) => at[i + 6 + d] - at[i + d])));
    for (let k = i; k < i + 9; k += 3) {
      if (n[0] * given[k] + n[1] * given[k + 1] + n[2] * given[k + 2] < 0.9995) continue;
      if (soft[k] || soft[k + 1] || soft[k + 2]) for (let d = 0; d < 3; d += 1) given[k + d] = soft[k + d];
    }
  }
}

// What the hull hangs outside through mesh() below: seen from far off, and counted in the hull's share.
const OUTSIDE = new Set(['endurance-hatch-rim', 'endurance-debris-plates', 'endurance-riven-skin', 'endurance-exposed-bracing']);

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate has
// its faces mapped in room metres, so a tile or a quilt keeps one scale on every part: each triangle
// is mapped on the plane its own face lies nearest (so a face is never smeared across two), except
// those a maker has mapped itself (into.fixed, runs of corners, as tube does by arc length).
export function mesh(parent, heap, material, name = '') {
  if (!heap.position.length) return null;
  const inside = material.isMeshStandardMaterial && !OUTSIDE.has(name);
  const into = inside ? easing(heap) : heap;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    const uvs = into.uv;
    const p = into.position;
    const kept = new Uint8Array(p.length / 3);
    for (const [from, to] of into.fixed ?? []) kept.fill(1, from, to);
    for (let i = 0; i < p.length / 3; i += 3) {
      if (kept[i]) continue;
      const corner = (k) => [p[(i + k) * 3], p[(i + k) * 3 + 1], p[(i + k) * 3 + 2]];
      const [nx, ny, nz] = cross(sub(corner(1), corner(0)), sub(corner(2), corner(0))).map(Math.abs);
      const flat = ny >= Math.max(nx, nz);
      const [a, b] = flat ? [0, 2] : nx > nz ? [2, 1] : [0, 1];
      for (let k = 0; k < 3; k += 1) {
        uvs[(i + k) * 2] = p[(i + k) * 3 + a];
        uvs[(i + k) * 2 + 1] = p[(i + k) * 3 + b];
      }
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  if (inside) {
    // A plain material a room made for itself is worn by its finish, unless the room has worn it.
    const { map, transparent, emissiveMap, userData } = material;
    if (!map && !emissiveMap && !transparent && !userData.made && !userData.wear && finish(material)) worn(material, finish(material));
    rolled(geometry, into.kept);
    if (material.flatShading) {
      material.flatShading = false;  // every maker gives its normals; drawn flat, no edge would roll
      material.needsUpdate = true;
    }
  }
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `endurance-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `endurance-${prefix}-${name}`);
  return made;
}

// An unseen box round a small control, so it is easier to point at.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
export function hitBox(parent, name, w, h, d, x, y, z, turn = 0) {
  const made = new THREE.Mesh(REACH, UNSEEN);
  made.scale.set(w, h, d);
  made.position.set(x, y, z);
  made.rotation.y = turn;
  made.name = name;
  parent.add(made);
  return made;
}

// A flat floor (or ceiling) from a list of [x, z] corners at height y, facing `up` (1) or down (-1),
// with `holes` (lists of corners) cut out of it.
export function plate(into, points, y, up = 1, holes = []) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const n = up > 0 ? [0, 1, 0] : [0, -1, 0];
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), y, -p.getY(k)]);
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))[1] * up >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...n);
      into.uv.push(tri[k][0], tri[k][2]);
    }
  }
  geometry.dispose();
}

// A flat wall across z = at (`across` 'z', facing +z or -z by `facing`) or across x = at (`across`
// 'x'), from `from` to `to` along it and `low` to `high`, with holes cut out of it: rectangles
// [a0, a1, y0, y1], or outlines [[a, y], ...] (outline below).
export function wall(into, { across = 'z', at, from, to, low, high, facing, holes = [] }) {
  const shape = new THREE.Shape([[from, low], [to, low], [to, high], [from, high]].map(([a, y]) => new THREE.Vector2(a, y)));
  for (const hole of holes) {
    const points = typeof hole[0] === 'number' ? [[hole[0], hole[2]], [hole[1], hole[2]], [hole[1], hole[3]], [hole[0], hole[3]]] : hole;
    shape.holes.push(new THREE.Path(points.map(([a, y]) => new THREE.Vector2(a, y))));
  }
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const point = (k) => (across === 'z' ? [p.getX(k), p.getY(k), at] : [at, p.getY(k), p.getX(k)]);
  const n = across === 'z' ? [0, 0, facing] : [facing, 0, 0];
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map(point);
    const order = dot(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...n);
      into.uv.push(across === 'z' ? tri[k][0] : tri[k][2], tri[k][1]);
    }
  }
  geometry.dispose();
}

///////////////
// Outlines
///////////////

// The outline of a round hatchway (plan.js HATCHWAY) in a wall, about its middle `a` along the wall
// and the floor `y0`: a circle, its foot cut flat where it dips below the floor. `grow` metres larger
// all round. [a, y] pairs, round once.
export function roundHole(a, y0, grow = 0, steps = 28) {
  const r = HATCHWAY.r + grow;
  const cy = y0 + HATCHWAY.y;
  const points = [];
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * TAU;
    points.push([a + r * Math.cos(t), Math.max(grow > 0 ? y0 - grow : y0 + 0.008, cy + r * Math.sin(t))]);  // the sill kept off the floor's plane
  }
  return points;
}

// A rectangle `w` by `h` with its corners rounded `r`, about [a, y] (its middle): the rounded-square
// window (27, 30, 34), the recesses (24), the pressure doors (33). `steps` per corner.
export function rounded(a, y, w, h, r, steps = 4) {
  const points = [];
  const corners = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [cx, cy, q] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const t = ((q + i / steps) * Math.PI) / 2;
      points.push([a + cx + r * Math.cos(t), y + cy + r * Math.sin(t)]);
    }
  }
  return points;
}

// The pressure door between the airlock and the cockpit, about its middle `a` and the floor `y0`.
export const doorHole = (a, y0, grow = 0) => rounded(a, y0 + DOOR.tall / 2 + grow / 2, DOOR.wide + 2 * grow, DOOR.tall + grow, DOOR.corner + grow);

// The way in through the Ranger's hatch, in the room: the hull's opening grown by GROW, its head
// corners rounded, its foot square on the floor.
export function hatchHole(a, y0, grow = 0) {
  const half = OPENING.half * GROW + grow;
  const high = OPENING.high * GROW + grow;
  const r = OPENING.corner * GROW + grow;
  const points = [[a - half, y0], [a + half, y0]];
  for (let i = 0; i <= 5; i += 1) {
    const t = (i / 5) * (Math.PI / 2);
    points.push([a + half - r + r * Math.cos(t), y0 + high - r + r * Math.sin(t)]);
  }
  for (let i = 0; i <= 5; i += 1) {
    const t = Math.PI / 2 + (i / 5) * (Math.PI / 2);
    points.push([a - half + r + r * Math.cos(t), y0 + high - r + r * Math.sin(t)]);
  }
  return points;
}

// The hole an opening of plan.js OPENINGS cuts in its room's wall: [a, y] pairs along that wall.
export function openingHole({ room, middle, shape }, grow = 0) {
  const y0 = ROOMS[room].floor;
  if (shape === 'round') return roundHole(middle, y0, grow);
  if (shape === 'door') return doorHole(middle, y0, grow);
  return hatchHole(middle, y0, grow);
}

///////////////
// Makers
///////////////

// A flat band between two outlines (an outline and the same grown), placed in 3D by `at(a, y)` and
// facing `n`: the face of a rim or a frame.
export function band(into, inner, outer, at, n) {
  const count = inner.length;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    quad(into, [at(...inner[i]), at(...inner[j]), at(...outer[j]), at(...outer[i])], n);
  }
}

// The reveal of an opening through a wall: the outline swept `deep` through it, facing in toward
// the opening's middle, placed by `at(a, y, d)` with d from 0 to `deep`.
export function reveal(into, outline, at, deep, middle) {
  const count = outline.length;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    const [a0, y0] = outline[i];
    const [a1, y1] = outline[j];
    const toward = unit(sub(at(middle[0], middle[1], deep / 2), at((a0 + a1) / 2, (y0 + y1) / 2, deep / 2)));
    quad(into, [at(a0, y0, 0), at(a1, y1, 0), at(a1, y1, deep), at(a0, y0, deep)], toward);
  }
}

// The ring of an opening's rim or frame, from the hole's edge `inner` to its own edge `outer`, standing
// `proud` of the wall: its face, both edges rolled over `r`, and its outer side back to the wall. The
// reveal through the wall starts `r` behind the face.
function rolledBand(into, inner, outer, at, proud, r, inward) {
  const count = inner.length;
  const out = inner.map(([a, y], i) => {
    const [da, dy] = [outer[i][0] - a, outer[i][1] - y];
    const l = Math.hypot(da, dy) || 1;
    return [da / l, dy / l];
  });
  const way = out.map(([a, y]) => unit(sub(at(a, y, 0), at(0, 0, 0))));
  const back = way.map((n) => n.map((v) => -v));
  const flatOn = way.map(() => inward);
  const step = (ring, k) => ring.map(([a, y], i) => [a + out[i][0] * k, y + out[i][1] * k]);
  const rings = [
    [inner, proud - r, back], [step(inner, r), proud, flatOn], [step(outer, -r), proud, flatOn], [outer, proud - r, way], [outer, 0, way],
  ];
  for (let k = 1; k < rings.length; k += 1) {
    const [[p, d0, n0], [q, d1, n1]] = [rings[k - 1], rings[k]];
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      quad(into, [at(...p[i], d0), at(...p[j], d0), at(...q[j], d1), at(...q[i], d1)], unit([0, 1, 2].map((d) => n0[i][d] + n1[i][d] + n0[j][d] + n1[j][d])), undefined, [n0[i], n0[j], n1[j], n1[i]]);
    }
  }
}

// Where a point of a wall's outline is in the room: `wall` one of '-x', '+x', '-z', '+z' of room
// `id`, `a` along it, `y` up it and `d` out of it into the room.
export function onWall(id, wall) {
  const { x, z } = ROOMS[id];
  const inward = { '-x': [1, 0, 0], '+x': [-1, 0, 0], '-z': [0, 0, 1], '+z': [0, 0, -1] }[wall];
  const plane = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[wall];
  const alongX = wall[1] === 'z';
  return {
    inward,
    at: (a, y, d = 0) => (alongX ? [a, y, plane + inward[2] * d] : [plane + inward[0] * d, y, a]),
  };
}

// A round hatchway's rim on the room side of a wall (21, 23, 28): a thick black ring `HATCHWAY.rim`
// wide standing `proud` off the wall, its reveal through the wall's `deep`, and a bolt every so often
// round it. Into `rims` the ring and its reveal, into `bolts` the bolt heads.
export function hatchRim(rims, bolts, { room, wall, middle }, { proud = 0.06, deep = 0.12, count = 16 } = {}) {
  const { at, inward } = onWall(room, wall);
  const y0 = ROOMS[room].floor;
  const inner = roundHole(middle, y0, 0);
  const outer = roundHole(middle, y0, HATCHWAY.rim);
  const r0 = Math.min(0.022, proud / 2);
  rolledBand(rims, inner, outer, at, proud, r0, inward);
  reveal(rims, inner, (a, y, d) => at(a, y, proud - r0 - d), deep + proud - r0, [middle, y0 + HATCHWAY.y]);
  for (let i = 0; i < count; i += 1) {
    const t = ((i + 0.5) / count) * TAU;
    const r = HATCHWAY.r + HATCHWAY.rim / 2;
    const y = y0 + HATCHWAY.y + r * Math.sin(t);
    if (y < y0 + 0.04) continue;
    const c = at(middle + r * Math.cos(t), y, proud + 0.012);
    // Its back is sunk in the rim, so it has none.
    const back = ['u', 'v', 'w'].flatMap((axis, k) => (inward[k] ? [`${inward[k] > 0 ? '-' : '+'}${axis}`] : []));
    block(bolts, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.022, 0.022, 0.022].map((v, k) => (inward[k] ? 0.014 : v)), back);
  }
}

// A flat piece cut to an outline of [a, y] pairs, placed in 3D by `at(a, y)` and facing `n`: a
// pane, a screen, a leaf.
export function flat(outline, at, n) {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([a, y]) => new THREE.Vector2(a, y))));
  const p = geometry.attributes.position;
  for (let k = 0; k < p.count; k += 1) p.setXYZ(k, ...at(p.getX(k), p.getY(k)));
  const index = geometry.index.array;
  const corner = (k) => [p.getX(index[k]), p.getY(index[k]), p.getZ(index[k])];
  if (index.length && dot(cross(sub(corner(1), corner(0)), sub(corner(2), corner(0))), n) < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  const normal = geometry.attributes.normal;
  for (let k = 0; k < normal.count; k += 1) normal.setXYZ(k, ...n);
  geometry.computeBoundingSphere();
  return geometry;
}

// A rounded-square window in a thick white frame (27, 30, 34), set in wall `wall` of room `id`
// about [a, y], `w` by `h` inside: the frame's face and its reveal into `frames`, and the pane, a
// real opening onto outside (userData.outside 'window'), added to `zone`. Returns the pane.
export function roundWindow(zone, frames, id, wall, a, y, w, h, { r = 0.12, frame = 0.1, deep = 0.12, name = '' } = {}) {
  const { at, inward } = onWall(id, wall);
  const inner = rounded(a, y, w, h, r);
  const outer = rounded(a, y, w + 2 * frame, h + 2 * frame, r + frame);
  rolledBand(frames, inner, outer, at, 0.03, 0.014, inward);
  reveal(frames, inner, (pa, py, d) => at(pa, py, 0.016 - d), deep - 0.014, [a, y]);
  const pane = new THREE.Mesh(flat(inner, (pa, py) => at(pa, py, 0.03 - deep), inward), basic('#CFE3F0', { opacity: 0.12, fog: false }));
  pane.userData.outside = 'window';
  pane.name = name;
  zone.add(pane);
  return pane;
}

// The Ranger's top hatch, drawn on a leaf `wide` by `tall` metres: a white plate in a dark rim, a
// round ribbed port ringed with bolt blocks, its small dark porthole and a bar under it (17, 18).
export function hatchFace(wide, tall) {
  const ppm = 220;
  return canvasTex(Math.round(wide * ppm), Math.round(tall * ppm), (pen, w, h) => {
    const TAU = Math.PI * 2;
    pen.fillStyle = '#5B6064';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#D9DCDB';
    pen.fillRect(w * 0.04, h * 0.03, w * 0.92, h * 0.86);
    pen.strokeStyle = '#9DA2A4';
    pen.lineWidth = 3;
    pen.strokeRect(w * 0.09, h * 0.06, w * 0.82, h * 0.8);
    const [cx, cy, r] = [w / 2, h * 0.46, w * 0.36];
    pen.fillStyle = '#3B4044';
    pen.beginPath();
    pen.arc(cx, cy, r * 1.08, 0, TAU);
    pen.fill();
    pen.fillStyle = '#8C9194';
    pen.beginPath();
    pen.arc(cx, cy, r * 0.94, 0, TAU);
    pen.fill();
    for (let i = 0; i < 16; i += 1) {
      const t = (i / 16) * TAU;
      pen.save();
      pen.translate(cx + Math.cos(t) * r * 1.0, cy + Math.sin(t) * r * 1.0);
      pen.rotate(t);
      pen.fillStyle = '#C8CCCD';
      pen.fillRect(-r * 0.07, -r * 0.05, r * 0.14, r * 0.1);
      pen.restore();
    }
    pen.strokeStyle = '#6A6F73';
    pen.lineWidth = 4;
    for (let i = 0; i < 12; i += 1) {
      const t = (i / 12) * TAU;
      pen.beginPath();
      pen.moveTo(cx + Math.cos(t) * r * 0.3, cy + Math.sin(t) * r * 0.3);
      pen.lineTo(cx + Math.cos(t) * r * 0.88, cy + Math.sin(t) * r * 0.88);
      pen.stroke();
    }
    pen.fillStyle = '#2E3336';
    pen.beginPath();
    pen.arc(cx, cy, r * 0.26, 0, TAU);
    pen.fill();
    pen.fillStyle = '#16242C';
    pen.beginPath();
    pen.arc(cx, cy, r * 0.17, 0, TAU);
    pen.fill();
    pen.fillStyle = '#4A4F53';
    pen.fillRect(cx - r * 0.5, cy + r * 0.52, r, r * 0.08);
  });
}

// Frame 17: the outboard pressure face, with three latch tracks in the circular docking fitting.
export function dockingFace(wide, tall, port) {
  const ppm = 270;
  return canvasTex(Math.round(wide * ppm), Math.round(tall * ppm), (pen, w, h) => {
    const [x, y, r] = [w / 2, h * (1 - port.y / tall), (port.radius - port.lip) * w / wide];
    pen.fillStyle = '#5F656A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C9CDCB';
    pen.fillRect(w * 0.07, h * 0.09, w * 0.86, h * 0.79);
    pen.strokeStyle = '#72787A';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.09, h * 0.12, w * 0.82, h * 0.73);
    pen.fillStyle = '#A7ACAC';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    for (let i = 0; i < 3; i += 1) {
      pen.save();
      pen.translate(x, y);
      pen.rotate((i * TAU) / 3);
      pen.fillStyle = '#535B5E';
      pen.fillRect(-r * 0.12, -r * 0.84, r * 0.24, r * 0.63);
      pen.fillStyle = '#D8DBD8';
      pen.fillRect(-r * 0.06, -r * 0.77, r * 0.12, r * 0.52);
      pen.restore();
    }
    pen.fillStyle = '#697276';
    pen.beginPath();
    pen.arc(x, y, r * 0.14, 0, TAU);
    pen.fill();
  });
}

// A soft cargo bag strapped to a wall, as the film stows its kit (21, 32): a padded block of cloth
// `size` [w, h, d] about c, its back to the wall it faces away from (`facing`, along x or z), two
// beige straps round it and a pull tab.
export function bag(cloth, webbing, c, [w, h, d], facing = [0, 0, 1]) {
  const n = unit(facing);
  const side = unit(cross([0, 1, 0], n));
  const up = [0, 1, 0];
  const at = (a, y, f) => c.map((v, i) => v + side[i] * a + up[i] * y + n[i] * f);
  // From its back to its shoulder, then rounded over to its front, each ring of points with the way it
  // faces there.
  const ROLL = [0, 1, 2, 3].map((i) => (i / 3) * (Math.PI / 2));
  const ring = (kw, kh, corner, depth, lean) => rounded(0, 0, w * kw, h * kh, corner, 3).map(([a, y], i) => {
    const t = ((Math.floor(i / 4) + (i % 4) / 3) * Math.PI) / 2;
    return { p: at(a, y, depth), n: unit([0, 1, 2].map((k) => (side[k] * Math.cos(t) + up[k] * Math.sin(t)) * Math.cos(lean) + n[k] * Math.sin(lean))) };
  });
  const rings = [ring(0.94, 0.94, 0.06, -d / 2, -0.1), ...ROLL.map((t) => ring(0.84 + 0.16 * Math.cos(t), 0.8 + 0.2 * Math.cos(t), 0.08 - 0.015 * Math.sin(t), d * (0.1 + 0.4 * Math.sin(t)), t))];
  for (let k = 1; k < rings.length; k += 1) {
    const [low, high] = [rings[k - 1], rings[k]];
    for (let i = 0; i < low.length; i += 1) {
      const j = (i + 1) % low.length;
      if (low[i].p.every((v, axis) => Math.abs(v - low[j].p[axis]) < 1e-6)) continue;
      const four = [low[i], low[j], high[j], high[i]];
      quad(cloth, four.map(({ p }) => p), unit([0, 1, 2].map((axis) => low[i].n[axis] + low[j].n[axis] + high[i].n[axis] + high[j].n[axis])), undefined, four.map(({ n: way }) => way));
    }
  }
  const front = rings.at(-1).map(({ p }) => p);
  for (let i = 1; i < front.length - 1; i += 1) {
    const three = [front[0], front[i], front[i + 1]];
    const turned = dot(cross(sub(three[1], three[0]), sub(three[2], three[0])), n) >= 0 ? three : [three[0], three[2], three[1]];
    for (const p of turned) {
      cloth.position.push(...p);
      cloth.normal.push(...n);
      const local = sub(p, c);
      cloth.uv.push(dot(local, side), local[1]);
    }
  }
  const over = ROLL.map((t) => [h * (0.4 + 0.1 * Math.cos(t)), d * (0.1 + 0.4 * Math.sin(t)) + 0.005, t]);
  const route = [...over.map(([y, f, t]) => [-y - 0.004 * Math.cos(t), f, -t]), ...over.toReversed().map(([y, f, t]) => [y + 0.004 * Math.cos(t), f, t])];
  for (const s of [-0.28, 0.28]) {
    const x = s * w;
    for (let i = 1; i < route.length; i += 1) {
      const [[a, f, ta], [b, g, tb]] = [route[i - 1], route[i]];
      const way = (y, t) => unit([0, 1, 2].map((axis) => up[axis] * Math.sign(y) * Math.cos(t) + n[axis] * Math.abs(Math.sin(t))));
      quad(webbing, [at(x - 0.02, a, f), at(x + 0.02, a, f), at(x + 0.02, b, g), at(x - 0.02, b, g)], unit([0, 1, 2].map((axis) => way(a, ta)[axis] + way(b, tb)[axis])), undefined, [way(a, ta), way(a, ta), way(b, tb), way(b, tb)]);
    }
  }
  block(webbing, at(0, h * 0.3, d / 2 + 0.006), [side, up, n], [0.03, 0.012, 0.006]);
}

// The same bag packed full, for a room it is seen close in: its outline bows out on every side, its
// front domes up from there and the straps lie over it. `round` is the points of its outline, `over`
// the turns of a strap, `domes` the rings of its front, each a share of the outline, and `lift` how far
// the straps stand off the cloth (more on a coarser front, whose flats would come through them). Its
// quilting is laid over it as one cloth and kept so (mesh above). Returns `on(a, y)`, where a fitting sewn to it
// sits: a placing (p, q, depth) out of its front `a` along it and `y` up it from its middle.
export function fullBag(cloth, webbing, c, [w, h, d], facing = [0, 0, 1], { round = 28, over = 10, domes = [1, 0.975, 0.9, 0.74, 0.45], lift: proud = 0.005 } = {}) {
  const n = unit(facing);
  const up = [0, 1, 0];
  const side = unit(cross(up, n));
  const at = (a, y, f) => c.map((v, k) => v + side[k] * a + up[k] * y + n[k] * f);
  const [SQUARE, DOME] = [4, 3];
  const power = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  // How far out from its middle (0) to its outline (1) a point is, how deep the front is there, and
  // the way it faces.
  const share = (a, y) => Math.min(1, (Math.abs((2 * a) / w) ** SQUARE + Math.abs((2 * y) / h) ** SQUARE) ** (1 / SQUARE));
  const depth = (s) => (d / 2) * (1 - s ** DOME) ** (1 / DOME);
  const way = (a, y) => {
    const s = Math.max(1e-6, share(a, y));
    const [p, q] = [[a, w], [y, h]].map(([v, size]) => (power((2 * v) / size, SQUARE - 1) * s ** (DOME - SQUARE) * 2) / size);
    return unit([0, 1, 2].map((k) => side[k] * p + up[k] * q + (n[k] * ((2 * depth(s)) / d) ** (DOME - 1) * 2) / d));
  };
  // Its outline, turning evenly, and rings of it from the wall out to the front.
  const outline = Array.from({ length: round }, (_, i) => {
    const t = ((i + 0.5) / round) * TAU;
    const [p, q] = [w * Math.cos(t), h * Math.sin(t)].map((v) => power(v, 1 / (SQUARE - 1)));
    const long = (Math.abs(p) ** SQUARE + Math.abs(q) ** SQUARE) ** (1 / SQUARE);
    return [((p / long) * w) / 2, ((q / long) * h) / 2];
  });
  const ring = (s, f = depth(s)) => outline.map(([a, y]) => ({ p: at(a * s, y * s, f), n: way(a * s, y * s) }));
  const back = ring(0.94, -d / 2).map(({ p }, i) => ({ p, n: unit(way(...outline[i]).map((v, k) => v - 0.3 * n[k])) }));
  const rings = [back, ...domes.map((s) => ring(s))];
  // The quilting (three squares to a repeat) runs from the middle of the front over the shoulder to the
  // wall by the length of the cloth, so no line of it breaks on a corner: a stitch line under each
  // strap, and one across the middle.
  const sewn = (a, y) => [a / (1.68 * w) + 1 / 6, (y * 2) / (3 * (h + 1.6 * d))];
  outline.forEach(([a, y], i) => {
    const out = way(a, y);
    const [across, rise] = unit([power(dot(out, side), 3), power(out[1], 3), 0]);  // straight over each side, turning at the corners
    let [from, long] = [at(0, 0, d / 2), 0];
    for (let k = rings.length - 1; k >= 0; k -= 1) {
      const s = k ? domes[k - 1] : 1;
      long += Math.hypot(...sub(rings[k][i].p, from));
      from = rings[k][i].p;
      const more = long - s * Math.hypot(a, y);
      rings[k][i].uv = sewn(a * s + across * more, y * s + rise * more);
    }
  });
  const start = cloth.position.length / 3;
  const patch = (into, four) => quad(into, four.map(({ p }) => p), unit([0, 1, 2].map((k) => four.reduce((sum, corner) => sum + corner.n[k], 0))), four[0].uv && four.map(({ uv }) => uv), four.map((corner) => corner.n));
  for (let k = 1; k < rings.length; k += 1) {
    for (let i = 0; i < round; i += 1) {
      const j = (i + 1) % round;
      patch(cloth, [rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]]);
    }
  }
  const [front, middle] = [rings.at(-1), { p: at(0, 0, d / 2), n, uv: sewn(0, 0) }];
  for (let i = 0; i < round; i += 1) {
    const [a, b] = [front[i], front[(i + 1) % round]];
    const three = dot(cross(sub(a.p, middle.p), sub(b.p, middle.p)), n) >= 0 ? [middle, a, b] : [middle, b, a];
    for (const corner of three) {
      cloth.position.push(...corner.p);
      cloth.normal.push(...corner.n);
      cloth.uv.push(...corner.uv);
    }
  }
  (cloth.fixed ??= []).push([start, cloth.position.length / 3]);
  // Each strap from the wall over the front and back to the wall, its two edges turned down to the cloth.
  for (const x of [-0.28 * w, 0.28 * w]) {
    const run = (a, lift) => {
      const top = (h / 2) * (1 - Math.abs((2 * a) / w) ** SQUARE) ** (1 / SQUARE);
      const points = Array.from({ length: over + 1 }, (_, i) => {
        const y = top * power(Math.cos((i / over) * Math.PI), 0.7);
        const faces = way(a, y);
        return { p: at(a, y, depth(share(a, y))).map((v, k) => v + faces[k] * lift), n: faces };
      });
      const wall = (y, end) => ({ p: at(a, y * 0.94, -d / 2).map((v, k) => v + end.n[k] * lift), n: end.n });
      return [wall(top, points[0]), ...points, wall(-top, points[over])];
    };
    const strap = [[-0.021, -0.001, -0.8], [-0.018, proud, 0], [0.018, proud, 0], [0.021, -0.001, 0.8]]
      .map(([a, lift, lean]) => run(x + a, lift).map(({ p, n: faces }) => ({ p, n: unit(faces.map((v, k) => v + side[k] * lean)) })));
    for (let e = 1; e < strap.length; e += 1) {
      for (let i = 1; i < strap[e].length; i += 1) patch(webbing, [strap[e - 1][i - 1], strap[e][i - 1], strap[e][i], strap[e - 1][i]]);
    }
  }
  return (a, y) => {
    const faces = way(a, y);
    const along = unit(cross(up, faces));
    const rise = cross(faces, along);
    const from = at(a, y, depth(share(a, y)));
    return (p, q, out) => from.map((v, k) => v + along[k] * p + rise[k] * q + faces[k] * out);
  };
}

// A round tube from a to b ([x, y, z], its axis), `r` inside, its skin facing in: the docking tube's
// wall. `from` and `to` are the bearings round the axis it covers (0 straight up), so a walkway can
// run along its floor. Its skin is mapped in metres round it and along it, and kept so (mesh above).
export function tube(into, a, b, r, { sides = 16, from = 0, to = TAU } = {}) {
  const axis = unit(sub(b, a));
  const long = Math.hypot(...sub(b, a));
  const start = into.position.length / 3;
  const up = [0, 1, 0];
  const side = unit(cross(axis, up));
  for (let k = 0; k < sides; k += 1) {
    const t0 = from + ((to - from) * k) / sides;
    const t1 = from + ((to - from) * (k + 1)) / sides;
    const out0 = [0, 1, 2].map((d) => Math.cos(t0) * up[d] + Math.sin(t0) * side[d]);
    const out1 = [0, 1, 2].map((d) => Math.cos(t1) * up[d] + Math.sin(t1) * side[d]);
    const corners = [
      [0, 1, 2].map((d) => a[d] + out0[d] * r),
      [0, 1, 2].map((d) => b[d] + out0[d] * r),
      [0, 1, 2].map((d) => b[d] + out1[d] * r),
      [0, 1, 2].map((d) => a[d] + out1[d] * r),
    ];
    const inward = (o) => o.map((v) => -v);
    quad(into, corners, inward(unit([0, 1, 2].map((d) => out0[d] + out1[d]))), [[t0 * r, 0], [t0 * r, long], [t1 * r, long], [t1 * r, 0]], [inward(out0), inward(out0), inward(out1), inward(out1)]);
  }
  (into.fixed ??= []).push([start, into.position.length / 3]);
}

// A lamp's face from a to b, `wide` across, facing down: a lamp material, so it glows.
export function strip(into, a, b, wide = 0.12) {
  const along = unit(sub(b, a));
  const side = unit(cross(along, [0, 1, 0]));
  const h = wide / 2;
  quad(into, [[a[0] - side[0] * h, a[1], a[2] - side[2] * h], [b[0] - side[0] * h, b[1], b[2] - side[2] * h], [b[0] + side[0] * h, b[1], b[2] + side[2] * h], [a[0] + side[0] * h, a[1], a[2] + side[2] * h]], [0, -1, 0]);
}

// A point light at [x, y, z] in `colour`, for a ceiling lamp or a lit panel. The rooms are dim:
// keep `power` low and let the lamps' own faces read bright.
export function lamp(parent, [x, y, z], colour, { power = 0.9, reach = 7, decay = 1.8 } = {}) {
  const light = new THREE.PointLight(colour, power, reach, decay);
  light.position.set(x, y, z);
  parent.add(light);
  return light;
}

// A room's fill, so its far corners are not black, and its key: a soft light from overhead, cool
// and low, so the room reads dim and the lamps carry it. Both are off until an idle finds the owner
// in the zone (gate below), so they never light the rooms seen through a doorway.
const KEY = { colour: '#E4ECF0', share: 1.0, from: [0.5, 3.0, 0.8] };
export function fill(zone, power = 0.6, sky = '#C8D4DA', ground = '#26292C') {
  const light = new THREE.HemisphereLight(sky, ground, power * 0.7);
  light.visible = false;
  const key = new THREE.DirectionalLight(KEY.colour, power * KEY.share);
  key.position.set(...KEY.from);
  key.target.position.set(0, -1, 0);
  light.add(key, key.target);
  zone.add(light);
  return light;
}

// Every fill of `fills` ({ zone: light }) on only while the owner stands in its zone.
export function gate(fills, drive = {}) {
  for (const [zone, light] of Object.entries(fills ?? {})) light.visible = drive.zone === zone;
}

// A screen that shows the outside camera's picture (userData.outside 'screen'), taken afresh only
// `rate` times a second: the picture is taken (world/outside.js) only while a screen is on show, so
// the flagged screen shows for one frame in each tick, and a twin just in front of it, not flagged,
// holds the last picture between.
export function twinScreen(screen) {
  const twin = new THREE.Mesh(screen.geometry, screen.material);
  twin.position.copy(screen.position);
  twin.quaternion.copy(screen.quaternion);
  twin.translateZ(0.0015);
  twin.name = `${screen.name}-held`;
  screen.parent.add(twin);
  return twin;
}
export function holdScreen(screen, twin, t, rate = 10) {
  if (!screen || !twin) return;
  if (twin.material !== screen.material) twin.material = screen.material;
  const tick = Math.floor(t * rate);
  screen.visible = tick !== screen.userData.tick;
  screen.userData.tick = tick;
}

// A label: words in the ship's narrow capitals centred on [x, y].
export function stencil(pen, x, y, words, size, ink = COLOURS.ink, track = '2px') {
  pen.fillStyle = ink;
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  pen.letterSpacing = track;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}

// A small white label plate with a black border and a few lines on it.
export function placard(parent, w, h, lines, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ppm = 200, ground = '#F2F0EA', ink = COLOURS.ink } = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, ph * 0.04);
    pen.strokeRect(pen.lineWidth, pen.lineWidth, pw - pen.lineWidth * 2, ph - pen.lineWidth * 2);
    lines.forEach((words, i) => stencil(pen, pw / 2, (ph * (i + 1)) / (lines.length + 1), words, (ph / (lines.length + 1)) * 0.62, ink));
  }, { x, y, z, rx, ry, rz, ppm, fog: false });
}

///////////////
// What the surfaces are made of
///////////////

// The inside is lit by its own lamps and a low cool fill, brighter from above; nothing glows but them.
palette('endurance', {
  sky: new THREE.Color('#C8D4DA').multiplyScalar(0.07),
  ground: new THREE.Color('#7E868A').multiplyScalar(0.1),
  ahead: new THREE.Color(0),
});

// The photographed sets the ship's surfaces wear, by what each is made of. She is a clean, well-used
// research ship: a little handling dirt in the corners, no chipped paint and no rust. None is given a
// mirror of its own, so her metal keeps the cool reflections it had.
const CLEAN = { ship: 'endurance', ahead: 0, scale: 1.4, grime: 0.14, chips: 0, relief: 0.02, spread: 0.05, dirt: '#2C2D2C' };
const MADE = {
  enamel: { ...CLEAN, set: 'plastic', setScale: 0.6, setStrength: [0.8, 1.4, 1.4] },
  paint: { ...CLEAN, set: 'plastic', setScale: 0.6, setStrength: [0.7, 1, 0.8], grime: 0.08, spread: 0.02 },
  alloy: { ...CLEAN, set: 'metal', setScale: 0.35, setStrength: [0.9, 1.4, 1.1], fill: 0.7 },
  metal: { ...CLEAN, set: 'metal', setScale: 0.35, setStrength: [1.4, 2, 1.5] },
  brushed: { ...CLEAN, set: 'metal', setScale: 0.3, setStrength: [1.8, 2, 2], grime: 0.12 },
  cloth: { ...CLEAN, set: 'canvas', setScale: 0.25, setStrength: [0.8, 1.8, 0.8] },
  leather: { ...CLEAN, set: 'leather', setScale: 0.45, setStrength: [0.8, 3.5, 1.6] },
  deck: { ...CLEAN, set: 'grit', setScale: 0.6, setStrength: [0.6, 1.2, 1], grime: 0.35 },
};

// What a finish is, told from its roughness and metalness; glass and film (rough under 0.25) are nothing here.
const finish = ({ roughness: rough, metalness: metal }) => (rough < 0.25 ? null : metal >= 0.4 ? 'metal' : metal >= 0.2 ? 'alloy' : rough >= 0.85 ? 'cloth' : 'enamel');

// A material worn as what it is `made` of (MADE). A room's copy of it (clone) is worn the same way.
function worn(material, made) {
  material.userData.made = made;
  // Kept out of what a copy carries over: it holds the loaded maps themselves.
  Object.defineProperty(material.userData, 'wear', { value: undefined, writable: true, configurable: true, enumerable: false });
  wear(material, MADE[made]);
  material.clone = () => worn(THREE.MeshStandardMaterial.prototype.clone.call(material), made);
  return material;
}

///////////////
// Painters
///////////////

// A normal map for one repeat of a surface, `size` pixels square, from its height in metres at a
// point (x right and y down the tile, each 0 to 1, as the colour map's canvas is drawn).
function relief(size, rise, metres = 1) {
  const h = new Float32Array(size * size);
  for (let r = 0; r < size; r += 1) for (let i = 0; i < size; i += 1) h[r * size + i] = rise((i + 0.5) / size, 1 - (r + 0.5) / size);
  const at = (i, r) => h[((r + size) % size) * size + ((i + size) % size)];
  const step = (2 * metres) / size;
  const data = new Uint8Array(size * size * 4);
  for (let r = 0; r < size; r += 1) {
    for (let i = 0; i < size; i += 1) {
      const du = (at(i + 1, r) - at(i - 1, r)) / step;
      const dv = (at(i, r + 1) - at(i, r - 1)) / step;
      const l = Math.hypot(du, dv, 1);
      const k = (r * size + i) * 4;
      data[k] = Math.round((0.5 - du / l / 2) * 255);
      data[k + 1] = Math.round((0.5 - dv / l / 2) * 255);
      data[k + 2] = Math.round((0.5 + 0.5 / l) * 255);
      data[k + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above), and
// `rise` gives its relief, the height of its surface in metres over one repeat (see relief above).
// `made` is what it is made of (MADE), else told from its finish; glass and film (rough under 0.25)
// stay bare.
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.05, flat: false });
  material.map = map;
  if (o.rise) {
    material.normalMap = relief(o.reliefSize ?? 256, o.rise);
    material.normalScale.set(1, 1);
  }
  if (o.metre) material.userData.metrePlate = true;
  const made = o.made ?? finish(material);
  return made ? worn(material, made) : material;
}

const smoothstep = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// The relief of a metre of tile: twenty tiles a metre each way (24: about 5 cm tiles), each standing
// 0.45 mm proud of its scored joint, with a soft shoulder on either side.
export function tileRise(x, y) {
  const n = 20;
  const u = (x * n) % 1;
  const v = (y * n) % 1;
  return 0.00045 * smoothstep(0.015, 0.11, Math.min(u, 1 - u, v, 1 - v));
}

// The relief of a metre of quilted padding: each stitched square puffed up 2 cm in the middle and
// pulled in to the stitching round it; `n` squares a metre.
export const quiltRise = (n = 4) => (x, y) => {
  const u = (x * n) % 1;
  const v = (y * n) % 1;
  return 0.02 * Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0.6);
};

// The relief of a metre of deck: a fine grid of anti-slip squares and the seams between the plates.
export function deckRise(x, y) {
  const g = Math.min(Math.abs(Math.sin(Math.PI * x * 16)), Math.abs(Math.sin(Math.PI * y * 16)));
  const seam = Math.min(Math.abs(x), Math.abs(1 - x), Math.abs(y), Math.abs(1 - y));
  return 0.0008 * smoothstep(0.1, 0.4, g) - 0.002 * (1 - smoothstep(0.002, 0.006, seam));
}

// One metre of tile in `ground` with `grout` between: twenty small square tiles each way, a little
// variation from tile to tile. `k` is pixels a 128th of a metre.
export const tiles = (ground, grout) => (pen, w, h) => {
  const n = 20;
  pen.fillStyle = grout;
  pen.fillRect(0, 0, w, h);
  const s = w / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = ground;
      pen.globalAlpha = 0.95 + 0.05 * hash(i * 31 + j);
      pen.fillRect(i * s + s * 0.035, j * s + s * 0.035, s * 0.93, s * 0.93);
    }
  }
  pen.globalAlpha = 1;
};

// One metre of quilted padding in `ground`: `n` stitched squares each way, lit a little toward
// their middles, the stitching dashed.
export const quilting = (ground, n = 4) => (pen, w, h) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const g = pen.createRadialGradient((i + 0.5) * (w / n), (j + 0.5) * (h / n), 1, (i + 0.5) * (w / n), (j + 0.5) * (h / n), (w / n) * 0.7);
      g.addColorStop(0, 'rgba(255, 255, 250, 0.14)');
      g.addColorStop(1, 'rgba(20, 20, 18, 0.22)');
      pen.fillStyle = g;
      pen.fillRect(i * (w / n), j * (h / n), w / n, h / n);
    }
  }
  const k = w / 128;
  pen.strokeStyle = 'rgba(30, 28, 24, 0.55)';
  pen.setLineDash([2.4 * k, 1.6 * k]);
  pen.lineWidth = 0.7 * k;
  for (let i = 0; i <= n; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / n, 0);
    pen.lineTo((i * w) / n, h);
    pen.moveTo(0, (i * h) / n);
    pen.lineTo(w, (i * h) / n);
    pen.stroke();
  }
  pen.setLineDash([]);
};

// One metre of deck: dark grey plate, a fine grid, the seams of its plates and a few scuffs.
export function deckPlate(pen, w, h) {
  const k = w / 128;
  pen.fillStyle = COLOURS.floor;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(20, 22, 24, 0.35)';
  pen.lineWidth = 0.4 * k;
  for (let i = 1; i < 16; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / 16, 0);
    pen.lineTo((i * w) / 16, h);
    pen.moveTo(0, (i * h) / 16);
    pen.lineTo(w, (i * h) / 16);
    pen.stroke();
  }
  for (let i = 0; i < 400; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(20, 22, 24, 0.2)' : 'rgba(160, 164, 168, 0.12)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 0.8 * k, 0.8 * k);
  }
  pen.fillStyle = '#383B3E';
  pen.fillRect(0, 0, w, 0.8 * k);
  pen.fillRect(0, 0, 0.8 * k, h);
}

///////////////
// The inside's materials
///////////////

// Made once and shared by every file. Those that never change are joined zone by zone into a few
// meshes (merge below, as endurance.js does), so a file builds in them freely; one that a file
// changes as it runs (a lamp that blinks, a screen that is redrawn) is made by that file for itself.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    tile: painted(tiles(COLOURS.tile, COLOURS.grout), [512, 512], { rough: 0.45, metal: 0.02, rise: tileRise, reliefSize: 512, metre: true }),
    tealTile: painted(tiles(COLOURS.teal, '#34514F'), [512, 512], { rough: 0.5, metal: 0.02, rise: tileRise, reliefSize: 512, metre: true }),
    tealQuilt: painted(quilting(COLOURS.teal), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(4), metre: true }),
    brownQuilt: painted(quilting(COLOURS.brown), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(4), metre: true }),
    greyQuilt: painted(quilting(COLOURS.quilt, 5), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(5), metre: true }),
    bagCloth: painted(quilting(COLOURS.bag, 3), [256, 256], { rough: 0.95, metal: 0, rise: quiltRise(3), metre: true }),
    floor: painted(deckPlate, [512, 512], { rough: 0.8, metal: 0.15, rise: deckRise, reliefSize: 512, metre: true, made: 'deck' }),
    frame: worn(std(COLOURS.frame, { rough: 0.6, metal: 0.05, flat: false }), 'enamel'),
    door: worn(std(COLOURS.door, { rough: 0.55, metal: 0.3, flat: false }), 'paint'),
    rim: worn(std(COLOURS.rim, { rough: 0.55, metal: 0.3, flat: false }), 'paint'),
    bolt: worn(std(COLOURS.bolt, { rough: 0.45, metal: 0.6, flat: false }), 'metal'),
    strap: worn(std(COLOURS.strap, { rough: 0.9, metal: 0, flat: false }), 'cloth'),
    dark: worn(std(COLOURS.dark, { rough: 0.6, metal: 0.2, flat: false }), 'paint'),
    seat: worn(std(COLOURS.seat, { rough: 0.9, metal: 0, flat: false }), 'leather'),
    blue: worn(std(COLOURS.blue, { rough: 0.9, metal: 0, flat: false }), 'cloth'),
    desk: worn(std(COLOURS.desk, { rough: 0.6, metal: 0.1, flat: false }), 'enamel'),
    steel: worn(std(COLOURS.steel, { rough: 0.3, metal: 0.85, flat: false }), 'brushed'),
    rail: worn(std(COLOURS.rail, { rough: 0.45, metal: 0.6, flat: false }), 'metal'),
    cool: basic(LAMPS.cool),
    oval: basic(LAMPS.oval),
    tubeLamp: basic(LAMPS.tube),
    warm: basic(LAMPS.warm),
  };
  return shared;
}

// Every file builds its rooms in the shared materials above, each into heaps of plain triangles that
// sit straight in a zone. Those of the materials that never change are joined, zone by zone, into one
// mesh for each kind of surface (bare metal, matte paint, cloth, lamps), the colour of each material
// carried on its triangles' corners, so each room is drawn in a few calls. A painted material keeps
// its own mesh: its picture cannot ride on a corner's colour.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k, made] = ['matte', 0.7, 0.3, 'paint'];
  if (rough < 0.4 && metal >= 0.6) [name, r, k, made] = ['brushed', 0.32, 0.8, 'brushed'];
  else if (metal >= 0.4) [name, r, k, made] = ['metal', 0.5, 0.45, 'metal'];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k, made] = ['cloth', 0.92, 0, 'cloth'];
  else if (metal < 0.15) [name, r, k, made] = ['soft', 0.6, 0.05, 'enamel'];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => worn(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }), made) };
}
export function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || m.alphaTest || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    const { key, make } = kindOf(m);
    if (!groups.has(key)) groups.set(key, { make, heaps: [] });
    groups.get(key).heaps.push(heap);
  }
  for (const [key, { make, heaps }] of groups) {
    if (heaps.length < 2) continue;
    const count = heaps.reduce((sum, heap) => sum + heap.geometry.attributes.position.count, 0);
    const joined = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3) };
    let at = 0;
    for (const heap of heaps) {
      const g = heap.geometry;
      const n = g.attributes.position.count;
      joined.position.set(g.attributes.position.array, at * 3);
      joined.normal.set(g.attributes.normal.array, at * 3);
      joined.uv.set(g.attributes.uv.array, at * 2);
      const { r, g: green, b } = heap.material.color;
      for (let i = 0; i < n; i += 1) joined.color.set([r, green, b], (at + i) * 3);
      at += n;
      g.dispose();
      zone.remove(heap);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(joined)) geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
    geometry.computeBoundingSphere();
    if (!KINDS.has(key)) KINDS.set(key, make());
    const made = new THREE.Mesh(geometry, KINDS.get(key));
    made.name = `endurance-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

///////////////
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const EMPTY = ['No space yet:', 'press Shift N'];

// The sessions, whoever needs the owner first.
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));

// A key string for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

// Whether a red tell-tale is lit at time t: steady off while nothing waits, blinking about twice a
// second while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;

///////////////
// Until a part is built
///////////////

// A plain stand-in for the rooms of one file, so the ship can be walked before that file builds
// them: each room as a box of its own material with its floor and ceiling, its openings cut where
// plan.js OPENINGS puts them (round hatchways with their black rims, the pressure door, the way in),
// the docking tube as its tube, each block as a crate kept CLEAR inside it, a lamp face and the
// area's lamps, and a marker for each control's part, so the controls can be worked. Its materials
// are copies of the shared ones, kept out of the join, so each piece stays a mesh of its own. A
// file calls this until it builds its own rooms, and returns what it gives.
const WALLS = { airlock: 'door', cockpit: 'dark', tube: 'tile', junction: 'bagCloth', tunnel: 'tile', corridor: 'tile', cryo: 'tile', bunks: 'tealQuilt', lab: 'greyQuilt', comms: 'brownQuilt' };
let standIns = null;
export function blockout({ zones }, areas, prefix, { markers = [], cuts = [] } = {}) {
  const s = surfaces();
  standIns ??= {
    floor: s.floor.clone(),
    walls: Object.fromEntries(Object.entries(WALLS).map(([id, name]) => [id, s[name].clone()])),
    crate: std('#8E9396', { rough: 0.8 }),
    rim: std(COLOURS.rim, { rough: 0.55, metal: 0.3 }),
    lamp: basic(LAMPS.cool),
    marker: std(COLOURS.yellow, { rough: 0.6 }),
  };
  const made = {};
  for (const area of areas) {
    const zone = zones[area.zone ?? area.id];
    const room = ROOMS[area.id];
    const bins = { floor: bin(), walls: bin(), crate: bin(), rim: bin(), lamp: bin() };
    const { x, z, floor: y0, ceiling: y1 } = room;
    if (area.id === 'tube') {
      const [wx, wz] = WELL.at;
      const well = Array.from({ length: 12 }, (_, i) => [wx + WELL.r * Math.cos((i / 12) * TAU), wz - WELL.r * Math.sin((i / 12) * TAU)]);
      plate(bins.floor, [[-0.8, z[0]], [0.8, z[0]], [0.8, z[1]], [-0.8, z[1]]], y0, 1, [well]);
      tube(bins.walls, [0, y0 + 1.0, z[0]], [0, y0 + 1.0, z[1]], 1.3, { from: -2.45, to: 2.45 });
      wall(bins.walls, { across: 'z', at: z[1], from: x[0], to: x[1], low: y0, high: y1, facing: -1 });
    } else {
      plate(bins.floor, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y0);
      plate(bins.walls, [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]], y1, -1);
      for (const side of ['-x', '+x', '-z', '+z']) {
        const holes = OPENINGS.filter((o) => o.room === area.id && o.wall === side).map((o) => openingHole(o));
        for (const cut of cuts) if (cut.room === area.id && cut.wall === side) holes.push(cut.outline);
        const alongX = side[1] === 'z';
        const [from, to] = alongX ? x : z;
        const at = { '-x': x[0], '+x': x[1], '-z': z[0], '+z': z[1] }[side];
        wall(bins.walls, { across: alongX ? 'z' : 'x', at, from, to, low: y0, high: y1, facing: side[0] === '-' ? 1 : -1, holes });
      }
    }
    for (const o of OPENINGS.filter((entry) => entry.room === area.id && entry.shape === 'round')) hatchRim(bins.rim, bins.rim, o);
    for (const b of area.blocks ?? []) {
      const [w, d] = b.half ? [2 * b.half[0], 2 * b.half[1]] : [1.4 * b.r, 1.4 * b.r];
      const [cw, cd] = [Math.max(0.04, w - 2 * (CLEAR + 0.03)), Math.max(0.04, d - 2 * (CLEAR + 0.03))];
      if (b.kind === 'poly') continue;
      cube(bins.crate, cw, 0.9, cd, b.at[0], y0 + 0.45, b.at[1]);
    }
    const mid = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];
    strip(bins.lamp, [mid[0] - 0.4, y1 - 0.01, mid[1]], [mid[0] + 0.4, y1 - 0.01, mid[1]], 0.2);
    const spread = (x[1] - x[0]) / Math.max(1, area.lights);
    for (let i = 0; i < area.lights; i += 1) lamp(zone, [x[0] + spread * (i + 0.5), y1 - 0.15, mid[1]], LAMPS.cool, { power: 1.0, reach: 8 });
    const materials = { floor: standIns.floor, walls: standIns.walls[area.id], crate: standIns.crate, rim: standIns.rim, lamp: standIns.lamp };
    meshes(zone, bins, materials, `${prefix}-${area.id}-blockout`);
    placard(zone, 0.9, 0.24, [room.name.toUpperCase()], { x: mid[0], y: y1 - 0.25, z: z[1] - 0.02, ry: Math.PI, ppm: 160 });
  }
  // A marker for each control's part: a small block, named for the part, the control's own target.
  for (const { name, zone, at, size = [0.18, 0.18, 0.18] } of markers) {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(...size), standIns.marker);
    marker.position.set(...at);
    marker.name = name;
    zones[zone].add(marker);
    made[name] = marker;
  }
  return made;
}
