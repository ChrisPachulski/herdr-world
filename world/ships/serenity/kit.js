// What every file of Serenity's inside shares: its materials, the heaps many small parts are gathered
// into so each room draws in a few calls, and the makers for what recurs.
//
// Each room has its own surface, as the set dressed it (reference board, "Colours and markings"):
// the cargo bay's grey-brown steel braced in X and diamond lattice over mesh, its grey deck with red
// square panels and yellow grating strips; the galley's soft cream paint; the foredeck hall's louvres
// lit white from behind; the aft hall's blue-grey boxy panels; the bunk's amber frosted panels in
// wooden frames; the common area's warm tan and amber; the infirmary's white tile and cyan glow; the
// engine room's ribbed red-brown iron and mesh; the bridge's dark grey. The doorway every room shares
// is the oval pressure door in its thick rim (oval below). Also how a display shows the sessions of a
// space, and the blink of a tell-tale while a session waits on the owner.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { palette, relief, smoothed, surroundings, wear } from '../../../storyboard/shipkit.js';
import { BODY, NECK, HEAD, REAR, rim, ringAt, halfAt, loftsAt, hullSpan, stairSteps } from './lines.js';
import { toRoom, toShip, GROW, BAND } from './plan.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const HAN = '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// Every file builds its rooms in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each kind of surface and finish (bare metal, matte paint, cloth, chrome, lamps), the colour
// of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (rough < 0.4 && metal >= 0.7) [name, r, k] = ['sheet', 0.34, 0.75];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.35];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.75, 0.05];
  const { finish } = material.userData;
  const key = `${name}|${finish}|${material.flatShading}|${material.side}`;
  return { key, make: () => finished(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }), finish) };
}
function mergeZone(zone, statics) {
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
    made.name = `serenity-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

export function mergeSurfaces(scene) {
  const statics = new Set(Object.values(surfaces()));
  for (const zone of scene.children) if (zone.userData.zone) mergeZone(zone, statics);
}

///////////////
// Colours
///////////////

// The inside, cool at the bridge running to warm at the engine room, as the production designed it.
export const COLOURS = {
  steel: '#5E6A6C',    // the bridge's blue-grey walls
  panel: '#3D4648',    // its panel faces
  hall: '#66706A',     // the foredeck hall's grey-green panels
  rib: '#4B4A44',      // ribs and frames
  deck: '#4E4B45',     // the bay's deck plate
  bayWall: '#5F5A50',  // the bay's walls, grey-brown steel
  rust: '#8A4B2A',     // rails, hatch frames
  hazard: '#D9A21B',   // the yellow of the black-and-yellow edges
  crate: '#6E6A4E',
  crateGreen: '#4E5A52',
  mule: '#5C5E44',    // the mule's drab olive
  galley: '#D9B25A',  // the galley's yellow walls
  wood: '#7A5232',    // its table
  white: '#E6EAEA',   // the infirmary
  blue: '#7FA8C9',
  engine: '#7B4A2C',  // the engine room's rusty brown
  copper: '#B0703A',
  brass: '#B8963E',
  canvas: '#A08A60',  // the hammock
  blanket: '#6A6A64',
  // Each room's own, as the set dressed it.
  lattice: '#6B655A',     // the bay's grey-brown lattice steel
  redPanel: '#7A3A2E',    // the red square panels in the bay's deck
  cream: '#E4D8BC',       // the galley's soft cream
  blueGrey: '#5E7C7A',    // the aft hall's boxy blue-green panels
  tan: '#7C8890',         // the lower deck's grey-blue steel, amber only at the blind
  iron: '#6A3B2B',        // the engine room's ribbed red-brown iron
  dark: '#2C2D2E',        // the engine's core, the bridge's consoles
  bridgeGrey: '#4A4D50',  // the bridge's dark grey
  rim: '#57544C',         // the oval doors' rims
};

// The lamps of the inside.
export const LAMPS = {
  bridge: '#CFE0E6',   // the bridge's cool overhead
  console: '#FFD8A6',  // the warm fill off its consoles
  hall: '#E8E2C8',     // the hall's caged ceiling lamps
  bay: '#FFE6C8',      // the bay's pendants
  galley: '#FFD9A0',   // the lamps over the galley table
  infirmary: '#D8ECFF',
  common: '#FFD2A0',
  bunk: '#FFD9A6',
  core: '#FFB347',  // the engine's core
  work: '#FFE8C0',  // the engine room's work lamp
  burn: '#FFC878',  // the colour a full burn washes the bridge with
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

// How far a box's edges are eased: with its thinnest side, up to a finger's width; a sliver not at all.
function eased(half) {
  const thin = Math.min(...half);
  return thin < 0.006 || Math.max(...half) < 0.03 ? 0 : Math.min(0.026, thin * 0.4);
}

// The steps an eased edge turns in: one on a part as thin as a finger, two on what the eye meets.
const turns = (r) => (r < 0.007 ? 1 : 2);

// A box's faces: name, axis, side, and its corners as signs along the three axes.
const FACES = [
  ['+u', 0, 1, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
  ['-u', 0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  ['+v', 1, 1, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
  ['-v', 1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  ['+w', 2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  ['-w', 2, -1, [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
];

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges are eased: narrow faces turn round each edge and each
// corner in a few steps, their normals turning with them, so the light rolls round it. An edge
// beside a face left off stays square, so it still meets what stands against it.
export function block(into, c, axes, half, skip = []) {
  const frame = axes.map(unit);
  const r = eased(half);
  const there = (axis, side) => !skip.includes((side > 0 ? '+' : '-') + 'uvw'[axis]);
  const place = (p) => [0, 1, 2].map((d) => c[d] + p[0] * frame[0][d] + p[1] * frame[1][d] + p[2] * frame[2][d]);
  const way = (axis, side) => frame[axis].map((x) => x * side);
  // The corner `signs` of the box as the face across `axis` has it, drawn in from the eased edges.
  const corner = (axis, signs) => place(signs.map((side, d) => side * (half[d] - (d !== axis && there(d, side) ? r : 0))));
  for (const [, axis, side, corners] of FACES) {
    if (!there(axis, side)) continue;
    // What the easing takes off each side of the face comes off its picture too, so nothing shrinks.
    const across = [0, 1, 2].find((d) => corners[0][d] !== corners[1][d]);
    const along = 3 - axis - across;
    const uvs = corners.map((signs, k) => {
      const [u, v] = [k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0];
      const [du, dv] = [across, along].map((d) => (there(d, signs[d]) ? r / (2 * half[d] || 1) : 0));
      return [u ? 1 - du : du, v ? 1 - dv : dv];
    });
    quad(into, corners.map((signs) => corner(axis, signs)), way(axis, side), uvs);
  }
  if (!r) return;
  const steps = turns(r);
  const arc = Array.from({ length: steps + 1 }, (_, i) => [Math.cos((Math.PI / 2) * (i / steps)), Math.sin((Math.PI / 2) * (i / steps))]);
  // A point of the eased skin at the corner `signs`, `turn` its way out along the three axes, and that way.
  const skin = (signs, turn) => place(signs.map((side, d) => side * (half[d] - (there(d, side) ? r * (1 - turn[d]) : 0))));
  const outward = (signs, turn) => [0, 1, 2].map((c) => signs.reduce((sum, side, d) => sum + side * turn[d] * frame[d][c], 0));
  for (const [a, b, d] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        if (!there(a, sa) || !there(b, sb)) continue;
        const ends = [-1, 1].map((end) => {
          const at = [0, 0, 0];
          [at[a], at[b], at[d]] = [sa, sb, end];
          return at;
        });
        const turned = arc.map(([ca, cb]) => {
          const turn = [0, 0, 0];
          [turn[a], turn[b]] = [ca, cb];
          return { points: ends.map((signs) => skin(signs, turn)), n: outward(ends[0], turn) };
        });
        for (let i = 0; i < steps; i += 1) {
          const [p, q] = [turned[i], turned[i + 1]];
          quad(into, [p.points[0], p.points[1], q.points[1], q.points[0]], p.n.map((x, c) => x + q.n[c]),
            [[0, i / steps], [1, i / steps], [1, (i + 1) / steps], [0, (i + 1) / steps]], [p.n, p.n, q.n, q.n]);
        }
      }
    }
  }
  // Each corner: an eighth of a ball, its points in rows from the face across the first axis to the edge opposite.
  const knob = Array.from({ length: steps + 1 }, (_, i) => Array.from({ length: i + 1 }, (_, j) => unit([steps - i, i - j, j].map((share) => arc[share][1]))));
  for (const signs of [-1, 1].flatMap((su) => [-1, 1].flatMap((sv) => [-1, 1].map((sw) => [su, sv, sw])))) {
    if (!signs.every((side, axis) => there(axis, side))) continue;
    const flip = dot(cross(frame[0], frame[1]), frame[2]) * signs[0] * signs[1] * signs[2] < 0;
    const face = (...three) => {
      for (const turn of flip ? [three[0], three[2], three[1]] : three) {
        into.position.push(...skin(signs, turn));
        into.normal.push(...outward(signs, turn));
        into.uv.push(0.5, 0.5);
      }
    };
    for (let i = 0; i < steps; i += 1) {
      for (let j = 0; j <= i; j += 1) {
        face(knob[i][j], knob[i + 1][j], knob[i + 1][j + 1]);
        if (j < i) face(knob[i][j], knob[i + 1][j + 1], knob[i][j + 1]);
      }
    }
  }
}

// The triangles of a heap from its `from`th number on given smooth normals: faces that turn less
// than `crease` from one to the next share theirs, so a curve in flat pieces is lit as a curve.
function soften(into, from, crease) {
  const part = new THREE.BufferGeometry();
  part.setAttribute('position', new THREE.Float32BufferAttribute(into.position.slice(from), 3));
  const normals = smoothed(part, crease).attributes.normal.array;
  for (let i = 0; i < normals.length; i += 1) into.normal[from + i] = normals[i];
  part.dispose();
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// The sides a rod of a radius needs to read as round where the owner walks.
const roundness = (radius) => (radius < 0.009 ? 5 : radius < 0.018 ? 6 : radius < 0.05 ? 8 : radius < 0.1 ? 12 : 16);

// A round rod from a to b, with `sides` faces or as many as its radius needs: a pipe, a rail, a
// rung. `cuts` are the planes its ends are cut on, square across it when not given.
function tube(into, a, b, radius, asked, cuts = []) {
  const sides = Math.max(asked, roundness(radius));
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const end = (p, ring, cut) => {
    const slide = cut ? -dot(ring, cut) * radius / dot(axis, cut) : 0;
    return [0, 1, 2].map((d) => p[d] + ring[d] * radius + axis[d] * slide);
  };
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [end(a, ring[0], cuts[0]), end(b, ring[0], cuts[1]), end(b, ring[1], cuts[1]), end(a, ring[1], cuts[0])];
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}
export function rod(into, a, b, radius, sides = 6) {
  tube(into, a, b, radius, sides);
}

// A rod along a run of points, mitred where it bends, so no notch opens on the outside of an elbow.
export function pipe(into, points, radius, sides = 6) {
  const ways = points.slice(1).map((p, i) => unit(sub(p, points[i])));
  const long = points.slice(1).map((p, i) => Math.hypot(...sub(p, points[i])));
  const cuts = points.map((_, i) => {
    if (i === 0 || i === points.length - 1) return null;
    const [before, next] = [ways[i - 1], ways[i]];
    const middle = unit(before.map((x, d) => x + next[d]));
    const lean = dot(before, middle);
    const slide = (radius * Math.sqrt(Math.max(0, 1 - lean * lean))) / lean;
    return lean > 0.55 && slide < Math.min(long[i - 1], long[i]) * 0.5 ? middle : null;
  });
  for (let i = 0; i < points.length - 1; i += 1) tube(into, points[i], points[i + 1], radius, sides, [cuts[i], cuts[i + 1]]);
}

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate has
// its flat faces mapped in room metres, so a plate texture keeps one scale on every part.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    const uvs = into.uv;
    for (let i = 0; i < into.position.length / 3; i += 1) {
      const j = i * 3;
      const t = (i - (i % 3)) * 3;  // a triangle is mapped whole, by the way it faces as one
      const [nx, ny, nz] = [0, 1, 2].map((d) => Math.abs(into.normal[t + d] + into.normal[t + 3 + d] + into.normal[t + 6 + d]));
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
// `serenity-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `serenity-${prefix}-${name}`);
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

