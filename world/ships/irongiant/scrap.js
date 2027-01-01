// The scrap heap beside him, as a thing to point at from his shoulder. He eats metal, as he eats
// his way through Dean's scrapyard in the film: click the heap and his left arm reaches out and
// down to the next piece on top of it, without bending at the waist, so the shoulder under the
// owner stays put. He picks it up, swings it to his mouth, bites it off, chews and narrows his
// eyes, pleased. The six pieces go in a fixed order, a whole car first, which he takes in three
// bites, then the bent rooftop TV aerial (the antenna he bites off Hogarth's house); once all six are gone the next click finds them back on
// the heap and the order starts again.
//
// The heap is a wide, low mound of dark tangled rust, rising to plan.js HEAP.high against his left
// hip, with oil drums, tyres, whole car bodies and the scrap-art mobile on its pole (heap, below).
//
// The heap is far below the shoulder, too far to point at by hand, so its pick target is an
// undrawn disc on the line from the owner's eye, sitting or standing, to the heap's top (kit.js,
// aimAt). He is posed by pose.js alone: this file only works out which piece and how far into
// eating it he is, and adds that to the state the carry (giant.js) hands to pose.
import { THREE } from '../../../storyboard/rig.js';
import { smoothed, roundedBox } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';
import { SEAT, PIECES, TIMING, HEAP, CAR, GRAB, mealOf } from './plan.js';
import { aimAt, aim, hash, merge } from './kit.js';
import { weld } from './skeleton.js';

export const AREAS = [];
export const DOORWAYS = [];

// The heap's top: the middle of the six pieces lying on it, where his hand goes.
export const TOP = [0, 1, 2].map((i) => PIECES.reduce((sum, piece) => sum + piece.at[i], 0) / PIECES.length);
const ACROSS = 1.4;                                 // how wide the disc for the heap's top is, metres there: the pieces on top, not the whole heap, so it stays clear of his ear
const NEAR = 0.6;                                   // how far from the eye its disc is: nearer than his head and ear, which stand between the seat and the heap

// Which piece he eats for the `fed`th click since he was boarded, counted from 1. They go in
// order, so the pieces before it are the ones gone from the heap; the seventh finds all six back.
export function meal(fed) {
  return (((fed - 1) % PIECES.length) + PIECES.length) % PIECES.length;
}

// How many pieces are gone from the heap `p` seconds into eating piece n: the piece leaves the
// heap the moment his hand closes on it.
export function goneAt(n, p) {
  return p >= GRAB ? n + 1 : n;
}

export function build({ zones }) {
  const target = aimAt(zones.shoulder, SEAT.eye, TOP, ACROSS, 'ig-heap', NEAR);
  return { target, fed: 0, seen: 0, asked: false, eat: null, eaten: 0, last: null, visit: null };
}

export const controls = [
  {
    id: 'ig-scrap',
    part: 'ig-heap',
    kind: 'heap',
    label: 'Scrap heap: point him to a piece, and he eats it',
    seconds: TIMING.eat,
    // A click asks; idle starts him eating on the next frame, on its own clock.
    move(p, own, state) {
      if (!own || state?.count === undefined || state.count === own.seen) return;
      own.seen = state.count;
      own.asked = true;
    },
  },
];

// Finish whatever he was eating: a piece he has picked up is gone, one he has not stays.
function stop(own) {
  if (own.eat) own.eaten = goneAt(own.eat.n, own.eat.p);
  own.eat = null;
  own.asked = false;
}

