// What every file of the Rocinante's inside shares: its materials, as the show dressed the set
// (blue-grey padded wall panels in their frames, darker ribs, dark deck plate and grating, light
// gel on the crash couches, brushed steel in the galley and the medical bay, the Martian navy's red
// on rails and hatch rims, orange and yellow markings and handholds, caution stripes), the lamps
// that turn red at battle stations, the heaps many small parts are gathered into so each deck draws
// in a few calls, and the makers for what recurs: the hull's lining and how it is dressed (its
// ribs, conduits, handholds and stencils), deck plates, grating and coffered ceilings, the ladder
// and its well, the lift doors, the crash couch, and the ship's displays: dark glass, thin cyan
// rules, white captions, amber alerts.
//
// The panels, the plating, the grating and the gel carry relief maps worked out here from their
// shapes (as falcon/kit.js does for its quilting), so the lamps pick out their seams, rivets and
// cushions; the stencils are drawn on one sheet.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { RINGS } from './hull.js';
import { GROW, ORIGIN, LAYOUT, wall, octagon } from './plan.js';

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

export const COLOURS = {
  bulkhead: '#5F6D7A',  // blue-grey wall panels
  rib: '#3E4954',       // frames and ribs
  deck: '#353C43',      // floor plates
  pad: '#56636F',       // wall padding
  gel: '#8E9BA8',       // the crash couches' gel cushions
  canvas: '#5A5F55',    // suit cloth
  harness: '#C7832F',   // the couches' harness webbing
  steel: '#8E969E',     // galley steel, the coffee machine, the autodoc
  trim: '#C8452C',      // the Martian navy's red: rails, hatch rims
  orange: '#D9772B',    // markings and handholds
  yellow: '#D9A520',    // caution stripes
  black: '#1A1C1E',
  white: '#C9D3DA',     // the med bed, the suit
  dark: '#262D34',      // console bodies
  shell: '#5A6672',     // the crash couches' shells
};

export const REBUILD_COLOURS = {
  pressureShell: '#253139',
  paintedFrame: '#394750',
  servicePanel: '#202A31',
  bareMetal: '#8C9BA3',
  wornRed: '#86414B',
  cyanLamp: '#75D6EF',
  whiteLamp: '#E4F2F2',
  battleLamp: '#F33B56',
};

// The lamps of the inside, and the colours a display is drawn in.
export const LAMPS = {
  strip: '#DCEBFF',   // the cool white strips overhead
  battle: '#FF3B2A',  // battle stations, and the burn
  amber: '#FFB13B',
  green: '#5BFF8E',
  cyan: '#5FD3E8',
  white: '#E8F0FF',   // the point lights at rest
};
export const SCREEN = { glass: '#04080C', rule: '#1D4652', caption: '#CFE9F0', cyan: LAMPS.cyan, amber: LAMPS.amber, dim: '#6F8E96' };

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
// '-u', '+v', '-v', '+w', '-w'). With `metres`, each face is mapped a texture metre to a metre.
export function block(into, c, axes, half, skip = [], metres = false) {
  const [u, v, w] = axes.map(unit);
  const corner = (i, j, k) => [0, 1, 2].map((d) => c[d] + i * half[0] * u[d] + j * half[1] * v[d] + k * half[2] * w[d]);
  const span = (a, b) => (metres ? [[0, 0], [a * 2, 0], [a * 2, b * 2], [0, b * 2]] : undefined);
  const [hu, hv, hw] = half;
  const faces = [
    ['+u', u, [corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)], metres ? [[0, 0], [0, hv * 2], [hw * 2, hv * 2], [hw * 2, 0]] : undefined],
    ['-u', u.map((x) => -x), [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)], metres ? [[0, 0], [hw * 2, 0], [hw * 2, hv * 2], [0, hv * 2]] : undefined],
    ['+v', v, [corner(-1, 1, -1), corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1)], metres ? [[0, 0], [0, hw * 2], [hu * 2, hw * 2], [hu * 2, 0]] : undefined],
    ['-v', v.map((x) => -x), [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)], span(hu, hw)],
    ['+w', w, [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)], span(hu, hv)],
    ['-w', w.map((x) => -x), [corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1), corner(1, -1, -1)], metres ? [[0, 0], [0, hv * 2], [hu * 2, hv * 2], [hu * 2, 0]] : undefined],
  ];
  for (const [name, facing, corners, uvs] of faces) if (!skip.includes(name)) quad(into, corners, facing, uvs);
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = [], metres = false) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip, metres);

// A round rod from a to b, with `sides` faces: a pipe, a rail, a rung.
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

// The corners [x, z] of a rect shape of the plan.
export const corners = (shape) => {
  const [cx, cz] = shape.at;
  const [hx, hz] = shape.half;
  return [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
};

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
// `roci-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `roci-${prefix}-${name}`);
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
// Relief
///////////////

// A tile worked out from its shape: `shape(x, y)` gives, at metres x across and y up a tile `w` by
// `h` metres, its height in metres and its colour [r, g, b] (0 to 255). Returns the colour map and
// the normal map, each repeating a tile to `w` by `h` metres of a surface laid a metre to a metre.
function relief(w, h, ppm, shape) {
  const [W, H] = [Math.round(w * ppm), Math.round(h * ppm)];
  const heights = new Float32Array(W * H);
  const colour = new Uint8Array(W * H * 4);
  const normals = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const [height, rgb] = shape(((i + 0.5) / W) * w, ((j + 0.5) / H) * h, j * W + i);
      heights[j * W + i] = height;
      colour.set([...rgb.map((v) => Math.max(0, Math.min(255, v))), 255], (j * W + i) * 4);
    }
  }
  const at = (i, j) => heights[((j + H) % H) * W + ((i + W) % W)];
  const step = 2 / ppm;
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const n = unit([at(i - 1, j) - at(i + 1, j), at(i, j - 1) - at(i, j + 1), step]);
      normals.set([...n.map((v) => 127.5 + 127.5 * v), 255], (j * W + i) * 4);
    }
  }
  const tile = (data, space) => {
    const map = new THREE.DataTexture(data, W, H);
    map.colorSpace = space;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / w, 1 / h);
    map.generateMipmaps = true;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.anisotropy = 8;
    map.needsUpdate = true;
    return map;
  };
  return { map: tile(colour, THREE.SRGBColorSpace), normalMap: tile(normals, THREE.NoColorSpace) };
}