///////////////
// The hull, from inside
///////////////

// The lofts by name, for a section of one of them only.
const LOFT = { body: BODY, neck: NECK, head: HEAD, rear: REAR, bulb: REAR };

// Whether a point [x, y] of the hull at hull z is inside some loft there, `inset` inside its skin.
const within = (lofts, hz, x, y, inset) => lofts.some((rings) => Math.abs(x) < halfAt(ringAt(rings, hz), y, inset));

// The hull's section at room z, `inset` hull metres inside its skin, as points [x, y] of the room
// from the keel up the starboard side, over the top and down the port side, in `count` steps; only
// those between heights `low` and `high`. `middle` is the height of the section's middle. Where the
// lofts overlap (the neck's root on the body, the body's waist in the rear section) it follows the
// outline of them all; `which` ('body', 'neck', 'head', 'rear') takes one loft alone.
export function section(z, { inset = 0.12, low = -Infinity, high = Infinity, count = 32, which = null } = {}) {
  const [, , hz] = toShip([0, 0, z]);
  const points = [];
  if (which) {
    const ring = ringAt(LOFT[which], hz);
    for (let k = 0; k <= count; k += 1) {
      const p = toRoom(rim(ring, Math.PI * 1.5 - (TAU * k) / count, inset));
      if (p[1] >= low - 1e-6 && p[1] <= high + 1e-6) points.push([p[0], p[1]]);
    }
    return { points, middle: toRoom([0, ring[1], hz])[1] };
  }
  const lofts = loftsAt(hz);
  if (!lofts.length) return { points, middle: 0 };
  const [bottom, top] = hullSpan(hz, inset);
  const c = (bottom + top) / 2;
  for (let k = 0; k <= count; k += 1) {
    const a = Math.PI * 1.5 - (TAU * k) / count;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    let [near, far] = [0, 12];
    for (let i = 0; i < 26; i += 1) {
      const r = (near + far) / 2;
      if (within(lofts, hz, dx * r, c + dy * r, inset)) near = r;
      else far = r;
    }
    const p = toRoom([dx * near, c + dy * near, hz]);
    if (p[1] >= low - 1e-6 && p[1] <= high + 1e-6) points.push([p[0], p[1]]);
  }
  return { points, middle: toRoom([0, c, hz])[1] };
}

