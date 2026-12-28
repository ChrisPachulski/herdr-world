// What every file of the Heron shares: the hull's livery (white crew section and nose, bare metal
// tank section, dark heat-stained thrust section, gold foil, the purple accent) and the inside's
// materials (white quilted padding, grey equipment panels with their fasteners and stencils, a dark
// grip floor, purple trim, glass); the heaps many small parts are gathered into so each deck draws
// in a few calls; the makers for what recurs (a deck's walls with their openings, floor and ceiling,
// the ladder and its well, a grab rail, a lamp, the light strip round a ceiling); joining the hull's
// pieces and leaving them out of pictures taken from inside; and the plain stand-in a part builds
// until it is built for real.
//
// The inside is in the room's coordinates and the hull in the hull's (plan.js).
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { fill, palette, smoothed, wear } from '../../../storyboard/shipkit.js';
import { LAYOUT, SLAB, HALF, CORNER, EDGE, octagon } from './plan.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const MONO = '"Menlo", "Courier New", monospace';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// The hull's paint as the stable's kit takes it (m.hull, m.plate, m.dark), its accent, and the
// livery's own colours on top.
export const PAINT = { hull: '#E9E8E2', plate: '#A9AFB5', dark: '#2B2D31', rough: 0.55, metal: 0.1 };
export const ACCENT = '#B58CFF';
export const LIVERY = {
  white: '#E9E8E2',      // the crew section and the nose cap
  metal: '#A9AFB5',      // the tank section, bare brushed metal
  skirt: '#34322F',      // the thrust section, dark
  soot: '#1C1A18',       // the heat staining fanning up from the base and the fin roots
  foil: '#C9962E',       // gold foil on the fin struts and the lower bay
  copper: '#A8552E',     // copper-red foil at the foil's edges
  band: '#24262A',       // the ring bands at the sections' breaks
  hazard: '#E8B020',     // the hazard band on the skirt, with LIVERY.band
  stencil: '#3A3D42',    // panel legends
  pad: '#6E6A62',        // the dish pads, scuffed
  glass: '#2E4250',      // the glazing's tint from outside
};

// The inside's colours.
export const COLOURS = {
  padding: '#E6E7E3',    // quilted wall padding
  panel: '#8E959C',      // grey equipment panels, the LM's
  floor: '#3E444B',      // the grip floor
  ceiling: '#D9DBD8',
  rib: '#A3A9AF',        // frames and ribs
  trim: ACCENT,          // the purple trim
  rail: '#C9CDD1',       // grab rails and well rails, bare metal
  desk: '#2A2F35',       // consoles
  seat: '#3B414A',       // seat cushions and harness
  steel: '#8E969E',
  dark: '#202429',
  white: '#F1F1EE',
  suit: '#ECECE6',
  foil: LIVERY.foil,
};

// The lamps of the inside, and the colours a screen is drawn in.
export const LAMPS = {
  white: '#F2F0E8',      // ceiling lamps at rest
  lock: '#F6FAFF',       // the airlock's white light
  strip: '#DCE6FF',      // the light strip round each ceiling
  warm: '#FFE2B8',       // the bay's
  night: '#FF5A4A',      // the red night lighting during a burn
  amber: '#FFB627',
  green: '#6DFFA8',
  blue: '#7CCBFF',
  red: '#FF5A36',
};
export const INK = { glass: '#061019', rule: '#1C3040', caption: '#DCE8F4', dim: '#8FA6B8', blue: '#7CCBFF', amber: '#FFB627', green: '#6DFFA8', red: '#FF8A6A', violet: '#C9A6FF' };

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

// A heap of triangles for one material, made into one mesh at the end. `parts` keeps where each box,
// rod and pipe lies among them and what it was made from, so that a heap of the inside is given their
// eased shapes instead (easedHeap, below); the hull keeps the plain ones.
export function bin() {
  return { position: [], normal: [], uv: [], parts: [] };
}

// Put into `into` by `plain`, and kept there as one part that `eased` can make again, better.
function part(into, plain, eased) {
  const from = into.position.length;
  const held = into.parts?.length;
  plain();
  if (!into.parts) return;
  into.parts.length = held;     // a pipe is one part, not its rods
  into.parts.push({ from, to: into.position.length, eased });
}

// The heap again with every part in its eased shape, and the faces laid one by one between them (a
// tank's side, a duct's, a cushion's) with their normals turned smoothly over each shallow bend.
function easedHeap(into) {
  const out = bin();
  const loose = [];
  let last = 0;
  for (const { from, to } of [...into.parts, { from: into.position.length, to: 0 }]) {
    for (let i = last; i < from; i += 1) loose.push(i);
    last = to;
  }
  const faces = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(loose.map((i) => into.position[i]), 3));
  const smooth = smoothed(faces, 0.6).attributes.normal.array;
  let next = 0;
  const copy = (from, to, normal) => {
    for (let i = from; i < to; i += 1) {
      out.position.push(into.position[i]);
      out.normal.push(normal ? normal[i] : smooth[next++]);
    }
    for (let i = (from / 3) * 2; i < (to / 3) * 2; i += 1) out.uv.push(into.uv[i]);
  };
  let done = 0;
  for (const { from, to, eased } of into.parts) {
    copy(done, from);
    if (!eased(out)) copy(from, to, into.normal);
    done = to;
  }
  copy(done, into.position.length);
  return out;
}

