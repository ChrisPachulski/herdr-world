// What every file of Anvil's inside shares: its materials by zone, as a working dropship is fitted
// (refs/anvil/board.md, frames 22 to 30 for the bay, 31 to 38 for the flight deck): grey-green
// primer walls under bare ribs and silver-foil insulation in the troop bay, roller-strip and
// tie-down floor plate, olive webbing jump seats on tube frames, red and yellow emergency fittings;
// and on the flight deck dark grey panels, black glare shields and worn grey seats. Also the heaps
// many small parts are gathered into so each room draws in a few calls; the makers for what
// recurs (the hull lining a room from inside, ribs, plates, rails, stairs, lamps, stencils and
// hazard edges); the glazing, laid from the same panes the hull is glazed with; how a display shows
// the sessions of a space; and the stand-in a part file builds until it builds its own areas.
//
// Everything is in the room's coordinates (plan.js): the bay's floor at y = 0.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { palette, wear } from '../../../storyboard/shipkit.js';
import { DECK, GLAZING, INSET, sectionAt, corners, paneCorners, toRoom } from './plan.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const MONO = '"SF Mono", "Menlo", "Consolas", monospace';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

export const COLOURS = {
  primer: '#6F7A68',   // the bay's walls: grey-green primer
  rib: '#5A6157',      // ribs and frames, a shade darker
  foil: '#A9ADA4',     // the insulation blankets between the ribs
  floor: '#4A4D49',    // the floor plate
  roller: '#2E302E',   // the roller strips and tie-down tracks
  webbing: '#5E6438',  // olive seat webbing and harnesses
  tube: '#8E938C',     // the jump seats' tube frames
  yellow: '#D9A21B',   // hazard yellow
  red: '#B0261E',      // fire red: the extinguisher, the hoist's hook, guarded switches
  locker: '#5C6658',
  deckWall: '#3E4442',  // the flight deck's walls and trim
  panel: '#2B2F2F',     // its panels
  shield: '#151717',    // the glare shield, flat black
  seat: '#5A5A52',      // the pilots' seat cushions
  stencil: '#E6E2D2',
};