// A cushion's crown across a cell, 0 at its stitched edge to 1 over its middle, for u and v from -1
// to 1 across it.
const crown = (u, v) => 1 - Math.exp(-9 * Math.max(0, 1 - (u ** 8 + v ** 8) ** 0.125));

// A wall panel a metre wide and a metre and a half high, as the lining is clad: a frame round it
// with a groove at each seam and rivets down its sides, and inside it a padded inset quilted into
// two by four cushions.
function panelShape(x, y, i) {
  const edge = Math.min(x, 1 - x, y, 1.5 - y);
  const grain = 6 * (hash(i * 0.37) - 0.5);
  if (edge < 0.01) return [-0.006, [36, 42, 48]];
  if (x > 0.1 && x < 0.9 && y > 0.12 && y < 1.38) {
    const cx = (x - 0.1) / 0.4;
    const cy = (y - 0.12) / 0.315;
    const [u, v] = [2 * (cx % 1) - 1, 2 * (cy % 1) - 1];
    const k = crown(u, v);
    const tone = 92 + 26 * k + grain;
    return [-0.004 + 0.014 * k, [tone, tone + 10, tone + 20]];
  }
  const rivet = [0.045, 0.955].some((rx) => Math.hypot(x - rx, ((y + 0.125) % 0.25) - 0.125) < 0.009);
  if (rivet) return [0.003, [150, 160, 170]];
  const tone = 82 + grain;
  return [0, [tone, tone + 9, tone + 18]];
}

// Deck plate, a tile 1.2 m square: four plates with grooves at their seams and bolts at their
// corners, two of them with a raised tread of diamonds.
function plateShape(x, y, i) {
  const [px, py] = [x % 0.6, y % 0.6];
  const tread = (Math.floor(x / 0.6) + Math.floor(y / 0.6)) % 2 === 0;
  const edge = Math.min(px, 0.6 - px, py, 0.6 - py);
  const grain = 5 * (hash(i * 0.73) - 0.5);
  if (edge < 0.006) return [-0.004, [22, 25, 28]];
  const bolt = [[0.035, 0.035], [0.565, 0.035], [0.035, 0.565], [0.565, 0.565]].some(([bx, by]) => Math.hypot(px - bx, py - by) < 0.011);
  if (bolt) return [0.003, [118, 124, 130]];
  if (tread) {
    const [a, b] = [((px + py) / 0.035) % 1, ((px - py + 1.2) / 0.035) % 1];
    const ridge = Math.max(0, 1 - Math.abs(a - 0.5) * 6) * Math.max(0, 1 - Math.abs(b - 0.5) * 6);
    const tone = 62 + 40 * ridge + grain;
    return [0.0025 * ridge, [tone, tone + 5, tone + 10]];
  }
  const tone = 66 + grain + 6 * Math.sin(px * 90);
  return [0, [tone, tone + 5, tone + 10]];
}

// Grating, a tile half a metre square: bearing bars along it 3.3 cm apart, cross bars every 10 cm,
// and the dark of the void under it between them.
function grateShape(x, y) {
  const bar = Math.abs(((x + 0.0165) % 0.033) - 0.0165) < 0.0045;
  const crossBar = Math.abs(((y + 0.05) % 0.1) - 0.05) < 0.004;
  if (bar) return [0.0, [104, 112, 118]];
  if (crossBar) return [-0.004, [84, 90, 96]];
  return [-0.025, [10, 12, 14]];
}

// A cushion of gel, one to a face: its stitched edge and its crown.
function gelShape(x, y) {
  const k = crown(2 * x - 1, 2 * y - 1);
  const tone = 168 + 70 * k;
  return [0.02 * k, [tone, tone, tone]];
}

let reliefs = null;
function textures() {
  reliefs ??= {
    panel: relief(1.0, 1.5, 192, panelShape),
    plate: relief(1.2, 1.2, 200, plateShape),
    grate: relief(0.5, 0.5, 256, grateShape),
    gel: relief(1, 1, 96, gelShape),
  };
  return reliefs;
}

// A material laid with a relief, its colour multiplied by `color`.
function relieved(tile, color, { rough, metal, strength = 1 }) {
  const material = std(color, { rough, metal, flat: false });
  material.map = tile.map;
  material.normalMap = tile.normalMap;
  material.normalScale = new THREE.Vector2(strength, strength);
  return material;
}

///////////////
// Materials
///////////////

// Black and yellow caution stripes: a tile of four, drawn large so they keep sharp up close and
// are smoothed, not shimmering, far off and at a glancing angle.
function stripes() {
  const material = std('#FFFFFF', { rough: 0.7, metal: 0.2 });
  material.map = canvasTex(512, 128, (pen, w, h) => {
    pen.fillStyle = COLOURS.black;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = COLOURS.yellow;
    for (let x = -h; x < w + h; x += h) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + h / 2, h);
      pen.lineTo(x + h, 0);
      pen.lineTo(x + h / 2, 0);
      pen.fill();
    }
  });
  material.map.wrapS = THREE.RepeatWrapping;
  material.map.generateMipmaps = true;
  material.map.minFilter = THREE.LinearMipmapLinearFilter;
  material.map.anisotropy = 16;
  return material;
}

// The stencils sprayed on the walls, on one sheet: each [words, under, colour] in its cell of a
// grid of two by six.
export const STENCILS = [
  ['SECURE FOR BURN', 'ALL CREW TO COUCHES', COLOURS.yellow],
  ['HANDHOLD', 'ZERO G', COLOURS.orange],
  ['EMERGENCY O2', 'MASKS INSIDE', COLOURS.orange],
  ['CAUTION', 'HIGH G MANOEUVRES', COLOURS.yellow],
  ['PRESSURE BULKHEAD', 'DO NOT OBSTRUCT', '#E8ECEF'],
  ['FIRE SUPPRESSION', 'PULL TO RELEASE', '#E05A3C'],
  ['FRAME 21', 'MCRN', '#C9D0D6'],
  ['FRAME 34', 'MCRN', '#C9D0D6'],
  ['NO STOWAGE', 'KEEP CLEAR', COLOURS.yellow],
  ['DECK HATCH', 'CHECK SEAL', COLOURS.orange],
  ['LIFE SUPPORT', 'ACCESS PANEL', '#C9D0D6'],
  ['SIX HANDS ON', 'BEFORE THE JUICE', COLOURS.orange],
];
const SHEET = { cols: 2, rows: 6 };
function stencilSheet() {
  const material = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.75, metalness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  material.map = canvasTex(1024, 768, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const [cw, ch] = [w / SHEET.cols, h / SHEET.rows];
    STENCILS.forEach(([words, under, colour], k) => {
      const [x, y] = [(k % SHEET.cols) * cw, Math.floor(k / SHEET.cols) * ch];
      pen.fillStyle = colour;
      pen.fillRect(x + cw * 0.04, y + ch * 0.1, cw * 0.025, ch * 0.8);
      const font = fitFont(pen, words, cw * 0.84, Math.round(ch * 0.4), FACE, 700, 4);
      text(pen, words, x + cw * 0.1, y + ch * 0.36, { font, color: colour, base: 'middle', track: '4px' });
      text(pen, under, x + cw * 0.1, y + ch * 0.74, { font: `600 ${Math.round(ch * 0.2)}px ${FACE}`, color: colour, base: 'middle', track: '3px' });
    });
  });
  return material;
}

