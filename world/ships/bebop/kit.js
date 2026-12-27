// What every file of the Bebop's inside shares: its materials, as the series drew a working trawler
// lived in by bounty hunters (design.md, "Lighting and materials": the hangar's ribbed olive-khaki
// vault and grey plate floor, grey pipe rails, the bridge's mustard consoles and blue screens, the
// pathway's blue-lit dark hoops, the living room's brown panelled walls, grey-blue tiles, brass and
// wood rails, the red bulkhead of the airlock), the heaps many small parts are gathered into so each
// room draws in a few calls, the join of those heaps zone by zone, and the makers for what recurs:
// riveted wall panels with ribs, a barrel vault on ribs, a pipe run on clamps, a rail with
// stanchions, a steel stair with treads and stringers, a doorway with jambs and a sill, a round
// doorway or porthole, an octagonal hatch frame, a spoked wheel, the bridge's window panes, a round
// gauge, a row of toggles, and how a screen shows the sessions of a space, and the blink of a
// tell-tale while a session waits on the owner.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { palette, wear } from '../../../storyboard/shipkit.js';
import { PANES, BAY, BAY_NOTCH, NOSE } from './plan.js';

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

// The inside, as the series painted it.
export const COLOURS = {
  deck: '#5B605C',        // the hangar's steel deck plate
  hangarWall: '#4D5953',  // its riveted grey-green walls
  rib: '#3A423E',         // heavy ribs and frames
  bridge: '#55625C',      // the bridge's grey-green
  panel: '#262D2A',       // dark panel faces
  leather: '#B08433',     // the bridge's worn mustard seats
  living: '#2F5953',      // the living room's teal-green walls
  floor: '#4A5A56',       // its grey-teal steel floor
  galley: '#2E3A54',      // the kitchen's dark blue steel
  pipe: '#6A706A',        // exposed pipes
  clamp: '#2E3330',
  rust: '#7A4A30',        // rust weeping at the seams
  hazard: '#D9A21B',      // the yellow of the black-and-yellow, and the jambs
  ink: '#1C1C1A',         // the black of it, and stencils
  couch: '#D8AF3A',       // the faded mustard couch
  couchShade: '#BE9530',  // its worn cushions
  tape: '#9A968C',        // the tape over its tears
  wood: '#5A4632',        // the scuffed table
  tvBeige: '#B9AE94',     // the old CRT set
  pot: '#2F4A6A',         // the bonsai's blue glazed pot
  ein: '#C98A43',         // Ein's tan-orange back
  einWhite: '#EEE6D6',    // his chest, legs and muzzle
  blanket: '#4E6B3E',     // his worn green blanket
  steel: '#8A9090',       // bare steel counters
  range: '#4A4838',       // the domed range, dark olive steel
  swordfish: '#C42F25',   // the Swordfish II's red
  cream: '#D9D3C4',       // its cream panels
  khaki: '#8A8552',       // olive-khaki: crates, the hoist's gear case
  grey: '#5E6258',        // and a working grey
  hhBody: '#C9C6BA',      // the Hammerhead's light grey
  hhYellow: '#D8A43A',    // its yellow: the boom, the block, the panels
  hhUnder: '#6E716C',     // its dark grey keel, pylons and joints
  gauge: '#E2D9BE',       // a gauge's cream face
  crt: '#59D27A',         // green screens
  screen: '#060C08',      // a screen switched off
  amber: '#FFB627',
  red: '#FF3B2E',
  // The rebuilt rooms, read from the frames (design.md).
  vault: '#6F6A48',       // the hangar's olive-khaki vault (frames 16, 19, 22)
  vaultRib: '#55513A',    // its ribs
  plate: '#5C5F5A',       // its grey plate floor
  railGrey: '#8E918C',    // grey pipe rails and the catwalk's frame (frame 21)
  lilac: '#8D8597',       // the gate's slats and the flight deck's planking (frames 09, 15)
  mustard: '#B8902E',     // the bridge's consoles and the living room's stair rails (frames 25, 26, 31)
  helmSeat: '#5A3A26',    // the helm's tall brown padded seat (frame 25)
  screenBlue: '#7FB6E8',  // the bridge's blue screens and the grid display (frames 23, 26)
  stool: '#B0322A',       // the red-seated stool
  tube: '#1E2A3A',        // the pathway's dark blue hoops (frame 36)
  tubeLight: '#9CC8FF',   // its light slits
  brown: '#5E4232',       // the living room's brown panelled walls (frames 29, 32)
  tile: '#56606A',        // its grey-blue floor tiles
  brass: '#B8963E',       // the platform's brass tube rail (frame 32)
  woodRail: '#7A5534',    // the gallery's wooden rail and stair (frames 34, 35)
  couchYellow: '#C9A23A', // the couches (frame 29)
  cabinet: '#6E7174',     // the built-in grey cabinets
  bulkhead: '#8A2A24',    // the airlock's red bulkhead (frame 40)
  hatchGrey: '#7C807E',   // round and octagonal hatches (frames 37, 38, 39, 40)
};

// The lamps of the inside.
export const LAMPS = {
  sodium: '#FFC874',  // the hangar's work lamps
  helm: '#FFD9A8',    // over the helm, the seat light
  cool: '#CFE0E8',    // over the bridge's forward consoles
  warm: '#FFD48A',    // the pendant over the table, the bridge's aft door
  strip: '#E8F0E0',   // the pathway's strips, the kitchen's fluorescent tube
  flame: '#7FC8FF',   // the stove's blowtorch flame
  gate: '#F2D36B',    // the wash of gate space through the windows
  bank: '#FFF0D0',    // the hangar's overhead bank of round lamps
  blue: '#8FB8FF',    // the pathway's blue light
  pool: '#FFD9A0',    // the one warm pool over the couches
  teal: '#5FC8B8',    // the teal spill at the living room's edges
};

///////////////
// Grain
///////////////