export function idle(t, own, drive = {}, inner = {}) {
  if (!own) return;
  // A new visit, as the carry tells it (giant.js notes the fittings each visit is built with); a
  // gap in the calls is only the page stalling, and he goes on eating.
  const visit = inner.giant?.visit ?? null;
  const fresh = own.last === null || t < own.last || visit !== own.visit;
  own.visit = visit;
  own.last = t;
  if (fresh) {
    // Boarded again: he stood up and was put back as he stands, the heap full.
    own.eat = null;
    own.asked = false;
    own.eaten = 0;
    own.fed = 0;
  }
  const docked = (drive.phase ?? 'docked') === 'docked';
  if (!docked) stop(own);
  if (own.asked && !own.eat && docked) {
    own.fed += 1;
    const n = meal(own.fed);
    own.eat = { n, from: t, p: 0 };
    own.eaten = n;
  }
  own.asked = false;
  if (own.eat) {
    own.eat.p = t - own.eat.from;
    if (own.eat.p >= mealOf(own.eat.n).done) stop(own);
  }
  // Nothing to point at in flight, or while he is still eating the last.
  own.target.visible = docked && !own.eat;

  const state = inner.giant?.state;
  if (!state) return;
  if (state.eye) aim(own.target, state.eye);
  state.eaten = own.eat ? goneAt(own.eat.n, own.eat.p) : own.eaten;
  if (own.eat) state.eat = { n: own.eat.n, p: own.eat.p };
}

export function cockpit() {
  return {};
}

// A box with its edges and corners eased by `r`, in 44 triangles: the six faces stay flat in the
// light and the narrow strips between them roll it round from one face to the next.
function eased(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const ease = Math.min(r, ...half.map((v) => v * 0.8));
  const positions = [];
  const normals = [];
  // The corner of the face across `axis` at the box corner `s`, signs of x, y and z.
  const corner = (axis, s) => [s.map((sign, i) => sign * (half[i] - (i === axis ? 0 : ease))), s.map((sign, i) => (i === axis ? sign : 0))];
  const face = (...ends) => {
    const [a, b, c] = ends.map(([p]) => new THREE.Vector3(...p));
    const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c)) > 0;
    for (const [p, n] of out ? ends : ends.reverse()) {
      positions.push(...p);
      normals.push(...n);
    }
  };
  const quad = (a, b, c, e) => {
    face(a, b, c);
    face(a, c, e);
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const at = (along, su, sv) => {
      const s = [0, 0, 0];
      s[axis] = along;
      s[u] = su;
      s[v] = sv;
      return s;
    };
    for (const side of [-1, 1]) quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => corner(axis, at(side, su, sv))));
    for (const su of [-1, 1]) for (const sv of [-1, 1]) quad(corner(u, at(-1, su, sv)), corner(u, at(1, su, sv)), corner(v, at(1, su, sv)), corner(v, at(-1, su, sv)));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(...[0, 1, 2].map((axis) => corner(axis, [x, y, z])));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// A round shape turned about y from its outline, [radius, height] from the foot up, its flats flat
// and its narrow bands rolling the light round the rim. Triangles of no area are left out.
function turned(outline, sides) {
  const loose = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides).toNonIndexed();
  return smoothed(whole(loose.attributes.position.array), 0.9);
}

// Loose triangles as a geometry, without those that have no area.
function whole(at) {
  const kept = [];
  for (let i = 0; i < at.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3(at[i + k], at[i + k + 1], at[i + k + 2]));
    if (b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-7) kept.push(...a, ...b, ...c);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
}

// A solid round bar of radius r, its ends eased by `e`.
const bar = (r, h, sides, e) => turned([[0, -h / 2], [r - e, -h / 2], [r, e - h / 2], [r, h / 2 - e], [r - e, h / 2], [0, h / 2]], sides);

