// What every file of the Razor Crest shares: its materials, inside and out, as The Mandalorian
// shows them (bare, worn, dark metal outside, gunmetal to tan-grey in hundreds of mismatched
// plates, streaked and scorched, sooted round its guns and engines, flaking yellow-ochre paint; a
// narrow, dim, olive-black hold of heavy frames and louvred panels lit in pools by round lamps; a
// charcoal cockpit of angular raised panels, amber and red lamps, maroon and grey seats and chrome
// levers), the pieces many small parts are gathered into so each room draws in a few calls, the
// painters for its deck plate, louvres, grime and stencils, the fittings more than one room builds
// (a bulkhead frame, a round lamp), how a display shows the sessions of a space in amber on
// maroon, and the blink of a tell-tale while a session waits on the owner.
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { glyphRow } from '../../../storyboard/looks/kit.js';
import { wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// The hull outside, as the ship file paints it, and the plates and stains laid over it: bare metal
// gone dark, gunmetal to tan-grey, that stays dark in a hangar and in space (frames 01, 05, 10,
// 11, 13); the season-one hull, before the Nevarro repair's coloured patchwork.
export const HULL = {
  hull: '#767672',
  plate: '#666660',
  dark: '#2A2B2D',
  accent: '#B8962E',
  yellow: '#A78A43',                                // the yellow-ochre paint, dull, thin and flaking
  patches: ['#777A79', '#727778', '#75746E', '#7D7A74', '#6E7270'],  // weathered alloy plates
  tarnish: '#4A4845',
  engine: '#3C3A37',                                // the sooted engine drums
  scorch: '#1E1C1A',
  grime: '#4A3E31',
};

// The lamps: the hold's round lamps and the pools they throw, the white strip lamps over the
// doorway, the alcove and the hammock, the freezing chamber at rest and while it freezes and the
// green strip on its frame, the bunk's reading lamp, the cockpit's ceiling lamps and its amber
// console glow, the nose's red lamps, and the engines' burn: a
// white-hot core in a warm halo, a ring of orange-white lamps round each nozzle, and the white rim
// of light round each intake in flight (frames 11, 22, 23).
export const LAMPS = {
  ceiling: '#F4EEDC',
  pool: '#FFF1D6',
  chamber: '#FF9A55',
  freeze: '#BFE6FF',
  chamberStrip: '#6DFF9A',
  bunk: '#FFD9A6',
  overhead: '#F2EEE4',
  console: '#E8A33A',
  strip: '#F2F4F0',
  nose: '#FF3A2A',
  core: '#FFF8EC',
  halo: '#FFD8A8',
  ring: '#FFB878',
  rim: '#F4F8FF',
};

///////////////
// Finishes
///////////////

// What each kind of surface aboard is made of: a photographed set (storyboard/wear/sets) laid over
// the colour it was given, grimed brown as the hold is and lit by the same dim fill, for no surface
// lights itself. The paint is chipped only where boots and hands reach.
const WORN = { ship: 'razorcrest', room: 'room', ahead: 0, tint: '#FFF0DC', dirt: '#3A2C1E', scale: 1.8, grime: 0.45, chips: 0.012, relief: 0.35, bare: '#A39E92', contrast: 1.2, mirror: 0.5, fill: 5 };
const SOFT = { grime: 0.35, chips: 0, relief: 0.12, spread: 0.12, mirror: 0 };
const FINISH = {
  plate: { set: 'steel', setScale: 1.3, setStrength: [0.7, 1.1, 0.7] },
  brushed: { set: 'metal', setScale: 0.45, setStrength: [1.1, 1.6, 0.9] },
  bright: { set: 'metal', setScale: 0.35, setStrength: [0.7, 0.9, 0.8], grime: 0.25, chips: 0, relief: 0.12, mirror: 0.9 },
  plating: { set: 'steel', setScale: 1.1, setStrength: [0.7, 1.1, 0.7], grime: 0.32, chips: 0.006, mirror: 0 },
  tread: { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.5, 0.8], chips: 0.03, low: 0.2 },
  scuffed: { set: 'grit', setScale: 0.8, setStrength: [0.5, 0.9, 0.7], chips: 0.03, low: 0.2 },
  paint: { set: 'painted', setScale: 1.4, setStrength: [0.18, 0.9, 0.6], chips: 0.02 },
  enamel: { set: 'plastic', setScale: 0.5, setStrength: [1.2, 2.5, 1.2], grime: 0.35, chips: 0.004, relief: 0.15 },
  hide: { set: 'leather', setScale: 0.5, setStrength: [0.7, 3, 1.4], ...SOFT },
  cloth: { set: 'canvas', setScale: 0.3, setStrength: [0.9, 2, 1], ...SOFT },
  wood: { set: 'veneer', setScale: 0.5, setStrength: [2.5, 1, 1], ...SOFT },
};