// The hull lining a room from inside, from room z0 to z1, between heights `low` and `high`: a skin
// facing inward, its stations `step` apart along the room. Where `high` cuts the sides off below the
// roof they are joined straight across, a flat ceiling. For the walls of the bay, the hall, the
// bridge and the drive.
export function lining(into, z0, z1, { inset = 0.12, low = -Infinity, high = Infinity, step = 0.75, count = 32, which = null } = {}) {
  const stations = Math.max(1, Math.ceil(Math.abs(z1 - z0) / step));
  const rings = [];
  for (let i = 0; i <= stations; i += 1) {
    const z = z0 + ((z1 - z0) * i) / stations;
    rings.push({ z, ...section(z, { inset, low, high, count, which }) });
  }
  const from = into.position.length;
  for (let i = 0; i < stations; i += 1) {
    const [a, b] = [rings[i], rings[i + 1]];
    const n = Math.min(a.points.length, b.points.length);
    for (let k = 0; k < n - 1; k += 1) {
      const corners = [[...a.points[k], a.z], [...b.points[k], b.z], [...b.points[k + 1], b.z], [...a.points[k + 1], a.z]];
      const [mx, my] = [(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2];
      quad(into, corners, unit([-mx, a.middle - my, 0]), corners.map(([, y, z]) => [z, y]));
    }
  }
  soften(into, from, 0.6);
}

// A rib round the inside of the hull at room z: a flat band `deep` in from the skin and `wide` along
// the room, between heights `low` and `high`.
export function rib(into, z, { deep = 0.12, wide = 0.16, low = -Infinity, high = Infinity, inset = 0.12, count = 32, which = null } = {}) {
  const outer = section(z, { inset, low, high, count, which });
  const inner = section(z, { inset: inset + deep / GROW, low, high, count, which });
  const n = Math.min(outer.points.length, inner.points.length);
  const from = into.position.length;
  const r = Math.min(0.022, deep * 0.3, wide * 0.3);  // its two edges eased
  const w = wide / 2;
  const back = (o, i) => i.map((v, d) => v + ((o[d] - v) * r) / deep);
  for (let k = 0; k < n - 1; k += 1) {
    const [o0, o1, i0, i1] = [outer.points[k], outer.points[k + 1], inner.points[k], inner.points[k + 1]];
    const [e0, e1] = [back(o0, i0), back(o1, i1)];
    const [mx, my] = [(i0[0] + i1[0]) / 2, (i0[1] + i1[1]) / 2];
    const inward = unit([-mx, inner.middle - my, 0]);
    for (const s of [-1, 1]) {
      quad(into, [[...o0, z + s * w], [...o1, z + s * w], [...e1, z + s * w], [...e0, z + s * w]], [0, 0, s]);
      quad(into, [[...e0, z + s * w], [...e1, z + s * w], [...i1, z + s * (w - r)], [...i0, z + s * (w - r)]], [inward[0], inward[1], s]);
    }
    quad(into, [[...i0, z - w + r], [...i1, z - w + r], [...i1, z + w - r], [...i0, z + w - r]], inward);
  }
  soften(into, from, 1);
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

// The points [x, z] of a floor shape of the plan, as a polygon: a rect, a poly, a circle or a path's
// ends, for drawing it.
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

///////////////
// Makers
///////////////

// A rail along a run of points at floor height y: a top rail `high` up, a mid rail, and posts at
// every point and between, about `every` metres apart.
export function rail(into, points, y, { high = 1.05, every = 1.2, radius = 0.025, mid = true } = {}) {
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

// A straight stair from its foot [x, y, z] to its head, `wide` across: open treads of grating, two
// stringers under their ends, a rail up each side if `rails` asks. Its treads are no more than
// `rise` apart in height. Returns floor(z), the height of its treads, for the plan.
export function stair(bins, foot, head, wide, { rise = 0.21, rails = [true, true], high = 1.0 } = {}) {
  const run = Math.hypot(head[0] - foot[0], head[2] - foot[2]);
  const steps = stairSteps(head[1] - foot[1], rise);
  const along = unit([head[0] - foot[0], 0, head[2] - foot[2]]);
  const side = [-along[2], 0, along[0]];
  const at = (f, s, dy = 0) => [foot[0] + (head[0] - foot[0]) * f + side[0] * s, foot[1] + (head[1] - foot[1]) * f + dy, foot[2] + (head[2] - foot[2]) * f + side[2] * s];
  const deep = run / steps;
  for (let i = 1; i < steps; i += 1) {
    const f = i / steps;
    const last = i === steps - 1;  // the top tread runs on under the landing, so no gap is left under the owner's feet
    const mid = at(f, 0, -0.02);
    const shift = last ? deep * 0.25 : 0;
    block(bins.tread, [mid[0] + along[0] * shift, mid[1], mid[2] + along[2] * shift], [side, [0, 1, 0], along], [wide / 2, 0.02, deep * (last ? 0.75 : 0.5)]);
  }
  for (const s of [-wide / 2 + 0.026, wide / 2 - 0.026]) {
    const [a, b] = [at(0, s, -0.12), at(1, s, -0.12)];
    const axis = unit(sub(b, a));
    const upish = unit(cross(axis, side));
    block(bins.stringer, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [side, upish, axis], [0.03, 0.1, Math.hypot(...sub(b, a)) / 2]);
  }
  rails.forEach((on, i) => {
    if (!on) return;
    const s = (i ? 1 : -1) * (wide / 2 - 0.02);
    pipe(bins.rail, [at(0, s, high), at(1, s, high)], 0.025);
    for (const f of [0.02, 0.35, 0.68, 0.98]) rod(bins.rail, at(f, s, 0), at(f, s, high), 0.025, 5);
  });
  const [z0, z1] = [foot[2], head[2]];
  return (z) => foot[1] + (head[1] - foot[1]) * Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
}

// The bridge's window band from inside, as the hull has it (plan.js BAND): a pane between every two
// posts and one in each small window over the band, `out` room metres beyond the hull's skin (less
// than 0: inside it), each a mesh of its own marked as a window (world/outside.js), named
// serenity-window-<n>. Returns the panes.
export function bandPanes(parent, { out = -0.12, steps = 6 } = {}) {
  const glass = basic('#BFD8E6', { opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const panes = [];
  const pane = (from, to, low, high) => {
    const into = bin();
    const rows = [low, (low + high) / 2, high];
    for (let j = 0; j < steps; j += 1) {
      const [b0, b1] = [from + ((to - from) * j) / steps, from + ((to - from) * (j + 1)) / steps];
      for (let i = 0; i < rows.length - 1; i += 1) {
        const corners = [BAND.at(b0, rows[i], out), BAND.at(b1, rows[i], out), BAND.at(b1, rows[i + 1], out), BAND.at(b0, rows[i + 1], out)];
        const middle = corners.reduce((sum, c) => sum.map((v, d) => v + c[d] / 4), [0, 0, 0]);
        quad(into, corners, unit([-middle[0], 0, BAND.from - middle[2]]));
      }
    }
    const made = mesh(parent, into, glass, `serenity-window-${panes.length}`);
    made.userData.outside = 'window';
    panes.push(made);
  };
  for (let i = 0; i < BAND.posts.length - 1; i += 1) pane(BAND.posts[i], BAND.posts[i + 1], BAND.sill, BAND.head);
  for (const [from, to] of BAND.upper.panes) pane(from, to, BAND.upper.low, BAND.upper.high);
  return panes;
}

// The band's frame from inside: a post at each of its bearings, a sill under the band and a head
// over it, `out` room metres beyond the hull's skin, `thick` across; and a frame round each small
// window over it.
export function bandFrame(into, { out = -0.12, thick = 0.1, steps = 24 } = {}) {
  const { posts, sill, head, upper } = BAND;
  for (const bearing of posts) block(into, BAND.at(bearing, (sill + head) / 2, out), postAxes(bearing, out), [thick / 2, (head - sill) / 2 + thick / 2, thick / 2]);
  const [first, last] = [posts[0], posts[posts.length - 1]];
  for (const y of [sill, head]) {
    const run = Array.from({ length: steps + 1 }, (_, j) => BAND.at(first + ((last - first) * j) / steps, y, out));
    pipe(into, run, thick * 0.6, 4);
  }
  for (const [from, to] of upper.panes) {
    pipe(into, [BAND.at(from, upper.low, out), BAND.at(to, upper.low, out), BAND.at(to, upper.high, out), BAND.at(from, upper.high, out), BAND.at(from, upper.low, out)], thick * 0.35, 4);
  }
}

// The axes of a post of the band at a bearing: across it, up it from sill to head, and out.
function postAxes(bearing, out) {
  const low = BAND.at(bearing, BAND.sill, out);
  const high = BAND.at(bearing, BAND.head, out);
  const up = unit(sub(high, low));
  const outward = unit([Math.sin(bearing), 0, Math.cos(bearing)]);
  const side = unit(cross(up, outward));
  return [side, up, unit(cross(side, up))];
}

// A crate `w` by `h` by `d` standing at [x, y, z], turned `turn`: its boards, and its corner posts.
export function crate(bins, w, h, d, x, y, z, turn = 0) {
  const u = [Math.cos(turn), 0, -Math.sin(turn)];
  const w2 = [Math.sin(turn), 0, Math.cos(turn)];
  block(bins.crate, [x, y + h / 2, z], [u, [0, 1, 0], w2], [w / 2, h / 2, d / 2]);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const c = [x + u[0] * i * w / 2 + w2[0] * k * d / 2, y + h / 2, z + u[2] * i * w / 2 + w2[2] * k * d / 2];
    block(bins.edge, c, [u, [0, 1, 0], w2], [0.035, h / 2 + 0.01, 0.035]);
  }
}

// A cargo net thrown over a box `w` by `h` by `d` at [x, y, z]: its top and its four sides, a hand
// clear of the box.
export function net(into, w, h, d, x, y, z) {
  const [a, b, c] = [w / 2 + 0.02, h + 0.02, d / 2 + 0.02];
  quad(into, [[x - a, y + b, z - c], [x + a, y + b, z - c], [x + a, y + b, z + c], [x - a, y + b, z + c]], [0, 1, 0], [[0, 0], [w * 2, 0], [w * 2, d * 2], [0, d * 2]]);
  quad(into, [[x - a, y + 0.1, z + c], [x + a, y + 0.1, z + c], [x + a, y + b, z + c], [x - a, y + b, z + c]], [0, 0, 1], [[0, 0], [w * 2, 0], [w * 2, h * 2], [0, h * 2]]);
  quad(into, [[x - a, y + 0.1, z - c], [x + a, y + 0.1, z - c], [x + a, y + b, z - c], [x - a, y + b, z - c]], [0, 0, -1], [[0, 0], [w * 2, 0], [w * 2, h * 2], [0, h * 2]]);
  quad(into, [[x + a, y + 0.1, z - c], [x + a, y + 0.1, z + c], [x + a, y + b, z + c], [x + a, y + b, z - c]], [1, 0, 0], [[0, 0], [d * 2, 0], [d * 2, h * 2], [0, h * 2]]);
  quad(into, [[x - a, y + 0.1, z - c], [x - a, y + 0.1, z + c], [x - a, y + b, z + c], [x - a, y + b, z - c]], [-1, 0, 0], [[0, 0], [d * 2, 0], [d * 2, h * 2], [0, h * 2]]);
}

// A caged lamp hung at [x, y, z]: a point light, its bulb (a lamp material, so it glows), a shade
// over it and a cage of wires round it. Returns { light, bulb }.
export function lamp(parent, bins, [x, y, z], colour, { power = 1.2, reach = 9, decay = 1.6, drop = 0.4 } = {}) {
  const light = new THREE.PointLight(colour, power, reach, decay);
  light.position.set(x, y - 0.12, z);
  parent.add(light);
  cube(bins.bulb, 0.12, 0.1, 0.12, x, y - 0.12, z);
  block(bins.shade, [x, y + 0.01, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.17, 0.035, 0.17]);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rod(bins.cage, [x + dx * 0.15, y, z + dz * 0.15], [x + dx * 0.09, y - 0.22, z + dz * 0.09], 0.008, 3);
  if (drop > 0) rod(bins.cage, [x, y + drop, z], [x, y + 0.04, z], 0.012, 4);
  return { light };
}

// A room's faint fill, so its far corners are not black: off until an idle finds the owner in its zone
// (gated by gate() below), so it never lights the rooms seen through a doorway.
export function fill(zone, power, sky = '#C8C2B4', ground = '#34302A') {
  const light = new THREE.HemisphereLight(sky, ground, power);
  light.visible = false;
  zone.add(light);
  return light;
}

// Every fill of `fills` ({ zone: light }) on only while the owner stands in its zone.
export function gate(fills, drive = {}) {
  for (const [zone, light] of Object.entries(fills ?? {})) light.visible = drive.zone === zone;
}

// A hazard edge: a strip of black-and-yellow on the floor from a to b ([x, z]) at height y, `wide`
// across.
export function hazardEdge(into, a, b, y, wide = 0.12) {
  const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
  const side = [-along[2] * wide / 2, 0, along[0] * wide / 2];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  quad(into, [[a[0] - side[0], y, a[1] - side[2]], [b[0] - side[0], y, b[1] - side[2]], [b[0] + side[0], y, b[1] + side[2]], [a[0] + side[0], y, a[1] + side[2]]], [0, 1, 0], [[0, 0], [long / wide / 2, 0], [long / wide / 2, 1], [0, 1]]);
}

// A crew hatch, as a canvas: a heavy rounded door in a rust-red frame, its wheel and its name
// stencilled over it, English then Chinese.
export function hatchFace(pen, w, h, name, han = '') {
  pen.fillStyle = '#7A4026';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4A4A44';
  const r = Math.min(w, h) * 0.18;
  pen.beginPath();
  pen.roundRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84, r);
  pen.fill();
  pen.strokeStyle = '#2E2E2A';
  pen.lineWidth = w * 0.02;
  pen.stroke();
  pen.strokeStyle = '#8A8A80';
  pen.lineWidth = w * 0.025;
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.55, Math.min(w, h) * 0.16, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4 + 0.4;
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.55);
    pen.lineTo(w * 0.5 + Math.cos(a) * Math.min(w, h) * 0.16, h * 0.55 + Math.sin(a) * Math.min(w, h) * 0.16);
    pen.stroke();
  }
  stencil(pen, w * 0.5, h * 0.24, name, h * 0.09, '#D8D0B8', han);
}

// A stencil: words in the ship's narrow capitals centred on [x, y], and under them their Chinese if
// given.
export function stencil(pen, x, y, words, size, ink = '#2A241C', han = '') {
  pen.fillStyle = ink;
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
  if (han) {
    pen.font = `700 ${Math.round(size * 0.9)}px ${HAN}`;
    pen.fillText(han, x, y + size * 1.15);
  }
}

///////////////
// Finishes
///////////////

// What each kind of surface is made of close to: a photographed set (storyboard/wear/sets) laid over
// the colour it has, under the grime of a hard-used freighter, and the fill of warm grey light that
// stands in for what the walls throw back.
palette('serenity', {
  sky: new THREE.Color('#D9D3C8').multiplyScalar(0.3),
  ground: new THREE.Color('#A89C8C').multiplyScalar(0.22),
  ahead: new THREE.Color('#000000'),
});
const WORN = { ship: 'serenity', room: 'room', ahead: 0, dirt: '#4A3E32', scale: 1.3, grime: 0.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.25, bare: '#9A968E' };
// What the sheet metal mirrors: a pale cool ceiling, a soft band of lit wall and a dim floor.
function clinic() {
  const [w, h] = [64, 32];
  const data = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j += 1) {
    const up = Math.sin(((j + 0.5) / h - 0.5) * Math.PI);
    for (let i = 0; i < w; i += 1) {
      const bay = 0.5 + 0.5 * Math.sin(((i + 0.5) / w) * TAU * 5);
      const lit = 0.1 + 0.3 * Math.max(0, up) + 0.5 * Math.exp(-(((up - 0.2) / 0.2) ** 2)) * (0.3 + 0.7 * bay * bay);
      data.set([lit * 0.97, lit, lit * 1.03, 1], (j * w + i) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
surroundings('serenity-sheet', clinic);
const FINISH = {
  paint: { set: 'steel', setScale: 1.5, setStrength: [0.4, 0.9, 0.7], chips: 0.004 },  // plate under old paint
  steel: { set: 'steel', setScale: 0.7, setStrength: [0.7, 1.2, 1], mirror: 0.5, chips: 0.006 },
  bright: { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.8, grime: 0.25 },  // brass, copper, tube rail
  tin: { set: 'metal', setScale: 0.4, setStrength: [1, 1.4, 1], room: 'serenity-sheet', mirror: 0.6, grime: 0.2, dirt: '#3E4042', tint: '#E6ECF2' },  // galvanised sheet: counters, carts, tubes
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.2, 1.5], mirror: 0.3, grime: 0.25 },
  cloth: { set: 'canvas', setScale: 0.3, setStrength: [0.7, 1.6, 0.6], mirror: 0, grime: 0.25 },
  wood: { set: 'veneer', setScale: 0.8, setStrength: [4, 1.2, 1.5], mirror: 0.2 },
  leather: { set: 'leather', setScale: 0.5, setStrength: [0.8, 3, 1.5], mirror: 0.35 },
};
function finished(material, finish) {
  material.userData.finish = finish;
  return wear(material, { ...WORN, ...FINISH[finish] });
}

///////////////
// Painters
///////////////

// The canvases a wall plate was drawn on, whose seams and rivets stand in relief (plateRelief).
const PLATED = new WeakSet();
const RIVET_IN = 0.035;  // how far in from a seam its rivets sit
const RIVETS = Array.from({ length: 8 }, (_, k) => (k + 0.5) / 8);

// The relief of one metre of wall plate, one for every colour of it: a fine groove along its seams and
// small domed rivets beside them. Null where no canvas can be read.
let plateBumps;
function plateRelief() {
  if (plateBumps !== undefined) return plateBumps;
  const drawn = canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#404040';
    pen.fillRect(0, 0, w, 2);
    pen.fillRect(0, 0, 2, h);
    for (const at of RIVETS) {
      for (const [x, y] of [[w * RIVET_IN, h * at], [w * at, h * RIVET_IN]]) {
        const dome = pen.createRadialGradient(x, y, 0, x, y, 4);
        dome.addColorStop(0, '#E0E0E0');
        dome.addColorStop(0.55, '#C4C4C4');
        dome.addColorStop(1, '#808080');
        pen.fillStyle = dome;
        pen.fillRect(x - 4, y - 4, 8, 8);
      }
    }
  });
  plateBumps = relief(drawn.image, { strength: 1.8, wrap: true });
  drawn.dispose();
  if (plateBumps) plateBumps.wrapS = plateBumps.wrapT = THREE.RepeatWrapping;
  return plateBumps;
}

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  // Drawn at twice the size asked for where that is small, so its lines stay sharp up close.
  const k = Math.max(...size) <= 256 ? 2 : 1;
  let plated = false;
  const map = canvasTex(size[0] * k, size[1] * k, (pen) => {
    pen.scale(k, k);
    draw(pen, size[0], size[1]);
    plated = PLATED.has(pen);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false });
  material.map = map;
  if (plated) {
    material.normalMap = plateRelief();
  } else if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  if (o.alpha) {
    material.alphaTest = 0.5;
    material.side = THREE.DoubleSide;
  }
  if (o.metre) material.userData.metrePlate = true;
  if (o.worn === false) return material;
  return finished(material, o.finish ?? (material.metalness >= 0.1 ? 'paint' : material.roughness >= 0.9 ? 'cloth' : 'enamel'));
}