// An eased box or any shape as a mesh in its parent.
function add(parent, shape, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// The car he eats: a 1950s sedan 2.9 m long, nose toward +z, in three lengths, each closed at its
// ends, laid nose first in one mesh, so a bite is the lengths left out of what is drawn
// (userData.from: where each length starts among its vertices).
const SEDAN = { paint: '#4FA79F', roof: '#E4DCC4', glass: '#10161B', chrome: '#C9CED2', tyre: '#17181A', torn: '#8A4A2C', lamp: '#F3E7B8' };
function sedan() {
  const at = [];
  const turned_ = [];
  const shade = [];
  const from = [];
  const put = (shape, colour, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const loose = shape.index ? shape.toNonIndexed() : shape;
    loose.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const c = new THREE.Color(colour);
    at.push(...loose.attributes.position.array);
    turned_.push(...loose.attributes.normal.array);
    for (let i = 0; i < loose.attributes.position.count; i += 1) shade.push(c.r, c.g, c.b);
  };
  const wheels = (z) => {
    for (const side of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 8, 1, true), SEDAN.tyre, side * 0.62, -0.17, z, 0, 0, Math.PI / 2);
      put(new THREE.CircleGeometry(0.27, 8), SEDAN.tyre, side * 0.72, -0.17, z, 0, side * Math.PI / 2);
      put(new THREE.CircleGeometry(0.13, 6), SEDAN.chrome, side * 0.725, -0.17, z, 0, side * Math.PI / 2);
    }
  };
  const [nose, front, back, tail] = CAR.ends;
  // the bonnet, its grille, lamps and bumper
  from.push(0);
  put(eased(1.36, 0.44, nose - front - 0.04, 0.1), SEDAN.paint, 0, 0, (nose + front) / 2);
  put(new THREE.BoxGeometry(1.4, 0.12, 0.1), SEDAN.chrome, 0, -0.14, nose + 0.02);
  put(new THREE.PlaneGeometry(0.72, 0.16), SEDAN.glass, 0, 0.04, nose + 0.002);
  for (const side of [-1, 1]) put(new THREE.CircleGeometry(0.11, 7), SEDAN.lamp, side * 0.52, 0.08, nose + 0.004);
  wheels((nose + front) / 2 + 0.02);
  // the cabin, its glass and roof
  from.push(at.length / 3);
  put(new THREE.BoxGeometry(1.36, 0.44, front - back - 0.02), SEDAN.paint, 0, 0, 0);
  put(new THREE.BoxGeometry(1.18, 0.34, front - back - 0.12), SEDAN.glass, 0, 0.36, 0);
  put(new THREE.BoxGeometry(1.16, 0.08, front - back - 0.16), SEDAN.roof, 0, 0.56, 0);
  for (const z of [-0.4, 0.02]) put(new THREE.BoxGeometry(1.22, 0.36, 0.06), SEDAN.paint, 0, 0.36, z);
  put(new THREE.PlaneGeometry(1.1, 0.3), SEDAN.torn, 0, 0, front - 0.006);
  // the boot, its lamps and bumper
  from.push(at.length / 3);
  put(eased(1.34, 0.42, back - tail - 0.04, 0.1), SEDAN.paint, 0, 0, (back + tail) / 2);
  put(new THREE.BoxGeometry(1.4, 0.12, 0.1), SEDAN.chrome, 0, -0.14, tail - 0.02);
  put(new THREE.PlaneGeometry(1.08, 0.3), SEDAN.torn, 0, 0, back - 0.016);
  for (const side of [-1, 1]) put(new THREE.PlaneGeometry(0.16, 0.12), '#A8281E', side * 0.5, 0.08, tail - 0.002, 0, Math.PI);
  wheels((back + tail) / 2);
  const shape = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(turned_, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 }));
  mesh.castShadow = true;
  mesh.userData.from = from;
  return mesh;
}

// What flies off at a bite: bits of bodywork and hot sparks, thrown by pose.js (crumbs).
export const CRUMBS = 30;
function crumbs(b) {
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.7), new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false }), CRUMBS);
  for (let i = 0; i < CRUMBS; i += 1) mesh.setColorAt(i, new THREE.Color('#FFFFFF'));
  mesh.name = 'ig-crumbs';
  mesh.frustumCulled = false;
  mesh.visible = false;
  b.root.add(mesh);
  b.crumbs = mesh;
}