// A material given one of those finishes. A copy of it is a plain copy with the same finish, for a
// room to recolour or to wear its own way.
function finished(material, name) {
  const { metrePlate } = material.userData;
  wear(material, { ...WORN, ...FINISH[name] });
  material.userData.finish = name;
  material.clone = () => {
    const kept = material.userData;
    material.userData = metrePlate ? { metrePlate } : {};
    const copy = new material.constructor().copy(material);
    material.userData = kept;
    return finished(copy, name);
  };
  return material;
}

///////////////
// Batching
///////////////

// Every file builds its room in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each kind of surface (bare metal, matte paint, cloth, chrome, lamps), the
// colour of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
function kindOf(material, shaded) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (metal >= 0.5) [name, r, k] = ['metal', 0.45, 0.6];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.75, 0.05];
  const { finish, wear: worn = {} } = material.userData;
  const make = () => {
    const made = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side });
    if (finish) finished(made, finish);
    if (!shaded) return made;
    // The room's own shade (storyboard/wear/shade.js) stays on what it was given to.
    for (const [part, uniform] of Object.entries(worn)) if (part.startsWith('wearAo')) made.userData.wear[part] = uniform;
    made.defines = { ...made.defines, WEAR_AO: '' };
    return made;
  };
  return { key: `${name}|${finish}|${material.flatShading}|${material.side}|${shaded}`, make };
}
function mergeZone(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !(statics.has(m) || m.userData.shared) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || m.alphaTest || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    const { key, make } = kindOf(m, !!heap.userData.shaded);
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
    const { shaded } = heaps[0].userData;
    if (!shaded && !KINDS.has(key)) KINDS.set(key, make());
    const made = new THREE.Mesh(geometry, shaded ? make() : KINDS.get(key));
    if (shaded) {
      made.userData.shaded = true;
      made.onBeforeRender = heaps[0].onBeforeRender;
    }
    made.name = `razorcrest-${zone.userData.zone}-${key.split('|')[0]}`;
    zone.add(made);
  }
}

export function mergeRooms(scene) {
  const statics = new Set(Object.values(surfaces()));
  for (const zone of scene.children) if (zone.userData.zone) mergeZone(zone, statics);
}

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