// Made once and shared by every file. Those that never change are joined, zone by zone, into a few
// meshes (merge, below), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn) is made by that file for itself, or taken from lamps().
// The relieved ones (lining, plating, grating, gel) carry their maps and are drawn as they are.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  const t = textures();
  shared = {
    bulkhead: std(COLOURS.bulkhead, { rough: 0.75, metal: 0.3 }),
    rib: std(COLOURS.rib, { rough: 0.7, metal: 0.45 }),
    deck: std(COLOURS.deck, { rough: 0.85, metal: 0.4 }),
    pad: std(COLOURS.pad, { rough: 0.95 }),
    canvas: std(COLOURS.canvas, { rough: 0.95 }),
    steel: std(COLOURS.steel, { rough: 0.35, metal: 0.7 }),
    trim: std(COLOURS.trim, { rough: 0.6, metal: 0.1 }),
    orange: std(COLOURS.orange, { rough: 0.6, metal: 0.1 }),
    white: std(COLOURS.white, { rough: 0.6 }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.4 }),
    black: std(COLOURS.black, { rough: 0.7, metal: 0.2 }),
    yellow: std(COLOURS.yellow, { rough: 0.6, metal: 0.2 }),
    harness: std(COLOURS.harness, { rough: 0.9 }),
    shell: std(COLOURS.shell, { rough: 0.55, metal: 0.35 }),
    lining: relieved(t.panel, '#B4C2D2', { rough: 0.72, metal: 0.25 }),
    ceiling: relieved(t.panel, '#93A2B2', { rough: 0.78, metal: 0.2 }),
    plating: relieved(t.plate, '#FFFFFF', { rough: 0.8, metal: 0.45, strength: 0.8 }),
    grate: relieved(t.grate, '#FFFFFF', { rough: 0.65, metal: 0.5, strength: 1.2 }),
    gel: relieved(t.gel, COLOURS.gel, { rough: 0.85, metal: 0, strength: 0.9 }),
    stencil: stencilSheet(),
    pressureShell: std(REBUILD_COLOURS.pressureShell, { rough: 0.76, metal: 0.33 }),
    paintedFrame: std(REBUILD_COLOURS.paintedFrame, { rough: 0.66, metal: 0.38 }),
    servicePanel: std(REBUILD_COLOURS.servicePanel, { rough: 0.8, metal: 0.28 }),
    bareMetal: std(REBUILD_COLOURS.bareMetal, { rough: 0.46, metal: 0.54 }),
    wornRed: std(REBUILD_COLOURS.wornRed, { rough: 0.76, metal: 0.24 }),
  };
  return shared;
}

// A chamfered frame in the plane of x and y, centred at the sill. Its bins can be shared by a
// run of repeated frames. The light source is a strip inset into the two vertical jambs.
export function bulkheadFrame(frame, lights, { at, width, height, corner, depth = 0.16, rim = 0.13 }) {
  const [x, y, z] = at;
  const half = width / 2;
  const sides = [[-half, 0], [-half, height - corner], [-half + corner, height],
    [half - corner, height], [half, height - corner], [half, 0]];
  for (let i = 1; i < sides.length; i += 1) {
    const [[ax, ay], [bx, by]] = sides.slice(i - 1, i + 1);
    const length = Math.hypot(bx - ax, by - ay);
    const u = [(bx - ax) / length, (by - ay) / length, 0];
    const v = [-u[1], u[0], 0];
    const middle = [x + (ax + bx) / 2, y + (ay + by) / 2, z];
    block(frame, middle, [u, v, [0, 0, 1]], [length / 2 + rim / 3, rim / 2, depth / 2]);
    if (lights && ax === bx) {
      block(lights, [middle[0], middle[1], z + depth / 2 + 0.006],
        [u, v, [0, 0, 1]], [length * 0.35, 0.014, 0.006]);
    }
  }
}

// A recessed white-lamp panel in a horizontal grating. The dots use one batch per zone.
export function deckLamps(into, { at, rows, columns, pitch = 0.075, size = 0.027 }) {
  const [x, y, z] = at;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const cx = x + (column - (columns - 1) / 2) * pitch;
      const cz = z + (row - (rows - 1) / 2) * pitch;
      const h = size / 2;
      quad(into, [[cx - h, y, cz - h], [cx - h, y, cz + h], [cx + h, y, cz + h], [cx + h, y, cz - h]], [0, 1, 0]);
    }
  }
}

// The materials that change as the ship flies, shared by every deck so one change lights them all:
// the strip lamps overhead (white, red at battle stations) and the caution stripes (a texture, so
// never joined).
let changing = null;
export function lamps() {
  if (changing) return changing;
  changing = {
    strip: basic(LAMPS.strip, { fog: false }),
    caution: stripes(),
    amber: basic(LAMPS.amber, { fog: false }),
    green: basic(LAMPS.green, { fog: false }),
    cyan: basic(LAMPS.cyan, { fog: false }),
    red: basic(LAMPS.battle, { fog: false }),
    glow: basic('#3E8C9C', { fog: false }),
  };
  return changing;
}

///////////////
// Joining
///////////////