// One piece of scrap he can eat, made in metres round its own middle, as one mesh.
function piece(id, own) {
  if (id === 'car') return sedan();
  const shapes = [];
  const put = (shape, x, y, z, rx = 0, ry = 0, rz = 0) => shapes.push([shape, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))]);
  let material = own.rust;
  if (id === 'aerial') {
    // The rooftop TV aerial: the mast, and the bent crossbars of the array along it.
    material = own.alu;
    put(bar(0.07, 2.1, 8, 0.02), 0, 0, 0, 0, 0, 0.12);
    for (const [y, long, bent] of [[0.65, 1.4, 0.15], [0.28, 1.15, -0.1], [-0.1, 0.95, 0.3], [-0.45, 0.75, 0.05]]) put(new THREE.CylinderGeometry(0.045, 0.045, long, 6), 0.04, y, 0, Math.PI / 2, bent, 0);
    put(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), 0.3, 0.25, 0, 0, 0, 1.0);
  } else if (id === 'hubcap') {
    material = own.chrome;
    // Pressed from one sheet: a rolled rim, a shallow dish and the dome in its middle.
    put(turned([[0, -0.025], [0.325, -0.025], [0.34, -0.012], [0.31, 0.025], [0.17, 0.02], [0.14, 0.1], [0.08, 0.16], [0, 0.18]], 14), 0, 0, 0);
  } else if (id === 'rail') {
    material = own.steel;
    put(eased(1.6, 0.05, 0.16, 0.014), 0, -0.07, 0);
    put(new THREE.BoxGeometry(1.6, 0.1, 0.03), 0, 0, 0);
    put(eased(1.6, 0.05, 0.08, 0.016), 0, 0.07, 0);
  } else if (id === 'door') {
    material = own.turq;
    put(eased(1.05, 0.55, 0.07, 0.025), 0, -0.15, 0);
    put(eased(0.08, 0.42, 0.05, 0.015), -0.45, 0.33, 0);
    put(eased(0.85, 0.06, 0.05, 0.015), 0.0, 0.52, 0, 0, 0, -0.06);
    put(eased(0.06, 0.4, 0.05, 0.015), 0.42, 0.3, 0, 0, 0, 0.12);
  } else {
    material = own.drum;
    // Its two rolled hoops stand proud of it, the drum he holds up close.
    put(turned([[0, -0.43], [0.265, -0.43], [0.29, -0.405], [0.29, -0.235], [0.302, -0.2], [0.29, -0.165], [0.29, 0.165], [0.302, 0.2], [0.29, 0.235], [0.29, 0.405], [0.265, 0.43], [0, 0.43]], 10), 0, 0, 0);
  }
  const mesh = new THREE.Mesh(merge(shapes), material);
  mesh.castShadow = true;
  return mesh;
}

// The lowest points of a mesh as it is placed in its parent, each at least `apart` metres across
// the deck from the others, lowest first.
function lowPoints(mesh, apart = 0.5) {
  mesh.updateMatrix();
  const at = mesh.geometry.attributes.position;
  const points = [];
  for (let i = 0; i < at.count; i += 1) points.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrix));
  points.sort((one, two) => one.y - two.y);
  const picked = [];
  for (const point of points) if (picked.every((kept) => Math.hypot(kept.x - point.x, kept.z - point.z) > apart)) picked.push(point);
  return picked;
}

// The heap's ground plan: a grid of heights over his left side, wider than it is high. It rises
// from the deck at x 4.0, 0.2 m off his hanging left hand (x 3.8), up a ragged slope to its crest
// at 5.6 beside his hip, and beyond falls away low and long, to the scrapyard's flat ground.
const GRID_X = [4.0, 4.5, 5.0, 5.6, 6.3, 7.0, 7.7, 8.4, 9.2, 10.0, 10.8];
const GRID_Z = [-4.8, -3.9, -3.0, -2.1, -1.2, -0.3, 0.6, 1.5, 2.4, 3.3, 4.2];