// One flat piece through four corners, turned to face `facing`.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const out = dot(n, facing) >= 0;
  const order = out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(out ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w').
export function block(into, c, axes, half, skip = []) {
  part(into, () => plainBlock(into, c, axes, half, skip), (out) => easedBlock(out, c, axes, half, skip));
}
function plainBlock(into, c, axes, half, skip) {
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
  for (const [name, facing, corners] of faces) if (!skip.includes(name)) quad(into, corners, facing);
}

// The faces of a box: which axis each looks along and to which side, and the signs of its corners in
// the order its texture is laid, as plainBlock has them.
const FACES = [
  ['+u', 0, 1, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  ['-u', 0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  ['+v', 1, 1, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  ['-v', 1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  ['+w', 2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  ['-w', 2, -1, [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
];

// The same box with the edges between the faces it has cut back, a quarter of its thinnest side and
// 12 mm at most, the cuts' normals turning from one face's to the next so that light rolls round
// them. False for a card under 6 mm, which stays as it is.
function easedBlock(into, c, axes, half, skip) {
  const thin = 2 * Math.min(...half);
  if (thin < 0.006) return false;
  const r = Math.min(0.012, thin / 4);
  const frame = axes.map(unit);
  const has = new Set(FACES.filter(([name]) => !skip.includes(name)).map(([, axis, side]) => axis * side + side));
  const there = (axis, side) => has.has(axis * side + side);
  // The corner of signs `s` on the face along `axis`: its place, its normal and its texture's place.
  const spot = (axis, s) => {
    const p = s.map((sign, i) => sign * (half[i] - (i !== axis && there(i, sign) ? r : 0)));
    const order = FACES.find(([, a, side]) => a === axis && side === s[axis])[3];
    const along = (from, to) => {
      const i = [0, 1, 2].find((k) => from[k] !== to[k]);
      return 0.5 + (p[i] * to[i]) / (2 * half[i]);
    };
    return {
      p: [0, 1, 2].map((d) => c[d] + p[0] * frame[0][d] + p[1] * frame[1][d] + p[2] * frame[2][d]),
      n: frame[axis].map((x) => x * s[axis]),
      uv: [along(order[0], order[1]), along(order[0], order[3])],
    };
  };
  // A triangle turned outward, its texture held at `uvs` where a cut would smear it.
  const face = (points, uvs = points.map((q) => q.uv)) => {
    const out = [0, 1, 2].map((d) => points[0].n[d] + points[1].n[d] + points[2].n[d]);
    const order = dot(cross(sub(points[1].p, points[0].p), sub(points[2].p, points[0].p)), out) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...points[k].p);
      into.normal.push(...points[k].n);
      into.uv.push(...uvs[k]);
    }
  };
  for (const [name, axis, side, order] of FACES) {
    if (skip.includes(name)) continue;
    const [a, b, d, e] = order.map((s) => spot(axis, s));
    face([a, b, d]);
    face([a, d, e]);
    // The cut between this face and the next axis's two.
    const next = (axis + 1) % 3;
    for (const two of [-1, 1]) {
      if (!there(next, two)) continue;
      const ends = [-1, 1].map((end) => {
        const s = [0, 0, 0];
        s[axis] = side;
        s[next] = two;
        s[(axis + 2) % 3] = end;
        return s;
      });
      const [near, far] = [ends.map((s) => spot(axis, s)), ends.map((s) => spot(next, s))];
      face([near[0], near[1], far[1]], [near[0].uv, near[1].uv, near[1].uv]);
      face([near[0], far[1], far[0]], [near[0].uv, near[1].uv, near[0].uv]);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    if (!s.every((side, axis) => there(axis, side))) continue;
    const points = [0, 1, 2].map((axis) => spot(axis, s));
    face(points, points.map(() => points[0].uv));
  }
  return true;
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, with `sides` faces: a pipe, a rail, a rung, a cable.
export function rod(into, a, b, radius, sides) {
  // Three or four sides asked for are a bar's, and six on a stub are a nut's: those keep their flats.
  const cut = sides <= 4 || (sides === 6 && Math.hypot(...sub(b, a)) < 2.5 * radius);
  part(into, () => plainRod(into, a, b, radius, sides ?? 6), (out) => !cut && tube(out, [a, b], radius, sides));
}
function plainRod(into, a, b, radius, sides) {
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
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])));
  }
}

// A rod along a run of points.
export function pipe(into, points, radius, sides) {
  part(into, () => {
    for (let i = 0; i < points.length - 1; i += 1) plainRod(into, points[i], points[i + 1], radius, sides ?? 6);
  }, (out) => !(sides <= 4) && tube(out, points, radius, sides));
}

// A round tube along a run of points in one piece, its normals standing straight out of it so that
// it shades as round, each sharp bend of the run rounded off within three radii of its corner.
function tube(into, points, radius, sides = 6) {
  const run = points.filter((p, i) => !i || Math.hypot(...sub(p, points[i - 1])) > 1e-5);
  if (run.length < 2) return false;
  const n = Math.max(sides, radius >= 0.03 ? 16 : radius >= 0.012 ? 12 : radius >= 0.005 ? 8 : 6);
  const mix = (a, b, t) => [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * t);
  const path = [run[0]];
  for (let i = 1; i < run.length - 1; i += 1) {
    const [p, q, o] = [run[i - 1], run[i], run[i + 1]];
    const [before, beyond] = [Math.hypot(...sub(q, p)), Math.hypot(...sub(o, q))];
    if (dot(unit(sub(q, p)), unit(sub(o, q))) > 0.9) {
      path.push(q);
      continue;
    }
    const back = Math.min(3 * radius, before * 0.45, beyond * 0.45);
    const [from, to] = [mix(q, p, back / before), mix(q, o, back / beyond)];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) path.push(mix(mix(from, q, t), mix(q, to, t), t));
  }
  path.push(run[run.length - 1]);
  // The ring at each point stands square to the way through it, carried on from the ring before.
  let side = null;
  const rings = path.map((p, i) => {
    const way = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    if (side) {
      const lean = dot(side, way);
      side = side.map((x, d) => x - way[d] * lean);
    }
    if (!side || Math.hypot(...side) < 1e-3) side = cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    side = unit(side);
    const up = cross(side, way);
    return Array.from({ length: n }, (_, k) => {
      const t = (k / n) * TAU;
      const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
      return { out, at: [0, 1, 2].map((d) => p[d] + out[d] * radius) };
    });
  });
  // A rail's two ends closed flat; a hose too thin to be seen into and a duct's lengths stay open.
  if (radius >= 0.015 && radius <= 0.05) {
    for (const [ring, inward] of [[rings[0], path[1]], [rings[rings.length - 1], path[path.length - 2]]]) {
      const end = ring === rings[0] ? path[0] : path[path.length - 1];
      const facing = unit(sub(end, inward));
      const [a, b, c] = [0, 1, 2].map((k) => ring[k].at);
      const out = dot(cross(sub(b, a), sub(c, a)), facing) >= 0;
      for (let k = 1; k < n - 1; k += 1) {
        for (const j of out ? [0, k, k + 1] : [0, k + 1, k]) {
          into.position.push(...ring[j].at);
          into.normal.push(...facing);
          into.uv.push(0, j / n);
        }
      }
    }
  }
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const far = (k + 1) % n;
      const four = [[rings[i][k], 0, k], [rings[i + 1][k], 1, k], [rings[i + 1][far], 1, k + 1], [rings[i][far], 0, k + 1]];
      const [a, b, c] = four.map(([q]) => q.at);
      const order = dot(cross(sub(b, a), sub(c, a)), four[0][0].out) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const j of order) {
        const [q, u, v] = four[j];
        into.position.push(...q.at);
        into.normal.push(...q.out);
        into.uv.push(u, v / n);
      }
    }
  }
  return true;
}