// How far a box's edges are eased: a fifth of its thinnest side, at most EASE; a box too thin to
// show it, or no more than a stud, keeps its corners.
const EASE = 0.014;
function easeOf(half) {
  const [thin, mid] = [...half].sort((a, b) => a - b);
  return thin < 0.004 || mid < 0.012 ? 0 : Math.min(EASE, thin * 0.4);
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off
// ('+u', '-u', '+v', '-v', '+w', '-w'). Its edges are eased inside its size: a narrow face along
// each, whose normals run from the one side's to the other's, so a lamp rolls round it. An edge
// beside a face left off stays square, to meet what the box stands against.
export function block(into, c, axes, half, skip = []) {
  const dirs = axes.map(unit);
  const at = (p) => [0, 1, 2].map((d) => c[d] + p[0] * dirs[0][d] + p[1] * dirs[1][d] + p[2] * dirs[2][d]);
  const turned = dirs.map((u, i) => {
    const n = unit(cross(dirs[(i + 1) % 3], dirs[(i + 2) % 3]));
    return dot(n, u) >= 0 ? n : n.map((x) => -x);
  });
  const normal = (axis, side) => turned[axis].map((x) => x * side);
  const drawn = (axis, side) => !skip.includes(`${side > 0 ? '+' : '-'}${'uvw'[axis]}`);
  const r = easeOf(half);
  // How far along `axis` a face reaches toward `side`: short of the end by the eased edge there.
  const reach = (axis, side) => side * (half[axis] - (drawn(axis, side) ? r : 0));
  const SIDES = [-1, 1];
  for (let axis = 0; axis < 3; axis += 1) {
    // Its uvs run along the first of these, then the second.
    const [p, q] = axis === 2 ? [0, 1] : [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of SIDES) {
      if (!drawn(axis, side)) continue;
      const [first, second] = side > 0 ? [p, q] : [q, p];
      const ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const spot = ([i, j]) => {
        const point = [0, 0, 0];
        point[axis] = side * half[axis];
        point[first] = reach(first, i);
        point[second] = reach(second, j);
        return point;
      };
      const points = ends.map(spot);
      quad(into, points.map(at), normal(axis, side), points.map((point) => [first, second].map((d) => 0.5 + point[d] / (2 * half[d] || 1))));
    }
  }
  if (!r) return;
  for (let axis = 0; axis < 3; axis += 1) {
    const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const i of SIDES) {
      for (const j of SIDES) {
        if (!drawn(p, i) || !drawn(q, j)) continue;
        const spot = (onP, end) => {
          const point = [0, 0, 0];
          point[axis] = reach(axis, end);
          point[p] = i * (half[p] - (onP ? 0 : r));
          point[q] = j * (half[q] - (onP ? r : 0));
          return point;
        };
        const [np, nq] = [normal(p, i), normal(q, j)];
        const points = [spot(true, -1), spot(true, 1), spot(false, 1), spot(false, -1)];
        const along = (end) => 0.5 + reach(axis, end) / (2 * half[axis]);
        quad(into, points.map(at), unit(np.map((x, d) => x + nq[d])), [[along(-1), 0], [along(1), 0], [along(1), 0.02], [along(-1), 0.02]], [np, np, nq, nq]);
      }
    }
  }
  for (const i of SIDES) {
    for (const j of SIDES) {
      for (const k of SIDES) {
        const signs = [i, j, k];
        if (!signs.every((side, axis) => drawn(axis, side))) continue;
        const points = [0, 1, 2].map((own) => at(signs.map((side, axis) => side * (half[axis] - (axis === own ? 0 : r)))));
        const normals = signs.map((side, axis) => normal(axis, side));
        const facing = [0, 1, 2].map((d) => normals[0][d] + normals[1][d] + normals[2][d]);
        const order = dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const n of order) {
          into.position.push(...points[n]);
          into.normal.push(...normals[n]);
          into.uv.push(0, 0);
        }
      }
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, with `sides` faces, or more where it is thick enough for them to show;
// one of four or fewer is a bar or a wire, and stays so.
export function rod(into, a, b, radius, asked = 6) {
  const sides = asked <= 4 ? asked : Math.max(asked, radius >= 0.03 ? 16 : radius >= 0.012 ? 10 : 6);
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

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate
// has its flat faces mapped in room metres, so a plate texture keeps one scale on every part.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    // Each triangle whole from the one side, so none is stretched between two round an eased edge.
    const uvs = into.uv;
    for (let i = 0; i < into.position.length / 3; i += 3) {
      const [nx, ny, nz] = [0, 1, 2].map((d) => Math.abs(into.normal[i * 3 + d] + into.normal[i * 3 + 3 + d] + into.normal[i * 3 + 6 + d]));
      const flat = ny > Math.max(nx, nz);
      for (let k = i; k < i + 3; k += 1) {
        uvs[k * 2] = into.position[k * 3 + (nx > nz && !flat ? 2 : 0)];
        uvs[k * 2 + 1] = into.position[k * 3 + (flat ? 2 : 1)];
      }
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// An unseen box round a small control, so it is easier to point at: the ball knob, a switch.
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
// Fittings more than one room builds
///////////////

// A bulkhead frame across the ship at z, as the hold's portal frames stand (frames 35, 44): a heavy
// band `thick` wide round an opening of [x, y] corners (counter-clockwise as x and y run, the edge
// along the deck left open), `depth` fore and aft, each straight run a block lapping the next.
export function portal(into, z, outline, thick = 0.14, depth = 0.18) {
  const n = outline.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % n]];
    if (a[1] <= 0 && b[1] <= 0) continue;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, 0];
    const out = [u[1], -u[0], 0];
    const c = [(a[0] + b[0]) / 2 + (out[0] * thick) / 2, (a[1] + b[1]) / 2 + (out[1] * thick) / 2, z];
    block(into, c, [u, out, [0, 0, 1]], [long / 2 + thick * 0.4, thick / 2, depth / 2]);
  }
}