// How high the mound stands at (x, z) in the hull, before the ragged edge is added to it.
function mound(x, z) {
  if (x < GRID_X[0] + 1e-6) return 0;
  const rise = Math.min(1, (x - GRID_X[0]) / (HEAP.crest[0] - GRID_X[0]));
  const along = Math.min(1, Math.max(0, x - HEAP.crest[0]) / 5.6);
  const across = Math.max(0, 1 - (((z - HEAP.crest[1]) / 5.2) ** 2));
  const round = Math.hypot(x - HEAP.at[0], z - HEAP.at[1]);
  const edge = Math.min(1, Math.max(0, (4.7 - round) / 1.3));
  return HEAP.high * 0.97 * Math.sqrt(rise) * (1 - along) ** 1.6 * across ** 0.45 * edge * edge * (3 - 2 * edge);
}

// The tangled junk, as [shape, where, how big, how it lies]: the cars, drums, tyres and beams
// thrown on the mound, each at [x, z] in the hull and sunk to a hold in the ground under it.
const CARS = [[5.6, -1.9, 0.5, 0.2, 0.1, 'faded'], [7.6, 1.6, 2.2, -0.35, 0.3, 'rust2'], [8.6, -2.6, 4.0, 0.5, -0.4, 'red']];
const DRUMS = [[5.0, 2.4, 0.4, 0.3], [6.4, -3.3, 1.3, 1.45], [8.8, 0.1, 2.5, 1.2], [9.8, 2.7, 0.2, 0.1]];
const TYRES = [[5.9, 0.6, 0.9], [7.9, -1.7, 2.0]];
const BEAMS = [[5.2, -3.0, 3.6, 2.8, 0.5], [6.4, -0.3, 2.9, 0.9, 0.6], [8.0, 0.2, 3.3, 2.1, 0.4], [9.2, 1.9, 2.6, 0.6, 0.5], [9.9, -1.6, 2.2, 2.4, 0.4]];

