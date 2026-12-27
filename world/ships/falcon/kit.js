// Shared interior surfaces and fittings. Distances and the UVs supplied to the quilt are in metres.
import { THREE, std, canvasTex } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;

export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function bolts(pen, points, size) {
  for (const [x, y] of points) {
    pen.fillStyle = '#26282B';
    pen.fillRect(x - size, y - size, size * 2, size * 2);
    pen.fillStyle = '#8E9194';
    pen.fillRect(x - size * 0.5, y - size * 0.5, size, size * 0.6);
  }
}

// One bay of deck, along the corridor across the canvas and from the inner wall (top) to the outer
// (bottom): worn plates, a gutter of slots at each side, and the grille over the middle.
function deck(pen, w, h) {
  pen.fillStyle = '#56585C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    pen.fillStyle = hash(i * 2.3) < 0.5 ? '#515357' : '#5C5E62';
    pen.fillRect(w * hash(i * 1.7), h * hash(i * 3.1), w * (0.05 + hash(i * 4.3) * 0.2), h * (0.02 + hash(i * 5.9) * 0.08));
  }
  pen.fillStyle = '#2E3033';
  for (const y of [0.16, 0.84]) pen.fillRect(0, h * y - 2, w, 4);
  pen.fillRect(0, 0, 3, h);
  for (const y of [0.04, 0.9]) {
    for (let k = 0; k < 7; k += 1) {
      pen.fillStyle = '#1C1D1F';
      pen.fillRect(w * (0.08 + k * 0.125), h * y, w * 0.07, h * 0.06);
    }
  }
  const [gx, gy, gw, gh] = [w * 0.12, h * 0.24, w * 0.76, h * 0.52];
  pen.fillStyle = '#34363A';
  pen.fillRect(gx - 6, gy - 6, gw + 12, gh + 12);
  pen.fillStyle = '#121314';
  pen.fillRect(gx, gy, gw, gh);
  const bars = 14;
  for (let k = 0; k <= bars; k += 1) {
    pen.fillStyle = '#6A6D71';
    pen.fillRect(gx + (gw * k) / bars - 3, gy, 6, gh);
    pen.fillStyle = '#7D8084';
    pen.fillRect(gx + (gw * k) / bars - 3, gy, 2, gh);
  }
  pen.fillStyle = '#4A4C50';
  pen.fillRect(gx, gy + gh / 2 - 4, gw, 8);
  for (let i = 0; i < 520; i++) {
    pen.fillStyle = i % 5 ? 'rgba(31,32,34,0.27)' : 'rgba(145,150,154,0.26)';
    pen.fillRect(w * hash(i + 16), h * hash(i + 460), 1 + 8 * hash(i + 67), 1.6);
  }
  bolts(pen, [[gx - 2, gy - 2], [gx + gw + 2, gy - 2], [gx - 2, gy + gh + 2], [gx + gw + 2, gy + gh + 2]], 4);
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// Loose triangles for one mesh. `finer` notes the plain boxes and rods among them and how each is
// drawn with eased edges and more faces, which mesh() takes for what is seen from inside a room.
export function bin() {
  return { position: [], normal: [], uv: [], finer: [] };
}

function plainOrFiner(into, plain, finer) {
  const from = into.position.length / 3;
  plain(into);
  into.finer?.push({ from, to: into.position.length / 3, finer });
}

// A bin's triangles with every noted box and rod drawn the finer way.
function refined(into) {
  const out = bin();
  let k = 0;
  const keep = (to) => {
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      for (let i = k * size; i < to * size; i += 1) out[name].push(into[name][i]);
    }
  };
  for (const { from, to, finer } of into.finer) {
    keep(from);
    finer(out);
    k = to;
  }
  keep(into.position.length / 3);
  return out;
}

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