// What each kind of surface wears (storyboard/wear): a photographed set laid over its own colour, and
// how soiled and how worn through it is. She is a working trawler: paint is grimed and chipped to the
// metal, hides are creased, and only what is eaten off is kept clean.
palette('bebop', {
  sky: new THREE.Color('#4A4640').multiplyScalar(1.8),
  ground: new THREE.Color('#33271C').multiplyScalar(1.5),
  ahead: new THREE.Color('#000000'),
});
const WORN = { ship: 'bebop', room: 'room', ahead: 0, dirt: '#4A2C16', bare: '#9A948C', scale: 2, contrast: 1.4 };
const GRAINS = {
  paint: { set: 'painted', setScale: 1.1, setStrength: [0.05, 0.6, 0.6], grime: 0.65, chips: 0.025, relief: 0.35, mirror: 0.25 },
  plating: { set: 'steel', setScale: 1.4, setStrength: [0.5, 1.2, 0.8], grime: 0.6, chips: 0.02, relief: 0.4 },
  metal: { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2], grime: 0.4, chips: 0, relief: 0.2, mirror: 0.6 },
  tread: { set: 'plate', setScale: 0.6, setStrength: [0.8, 1.6, 0.9], grime: 0.7, chips: 0.03, relief: 0.2, mirror: 0.3 },
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1, 3, 1.4], grime: 0.4, chips: 0.012, relief: 0.2, mirror: 0.35 },
  clean: { set: 'plastic', setScale: 0.6, setStrength: [0.8, 2, 1.2], grime: 0.1, chips: 0, relief: 0, mirror: 0.35 },
  hide: { set: 'leather', setScale: 0.5, setStrength: [0.9, 6, 3], grime: 0.4, chips: 0, relief: 0.12, spread: 0.15, mirror: 0.2 },
  cloth: { set: 'canvas', setScale: 0.3, setStrength: [0.9, 1.6, 0.8], grime: 0.4, chips: 0, relief: 0 },
  wood: { set: 'veneer', setScale: 0.9, setStrength: [5, 1.4, 1.6], grime: 0.5, chips: 0, relief: 0.2, mirror: 0.15 },
  plain: { grime: 0.2, chips: 0, relief: 0 },
};
// The grain of each material by its name in the files that build with it; one not listed takes the
// grain of its finish (kindOf).
const GRAIN_OF = {};
for (const [grain, names] of Object.entries({
  paint: 'rib vaultRib vault jamb sill stringer nosing drum swordfish cream khaki grey hhBody hhYellow hhUnder clamp pipe panel lilac mustard tube bulkhead hatchGrey cabinet range roundFrame doorBlue doorDark steelWall dark red blue tile',
  plating: 'ceiling',
  metal: 'steel engine counter brass brassEdge chrome railGrey rail tableGrey tableEdge cabTop grate cans',
  tread: 'tread step',
  enamel: 'shell tvBeige tvGrey fridge formica laptop key pot shade black',
  clean: 'mug plateWhite jar ashtray pepperGreen pepperRed stem',
  hide: 'leather helmSeat stool couch couchShade couchYellow vinyl',
  cloth: 'blanket tape',
  wood: 'wood woodRail brown beam trim tray',
  plain: 'ein einWhite hose rubber paper cardBack butt soil leaf leafLight bark',
})) for (const name of names.split(' ')) GRAIN_OF[name] = grain;

// A material worn in one of the grains above. The wear is kept out of what a copy of the material
// takes along: a room that wears its own copy starts from the plain one.
function grained(material, grain) {
  wear(material, { ...WORN, ...GRAINS[grain] });
  const { wear: own } = material.userData;
  if (own) Object.defineProperty(material.userData, 'wear', { value: own, enumerable: false, writable: true, configurable: true });
  return material;
}

///////////////
// Batching
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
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