// A round ceiling lamp, as the hold's frames carry them in their upper corners (frames 35, 44): a
// dark rim and a caged white lens, facing `facing` ([x, y, z]) at `at`. Rim into `rim`, lens into
// `lens` (a lamp material).
export function roundLamp(rim, lens, at, facing, r = 0.09) {
  const n = unit(facing);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(n, side);
  const ring = (radius, lift) => Array.from({ length: 10 }, (_, k) => {
    const t = (k / 10) * TAU;
    return [0, 1, 2].map((d) => at[d] + n[d] * lift + (Math.cos(t) * side[d] + Math.sin(t) * up[d]) * radius);
  });
  const outer = ring(r * 1.35, 0.0);
  const inner = ring(r, 0.035);
  const glass = ring(r * 0.85, 0.03);
  const middle = [0, 1, 2].map((d) => at[d] + n[d] * 0.03);
  for (let k = 0; k < 10; k += 1) {
    const j = (k + 1) % 10;
    quad(rim, [outer[k], outer[j], inner[j], inner[k]], n);
    quad(lens, [glass[k], glass[j], middle, middle], n);
  }
  for (const k of [0, 5]) rod(rim, glass[k], glass[k + 2 < 10 ? k + 2 : 0], 0.006, 3);
}

///////////////
// Painters
///////////////

// A material drawn on a canvas and repeated, finished as what it stands for; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false });
  material.map = map;
  if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  if (o.metre) material.userData.metrePlate = true;
  // Painted metal is plate and drawn cloth is woven; anything else is as it was drawn.
  const metal = o.metal ?? 0.2;
  if (metal >= 0.15) return finished(material, 'plating');
  return material.roughness >= 0.95 ? finished(material, 'cloth') : material;
}

// One metre of the hold's deck: dark diamond plate, scuffed, with the seams of its plates.
export function deckPlate(pen, w, h) {
  pen.fillStyle = '#2E3236';
  pen.fillRect(0, 0, w, h);
  const step = w / 12;
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = col * step + (row % 2 ? step / 2 : 0);
      const y = row * step;
      pen.fillStyle = '#3A3F44';
      pen.save();
      pen.translate(x + step / 2, y + step / 2);
      pen.rotate(row % 2 ? 0.6 : -0.6);
      pen.fillRect(-step * 0.28, -step * 0.07, step * 0.56, step * 0.14);
      pen.restore();
    }
  }
  pen.fillStyle = '#1C1F22';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(20, 22, 24, 0.22)' : 'rgba(150, 156, 160, 0.16)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 9 * hash(i + 77), 1.4);
  }
}

// One metre of the hold's walls: gunmetal plate, its seams, a row of rivets along them, scuffs,
// and grime gathered low. The cockpit's walls are the same plate in a lighter `base`.
export function wallPlate(pen, w, h, base = '#4A4F54') {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(30, 34, 38, 0.18)' : 'rgba(170, 178, 184, 0.12)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 2 + 18 * hash(i + 5), 1.2);
  }
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = 'rgba(190, 196, 200, 0.2)';
  pen.fillRect(0, 3, w, 1);
  pen.fillStyle = '#6A7076';
  for (let k = 0; k < 8; k += 1) {
    pen.beginPath();
    pen.arc(8, 8 + (k * h) / 8, 2.2, 0, TAU);
    pen.arc(8 + (k * w) / 8, 8, 2.2, 0, TAU);
    pen.fill();
  }
  grime(pen, w, h, 0.55, 10, 61);
}

// One metre of the olive-grey panels between the frames: quilted with shallow dimples in rows,
// edged, stained.
export function panelPlate(pen, w, h) {
  pen.fillStyle = '#5A5C52';
  pen.fillRect(0, 0, w, h);
  const step = w / 6;
  for (let r = 0; r < 6; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const [x, y] = [c * step + step / 2, r * step + step / 2];
      const dent = pen.createRadialGradient(x - 3, y - 3, 1, x, y, step * 0.42);
      dent.addColorStop(0, 'rgba(150, 152, 138, 0.35)');
      dent.addColorStop(0.6, 'rgba(60, 62, 54, 0.1)');
      dent.addColorStop(1, 'rgba(30, 32, 28, 0.35)');
      pen.fillStyle = dent;
      pen.fillRect(x - step / 2, y - step / 2, step, step);
    }
  }
  pen.strokeStyle = 'rgba(28, 30, 26, 0.6)';
  pen.lineWidth = 3;
  pen.strokeRect(1, 1, w - 2, h - 2);
  grime(pen, w, h, 0.4, 12, 83);
}

