// What every file of the Twinhull shares: its paint outside and its materials inside (light panels
// with rows of blue hook-and-loop squares and fasteners, tread on the floors, kick plates, blue seat
// covers, yellow grab handles, red ducting, grey switch panels, as the shuttle middeck and flight deck
// frames show them), the heaps many small parts are gathered into so each room draws in a few calls,
// and the makers for what recurs: lofts for the hulls and the pod, strip lamps, rails, the airstair
// that the hull and the bay both build, and how a display ranks the sessions of a space. Also the
// stand-ins a file builds until it builds its own areas.
//
// Everything is in the ship's coordinates (plan.js), which are the room's.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { STAIR, THETA, STEP, MAIN, POD, swingOf, runOf, railsOf } from './plan.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (p) => p * p * (3 - 2 * p);
export const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)));

///////////////
// Colours
///////////////

// The paint outside: light upper works over a dark boot band and belly, the teal stripe as a pair of
// pin-stripes, a dark anti-glare panel ahead of the canopy, teal fin tips (orbiter frames 14 to 16,
// Proteus 06 and 07, the catamarans' grey 01 to 04).
export const ACCENT = '#2FB8A0';
export const PAINT = { hull: '#D3D6D1', plate: '#A8ACA7', dark: '#2C3136', rough: 0.55, metal: 0.12 };

export const COLOURS = {
  hull: PAINT.hull,
  plate: PAINT.plate,
  boot: '#2C3136',        // the boot band and the belly
  stripe: ACCENT,
  stripeDark: '#17504A',  // the second, thinner pin-stripe
  glare: '#1A1D20',       // the anti-glare panel
  ink: '#1C1F22',         // lettering
  placard: '#E8C21E',     // the rescue placard's yellow
  panel: '#E2E4E0',       // the light wall panels inside
  velcro: '#3F6FA8',      // their blue squares
  frame: '#C9CCC7',       // ring frames, trims
  floor: '#7E7D76',       // the tread underfoot
  carpet: '#2F4466',      // the cabin's and the pod's blue carpet
  seat: '#2B4A7A',        // seat covers
  kick: '#575B60',        // kick plates
  grab: '#E8B923',        // grab handles
  duct: '#B8452E',        // ducting
  switch: '#6B7177',      // switch panels and consoles
  console: '#4A5056',
  locker: '#D9DBD5',
  beige: '#B8A98A',       // the cabin's floor
};

// The lamps of the inside, and their light.
export const LAMPS = {
  bay: '#E6EEFF',         // the bay's cool strip lamps
  stair: '#FFC877',       // warm, down the stair and up the hatch
  cabin: '#FFE9C8',       // the cabin's ceiling lamps
  middeck: '#EAF2FF',
  dome: '#F2F4FF',        // the aft station's dome lamp
  instrument: '#9FD8FF',  // the glow off the pod's displays
  burn: '#FFE6B8',        // what the drive's burn washes the pod with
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

// A heap of triangles for one material, made into one mesh at the end.
export function bin() {
  return { position: [], normal: [], uv: [] };
}

// One flat piece through four corners, turned to face `facing`; normals per corner if given.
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
  for (const [name, facing, corners] of faces) if (!skip.includes(name)) quad(into, corners, facing);
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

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
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A rod along a run of points.
export function pipe(into, points, radius, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides);
}