// How far a box of half sizes `half` is eased at its edges: a slim part by a third of its half
// thickness, a stout one by two and a half centimetres at most; a sliver or a stud stays a plain box.
function easeOf(half) {
  const thin = Math.min(...half);
  return thin < 0.006 || Math.max(...half) < 0.03 ? 0 : Math.min(0.025, thin * 0.36);
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges are eased inside those sizes and carry the normals of the
// faces they join, so the light rolls round them; an edge of a face left off stays square, since the
// box stands against something there.
export function block(into, c, axes, half, skip = []) {
  const dirs = axes.map(unit);
  const ease = easeOf(half);
  const off = (d, s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[d]}`);
  const normal = (d, s) => dirs[d].map((x) => x * s);
  // The corner of face `d` nearest the box's corner `signs`, drawn in from the eased edges round it.
  const corner = (d, signs) => {
    const along = signs.map((s, k) => s * (half[k] - (k === d || off(k, s) ? 0 : ease)));
    return [0, 1, 2].map((k) => c[k] + along[0] * dirs[0][k] + along[1] * dirs[1][k] + along[2] * dirs[2][k]);
  };
  const faces = [
    [0, 1, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
    [1, 1, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
    [1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
    [2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
    [2, -1, [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
  ];
  for (const [d, s, corners] of faces) if (!off(d, s)) quad(into, corners.map((signs) => corner(d, signs)), normal(d, s));
  if (!ease) return;
  // The twelve edges, then the eight corners.
  for (const [d, e, f] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const s of [-1, 1]) {
      for (const r of [-1, 1]) {
        if (off(d, s) || off(e, r)) continue;
        const end = (g) => [0, 1, 2].map((k) => (k === d ? s : k === e ? r : g));
        const [a, b] = [normal(d, s), normal(e, r)];
        quad(into, [corner(d, end(-1)), corner(d, end(1)), corner(e, end(1)), corner(e, end(-1))], add(a, b), undefined, [a, a, b, b]);
      }
    }
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (const k of [-1, 1]) {
        const signs = [i, j, k];
        if (signs.some((s, d) => off(d, s))) continue;
        const points = signs.map((_, d) => corner(d, signs));
        const normals = signs.map((s, d) => normal(d, s));
        const out = add(add(normals[0], normals[1]), normals[2]);
        const order = dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), out) >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const d of order) {
          into.position.push(...points[d]);
          into.normal.push(...normals[d]);
          into.uv.push(0, 0);
        }
      }
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// How many faces go round a rod of this radius, so it reads as turned: `sides` or more.
const roundOf = (radius, sides) => Math.max(sides, radius >= 0.08 ? 20 : radius >= 0.03 ? 14 : radius >= 0.012 ? 10 : sides);

// A round rod from a to b, with `sides` faces or more: a pipe, a rail, a rung. `ends`: the plane each
// end is cut on, by its normal, for a pipe that turns there; square across when not given.
export function rod(into, a, b, radius, sides = 6, ends = []) {
  const count = roundOf(radius, sides);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  const at = (end, out, cut) => {
    const slide = cut ? -(dot(out, cut) * radius) / dot(axis, cut) : 0;
    return [0, 1, 2].map((d) => end[d] + out[d] * radius + axis[d] * slide);
  };
  for (let k = 0; k < count; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / count) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [at(a, ring[0], ends[0]), at(b, ring[0], ends[1]), at(b, ring[1], ends[1]), at(a, ring[1], ends[0])];
    quad(into, corners, unit(add(ring[0], ring[1])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A rod along a run of points, its lengths mitred into each other where it turns.
export function pipe(into, points, radius, sides = 6) {
  const cuts = points.map((point, i) => {
    if (!i || i === points.length - 1) return null;
    const [before, after] = [sub(point, points[i - 1]), sub(points[i + 1], point)];
    // A length too short for the cut, or a turn back on itself, keeps its square end.
    if (Math.min(Math.hypot(...before), Math.hypot(...after)) < radius * 2 || dot(unit(before), unit(after)) < -0.2) return null;
    return unit(add(unit(before), unit(after)));
  });
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides, [cuts[i], cuts[i + 1]]);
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
      const [nx, ny, nz] = into.normal.slice(j, j + 3).map(Math.abs);
      const flat = ny > Math.max(nx, nz);
      uvs[i * 2] = into.position[j + (nx > nz && !flat ? 2 : 0)];
      uvs[i * 2 + 1] = into.position[j + (flat ? 2 : 1)];
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  // Every heap carries the normals its parts are meant to be lit by, eased edges and round rods with them.
  if (material.isMeshStandardMaterial) material.flatShading = false;
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `bebop-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `bebop-${prefix}-${name}`);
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
// 'x'), from `from` to `to` along it and `low` to `high`, with rectangular `holes` [[a0, a1, y0, y1],
// ...] cut out of it: doorways, hatches, the gate.
export function wall(into, { across = 'z', at, from, to, low, high, facing, holes = [] }) {
  const shape = new THREE.Shape([[from, low], [to, low], [to, high], [from, high]].map(([a, y]) => new THREE.Vector2(a, y)));
  for (const [a0, a1, y0, y1] of holes) shape.holes.push(new THREE.Path([[a0, y0], [a1, y0], [a1, y1], [a0, y1]].map(([a, y]) => new THREE.Vector2(a, y))));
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
// Makers
///////////////

// A riveted wall as `wall` has it, and over it the heavy ribs a trawler's hold is framed on: a rib
// every `every` metres along it, `deep` proud of the wall and `wide` across, standing from `low` to
// `high`, skipping any that would cross a hole. Ribs go into `ribs`, each without the face it stands
// on, which lies in the wall's plane and would fight the room on the wall's far side for its pixels.
export function ribbedWall(into, ribs, spec, { every = 1.6, deep = 0.14, wide = 0.18 } = {}) {
  wall(into, spec);
  const { across, at, from, to, low, high, facing, holes = [] } = spec;
  const [a0, a1] = [Math.min(from, to), Math.max(from, to)];
  const count = Math.max(1, Math.round((a1 - a0) / every));
  for (let i = 0; i <= count; i += 1) {
    const a = a0 + ((a1 - a0) * i) / count;
    if (holes.some(([h0, h1]) => a > Math.min(h0, h1) - wide && a < Math.max(h0, h1) + wide)) continue;
    const off = at + (facing * deep) / 2;
    if (across === 'z') cube(ribs, wide, high - low, deep, a, (low + high) / 2, off, [facing > 0 ? '-w' : '+w']);
    else cube(ribs, deep, high - low, wide, off, (low + high) / 2, a, [facing > 0 ? '-u' : '+u']);
  }
}

// A pipe run along `points` (a list of [x, y, z]), held off its wall or ceiling by a clamp every
// `every` metres, each a collar round the pipe and a bracket `reach` long toward `toward`, a unit
// direction. Pipe into `pipes`, clamps into `clamps`.
export function pipeRun(pipes, clamps, points, radius, { every = 1.2, reach = 0.1, toward = [0, 1, 0], sides = 6 } = {}) {
  pipe(pipes, points, radius, sides);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    const long = Math.hypot(...sub(b, a));
    const n = Math.max(1, Math.round(long / every));
    for (let k = i ? 1 : 0; k <= n; k += 1) {
      const at = [0, 1, 2].map((d) => a[d] + ((b[d] - a[d]) * k) / n);
      const axis = unit(sub(b, a));
      rod(clamps, [0, 1, 2].map((d) => at[d] - axis[d] * 0.03), [0, 1, 2].map((d) => at[d] + axis[d] * 0.03), radius * 1.35, sides);
      rod(clamps, at, [0, 1, 2].map((d) => at[d] + toward[d] * (radius + reach)), radius * 0.35, 4);
    }
  }
}

// A rail along a run of [x, z] points at floor height y: a top rail `high` up, a mid rail, and a
// stanchion at every point and between, about `every` metres apart.
export function rail(into, points, y, { high = 1.0, every = 1.2, radius = 0.025, mid = true } = {}) {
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

// A steel stair of `risers` steps, each `rise` high and `run` deep, from its foot [x, y, z] in the
// direction `dir` along z (1 rising toward +z, -1 toward -z), `wide` across: a chequer-plate tread on
// each step with a yellow nosing, two stringers, a rail up each side if `rails` asks, and a steel
// plate closing each riser if `closed` asks, for a stair seen from below. Heaps: tread, nosing,
// stringer, rail.
export function stair(bins, [x, y, z], { risers, rise, run, wide, dir = 1, rails = [true, true], high = 1.0, closed = false }) {
  for (let k = 1; k <= risers; k += 1) {
    const top = y + k * rise;
    const z0 = z + dir * (k - 1) * run;
    cube(bins.tread, wide - 0.06, 0.05, run, x, top - 0.025, z0 + (dir * run) / 2);
    if (closed) cube(bins.stringer, wide - 0.06, rise - 0.05, 0.02, x, top - 0.05 - (rise - 0.05) / 2, z0 + dir * 0.03);
    cube(bins.nosing, wide - 0.08, 0.02, 0.05 + NOSE, x, top + 0.002, z0 + dir * (0.05 - NOSE) / 2);  // reaching NOSE over the step below
  }
  const head = [x, y + risers * rise, z + dir * risers * run];
  for (const s of [-1, 1]) {
    const sx = x + s * (wide / 2 - 0.03);
    const a = [sx, y - 0.1, z];
    const b = [sx, head[1] - 0.1, head[2]];
    const along = unit(sub(b, a));
    block(bins.stringer, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [[1, 0, 0], unit(cross([1, 0, 0], along)), along], [0.03, 0.12, Math.hypot(...sub(b, a)) / 2]);
  }
  rails.forEach((on, i) => {
    if (!on) return;
    const sx = x + (i ? 1 : -1) * (wide / 2 - 0.02);
    pipe(bins.rail, [[sx, y + high, z], [sx, head[1] + high, head[2]]], 0.025);
    for (const f of [0.02, 0.35, 0.68, 0.98]) rod(bins.rail, [sx, y + (head[1] - y) * f, z + (head[2] - z) * f], [sx, y + (head[1] - y) * f + high, z + (head[2] - z) * f], 0.025, 5);
  });
}

// A doorway in a wall across z (or x, `across` 'x') at `at`, centred on `mid` along it, `wide` and
// `tall`, its floor at `floor`: yellow jambs and a lintel, `deep` through the wall, and a black-and-
// yellow sill strip. `skip` leaves off the jambs' faces toward -1 or +1 along the wall's normal, for a
// doorway whose frame stops in the plane of a wall the next room draws. Heaps: jamb, sill.
export function doorway(bins, { across = 'z', at, mid, floor, wide, tall, deep = 0.2, skip = 0 }) {
  const off = skip ? [across === 'z' ? (skip > 0 ? '+w' : '-w') : (skip > 0 ? '+u' : '-u')] : [];
  const place = (a, y, w, h, d) => (across === 'z' ? cube(bins.jamb, w, h, d, a, y, at, off) : cube(bins.jamb, d, h, w, at, y, a, off));
  for (const s of [-1, 1]) place(mid + s * (wide / 2 + 0.06), floor + tall / 2, 0.12, tall + 0.04, deep);
  place(mid, floor + tall + 0.06, wide + 0.24, 0.12, deep);
  if (across === 'z') cube(bins.sill, wide, 0.02, deep + 0.1, mid, floor + 0.01, at);
  else cube(bins.sill, deep + 0.1, 0.02, wide, at, floor + 0.01, mid);
}

// The bridge's three panes (plan.js PANES): each a mesh of its own, clear glass, marked as a
// window (world/outside.js) so it shows what lies outside the hull there, named bebop-window-<n>,
// set `out` room metres beyond the hull's pane. Returns the panes.
export function panes(parent, { out = 0.02 } = {}) {
  return PANES.map((corners, i) => {
    const [a, b, c, d] = corners;
    const n = unit(cross(sub(b, a), sub(d, a)));
    const lift = (p) => [p[0] + n[0] * out, p[1] + n[1] * out, p[2] + n[2] * out];
    const into = bin();
    if (i === 1) {
      const sill = [(a[0] + b[0]) / 2, a[1], a[2]];
      quad(into, [a, sill, BAY_NOTCH, d].map(lift), n);
      quad(into, [sill, b, c, BAY_NOTCH].map(lift), n);
    } else {
      quad(into, corners.map(lift), n);
    }
    const made = mesh(parent, into, basic('#A8C8D8', { opacity: 0.12, fog: false, side: THREE.DoubleSide }), `bebop-window-${i}`);
    made.userData.outside = 'window';
    return made;
  });
}

// Light from the gate enters at the forward glass and falls across the consoles and seat.
export function gateLight(zone) {
  const light = new THREE.DirectionalLight(LAMPS.gate, 0);
  light.position.set(-0.7, BAY.head + 0.84, BAY.corners[1][1] + 0.6);
  light.target.position.set(0, BAY.sill, -3);
  light.visible = false;
  zone.add(light, light.target);
  return ({ amount, color, flash } = { amount: 0, flash: 0 }) => {
    light.visible = amount > 0.01;
    light.intensity = 0.65 * amount + 4.8 * flash;
    if (color) light.color.set(color);
  };
}

// A ring frame round a circle: a round doorway's frame, a porthole's rim, the ring of a wheel. Its
// centre `c`, its plane spanned by unit axes `u` and `v` (its face toward u x v), radius `r` to the
// middle of the band, `thick` across the band and `deep` through it, in `sides` straight pieces (8
// makes the octagonal hatch frames of frames 34 and 38).
export function ring(into, c, [u, v], r, { thick = 0.12, deep = 0.12, sides = 16, turn = 0 } = {}) {
  const w = unit(cross(u, v));
  // A round one is swept whole, its section's corners eased; only the octagons are built of pieces.
  if (sides >= 12) {
    const count = Math.min(48, Math.max(sides, 32));
    const [p, q] = [thick / 2, deep / 2];
    const ease = easeOf([p, q, r]);
    const section = [];
    for (const [nr, nw] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      // Each flat of the section from one eased corner to the next, going round it.
      const [half, wide] = nr ? [p, q] : [q, p];
      for (const s of [-1, 1]) section.push([nr * half - nw * s * (wide - ease), nw * half + nr * s * (wide - ease), nr, nw]);
    }
    const place = ([out, deepAt, nr, nw], a) => {
      const away = [0, 1, 2].map((d) => Math.cos(a) * u[d] + Math.sin(a) * v[d]);
      return [[0, 1, 2].map((d) => c[d] + away[d] * (r + out) + w[d] * deepAt), [0, 1, 2].map((d) => away[d] * nr + w[d] * nw)];
    };
    for (let k = 0; k < count; k += 1) {
      const [a, b] = [k, k + 1].map((i) => turn + (i / count) * TAU);
      for (let i = 0; i < section.length; i += 1) {
        if (!ease && i % 2) continue;
        const next = section[(i + 1) % section.length];
        const four = [place(section[i], a), place(section[i], b), place(next, b), place(next, a)];
        quad(into, four.map(([point]) => point), unit(add(four[0][1], add(four[2][1], add(four[1][1], four[3][1])))), undefined, four.map(([, n]) => n));
      }
    }
    return;
  }
  const piece = (2 * r * Math.tan(Math.PI / sides)) / 2 + thick * 0.02;
  for (let k = 0; k < sides; k += 1) {
    const a = turn + ((k + 0.5) / sides) * TAU;
    const along = [0, 1, 2].map((d) => -Math.sin(a) * u[d] + Math.cos(a) * v[d]);
    const out = [0, 1, 2].map((d) => Math.cos(a) * u[d] + Math.sin(a) * v[d]);
    block(into, [0, 1, 2].map((d) => c[d] + out[d] * r * Math.cos(Math.PI / sides)), [along, out, w], [piece, thick / 2, deep / 2]);
  }
}

// A spoked wheel in a ring (the bridge panes' wheel frames, the hatch wheels): `spokes` bars from the
// hub out to radius r and a hub `hub` across, in the plane of u and v about c.
export function spokes(into, c, [u, v], r, { count = 6, thick = 0.05, hub = 0.12, turn = 0 } = {}) {
  const w = unit(cross(u, v));
  block(into, c, [u, v, w], [hub / 2, hub / 2, thick]);
  for (let k = 0; k < count; k += 1) {
    const a = turn + (k / count) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(a) * u[d] + Math.sin(a) * v[d]);
    const along = [0, 1, 2].map((d) => -Math.sin(a) * u[d] + Math.cos(a) * v[d]);
    block(into, [0, 1, 2].map((d) => c[d] + out[d] * r / 2), [out, along, w], [r / 2, thick / 2, thick / 2]);
  }
}

// A round doorway through a flat wall across z (or across x, `across` 'x') at `at`: the wall with a
// round hole of radius r whose middle is `mid` along it and `y` up, in `sides` straight pieces, and a
// ring frame round the hole `deep` through. The wall into `into`, the frame into `frame`.
export function roundDoorway(into, frame, { across = 'z', at, from, to, low, high, facing, mid, y, r, deep = 0.25, sides = 20 }) {
  const shape = new THREE.Shape([[from, low], [to, low], [to, high], [from, high]].map(([a, h]) => new THREE.Vector2(a, h)));
  const hole = [];
  const round = Math.max(sides, 32);
  for (let k = 0; k < round; k += 1) {
    const a = (k / round) * TAU;
    hole.push(new THREE.Vector2(mid + Math.cos(a) * r, Math.max(low, y + Math.sin(a) * r)));
  }
  shape.holes.push(new THREE.Path(hole));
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
  const c = across === 'z' ? [mid, y, at] : [at, y, mid];
  const axes = across === 'z' ? [[1, 0, 0], [0, 1, 0]] : [[0, 0, 1], [0, 1, 0]];
  ring(frame, c, axes, r + 0.08, { thick: 0.16, deep, sides });
}

// The inside of a barrel vault running along z from `fore` to `aft`: its section a superellipse of
// power `power`, `half` either side at its feet on y = `low` and rising `rise` to its crown, in `steps`
// facets a side, facing in; and a rib every `every` along it, `deep` proud and `wide` along z. The
// skin into `into`, the ribs into `ribs`. `at(h)` gives the half width h over the feet.
export function vault(into, ribs, { half, rise, power, low = 0, fore, aft, steps = 12, every = 1.0, deep = 0.18, wide = 0.2 }) {
  const at = (h) => half * Math.max(0, 1 - (Math.min(h, rise) / rise) ** power) ** (1 / power);
  const arc = [];
  for (let k = 0; k <= steps; k += 1) {
    const h = rise * (1 - Math.cos((k / steps) * Math.PI / 2));
    arc.push([at(h), low + h]);
  }
  const line = [...arc.map(([x, y]) => [-x, y]), ...arc.slice(0, -1).reverse().map(([x, y]) => [x, y])];
  for (let i = 0; i < line.length - 1; i += 1) {
    const [a, b] = [line[i], line[i + 1]];
    const n = unit([b[1] - a[1], -(b[0] - a[0]), 0]);
    const facing = dot(n, [-(a[0] + b[0]), low + rise / 2 - (a[1] + b[1]) / 2, 0]) >= 0 ? n : n.map((x) => -x);
    quad(into, [[a[0], a[1], fore], [b[0], b[1], fore], [b[0], b[1], aft], [a[0], a[1], aft]], facing);
  }
  const count = Math.max(1, Math.round(Math.abs(fore - aft) / every));
  for (let r = 0; r <= count; r += 1) {
    const z = fore + ((aft - fore) * r) / count;
    for (let i = 0; i < line.length - 1; i += 1) {
      const [a, b] = [line[i], line[i + 1]];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const along = unit([b[0] - a[0], b[1] - a[1], 0]);
      const toward = unit([-mid[0], low + rise * 0.4 - mid[1], 0]);
      const out = dot(toward, [-along[1], along[0], 0]) >= 0 ? [-along[1], along[0], 0] : [along[1], -along[0], 0];
      block(ribs, [mid[0] + out[0] * deep / 2, mid[1] + out[1] * deep / 2, z], [along, out, [0, 0, 1]], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 0.01, deep / 2, wide / 2], ['-v']);
    }
  }
  return at;
}

