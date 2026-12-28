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
import { palette, relief, wear } from '../../../storyboard/shipkit.js';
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

// How far a box's edges are eased: under half its thinnest half side, 16 mm at most. None under 2 mm,
// where nobody would see it, and none on a slab as big as a wall, which meets others edge to edge.
function easing(half) {
  const [thin, middle] = [...half].sort((a, b) => a - b);
  const r = Math.min(thin * 0.45, 0.016);
  return r < 0.002 || middle > 0.7 ? 0 : r;
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges and corners are eased: a narrow face along each, its
// normals running from one side's to the next, so a lamp rolls round it. The edges of a face left off
// stay square, so the box still meets what it was cut to stand against.
export function block(into, c, axes, half, skip = []) {
  const dirs = axes.map(unit);
  const r = easing(half);
  const gone = (a, s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[a]}`);
  const inset = (a, s) => s * (half[a] - (gone(a, s) ? 0 : r));
  const facing = (a, s) => dirs[a].map((x) => x * s);
  // The corner of the face across axis `a` nearest the box's own corner `s` (three signs).
  const corner = (a, s) => {
    const k = [0, 1, 2].map((b) => (b === a ? s[a] * half[a] : inset(b, s[b])));
    return [0, 1, 2].map((d) => c[d] + k[0] * dirs[0][d] + k[1] * dirs[1][d] + k[2] * dirs[2][d]);
  };
  for (let a = 0; a < 3; a += 1) {
    const [b, e] = [(a + 1) % 3, (a + 2) % 3];
    const signs = (sa, sb, se) => {
      const s = [];
      [s[a], s[b], s[e]] = [sa, sb, se];
      return s;
    };
    for (const sa of [-1, 1]) {
      if (gone(a, sa)) continue;
      const n = facing(a, sa);
      quad(into, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((s) => corner(a, signs(sa, ...s))), n);
      if (!r) continue;
      for (const sb of [-1, 1]) {
        if (gone(b, sb)) continue;
        const m = facing(b, sb);
        const [low, high] = [signs(sa, sb, -1), signs(sa, sb, 1)];
        quad(into, [corner(a, low), corner(a, high), corner(b, high), corner(b, low)], n.map((x, d) => x + m[d]), undefined, [n, n, m, m]);
      }
    }
  }
  if (!r) return;
  const hand = dot(cross(dirs[0], dirs[1]), dirs[2]);
  for (let i = 0; i < 8; i += 1) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    if (s.some((sign, a) => gone(a, sign))) continue;
    for (const a of s[0] * s[1] * s[2] * hand > 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...corner(a, s));
      into.normal.push(...facing(a, s[a]));
      into.uv.push(0.5, 0.5);
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// The faces a round part of this radius needs to read round, or the `least` it was asked for.
const sidesFor = (radius, least) => Math.max(least, radius >= 0.1 ? 24 : radius >= 0.045 ? 18 : radius >= 0.018 ? 12 : radius >= 0.009 ? 10 : 6);

// A skin round a run of rings, each { at, along, side }: its middle, the way the tube runs there and a
// direction across it.
function tube(into, rings, radius, sides) {
  const round = rings.map(({ at, along, side }) => {
    const up = cross(side, along);
    return Array.from({ length: sides + 1 }, (_, i) => {
      const t = ((i % sides) / sides) * TAU;
      const n = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
      return { n, p: [0, 1, 2].map((d) => at[d] + n[d] * radius) };
    });
  });
  for (let r = 0; r < round.length - 1; r += 1) {
    for (let k = 0; k < sides; k += 1) {
      const four = [round[r][k], round[r + 1][k], round[r + 1][k + 1], round[r][k + 1]];
      quad(into, four.map(({ p }) => p), four[0].n.map((x, d) => x + four[2].n[d]), undefined, four.map(({ n }) => n));
    }
  }
}
const across = (axis) => unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));

// A round rod from a to b, of `least` faces or as many more as its thickness needs: a pipe, a rail, a rung.
export function rod(into, a, b, radius, least = 6) {
  const along = unit(sub(b, a));
  const side = across(along);
  tube(into, [{ at: a, along, side }, { at: b, along, side }], radius, sidesFor(radius, least));
}

// A rod along a run of points, bent round at each and not cut: the bend keeps within the tube's own
// thickness of the point it turns at.
export function pipe(into, points, radius, least = 6) {
  const run = points.filter((p, i) => !i || Math.hypot(...sub(p, points[i - 1])) > 1e-6);
  if (run.length < 2) return;
  const legs = run.slice(1).map((p, i) => ({ along: unit(sub(p, run[i])), long: Math.hypot(...sub(p, run[i])) }));
  const rings = [{ at: run[0], along: legs[0].along }];
  for (let i = 1; i < run.length - 1; i += 1) {
    const [u, v] = [legs[i - 1].along, legs[i].along];
    const turn = Math.acos(clamp(dot(u, v), -1, 1));
    if (turn < 0.02) continue;
    // The bend as an arc between the two legs, `back` metres either side of the point.
    const back = Math.min(1.6 * radius * Math.tan(Math.min(turn, 2.4) / 2), 0.45 * legs[i - 1].long, 0.45 * legs[i].long);
    const steps = Math.max(1, Math.ceil(turn / 0.5));
    const from = run[i].map((x, d) => x - u[d] * back);
    const to = run[i].map((x, d) => x + v[d] * back);
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      const at = from.map((x, d) => (1 - t) ** 2 * x + 2 * t * (1 - t) * run[i][d] + t * t * to[d]);
      const way = u.map((x, d) => (1 - t) * x + t * v[d]);
      rings.push({ at, along: Math.hypot(...way) > 0.05 ? unit(way) : u });
    }
  }
  rings.push({ at: run[run.length - 1], along: legs[legs.length - 1].along });
  // Each ring's side is the last one's, turned no more than the tube turns, so the skin does not twist.
  rings.forEach((ring, i) => {
    const last = i ? rings[i - 1].side : across(ring.along);
    const off = dot(last, ring.along);
    const flat = last.map((x, d) => x - off * ring.along[d]);
    ring.side = Math.hypot(...flat) > 1e-3 ? unit(flat) : across(ring.along);
  });
  tube(into, rings, radius, sidesFor(radius, least));
}

// A flat round face of at least `least` sides about `c`, facing `n`: a port, a lamp's lens, a lightening hole.
export function disc(into, c, n, r, least = 10) {
  const sides = r < 0.018 ? least : sidesFor(r, least);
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
// its faces mapped in metres, so a panel texture keeps one scale on every part. Inside the ship its
// material is given the grain of what it is made of (grained); the hull's skins keep their paint.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    // Each triangle by the way it lies, not by its corners' normals, which an eased edge turns.
    const { uv: uvs, position: at } = into;
    for (let i = 0; i < at.length; i += 9) {
      const [p, q, o] = [0, 3, 6].map((from) => at.slice(i + from, i + from + 3));
      const [nx, ny, nz] = cross(sub(q, p), sub(o, p)).map(Math.abs);
      const flat = ny > Math.max(nx, nz);
      for (let j = i; j < i + 9; j += 3) {
        uvs[(j / 3) * 2] = at[j + (nx > nz && !flat ? 2 : 0)];
        uvs[(j / 3) * 2 + 1] = at[j + (flat ? 2 : 1)];
      }
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  if (aboard(parent)) grained(material);
  return made;
}

// Whether a group is in one of the rooms, and not on the hull.
function aboard(group) {
  for (let at = group; at; at = at.parent) if (at.userData.zone) return true;
  return false;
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
// each material carried on its triangles' corners and its grain worn by the whole, so a room draws in a few calls. Only plain heaps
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
  const grain = material.userData.grain ?? 'enamel';
  const key = `${name}|${grain}|${material.side}`;
  return { key, make: () => worn(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, side: material.side }), grain) };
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

// How far the same metre of panel stands out, light for proud and dark for sunk: the seams cut in, the
// fasteners' heads and the squares standing off it.
function velcroRelief(pen, w, h) {
  pen.fillStyle = '#808080';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5A5A5A';
  pen.fillRect(0, 0, w, 1.6);
  pen.fillRect(0, 0, 1.6, h);
  pen.fillRect(0, h / 2, w, 1.2);
  for (const [x, y] of [[8, 8], [w - 8, 8], [8, h / 2 + 8], [w - 8, h / 2 + 8]]) {
    pen.fillStyle = '#B0B0B0';
    pen.beginPath();
    pen.arc(x, y, 2.6, 0, TAU);
    pen.fill();
    pen.fillStyle = '#6A6A6A';
    pen.fillRect(x - 1.7, y - 0.35, 3.4, 0.7);
  }
  const square = (x, y) => {
    pen.fillStyle = '#A0A0A0';
    pen.fillRect(x, y, w * 0.08, w * 0.08);
    for (let i = 0; i < 90; i += 1) {
      pen.fillStyle = i % 2 ? '#B4B4B4' : '#8C8C8C';
      pen.fillRect(x + w * 0.075 * hash(i + x), y + w * 0.075 * hash(i * 3 + y), 0.5, 0.5);
    }
  };
  for (let i = 0; i < 4; i += 1) square(w * (0.12 + i * 0.22), h * 0.2);
  for (let i = 0; i < 3; i += 1) square(w * (0.23 + i * 0.22), h * 0.7);
}

// A painter's metre drawn `times` as fine, so its edges stay sharp with the eye close to it.
const finer = (draw, times) => (pen, w, h) => {
  pen.save();
  pen.scale(times, times);
  draw(pen, w / times, h / times);
  pen.restore();
};

// A painted material's relief, from a drawing of its heights that tiles as its picture does.
function raised(material, draw, size, strength) {
  const normals = relief(canvasTex(size[0], size[1], draw).image, { strength, wrap: true });
  if (!normals) return material;
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  material.normalMap = normals;
  return material;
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

// The dim light between the lamps on what is worn: off the pale panels above, a little off the deck.
palette('twinhull', {
  sky: new THREE.Color('#DCE4EE').multiplyScalar(0.1),
  ground: new THREE.Color('#6A6C70').multiplyScalar(0.08),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain of what the inside is made of (storyboard/wear), laid over the colour each
// material has. A shuttle kept clean and flown often: enamel scuffed where hands go, bright metal
// brushed, cloth woven, and only a little grime.
const WORN = { ship: 'twinhull', room: 'room', ahead: 0, scale: 1.1, grime: 0.22, chips: 0, relief: 0.12, spread: 0.2, dirt: '#3A3A36', bare: '#9A9EA2' };
const GRAIN = {
  enamel: { set: 'plastic', setScale: 0.5, setStrength: [1, 2.6, 1.3], chips: 0.002, relief: 0.2, mirror: 0.12 },
  lining: { set: 'plastic', setScale: 0.7, setStrength: [0.8, 1.6, 1.1], relief: 0.15 },
  sheet: { set: 'plastic', setScale: 0.5, setStrength: [0.5, 1.2, 0.9], grime: 0.12 },
  metal: { set: 'metal', setScale: 0.4, setStrength: [1.2, 1.6, 1], mirror: 0.5 },
  tread: { set: 'grit', setScale: 0.6, setStrength: [0.6, 1, 0.8], grime: 0.35, chips: 0.006 },
  floor: { set: 'rubber', setScale: 0.8, setStrength: [0.4, 1.2, 0.8], grime: 0.3 },
  carpet: { set: 'carpet', setScale: 0.6, setStrength: [0.8, 1.8, 0.6] },
  cloth: { set: 'canvas', setScale: 0.22, setStrength: [0.8, 2.2, 0.8] },
};

// A material worn with one of the grains, and lit by the normals its parts carry and not faceted, or
// no eased edge would show. A copy is worn the same way: the wear is in its shader, which a plain copy
// leaves behind.
function worn(material, grain) {
  material.flatShading = false;
  const plain = { ...material.userData, grain };
  material.userData = { ...plain };
  wear(material, { ...WORN, ...GRAIN[grain] });
  material.clone = () => {
    const kept = material.userData;
    material.userData = plain;
    const copy = new material.constructor().copy(material);
    material.userData = kept;
    return worn(copy, grain);
  };
  return material;
}

// A room's own material given the grain its finish calls for, the first time a part is made in it.
// One already worn, or see-through, is left alone.
function grained(material) {
  if (!material.isMeshStandardMaterial || material.userData.grain || material.userData.wearWith || material.transparent) return;
  const { roughness: rough, metalness: metal, map } = material;
  if (metal >= 0.5) worn(material, 'metal');
  else if (rough >= 0.85 && metal < 0.15) worn(material, 'cloth');
  else if (map) worn(material, material.userData.metrePlate ? 'lining' : 'sheet');
  else worn(material, 'enamel');
}

// Made once and shared by every file. Those that never change are joined zone by zone (join above),
// so a file builds in them freely; one that a file changes as it runs is made by that file.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    panel: painted(finer(velcroPanel, 4), [512, 512], { rough: 0.6, metal: 0.05, metre: true }),
    plain: std(COLOURS.panel, { rough: 0.6, metal: 0.05 }),
    frame: std(COLOURS.frame, { rough: 0.5, metal: 0.2 }),
    tread: painted(finer(treadPlate, 4), [512, 512], { rough: 0.8, metal: 0.25, metre: true }),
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
  raised(shared.panel, finer(velcroRelief, 4), [512, 512], 2.6);
  raised(shared.tread, finer(treadPlate, 4), [512, 512], 5);
  const made = {
    enamel: ['plain', 'frame', 'kick', 'grab', 'duct', 'switch', 'console', 'locker', 'dark', 'hazard'],
    lining: ['panel'], metal: ['steel'], tread: ['tread'], floor: ['floor'], carpet: ['carpet', 'beige'], cloth: ['seat'],
  };
  for (const [grain, names] of Object.entries(made)) for (const name of names) worn(shared[name], grain);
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