// The heap: a corner of Dean's scrapyard on his left, ground equipment that stays on the berth
// when he flies. A wide, low mound of dark tangled rust, ragged and rounded, rising to 8.0 m at
// the crest beside his left hip; whole car bodies, oil drums, tyres and bent beams thrown into
// it; and, beside it, the scrap-art mobile on its tall pole (frame 22). On top lie the six
// pieces he eats, each on a lump of junk cut to its lowest point.
export function heap(g, b, own) {
  const yard = ground(g);
  yard.name = 'ig-heap';
  yard.position.set(HEAP.at[0], 0, HEAP.at[1]);
  const set = (mesh, [x, y, z], rx = 0, ry = 0, rz = 0, shadow = true) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = shadow;
    yard.add(mesh);
    return mesh;
  };
  // Hull to yard coordinates, and the mound's height under a spot (the grid's own, so it is the
  // height of the surface that is drawn).
  const nodes = GRID_X.map((x, i) => GRID_Z.map((z, j) => {
    const rag = i === 0 ? 0 : (hash(i * 17 + j * 5) - 0.5) * 1.9;
    const low = mound(x, z);
    return low > 0.4 ? low + rag * Math.min(1, low / 1.5) : 0;
  }));
  const skin = (x, z) => {
    const fx = (Math.min(Math.max(x, GRID_X[0]), GRID_X.at(-1)));
    const fz = (Math.min(Math.max(z, GRID_Z[0]), GRID_Z.at(-1)));
    const i = Math.min(GRID_X.length - 2, GRID_X.findIndex((v) => v > fx) - 1);
    const j = Math.min(GRID_Z.length - 2, GRID_Z.findIndex((v) => v > fz) - 1);
    const u = (fx - GRID_X[Math.max(0, i)]) / (GRID_X[i + 1] - GRID_X[Math.max(0, i)]);
    const w = (fz - GRID_Z[Math.max(0, j)]) / (GRID_Z[j + 1] - GRID_Z[Math.max(0, j)]);
    const lo = nodes[i][j] * (1 - u) + nodes[i + 1][j] * u;
    const hi = nodes[i][j + 1] * (1 - u) + nodes[i + 1][j + 1] * u;
    return lo * (1 - w) + hi * w;
  };

  // The mound itself: one mesh, a curved surface through the ragged heights with a spot between
  // every two of them, so it swells and sags as a heap does. Where it lies flat on the deck it is
  // left out.
  const finer = (row, blend) => row.flatMap((value, i) => (i === row.length - 1 ? [value] : [value, blend(row[Math.max(0, i - 1)], value, row[i + 1], row[Math.min(row.length - 1, i + 2)])]));
  const half = (row) => finer(row, (before, a, b) => (a + b) / 2);
  const curve = (row) => finer(row, (before, a, b, after) => (a + b > 0 ? Math.max(0, (9 * (a + b) - before - after) / 16) : 0));
  const near = GRID_X.length + 1;                   // the far, low side keeps the plain grid: only the near side and the crest are seen close
  const thin = (row) => row.filter((value, i) => i <= near || i % 2 === 0);
  const xs = thin(half(GRID_X));
  const zs = half(GRID_Z);
  const along = nodes.map(curve);
  const across = zs.map((z, j) => thin(curve(along.map((row) => row[j]))));
  const positions = [];
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < zs.length - 1; j += 1) {
      const at = (a, c) => [xs[i + a] - HEAP.at[0], across[j + c][i + a], zs[j + c] - HEAP.at[1]];
      const [a, c, d, e] = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      const flip = Math.abs(a[1] - d[1]) > Math.abs(c[1] - e[1]);   // cut along the leveler way, for a more even foot
      for (const facet of flip ? [[a, e, c], [c, e, d]] : [[a, e, d], [a, d, c]]) if (facet.some((point) => point[1] > 0)) positions.push(...facet.flat());
    }
  }
  const lump = new THREE.Mesh(smoothed(whole(positions), 1.2), own.rust2);
  lump.name = 'ig-mound';
  set(lump, [0, 0, 0]);

  // Whatever is placed on the mound sits at a spot, sunk into it, and never under the deck.
  const lay = (mesh, x, z, sink, lift, rx, ry, rz) => {
    mesh.rotation.set(rx, ry, rz);
    mesh.position.set(x - HEAP.at[0], Math.max(skin(x, z) - sink, 0) + lift, z - HEAP.at[1]);
    mesh.castShadow = true;
    yard.add(mesh);
    mesh.updateMatrixWorld(true);
    const low = new THREE.Box3().setFromObject(mesh).min.y;
    if (low < 0) mesh.position.y -= low;
    return mesh;
  };

  // The six he eats, where plan.js puts them, and where each sits in his left hand once he has
  // picked it up: the same piece, moved (pose).
  crumbs(b);
  const rests = {};
  for (const { id, at: spot, turn } of PIECES) {
    const top = piece(id, own);
    set(top, [spot[0] - HEAP.at[0], spot[1], spot[2] - HEAP.at[1]], ...turn);
    top.name = `ig-piece-${id}`;
    top.userData = { yard, at: top.position.clone(), turn: top.rotation.clone(), from: top.userData.from ?? null };
    b.pieces.heap.push(top);
    rests[id] = lowPoints(top);
  }

  // What each piece lies on: a lump of bent junk under its lowest point, its top at that point and
  // its foot down in the mound.
  const SUPPORTS = { car: 'rust2', aerial: 'cream', rail: 'rust', door: 'rust', hubcap: 'drum', drum: 'red' };
  for (const [id, metal] of Object.entries(SUPPORTS)) {
    const low = rests[id][0];
    const foot = Math.max(skin(low.x + HEAP.at[0], low.z + HEAP.at[1]) - 0.6, 0);
    const high = Math.max(low.y - foot, 0.2);
    add(yard, eased(0.95, high, 0.8, 0.07), own[metal], low.x, foot + high / 2, low.z).rotation.y = 0.3 + hash(id.length) * 2;
  }

  // Whole car bodies, half in the mound: a body, its cabin and the dark line of its windows.
  for (const [x, z, turn, rx, rz, paint] of CARS) {
    const car = new THREE.Group();
    add(car, roundedBox(1.8, 0.55, 3.6, 0.2), own[paint], 0, 0, 0);
    add(car, eased(1.5, 0.45, 1.6, 0.1), own[paint], 0, 0.48, -0.2);
    add(car, new THREE.BoxGeometry(1.54, 0.18, 1.2), own.nozzle, 0, 0.5, -0.2, false);
    lay(car, x, z, 0.45, 0.35, rx, turn, rz);
  }

  // Oil drums, standing and lying, and tyres.
  for (const [x, z, turn, lie] of DRUMS) {
    const drum = new THREE.Mesh(bar(0.29, 0.86, 10, 0.025), own.drum);
    lay(drum, x, z, 0.25, 0.35, lie, turn, lie > 1 ? 0.3 : 0.1);
  }
  for (const [x, z, turn] of TYRES) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.2, 6, 11), own.tyre);
    lay(tyre, x, z, 0.1, 0.5, 0.9 + turn * 0.3, turn, 0.4);
  }

  // Bent beams, girders and sheets of steel thrown across it.
  for (const [x, z, long, turn, lean] of BEAMS) {
    const beam = new THREE.Mesh(eased(0.18, 0.22, long, 0.035), own.rust);
    lay(beam, x, z, 0.1, 0.3, lean, turn, 0.3);
  }

  // The scrap-art mobile on its pole (frame 22): a tall brown pole standing in the yard, a
  // crossbar at its head with the arm and its hanging pieces: a blue car on a wire, a wooden
  // drum, a plank and a weight, all dark against the sky.
  const [mx, mz] = HEAP.mobile.at;
  const top = HEAP.mobile.high;
  const mobile = new THREE.Group();
  add(mobile, new THREE.CylinderGeometry(0.1, 0.13, top, 10), own.rust, 0, top / 2, 0);
  add(mobile, eased(3.4, 0.09, 0.09, 0.025), own.nozzle, -1.1, top - 0.15, 0).rotation.z = 0.05;
  add(mobile, new THREE.BoxGeometry(0.09, 0.45, 0.09), own.nozzle, 0.55, top + 0.1, 0, false);
  add(mobile, eased(2.2, 0.07, 0.07, 0.025), own.nozzle, -2.4, top - 0.95, 0).rotation.z = -0.08;
  add(mobile, new THREE.BoxGeometry(0.04, 1.1, 0.04), own.nozzle, -0.9, top - 0.8, 0, false);
  add(mobile, new THREE.BoxGeometry(0.04, 0.85, 0.04), own.nozzle, -3.3, top - 1.4, 0, false);
  const wagon = new THREE.Group();
  wagon.position.set(-3.3, top - 2.2, 0);
  wagon.rotation.set(0.2, 0.4, 2.9);
  mobile.add(wagon);
  add(wagon, eased(0.8, 0.4, 1.7, 0.1), own.faded, 0, 0, 0);
  add(wagon, eased(0.7, 0.3, 0.8, 0.1), own.faded, 0, 0.3, 0);
  add(mobile, new THREE.CylinderGeometry(0.17, 0.17, 0.7, 12), own.rust2, -2.0, top - 1.7, 0).rotation.z = Math.PI / 2;
  add(mobile, eased(0.22, 0.9, 0.07, 0.025), own.rust2, -1.9, top - 0.45, 0);
  add(mobile, new THREE.BoxGeometry(0.7, 0.07, 0.07), own.rust, -0.6, top - 0.55, 0, false);
  lay(mobile, mx, mz, 0.2, 0, 0, 0, 0);
  weld(yard, new Set([...b.pieces.heap, lump]), true);
  return yard;
}