// The worn strip down the middle of the deck where boots go: smoother, lighter metal.
export function wornPlate(pen, w, h) {
  deckPlate(pen, w, h);
  pen.fillStyle = 'rgba(58, 64, 70, 0.72)';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i += 1) {
    pen.fillStyle = 'rgba(120, 126, 132, 0.18)';
    pen.fillRect(w * hash(i + 900), h * hash(i + 1300), 2 + 12 * hash(i + 1700), 1.2);
  }
}

// One metre of the hold's louvred wall panels between the frames: dark olive-black slats, each lit
// along its upper lip and shadowed under it, in a recessed frame, grimed low (frames 35, 44).
export function louvrePlate(pen, w, h) {
  pen.fillStyle = '#22241F';
  pen.fillRect(0, 0, w, h);
  const rows = 14;
  const step = h / rows;
  for (let r = 0; r < rows; r += 1) {
    const y = r * step;
    pen.fillStyle = '#34362F';
    pen.fillRect(w * 0.08, y + step * 0.18, w * 0.84, step * 0.5);
    pen.fillStyle = 'rgba(170, 172, 150, 0.16)';
    pen.fillRect(w * 0.08, y + step * 0.18, w * 0.84, step * 0.08);
    pen.fillStyle = 'rgba(8, 9, 8, 0.6)';
    pen.fillRect(w * 0.08, y + step * 0.68, w * 0.84, step * 0.22);
  }
  pen.strokeStyle = '#191A17';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(w * 0.04, 0, w * 0.92, h);
  grime(pen, w, h, 0.55, 12, 141);
}

// Grime: smudges and runs over the lower part of a surface, from `from` of the way down.
export function grime(pen, w, h, from = 0.6, count = 18, seed = 0) {
  for (let i = 0; i < count; i += 1) {
    const x = w * hash(seed + i * 2.9 + 0.3);
    const y = h * (from + (1 - from) * hash(seed + i * 4.1 + 0.7));
    const r = w * (0.02 + 0.06 * hash(seed + i * 6.3));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, `rgba(48, 40, 30, ${0.16 + 0.2 * hash(seed + i * 1.7)})`);
    stain.addColorStop(1, 'rgba(48, 40, 30, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Streaks running aft from the seams of a side of the hull, each fading as it goes. `aft` is
// which way aft lies across the canvas: 1 to the right, -1 to the left.
export function streaks(pen, w, h, aft = 1, seed = 0) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 46; i += 1) {
    const long = w * (0.06 + 0.22 * hash(seed + i * 3.1));
    const start = w * hash(seed + i * 5.3);
    const y = h * (0.05 + 0.9 * hash(seed + i * 7.7));
    const tall = 1 + 3 * hash(seed + i * 9.1);
    const end = start + aft * long;
    const run = pen.createLinearGradient(start, 0, end, 0);
    run.addColorStop(0, `rgba(107, 83, 64, ${0.18 + 0.14 * hash(seed + i)})`);
    run.addColorStop(1, 'rgba(107, 83, 64, 0)');
    pen.fillStyle = run;
    pen.fillRect(Math.min(start, end), y, long, tall);
  }
}

// A stencil: a row of the galaxy's script and a rule under it, in `ink`.
export function stencil(pen, w, h, seed = 7, ink = '#2B2F33') {
  glyphRow(pen, w * 0.04, h * 0.18, 5, h * 0.42, ink, seed);
  pen.fillStyle = ink;
  pen.fillRect(w * 0.04, h * 0.78, w * 0.92, h * 0.08);
}

