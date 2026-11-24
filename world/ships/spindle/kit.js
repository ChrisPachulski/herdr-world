// What every file of Spindle's inside shares: its materials (cream lining panels with their
// fastener rows and blue Velcro squares, a blue-grey carpet runner, white rack and locker faces,
// grey switch panels, yellow grab bars and floor plates, grey seat cloth, tan cushions, black
// harness, gold, glass), the heaps many small parts are gathered into so each zone draws in a few
// calls, the makers for what recurs (the spine's lining, floor and crown, a ring frame, a lamp, a
// screen, a label, a warning plate), and the ink the archive's screens are drawn in.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, sign, text, canvasTex } from '../../../storyboard/rig.js';
import { AXIS, LINING, LAYOUT, F, halfAt } from './plan.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const CORE = '#8FE9FF';                      // the core's colour, the ship's accent
export const ACCENT = '#7FE3FF';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

export const COLOURS = {
  lining: '#E7E1D2',     // cream wall panels (24, 25, 33)
  white: '#F1F0EA',      // rack and locker faces (37, 38)
  panel: '#7E858C',      // grey switch panels (24, 27, 28)
  surround: '#D8D1BE',   // the cream surrounds they sit in
  velcro: '#3D6FB6',     // blue Velcro squares (23, 24, 38)
  rail: '#E7B416',       // yellow grab bars and floor plates (25, 27)
  carpet: '#4C5D73',     // the blue-grey runner (34)
  floor: '#5A6068',      // the deck plates either side of it
  rib: '#A7ADB2',        // ring frames and ribs
  steel: '#8E969E',      // fittings
  dark: '#25292F',       // bezels, black labels, consoles' kick plates
  seat: '#6B7178',       // seat cloth (34)
  cushion: '#B58E5A',    // tan cushions (32)
  harness: '#1C1E21',    // black straps and shells (32)
  gold: '#C9A227',       // the master disc (40)
  tape: '#3A2E26',       // tape on a reel (41)
  book: '#7A3B2E',       // bound volumes (39)
};

// The lamps of the inside, and the colours a screen is drawn in.
export const LAMPS = {
  white: '#EEF4FF',      // the lamp line
  warm: '#FFE2B8',       // the reading lamp
  core: CORE,
  violet: '#9C8CFF',     // the core's falloff (13)
  deep: '#3C4BD6',       // and its deep blue edge
  green: '#6DFFA8',
  blue: '#7CCBFF',
  amber: '#FFB627',
  red: '#FF5A36',
};
export const INK = { glass: '#061019', rule: '#1C3040', caption: '#DCEFF8', dim: '#7E9AAE', cyan: '#9FE8FF', amber: '#FFC46B', green: '#6DFFA8', red: '#FF8A6A', violet: '#C9A6FF' };

// The five volumes, one to each platter, by its numeral.
export const VOLUMES = ['I', 'II', 'III', 'IV', 'V'];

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