// Grime: smudges and runs over the lower part of a surface, from `from` of the way down.
export function grime(pen, w, h, from = 0.6, count = 18, seed = 0) {
  // Low-contrast wear, never a stamp of spots: a faint darkening toward the foot, the edges rubbed
  // pale and dark, and thin streaks run down from the top at uneven places and lengths.
  const foot = pen.createLinearGradient(0, h * from, 0, h);
  foot.addColorStop(0, 'rgba(40, 36, 30, 0)');
  foot.addColorStop(1, 'rgba(40, 36, 30, 0.14)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * from, w, h * (1 - from));
  pen.fillStyle = 'rgba(30, 28, 26, 0.08)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
  pen.fillRect(w - 3, 0, 3, h);
  for (let i = 0; i < count; i += 1) {
    const x = w * hash(seed + i * 2.9 + 0.3);
    const run = h * (0.08 + 0.4 * hash(seed + i * 4.1 + 0.7));
    const y = h * 0.6 * hash(seed + i * 5.3 + 0.1);
    const streak = pen.createLinearGradient(0, y, 0, y + run);
    streak.addColorStop(0, `rgba(44, 38, 32, ${0.04 + 0.06 * hash(seed + i * 1.7)})`);
    streak.addColorStop(1, 'rgba(44, 38, 32, 0)');
    pen.fillStyle = streak;
    pen.fillRect(x, y, 1 + 3 * hash(seed + i * 6.3), run);
  }
}

// One metre of the bay's deck: worn diamond plate, the seams of its plates, scuffs and rust.
export function deckPlate(pen, w, h) {
  pen.fillStyle = COLOURS.deck;
  pen.fillRect(0, 0, w, h);
  const step = w / 12;
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = col * step + (row % 2 ? step / 2 : 0);
      const y = row * step;
      pen.fillStyle = '#6A665C';
      pen.save();
      pen.translate(x + step / 2, y + step / 2);
      pen.rotate(row % 2 ? 0.6 : -0.6);
      pen.fillRect(-step * 0.28, -step * 0.07, step * 0.56, step * 0.14);
      pen.restore();
    }
  }
  pen.fillStyle = '#34312B';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 220; i += 1) {
    pen.fillStyle = i % 5 ? 'rgba(30, 26, 20, 0.2)' : 'rgba(138, 75, 42, 0.18)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 9 * hash(i + 77), 1.4);
  }
}