// A flat round face of `sides` sides about `c`, facing `n`: a port, a lamp's lens, a lightening hole.
export function disc(into, c, n, r, sides = 10) {
  const normal = unit(n);
  const side = unit(Math.abs(normal[1]) > 0.9 ? cross(normal, [1, 0, 0]) : cross(normal, [0, 1, 0]));
  const up = cross(normal, side);
  const at = (i) => {
    const t = (i / sides) * TAU;
    return [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  };
  for (let i = 0; i < sides; i += 2) quad(into, [c, at(i), at(i + 1), at(i + 2)], normal);
}

// A skin through rings of points, each ring the same count, ring to ring: a hull, a pod, a nacelle.
// `closed` joins each ring's last point to its first.
export function loft(into, rings, closed = false, facing = null) {
  for (let r = 0; r < rings.length - 1; r += 1) {
    const [a, b] = [rings[r], rings[r + 1]];
    const n = closed ? a.length : a.length - 1;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % a.length;
      const corners = [a[i], a[j], b[j], b[i]];
      if (Math.hypot(...sub(corners[0], corners[1])) + Math.hypot(...sub(corners[3], corners[2])) < 1e-6) continue;
      const mid = [0, 1, 2].map((d) => (a[i][d] + a[j][d] + b[i][d] + b[j][d]) / 4);
      quad(into, corners, facing ? facing(mid) : unit(cross(sub(b[i], a[i]), sub(a[j], a[i]))));
    }
  }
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

// The points [x, z] of a floor shape of the plan, as a polygon: a rect, a poly or a circle.
export function outline(shape, steps = 24) {
  const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
  const [cx, cz] = shape.at ?? [0, 0];
  if (kind === 'poly') return shape.points;
  if (kind === 'circle') return Array.from({ length: steps }, (_, i) => [cx + shape.r * Math.sin((TAU * i) / steps), cz + shape.r * Math.cos((TAU * i) / steps)]);
  const [hx, hz] = shape.half;
  const turn = shape.turn ?? 0;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [cx + u * c + v * s, cz - u * s + v * c]);
}

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate has
// its flat faces mapped in metres, so a panel texture keeps one scale on every part.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    const uvs = into.uv;
    for (let i = 0; i < into.position.length / 3; i += 1) {
      const j = i * 3;
      const [nx, ny, nz] = into.normal.slice(j, j + 3).map(Math.abs);
      const flat = ny > Math.max(nx, nz);
      uvs[i * 2] = into.position[j + (nx > nz && !flat ? 2 : 0)];
      uvs[i * 2 + 1] = into.position[j + (flat ? 2 : 1)];
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `twinhull-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `twinhull-${prefix}-${name}`);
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

// The meshes of a zone that never move, joined into one mesh for each kind of surface, the colour of
// each material carried on its triangles' corners, so a room draws in a few calls. Only plain heaps
// sitting straight in the zone in one of `statics` are joined; anything a file moves or changes (a
// lamp that blinks, a screen redrawn, a lever) it makes in a material of its own or in a group.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.35];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.75, 0.05];
  const key = `${name}|${material.flatShading}|${material.side}`;
  return { key, make: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }) };
}
export function join(zone, statics) {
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
    made.name = `twinhull-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

///////////////
// Painters
///////////////

// A material drawn on a canvas and repeated; `metre` maps it in metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.1, flat: false });
  material.map = map;
  if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  if (o.metre) material.userData.metrePlate = true;
  return material;
}

// One metre of the light wall panel: its seams, a fastener at each corner of a panel, and a row or
// two of blue hook-and-loop squares (frames 22, 24, 37).
export function velcroPanel(pen, w, h) {
  pen.fillStyle = COLOURS.panel;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40, 44, 48, 0.35)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  pen.fillRect(0, h / 2, w, 1);
  pen.fillStyle = '#9AA0A4';
  for (const [x, y] of [[8, 8], [w - 8, 8], [8, h / 2 + 8], [w - 8, h / 2 + 8]]) {
    pen.beginPath();
    pen.arc(x, y, 2.6, 0, TAU);
    pen.fill();
  }
  pen.fillStyle = COLOURS.velcro;
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.12 + i * 0.22), h * 0.2, w * 0.08, w * 0.08);
  for (let i = 0; i < 3; i += 1) pen.fillRect(w * (0.23 + i * 0.22), h * 0.7, w * 0.08, w * 0.08);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = 'rgba(60, 58, 50, 0.08)';
    pen.fillRect(w * hash(i + 17), h * hash(i + 91), 2 + 10 * hash(i + 5), 1.2);
  }
}

// One metre of floor tread: a raised square pattern on grey, worn paler where the feet go.
export function treadPlate(pen, w, h) {
  pen.fillStyle = COLOURS.floor;
  pen.fillRect(0, 0, w, h);
  const n = 10;
  pen.fillStyle = '#93928A';
  for (let i = 0; i < n; i += 1) for (let k = 0; k < n; k += 1) pen.fillRect((i + 0.2) * (w / n), (k + 0.2) * (h / n), (w / n) * 0.6, (h / n) * 0.6);
  pen.fillStyle = 'rgba(30, 30, 28, 0.4)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = 'rgba(25, 24, 20, 0.12)';
    pen.fillRect(w * hash(i + 211), h * hash(i + 307), 2 + 14 * hash(i + 13), 1.5);
  }
}