// The wheel frame in each of the bridge's panes (plan.js BAY.ring): a ring, a bar across and a hub,
// as the series draws the Bebop's bridge glass. Into `into`.
export function paneWheels(into, { deep = 0.1 } = {}) {
  for (const [a, b, c, d] of PANES) {
    const centre = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4);
    const u = unit(sub(b, a));
    const v = unit(sub(d, a));
    const r = Math.min(BAY.ring, Math.hypot(...sub(b, a)) / 2 - 0.08, Math.hypot(...sub(d, a)) / 2 - 0.08);
    ring(into, centre, [u, v], r, { thick: 0.09, deep, sides: 24 });
    block(into, centre, [u, v, unit(cross(u, v))], [r, 0.04, deep / 2]);
    block(into, centre, [u, v, unit(cross(u, v))], [0.1, 0.1, deep / 2 + 0.02]);
  }
}

///////////////
// Painters
///////////////

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.15, flat: false });
  material.map = map;
  if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  if (o.alpha) {
    material.alphaTest = 0.5;
    material.side = THREE.DoubleSide;
  }
  if (o.metre) material.userData.metrePlate = true;
  // The plate of a wall or a deck takes bare steel's mottle over what is drawn on it.
  if (!o.alpha && (o.metre || o.bump)) grained(material, 'plating');
  return material;
}