// Each face's corners in turn, by the box's own three axes.
const FACES = [
  ['+u', 0, 1, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  ['-u', 0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  ['+v', 1, 1, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  ['-v', 1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  ['+w', 2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  ['-w', 2, -1, [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
];

// A box about `c` with its three axes, half sizes along them, and which faces to leave off. Its
// finer form has its edges eased by up to EASE: a narrow face whose normals turn from one side's to
// the other's, so the light rolls round it. An edge to a face left off stays full, tight against
// what hides it.
const EASE = 0.012;
export function block(into, c, axes, half, skip = []) {
  const least = Math.min(...half) * 0.4;
  plainOrFiner(into, (to) => box(to, c, axes, half, skip, 0), (to) => box(to, c, axes, half, skip, least < 0.002 ? 0 : Math.min(EASE, least)));
}

function box(into, c, axes, half, skip, ease) {
  const way = axes.map(unit);
  const there = (axis, side) => !skip.includes((side > 0 ? '+' : '-') + 'uvw'[axis]);
  const inset = (axis, side) => side * (half[axis] - (there(axis, side) ? ease : 0));
  const out = (axis, side) => way[axis].map((x) => x * side);
  // The corner of the face on `axis` nearest the box's corner `at`.
  const corner = (axis, at) => {
    const along = at.map((side, k) => (k === axis ? side * half[k] : inset(k, side)));
    return [0, 1, 2].map((d) => c[d] + along[0] * way[0][d] + along[1] * way[1][d] + along[2] * way[2][d]);
  };
  for (const [, axis, side, corners] of FACES) {
    if (there(axis, side)) quad(into, corners.map((at) => corner(axis, at)), out(axis, side));
  }
  if (!ease) return;
  for (const [a, b, along] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        if (!there(a, s) || !there(b, t)) continue;
        const ends = [-1, 1].map((end) => {
          const at = [0, 0, 0];
          at[a] = s;
          at[b] = t;
          at[along] = end;
          return at;
        });
        const [na, nb] = [out(a, s), out(b, t)];
        quad(into, [corner(a, ends[0]), corner(a, ends[1]), corner(b, ends[1]), corner(b, ends[0])],
          na.map((x, d) => x + nb[d]), [[0, 0], [1, 0], [1, 0.02], [0, 0.02]], [na, na, nb, nb]);
      }
    }
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (const k of [-1, 1]) {
        const at = [i, j, k];
        if (!at.every((side, axis) => there(axis, side))) continue;
        const points = at.map((side, axis) => corner(axis, at));
        const normals = at.map((side, axis) => out(axis, side));
        const n = cross(sub(points[1], points[0]), sub(points[2], points[0]));
        const order = dot(n, normals[0]) + dot(n, normals[1]) + dot(n, normals[2]) >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const p of order) {
          into.position.push(...points[p]);
          into.normal.push(...normals[p]);
          into.uv.push(0, 0);
        }
      }
    }
  }
}

// How many faces a rod or a hose is drawn with: what was asked, and never so few that its outline
// shows them.
const roundness = (radius, sides) => Math.max(sides, radius < 0.02 ? 6 : radius < 0.04 ? 8 : 10);

// A round rod from a to b, with `sides` faces, and never too few in its finer form.
// One already round enough is not noted, so what a room does to its uvs afterwards holds.
export function rod(into, a, b, radius, sides = 6) {
  const enough = roundness(radius, sides);
  if (enough === sides) tube(into, a, b, radius, sides);
  else plainOrFiner(into, (to) => tube(to, a, b, radius, sides), (to) => tube(to, a, b, radius, enough));
}

function tube(into, a, b, radius, sides) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring2 = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [
      [0, 1, 2].map((d) => a[d] + ring2[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring2[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring2[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring2[1][d] * radius),
    ];
    quad(into, corners, unit([0, 1, 2].map((d) => ring2[0][d] + ring2[1][d])), undefined, [ring2[0], ring2[0], ring2[1], ring2[1]]);
  }
}

// A bin as a mesh. The rooms name theirs, and a named mesh whose material takes the normals it is
// given is drawn with its boxes and rods in their finer form. The hull's are unnamed or flat-shaded:
// it is seen from metres off, within a triangle limit of its own.
export function mesh(parent, plain, material, name = '') {
  if (!plain.position.length) return null;
  const into = name && !material.flatShading && plain.finer?.length ? refined(plain) : plain;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  // Structural steel is stamped and scratched at one scale on the long rails and the
  // smallest socket flanges alike. Project its flat faces in room metres.
  if (material.userData.metrePlate) {
    const uvs = into.uv;
    // A triangle is projected whole, by its three normals together: an eased edge turns between them.
    for (let i = 0; i < into.position.length / 3; i++) {
      const j = i * 3;
      const t = (i - (i % 3)) * 3;
      const [nx, ny, nz] = [0, 1, 2].map((d) => Math.abs(into.normal[t + d] + into.normal[t + 3 + d] + into.normal[t + 6 + d]));
      const horizontal = ny > Math.max(nx, nz);
      uvs[i * 2] = into.position[j + (nx > nz && !horizontal ? 2 : 0)];
      uvs[i * 2 + 1] = into.position[j + (horizontal ? 2 : 1)];
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// The wall padding of the corridors and the hold (frames 17, 19, 25): separate moulded pads,
// each a rounded slab with a flat face and a soft rolled edge, set in columns on a dark backing
// with a clear gap between them; some carry a round fitting, all carry grime in their seams.
// `cols` by `rows` pads to a tile `w` by `h` metres each; `base` the pads' paint, `seam` the
// backing. The normals come from the same profile, so the highlights follow the lamps.
const PIXELS = 72;
function padTile({ cols, rows, w, h, base, seam, fittings = 0.2, seed = 0 }) {
  const across = cols * PIXELS;
  const up = Math.round(rows * PIXELS * (h / w));
  const cell = up / rows;
  const heights = new Float32Array(across * up);
  const colour = new Uint8Array(across * up * 4);
  const normals = new Uint8Array(colour.length);
  const [br, bg, bb] = base;
  const [sr, sg, sb] = seam;
  for (let y = 0; y < up; y++) {
    for (let x = 0; x < across; x++) {
      const pad = Math.floor(y / cell) * cols + Math.floor(x / PIXELS) + seed * 97;
      const u = 2 * ((x % PIXELS + 0.5) / PIXELS) - 1;
      const v = 2 * ((y % cell + 0.5) / cell) - 1;
      const gapU = 0.09;                                 // the dark gap each side, in the pad's own units
      const gapV = 0.09 * (PIXELS / cell);
      const eu = Math.max(0, (1 - gapU - Math.abs(u)) / 0.22);
      const ev = Math.max(0, (1 - gapV - Math.abs(v)) / (0.22 * (PIXELS / cell)));
      const edge = Math.min(1, Math.min(eu, ev));
      const crown = Math.sin(Math.min(1, edge) * Math.PI / 2) ** 0.7;
      const fitted = hash(pad + 31) < fittings;
      const ring = fitted ? Math.hypot(u, (v - 0.35) * (cell / PIXELS)) : 9;
      const socket = Math.exp(-(((ring - 0.17) / 0.04) ** 2));
      const hole = ring < 0.15 ? 1 : 0;
      const hgt = 0.03 * crown - 0.006 * socket - 0.004 * hole;
      const i = y * across + x;
      heights[i] = hgt;
      const grain = 3 * Math.sin(x * 0.9 + y * 0.4) * Math.sin(y * 1.3) + 6 * hash(i);
      const stain = 22 * Math.max(0, hash(pad + 5) - 0.6) * (1 - Math.abs(u)) + 10 * hash(pad + 9);
      const shade = crown > 0 ? 0.62 + 0.38 * crown : 0;
      const dirt = (1 - shade) * 0.5;
      const mix = (b, s) => Math.max(0, Math.min(255, shade ? b * shade + s * dirt - stain + grain - 70 * hole - 36 * socket : s + grain * 0.5));
      colour.set([mix(br, sr), mix(bg, sg), mix(bb, sb), 255], i * 4);
    }
  }
  const at = (x, y) => heights[((y + up) % up) * across + (x + across) % across];
  for (let y = 0; y < up; y++) {
    for (let x = 0; x < across; x++) {
      const n = unit([at(x - 1, y) - at(x + 1, y), at(x, y - 1) - at(x, y + 1), (2 * w) / PIXELS]);
      normals.set([...n.map((v) => 127.5 + 127.5 * v), 255], (y * across + x) * 4);
    }
  }
  const tile = (data, colourSpace) => {
    const map = new THREE.DataTexture(data, across, up);
    map.colorSpace = colourSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / (cols * w), 1 / (rows * h));
    map.generateMipmaps = true;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const material = std('#FFFFFF', { rough: 0.9, flat: false });
  material.map = tile(colour, THREE.SRGBColorSpace);
  material.normalMap = tile(normals, THREE.NoColorSpace);
  material.vertexColors = true;
  return material;
}

// The corridors' and the hold's pads: off-white, 30 cm across and 42 cm high, on near-black.
export const PAD = { w: 0.3, h: 0.42 };
function wallPads() {
  return padTile({ cols: 4, rows: 3, w: PAD.w, h: PAD.h, base: [228, 225, 216], seam: [34, 33, 31] });
}

// The top hatch's shaft and the gun well (frame 42): large beige pads, 50 by 60 cm, on a dark
// seam the lamps behind it light.
export const SHAFT_PAD = { w: 0.5, h: 0.6 };
function shaftPads() {
  return padTile({ cols: 2, rows: 2, w: SHAFT_PAD.w, h: SHAFT_PAD.h, base: [204, 192, 168], seam: [48, 40, 30], fittings: 0.1, seed: 3 });
}

// Room builders supply deck-relative heights, so the accumulated dirt stays low on walls
// regardless of the tile's origin. This costs one interpolated colour per existing vertex.
export function soilAtFloor(geometry) {
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const low = Math.max(0, Math.min(1, (1.45 - positions.getY(i)) / 1.15));
    colours.set([1 - 0.35 * low, 1 - 0.35 * low, 1 - 0.34 * low], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std('#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false });
  material.map = map;
  if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  return material;
}

function wornMetal(pen, w, h) {
  pen.fillStyle = '#73777B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(203,208,210,0.18)';
  pen.lineWidth = 0.65;
  for (let i = 0; i < 9; i++) {
    const x = hash(i + 5) * w;
    const y = hash(i + 67) * h;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 3 + 6 * hash(i + 19), y - 2 * hash(i + 31));
    pen.stroke();
  }
}

function scuffedPaint(pen, w, h) {
  wornMetal(pen, w, h);
  pen.fillStyle = '#A68948';
  for (let x = -h; x < w; x += 2 * h) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + 2 * h, 0);
    pen.lineTo(x + h, h);
    pen.fill();
  }
  for (let i = 0; i < 700; i++) {
    pen.fillStyle = i % 3 ? '#615E56' : '#7A776C';
    pen.fillRect(w * hash(i), h * hash(i + 1000), 1 + 10 * hash(i + 22), 0.5 + 2 * hash(i + 35));
  }
}

// The lamps over every doorway off the ring corridor, five in a row, in one colour throughout.
export const DOOR_LAMP = '#7DFFA4';

export const HULL_PAINT = { hull: '#C3C3BC', plate: '#9C9F9D', dark: '#383C41', rough: 0.64 };

// The wear of the kit's own materials, as the rooms wear theirs, with a photographed set over it.
// A room that wears its copy again gives that copy a wear of its own. What the shader is given
// holds pictures, so a copy's userData, which goes through JSON, leaves it out.
function worn(material, how) {
  wear(material, { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.8, chips: 0.02, relief: 0.4, bare: '#9C978F', contrast: 1.4, fill: 1, ...how });
  if (material.userData.wear) Object.defineProperty(material.userData, 'wear', { enumerable: false });
  return material;
}

export function ramMaterials() {
  const steel = { set: 'steel', setScale: 0.6, setStrength: [0.5, 1, 1], mirror: 0.4, fill: 1.3 };
  return {
    piston: worn(std('#BCC6CB', { rough: 0.29, metal: 0.48, flat: false }), { set: 'metal', setScale: 0.4, setStrength: [1, 1.5, 1], grime: 0.4, chips: 0, relief: 0.15, mirror: 0.8, fill: 1.4 }),
    sleeve: worn(std('#777D81', { rough: 0.53, metal: 0.38, flat: false }), steel),
    flange: worn(std('#555B60', { rough: 0.61, metal: 0.35, flat: false }), steel),
    bushing: worn(std('#8E7544', { rough: 0.43, metal: 0.55, flat: false }), { ...steel, setStrength: [0.35, 1, 1] }),
  };
}

let shared;
export function surfaces() {
  if (shared) return shared;
  const frame = painted(wornMetal, [192, 128], { metal: 0.28, rough: 0.67 });
  frame.userData.metrePlate = true;
  shared = {
    quilt: wallPads(),
    shaft: shaftPads(),
    cushion: std('#D6D2C4', { rough: 0.88, flat: false }),
    lampPanel: worn(std('#141516', { rough: 0.6, metal: 0.3, flat: false }), { set: 'metal', setScale: 0.4, setStrength: [1, 1.5, 1.2], grime: 0.5, mirror: 0.3 }),
    doorLamp: std('#1C3324', { emissive: DOOR_LAMP, ei: 1.1, rough: 0.5 }),
    statusOn: std('#311A0C', { emissive: '#EC973E', ei: 0.9 }),
    statusOff: std('#311A0C', { emissive: '#EC973E', ei: 0.035 }),
    frame,
    grating: painted(deck, [384, 576], { metal: 0.28, rough: 0.82, bump: 0.017 }),
    hazard: worn(painted(scuffedPaint, [256, 32], { metal: 0.25, rough: 0.83 }), { set: 'grit', setScale: 0.5, setStrength: [0.6, 1, 1], grime: 0.7 }),
    pipe: worn(std('#899199', { metal: 0.38, rough: 0.5, flat: false }), { set: 'steel', setScale: 0.6, setStrength: [0.5, 1, 1], mirror: 0.4 }),
    conduit: std('#535C65', { metal: 0.20, rough: 0.74, flat: false }),
    grip: std('#ADB6BD', { metal: 0.32, rough: 0.35, flat: false }),
    iron: std('#48494B', { metal: 0.32, rough: 0.78, flat: false }),
  };
  return shared;
}

// A flanged service box with a recessed bank of louvers. 'out' points into the room.
export function junction(bins, centre, along, out, indicator = null) {
  const axes = [along, [0, 1, 0], out];
  const offset = (up, depth) => centre.map((p, i) => p + up * axes[1][i] + depth * out[i]);
  if (indicator) {
    const lens = offset(0.05, 0.071).map((p, i) => p + 0.183 * along[i]);
    block(indicator, lens, axes, [0.015, 0.011, 0.007], ['-w']);
  }
  block(bins.trim, centre, axes, [0.24, 0.13, 0.035], ['-w']);
  block(bins.rib, offset(0, 0.037), axes, [0.215, 0.107, 0.027], ['-w']);
  for (const y of [-0.059, -0.019, 0.021, 0.061]) {
    block(bins.trim, offset(y, 0.068), axes, [0.158, 0.009, 0.014], ['-w', '-u', '+u']);
  }
}

// One guarded tungsten fitting. The lens can be batched separately from the fixed guards.
export function cagedLamp(bins, lens, centre, along, out) {
  const axes = [along, [0, 1, 0], out];
  const at = (x, y, z) => centre.map((p, i) => p + x * along[i] + y * axes[1][i] + z * out[i]);
  block(bins.trim, at(0, 0, 0.055), axes, [0.23, 0.125, 0.055], ['-w']);
  block(lens, at(0, 0, 0.12), axes, [0.16, 0.06, 0.035], ['-w']);
  for (const y of [-0.075, 0.075]) rod(bins.rib, at(-0.20, y, 0.17), at(0.20, y, 0.17), 0.014);
  for (const x of [-0.17, -0.06, 0.06, 0.17]) rod(bins.trim, at(x, -0.08, 0.17), at(x, 0.08, 0.17), 0.012);
}

export function lampLens() {
  return std('#3B3023', { emissive: '#FFE2AF', ei: 1, rough: 0.85 });
}

// One burst per 40-second slot. Offsets of 20–39.5 seconds keep consecutive starts
// 20.5–59.5 seconds apart, even when idle skips ahead or the voyage clock restarts.
export function lampFlicker(light, lens, seed) {
  const power = light.intensity;
  let slot = -1;
  let start = Infinity;
  return (t) => {
    const current = Math.floor(t / 40);
    if (current !== slot) {
      slot = current;
      start = slot * 40 + 20 + 19.5 * hash(seed + slot);
    }
    const age = t - start;
    const level = age >= 0 && age < 0.3 ? 1 - 0.55 * Math.sin(age * Math.PI * 10) ** 2 : 1;
    light.intensity = power * level;
    lens.emissiveIntensity = level;
  };
}

// Each room batches its indicator lenses into one mesh. Both states reuse kit materials.
export function blinkStatus(t, indicators, phase) {
  const { statusOn, statusOff } = surfaces();
  indicators.material = (t + phase) % 3.4 < 0.38 ? statusOn : statusOff;
}

///////////////
// Shared fittings
///////////////

const octagon = [
  [-0.42, -1], [0.42, -1], [1, -0.42], [1, 0.42],
  [0.42, 1], [-0.42, 1], [-1, 0.42], [-1, -0.42],
];
const cap = [[0, 1, 2, 7], [7, 2, 3, 6], [6, 3, 4, 5]];
const offset = (centre, axes, [x, y, z]) => centre.map((p, d) => p + x * axes[0][d] + y * axes[1][d] + z * axes[2][d]);

// A cushion's outline, three points to a corner, and its rings from back to front: how far along
// the depth (0 the round's end, 1 the face), how far in from the edge, and the normal's lean.
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], q) => [0, 1, 2].map((i) => {
  const t = (q + i / 2) * (Math.PI / 2);
  return { x, y, turn: [Math.cos(t), Math.sin(t)] };
}));
const ROLL = [0, 0.5, 1].map((s) => ({ rise: Math.sin(s * Math.PI / 2), inset: 1 - Math.cos(s * Math.PI / 2), lean: Math.sin(s * Math.PI / 2) }));
const RINGS = [...ROLL.map((r) => ({ ...r, side: -1 })).reverse(), ...ROLL.map((r) => ({ ...r, side: 1 }))];

// A moulded cushion with a rounded profile, batched with the rest of its arch or wall. The normals
// roll round its edge from the sides to the face, so no facet shows.
export function cushion(into, centre, axes, [wide, high, deep], soft = false, place = null) {
  const round = Math.min(Math.min(wide, high, deep) * (soft ? 0.73 : 0.5), Math.min(wide, high) / 2);
  const at = (x, y, z) => (place ? place(x, y, z) : offset(centre, axes, [x, y, z]));
  const rings = RINGS.map(({ rise, inset, lean, side }) => CORNERS.map(({ x, y, turn }) => {
    const flat = round * (1 + inset);
    const level = Math.sqrt(1 - lean * lean);
    return {
      p: at(x * (wide - flat) + turn[0] * round, y * (high - flat) + turn[1] * round, side * (deep - round + round * rise)),
      n: unit([0, 1, 2].map((d) => axes[2][d] * side * lean + (axes[0][d] * turn[0] + axes[1][d] * turn[1]) * level)),
    };
  }));
  const face = (points) => quad(into, points.map(({ p }) => p), unit([0, 1, 2].map((d) => points.reduce((sum, { n }) => sum + n[d], 0))),
    undefined, points.map(({ n }) => n));
  const count = CORNERS.length;
  for (let ring = 1; ring < rings.length; ring += 1) {
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      face([rings[ring - 1][i], rings[ring - 1][j], rings[ring][j], rings[ring][i]]);
    }
  }
  for (const ring of [rings[0], rings.at(-1)]) {
    for (let i = 0; i < count / 2 - 1; i += 1) face([ring[i], ring[i + 1], ring[count - 2 - i], ring[count - 1 - i]]);
  }
}

// Five oval lenses, each set into its own dark mounting cup, in one batched row.
export function fiveLamps(into, centre, along, out) {
  const axes = [along, [0, 1, 0], out];
  const disk = (bin, x, w, h, z) => {
    const points = octagon.map(([u, v]) => offset(centre, axes, [x + u * w, v * h, z]));
    for (const face of cap) quad(bin, face.map((i) => points[i]), out);
  };
  for (let k = -2; k <= 2; k += 1) {
    disk(into.panel, k * 0.19, 0.083, 0.067, 0.041);
    disk(into.lens, k * 0.19, 0.064, 0.048, 0.047);
  }
}

// The padded hoop round a doorway off the ring corridor (17, 19): a round-topped arch of separate
// cushions, `count` of them up one side, over the top and down the other, rounded by a smaller
// face on each. `centre` is the middle of the opening on the floor, `along` across it, `out`
// through it toward the side it is seen from; `half` the opening's half width, `high` its height,
// `deep` the hoop's depth through the wall. rows: 2 adds a second, outer row of cushions.
export function padHoop(into, centre, along, out, { half, high, deep = 0.3, count = 17, rows = 1, thick = 0.16 } = {}) {
  const up = [0, 1, 0];
  const spring = high - half;                           // where the sides give way to the round top
  const side = spring;
  const top = Math.PI * half;
  const total = 2 * side + top;
  const point = (s, r) => {
    // A point `s` along the arch from the bottom of one side, `r` out from its line.
    if (s < side) return [-(half + r), s, [-1, 0], [0, 1]];
    if (s > side + top) return [half + r, total - s, [1, 0], [0, -1]];
    const a = Math.PI - (s - side) / half;
    return [(half + r) * Math.cos(a), spring + (half + r) * Math.sin(a), [Math.cos(a), Math.sin(a)], [Math.sin(a), -Math.cos(a)]];
  };
  for (let row = 0; row < rows; row += 1) {
    const r = thick / 2 + row * (thick + 0.012);
    const n = count + row * 4;
    const step = total / n;
    for (let k = 0; k < n; k += 1) {
      const s = (k + 0.5) * step;
      const [x, y, normal, tangent] = point(s, r);
      const c = [0, 1, 2].map((d) => centre[d] + x * along[d] + y * up[d]);
      const t = [0, 1, 2].map((d) => tangent[0] * along[d] + tangent[1] * up[d]);
      const nn = [0, 1, 2].map((d) => normal[0] * along[d] + normal[1] * up[d]);
      const scale = s >= side && s <= side + top ? half / (half + r) : 1;
      const place = (u, v, w) => {
        const [x, y] = point(s + u * scale, r + v);
        return offset(centre, [along, up, out], [x, y, w]);
      };
      cushion(into, c, [t, nn, out], [step / 2 - 0.012, thick / 2, deep * 0.38], true, place);
    }
  }
}

// A ribbed hose along the points given (each [x, y, z]): a plain run with a raised rib every
// `pitch` metres, as the corridors' hoses are (18, 20).
export function ribbedHose(into, points, radius, pitch = 0.12, least = 6, { rolled = false, even = false } = {}) {
  // `even` spaces the ribs by `pitch` along the whole run, rather than starting afresh at each
  // point, so a run of many short pieces is not ribbed more closely than a straight one.
  const sides = roundness(radius, least);
  let next = pitch / 2;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    tube(into, a, b, radius, sides);
    const length = Math.hypot(...sub(b, a));
    const way = unit(sub(b, a));
    if (!even) next = pitch / 2;
    let s = next;
    for (; s < length; s += pitch) {
      const c = a.map((p, d) => p + s * way[d]);
      if (rolled) bead(into, c, way, radius, radius * 0.24, sides, 5);
      else ridge(into, c, way, radius, sides);
    }
    next = s - length;
  }
}

// A moulded rib round a hose at `c`: 3 cm long, rising from the hose's own surface to 1.22 of its
// radius and back, its normals leaning with it.
function ridge(into, c, way, radius, sides) {
  const side = unit(Math.abs(way[1]) > 0.9 ? cross(way, [1, 0, 0]) : cross(way, [0, 1, 0]));
  const up = cross(side, way);
  const at = (i, end) => {
    const t = (i / sides) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    const r = radius * (end ? 1 : 1.22);
    return { p: c.map((p, d) => p + out[d] * r + 0.015 * end * way[d]), n: unit(out.map((x, d) => x + 0.8 * end * way[d])) };
  };
  for (let i = 0; i < sides; i += 1) {
    for (const end of [-1, 1]) {
      const q = [at(i, end), at(i + 1, end), at(i + 1, 0), at(i, 0)];
      quad(into, q.map((v) => v.p), unit([0, 1, 2].map((d) => q.reduce((sum, v) => sum + v.n[d], 0))), undefined, q.map((v) => v.n));
    }
  }
}

// A rolled bead round a hose: a ring of `tube` thick about the hose's own surface (`ring` from
// its axis) at `c`, the hose running along `way`, smooth all round.
function bead(into, c, way, ring, tube, around = 18, across = 8) {
  const side = unit(Math.abs(way[1]) > 0.9 ? cross(way, [1, 0, 0]) : cross(way, [0, 1, 0]));
  const up = cross(side, way);
  const at = (i, j) => {
    const t = (i / around) * TAU;
    const s = (j / across) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    const n = [0, 1, 2].map((d) => Math.cos(s) * out[d] + Math.sin(s) * way[d]);
    return { p: [0, 1, 2].map((d) => c[d] + out[d] * ring + n[d] * tube), n };
  };
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      quad(into, q.map((v) => v.p), unit([0, 1, 2].map((d) => q.reduce((s, v) => s + v.n[d], 0))), undefined, q.map((v) => v.n));
    }
  }
}