// The black-and-yellow of a hazard edge.
export function hazardStripes(pen, w, h) {
  pen.fillStyle = '#26241F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.placard;
  for (let x = -h; x < w + h; x += h * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + h * 1.8, 0);
    pen.lineTo(x + h * 0.8, h);
    pen.fill();
  }
}

///////////////
// The inside's materials
///////////////

// Made once and shared by every file. Those that never change are joined zone by zone (join above),
// so a file builds in them freely; one that a file changes as it runs is made by that file.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    panel: painted(velcroPanel, [128, 128], { rough: 0.6, metal: 0.05, metre: true }),
    plain: std(COLOURS.panel, { rough: 0.6, metal: 0.05 }),
    frame: std(COLOURS.frame, { rough: 0.5, metal: 0.2 }),
    tread: painted(treadPlate, [128, 128], { rough: 0.8, metal: 0.25, bump: 0.006, metre: true }),
    floor: std(COLOURS.floor, { rough: 0.8, metal: 0.2 }),
    carpet: std(COLOURS.carpet, { rough: 0.95, metal: 0 }),
    beige: std(COLOURS.beige, { rough: 0.9, metal: 0 }),
    kick: std(COLOURS.kick, { rough: 0.55, metal: 0.4 }),
    seat: std(COLOURS.seat, { rough: 0.92, metal: 0 }),
    grab: std(COLOURS.grab, { rough: 0.45, metal: 0.2, flat: false }),
    duct: std(COLOURS.duct, { rough: 0.7, metal: 0.05, flat: false }),
    switch: std(COLOURS.switch, { rough: 0.55, metal: 0.35 }),
    console: std(COLOURS.console, { rough: 0.6, metal: 0.3 }),
    locker: std(COLOURS.locker, { rough: 0.55, metal: 0.1 }),
    dark: std('#24272B', { rough: 0.6, metal: 0.3 }),
    steel: std('#8C9196', { rough: 0.4, metal: 0.6, flat: false }),
    hazard: painted(hazardStripes, [256, 32], { rough: 0.8, metal: 0.2 }),
    bulb: basic('#FFF4DE'),
    lens: basic('#EAF2FF'),
  };
  return shared;
}

///////////////
// Lamps
///////////////

// A strip lamp along the ceiling from a to b, its tube glowing and a point light at its middle.
// Returns the light.
export function strip(parent, into, a, b, colour, { power = 4.2, reach = 9, decay = 1.4 } = {}) {
  const mid = [0, 1, 2].map((d) => (a[d] + b[d]) / 2);
  block(into, [mid[0], mid[1], mid[2]], [unit(sub(b, a)), [0, 1, 0], unit(cross(sub(b, a), [0, 1, 0]))], [Math.hypot(...sub(b, a)) / 2, 0.02, 0.05]);
  const light = new THREE.PointLight(colour, power, reach, decay);
  light.position.set(mid[0], mid[1] - 0.15, mid[2]);
  parent.add(light);
  return light;
}

// A room's faint fill, so its far corners are not black: off until an idle finds the owner in its
// zone (gate), so it never lights the rooms seen through a doorway.
export function fill(zone, power, sky = '#DDE4EC', ground = '#3A3C40') {
  const light = new THREE.HemisphereLight(sky, ground, power);
  light.visible = false;
  zone.add(light);
  return light;
}

// Every fill of `fills` ({ zone: light }) on only while the owner stands in its zone.
export function gate(fills, drive = {}) {
  for (const [zone, light] of Object.entries(fills ?? {})) light.visible = drive.zone === zone;
}

// A rail along a run of points at floor height y: a top rail `high` up, a mid rail, and posts at every
// point and between, about `every` metres apart.
export function rail(into, points, y, { high = 1.0, every = 1.1, radius = 0.022, mid = true } = {}) {
  pipe(into, points.map(([x, z]) => [x, y + high, z]), radius);
  if (mid) pipe(into, points.map(([x, z]) => [x, y + high * 0.5, z]), radius * 0.8);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
    for (let k = i ? 1 : 0; k <= n; k += 1) {
      const x = a[0] + ((b[0] - a[0]) * k) / n;
      const z = a[1] + ((b[1] - a[1]) * k) / n;
      rod(into, [x, y, z], [x, y + high, z], radius * 1.2, 5);
    }
  }
}

///////////////
// The airstair
///////////////