// Grime: smudges and runs over the lower part of a surface, from `from` of the way down.
export function grime(pen, w, h, from = 0.6, count = 18, seed = 0) {
  for (let i = 0; i < count; i += 1) {
    const x = w * hash(seed + i * 2.9 + 0.3);
    const y = h * (from + (1 - from) * hash(seed + i * 4.1 + 0.7));
    const r = w * (0.02 + 0.06 * hash(seed + i * 6.3));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, `rgba(40, 34, 26, ${0.16 + 0.2 * hash(seed + i * 1.7)})`);
    stain.addColorStop(1, 'rgba(40, 34, 26, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Rust weeping down from a seam: runs of red-brown from the top of the canvas.
export function weep(pen, w, h, count = 8, seed = 0) {
  for (let i = 0; i < count; i += 1) {
    const x = w * hash(seed + i * 5.3);
    const long = h * (0.2 + 0.5 * hash(seed + i * 2.1));
    const run = pen.createLinearGradient(x, 0, x, long);
    run.addColorStop(0, 'rgba(122, 74, 48, 0.6)');
    run.addColorStop(1, 'rgba(122, 74, 48, 0)');
    pen.fillStyle = run;
    pen.fillRect(x, 0, 2 + 4 * hash(seed + i * 7.1), long);
  }
}

// Chips and handling marks on the meeting edges of a painted panel.
export function seamWear(pen, w, h, seed) {
  for (let i = 0; i < 40; i += 1) {
    const along = hash(seed + i * 4.19);
    const edge = hash(seed + i * 6.7) ** 2 * 11;
    const side = i % 4;
    const x = side < 2 ? w * along : side === 2 ? edge : w - edge;
    const y = side > 1 ? h * along : side === 0 ? edge : h - edge;
    const length = 1 + 5 * hash(seed + i * 2.7);
    pen.fillStyle = i % 3 ? 'rgba(29, 24, 17, 0.23)' : 'rgba(214, 207, 181, 0.26)';
    pen.fillRect(x - (side < 2 ? length : 1) / 2, y - 0.5, side < 2 ? length : 1, side < 2 ? 1 : length);
  }
}

// One metre of deck plate in `base`: worn diamond plate, the seams of its plates, scuffs, oil.
export function deckPlate(pen, w, h, base = COLOURS.deck) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  const step = w / 12;
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      pen.fillStyle = 'rgba(160, 166, 160, 0.22)';
      pen.save();
      pen.translate(col * step + (row % 2 ? step / 2 : 0) + step / 2, row * step + step / 2);
      pen.rotate(row % 2 ? 0.6 : -0.6);
      pen.fillRect(-step * 0.28, -step * 0.07, step * 0.56, step * 0.14);
      pen.restore();
    }
  }
  pen.fillStyle = 'rgba(20, 22, 20, 0.6)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = i % 5 ? 'rgba(24, 24, 20, 0.2)' : 'rgba(122, 74, 48, 0.2)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 9 * hash(i + 77), 1.4);
  }
  grime(pen, w, h, 0, 4, 17);
}