// Weathering for the hull's paint (01, 05, 13): panel lines in a grid of `cols` by `rows` plates,
// some plates a shade off the rest, grime streaking back from the seams and scorch near the
// edge given by `scorch` (0 none, 1 the canvas's bottom edge black). Drawn over what is on the
// canvas already.
export function weathering(pen, w, h, { cols = 6, rows = 4, seed = 0, scorch = 0 } = {}) {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = seed * 131 + r * cols + c;
      const tone = hash(k) - 0.5;
      pen.fillStyle = tone > 0 ? `rgba(255,252,240,${0.08 * tone})` : `rgba(40,36,30,${-0.16 * tone})`;
      pen.fillRect((c * w) / cols, (r * h) / rows, w / cols, h / rows);
    }
  }
  pen.fillStyle = 'rgba(38,36,33,0.55)';
  for (let r = 1; r < rows; r += 1) pen.fillRect(0, (r * h) / rows - 1, w, 2);
  for (let c = 1; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) pen.fillRect((c * w) / cols + ((r % 2) * w) / cols / 2 - 1, (r * h) / rows, 2, h / rows);
  }
  for (let i = 0; i < 60; i += 1) {
    const x = hash(seed * 7 + i) * w;
    const y = hash(seed * 11 + i + 300) * h;
    const long = h * (0.05 + 0.2 * hash(i + 77));
    const streak = pen.createLinearGradient(x, y, x, y + long);
    streak.addColorStop(0, 'rgba(52,46,38,0.32)');
    streak.addColorStop(1, 'rgba(52,46,38,0)');
    pen.fillStyle = streak;
    pen.fillRect(x, y, 1 + 4 * hash(i + 21), long);
  }
  if (scorch > 0) {
    const burn = pen.createLinearGradient(0, h * (1 - 0.35 * scorch), 0, h);
    burn.addColorStop(0, 'rgba(20,18,16,0)');
    burn.addColorStop(1, `rgba(20,18,16,${0.75 * scorch})`);
    pen.fillStyle = burn;
    pen.fillRect(0, 0, w, h);
  }
}