// One metre of grating: bars both ways over nothing, cut out by alphaTest, so what is under a
// catwalk or the engine room's floor shows through.
export function grating(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#5E5A50';
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    pen.fillRect((i * w) / n, 0, w / n * 0.28, h);
    pen.fillRect(0, (i * h) / n, w, h / n * 0.22);
  }
  pen.fillStyle = 'rgba(30, 26, 20, 0.35)';
  for (let i = 0; i < 40; i += 1) pen.fillRect(w * hash(i + 11), h * hash(i + 29), 3, 3);
}

// The cargo ramp's recessed runner: dark slots with rubbed galvanized edges.
export function rampGrating() {
  return painted((pen, w, h) => {
    pen.fillStyle = '#343330';
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        const x = (column * w) / 6;
        const y = (row * h) / 4;
        pen.fillStyle = '#787671';
        pen.fillRect(x + 1, y + 1, w / 6 - 2, h / 4 - 2);
        pen.fillStyle = '#1B1B19';
        pen.fillRect(x + 3, y + 3, w / 6 - 6, h / 4 - 5);
      }
    }
    grime(pen, w, h, 0, 14, 29);
  }, [96, 96], { rough: 0.66, metal: 0.32, bump: 0.007, worn: false });  // the hull's ramp has it too, out in the hangar
}

// One metre of wall plate in `base`: scuffs, grime low, and only the dirt that lies in its seams and
// round its rivets; their shape is relief (plateRelief).
export function wallPlate(pen, w, h, base = COLOURS.bayWall) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(30, 28, 24, 0.05)' : 'rgba(220, 210, 190, 0.05)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 2 + 18 * hash(i + 5), 1.2);
  }
  pen.fillStyle = 'rgba(20, 18, 16, 0.32)';
  pen.fillRect(0, 0, w, h / 256);
  pen.fillRect(0, 0, w / 256, h);
  pen.fillStyle = 'rgba(20, 18, 16, 0.12)';
  for (const at of RIVETS) {
    for (const [x, y] of [[w * RIVET_IN, h * at], [w * at, h * RIVET_IN]]) {
      pen.beginPath();
      pen.arc(x, y, w * 0.01, 0, TAU);
      pen.fill();
    }
  }
  PLATED.add(pen);
  grime(pen, w, h, 0.55, 10, 61);
}

// The black-and-yellow of a hazard edge, worn.
export function hazardStripes(pen, w, h) {
  pen.fillStyle = '#26241F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.hazard;
  for (let x = -h; x < w + h; x += h * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + h * 1.8, 0);
    pen.lineTo(x + h * 0.8, h);
    pen.fill();
  }
  grime(pen, w, h, 0, 10, 3);
}