// One metre of wall plate in `base`: its seams, rows of rivets along them, scuffs, grime low.
export function wallPlate(pen, w, h, base = COLOURS.hangarWall) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(26, 28, 24, 0.16)' : 'rgba(220, 214, 196, 0.08)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 2 + 18 * hash(i + 5), 1.2);
  }
  pen.fillStyle = 'rgba(18, 20, 18, 0.5)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = 'rgba(210, 214, 200, 0.28)';
  for (let k = 0; k < 8; k += 1) {
    pen.beginPath();
    pen.arc(8, 8 + (k * h) / 8, 2.2, 0, TAU);
    pen.arc(8 + (k * w) / 8, 8, 2.2, 0, TAU);
    pen.fill();
  }
  weep(pen, w, h, 3, 41);
  seamWear(pen, w, h, 61);
}

// The black-and-yellow of a hazard band, worn.
export function hazardStripes(pen, w, h) {
  pen.fillStyle = COLOURS.ink;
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

// A round gauge on a canvas: a dark bezel, a cream face, ticks, a red needle at `value` (0 to 1) and
// its label.
export function gauge(pen, cx, cy, r, value, label) {
  pen.fillStyle = '#121614';
  pen.beginPath();
  pen.arc(cx, cy, r * 1.16, 0, TAU);
  pen.fill();
  pen.fillStyle = COLOURS.gauge;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#1A1A18';
  pen.lineWidth = r * 0.05;
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * (0.75 + i * 0.15);
    const inner = i % 5 ? 0.82 : 0.7;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * inner, cy + Math.sin(a) * r * inner);
    pen.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    pen.stroke();
  }
  // A gauge whose needle is a part of its own that moves is printed with none (value null).
  if (value !== null) {
    pen.strokeStyle = '#B8261C';
    pen.lineWidth = r * 0.07;
    const a = Math.PI * (0.75 + Math.min(1, Math.max(0, value)) * 1.5);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    pen.stroke();
  }
  pen.fillStyle = '#1A1A18';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.1, 0, TAU);
  pen.fill();
  text(pen, label, cx, cy + r * 0.52, { font: `700 ${Math.round(r * 0.26)}px ${FACE}`, color: '#1A1A18', align: 'center', base: 'middle', track: '2px' });
}