export const LAMPS = {
  bay: '#E8EEE2',       // the bay's white strip lamps
  tactical: '#FF3A24',  // the bay's red lamps, for night
  deck: '#FFE6C8',      // the flight deck's dome lamp
  panel: '#9FD8B0',     // the panel's back-light
  jump: '#FF3A24',
  go: '#52FF8A',
  burn: '#FFD8A0',  // the colour a full burn washes the flight deck with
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
export function quad(into, points, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...points[k]);
    into.normal.push(...(normals ? normals[k] : dot(n, facing) >= 0 ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// How far a box's edges are eased: a sixth of its thinnest side, 12 mm at most; none under 2 mm,
// where nobody would see it. Held small: the window frames hide the hull's own edge behind theirs.
const easing = (half) => {
  const r = Math.min(Math.min(...half) * 0.33, 0.012);
  return r < 0.002 ? 0 : r;
};

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges and corners are eased: a narrow face along each, its
// normals running from one side's to the next, so a lamp rolls round it. The edges of a face left
// off stay square, so the box still meets what it was cut to stand against. `r` is the easing, where a
// part wants its own.
export function block(into, c, axes, half, skip = [], r = easing(half)) {
  const dirs = axes.map(unit);
  const gone = (a, s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[a]}`);
  const inset = (a, s) => s * (half[a] - (gone(a, s) ? 0 : r));
  const place = (k) => [0, 1, 2].map((d) => c[d] + k[0] * dirs[0][d] + k[1] * dirs[1][d] + k[2] * dirs[2][d]);
  const facing = (a, s) => dirs[a].map((x) => x * s);
  // The corner of the face across axis `a` nearest the box's own corner `s` (three signs).
  const corner = (a, s) => place([0, 1, 2].map((b) => (b === a ? s[a] * half[a] : inset(b, s[b]))));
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

// A round rod from a to b, of `least` faces or as many more as its thickness needs to read round: a
// tube, a rail, a rung.
export function rod(into, a, b, radius, least = 6) {
  const sides = Math.max(least, radius >= 0.045 ? 18 : radius >= 0.018 ? 12 : radius >= 0.009 ? 10 : 6);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const points = [
      [0, 1, 2].map((d) => a[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring[1][d] * radius),
    ];
    quad(into, points, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A rod along a run of points.
export function pipe(into, points, radius, sides = 6) {
  for (let i = 0; i < points.length - 1; i += 1) rod(into, points[i], points[i + 1], radius, sides);
}

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate has
// its faces mapped in room metres, so a plate texture keeps one scale on every part. A worn material
// with no picture of its own takes no uvs: its grain is laid on by projection, and a heap without
// uvs is left out of the joining anvil.js does, which would draw it in a plain material.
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
  if (material.map || !material.userData.grained) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap of `bins` made into a mesh of the same name's material in `materials`, named
// `anvil-<prefix>-<name>`.
export function meshes(parent, bins, materials, prefix) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) made[name] = mesh(parent, into, materials[name], `anvil-${prefix}-${name}`);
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

// The hull's section at room z, `inset` metres inside its skin, as points [x, y] of the room round
// its eight corners from the port keel over the roof to the starboard keel, each facet cut in
// `split` steps; only those between heights `low` and `high`. `middle` is the height of its middle.
export function section(z, { inset = 0.3, low = -Infinity, high = Infinity, split = 2 } = {}) {
  const ring = corners(sectionAt(z), inset).map(([x, y]) => [x, y - DECK]);
  const points = [];
  for (let i = 0; i < ring.length; i += 1) {
    const [a, b] = [ring[i], ring[i + 1]];
    if (!b) {
      points.push(a);
      break;
    }
    for (let k = 0; k < split; k += 1) points.push([a[0] + ((b[0] - a[0]) * k) / split, a[1] + ((b[1] - a[1]) * k) / split]);
  }
  const kept = points.filter(([, y]) => y >= low - 1e-6 && y <= high + 1e-6);
  return { points: kept, middle: (ring[0][1] + ring[3][1]) / 2 };
}

// The hull lining a room from inside, from room z0 to z1, between heights `low` and `high`: a skin
// facing inward, its stations `step` apart along the room.
export function lining(into, z0, z1, { inset = 0.3, low = -Infinity, high = Infinity, step = 0.75, split = 2 } = {}) {
  const stations = Math.max(1, Math.ceil(Math.abs(z1 - z0) / step));
  const rings = [];
  for (let i = 0; i <= stations; i += 1) {
    const z = z0 + ((z1 - z0) * i) / stations;
    rings.push({ z, ...section(z, { inset, low, high, split }) });
  }
  for (let i = 0; i < stations; i += 1) {
    const [a, b] = [rings[i], rings[i + 1]];
    const n = Math.min(a.points.length, b.points.length);
    for (let k = 0; k < n - 1; k += 1) {
      const points = [[...a.points[k], a.z], [...b.points[k], b.z], [...b.points[k + 1], b.z], [...a.points[k + 1], a.z]];
      const [mx, my] = [(points[0][0] + points[2][0]) / 2, (points[0][1] + points[2][1]) / 2];
      quad(into, points, unit([-mx, a.middle - my, 0]), points.map(([, y, z]) => [z, y]));
    }
  }
}

// A rib round the inside of the hull at room z: a flat band `deep` in from the lining and `wide`
// along the room, between heights `low` and `high`, its two inner edges eased.
export function rib(into, z, { deep = 0.1, wide = 0.12, low = -Infinity, high = Infinity, inset = 0.3 } = {}) {
  const outer = section(z, { inset, low, high, split: 1 });
  const inner = section(z, { inset: inset + deep, low, high, split: 1 });
  const r = Math.min(0.014, wide / 4, Math.abs(deep) / 3);
  const shoulder = section(z, { inset: inset + deep - Math.sign(deep) * r, low, high, split: 1 });
  const n = Math.min(outer.points.length, inner.points.length, shoulder.points.length);
  for (let k = 0; k < n - 1; k += 1) {
    const [s0, s1] = [shoulder.points[k], shoulder.points[k + 1]];
    const [o0, o1, i0, i1] = [outer.points[k], outer.points[k + 1], inner.points[k], inner.points[k + 1]];
    for (const dz of [-wide / 2, wide / 2]) quad(into, [[...o0, z + dz], [...o1, z + dz], [...s1, z + dz], [...s0, z + dz]], [0, 0, Math.sign(dz)]);
    const [mx, my] = [(i0[0] + i1[0]) / 2, (i0[1] + i1[1]) / 2];
    const inward = unit([-mx, inner.middle - my, 0]);
    const half = wide / 2 - r;
    quad(into, [[...i0, z - half], [...i1, z - half], [...i1, z + half], [...i0, z + half]], inward);
    const across = unit([-(i1[1] - i0[1]), i1[0] - i0[0], 0]);
    const face = dot(across, inward) >= 0 ? across : across.map((v) => -v);
    for (const side of [-1, 1]) {
      const along = [0, 0, side];
      quad(into, [[...s0, z + (side * wide) / 2], [...s1, z + (side * wide) / 2], [...i1, z + side * half], [...i0, z + side * half]], [inward[0], inward[1], side], undefined, [along, along, face, face]);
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

///////////////
// Makers
///////////////

// A rail along a run of points at floor height y: a top rail `high` up, a mid rail, and posts at
// every point and between, about `every` metres apart.
export function rail(into, points, y, { high = 1.0, every = 1.2, radius = 0.022, mid = true } = {}) {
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

// A straight stair of `steps` open treads from its foot [x, y, z] to its head, `wide` across: the
// treads, two stringers under their ends, and a rail up each side if `rails` asks. Each tread is
// the top of its riser, so tread i stands at foot + (head - foot) * i / steps, i from 1.
export function stair(bins, foot, head, wide, { steps = 4, rails = [true, true], high = 0.95 } = {}) {
  const along = unit([head[0] - foot[0], 0, head[2] - foot[2]]);
  const side = [-along[2], 0, along[0]];
  const run = Math.hypot(head[0] - foot[0], head[2] - foot[2]);
  const at = (f, s, dy = 0) => [foot[0] + (head[0] - foot[0]) * f + side[0] * s, foot[1] + (head[1] - foot[1]) * f + dy, foot[2] + (head[2] - foot[2]) * f + side[2] * s];
  const going = run / steps;
  for (let i = 1; i <= steps; i += 1) {
    const c = [foot[0] + along[0] * going * (i - 0.5), foot[1] + ((head[1] - foot[1]) * i) / steps - 0.02, foot[2] + along[2] * going * (i - 0.5)];
    block(bins.tread, c, [side, [0, 1, 0], along], [wide / 2, 0.02, going * 0.48]);
  }
  for (const s of [-wide / 2 - 0.03, wide / 2 + 0.03]) {
    const [a, b] = [at(0, s, -0.1), at(1, s, -0.1)];
    const axis = unit(sub(b, a));
    const upish = unit(cross(axis, side));
    block(bins.stringer, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [side, upish, axis], [0.025, 0.1, Math.hypot(...sub(b, a)) / 2]);
  }
  rails.forEach((on, i) => {
    if (!on) return;
    const s = (i ? 1 : -1) * (wide / 2 + 0.05);
    pipe(bins.rail, [at(0, s, high), at(1, s, high)], 0.022);
    for (const f of [0.02, 0.5, 0.98]) rod(bins.rail, at(f, s, 0), at(f, s, high), 0.022, 5);
  });
}

// A strip lamp under the ceiling at [x, y, z]: a point light, its lens (a lamp material, so it
// glows) `long` along the room, and its housing over it. Returns { light, lens }.
export function lamp(parent, bins, [x, y, z], colour, { power = 1.2, reach = 9, decay = 1.6, long = 0.6 } = {}) {
  const light = new THREE.PointLight(colour, power, reach, decay);
  light.position.set(x, y - 0.1, z);
  parent.add(light);
  cube(bins.bulb, 0.1, 0.03, long, x, y - 0.05, z);
  cube(bins.shade, 0.16, 0.06, long + 0.06, x, y - 0.01, z);
  return { light };
}

// A room's faint fill, so its far corners are not black: off until an idle finds the owner in its
// zone (gated by gate() below), so it never lights the rooms seen through a doorway.
export function fill(zone, power, sky = '#C8CCC2', ground = '#2E302C') {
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

// A stencil: words in the ship's narrow capitals centred on [x, y].
export function stencil(pen, x, y, words, size, ink = COLOURS.stencil) {
  pen.fillStyle = ink;
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}

///////////////
// The glazing, from inside
///////////////

// Every pane of the flight deck's glazing (plan.js GLAZING) from inside, INSET inside the hull's
// skin: each a mesh of its own marked as a window (world/outside.js), named anvil-window-<id>, its
// face toward the flight deck. Returns the panes by id.
export function glazing(parent) {
  const glass = basic('#BFD8E6', { opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const panes = {};
  for (const pane of GLAZING) {
    const into = bin();
    const points = paneCorners(pane, INSET).map((p) => toRoom(p));
    const middle = points.reduce((sum, c) => sum.map((v, d) => v + c[d] / 4), [0, 0, 0]);
    quad(into, points, unit([-middle[0], 2.4 - middle[1], 4.6 - middle[2]]));
    const made = mesh(parent, into, glass, `anvil-window-${pane.id}`);
    made.userData.outside = 'window';
    panes[pane.id] = made;
  }
  return panes;
}

///////////////
// Painters
///////////////

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false });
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
  return material;
}

// Grime: smudges over the lower part of a surface, from `from` of the way down.
export function grime(pen, w, h, from = 0.6, count = 18, seed = 0) {
  for (let i = 0; i < count; i += 1) {
    const x = w * hash(seed + i * 2.9 + 0.3);
    const y = h * (from + (1 - from) * hash(seed + i * 4.1 + 0.7));
    const r = w * (0.02 + 0.06 * hash(seed + i * 6.3));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, `rgba(30, 32, 26, ${0.14 + 0.18 * hash(seed + i * 1.7)})`);
    stain.addColorStop(1, 'rgba(30, 32, 26, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// One metre of the bay's floor: plain plate, its seams, a tie-down cup in each half metre, scuffs.
export function floorPlate(pen, w, h) {
  pen.fillStyle = COLOURS.floor;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C2E2B';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
    pen.strokeStyle = '#2A2C29';
    pen.lineWidth = w * 0.02;
    pen.beginPath();
    pen.arc(w * x, h * y, w * 0.035, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 200; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(20, 22, 18, 0.2)' : 'rgba(200, 200, 190, 0.08)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 9 * hash(i + 77), 1.4);
  }
}

// One metre of wall plate in `base`: its seams, a row of rivets along them, scuffs, grime low.
export function wallPlate(pen, w, h, base = COLOURS.primer) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(24, 26, 22, 0.14)' : 'rgba(220, 224, 210, 0.08)';
    pen.fillRect(w * hash(i + 31), h * hash(i + 77), 2 + 18 * hash(i + 5), 1.2);
  }
  pen.fillStyle = 'rgba(18, 20, 16, 0.4)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillStyle = 'rgba(220, 224, 210, 0.22)';
  for (let k = 0; k < 8; k += 1) {
    pen.beginPath();
    pen.arc(8, 8 + (k * h) / 8, 2.2, 0, TAU);
    pen.arc(8 + (k * w) / 8, 8, 2.2, 0, TAU);
    pen.fill();
  }
  grime(pen, w, h, 0.55, 10, 61);
}

// Quilted insulation blanket: silver-grey foil, stitched in diamonds.
export function quilt(pen, w, h) {
  pen.fillStyle = COLOURS.foil;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(60, 62, 58, 0.45)';
  pen.lineWidth = 2;
  const n = 4;
  for (let k = -n; k <= n * 2; k += 1) {
    pen.beginPath();
    pen.moveTo((k * w) / n, 0);
    pen.lineTo((k * w) / n + w, h);
    pen.moveTo((k * w) / n + w, 0);
    pen.lineTo((k * w) / n, h);
    pen.stroke();
  }
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = `rgba(255, 255, 250, ${0.05 + 0.1 * hash(i + 13)})`;
    pen.fillRect(w * hash(i + 17), h * hash(i + 19), 6 + 20 * hash(i + 23), 3);
  }
}

// The blanket's stuffing, as a normal map of one metre: a pad between every four stitches, standing
// `proud` metres in its middle and falling off roundly into the seams.
export function stuffing(pen, w, h, proud = 0.026) {
  const n = 4;
  const high = (u, v) => proud * Math.abs(Math.sin(Math.PI * n * (u - v)) * Math.sin(Math.PI * n * (u + v))) ** 0.6;
  const e = 0.5 / w;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [u, v] = [(x + 0.5) / w, 1 - (y + 0.5) / h];
      const facing = unit([(high(u - e, v) - high(u + e, v)) / (2 * e), (high(u, v - e) - high(u, v + e)) / (2 * e), 1]);
      pen.fillStyle = `rgb(${facing.map((c) => Math.round(127.5 + 127.5 * c)).join(', ')})`;
      pen.fillRect(x, y, 1, 1);
    }
  }
}

// Seat webbing: olive straps woven both ways over nothing, cut out by alphaTest.
export function webbing(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = COLOURS.webbing;
  const n = 6;
  for (let i = 0; i < n; i += 1) {
    pen.fillRect((i * w) / n + 2, 0, w / n - 6, h);
    pen.fillRect(0, (i * h) / n + 2, w, h / n - 8);
  }
  pen.fillStyle = 'rgba(20, 22, 12, 0.3)';
  for (let i = 0; i < 40; i += 1) pen.fillRect(w * hash(i + 41), h * hash(i + 43), 3, 3);
}

// The black-and-yellow of a hazard edge, worn.
export function hazardStripes(pen, w, h) {
  pen.fillStyle = '#26241F';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = COLOURS.yellow;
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

// One metre of grating: bars both ways over nothing, cut out by alphaTest, for the stair's treads.
export function grating(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#5C605A';
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    pen.fillRect((i * w) / n, 0, (w / n) * 0.3, h);
    pen.fillRect(0, (i * h) / n, w, (h / n) * 0.24);
  }
}

///////////////
// The inside's materials
///////////////

// The dim light between the lamps, on what is worn: off the pale roof blankets, little off the deck.
palette('anvil', {
  sky: new THREE.Color('#C8CCC2').multiplyScalar(0.16),
  ground: new THREE.Color('#4A4A42').multiplyScalar(0.12),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each material wears (wear.js) over the colour it has. A dropship worked hard
// and kept running: primer and lockers chipped at the edges, bare fittings brushed, cloth and grip
// scuffed, and grime low on all of it.
const WORN = { ship: 'anvil', room: 'room', ahead: 0, scale: 1.2, grime: 0.4, chips: 0.004, relief: 0.25, spread: 0.2, dirt: '#24231C', bare: '#8E938C' };
const SOFT = { chips: 0, relief: 0.1, grime: 0.35 };
const PAINTED = { set: 'painted', setScale: 1.1, setStrength: [0.035, 0.5, 0.15], chips: 0.008 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1], mirror: 0.45, grime: 0.3 };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.15 };
const WOVEN = { set: 'canvas', setScale: 0.25, setStrength: [0.8, 2, 0.8], ...SOFT };
const GRAIN = {
  floor: { set: 'grit', setScale: 0.6, setStrength: [0.7, 1.3, 0.8], chips: 0.015 },
  roller: BRUSHED,
  wall: { set: 'steel', setScale: 1.2, setStrength: [0.45, 1, 0.8], low: 0.25 },
  quilt: { set: 'foil', setScale: 0.9, setStrength: [0.08, 0.14, 0.3], chips: 0, relief: 0.06, mirror: 0.2 },
  rib: PAINTED,
  tube: BRUSHED,
  webbing: WOVEN,
  strap: WOVEN,
  locker: PAINTED,
  hazard: { ...PAINTED, chips: 0.02 },
  red: ENAMEL,
  yellow: ENAMEL,
  duct: { ...BRUSHED, setScale: 0.6 },
  tread: { ...BRUSHED, mirror: 0.2 },
  stringer: BRUSHED,
  rail: { ...ENAMEL, chips: 0.012 },
  deckWall: { set: 'steel', setScale: 1.2, setStrength: [0.4, 0.9, 0.8] },
  panel: ENAMEL,
  shield: { set: 'suede', setScale: 0.35, setStrength: [0.12, 1.4, 0.6], ...SOFT },
  cushion: { set: 'leather', setScale: 0.4, setStrength: [0.7, 4, 1.4], ...SOFT },
  frame: BRUSHED,
  shade: ENAMEL,
};

// A material worn as `how` says, lit by the normals its parts carry and not faceted, or no eased
// edge would show. A copy of it is worn the same way: the wear is in its shader, which a plain copy
// leaves behind.
function worn(material, how) {
  material.flatShading = false;
  material.userData.grained = true;
  const plain = material.userData;
  material.userData = { ...plain };
  wear(material, how);
  material.clone = () => {
    const kept = material.userData;
    material.userData = plain;
    const copy = new material.constructor().copy(material);
    material.userData = kept;
    return worn(copy, how);
  };
  return material;
}

// Made once and shared by every file. The lamps are joined zone by zone into a few meshes
// (anvil.js), so a file builds in them freely; one that a file changes as it runs (a lamp
// that blinks, a screen that is redrawn) is made by that file for itself.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    // The troop bay.
    floor: painted(floorPlate, [192, 192], { rough: 0.8, metal: 0.25, bump: 0.008, metre: true }),
    roller: std(COLOURS.roller, { rough: 0.55, metal: 0.55 }),
    wall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.primer), [128, 128], { rough: 0.78, metal: 0.15, bump: 0.006, metre: true }),
    quilt: painted(quilt, [128, 128], { rough: 0.6, metal: 0.3, metre: true }),
    rib: std(COLOURS.rib, { rough: 0.7, metal: 0.35 }),
    tube: std(COLOURS.tube, { rough: 0.35, metal: 0.6, flat: false }),
    webbing: painted(webbing, [128, 128], { rough: 0.95, metal: 0, alpha: true }),
    strap: std(COLOURS.webbing, { rough: 0.95 }),
    locker: std(COLOURS.locker, { rough: 0.7, metal: 0.25 }),
    hazard: painted(hazardStripes, [256, 32], { rough: 0.8, metal: 0.2 }),
    red: std(COLOURS.red, { rough: 0.55, metal: 0.1 }),
    yellow: std(COLOURS.yellow, { rough: 0.6, metal: 0.1 }),
    duct: std('#8A8E86', { rough: 0.5, metal: 0.4, flat: false }),
    tread: painted(grating, [128, 128], { rough: 0.7, metal: 0.3, alpha: true, metre: true }),
    stringer: std('#4A4E48', { rough: 0.6, metal: 0.4 }),
    rail: std('#C9A21E', { rough: 0.5, metal: 0.3, flat: false }),
    // The flight deck.
    deckWall: painted((pen, w, h) => wallPlate(pen, w, h, COLOURS.deckWall), [128, 128], { rough: 0.7, metal: 0.2, bump: 0.004, metre: true }),
    panel: std(COLOURS.panel, { rough: 0.6, metal: 0.35 }),
    shield: std(COLOURS.shield, { rough: 0.95, metal: 0 }),
    cushion: std(COLOURS.seat, { rough: 0.92 }),
    frame: std('#2A2E2C', { rough: 0.55, metal: 0.5 }),
    // Lamps: a lens, glowing; a housing.
    bulb: basic('#F4F6EC'),
    shade: std('#2C2F2C', { rough: 0.6, metal: 0.4 }),
  };
  // The blankets' relief is their stuffing, not their picture: a pad between every four stitches.
  const pads = canvasTex(128, 128, (pen, w, h) => stuffing(pen, w, h));
  pads.wrapS = pads.wrapT = THREE.RepeatWrapping;
  pads.colorSpace = THREE.NoColorSpace;
  shared.quilt.normalMap = pads;
  for (const [name, grain] of Object.entries(GRAIN)) worn(shared[name], { ...WORN, ...grain });
  return shared;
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

// Whether a red tell-tale is lit at time t: off while nothing waits, blinking about twice a second
// while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;

// The sessions drawn on a display's canvas: a title bar, then a row for each, its state's colour, its
// name and its word; or how to make one when there are none.
export function sessionList(pen, w, h, drive = {}, title = 'SESSIONS') {
  pen.fillStyle = '#0A0F0C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E3A2A';
  pen.fillRect(0, 0, w, h * 0.14);
  pen.fillStyle = '#9FD8B0';
  pen.font = `700 ${Math.round(h * 0.09)}px ${MONO}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  pen.fillText(title, w * 0.04, h * 0.07);
  const list = ranked(drive.sessions);
  if (!list.length) {
    pen.fillStyle = '#9FD8B0';
    pen.font = `600 ${Math.round(h * 0.08)}px ${MONO}`;
    EMPTY.forEach((line, i) => pen.fillText(line, w * 0.06, h * (0.32 + i * 0.14)));
    return;
  }
  const rows = Math.min(6, list.length);
  const tall = (h * 0.84) / 6;
  for (let i = 0; i < rows; i += 1) {
    const entry = list[i];
    const y = h * 0.16 + tall * (i + 0.5);
    const colour = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = colour;
    pen.fillRect(w * 0.04, y - tall * 0.3, w * 0.03, tall * 0.6);
    pen.font = `600 ${Math.round(tall * 0.42)}px ${MONO}`;
    pen.fillText(String(entry.name ?? entry.key ?? '').slice(0, 18), w * 0.1, y);
    pen.textAlign = 'right';
    pen.fillText(WORD[entry.status] ?? WORD.unknown, w * 0.96, y);
    pen.textAlign = 'left';
  }
}

///////////////
// Until a part is built
///////////////

// A plain stand-in for the areas of one file, so the ship can be walked before that file builds
// them: each floor of the plan as a plate (a stair as its treads), plain walls round it, each block
// as a box, and the area's lamps. Its materials are copies of the shared ones, kept out of the
// joining anvil.js does, so each piece stays a mesh of its own. A file calls this until it builds its
// own areas.
let standIns = null;
export function blockout({ zones }, areas, prefix) {
  standIns ??= Object.fromEntries(Object.entries(surfaces()).map(([name, material]) => [name, material.clone()]));
  for (const area of areas) {
    const zone = zones[area.zone ?? area.id];
    const bins = { floor: bin(), wall: bin(), rib: bin(), locker: bin(), tread: bin(), stringer: bin(), rail: bin(), bulb: bin(), shade: bin() };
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
        const ys = [shape.floor((x0 + x1) / 2, z0 + 0.01), shape.floor((x0 + x1) / 2, z1 - 0.01)];
        low = Math.min(low, ...ys);
        if (Math.abs(ys[1] - ys[0]) > 0.3) {
          const rising = ys[1] > ys[0];
          stair(bins, [(x0 + x1) / 2, Math.min(...ys), rising ? z0 + 0.3 : z1], [(x0 + x1) / 2, Math.max(...ys), rising ? z1 : z0], x1 - x0, { rails: [false, false] });
        } else {
          plate(bins.floor, points, (ys[0] + ys[1]) / 2);
        }
        continue;
      }
      const y = shape.y ?? 0;
      low = Math.min(low, y);
      plate(bins.floor, points, y, 1, (shape.holes ?? []).map((hole) => outline(hole)));
    }
    for (const b of area.blocks ?? []) {
      const [b0, b1] = [low + Math.max(0, b.low ?? 0), low + Math.min(0.9, b.high ?? 0.9)];
      if (b.r !== undefined) cube(bins.locker, b.r * 1.4, b1 - b0, b.r * 1.4, b.at[0], (b0 + b1) / 2, b.at[1]);
      else if (b.kind === 'rect') cube(bins.locker, b.half[0] * 2, Math.max(0.05, b1 - b0), b.half[1] * 2, b.at[0], (b0 + b1) / 2, b.at[1]);
    }
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (const x of [x0 - 0.05, x1 + 0.05]) cube(bins.wall, 0.04, 2.2, z1 - z0, x, low + 1.1, (z0 + z1) / 2, [x < 0 ? '-u' : '+u']);
    plate(bins.rib, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], low + 2.6, -1);
    const [sx, sy, sz] = area.spawn.at;
    for (let i = 0; i < area.lights; i += 1) lamp(zone, bins, [sx, sy + 2.3, sz - i * 1.8], LAMPS.bay, { power: 1.2, reach: 10 });
    meshes(zone, bins, standIns, `${prefix}-${area.id}-blockout`);
  }
}