// The airstair, as the hull carries it and as the bay shows it above the doorway: the same stair in
// both, so the two meet at the sill. Built in its deployed pose about its hinge and turned up into the
// well by lowerStair. The door (`upper`) carries treads 1 to STAIR.upper with closed risers, a yellow
// nosing on each, side skirts with lightening holes (frame 21), a handrail each side and lamps along
// the skirts' tops; the lower flight (`lower`) carries the rest, down to the foot plate that rests on
// the deck, and runs out of the door along the slope. `m` gives { tread, riser, skirt, rail, nosing,
// hole, lamp, under }. Returns { upper, lower, rails }, for lowerStair.
const ALONG = [0, -Math.sin(THETA), Math.cos(THETA)];                    // down the slope, deployed, from the hinge
const NORMAL = [0, Math.cos(THETA), Math.sin(THETA)];                     // up off the slope
const AXIS = new THREE.Vector3(...ALONG);                                  // the rails fold about it, inward over the treads
function flight(group, m, from, to, name) {
  const bins = { tread: bin(), riser: bin(), skirt: bin(), rail: bin(), nosing: bin(), hole: bin(), lamp: bin(), under: bin() };
  const { rise, going, half, skirt } = STAIR;
  for (let k = from; k <= to; k += 1) {
    const y = -k * rise;
    cube(bins.tread, 2 * half, 0.05, going + 0.03, 0, y - 0.025, (k - 0.5) * going - 0.015);
    cube(bins.riser, 2 * half, rise, 0.02, 0, y + rise / 2, (k - 1) * going - 0.01);
    cube(bins.nosing, 2 * half, 0.012, 0.05, 0, y + 0.006, k * going - 0.025);
  }
  // The skirts, the underside and the lamps along the skirts, from the line through the first tread's
  // back edge to the last one's front edge.
  const a = (from - 1) * STEP;
  const b = to * STEP;
  const at = (s, d, off) => [s, ALONG[1] * d + NORMAL[1] * off, ALONG[2] * d + NORMAL[2] * off];
  const len = b - a;
  const middle = (a + b) / 2;
  for (const side of [-1, 1]) {
    const s = side * skirt;
    block(bins.skirt, at(s, middle, -0.12), [[1, 0, 0], NORMAL, ALONG], [0.03, 0.2, len / 2]);
    for (let d = a + 0.35; d < b - 0.2; d += 0.6) disc(bins.hole, at(s + side * 0.032, d, -0.13), [side, 0, 0], 0.08, 10);
    block(bins.lamp, at(s, middle, 0.085), [[1, 0, 0], NORMAL, ALONG], [0.018, 0.008, len / 2 - 0.05]);
  }
  block(bins.under, at(0, middle, -0.3), [[1, 0, 0], NORMAL, ALONG], [skirt, 0.02, len / 2]);
  meshes(group, bins, m, `${name}`);
  // The handrails: posts up off each skirt and a rail along their tops, each side in a group of its
  // own that folds flat over the treads as the stair stows.
  const rails = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    const base = at(side * skirt, a, 0.08);
    hinge.position.set(...base);
    hinge.userData.side = side;
    group.add(hinge);
    const into = bin();
    const posts = [a + 0.15, (a + b) / 2, b - 0.15];
    const point = (d, up) => sub(at(side * skirt, d, 0.08 + up), base);  // posts stand square to the slope, so they fold flat
    for (const d of posts) rod(into, point(d, 0), point(d, 0.75), 0.022, 6);
    pipe(into, [point(posts[0], 0.75), point(posts[2], 0.75)], 0.025, 6);
    pipe(into, [point(posts[0], 0.38), point(posts[2], 0.38)], 0.018, 6);
    mesh(hinge, into, m.rail, `twinhull-${name}-rail`);
    rails.push(hinge);
  }
  return rails;
}
export function airstair(parent, m, name = 'stair') {
  const upper = new THREE.Group();
  upper.position.set(...STAIR.hinge);
  upper.name = `twinhull-${name}`;
  parent.add(upper);
  const lower = new THREE.Group();
  upper.add(lower);
  const rails = [...flight(upper, m, 1, STAIR.upper, `${name}-upper`), ...flight(lower, m, STAIR.upper + 1, STAIR.steps, `${name}-lower`)];
  const made = { upper, lower, rails };
  lowerStair(made, 0);
  return made;
}