// A row of `count` toggle switches seen from the front, from [x, y] across `w`, each up or down by
// `ups` (a list of booleans, or a number whose bits say), with a lit lamp over every `lit` one.
export function toggles(pen, x, y, w, count, ups, lit = []) {
  const s = (w / count) * 0.32;
  for (let i = 0; i < count; i += 1) {
    const cx = x + (w * (i + 0.5)) / count;
    const up = Array.isArray(ups) ? ups[i] : ((ups >> i) & 1) === 1;
    pen.fillStyle = '#121614';
    pen.beginPath();
    pen.arc(cx, y, s, 0, TAU);
    pen.fill();
    pen.fillStyle = '#B9BDB5';
    pen.fillRect(cx - s * 0.28, up ? y - s * 1.6 : y, s * 0.56, s * 1.6);
    if (lit.includes(i)) {
      pen.fillStyle = up ? COLOURS.amber : '#6E2A22';
      pen.beginPath();
      pen.arc(cx, y - s * 2.6, s * 0.45, 0, TAU);
      pen.fill();
    }
  }
}

///////////////
// Lamps
///////////////

// A point light at [x, y, z] in `colour`.
export function lamp(parent, [x, y, z], colour, { power = 1.2, reach = 9, decay = 1.6 } = {}) {
  const light = new THREE.PointLight(colour, power, reach, decay);
  light.position.set(x, y, z);
  parent.add(light);
  return light;
}

// A room's faint fill, so its far corners are not black: off until an idle finds the owner in its
// zone (gated by gate() below), so it never lights the rooms seen through a doorway.
export function fill(zone, power, sky = '#C8CCC0', ground = '#2E302A') {
  const light = new THREE.HemisphereLight(sky, ground, power);
  light.visible = false;
  zone.add(light);
  return light;
}

// Every fill of `fills` ({ zone: light }) on only while the owner stands in its zone.
export function gate(fills, drive = {}) {
  for (const [zone, light] of Object.entries(fills ?? {})) light.visible = drive.zone === zone;
}

///////////////
// The inside's materials
///////////////

// Made once and shared by every file. Those that never change are joined zone by zone into a few
// meshes (merge below), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn, the bonsai's sprigs) is made by that file for itself.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    // The hangar.
    deck: painted((pen, w, h) => deckPlate(pen, w, h), [192, 192], { rough: 0.8, metal: 0.25, bump: 0.01, metre: true }),
    hangarWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.hangarWall), [128, 128], { rough: 0.8, metal: 0.2, bump: 0.008, metre: true }),
    rib: std(COLOURS.rib, { rough: 0.7, metal: 0.35 }),
    hazard: painted(hazardStripes, [256, 32], { rough: 0.8, metal: 0.1 }),
    jamb: std(COLOURS.railGrey, { rough: 0.6, metal: 0.3 }),
    sill: std(COLOURS.ink, { rough: 0.7, metal: 0.2 }),
    tread: std('#6C716C', { rough: 0.6, metal: 0.4 }),
    nosing: std(COLOURS.hazard, { rough: 0.6, metal: 0.1 }),
    stringer: std('#3A3F3B', { rough: 0.6, metal: 0.4 }),
    rail: std(COLOURS.railGrey, { rough: 0.5, metal: 0.4, flat: false }),
    steel: std('#7D8682', { rough: 0.5, metal: 0.45 }),
    drum: std('#8A3A26', { rough: 0.7, metal: 0.3 }),
    hose: std('#1E211F', { rough: 0.8 }),
    swordfish: std(COLOURS.swordfish, { rough: 0.4, metal: 0.25 }),
    cream: std(COLOURS.cream, { rough: 0.55, metal: 0.1 }),
    khaki: std(COLOURS.khaki, { rough: 0.7, metal: 0.15 }),
    grey: std(COLOURS.grey, { rough: 0.65, metal: 0.25 }),
    hhBody: std(COLOURS.hhBody, { rough: 0.62, metal: 0.12 }),
    hhYellow: std(COLOURS.hhYellow, { rough: 0.6, metal: 0.1 }),
    hhUnder: std(COLOURS.hhUnder, { rough: 0.6, metal: 0.25 }),
    engine: std('#2A2E30', { rough: 0.5, metal: 0.5 }),
    // Pipes, rust and the dark of panels everywhere.
    pipe: std(COLOURS.pipe, { rough: 0.5, metal: 0.4, flat: false }),
    clamp: std(COLOURS.clamp, { rough: 0.6, metal: 0.4 }),
    rust: std(COLOURS.rust, { rough: 0.85, metal: 0.15 }),
    panel: std(COLOURS.panel, { rough: 0.6, metal: 0.3 }),
    // The bridge.
    bridgeWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.bridge), [128, 128], { rough: 0.7, metal: 0.2, bump: 0.006, metre: true }),
    bridgeFloor: painted((pen, w, h) => deckPlate(pen, w, h, '#4A504C'), [128, 128], { rough: 0.8, metal: 0.25, bump: 0.008, metre: true }),
    leather: std(COLOURS.leather, { rough: 0.75 }),
    // The pathway, the living room and the kitchen.
    livingWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.living), [128, 128], { rough: 0.8, metal: 0.15, bump: 0.006, metre: true }),
    livingFloor: painted((pen, w, h) => deckPlate(pen, w, h, COLOURS.floor), [128, 128], { rough: 0.85, metal: 0.15, bump: 0.008, metre: true }),
    galleyWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.galley), [128, 128], { rough: 0.6, metal: 0.35, bump: 0.006, metre: true }),
    couch: std(COLOURS.couch, { rough: 0.95 }),
    couchShade: std(COLOURS.couchShade, { rough: 0.95 }),
    tape: std(COLOURS.tape, { rough: 0.9 }),
    wood: std(COLOURS.wood, { rough: 0.8 }),
    tvBeige: std(COLOURS.tvBeige, { rough: 0.6, metal: 0.05 }),
    pot: std(COLOURS.pot, { rough: 0.35, metal: 0.1 }),
    ein: std(COLOURS.ein, { rough: 0.95 }),
    einWhite: std(COLOURS.einWhite, { rough: 0.95 }),
    blanket: std(COLOURS.blanket, { rough: 0.95 }),
    counter: std(COLOURS.steel, { rough: 0.4, metal: 0.55 }),
    range: std(COLOURS.range, { rough: 0.6, metal: 0.4 }),
    // Lamps: a bulb, glowing; a shade.
    bulb: basic('#FFF1D6'),
    shade: std('#2E2C28', { rough: 0.6, metal: 0.4 }),
    // The rebuilt rooms (design.md, "Lighting and materials").
    vault: std(COLOURS.vault, { rough: 0.8, metal: 0.2 }),
    vaultRib: std(COLOURS.vaultRib, { rough: 0.7, metal: 0.3 }),
    plate: painted((pen, w, h) => deckPlate(pen, w, h, COLOURS.plate), [192, 192], { rough: 0.8, metal: 0.25, bump: 0.01, metre: true }),
    railGrey: std(COLOURS.railGrey, { rough: 0.5, metal: 0.4, flat: false }),
    lilac: std(COLOURS.lilac, { rough: 0.7, metal: 0.15 }),
    mustard: std(COLOURS.mustard, { rough: 0.6, metal: 0.15 }),
    helmSeat: std(COLOURS.helmSeat, { rough: 0.9 }),
    screenBlue: basic(COLOURS.screenBlue),
    stool: std(COLOURS.stool, { rough: 0.6, metal: 0.1 }),
    tube: std(COLOURS.tube, { rough: 0.6, metal: 0.4 }),
    tubeLight: basic(COLOURS.tubeLight),
    brown: std(COLOURS.brown, { rough: 0.8, metal: 0.05 }),
    tile: std(COLOURS.tile, { rough: 0.7, metal: 0.1 }),
    brass: std(COLOURS.brass, { rough: 0.35, metal: 0.25, flat: false }),
    woodRail: std(COLOURS.woodRail, { rough: 0.7 }),
    couchYellow: std(COLOURS.couchYellow, { rough: 0.95 }),
    cabinet: std(COLOURS.cabinet, { rough: 0.6, metal: 0.3 }),
    bulkhead: std(COLOURS.bulkhead, { rough: 0.7, metal: 0.2 }),
    hatchGrey: std(COLOURS.hatchGrey, { rough: 0.55, metal: 0.45 }),
  };
  for (const [name, material] of Object.entries(shared)) {
    if (material.isMeshStandardMaterial && !material.map) grained(material, GRAIN_OF[name] ?? 'paint');
  }
  return shared;
}