// Those materials of a zone that never change, joined into one mesh for each kind of surface (bare
// metal, matte paint, cloth, chrome, lamps), the colour of each material carried on its triangles'
// corners, so each deck is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.4 && metal >= 0.6) [name, r, k] = ['chrome', 0.35, 0.7];
  else if (metal >= 0.4) [name, r, k] = ['metal', 0.65, 0.45];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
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
    made.name = `roci-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

///////////////
// The hull, from inside
///////////////

// The lining's octagon at room height y, `inset` hull metres in from the skin, as the room has it.
export const ringAt = (y, inset = 0.12) => octagon(wall(y, inset));

// The heights between y0 and y1 at which the lining bends, with both ends.
const bends = (y0, y1) => [y0, ...RINGS.map(([y]) => (y - ORIGIN[1]) * GROW).filter((y) => y > y0 + 0.02 && y < y1 - 0.02), y1];

// A point of the lining's wall k (numbered round the octagon from its dorsal-starboard corner: 1
// the starboard flank, 3 the keel face, 5 the port flank, 7 the dorsal face), `t` of the way along
// it at height y and `off` metres in from it toward the room; and the wall's inward way and the way
// along it.
export function onWall(k, t, y, off = 0, inset = 0.12) {
  const ring = ringAt(y, inset);
  const [a, b] = [ring[k], ring[(k + 1) % 8]];
  const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
  const n = [-along[2], 0, along[0]];
  const inward = dot(n, [-(a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2]) > 0 ? n : n.map((v) => -v);
  return { p: [a[0] + (b[0] - a[0]) * t + inward[0] * off, y, a[1] + (b[1] - a[1]) * t + inward[2] * off], n: inward, along, long: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

// The hull lining a deck from inside, from room height y0 to y1: its eight walls following the hull
// through every one of its sections between, facing in, laid with the panels a metre to a metre
// from the deck's floor at `base`. `skip` leaves out walls by their number round the octagon.
export function shell(into, y0, y1, { inset = 0.12, skip = [], base = y0 } = {}) {
  const heights = bends(y0, y1);
  for (let i = 0; i < heights.length - 1; i += 1) {
    const [a, b] = [ringAt(heights[i], inset), ringAt(heights[i + 1], inset)];
    for (let k = 0; k < 8; k += 1) {
      if (skip.includes(k)) continue;
      const j = (k + 1) % 8;
      const c = [[a[k][0], heights[i], a[k][1]], [a[j][0], heights[i], a[j][1]], [b[j][0], heights[i + 1], b[j][1]], [b[k][0], heights[i + 1], b[k][1]]];
      const mid = [(c[0][0] + c[2][0]) / 2, 0, (c[0][2] + c[2][2]) / 2];
      const [la, lb] = [Math.hypot(a[j][0] - a[k][0], a[j][1] - a[k][1]), Math.hypot(b[j][0] - b[k][0], b[j][1] - b[k][1])];
      const [va, vb] = [heights[i] - base, heights[i + 1] - base];
      quad(into, c, unit([-mid[0], 0, -mid[2]]), [[0, va], [la, va], [lb, vb], [0, vb]]);
    }
  }
}

// Ribs round the lining at height y: a flat band `deep` in from it, `wide` up the wall.
export function rib(into, y, { inset = 0.12, deep = 0.1, wide = 0.12, skip = [] } = {}) {
  const outer = ringAt(y, inset);
  const inner = ringAt(y, inset + deep / GROW);
  for (let k = 0; k < 8; k += 1) {
    if (skip.includes(k)) continue;
    const j = (k + 1) % 8;
    for (const dy of [-wide / 2, wide / 2]) quad(into, [[outer[k][0], y + dy, outer[k][1]], [outer[j][0], y + dy, outer[j][1]], [inner[j][0], y + dy, inner[j][1]], [inner[k][0], y + dy, inner[k][1]]], [0, Math.sign(dy), 0]);
    const mid = [(inner[k][0] + inner[j][0]) / 2, 0, (inner[k][1] + inner[j][1]) / 2];
    quad(into, [[inner[k][0], y - wide / 2, inner[k][1]], [inner[j][0], y - wide / 2, inner[j][1]], [inner[j][0], y + wide / 2, inner[j][1]], [inner[k][0], y + wide / 2, inner[k][1]]], unit([-mid[0], 0, -mid[2]]));
  }
}

// An upright frame standing on the lining from y0 to y1 at corner k of the octagon (or `t` of the
// way along wall k), `wide` across and `deep` in from it, following the hull as it leans in.
export function upright(into, y0, y1, k, { t = 0, wide = 0.12, deep = 0.08, inset = 0.12 } = {}) {
  const heights = bends(y0, y1);
  for (let i = 0; i < heights.length - 1; i += 1) {
    const ends = [heights[i], heights[i + 1]].map((y) => {
      const at = onWall(k, t, y, 0, inset);
      const before = onWall((k + 7) % 8, 1, y, 0, inset).along;
      const side = t === 0 ? unit([at.along[0] + before[0], 0, at.along[2] + before[2]]) : at.along;
      const inward = t === 0 ? unit([-side[2], 0, side[0]]) : at.n;
      const n = dot(inward, [-at.p[0], 0, -at.p[2]]) > 0 ? inward : inward.map((v) => -v);
      return { p: at.p, side, n };
    });
    const corner = (e, s, d) => [0, 1, 2].map((c) => e.p[c] + e.side[c] * s * wide / 2 + e.n[c] * d);
    const [a, b] = ends;
    quad(into, [corner(a, -1, deep), corner(a, 1, deep), corner(b, 1, deep), corner(b, -1, deep)], a.n);
    for (const s of [-1, 1]) quad(into, [corner(a, s, 0), corner(a, s, deep), corner(b, s, deep), corner(b, s, 0)], a.side.map((v) => v * s));
  }
}

// A deck's floor plate at height y, out to the lining, with `holes` (rect shapes of the plan) cut
// from it; and the same as a ceiling, facing down.
export function deckPlate(into, y, holes = [], up = 1) {
  plate(into, ringAt(y + 0.05 * up, 0.12), y, up, holes.map(corners));
}

// Where a line across the octagon `ring` meets its walls: along x at z (`axis` 'x'), or along z at
// x, as [from, to], or null if it misses.
function chord(ring, axis, at) {
  const hits = [];
  for (let k = 0; k < ring.length; k += 1) {
    const [a, b] = [ring[k], ring[(k + 1) % ring.length]];
    const [ca, cb, oa, ob] = axis === 'x' ? [a[1], b[1], a[0], b[0]] : [a[0], b[0], a[1], b[1]];
    if ((ca - at) * (cb - at) > 0 || ca === cb) continue;
    hits.push(oa + ((ob - oa) * (at - ca)) / (cb - ca));
  }
  return hits.length >= 2 ? [Math.min(...hits), Math.max(...hits)] : null;
}

// The coffered ceiling at height y: beams across and along the deck a little over a metre apart,
// stopping at the lining and short of `gaps` (rects [x0, x1, z0, z1] the ladder climbs through),
// each `deep` under the ceiling; and the handholds along the beams.
export function coffers(bins, y, { gaps = [], deep = 0.14, wide = 0.1, inset = 0.12, holds = true } = {}) {
  const ring = ringAt(y - deep, inset + 0.04);
  const runs = [];
  for (const z of [-1.8, -0.6, 0.6, 1.8]) runs.push(['x', z]);
  for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) runs.push(['z', x]);
  for (const [axis, at] of runs) {
    const span = chord(ring, axis, at);
    if (!span) continue;
    let pieces = [span];
    for (const [x0, x1, z0, z1] of gaps) {
      const [lo, hi, c0, c1] = axis === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
      if (at < c0 - wide || at > c1 + wide) continue;
      pieces = pieces.flatMap(([a, b]) => [[a, Math.min(b, lo - 0.05)], [Math.max(a, hi + 0.05), b]]).filter(([a, b]) => b - a > 0.2);
    }
    for (const [a, b] of pieces) {
      const mid = (a + b) / 2;
      if (axis === 'x') cube(bins.rib, b - a, deep, wide, mid, y - deep / 2, at, ['+v']);
      else cube(bins.rib, wide, deep, b - a, at, y - deep / 2, mid, ['+v']);
      if (!holds || b - a < 1.2) continue;
      const [h0, h1] = [mid - 0.25, mid + 0.25];
      const p = (s) => (axis === 'x' ? [s, y - deep, at] : [at, y - deep, s]);
      handhold(bins.orange, p(h0), p(h1), [0, -1, 0], 0.07);
    }
  }
}

// A grab handle standing off a surface: a bar from a to b held `off` out along `out` on two legs.
export function handhold(into, a, b, out, off = 0.08) {
  const lift = (p) => [p[0] + out[0] * off, p[1] + out[1] * off, p[2] + out[2] * off];
  pipe(into, [a, lift(a), lift(b), b], 0.016, 5);
}

// A stencil from the sheet (its number in STENCILS) sprayed on a surface: its middle at `at`, its
// face toward `n`, its top toward `up`, `wide` across and a quarter as high.
export function stencil(into, k, at, n, up, wide) {
  const high = wide * 0.25;
  const across = unit(cross(up, n));
  const c = (s, t) => [0, 1, 2].map((d) => at[d] + n[d] * 0.004 + across[d] * s * wide / 2 + up[d] * t * high / 2);
  const [u0, v0] = [(k % SHEET.cols) / SHEET.cols, 1 - (Math.floor(k / SHEET.cols) + 1) / SHEET.rows];
  const [du, dv] = [1 / SHEET.cols, 1 / SHEET.rows];
  quad(into, [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], n, [[u0, v0], [u0 + du, v0], [u0 + du, v0 + dv], [u0, v0 + dv]]);
}

// The lining of a deck dressed as a warship's: an upright frame at every corner of the octagon and
// half way along each of its long walls, the rails round it at the floor, the waist and under the
// ceiling, conduits on brackets round its upper wall, handholds down the chamfered corners, and
// stencils on its walls. `skip` leaves out walls (by number), `clear` the stretches of wall
// [k, t0, t1] where something else stands against it.
export function dress(bins, y0, y1, { skip = [], clear = [], stencils = [], conduits = true, inset = 0.12 } = {}) {
  const free = (k, t) => !skip.includes(k) && !clear.some(([w, a, b]) => w === k && t >= a && t <= b);
  for (let k = 0; k < 8; k += 1) {
    if (!skip.includes(k) || !skip.includes((k + 7) % 8)) upright(bins.rib, y0, y1, k, { inset });
    if (k % 2 === 1 && free(k, 0.5)) upright(bins.rib, y0 + 0.1, y1 - 0.1, k, { t: 0.5, wide: 0.09, deep: 0.06, inset });
  }
  for (const h of [y0 + 0.08, y0 + 1.5, y1 - 0.1]) rib(bins.rib, h, { skip, inset });
  if (conduits) {
    for (const [dy, r, into] of [[0.32, 0.045, bins.steel], [0.45, 0.03, bins.trim], [0.56, 0.028, bins.orange]]) {
      const h = y1 - dy;
      for (let k = 0; k < 8; k += 1) {
        if (!free(k, 0.5)) continue;
        const [a, b] = [onWall(k, 0.04, h, 0.12 + r, inset), onWall(k, 0.96, h, 0.12 + r, inset)];
        rod(into, a.p, b.p, r, 6);
      }
    }
    for (let k = 0; k < 8; k += 1) {
      if (!free(k, 0.5)) continue;
      for (const t of [0.25, 0.75]) {
        const at = onWall(k, t, y1 - 0.44, 0.08, inset);
        block(bins.rib, at.p, [at.along, [0, 1, 0], at.n], [0.03, 0.18, 0.08]);
      }
    }
  }
  for (const k of [0, 2, 4, 6]) {
    if (!free(k, 0.5)) continue;
    const [a, b] = [onWall(k, 0.5, y0 + 1.0, 0, inset), onWall(k, 0.5, y0 + 1.75, 0, inset)];
    handhold(bins.orange, a.p, b.p, a.n, 0.08);
  }
  for (const [s, k, t, h, wide] of stencils) {
    const at = onWall(k, t, y0 + h, 0.002, inset);
    const top = onWall(k, t, y0 + h + 0.1, 0.002, inset);
    stencil(bins.stencil, s, at.p, at.n, unit(sub(top.p, at.p)), wide);
  }
}

// A strip of grating let into the deck at y over the rect [x0, x1, z0, z1], in its frame.
export function grating(bins, y, [x0, x1, z0, z1]) {
  quad(bins.grate, [[x0, y + 0.006, z0], [x1, y + 0.006, z0], [x1, y + 0.006, z1], [x0, y + 0.006, z1]], [0, 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  for (const z of [z0, z1]) cube(bins.rib, x1 - x0 + 0.06, 0.016, 0.03, (x0 + x1) / 2, y + 0.008, z);
  for (const x of [x0, x1]) cube(bins.rib, 0.03, 0.016, z1 - z0, x, y + 0.008, (z0 + z1) / 2);
}

///////////////
// The keel spine
///////////////

const W = LAYOUT.well;
const LD = LAYOUT.ladder;

// The ladder up the keel face of the well from y0 to y1: two red rails and steel rungs a third of
// a metre apart, standing off the wall on brackets.
export function ladderRun(bins, y0, y1) {
  const z = LD.rungs;
  for (const dx of [-0.24, 0.24]) {
    rod(bins.trim, [LD.x + dx, y0, z + 0.02], [LD.x + dx, y1, z + 0.02], 0.025, 5);
    for (let y = y0 + 0.6; y < y1; y += 1.2) cube(bins.rib, 0.04, 0.04, 0.12, LD.x + dx, y, z - 0.04);
  }
  for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.33) rod(bins.steel, [LD.x - 0.24, y, z + 0.05], [LD.x + 0.24, y, z + 0.05], 0.018, 5);
}

// The hatch in the floor at height y over the well: its four sides through the deck slab, closing
// it round down to the ceiling of the deck under it, the striped rim on the floor round it, and a
// red guard rail along its two sides.
export function wellRim(bins, y, { rails = true, well = W } = {}) {
  const [x0, x1] = well.x;
  const [z0, z1] = well.z;
  const lo = y - 0.5;
  quad(bins.rib, [[x0, lo, z0], [x0, y, z0], [x0, y, z1], [x0, lo, z1]], [1, 0, 0]);
  quad(bins.rib, [[x1, lo, z0], [x1, y, z0], [x1, y, z1], [x1, lo, z1]], [-1, 0, 0]);
  quad(bins.rib, [[x0, lo, z1], [x1, lo, z1], [x1, y, z1], [x0, y, z1]], [0, 0, -1]);
  quad(bins.rib, [[x0, lo, z0], [x1, lo, z0], [x1, y, z0], [x0, y, z0]], [0, 0, 1]);
  const wide = 0.1;
  const strip = (a, b, c, d, long) => quad(bins.caution, [a, b, c, d], [0, 1, 0], [[0, 0], [long * 4, 0], [long * 4, 1], [0, 1]]);
  strip([x0 - wide, y + 0.004, z1], [x1 + wide, y + 0.004, z1], [x1 + wide, y + 0.004, z1 + wide], [x0 - wide, y + 0.004, z1 + wide], x1 - x0 + wide * 2);
  strip([x0 - wide, y + 0.004, z0], [x0, y + 0.004, z0], [x0, y + 0.004, z1], [x0 - wide, y + 0.004, z1], z1 - z0);
  strip([x1, y + 0.004, z0], [x1 + wide, y + 0.004, z0], [x1 + wide, y + 0.004, z1], [x1, y + 0.004, z1], z1 - z0);
  if (!rails) return;
  for (const x of [x0 - 0.05, x1 + 0.05]) {
    pipe(bins.trim, [[x, y, z0 + 0.1], [x, y + 1.0, z0 + 0.1], [x, y + 1.0, z1 - 0.15], [x, y, z1 - 0.15]], 0.025);
  }
}

// The crew lift's shaft on a deck from y to the ceiling over it: its four walls, its door frame
// on its dorsal face with the call panel beside it, and the two leaves, which the caller is handed
// to slide.
export function liftShaft(bins, parent, mats, y, high, name) {
  const [x0, x1] = LAYOUT.lift.x;
  const [z0, z1] = LAYOUT.lift.z;
  const d = LAYOUT.lift.door;
  cube(bins.bulkhead, x1 - x0, high, 0.06, (x0 + x1) / 2, y + high / 2, z1, ['-w']);
  cube(bins.bulkhead, 0.06, high, z1 - z0, x0, y + high / 2, (z0 + z1) / 2, ['+u']);
  cube(bins.bulkhead, 0.06, high, z1 - z0, x1, y + high / 2, (z0 + z1) / 2, ['-u']);
  // The door's frame, standing proud of the shaft's face.
  for (const x of [d - 0.5, d + 0.5]) cube(bins.rib, 0.08, 2.3, 0.1, x, y + 1.15, z1 + 0.05);
  cube(bins.rib, 1.08, 0.12, 0.1, d, y + 2.36, z1 + 0.05);
  cube(bins.orange, 1.0, 0.04, 0.02, d, y + 2.44, z1 + 0.1);
  cube(bins.dark, 0.12, 0.2, 0.04, d + 0.66, y + 1.25, z1 + 0.03);
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(d + side * 0.23, y + 1.12, z1 + 0.03);
    parent.add(leaf);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.22, 0.04), mats.bulkhead);
    leaf.add(face);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.05), mats.orange);
    stripe.position.y = 0.2;
    leaf.add(stripe);
    leaf.userData.rest = leaf.position.x;
    leaf.userData.side = side;
    return leaf;
  });
  hitBox(parent, name, 1.0, 2.3, 0.3, d, y + 1.15, z1 + 0.15);
  return leaves;
}

// Slide a pair of lift leaves `open` (0 shut, 1 apart).
export function part(leaves, open) {
  for (const leaf of leaves ?? []) leaf.position.x = leaf.userData.rest + leaf.userData.side * 0.44 * open;
}

///////////////
// The crash couch
///////////////

// A crash couch on its gimbal, as the show's: a short pedestal on the deck carrying a half ring, the
// gimbal yoke, on whose two pins the couch turns; the couch a dark shell holding segmented cushions
// of pale gel, its seat, its back in three and a winged headrest, and its leg rest in two; the
// five-point harness lying open on it at rest, two shoulder straps over the bolsters, the lap
// halves and the crotch strap meeting at the buckle; arm rests; the juice injector's lamp by the
// headrest; a dim lamp along the shell's edges; and, with `screens`, the two displays it carries
// on arms round the face of whoever lies in it (at `face`, over the gimbal's pins), drawn by
// `screens(arm, side)` (-1 left, 1 right) on the arm's group, facing +z.
//
// `at` is the couch's foot on the deck, `turn` its yaw (0 faces +z), `recline` how far its back
// leans. The pedestal and ring go into `bins` when given (they never move); the rest is built in
// groups. Returns the parts that move: `cradle` (turned on the gimbal about x), `straps` (each
// turned about its own hinge), `pad` (the gel, squashed in y), `juice`, `back` and `screens`.
export function crashCouch(parent, mats, { at, turn = 0, recline = 0.6, scale = 1, bins = null, screens = null, live = null, face = [0, 0.62, -0.1] } = {}) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  root.scale.setScalar(scale);
  parent.add(root);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const world = (p) => [at[0] + (p[0] * c + p[2] * s) * scale, at[1] + p[1] * scale, at[2] + (-p[0] * s + p[2] * c) * scale];
  const heapsOf = () => ({});
  const into = (heaps, name) => (heaps[name] ??= bin());
  const finish = (group, heaps) => {
    for (const [name, made] of Object.entries(heaps)) mesh(group, made, name === 'lamp' ? (live?.glow ?? basic('#3E8C9C', { fog: false })) : mats[name]);
  };

  // The pedestal and the gimbal's half ring with its pins, in the room's coordinates when it can.
  const PIVOT = 0.66;
  const R = 0.47;
  const fixed = bins ? { rib: bins.rib, steel: bins.steel, yellow: bins.yellow ?? bins.orange } : null;
  const own = heapsOf();
  const place = fixed ? world : (p) => p;
  const heap = (name) => (fixed ? fixed[name] : into(own, name));
  const cylinder = (name, r0, r1, y0, y1, sides) => {
    for (let k = 0; k < sides; k += 1) {
      const [a0, a1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      quad(heap(name), [place([Math.cos(a0) * r0, y0, Math.sin(a0) * r0]), place([Math.cos(a1) * r0, y0, Math.sin(a1) * r0]), place([Math.cos(a1) * r1, y1, Math.sin(a1) * r1]), place([Math.cos(a0) * r1, y1, Math.sin(a0) * r1])], unit(place([Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]).map((v, d) => v - place([0, 0, 0])[d])));
      quad(heap(name), [place([0, y1, 0]), place([Math.cos(a1) * r1, y1, Math.sin(a1) * r1]), place([Math.cos(a0) * r1, y1, Math.sin(a0) * r1]), place([0, y1, 0])], [0, 1, 0]);
    }
  };
  cylinder('rib', 0.32, 0.3, 0, 0.04, 10);
  cylinder('rib', 0.15, 0.11, 0.04, PIVOT - R + 0.02, 8);
  const arc = [];
  for (let k = 0; k <= 10; k += 1) {
    const a = Math.PI + (k / 10) * Math.PI;
    arc.push(place([Math.cos(a) * R, PIVOT + Math.sin(a) * R, 0]));
  }
  pipe(heap('rib'), arc, 0.04, 6);
  for (const side of [-1, 1]) {
    rod(heap('yellow'), place([side * (R - 0.05), PIVOT, 0]), place([side * (R + 0.05), PIVOT, 0]), 0.055, 8);
    rod(heap('steel'), place([side * (R - 0.09), PIVOT, 0]), place([side * (R - 0.04), PIVOT, 0]), 0.03, 6);
  }
  if (!fixed) finish(root, own);

  // The cradle turns on the gimbal's pins.
  const cradle = new THREE.Group();
  cradle.position.y = PIVOT;
  root.add(cradle);
  const seat = new THREE.Group();
  cradle.add(seat);
  const seatHeaps = heapsOf();
  cube(into(seatHeaps, 'shell'), 0.68, 0.08, 0.62, 0, -0.08, 0.1);
  for (const side of [-1, 1]) {
    cube(into(seatHeaps, 'rib'), 0.08, 0.1, 0.52, side * 0.38, 0.08, 0.1);
    cube(into(seatHeaps, 'dark'), 0.1, 0.05, 0.14, side * 0.38, 0.15, 0.36);
    cube(into(seatHeaps, 'rib'), 0.04, 0.12, 0.04, side * (R - 0.08), 0, 0);
  }
  // The harness's lap halves and crotch strap lying on the cushions, and the buckle.
  for (const side of [-1, 1]) cube(into(seatHeaps, 'harness'), 0.2, 0.012, 0.06, side * 0.16, 0.052, 0.18);
  cube(into(seatHeaps, 'harness'), 0.06, 0.012, 0.24, 0, 0.052, 0.3);
  cube(into(seatHeaps, 'steel'), 0.09, 0.02, 0.08, 0, 0.056, 0.18);
  finish(seat, seatHeaps);
  const pad = new THREE.Group();
  seat.add(pad);
  const padHeaps = heapsOf();
  for (const side of [-1, 1]) cube(into(padHeaps, 'gel'), 0.28, 0.09, 0.52, side * 0.15, 0.0, 0.12);
  finish(pad, padHeaps);

  // The back and the winged headrest lean back from the seat's rear edge.
  const back = new THREE.Group();
  back.position.set(0, -0.02, -0.16);
  back.rotation.x = -recline;
  seat.add(back);
  const backHeaps = heapsOf();
  cube(into(backHeaps, 'shell'), 0.68, 0.78, 0.08, 0, 0.39, -0.07);
  for (let i = 0; i < 3; i += 1) cube(into(backHeaps, 'gel'), 0.5, 0.21, 0.1, 0, 0.14 + i * 0.235, 0.0);
  for (const side of [-1, 1]) cube(into(backHeaps, 'gel'), 0.08, 0.66, 0.14, side * 0.3, 0.37, 0.01);
  cube(into(backHeaps, 'shell'), 0.5, 0.26, 0.07, 0, 0.88, -0.06);
  cube(into(backHeaps, 'gel'), 0.26, 0.2, 0.11, 0, 0.88, 0.01);
  for (const side of [-1, 1]) {
    const yaw = -side * 0.55;
    block(into(backHeaps, 'gel'), [side * 0.2, 0.88, 0.05], [[Math.cos(yaw), 0, -Math.sin(yaw)], [0, 1, 0], [Math.sin(yaw), 0, Math.cos(yaw)]], [0.06, 0.11, 0.06]);
    // The shell's lit edge, a thin lamp down each side of the back.
    cube(into(backHeaps, 'lamp'), 0.012, 0.62, 0.012, side * 0.345, 0.39, -0.025);
  }
  // The juice line from the injector by the headrest.
  pipe(into(backHeaps, 'harness'), [[0.33, 0.66, -0.05], [0.36, 0.44, -0.09], [0.34, 0.18, -0.1]], 0.012, 5);
  finish(back, backHeaps);
  const juice = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), basic(LAMPS.green, { fog: false }));
  juice.position.set(0.3, 0.72, 0.07);
  back.add(juice);

  // The leg rest, in two, running forward and down from the seat.
  const legs = new THREE.Group();
  legs.position.set(0, -0.02, 0.4);
  legs.rotation.x = 0.35;
  seat.add(legs);
  const legHeaps = heapsOf();
  cube(into(legHeaps, 'shell'), 0.58, 0.06, 0.6, 0, -0.06, 0.28);
  for (const z of [0.13, 0.43]) cube(into(legHeaps, 'gel'), 0.5, 0.08, 0.27, 0, 0.01, z);
  finish(legs, legHeaps);

  // The shoulder straps: each lies open over its bolster from its hinge on the back, and comes
  // across the chest to the buckle when worked.
  const straps = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.17, 0.76, 0.07);
    hinge.userData.side = side;
    back.add(hinge);
    const strap = bin();
    cube(strap, 0.065, 0.58, 0.016, 0, -0.29, 0);
    cube(strap, 0.09, 0.07, 0.024, 0, -0.56, 0.004);
    mesh(hinge, strap, mats.harness);
    hinge.rotation.z = side * 0.3;
    return hinge;
  });

  // The displays on their arms, either side of the face.
  const shown = [];
  if (screens) {
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      const spot = [side * 0.44, face[1] - 0.06, face[2] + 0.38];
      const to = [face[0] - spot[0], face[1] - spot[1], face[2] - spot[2]];
      arm.position.set(...spot);
      arm.rotation.set(-Math.atan2(to[1], Math.hypot(to[0], to[2])), Math.atan2(to[0], to[2]), 0, 'YXZ');
      cradle.add(arm);
      const frame = bin();
      cube(frame, 0.36, 0.25, 0.04, 0, 0, -0.025);
      mesh(arm, frame, mats.dark);
      const post = bin();
      rod(post, [0, -0.1, -0.05], [0, -0.4, -0.16], 0.022, 6);
      mesh(arm, post, mats.rib);
      shown.push(screens(arm, side));
    }
  }
  return { root, cradle, straps, pad, juice, back, legs, screens: shown };
}

// Swing a couch's straps across, 0 lying open to 1 buckled.
export function buckle(couch, p) {
  for (const strap of couch?.straps ?? []) strap.rotation.z = strap.userData.side * 0.3 * (1 - p) - strap.userData.side * 0.26 * p;
}

///////////////
// Displays
///////////////

// The look of the ship's screens: dark glass, thin cyan rules, white captions, amber alerts.
export function screenFrame(pen, w, h, title) {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.strokeRect(w * 0.02, h * 0.04, w * 0.96, h * 0.92);
  if (title) text(pen, title, w * 0.05, h * 0.15, { font: `600 ${Math.round(h * 0.09)}px ${FACE}`, color: SCREEN.caption, base: 'middle', track: '3px' });
}

// Level bars in a column: each a dark track with the level filled in.
export function bars(pen, x, y, w, h, levels, color) {
  levels.forEach((level, i) => {
    const top = y + i * (h / levels.length);
    pen.fillStyle = '#0F2229';
    pen.fillRect(x, top, w, (h / levels.length) * 0.55);
    pen.fillStyle = color;
    pen.fillRect(x, top, w * level, (h / levels.length) * 0.55);
  });
}

// A stencilled placard: a word in large letters over a smaller line and a red stripe.
export function placard(pen, w, h, words, under) {
  pen.fillStyle = '#12171C';
  pen.fillRect(0, 0, w, h);
  const font = fitFont(pen, words, w * 0.86, Math.round(h * 0.42), FACE, 700, 4);
  text(pen, words, w * 0.07, h * 0.34, { font, color: '#E8ECEF', base: 'middle', track: '4px' });
  if (under) text(pen, under, w * 0.07, h * 0.72, { font: `600 ${Math.round(h * 0.17)}px ${FACE}`, color: '#9FB3BF', base: 'middle', track: '3px' });
  pen.fillStyle = COLOURS.orange;
  pen.fillRect(w * 0.07, h * 0.88, w * 0.86, h * 0.04);
}

// A locker door with a vac suit seen through its window, and the name over the suit's owner.
export function suitLocker(pen, w, h, name) {
  pen.fillStyle = '#39434C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1B2127';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.04, h * 0.02, w * 0.92, h * 0.96);
  pen.fillStyle = '#0D1318';
  pen.fillRect(w * 0.16, h * 0.08, w * 0.68, h * 0.62);
  pen.fillStyle = '#C9CFC9';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.2, w * 0.17, 0, TAU);
  pen.fill();
  pen.fillStyle = '#2C3A44';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.2, w * 0.11, 0, TAU);
  pen.fill();
  pen.fillStyle = '#B9BFB8';
  pen.fillRect(w * 0.3, h * 0.29, w * 0.4, h * 0.3);
  pen.fillStyle = COLOURS.trim;
  pen.fillRect(w * 0.3, h * 0.36, w * 0.4, h * 0.03);
  const font = fitFont(pen, name, w * 0.8, Math.round(w * 0.14), FACE, 700, 3);
  text(pen, name, w * 0.5, h * 0.8, { font, color: '#E8ECEF', align: 'center', base: 'middle', track: '3px' });
  pen.fillStyle = LAMPS.green;
  pen.fillRect(w * 0.78, h * 0.88, w * 0.08, h * 0.02);
}

// A cabin door with its nameplate.
export function cabinDoor(pen, w, h, name) {
  pen.fillStyle = '#56636F';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#2A323A';
  pen.lineWidth = w * 0.04;
  pen.strokeRect(w * 0.06, h * 0.03, w * 0.88, h * 0.94);
  pen.fillStyle = COLOURS.orange;
  pen.fillRect(w * 0.06, h * 0.46, w * 0.88, h * 0.015);
  pen.fillStyle = '#12171C';
  pen.fillRect(w * 0.16, h * 0.2, w * 0.68, h * 0.08);
  const font = fitFont(pen, name, w * 0.62, Math.round(h * 0.045), FACE, 700, 3);
  text(pen, name, w * 0.5, h * 0.24, { font, color: '#E8ECEF', align: 'center', base: 'middle', track: '3px' });
  pen.fillStyle = LAMPS.cyan;
  pen.fillRect(w * 0.78, h * 0.5, w * 0.06, h * 0.05);
}