// Kaylee's painting: green vines with pink and yellow flowers over the galley's yellow, in `n`
// sprays.
export function vines(pen, w, h, n, ground = COLOURS.galley) {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  const leaf = ['#4F7A3A', '#6A9444'];
  for (let k = 0; k < n; k += 1) {
    const x0 = (w * (k + 0.5)) / n;
    pen.strokeStyle = '#3F6430';
    pen.lineWidth = Math.max(2, Math.min(w, h) * 0.02);
    pen.beginPath();
    for (let i = 0; i <= 20; i += 1) {
      const f = i / 20;
      const x = x0 + ((Math.sin(f * 6 + k) * w * 0.12) / n) * 2;
      const y = h * (0.95 - f * 0.9);
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
    for (let i = 1; i < 8; i += 1) {
      const f = i / 8;
      const x = x0 + ((Math.sin(f * 6 + k) * w * 0.12) / n) * 2;
      const y = h * (0.95 - f * 0.9);
      const r = Math.min(w / n, h) * 0.07;
      pen.fillStyle = leaf[i % 2];
      pen.beginPath();
      pen.ellipse(x + (i % 2 ? r * 1.4 : -r * 1.4), y, r * 1.3, r * 0.6, i % 2 ? 0.5 : -0.5, 0, TAU);
      pen.fill();
      if ((i + k) % 3 === 0) {
        pen.fillStyle = (i + k) % 2 ? '#E77FA0' : '#D8483A';
        for (let p = 0; p < 5; p += 1) {
          pen.beginPath();
          pen.arc(x + Math.cos((p * TAU) / 5) * r, y + Math.sin((p * TAU) / 5) * r, r * 0.7, 0, TAU);
          pen.fill();
        }
        pen.fillStyle = '#F7E7B0';
        pen.beginPath();
        pen.arc(x, y, r * 0.5, 0, TAU);
        pen.fill();
      }
    }
  }
}

// The cargo net: a diamond mesh of olive cords on nothing, cut out by alphaTest.
export function netting(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#4B4A3A';
  pen.lineWidth = 5;
  for (let k = -1; k <= 2; k += 1) {
    pen.beginPath();
    pen.moveTo((k * w) / 2, 0);
    pen.lineTo((k * w) / 2 + w, h);
    pen.moveTo((k * w) / 2 + w, 0);
    pen.lineTo((k * w) / 2, h);
    pen.stroke();
  }
}

///////////////
// The inside's materials
///////////////

// One metre of the bay's walls: grey-brown steel plate braced in an X inside a diamond, the
// braces' shadows and highlights, rivets at the corners (frames 12, 14).
export function latticePlate(pen, w, h) {
  wallPlate(pen, w, h, COLOURS.lattice);
  const brace = (points, shade) => {
    pen.strokeStyle = shade;
    pen.lineWidth = w * 0.06;
    pen.beginPath();
    pen.moveTo(...points[0]);
    for (const point of points.slice(1)) pen.lineTo(...point);
    pen.stroke();
  };
  brace([[0, 0], [w, h]], 'rgba(30, 27, 22, 0.5)');
  brace([[w, 0], [0, h]], 'rgba(30, 27, 22, 0.5)');
  brace([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2], [w / 2, 0]], 'rgba(205, 192, 168, 0.22)');
}

// One metre and a half of the bay's deck: grey plate with a red square panel set in it and a yellow
// grating strip down one side.
export function bayDeck(pen, w, h) {
  deckPlate(pen, w, h);
  pen.fillStyle = COLOURS.redPanel;
  pen.fillRect(w * 0.18, h * 0.18, w * 0.5, h * 0.5);
  pen.strokeStyle = 'rgba(20, 18, 16, 0.6)';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.18, h * 0.18, w * 0.5, h * 0.5);
  pen.fillStyle = 'rgba(217, 162, 27, 0.75)';
  for (let k = 0; k < 10; k += 1) pen.fillRect(w * 0.86, (k * h) / 10, w * 0.1, h / 20);
  grime(pen, w, h, 0.2, 10, 17);
}

// The foredeck hall's louvres: dark slats over a white glow behind them.
export function louvres(pen, w, h) {
  pen.fillStyle = '#F2F2EC';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 12; k += 1) {
    const y = (k * h) / 12;
    pen.fillStyle = '#3E423F';
    pen.fillRect(0, y, w, (h / 12) * 0.62);
    pen.fillStyle = 'rgba(255, 255, 255, 0.18)';
    pen.fillRect(0, y, w, 2);
  }
}

// The infirmary's white tile, its grout grey.
export function tiles(pen, w, h) {
  pen.fillStyle = '#EDEFEE';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120, 128, 128, 0.55)';
  pen.lineWidth = 2;
  for (let k = 0; k <= 4; k += 1) {
    pen.beginPath();
    pen.moveTo((k * w) / 4, 0);
    pen.lineTo((k * w) / 4, h);
    pen.moveTo(0, (k * h) / 4);
    pen.lineTo(w, (k * h) / 4);
    pen.stroke();
  }
}