// Every file builds its rooms in the shared materials above, each into heaps of plain triangles that
// sit straight in a zone. Those of the materials that never change are joined, zone by zone, into one
// mesh for each kind of surface (bare metal, matte paint, cloth, chrome, lamps) and the grain it
// wears, the colour of each material carried on its triangles' corners, so each room is drawn in a few calls.
const KINDS = new Map();
const FINISH_GRAIN = { chrome: 'metal', metal: 'metal', matte: 'paint', soft: 'enamel', cloth: 'plain' };
function kindOf(material, called) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const { roughness: rough, metalness: metal } = material;
  let [name, r, k] = ['matte', 0.7, 0.3];
  if (rough < 0.3 && metal >= 0.7) [name, r, k] = ['chrome', 0.2, 0.9];
  else if (metal >= 0.4) [name, r, k] = ['metal', 0.5, 0.45];
  else if (metal < 0.15 && rough >= 0.85) [name, r, k] = ['cloth', 0.95, 0];
  else if (metal < 0.15) [name, r, k] = ['soft', 0.75, 0.05];
  const grain = GRAIN_OF[called] ?? FINISH_GRAIN[name];
  const key = `${name}-${grain}|${material.flatShading}|${material.side}`;
  return { key, grain, make: () => grained(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }), grain) };
}
export function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.transparent || m.alphaTest || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    // A heap is named for its material last (meshes above).
    const { key, make, grain } = kindOf(m, heap.name.split('-').pop());
    if (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) {
      // One with a light of its own is drawn apart, worn alike.
      if (!m.userData.wear) grained(m, grain);
      continue;
    }
    if (!groups.has(key)) groups.set(key, { make, grain, heaps: [] });
    groups.get(key).heaps.push(heap);
  }
  for (const [key, { make, grain, heaps }] of groups) {
    if (heaps.length < 2) {
      // Alone of its kind it keeps its own material, worn alike.
      const [{ material }] = heaps;
      if (grain && !material.userData.wear) grained(material, grain);
      continue;
    }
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
    made.name = `bebop-${zone.userData.zone}-${key.split('|')[0]}`;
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

// The sessions drawn on an old green screen: a title bar, then one line for each session, whoever
// needs the owner first, its state's lamp, its name and its word; `most` lines, the last saying how
// many more there are; scan lines over it all. `view` is { sessions, empty } as the cabin's drive has
// them.
export function drawSessions(pen, w, h, view = {}, { title = 'BEBOP  COMMS', most = 4, ink = COLOURS.crt } = {}) {
  pen.fillStyle = COLOURS.screen;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(89, 210, 122, 0.12)';
  pen.fillRect(0, 0, w, h * 0.2);
  text(pen, title, w * 0.04, h * 0.14, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: ink, base: 'middle', track: '3px' });
  const list = ranked(view.sessions);
  const room = w * 0.92;
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, w * 0.04, h * (0.45 + i * 0.18), { font: fitFont(pen, line, room, Math.round(h * 0.12), FACE, 700, 0), color: '#BFE8C8', base: 'middle' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', w * 0.04, h * 0.5, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color: ink, base: 'middle' });
  } else {
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    const slot = (h * 0.76) / most;
    shown.forEach((entry, i) => {
      const y = h * 0.24 + slot * (i + 0.5);
      const hue = STATE[entry.status] ?? STATE.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(w * 0.06, y, h * 0.028, 0, TAU);
      pen.fill();
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.font = `600 ${Math.round(h * 0.08)}px ${FACE}`;
      const wide = pen.measureText(word).width;
      const name = entry.name ?? '';
      text(pen, name, w * 0.11, y, { font: fitFont(pen, name, room - wide - w * 0.12, Math.round(h * 0.095), FACE, 700, 0), color: '#BFE8C8', base: 'middle' });
      text(pen, word, w * 0.96, y, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: hue, align: 'right', base: 'middle' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, w * 0.11, h * 0.24 + slot * (most - 0.5), { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: ink, base: 'middle' });
  }
  pen.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}