// A flat floor (or ceiling) from a list of [x, z] corners at height y, facing `up` (1) or down (-1),
// with `holes` (lists of corners) cut out of it. Its texture is laid a metre to a metre.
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

// The corners [x, z] of a rect shape of the plan.
export const corners = (shape) => {
  const [cx, cz] = shape.at;
  const [hx, hz] = shape.half;
  return [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
};

// The corners [x, z] of a circle of radius r, `sides` of them, going round.
export const circle = (r, sides = 32) => Array.from({ length: sides }, (_, i) => [r * Math.sin((i / sides) * TAU), r * Math.cos((i / sides) * TAU)]);

// Whether a part is of the inside: drawn in a surface the rooms share, or built into a room's zone.
function indoors(parent, material) {
  if (shared && Object.values(shared).includes(material)) return true;
  for (let at = parent; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

// One mesh of everything put in `into`, or null when nothing was. A part of the inside is given its
// eased shapes, and drawn with the normals they carry or none of it would show.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  if (into.parts && indoors(parent, material)) {
    into = easedHeap(into);
    if (material.isMeshStandardMaterial) material.flatShading = false;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `hn-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `hn-${prefix}-${name}`);
  return made;
}

// An unseen box round a control, so it is easy to point at.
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

///////////////
// Textures and materials
///////////////

// A normal map a metre square, 2 mm to a pixel, from the height in metres that `height(x, y)` gives
// at each point of it.
function carved(height, size = 512) {
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i += 1) h[i] = height(((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size);
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n = unit([((at(x - 1, y) - at(x + 1, y)) * size) / 2, ((at(x, y - 1) - at(x, y + 1)) * size) / 2, 1]);
      data.set([...n.map((v) => 127.5 * (1 + v)), 255], (y * size + x) * 4);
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
const rise = (d, wide) => {
  const t = Math.min(1, Math.max(0, d / wide));
  return t * t * (3 - 2 * t);
};

// Quilted padding: rows of hexagon pads in a white cover, a seam round each and a fastener at
// each corner, laid a metre to a metre (the HLS cabin's, 22 and 31): five pads across and six rows
// to the metre, so that one metre runs on into the next.
const PAD = { wide: 1 / 5, row: 1 / 6, r: 1 / 5 / Math.sqrt(3) };
function quilt(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  const tall = PAD.row / (PAD.r * 1.5);
  for (const [colour, wide] of [['rgba(150,156,160,0.16)', 0.016], ['rgba(140,146,150,0.55)', 0.003]]) {
    pen.strokeStyle = colour;
    pen.lineWidth = w * wide;
    pen.beginPath();
    for (let row = -1; row < 8; row += 1) {
      for (let col = -1; col < 7; col += 1) {
        const cx = (col + (row % 2 ? 0.5 : 0)) * PAD.wide;
        for (let k = 0; k < 3; k += 1) {
          const [a, b] = [k, k + 1].map((i) => (i / 6) * TAU + Math.PI / 6);
          pen.moveTo(w * (cx + Math.cos(a) * PAD.r), h * (row * PAD.row + Math.sin(a) * PAD.r * tall));
          pen.lineTo(w * (cx + Math.cos(b) * PAD.r), h * (row * PAD.row + Math.sin(b) * PAD.r * tall));
        }
      }
    }
    pen.stroke();
  }
  pen.fillStyle = '#A9AEB1';
  for (let row = -1; row < 8; row += 1) {
    for (let col = -1; col < 7; col += 1) {
      pen.beginPath();
      pen.arc(w * (col + (row % 2 ? 0.5 : 0)) * PAD.wide, h * (row * PAD.row - PAD.r * tall), w * 0.005, 0, TAU);
      pen.fill();
    }
  }
}
// Each pad stuffed: 14 mm proud in its middle and falling off roundly into the seams.
function quiltHeight(x, y) {
  const scale = (PAD.r * 1.5) / PAD.row;
  let best = 0;
  const row = Math.round(y / PAD.row);
  for (let j = row - 1; j <= row + 1; j += 1) {
    const shift = j % 2 ? 0.5 : 0;
    const dx = Math.abs(x - (Math.round(x / PAD.wide - shift) + shift) * PAD.wide);
    const dy = Math.abs(y - j * PAD.row) * scale;
    // How far out toward each pair of the pad's sides, 1 at the seam.
    const out = [dx, dx / 2 + (dy * Math.sqrt(3)) / 2, dx / 2 - (dy * Math.sqrt(3)) / 2].map((d) => (d / (PAD.wide / 2)) ** 4);
    best = Math.max(best, 1 - out[0] - out[1] - out[2]);
  }
  return 0.014 * best;
}

// Grey equipment panel: three plates to the metre with a sunk seam between them and a fastener at
// every 10 cm down their sides, laid a metre to a metre (the LM's walls, 26 and 27).
const PLATES = [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 1], [0, 0.5, 0.5, 0.5]];
const FASTENERS = PLATES.flatMap(([x, y, w, h]) => Array.from({ length: 5 }, (_, k) => [x + 0.03, x + w - 0.03].map((u) => [u, y + 0.04 + (k * (h - 0.08)) / 4])).flat());
function greyPanel(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  PLATES.forEach(([x, y, ww, hh], i) => {
    pen.fillStyle = ['#FFFFFF', '#F6F8F9', '#FBFBFA'][i];
    pen.fillRect(w * x, h * y, w * ww, h * hh);
    for (const [colour, wide] of [['rgba(90,98,106,0.18)', 0.018], ['rgba(70,77,84,0.8)', 0.006]]) {
      pen.strokeStyle = colour;
      pen.lineWidth = w * wide;
      pen.strokeRect(w * x, h * y, w * ww, h * hh);
    }
  });
  pen.fillStyle = '#C3C8CB';
  for (const [x, y] of FASTENERS) {
    pen.beginPath();
    pen.arc(w * x, h * y, w * 0.0065, 0, TAU);
    pen.fill();
  }
}
function panelHeight(x, y) {
  const [px, py, pw, ph] = PLATES.find(([u, v, w, h]) => x >= u && x < u + w && y >= v && y < v + h);
  let h = 0.004 * rise(Math.min(x - px, px + pw - x, y - py, py + ph - y) - 0.002, 0.01);
  for (const [u, v] of FASTENERS) {
    const d = Math.hypot(x - u, y - v);
    if (d < 0.009) h += 0.002 * rise(0.009 - d, 0.006);
  }
  return h;
}
// The grip floor's studs, 2 mm proud.
const gripHeight = (x, y) => {
  const [u, v] = [x, y].map((t) => 0.25 - Math.abs(((t * 16) % 1) - 0.45));
  return 0.002 * rise(Math.min(u, v) / 16 + 0.002, 0.007);
};

// Grip floor: a fine raised grid, laid a metre to a metre.
function grip(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C6CBD0';
  for (let i = 0; i < 16; i += 1) {
    for (let j = 0; j < 16; j += 1) pen.fillRect((i + 0.2) * (w / 16), (j + 0.2) * (h / 16), w / 32, h / 32);
  }
  pen.strokeStyle = '#8F959B';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

const tiled = (size, draw) => {
  const map = canvasTex(size, size, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
};

// The dim light between the lamps, on what is worn: cool white from over the head off the padding, a
// little back from the floor.
palette('heron', {
  sky: new THREE.Color('#C6D0DE').multiplyScalar(0.2),
  ground: new THREE.Color('#6A655E').multiplyScalar(0.2),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each surface wears (wear.js) over the colour it has: a working lander kept
// clean, its enamel moulded, its bare metal brushed, its covers woven, its floor gritted.
const WORN = { ship: 'heron', room: 'room', ahead: 0, grime: 0.22, chips: 0, relief: 0.1, spread: 0.12, dirt: '#2A2621' };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1.2], mirror: 0.6 };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.25 };
const WOVEN = { set: 'canvas', setScale: 0.3, setStrength: [0.45, 1.2, 0.8] };
const GRAIN = {
  padding: { ...WOVEN, setStrength: [0.25, 0.7, 0.6] },
  panel: ENAMEL,
  floor: { set: 'grit', setScale: 0.5, setStrength: [0.6, 1, 0.8] },
  ceiling: { ...ENAMEL, setStrength: [0.6, 1.2, 1], grime: 0.12 },
  rib: BRUSHED,
  trim: ENAMEL,
  rail: BRUSHED,
  desk: ENAMEL,
  seat: WOVEN,
  steel: BRUSHED,
  dark: ENAMEL,
  white: ENAMEL,
  suit: WOVEN,
  foil: { set: 'foil', setScale: 0.6, setStrength: [0.5, 1, 0.6], mirror: 0.6 },
};
// The same for the kinds of surface a zone's materials are joined into (kindOf, below).
const KIND_GRAIN = { matte: ENAMEL, soft: ENAMEL, metal: { ...BRUSHED, mirror: 0.4 }, chrome: BRUSHED, cloth: WOVEN };

// Made once and shared by every file. Those that never change are joined, zone by zone, into a few
// meshes (merge, below), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn) is made by that file for itself, or taken from lamps().
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    padding: Object.assign(std(COLOURS.padding, { rough: 0.9 }), { map: tiled(1024, quilt), normalMap: carved(quiltHeight) }),
    panel: Object.assign(std(COLOURS.panel, { rough: 0.7, metal: 0.2 }), { map: tiled(1024, greyPanel), normalMap: carved(panelHeight) }),
    floor: Object.assign(std(COLOURS.floor, { rough: 0.9, metal: 0.1 }), { map: tiled(256, grip), normalMap: carved(gripHeight) }),
    ceiling: std(COLOURS.ceiling, { rough: 0.8 }),
    rib: std(COLOURS.rib, { rough: 0.6, metal: 0.4 }),
    trim: std(COLOURS.trim, { rough: 0.5, metal: 0.2 }),
    rail: std(COLOURS.rail, { rough: 0.35, metal: 0.7 }),
    desk: std(COLOURS.desk, { rough: 0.7, metal: 0.2 }),
    seat: std(COLOURS.seat, { rough: 0.9 }),
    steel: std(COLOURS.steel, { rough: 0.4, metal: 0.65 }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.4 }),
    white: std(COLOURS.white, { rough: 0.6 }),
    suit: std(COLOURS.suit, { rough: 0.85 }),
    foil: std(COLOURS.foil, { rough: 0.35, metal: 0.45 }),
    glass: std('#A8CCE4', { rough: 0.1, opacity: 0.18 }),
    screen: basic(INK.glass, { fog: false }),
    lamp: basic(LAMPS.white, { fog: false }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) {
    shared[name].flatShading = false;
    wear(shared[name], { ...WORN, ...grain });
  }
  return shared;
}

// The materials that change as the ship flies, shared by every deck so one change lights them all:
// the ceiling lamps, the light strips, and the lit lenses of a few colours.
let changing = null;
export function lamps() {
  if (changing) return changing;
  changing = {
    ring: basic(LAMPS.white, { fog: false }),
    strip: basic(LAMPS.strip, { fog: false }),
    amber: basic(LAMPS.amber, { fog: false }),
    green: basic(LAMPS.green, { fog: false }),
    blue: basic(LAMPS.blue, { fog: false }),
    red: basic(LAMPS.red, { fog: false }),
  };
  return changing;
}

// The hull's own materials, from the paint the stable's kit made (`m`), for every hull part.
let livery = null;
export function hullMaterials(m) {
  if (livery?.m === m) return livery.made;
  const made = {
    white: m.hull,
    metal: std(LIVERY.metal, { rough: 0.35, metal: 0.7 }),
    skirt: std(LIVERY.skirt, { rough: 0.8, metal: 0.2 }),
    soot: std(LIVERY.soot, { rough: 0.95 }),
    foil: std(LIVERY.foil, { rough: 0.3, metal: 0.6 }),
    copper: std(LIVERY.copper, { rough: 0.35, metal: 0.5 }),
    band: std(LIVERY.band, { rough: 0.6, metal: 0.3 }),
    pad: std(LIVERY.pad, { rough: 0.9, metal: 0.2 }),
    plate: m.plate,
    dark: m.dark,
    accent: m.accent,
    glass: std(LIVERY.glass, { rough: 0.08, metal: 0.3, opacity: 0.55 }),
  };
  livery = { m, made };
  return made;
}

///////////////
// Joining the inside
///////////////

// Those materials of a zone that never change, joined into one mesh for each kind of surface (bare
// metal, matte paint, cloth, chrome, lamps), the colour of each material carried on its triangles'
// corners, so each deck is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.45 && metal >= 0.6) [name, r, k] = ['chrome', 0.4, 0.65];
  else if (metal >= 0.4) [name, r, k] = ['metal', 0.55, 0.45];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.9, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.65, 0.05];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => wear(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }), { ...WORN, ...KIND_GRAIN[name] }) };
}
// The light between the lamps goes down with the light strips, so a burn's red night is not washed out.
const REST = new THREE.Color(LAMPS.strip).g;
const dim = () => fill(Math.min(1, lamps().strip.color.g / REST), null, 0, 'heron');

export function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0)) continue;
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
    made.name = `hn-${zone.userData.zone}-${key.split('|')[0]}`;
    made.onBeforeRender = dim;
    zone.add(made);
  }
}

///////////////
// The decks
///////////////

// One wall from a to b ([x, z] on the floor), from height y0 to y1, facing in toward the axis, with
// `holes` cut out of it as [u0, u1, v0, v1]: metres along it from a, and heights. The wall is laid
// in rectangles round the holes, its texture a metre to a metre.
export function wall(into, a, b, y0, y1, holes = []) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (u, y) => [a[0] + ((b[0] - a[0]) * u) / long, y, a[1] + ((b[1] - a[1]) * u) / long];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const inward = unit([-mid[0], 0, -mid[1]]);
  const us = [...new Set([0, long, ...holes.flatMap(([u0, u1]) => [Math.max(0, u0), Math.min(long, u1)])])].sort((p, q) => p - q);
  const ys = [...new Set([y0, y1, ...holes.flatMap(([, , v0, v1]) => [Math.max(y0, v0), Math.min(y1, v1)])])].sort((p, q) => p - q);
  for (let i = 0; i < us.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const [u0, u1, v0, v1] = [us[i], us[i + 1], ys[j], ys[j + 1]];
      const [uc, vc] = [(u0 + u1) / 2, (v0 + v1) / 2];
      if (holes.some(([h0, h1, w0, w1]) => uc > h0 && uc < h1 && vc > w0 && vc < w1)) continue;
      quad(into, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], inward, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
  }
}

// A deck's shell: its eight walls from floor to ceiling, its floor and its ceiling, with the
// openings asked for. `walls` gives holes for each of the octagon's sides by its index (0 the +x
// wall, then round through the +z chamfer, the +z wall, ... as plan.js octagon has them: 0 +x, 1 +x+z,
// 2 +z, 3 -x+z, 4 -x, 5 -x-z, 6 -z, 7 +x-z), each [u0, u1, v0, v1] along the side from its first
// corner. `floorHoles` and `ceilingHoles` are lists of [x, z] corners.
export function shell(bins, deck, { y, top, walls = {}, floorHoles = [], ceilingHoles = [], floor = true, ceiling = true } = {}) {
  const ring = octagon(HALF[deck], CORNER);
  for (let i = 0; i < ring.length; i += 1) wall(bins.wall, ring[i], ring[(i + 1) % ring.length], y, top, walls[i] ?? []);
  if (floor) plate(bins.floor, ring, y, 1, floorHoles);
  if (ceiling) plate(bins.ceiling, ring, top, -1, ceilingHoles);
}

// A ring of trim where the walls meet the ceiling and the floor, round a deck.
export function skirting(into, deck, y, high = 0.06, depth = 0.03) {
  const ring = octagon(HALF[deck] - depth / 2, CORNER);
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    block(into, [mid[0], y, mid[1]], [[b[0] - a[0], 0, b[1] - a[1]], [0, 1, 0], [-mid[0], 0, -mid[1]]], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, high / 2, depth / 2], ['-w', '+u', '-u']);
  }
}

///////////////
// The ladder and its well
///////////////

const LD = LAYOUT.ladder;
const W = LAYOUT.well;

// The ladder's two rails and its rungs on the aft face of the well, from y0 to y1.
export function ladderRun(bins, y0, y1) {
  const z = LD.rungs;
  for (const x of LD.rails) rod(bins.rail, [x, y0, z], [x, y1, z], 0.025, 6);
  for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.3) rod(bins.rail, [LD.rails[0], y, z + 0.01], [LD.rails[1], y, z + 0.01], 0.018, 5);
}

// The hatch in the floor at height y over the well: its four sides through the slab, the guard
// rails along its two x sides (its +z side open, where a climb steps out, its -z side the rungs)
// and two grab bars standing up out of it beside the rails.
export function wellRim(bins, y, { rails = true, deck = 'mid' } = {}) {
  const [x0, x1] = W.x;
  const [z0, z1] = W.z;
  const lo = y - SLAB;
  quad(bins.rib, [[x0, lo, z0], [x0, y, z0], [x0, y, z1], [x0, lo, z1]], [1, 0, 0]);
  quad(bins.rib, [[x1, lo, z0], [x1, y, z0], [x1, y, z1], [x1, lo, z1]], [-1, 0, 0]);
  quad(bins.rib, [[x0, lo, z1], [x1, lo, z1], [x1, y, z1], [x0, y, z1]], [0, 0, -1]);
  quad(bins.rib, [[x0, lo, z0], [x1, lo, z0], [x1, y, z0], [x0, y, z0]], [0, 0, 1]);
  if (!rails) return;
  const back = -HALF[deck] + 0.06;
  for (const x of [x0 - 0.06, x1 + 0.06]) pipe(bins.rail, [[x, y, z1 + 0.04], [x, y + 1.0, z1 + 0.04], [x, y + 1.0, back], [x, y, back]], 0.022);
  for (const x of LD.rails) rod(bins.rail, [x, y, LD.rungs + 0.02], [x, y + 1.05, LD.rungs + 0.02], 0.022, 5);
}

// A grab rail from a to b standing off a wall on two feet.
export function grabRail(into, a, b, off = [0, 0, 0], radius = 0.018) {
  const lift = (p) => [p[0] + off[0], p[1] + off[1], p[2] + off[2]];
  rod(into, lift(a), lift(b), radius, 6);
  for (const p of [a, b]) rod(into, p, lift(p), radius * 0.8, 5);
}

///////////////
// Lamps
///////////////

// A point light let into the ceiling, or standing where it is put, with its lens: `colour`, its
// power and how far it reaches.
export function lamp(zone, at, colour, { power = 6, distance = 7, decay = 1.6, lens = true } = {}) {
  const light = new THREE.PointLight(colour, power, distance, decay);
  light.position.set(...at);
  zone.add(light);
  if (lens) {
    // A shallow glass dome in a round metal rim.
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 4, 0, TAU, Math.PI - 0.9273, 0.9273), lamps().ring);
    dome.scale.y = 0.35;
    dome.position.set(at[0], at[1] + 0.07 + 0.09 * 0.35, at[2]);
    zone.add(dome);
    const rim = bin();
    tube(rim, circle(0.126, 32).concat([[0, 0.126]]).map(([x, z]) => [at[0] + x, at[1] + 0.07, at[2] + z]), 0.01, 8);
    mesh(zone, rim, surfaces().rail, 'hn-lamp-rim');
  }
  return light;
}

// The light strip round a deck just under its ceiling (31): a thin lit band on each wall, in the
// shared strip material so a burn can turn every deck's red at once.
export function lightStrip(zone, deck, y, name = 'strip') {
  const into = bin();
  const ring = octagon(HALF[deck] - 0.012, CORNER);
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    const mid = unit([-(a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2]);
    quad(into, [[a[0], y - 0.025, a[1]], [b[0], y - 0.025, b[1]], [b[0], y + 0.025, b[1]], [a[0], y + 0.025, a[1]]], mid);
  }
  // The lips of the channel it sits in, over and under it.
  const lips = bin();
  for (const side of [-1, 1]) skirting(lips, deck, y + side * 0.03, 0.01, 0.028);
  mesh(zone, lips, surfaces().rib, `hn-${name}-lips`);
  return mesh(zone, into, lamps().strip, `hn-${name}`);
}

///////////////
// The hull: joining, and what the rooms see
///////////////

// The plain pieces under `group` joined into one mesh for each material, in the group's own frame,
// so the hull is drawn in a few dozen calls by every camera that sees it. What is see-through, is
// hidden, holds pieces of its own, or is in `apart` stays as it is.
export function join(group, apart = new Set()) {
  group.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const heaps = new Map();
  const visit = (made) => {
    if (apart.has(made)) return;
    for (const child of [...made.children]) visit(child);
    if (made === group || !made.isMesh || made.children.length || !made.visible) return;
    const { material } = made;
    if (Array.isArray(material) || material.transparent) return;
    const spot = new THREE.Matrix4().multiplyMatrices(back, made.matrixWorld);
    if (spot.determinant() <= 0) return;
    const key = `${material.uuid}|${made.castShadow}|${made.receiveShadow}`;
    if (!heaps.has(key)) heaps.set(key, { material, cast: made.castShadow, receive: made.receiveShadow, list: [] });
    heaps.get(key).list.push({ made, spot });
  };
  visit(group);
  for (const { material, cast, receive, list } of heaps.values()) {
    if (list.length < 2) continue;
    const pieces = list.map(({ made, spot }) => {
      const piece = made.geometry.index ? made.geometry.toNonIndexed() : made.geometry.clone();
      piece.applyMatrix4(spot);
      made.removeFromParent();
      return piece;
    });
    const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const piece of pieces) {
      const n = piece.attributes.position.count;
      position.set(piece.attributes.position.array, at * 3);
      if (piece.attributes.normal) normal.set(piece.attributes.normal.array, at * 3);
      if (piece.attributes.uv) uv.set(piece.attributes.uv.array, at * 2);
      at += n;
      piece.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.computeBoundingSphere();
    const joined = new THREE.Mesh(geometry, material);
    joined.castShadow = cast;
    joined.receiveShadow = receive;
    group.add(joined);
  }
}

const EYE_AT = new THREE.Vector3();
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

// What a hull's pictures are taken from: made once by body.js for the hull, handed to every part.
export function viewOf(root) {
  return { root, frame: -1, camera: -1, eye: [0, 0, 0] };
}

// Where the camera of the picture being drawn stands in the hull: worked out once a picture and
// camera.
function eyeOf(view, renderer, camera) {
  const frame = renderer.info.render.frame;
  if (view.frame === frame && view.camera === camera.id) return view.eye;
  view.frame = frame;
  view.camera = camera.id;
  view.root.updateWorldMatrix(true, false);
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  view.root.worldToLocal(EYE_AT);
  view.eye = EYE_AT.toArray();
  return view.eye;
}

// Everything under `group` is drawn as it is, except in a picture taken from where `unseen` says
// (a point [x, y, z] in the hull): there it is put nowhere for that picture.
// Watched again, a piece is left out wherever any of its tests says; a hook of its own set before it
// was first watched still runs first.
const TESTS = new WeakMap();
export function watched(group, view, unseen) {
  group.traverse((made) => {
    if (!made.isMesh && !made.isSprite) return;
    if (TESTS.has(made)) {
      TESTS.get(made).push(unseen);
      return;
    }
    const tests = [unseen];
    TESTS.set(made, tests);
    const own = made.onBeforeRender;
    const kept = new THREE.Matrix4();
    let moved = false;
    made.onBeforeRender = (renderer, scene, camera, ...rest) => {
      own.call(made, renderer, scene, camera, ...rest);
      if (moved) return;
      const eye = eyeOf(view, renderer, camera);
      if (!tests.some((test) => test(eye))) return;
      kept.copy(made.matrixWorld);
      made.matrixWorld.copy(NOWHERE);
      moved = true;
    };
    made.onAfterRender = () => {
      if (!moved) return;
      made.matrixWorld.copy(kept);
      moved = false;
    };
  });
}

///////////////
// The plain stand-in
///////////////

// A plain stand-in for an area a part file has not yet built: its floors as grey plates, a ceiling
// 2.5 m over each, a post at each corner of the area's spawn and a lamp, enough to walk it and see
// where it is. Each area gets at least eight meshes. A part file replaces this with its real build.
const STAND_IN = {
  floor: std('#5A6068', { rough: 0.9 }),
  ceiling: std('#C9CCCF', { rough: 0.9 }),
  post: std(ACCENT, { rough: 0.6 }),
};
export function standIn(zone, area, { lights = true } = {}) {
  for (const shape of area.shapes) {
    const into = bin();
    const y = shape.floor ? shape.floor(shape.at?.[0] ?? 0, shape.at?.[1] ?? 0) : shape.y ?? 0;
    if (!Number.isFinite(y) || y > 1e5) continue;
    let points = null;
    if (shape.kind === 'poly') points = shape.points;
    else if (shape.kind === 'rect') points = corners(shape);
    else if (shape.kind === 'circle') points = circle(shape.r, 24).map(([x, z]) => [x + shape.at[0], z + shape.at[1]]);
    if (!points) continue;
    const holes = (shape.holes ?? []).filter((hole) => hole.kind === 'rect').map(corners);
    plate(into, points, y, 1, holes);
    mesh(zone, into, STAND_IN.floor, `hn-standin-${area.id}-floor`);
    const over = bin();
    plate(over, points, y + 2.5, -1, holes);
    mesh(zone, over, STAND_IN.ceiling, `hn-standin-${area.id}-ceiling`);
  }
  const [sx, sy, sz] = area.spawn.at;
  for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4], [0, -0.6], [0, 0.6]]) {
    const post = bin();
    cube(post, 0.04, 0.12, 0.04, sx + dx, sy + 0.06, sz + dz);
    mesh(zone, post, STAND_IN.post, `hn-standin-${area.id}-post`);
  }
  if (lights) lamp(zone, [sx, sy + 2.3, sz], LAMPS.white, { power: 4, distance: 6, lens: false });
}

// The deck's floor edge, for a part that builds a deck's floor itself: the octagon less EDGE.
export const walkEdge = (deck) => octagon(HALF[deck] - EDGE, CORNER - 0.04);