// The airstair `ajar` of the way down: the door swings down from the well, then the lower flight runs
// out of it along the slope to the deck, and the rails stand up as it comes to rest.
export function lowerStair(made, ajar) {
  if (!made?.upper) return;
  made.upper.rotation.x = swingOf(ajar) - THETA;
  const back = STAIR.lower * STEP - runOf(ajar);
  made.lower.position.set(0, -ALONG[1] * back, -ALONG[2] * back);
  const up = railsOf(ajar);
  for (const rail of made.rails) rail.quaternion.setFromAxisAngle(AXIS, rail.userData.side * (1 - up) * (Math.PI / 2 - 0.08));
}

///////////////
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const EMPTY = ['No space yet:', 'press Shift N'];
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);
// Whether a red tell-tale is lit at time t: off while nothing waits, blinking about twice a second
// while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;

///////////////
// Until a part is built
///////////////

// A plain stand-in for the areas of one file, so the ship can be walked before that file builds them:
// each floor of the plan as a plate (a stair as its treads), plain walls round it, each block as a
// crate, and the area's lamps. Its materials are its own, kept out of the joining. A file calls this
// until it builds its own areas.
let standIns = null;
export function blockout({ zones }, areas, prefix) {
  standIns ??= {
    deck: std('#8A8C86', { rough: 0.85 }),
    wall: std('#C9CCC6', { rough: 0.8, side: THREE.DoubleSide }),
    crate: std('#5A6E86', { rough: 0.8 }),
    bulb: basic('#FFF4DE'),
  };
  for (const area of areas) {
    const zone = zones[area.zone ?? area.id];
    const bins = { deck: bin(), wall: bin(), crate: bin(), bulb: bin() };
    let low = Infinity;
    const xs = [];
    const zs = [];
    for (const shape of area.shapes) {
      const points = outline(shape);
      xs.push(...points.map(([x]) => x));
      zs.push(...points.map(([, z]) => z));
      if (shape.floor) {
        const [x0, x1] = [Math.min(...points.map(([x]) => x)), Math.max(...points.map(([x]) => x))];
        const [z0, z1] = [Math.min(...points.map(([, z]) => z)), Math.max(...points.map(([, z]) => z))];
        for (let z = z0; z < z1; z += 0.13) {
          const y = shape.floor((x0 + x1) / 2, z + 0.065);
          low = Math.min(low, y);
          cube(bins.deck, x1 - x0, 0.03, 0.13, (x0 + x1) / 2, y - 0.015, z + 0.065);
        }
        continue;
      }
      const y = shape.y ?? 0;
      low = Math.min(low, y);
      plate(bins.deck, points, y, 1, (shape.holes ?? []).map((hole) => outline(hole)));
    }
    for (const b of area.blocks ?? []) {
      if (b.r !== undefined) cube(bins.crate, b.r * 1.4, 0.9, b.r * 1.4, b.at[0], low + 0.45, b.at[1]);
      else cube(bins.crate, b.half[0] * 2, 0.9, b.half[1] * 2, b.at[0], low + 0.45, b.at[1]);
    }
    const [x0, x1, z0, z1] = [Math.min(...xs) - 0.25, Math.max(...xs) + 0.25, Math.min(...zs) - 0.25, Math.max(...zs) + 0.25];
    const h = low >= POD - 0.01 ? 1.85 : 2.2;
    cube(bins.wall, x1 - x0, 0.04, z1 - z0, (x0 + x1) / 2, low + h, (z0 + z1) / 2, ['+v']);
    const [sx, sy, sz] = area.spawn.at;
    for (let i = 0; i < area.lights; i += 1) {
      const at = [sx + (i % 2 ? 0.8 : -0.8) * Math.min(1, i), sy + h - 0.1, sz - i * 1.2];
      cube(bins.bulb, 0.6, 0.04, 0.1, ...at);
      const light = new THREE.PointLight(LAMPS.bay, 4.2, 10, 1.4);
      light.position.set(at[0], at[1] - 0.2, at[2]);
      zone.add(light);
    }
    meshes(zone, bins, standIns, `${prefix}-${area.id}-blockout`);
  }
}

// A plain box standing in for a fitting a control works, named for the control's part, until the
// file that owns it builds the real one.
export function standIn(parent, name, w, h, d, x, y, z, colour = '#6E8296') {
  const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(colour, { rough: 0.7 }));
  made.position.set(x, y, z);
  made.name = name;
  parent.add(made);
  return made;
}

export { MAIN, POD };