// A stripe of the hull's yellow, worn: the paint, scuffed darker in streaks, with chips flaked off
// it down to the bare metal (cut out, so the hull shows through) heaviest along its edges.
// `chips` adds more flaking; `clear` empties the canvas first.
export function flaking(pen, w, h, seed = 0, chips = 0, clear = true) {
  if (clear) pen.clearRect(0, 0, w, h);
  pen.fillStyle = HULL.yellow;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(120, 88, 30, ${0.08 + 0.12 * hash(seed + i * 1.9)})`;
    pen.fillRect(w * hash(seed + i * 3.7), h * hash(seed + i * 5.1), w * (0.05 + 0.2 * hash(seed + i * 2.3)), 1 + h * 0.04 * hash(seed + i));
  }
  pen.save();
  pen.globalCompositeOperation = 'destination-out';
  const count = Math.round((60 + 160 * chips) * (w / h) / 4);
  for (let i = 0; i < count; i += 1) {
    const edge = hash(seed + i * 7.3) < 0.55;
    const x = w * hash(seed + i * 4.9);
    const y = edge ? (hash(seed + i * 8.1) < 0.5 ? h * 0.1 * hash(seed + i * 9.7) : h * (1 - 0.1 * hash(seed + i * 9.7))) : h * hash(seed + i * 6.7);
    const r = h * (0.02 + (edge ? 0.07 : 0.05) * hash(seed + i * 3.3));
    pen.beginPath();
    pen.ellipse(x, y, r * (1.2 + hash(seed + i * 2.1)), r, hash(seed + i) * Math.PI, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
}

// The cargo net: a diamond mesh of olive cords on nothing, cut out by alphaTest.
export function netting() {
  const map = canvasTex(128, 128, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = '#4B4A3A';
    pen.lineWidth = 5;
    for (let k = -1; k <= 2; k += 1) {
      pen.beginPath();
      pen.moveTo(k * w / 2, 0);
      pen.lineTo(k * w / 2 + w, h);
      pen.moveTo(k * w / 2 + w, 0);
      pen.lineTo(k * w / 2, h);
      pen.stroke();
    }
    pen.fillStyle = '#3C3B2E';
    for (const [x, y] of [[0, 0], [w / 2, h / 2], [w, 0], [0, h], [w, h]]) pen.fillRect(x - 5, y - 5, 10, 10);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std('#FFFFFF', { rough: 0.95, flat: false });
  material.map = map;
  material.alphaTest = 0.5;
  material.side = THREE.DoubleSide;
  return material;
}

// Soot that fades along a sleeve round a gun's muzzle or an engine's nozzle: dark, see-through,
// heaviest at the end of the uv's v = 0.
export function soot(opacity = 0.6) {
  const fade = canvasTex(4, 64, (pen, w, h) => {
    const run = pen.createLinearGradient(0, 0, 0, h);
    run.addColorStop(0, 'rgb(0, 0, 0)');
    run.addColorStop(0.55, 'rgb(90, 90, 90)');
    run.addColorStop(1, 'rgb(255, 255, 255)');
    pen.fillStyle = run;
    pen.fillRect(0, 0, w, h);
  });
  fade.colorSpace = THREE.NoColorSpace;
  const material = std(HULL.scorch, { rough: 0.95, opacity, flat: false });
  material.alphaMap = fade;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  return material;
}

///////////////
// The inside
///////////////

// The finish of each shared material; the lamps, the net and the child's skin and eyes have none.
const SURFACES = {
  plate: 'wall panel olive louvre cabWall pramMetal relief carbonite slabBox bronze bronzeRelief recess',
  brushed: 'rib pipe copper frame rim charcoal raised console grille rifle leverMetal chamber pramRim',
  bright: 'chrome amban',
  tread: 'deck',
  scuffed: 'worn',
  paint: 'crate crateLight redCase lockerOut lockerIn lockerLit hazard bunkWall',
  enamel: 'pramShell bowl cable',
  hide: 'leather maroon greyPad pramLining',
  cloth: 'blanket childRobe quilt cover rope strapping',
  wood: 'stock',
};

// The materials of the inside, made once and shared by every file.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    // The hold.
    wall: painted(wallPlate, [128, 128], { rough: 0.68, metal: 0.35, bump: 0.008, metre: true }),
    panel: painted(panelPlate, [128, 128], { rough: 0.74, metal: 0.25, bump: 0.02, metre: true }),
    rib: std('#33373C', { rough: 0.7, metal: 0.35 }),
    deck: painted(deckPlate, [192, 192], { rough: 0.82, metal: 0.4, bump: 0.012, metre: true }),
    worn: painted(wornPlate, [192, 192], { rough: 0.7, metal: 0.45, metre: true }),
    pipe: std('#6B6F72', { rough: 0.5, metal: 0.5, flat: false }),
    copper: std('#8A5A3C', { rough: 0.45, metal: 0.7, flat: false }),
    net: netting(),
    crate: std('#4F565C', { rough: 0.8, metal: 0.2 }),
    crateLight: std('#5E656C', { rough: 0.8, metal: 0.2 }),
    carbonite: std('#4C5258', { rough: 0.62, metal: 0.5 }),
    relief: std('#5A6066', { rough: 0.6, metal: 0.5, flat: false }),
    slabBox: std('#2B2F33', { rough: 0.6, metal: 0.4 }),
    lampGreen: basic('#6DFFA8'),
    lampRed: basic('#FF5A36'),
    chamber: std('#7A8086', { rough: 0.4, metal: 0.7 }),
    chamberGlow: basic('#FFB15A'),
    lockerOut: std('#3A3E43', { rough: 0.6, metal: 0.45 }),
    lockerIn: std('#2C3034', { rough: 0.7, metal: 0.3 }),
    rifle: std('#1E2124', { rough: 0.55, metal: 0.45 }),
    amban: std('#9A9EA2', { rough: 0.3, metal: 0.8 }),
    stock: std('#6B4A33', { rough: 0.7 }),
    pramShell: std('#D8DCDF', { rough: 0.3, metal: 0.3, flat: false }),
    pramRim: std('#8C9196', { rough: 0.4, metal: 0.6 }),
    blanket: std('#B49A74', { rough: 0.95 }),
    childSkin: std('#8AA36A', { rough: 0.7, flat: false }),
    childRobe: std('#A08A66', { rough: 0.95, flat: false }),
    childEyes: std('#0E0C0A', { rough: 0.2, metal: 0.2, flat: false }),
    strip: basic(LAMPS.strip),
    hazard: painted((pen, w, h) => {
      pen.fillStyle = '#2A2C2E';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#B8923E';
      for (let x = -h; x < w + h; x += h * 2) {
        pen.beginPath();
        pen.moveTo(x, h);
        pen.lineTo(x + h, 0);
        pen.lineTo(x + h * 1.8, 0);
        pen.lineTo(x + h * 0.8, h);
        pen.fill();
      }
      grime(pen, w, h, 0, 10, 3);
    }, [256, 32], { rough: 0.8, metal: 0.25 }),
    // The bunk.
    quilt: std('#3B3A36', { rough: 0.95 }),
    cover: std('#6E6A60', { rough: 0.95 }),
    bunkWall: std('#43474B', { rough: 0.7, metal: 0.3 }),
    // The cockpit.
    console: std('#3A3E43', { rough: 0.6, metal: 0.4 }),
    cabWall: painted((pen, w, h) => wallPlate(pen, w, h, '#6E747A'), [128, 128], { rough: 0.55, metal: 0.4, bump: 0.008, metre: true }),
    leather: std('#4A3A2C', { rough: 0.8 }),
    chrome: std('#D9DDE1', { rough: 0.15, metal: 0.95, flat: false }),
    // The rebuilt rooms (see plan.js). The hold and the alcove: the heavy frames, the louvred
    // panels between them, the olive-black plate of their ceilings and bulkheads, the round lamps'
    // rims and lenses, the white strip lamps, the octagonal rim of the deck hatch, rope nets and
    // dark woven strapping, the red case, the refresher's grey bowl, carbonite and its relief, the
    // freezing chamber's dark recess and its green strip, the locker's lit inside.
    frame: std('#3B3E39', { rough: 0.62, metal: 0.45 }),
    louvre: painted(louvrePlate, [128, 256], { rough: 0.8, metal: 0.3, bump: 0.015, metre: true }),
    olive: painted((pen, w, h) => wallPlate(pen, w, h, '#30322C'), [128, 128], { rough: 0.72, metal: 0.35, bump: 0.008, metre: true }),
    rim: std('#1E201D', { rough: 0.5, metal: 0.6 }),
    lens: basic(LAMPS.ceiling),
    whiteStrip: basic(LAMPS.strip),
    hatchRim: basic('#E6F0F4'),
    rope: std('#5E5642', { rough: 0.97, flat: false }),
    strapping: std('#2A2723', { rough: 0.95, flat: false }),
    redCase: std('#7A231C', { rough: 0.55, metal: 0.25 }),
    bowl: std('#8E9296', { rough: 0.35, metal: 0.5, flat: false }),
    bronze: std('#4A4238', { rough: 0.55, metal: 0.55 }),
    bronzeRelief: std('#55493B', { rough: 0.5, metal: 0.55, flat: false }),
    recess: std('#1A1C1B', { rough: 0.85, metal: 0.2 }),
    greenStrip: basic(LAMPS.chamberStrip),
    lockerLit: std('#C8C2B2', { rough: 0.7, metal: 0.1 }),
    lockerGlow: basic('#FFF2DA'),
    // The rebuilt cockpit: charcoal panels and the darker angular raised ones of its back wall,
    // maroon and grey seat padding, the pram's grey metal shell and dark padded lining, the nav
    // screen's maroon, the lit keys (red, blue, white) and amber lamps, the mesh grille, and the
    // crawlspace's red cables.
    charcoal: std('#26282B', { rough: 0.7, metal: 0.35 }),
    raised: std('#303337', { rough: 0.6, metal: 0.4 }),
    maroon: std('#5C2226', { rough: 0.85, flat: false }),
    greyPad: std('#6A6C6E', { rough: 0.9, flat: false }),
    pramMetal: painted((pen, w, h) => wallPlate(pen, w, h, '#62645E'), [128, 128], { rough: 0.96, metal: 0.17, bump: 0.002 }),
    leverMetal: std('#3A3C3F', { rough: 0.35, metal: 0.75, flat: false }),
    pramLining: std('#2B2522', { rough: 0.95, flat: false }),
    screenMaroon: basic('#3A0E14'),
    amberLamp: basic('#F0A63A'),
    redKey: basic('#FF3A2A'),
    blueKey: basic('#3A7BFF'),
    whiteKey: basic('#EDEDE6'),
    grille: std('#1A1B1D', { rough: 0.6, metal: 0.5 }),
    cable: std('#9A1E18', { rough: 0.55, metal: 0.1, flat: false }),
  };
  // Every part carries its own normals, so its eased edges are drawn smooth.
  for (const [finish, names] of Object.entries(SURFACES)) {
    for (const name of names.split(' ')) {
      shared[name].flatShading = false;
      finished(shared[name], finish).userData.shared = true;
    }
  }
  return shared;
}

// The colours of a display aboard: amber on maroon, as the nav screen shows its planet and lists
// (frame 30), lavender for its jump grid (frame 34), red for a warning. `ink` is the list's amber.
export const DISPLAY = { ink: '#F0A63A', back: '#2A0A0E', plate: '#3A0E14', amber: '#E8A33A', red: '#FF4B3E', grid: '#B9A6E8' };

// A list of the sessions on a display, amber on maroon: a title, then each session, whoever needs
// the owner first, with its state's lamp, its name and its state's word, as many as fit; or how to
// start a space when none is berthed. `drive` is what idle is handed; `pen` a canvas w by h pixels.
export function sessionList(pen, w, h, drive = {}, title = 'BOUNTIES') {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(240, 166, 58, 0.35)';
  pen.lineWidth = Math.max(1, h * 0.006);
  pen.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h - h * 0.04);
  const head = Math.round(h * 0.11);
  text(pen, title, w * 0.05, h * 0.05 + head, { font: `700 ${head}px ${FACE}`, color: DISPLAY.ink, track: '2px' });
  pen.fillStyle = DISPLAY.ink;
  pen.fillRect(w * 0.05, h * 0.2, w * 0.9, Math.max(1, h * 0.008));
  const list = ranked(drive.sessions);
  if (drive.empty || !list.length) {
    const size = Math.round(h * 0.09);
    EMPTY.forEach((line, i) => text(pen, line, w * 0.05, h * 0.36 + i * size * 1.4, { font: `600 ${size}px ${FACE}`, color: DISPLAY.ink }));
    return;
  }
  const rows = Math.min(list.length, 6);
  const row = (h * 0.74) / Math.max(4, rows);
  list.slice(0, rows).forEach((entry, i) => {
    const mid = h * 0.24 + row * (i + 0.5);
    const size = Math.round(row * 0.5);
    pen.fillStyle = STATE[entry.status] ?? STATE.unknown;
    pen.beginPath();
    pen.arc(w * 0.07, mid, row * 0.16, 0, TAU);
    pen.fill();
    const name = String(entry.name ?? entry.key ?? '');
    text(pen, name, w * 0.12, mid + size * 0.35, { font: fitFont(pen, name, w * 0.55, size, FACE, 600), color: DISPLAY.ink });
    text(pen, WORD[entry.status] ?? String(entry.status ?? '').toUpperCase(), w * 0.95, mid + size * 0.3, { font: `700 ${Math.round(size * 0.72)}px ${FACE}`, color: STATE[entry.status] ?? DISPLAY.ink, align: 'right' });
  });
}

///////////////
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const EMPTY = ['No space yet:', 'press Shift N'];

// The sessions, whoever needs the owner first.
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));

// A key string for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

///////////////
// Waiting on the owner
///////////////

// Whether a red tell-tale is lit at time t: steady off while nothing waits, blinking about twice a
// second while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;