// A heap of triangles for one material, made into one mesh at the end.
export function bin() {
  return { position: [], normal: [], uv: [] };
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

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, with `sides` faces: a pipe, a rail, a thread.
export function rod(into, a, b, radius, sides = 6) {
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
export function pipe(into, points, radius, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides);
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

// The corners [x, z] of a circle of radius r about [cx, cz], `sides` of them, going round.
export const circle = (r, sides = 32, [cx, cz] = [0, 0]) => Array.from({ length: sides }, (_, i) => [cx + r * Math.sin((i / sides) * TAU), cz + r * Math.cos((i / sides) * TAU)]);

// The corners [x, z] of a rectangle from x0 to x1 and z0 to z1.
export const square = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// One mesh of everything put in `into`, or null when nothing was.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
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
// `sp-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `sp-${prefix}-${name}`);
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
// Materials
///////////////

// The lining: a run of four cream panels, each 0.9 m wide and 1.2 m high, a seam round each, a
// row of fasteners down both edges, a few blue Velcro squares, and on some a small black stencil.
const WORDS = ['HANDHOLD', 'NO STEP', 'PANEL 09-A', 'CABLE RUN', 'DO NOT OBSTRUCT', 'BUS A', 'QUIET', 'O2 ACCESS'];
function panels(pen, w, h) {
  const t = w / 4;
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 4; k += 1) {
    const x = k * t;
    pen.strokeStyle = '#9A958A';
    pen.lineWidth = t * 0.012;
    pen.strokeRect(x + t * 0.006, h * 0.006, t * 0.988, h * 0.988);
    pen.fillStyle = '#B4AFA3';
    for (let j = 0; j < 11; j += 1) {
      for (const u of [0.04, 0.96]) {
        pen.beginPath();
        pen.arc(x + t * u, h * (0.04 + j * 0.092), t * 0.008, 0, TAU);
        pen.fill();
      }
    }
    pen.fillStyle = COLOURS.velcro;
    for (const [u, v] of [[0.3, 0.3], [0.7, 0.55], [0.45, 0.78]].slice(0, 1 + (k % 3))) pen.fillRect(x + t * u, h * v, t * 0.045, t * 0.045);
    pen.fillStyle = '#4B4F52';
    pen.font = `700 ${Math.round(h * 0.03)}px ${FACE}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    if (k % 2 === 0) pen.fillText(WORDS[k * 2], x + t / 2, h * 0.08);
  }
  pen.fillStyle = '#B9B3A5';
  pen.fillRect(0, h * 0.93, w, h * 0.07);
}

// Deck plates and the runner down the middle, laid a metre to a metre.
function deckPlate(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#9EA3A8';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#C3C8CC';
  for (const [u, v] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) {
    pen.beginPath();
    pen.arc(w * u, h * v, w * 0.012, 0, TAU);
    pen.fill();
  }
}
function carpet(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E2E6EC';
  for (let i = 0; i < 64; i += 1) for (let j = 0; j < 64; j += 1) if ((i + j) % 2 === 0) pen.fillRect(i * (w / 64), j * (h / 64), w / 64, h / 64);
}

const repeat = (texture, u, v) => {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(u, v);
  return texture;
};

// Made once and shared by every file. Those that never change are joined, zone by zone, into a few
// meshes (merge, below), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn) is made by that file for itself, or taken from lamps().
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    lining: Object.assign(std(COLOURS.lining, { rough: 0.85, flat: false }), { map: repeat(canvasTex(1024, 342, panels), 1 / 3.6, 1 / 1.2) }),
    floor: Object.assign(std(COLOURS.floor, { rough: 0.8, metal: 0.2 }), { map: repeat(canvasTex(128, 128, deckPlate), 1, 1) }),
    carpet: Object.assign(std(COLOURS.carpet, { rough: 0.95 }), { map: repeat(canvasTex(128, 128, carpet), 2, 2) }),
    white: std(COLOURS.white, { rough: 0.6 }),
    panel: std(COLOURS.panel, { rough: 0.55, metal: 0.2 }),
    surround: std(COLOURS.surround, { rough: 0.7 }),
    velcro: std(COLOURS.velcro, { rough: 0.95 }),
    rail: std(COLOURS.rail, { rough: 0.45, metal: 0.3 }),
    rib: std(COLOURS.rib, { rough: 0.55, metal: 0.4 }),
    steel: std(COLOURS.steel, { rough: 0.4, metal: 0.65 }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.3 }),
    seat: std(COLOURS.seat, { rough: 0.9 }),
    cushion: std(COLOURS.cushion, { rough: 0.85 }),
    harness: std(COLOURS.harness, { rough: 0.8 }),
    gold: std(COLOURS.gold, { rough: 0.3, metal: 0.8 }),
    tape: std(COLOURS.tape, { rough: 0.5, metal: 0.2 }),
    book: std(COLOURS.book, { rough: 0.9 }),
    glass: std('#A8CCE4', { rough: 0.1, opacity: 0.18 }),
    screen: basic(INK.glass, { fog: false }),
    lamp: basic(LAMPS.white, { fog: false }),
  };
  return shared;
}

// The materials that change as the ship runs, shared by every zone so one change lights them all:
// the lamp line, the core's glow (the conduit, the column), and lit lenses of a few colours.
let changing = null;
export function lamps() {
  if (changing) return changing;
  changing = {
    line: basic(LAMPS.white, { fog: false }),
    core: basic(LAMPS.core, { fog: false }),
    violet: basic(LAMPS.violet, { fog: false }),
    green: basic(LAMPS.green, { fog: false }),
    blue: basic(LAMPS.blue, { fog: false }),
    amber: basic(LAMPS.amber, { fog: false }),
    red: basic(LAMPS.red, { fog: false }),
  };
  return changing;
}

///////////////
// Joining
///////////////

// Those materials of a zone that never change, joined into one mesh for each kind of surface (bare
// metal, matte paint, cloth, chrome, lamps), the colour of each material carried on its triangles'
// corners, so each zone is drawn in a few calls. Only heaps that sit at the zone's origin, untextured
// and opaque, are joined; everything else is left as it is.
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.45 && metal >= 0.6) [name, r, k] = ['chrome', 0.4, 0.65];
  else if (metal >= 0.4) [name, r, k] = ['metal', 0.55, 0.45];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.9, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.65, 0.05];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }) };
}
export function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (heap.userData.outside || heap.name.endsWith('!')) continue;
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
      zone.remove(heap);
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(joined)) geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
    geometry.computeBoundingSphere();
    const made = new THREE.Mesh(geometry, make());
    made.name = `sp-${zone.userData.zone}-joined-${key.split('|')[0]}`;
    zone.add(made);
  }
}

///////////////
// The spine's inside
///////////////

// The lining round the spine's inside between z0 and z1: an arc of the round wall from the height
// `from` on the starboard side over the crown to the same height on the port side, `sides` facets,
// facing the axis. `gaps` are [a0, a1] angles (0 the crown, positive toward port) left open: a
// canopy, a window. `up` stops the arc at height `up` on both sides instead of meeting at the crown.
// The panels stand upright on the wall: their width along z, their height round the arc, and the
// stencils on them read the right way round from inside on both sides (u runs toward the nose on
// the port wall and toward the tail on the starboard wall, v up toward the crown).
export function lining(into, z0, z1, { from, up = null, sides = 20, gaps = [] } = {}) {
  const r = LINING;
  const reach = Math.acos(Math.max(-1, Math.min(1, (from - AXIS) / r)));
  const stop = up === null ? 0 : Math.acos(Math.max(-1, Math.min(1, (up - AXIS) / r)));
  for (const s of [-1, 1]) {
    const start = up === null ? 0 : stop;
    for (let k = 0; k < sides; k += 1) {
      const a0 = start + ((reach - start) * k) / sides;
      const a1 = start + ((reach - start) * (k + 1)) / sides;
      const mid = s * (a0 + a1) / 2;
      if (gaps.some(([g0, g1]) => mid >= g0 && mid <= g1)) continue;
      const p = (a) => [s * r * Math.sin(a), AXIS + r * Math.cos(a)];
      const [x0, y0] = p(a0);
      const [x1, y1] = p(a1);
      const inward = unit([-(x0 + x1) / 2, AXIS - (y0 + y1) / 2, 0]);
      quad(into, [[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]], inward, [[s * z0, -r * a0], [s * z1, -r * a0], [s * z1, -r * a1], [s * z0, -r * a1]]);
    }
  }
}

// A ring frame across the spine at z: a band `deep` along z standing proud of the lining by
// `proud`, from the floor at `from` over the crown, with a rectangular opening `half` wide either
// side of the middle and `high` over `from` (the doorway through it). Built of facets as the lining.
export function ringFrame(into, z, { from, half = 0.6, high = 2.1, deep = 0.12, proud = 0.12, sides = 20 } = {}) {
  const outer = LINING + 0.02;
  const inner = LINING - proud;
  const reach = Math.acos(Math.max(-1, Math.min(1, (from - AXIS) / outer)));
  const pt = (a, r) => [r * Math.sin(a), AXIS + r * Math.cos(a)];
  // The face of the band toward each side of z, and its inner edge.
  for (let k = -sides; k < sides; k += 1) {
    const a0 = (reach * k) / sides;
    const a1 = (reach * (k + 1)) / sides;
    const [ox0, oy0] = pt(a0, outer);
    const [ox1, oy1] = pt(a1, outer);
    const [ix0, iy0] = pt(a0, inner);
    const [ix1, iy1] = pt(a1, inner);
    for (const [dz, facing] of [[deep / 2, [0, 0, 1]], [-deep / 2, [0, 0, -1]]]) quad(into, [[ox0, oy0, z + dz], [ox1, oy1, z + dz], [ix1, iy1, z + dz], [ix0, iy0, z + dz]], facing);
    quad(into, [[ix0, iy0, z - deep / 2], [ix1, iy1, z - deep / 2], [ix1, iy1, z + deep / 2], [ix0, iy0, z + deep / 2]], unit([-(ix0 + ix1), 2 * AXIS - iy0 - iy1, 0]));
  }
  // The bulkhead filling the band's inside round the opening: a wall from the floor to the crown
  // with the opening cut out, both faces.
  const top = AXIS + inner;
  const edge = (y) => Math.sqrt(Math.max(0, inner * inner - (y - AXIS) * (y - AXIS)));
  const rows = 8;
  for (let i = 0; i < rows; i += 1) {
    const ya = from + ((top - from) * i) / rows;
    const yb = from + ((top - from) * (i + 1)) / rows;
    const wa = edge(ya);
    const wb = edge(yb);
    const cut = (y) => (y < from + high ? half : 0);
    for (const s of [-1, 1]) {
      const ca = Math.min(cut((ya + yb) / 2), Math.min(wa, wb));
      for (const [dz, facing] of [[deep / 2, [0, 0, 1]], [-deep / 2, [0, 0, -1]]]) {
        quad(into, [[s * ca, ya, z + dz], [s * wa, ya, z + dz], [s * wb, yb, z + dz], [s * ca, yb, z + dz]], facing);
      }
    }
  }
}

// The floor of a stretch of spine: deck plates either side of a carpet runner `runner` wide,
// between z0 and z1, at height y, out to the lining; `holes` cut through both.
export function floor(bins, z0, z1, y, { runner = 1.0, holes = [] } = {}) {
  const w = halfAt(y) + 0.02;
  const r = runner / 2;
  plate(bins.carpet, square(-r, r, z0, z1), y + 0.005, 1, holes);
  plate(bins.floor, square(-w, -r, z0, z1), y, 1);
  plate(bins.floor, square(r, w, z0, z1), y, 1);
}

// The crown of a stretch of spine: the core's lit conduit along it, a trough `half` wide either
// side of the middle with its glowing face, between z0 and z1. Returns the glowing face's corners.
export function conduit(bins, z0, z1, { y = LAYOUT.conduit.y, half = LAYOUT.conduit.half } = {}) {
  cube(bins.rib, half * 2 + 0.12, 0.06, z1 - z0, 0, y + 0.03, (z0 + z1) / 2, ['-v']);
  for (const s of [-1, 1]) cube(bins.rib, 0.04, 0.14, z1 - z0, s * (half + 0.04), y - 0.04, (z0 + z1) / 2);
  quad(bins.core, [[-half, y - 0.02, z0], [half, y - 0.02, z0], [half, y - 0.02, z1], [-half, y - 0.02, z1]], [0, -1, 0]);
}

// A stretch of the spine's inside from z0 to z1 (z0 < z1) on a floor at y: the floor with its
// runner, the lining from the floor over the crown (or up to `up` either side, for a stretch under
// the canopy), and the core's conduit along the crown. Built into `zone` in the shared materials,
// ready to be joined with the rest of the zone. The plainest a stretch can be: a part file builds
// its own fittings over it.
export function section(zone, z0, z1, { y = F, runner = 1.0, holes = [], up = null, crown = true, sides = 20 } = {}) {
  const bins = { floor: bin(), carpet: bin(), lining: bin(), rib: bin(), core: bin() };
  floor(bins, z0, z1, y, { runner, holes });
  lining(bins.lining, z0, z1, { from: y, up, sides });
  if (crown && up === null) conduit(bins, z0, z1);
  return meshes(zone, bins, { ...surfaces(), core: lamps().core }, `${zone.userData.zone ?? 'zone'}-section`);
}

// A lamp: a point light at `at`, with a lens shown if asked. The light's power is kept low and
// local; it is the lens's colour that reads.
export function lamp(zone, at, colour, { power = 5, distance = 6, decay = 1.6, lens = true } = {}) {
  const light = new THREE.PointLight(colour, power, distance, decay);
  light.position.set(...at);
  zone.add(light);
  if (lens) {
    const made = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), basic(colour, { fog: false }));
    made.rotation.x = Math.PI / 2;
    made.position.set(at[0], at[1] + 0.04, at[2]);
    zone.add(made);
  }
  return light;
}

///////////////
// Screens and lettering
///////////////

// A screen `w` by `h` metres at [x, y, z], turned `ry` about y and leaned back `rx`, drawn by
// `draw(pen, width, height)`. Returns the mesh; redraw(mesh, draw) paints it again.
export function screen(zone, w, h, draw, [x, y, z], ry = 0, rx = 0, ppm = 400) {
  return sign(zone, w, h, draw, { x, y, z, ry, rx, ppm, fog: false });
}
export function redraw(made, draw) {
  const texture = made.material.map;
  const canvas = texture.image;
  if (!canvas?.getContext) return;
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  texture.needsUpdate = true;
}

// A screen's face: dark glass, its title in `color` across the top over a rule.
export function titled(pen, w, h, title, color = INK.cyan) {
  pen.fillStyle = INK.glass;
  pen.fillRect(0, 0, w, h);
  text(pen, title, w * 0.05, h * 0.13, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color, track: '2px' });
  pen.fillStyle = INK.rule;
  pen.fillRect(w * 0.05, h * 0.17, w * 0.9, Math.max(1, h * 0.008));
}

// A black label with white lettering, a line or two (37): returns a draw for sign().
export function label(lines, { paper = '#1C1E21', ink = '#F1F0EA', weight = 700 } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = paper;
    pen.fillRect(0, 0, w, h);
    const size = Math.round((h / lines.length) * 0.62);
    lines.forEach((line, i) => text(pen, line, w / 2, (h / lines.length) * (i + 0.72), { font: `${weight} ${size}px ${FACE}`, color: ink, align: 'center', track: '1px' }));
  };
}

// A plate in yellow and black hatching with a word on its middle (22): WARNING.
export function warning(word = 'WARNING') {
  return (pen, w, h) => {
    pen.fillStyle = '#E7B416';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1C1E21';
    for (let x = -h; x < w; x += h * 0.5) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h * 0.25, h);
      pen.lineTo(x + h * 0.25 + h, 0);
      pen.lineTo(x + h, 0);
      pen.fill();
    }
    pen.fillStyle = '#E7B416';
    pen.fillRect(w * 0.12, h * 0.2, w * 0.76, h * 0.6);
    text(pen, word, w / 2, h * 0.64, { font: `800 ${Math.round(h * 0.42)}px ${FACE}`, color: '#1C1E21', align: 'center', track: '2px' });
  };
}

// A red plate with white lettering (37): DANGER.
export function danger(word = 'DANGER') {
  return label([word], { paper: '#C8261E', ink: '#FFFFFF', weight: 800 });
}