// Made once and shared by every file. Those that never change are joined zone by zone into a few
// meshes (serenity.js), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn) is made by that file for itself.
let shared = null;
const PLAIN = {
  steel: ['rib', 'rust', 'edge', 'stringer', 'pipe', 'cable', 'rim', 'shade', 'cage'],
  paint: ['crate', 'crateGreen', 'mule', 'panel', 'dark'],
  bright: ['rail', 'copper', 'brass'],
  tin: ['tin'],
  cloth: ['blanket', 'couch', 'canvas'],
  wood: ['wood'],
  enamel: ['white', 'blue'],
  leather: ['leather'],
};
export function surfaces() {
  if (shared) return shared;
  shared = {
    // The cargo bay.
    deck: painted(deckPlate, [192, 192], { rough: 0.8, metal: 0.2, bump: 0.01, metre: true }),
    grating: painted(grating, [128, 128], { rough: 0.7, metal: 0.25, alpha: true, metre: true }),
    bayWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.bayWall), [128, 128], { rough: 0.78, metal: 0.25, bump: 0.008, metre: true }),
    rib: std(COLOURS.rib, { rough: 0.7, metal: 0.35 }),
    rust: std(COLOURS.rust, { rough: 0.6, metal: 0.4 }),
    hazard: painted(hazardStripes, [256, 32], { rough: 0.8, metal: 0.2 }),
    crate: std(COLOURS.crate, { rough: 0.85, metal: 0.1 }),
    crateGreen: std(COLOURS.crateGreen, { rough: 0.85, metal: 0.1 }),
    edge: std('#3C3A32', { rough: 0.7, metal: 0.3 }),
    net: painted(netting, [128, 128], { rough: 0.95, metal: 0, alpha: true }),
    mule: std(COLOURS.mule, { rough: 0.7, metal: 0.2 }),
    tread: painted(grating, [128, 128], { rough: 0.7, metal: 0.25, alpha: true, metre: true }),
    stringer: std('#3E3C36', { rough: 0.6, metal: 0.4 }),
    rail: std('#8C8F8C', { rough: 0.45, metal: 0.55, flat: false }),  // bare steel
    // The foredeck hall and the bunk.
    hall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.hall), [128, 128], { rough: 0.7, metal: 0.2, bump: 0.006, metre: true }),
    pipe: std('#6B6A62', { rough: 0.5, metal: 0.3, flat: false }),
    blanket: std(COLOURS.blanket, { rough: 0.95 }),
    // The galley.
    galley: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.galley), [128, 128], { rough: 0.85, metal: 0, bump: 0.004, metre: true }),
    whiteWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.white), [128, 128], { rough: 0.55, metal: 0.05, bump: 0.004, metre: true }),
    wood: std(COLOURS.wood, { rough: 0.7, metal: 0 }),
    tin: std('#A6ABAD', { rough: 0.34, metal: 0.75, flat: false }),
    // The infirmary and the common area.
    white: std(COLOURS.white, { rough: 0.5, metal: 0.05 }),
    blue: std(COLOURS.blue, { rough: 0.5, metal: 0.05 }),
    couch: std('#6B4A38', { rough: 0.9 }),
    // The engine room.
    engine: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.engine), [128, 128], { rough: 0.7, metal: 0.2, bump: 0.008, metre: true }),
    copper: std(COLOURS.copper, { rough: 0.42, metal: 0.3, flat: false }),
    brass: std(COLOURS.brass, { rough: 0.4, metal: 0.3, flat: false }),
    canvas: std(COLOURS.canvas, { rough: 0.95 }),
    // The bridge.
    steel: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.steel), [128, 128], { rough: 0.6, metal: 0.2, bump: 0.006, metre: true }),
    panel: std(COLOURS.panel, { rough: 0.6, metal: 0.35 }),
    leather: std('#5A3B28', { rough: 0.75 }),
    // Each room's own surface as the set dressed it (design.md, Lighting and materials). The bay's
    // lattice-braced steel over mesh, and its deck of grey plate with red square panels.
    lattice: painted(latticePlate, [128, 128], { rough: 0.72, metal: 0.35, bump: 0.01, metre: true }),
    mesh: painted(netting, [128, 128], { rough: 0.8, metal: 0.3, alpha: true, metre: true }),
    bayDeck: painted(bayDeck, [256, 256], { rough: 0.8, metal: 0.2, bump: 0.008, metre: true }),
    cable: std('#4A4740', { rough: 0.5, metal: 0.6, flat: false }),
    // The galley's soft cream paint; the foredeck hall's louvres lit white from behind; the aft hall's
    // blue-grey boxed panels; the bunk's amber frosted panes in wooden frames.
    cream: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.cream), [128, 128], { rough: 0.85, metal: 0, bump: 0.003, metre: true }),
    louvre: painted(louvres, [64, 128], { rough: 0.6, metal: 0.2, metre: true }),
    louvreLight: basic('#EEF1EC'),
    blueGrey: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.blueGrey), [128, 128], { rough: 0.7, metal: 0.25, bump: 0.005, metre: true }),
    amber: basic('#D9923C'),
    // The common area's warm tan, the infirmary's white tile and its cyan glow and glass.
    tan: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.tan), [128, 128], { rough: 0.85, metal: 0.05, bump: 0.004, metre: true }),
    tile: painted(tiles, [128, 128], { rough: 0.35, metal: 0.05, metre: true }),
    cyan: basic('#7FE3EE'),
    glass: std('#9FDCE4', { rough: 0.1, metal: 0.1, opacity: 0.32, side: THREE.DoubleSide }),
    // The engine room's ribbed red-brown iron; the bridge's dark grey.
    iron: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.iron), [128, 128], { rough: 0.65, metal: 0.4, bump: 0.01, metre: true }),
    dark: std(COLOURS.dark, { rough: 0.55, metal: 0.45 }),
    bridgeGrey: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.bridgeGrey), [128, 128], { rough: 0.6, metal: 0.3, bump: 0.005, metre: true }),
    // The rim of every oval pressure door.
    rim: std(COLOURS.rim, { rough: 0.55, metal: 0.5, flat: false }),
    // Lamps: a bulb, glowing; a shade and a cage.
    bulb: basic('#FFF1D6'),
    shade: std('#2E2C28', { rough: 0.6, metal: 0.4 }),
    cage: std('#2A2824', { rough: 0.6, metal: 0.3 }),
  };
  // The plain ones worn as what they are, and lit smooth: every heap here carries its own normals.
  for (const [finish, names] of Object.entries(PLAIN)) {
    for (const name of names) {
      shared[name].flatShading = false;
      finished(shared[name], finish);
    }
  }
  return shared;
}

///////////////
// What every room shares
///////////////

// The show's oval pressure door: an opening `wide` by `high` with rounded-square corners, its foot
// on the floor at [x, y, z], in a wall facing `facing` (a yaw, as the plan has it), and the thick
// rim round it `rim` wide and `deep` through the wall, its inner face lining the opening. The rim's
// faces go in `into`; the leaf, if the room shows one, is the room's own. The lower half is squarer
// (`foot`), so the sill runs level across the opening as the show's doors stand on theirs.
function pressurePoint(angle, wide, high, round, foot, grow = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const exponent = 2 / (s < 0 ? foot : round);
  return [(wide / 2 + grow) * Math.sign(c) * Math.abs(c) ** exponent,
    high / 2 + (high / 2 + grow) * Math.sign(s) * Math.abs(s) ** exponent];
}

// The points round a contour asked for in `steps`, grown by `grow`: a doorway's upper half has one
// more between every two, so its arch reads as a curve, and its jambs stay straight from point to
// point. One asked for in under 20 stays as asked: its opening is as wide as the feet need.
function contour({ wide, high, round, foot, steps }, grow = 0) {
  const points = Array.from({ length: steps }, (_, k) => pressurePoint((TAU * k) / steps, wide, high, round, foot, grow));
  if (steps < 20) return points;
  return points.flatMap((p, k) => {
    const q = points[(k + 1) % steps];
    const arch = p[1] >= high / 2 - 1e-6 && q[1] >= high / 2 - 1e-6;
    return arch ? [p, pressurePoint((TAU * (k + 0.5)) / steps, wide, high, round, foot, grow)] : [p];
  });
}

// The same inner contour as oval(), in wall-local coordinates from the middle of the sill.
export function pressureOutline({ wide = 1.2, high = 2.1, round = 3.2, foot = 8, steps = 28 } = {}) {
  return contour({ wide, high, round, foot, steps });
}

export function oval(into, [x, y, z], facing, { wide = 1.2, high = 2.1, rim = 0.16, deep = 0.3, round = 3.2, foot = 8, steps = 28 } = {}) {
  const n = [-Math.sin(facing), 0, -Math.cos(facing)];
  const across = [Math.cos(facing), 0, -Math.sin(facing)];
  const from = into.position.length;
  const r = Math.min(0.022, rim * 0.3, deep * 0.3);  // the edge round the opening, eased
  const [inner, lip, outer] = [0, r, rim].map((grow) => contour({ wide, high, round, foot, steps }, grow));
  const at = ([u, v], off) => [x + across[0] * u + n[0] * off, y + v, z + across[2] * u + n[2] * off];
  for (let k = 0; k < inner.length; k += 1) {
    const next = (k + 1) % inner.length;
    const [p, q] = [inner[k], inner[next]];
    const [u, v] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - high / 2];
    const inward = unit([-u * across[0], -v, -u * across[2]]);
    for (const side of [-1, 1]) {
      const face = n.map((d) => d * side);
      const [front, back] = [side * deep / 2, side * (deep / 2 - r)];
      quad(into, [at(lip[k], front), at(lip[next], front), at(outer[next], front), at(outer[k], front)], face);
      quad(into, [at(p, back), at(q, back), at(lip[next], front), at(lip[k], front)], face.map((d, i) => d + inward[i]));
    }
    quad(into, [at(p, r - deep / 2), at(q, r - deep / 2), at(q, deep / 2 - r), at(p, deep / 2 - r)], inward);
  }
  soften(into, from, 1);
}

// A run of the bay's X-and-diamond lattice: flat bars between two posts a and b ([x, y, z] at their
// feet), `high` tall, in bays `every` long, `bar` wide, standing `off` proud of the wall toward the
// room (`toward`, a unit vector).
export function lattice(into, a, b, high, { every = 1.5, bar = 0.07, off = 0.06, toward = [0, 0, 1] } = {}) {
  const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const count = Math.max(1, Math.round(run / every));
  const point = (k, v) => [a[0] + ((b[0] - a[0]) * k) / count + toward[0] * off, a[1] + v * high, a[2] + ((b[2] - a[2]) * k) / count + toward[2] * off];
  for (let k = 0; k < count; k += 1) {
    const [p0, p1, p2, p3] = [point(k, 0), point(k + 1, 0), point(k + 1, 1), point(k, 1)];
    rod(into, p0, p2, bar / 2, 4);
    rod(into, p1, p3, bar / 2, 4);
    const [l, r] = [point(k, 0.5), point(k + 1, 0.5)];
    const [bottom, top] = [point(k + 0.5, 0), point(k + 0.5, 1)];
    pipe(into, [bottom, r, top, l, bottom], bar / 2, 4);
    rod(into, p0, p3, bar * 0.8, 4);
  }
  rod(into, point(count, 0), point(count, 1), bar * 0.8, 4);
}

// A row of louvre panels along a wall from a to b at heights low to high: the frame, and the slats
// over the light behind them, `toward` the room: into bins.frame, bins.slat and bins.light.
export function louvreWall(bins, a, b, low, high, { every = 0.9, toward = [1, 0, 0] } = {}) {
  const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const count = Math.max(1, Math.round(run / every));
  const at = (k, y, off = 0) => [a[0] + ((b[0] - a[0]) * k) / count + toward[0] * off, y, a[2] + ((b[2] - a[2]) * k) / count + toward[2] * off];
  for (let k = 0; k < count; k += 1) {
    quad(bins.light, [at(k + 0.06, low + 0.06, -0.04), at(k + 0.94, low + 0.06, -0.04), at(k + 0.94, high - 0.06, -0.04), at(k + 0.06, high - 0.06, -0.04)], toward);
    for (let j = 0; j < 9; j += 1) {
      const y = low + 0.1 + ((high - low - 0.2) * (j + 0.5)) / 9;
      quad(bins.slat, [at(k + 0.06, y - 0.035, 0), at(k + 0.94, y - 0.035, 0), at(k + 0.94, y + 0.02, 0.03), at(k + 0.06, y + 0.02, 0.03)], toward);
    }
    rod(bins.frame, at(k, low, 0.02), at(k, high, 0.02), 0.03, 4);
  }
  rod(bins.frame, at(count, low, 0.02), at(count, high, 0.02), 0.03, 4);
}

// A rail of steel tube: stout posts every `every` along the points at height y, a tube rail along
// their tops, `strands` lighter rails between and a diagonal brace across the upper half of each
// bay, kept off the walkway, as the bay's catwalks and stairs have (frames 14, 18, 20). The thin sizes asked for are
// raised to what reads at the bay's distances.
export function cableRail(into, points, y, { high = 1.05, every = 1.4, strands = 3, post = 0.03, cable = 0.01 } = {}) {
  const posts = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p, q] = [points[i], points[i + 1]];
    const run = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const count = Math.max(1, Math.round(run / every));
    for (let k = 0; k < count; k += 1) posts.push([p[0] + ((q[0] - p[0]) * k) / count, p[1] + ((q[1] - p[1]) * k) / count]);
  }
  posts.push(points[points.length - 1]);
  const stout = Math.max(post, 0.04);  // the posts
  const top = 0.035;                   // the top rail
  const line = Math.max(cable, 0.022); // the lighter rails and the brace
  for (const [x, z] of posts) rod(into, [x, y, z], [x, y + high, z], stout, 6);
  for (let i = 0; i < posts.length - 1; i += 1) {
    const [p, q] = [posts[i], posts[i + 1]];
    rod(into, [p[0], y + high, p[1]], [q[0], y + high, q[1]], top, 6);
    for (let j = 1; j < strands; j += 1) {
      const h = y + (high * j) / strands;
      rod(into, [p[0], h, p[1]], [q[0], h, q[1]], line, 5);
    }
    const [lo, hi] = i % 2 ? [p, q] : [q, p];
    rod(into, [lo[0], y + high / 2, lo[1]], [hi[0], y + high, hi[1]], line, 4);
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

// A plain stand-in for the areas of one file, so the ship can be walked before that file builds
// them: each floor of the plan as a plate (a stair as its treads), the hull's lining round it (or,
// for an area named in `bare`, plain walls round its floor), each block as a crate, and the area's
// lamps. Its materials are copies of the shared ones, kept out of the joining serenity.js does, so
// each piece stays a mesh of its own. A file calls this until it builds its own areas.
let standIns = null;
export function blockout({ zones }, areas, prefix, { bare = [] } = {}) {
  standIns ??= Object.fromEntries(Object.entries(surfaces()).map(([name, material]) => [name, material.clone()]));
  for (const area of areas) {
    const zone = zones[area.zone ?? area.id];
    const bins = { deck: bin(), bayWall: bin(), crate: bin(), edge: bin(), tread: bin(), stringer: bin(), rail: bin(), bulb: bin(), shade: bin(), cage: bin() };
    let low = Infinity;
    let high = -Infinity;
    const xs = [];
    const zs = [];
    for (const shape of area.shapes) {
      const points = outline(shape);
      xs.push(...points.map(([x]) => x));
      zs.push(...points.map(([, z]) => z));
      if (shape.floor) {
        const [x0, x1] = [Math.min(...points.map(([x]) => x)), Math.max(...points.map(([x]) => x))];
        const [z0, z1] = [Math.min(...points.map(([, z]) => z)), Math.max(...points.map(([, z]) => z))];
        const ys = [shape.floor((x0 + x1) / 2, z0 + 0.01), shape.floor((x0 + x1) / 2, z1 - 0.01)];
        low = Math.min(low, ...ys);
        high = Math.max(high, ...ys);
        if (Math.abs(ys[1] - ys[0]) > 0.3) {
          const rising = ys[1] > ys[0];
          const foot = [(x0 + x1) / 2, Math.min(...ys), rising ? z0 : z1];
          const head = [(x0 + x1) / 2, Math.max(...ys), rising ? z1 : z0];
          stair(bins, foot, head, x1 - x0, { rails: [false, false] });
        } else {
          plate(bins.deck, points, (ys[0] + ys[1]) / 2);
        }
        continue;
      }
      const y = shape.y ?? 0;
      low = Math.min(low, y);
      high = Math.max(high, y);
      plate(bins.deck, points, y, 1, (shape.holes ?? []).map((hole) => outline(hole)));
    }
    for (const b of area.blocks ?? []) {
      if (b.r !== undefined) cube(bins.crate, b.r * 1.4, 0.9, b.r * 1.4, b.at[0], low + 0.45, b.at[1]);
      else crate(bins, b.half[0] * 2, 0.9, b.half[1] * 2, b.at[0], low, b.at[1]);
    }
    const [z0, z1] = [Math.max(...zs), Math.min(...zs)];
    if (bare.includes(area.id)) {
      const [x0, x1] = [Math.min(...xs) - 0.1, Math.max(...xs) + 0.1];
      const h = 2.3;
      cube(bins.bayWall, x1 - x0, h, 0.05, (x0 + x1) / 2, low + h / 2, z0 + 0.1, ['-w']);
      cube(bins.bayWall, x1 - x0, h, 0.05, (x0 + x1) / 2, low + h / 2, z1 - 0.1, ['+w']);
      cube(bins.bayWall, 0.05, h, z0 - z1 + 0.2, x0, low + h / 2, (z0 + z1) / 2, ['-u']);
      cube(bins.bayWall, 0.05, h, z0 - z1 + 0.2, x1, low + h / 2, (z0 + z1) / 2, ['+u']);
      cube(bins.bayWall, x1 - x0, 0.05, z0 - z1 + 0.2, (x0 + x1) / 2, low + h, (z0 + z1) / 2, ['+v']);
    } else {
      lining(bins.bayWall, z0, z1, { low: low - 0.2, high: high + 3.2, step: 1.5, count: 24 });
    }
    const [sx, sy, sz] = area.spawn.at;
    for (let i = 0; i < area.lights; i += 1) lamp(zone, bins, [sx + (i % 2 ? 1.2 : -1.2) * Math.min(1, i), sy + 2.6, sz - i * 1.5], LAMPS.bay, { power: 1.4, reach: 12 });
    meshes(zone, bins, standIns, `${prefix}-${area.id}-blockout`);
  }
}
