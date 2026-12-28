// The cargo bay, catwalks and 7G pressure passage (frames 12–21), and both shuttle interiors
// (the QMx cutaway). Pressed steel closes the aft end of the bay. Open stairs lead to the
// catwalks and their two shuttle hatches. The sliding inner leaves move with the outer ramp.
//
// Everything in the room is in the room's coordinates (plan.js): the bay's floor at y = 0, the
// middle of the cargo door's sill at the origin, the nose toward +z, port toward +x.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { ADDITIONS, AIRLOCK_END, AREAS as ALL, DOORWAYS as WAYS, LAYOUT, UP, BAY, GROW, EYE, wall } from './plan.js';
import { SILL, DOOR, stairSteps } from './lines.js';
import { lower } from './ramp.js';
import {
  bin, block, cube, rod, pipe, quad, plate, mesh, meshes, crate, lamp, hazardEdge,
  surfaces, unit, fill, gate, oval, pressureOutline, lattice, painted, rampGrating, FACE, HAN,
} from './kit.js';

export const AREAS = ALL.cargo;
export const DOORWAYS = WAYS.cargo;
const [AIRLOCK, ...SHUTTLES] = ADDITIONS.cargo.areas;
const [AIRLOCK_WAY, ...SHUTTLE_WAYS] = ADDITIONS.cargo.doorways;
export const FITTED = [AIRLOCK.id, ...SHUTTLES.map(({ id }) => id)];

const TAU = Math.PI * 2;
const PI = Math.PI;

///////////////
// Measures
///////////////

const FORE = LAYOUT.bay.fore;                                          // the bay's forward wall, the cargo door's
const AFT = LAYOUT.bay.aft;                                            // its aft wall
const SIDE = LAYOUT.bay.walls;                                         // the lattice walls' half width, floor to catwalk
const CEIL = LAYOUT.bay.ceiling;                                       // the ceiling, the galley's underside
const DOORWAY = { half: DOOR.half * GROW, high: DOOR.high * GROW };    // the cargo door in the forward wall
const INNER = LAYOUT.innerDoors;                                       // the inner doors' leaves
const POCKET = INNER.z - 0.15;                                         // the bay face of the bulkhead the leaves slide into
const OPENING = { half: INNER.half - 0.05, high: INNER.high - 0.15 };  // the opening in that bulkhead
const STAIR = LAYOUT.stairs;                                           // x of the port stair, its foot and its head
const WALK = LAYOUT.catwalk;                                           // the catwalks' inner edge and spans
const DECK = UP - 0.12;                                                // the catwalks' underside, where the walls under them stop
const RIBS = [-1.3, -2.8, -4.3, -5.8, -7.3];                           // the ribs, every metre and a half from the aft wall
const LOW = LAYOUT.lowerDoor;
const HIGH = LAYOUT.aftDoor;
const RIM = LAYOUT.hoop.rim;
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const LOCK = { ...AIRLOCK_WAY, panel: 0.69, top: 2.55, sill: 0.025 };
const TUB = { r: 0.37, deep: 0.28, tilt: 0.95, hang: [0, UP + 1.05, WALK.aft[0]], chains: 0.41 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n);

// The upper walls, over the side catwalks: as far out as the catwalks' floor reaches (plan.js keeps
// it clear of the hull at the floor and at the eye), never inside the lattice walls under them; a
// straight run between ribs. upper(z) is the wall's x at room z.
const STATIONS = [FORE, ...RIBS, AFT, LAYOUT.shuttles.z - 1.8, LAYOUT.shuttles.z + 1.8].sort((a, b) => b - a);
const reach = (z) => Math.min(wall(z, UP + 0.3), wall(z, UP + EYE + 0.1));
const OUT = STATIONS.map((z) => {
  const extent = Math.max(SIDE, reach(z) + 0.05);
  return Math.abs(z - LAYOUT.shuttles.z) <= 1.801 ? Math.min(5.18, extent) : extent;
});
function upper(z) {
  for (let i = 0; i < STATIONS.length - 1; i += 1) {
    const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
    if (z <= z0 + 1e-9 && z >= z1 - 1e-9) return OUT[i] + ((OUT[i + 1] - OUT[i]) * (z - z0)) / (z1 - z0);
  }
  return z > FORE ? OUT[0] : OUT[OUT.length - 1];
}
// The stations of the upper wall from z0 to z1, both ends included.
const stationsIn = (z0, z1) => [z0, ...STATIONS.filter((z) => z < z0 - 1e-6 && z > z1 + 1e-6), z1];

///////////////
// Flat faces and small makers
///////////////

// A flat face from an outline of [u, v] corners with `holes` cut out of it, laid on the plane through
// `o` along `U` and `V`, facing `n`.
function face(into, outline, holes, o, U, V, n) {
  const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const at = (k) => [0, 1, 2].map((d) => o[d] + U[d] * p.getX(k) + V[d] * p.getY(k));
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]];
    const corners = tri.map(at);
    const order = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])).reduce((s, v, d) => s + v * n[d], 0) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...corners[k]);
      into.normal.push(...n);
      into.uv.push(p.getX(tri[k]), p.getY(tri[k]));
    }
  }
  geometry.dispose();
}

// A rectangle's outline, [u0, v0] to [u1, v1].
const rectangle = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

// A round disc of `sides` about c, facing along `axis`: a drum's lid, a boss.
function disc(into, c, axis, r, sides = 12, shade = null) {
  const n = unit(axis);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(side, n);
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const at = (t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
    const tri = [c, at(a), at(b)];
    const order = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])).reduce((s, v, d) => s + v * n[d], 0) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k2 of order) {
      into.position.push(...tri[k2]);
      into.normal.push(...(shade ?? n));
      into.uv.push(0, 0);
    }
  }
}

// The triangles of a heap from its `from`th number on given smooth normals: faces that turn less than
// `crease` from one to the next share theirs, so an eased edge or a curve in flats is lit as a curve.
function soften(into, from, crease = 0.9) {
  const part = new THREE.BufferGeometry();
  part.setAttribute('position', new THREE.Float32BufferAttribute(into.position.slice(from), 3));
  const normals = smoothed(part, crease).attributes.normal.array;
  for (let i = 0; i < normals.length; i += 1) into.normal[from + i] = normals[i];
  part.dispose();
}

// A padded or moulded block: block()'s place and size, its edges and corners rounded to `r`.
function padded(into, c, axes, half, r, steps = 2) {
  const frame = axes.map(unit);
  const geometry = roundedBox(...half.map((v) => v * 2), r, steps);
  const turned = (a, k) => [0, 1, 2].map((d) => a[k] * frame[0][d] + a[k + 1] * frame[1][d] + a[k + 2] * frame[2][d]);
  const [p, n] = [geometry.attributes.position.array, geometry.attributes.normal.array];
  for (let k = 0; k < p.length; k += 3) {
    into.position.push(...add(c, turned(p, k)));
    into.normal.push(...turned(n, k));
    into.uv.push(0, 0);
  }
  geometry.dispose();
}

// A round body turned about the line from a along `axis`: `profile` its [along, radius] from one end
// to the other, a radius of 0 closing it.
function turned(into, a, axis, profile, sides) {
  const n = unit(axis);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(side, n);
  const at = ([along, r], k) => {
    const t = (k / sides) * TAU;
    return [0, 1, 2].map((d) => a[d] + n[d] * along + r * (Math.cos(t) * side[d] + Math.sin(t) * up[d]));
  };
  const from = into.position.length;
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [p, q] = [profile[i], profile[i + 1]];
    for (let k = 0; k < sides; k += 1) {
      const corners = [at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)];
      const tris = [];
      if (p[1] > 0) tris.push([0, 2, 1]);
      if (q[1] > 0) tris.push([0, 3, 2]);
      for (const tri of tris) for (const c of tri) {
        into.position.push(...corners[c]);
        into.normal.push(...n);
        into.uv.push(0, 0);
      }
    }
  }
  soften(into, from);
}

// The sides a drum of a radius needs to read as round.
const around = (r) => (r < 0.03 ? 10 : r < 0.06 ? 14 : r < 0.12 ? 20 : 28);

// A drum from a to b: its side and both its ends, the edge round each end eased.
function drum(into, a, b, r, sides = 12) {
  const axis = sub(b, a);
  const long = Math.hypot(...axis);
  const e = Math.min(0.012, r * 0.2, long * 0.3);
  turned(into, a, axis, [[0, 0], [0, r - e], [e, r], [long - e, r], [long, r - e], [long, 0]], Math.max(sides, around(r)));
}

// A chain from a to b: links of `link` length, each turned a quarter from the last.
function chain(into, a, b, { link = 0.1, thick = 0.013 } = {}) {
  const long = Math.hypot(...sub(b, a));
  const axis = unit(sub(b, a));
  const side0 = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const side1 = cross(axis, side0);
  const n = Math.max(1, Math.round(long / (link * 0.72)));
  for (let k = 0; k < n; k += 1) {
    const c = add(a, scale(axis, ((k + 0.5) * long) / n));
    const s = k % 2 ? side0 : side1;
    const ends = [[-0.5, 0], [-0.28, 0.27], [0.28, 0.27], [0.5, 0], [0.28, -0.27], [-0.28, -0.27]].map(([u, v]) => add(c, add(scale(axis, u * link), scale(s, v * link))));
    pipe(into, [...ends, ends[0]], thick, 3);
  }
}

// A hook at the foot of a chain at c: its shank and its bend.
function hook(into, c) {
  rod(into, c, add(c, [0, -0.12, 0]), 0.018, 4);
  pipe(into, [[0, -0.12, 0], [0.05, -0.17, 0], [0.09, -0.12, 0], [0.08, -0.06, 0]].map((p) => add(c, p)), 0.016, 4);
}

///////////////
// Words, drawn once on one canvas
///////////////

// Every stencil and the shuttle hatches' faces share one canvas, so the bay draws them in one call.
// Each cell is [x, y, w, h] in pixels of the 1024 square; each small stencil is painted with the
// plate it sits on, so the lettering can never run past it.
const SHEET = 1024;
const CELLS = {
  ramp: [512, 0, 256, 128],
  sevenG: [768, 0, 256, 256],
  shuttle1: [0, 0, 256, 96],
  shuttle2: [256, 0, 256, 96],
  mule: [0, 96, 256, 96],
  bay1: [512, 256, 256, 128],
  bay2: [768, 256, 256, 128],
  lock: [512, 384, 256, 128],
  crate: [0, 768, 512, 128],
  medical: [0, 896, 512, 128],
};

// Words fitted inside `w` less a margin, centred on [x, y], `size` the most pixels high; then their
// Chinese under them if given.
function fitted(pen, words, x, y, w, size, ink, han = '') {
  pen.font = `700 ${Math.round(size)}px ${FACE}`;
  const wide = pen.measureText?.(words)?.width || words.length * size * 0.55;
  const px = Math.min(size, (size * w * 0.86) / wide);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `700 ${Math.round(px)}px ${FACE}`;
  pen.fillText(words, x, y);
  if (han) {
    pen.font = `700 ${Math.round(px * 0.8)}px ${HAN}`;
    pen.fillText(han, x, y + px * 1.05);
  }
}

// A painted plate, worn at its edges.
function plaque(pen, w, h, ground, edge) {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = Math.max(3, h * 0.05);
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
}

function sheet(pen) {
  pen.clearRect(0, 0, SHEET, SHEET);
  const cell = (name, draw) => {
    const [x, y, w, h] = CELLS[name];
    pen.save();
    pen.translate(x, y);
    draw(w, h);
    pen.restore();
  };
  cell('ramp', (w, h) => {
    plaque(pen, w, h, '#2C2A26', '#8A8478');
    fitted(pen, 'RAMP', w / 2, h * 0.36, w, h * 0.42, '#E8E0C8', '舱门');
  });
  // The 7G: black stencil on the worn cream panel by the airlock, its warning over it (frame 15).
  cell('sevenG', (w, h) => {

    fitted(pen, '危 险', w / 2, h * 0.24, w * 0.8, h * 0.17, '#7A2E1C');
    fitted(pen, '7G  ›', w / 2, h * 0.62, w, h * 0.46, '#26231E');
  });
  for (const i of [1, 2]) cell('shuttle' + i, (w, h) => {
    plaque(pen, w, h, '#475250', '#9D9B82');
    fitted(pen, 'SHUTTLE ' + i, w / 2, h / 2, w, h * 0.45, '#E5DBB8');
  });
  cell('mule', (w, h) => {
    fitted(pen, 'MF-813', w / 2, h * 0.42, w, h * 0.62, '#423F32');
    for (const x of [18, w - 25]) {
      pen.fillStyle = '#703F2D';
      pen.fillRect(x, h * 0.72, 8, 10);
    }
  });
  cell('bay1', (w, h) => fitted(pen, 'C-01', w / 2, h * 0.5, w, h * 0.62, '#D9CFAE'));
  cell('bay2', (w, h) => fitted(pen, 'C-02', w / 2, h * 0.5, w, h * 0.62, '#D9CFAE'));
  cell('lock', (w, h) => {
    plaque(pen, w, h, '#3A3832', '#8A8478');
    fitted(pen, 'AIRLOCK', w / 2, h * 0.5, w, h * 0.46, '#D8D0B8');
  });
  const words = (name, line, han, size, ink) => cell(name, (w, h) => fitted(pen, line, w / 2, h * (han ? 0.34 : 0.5), w, h * size, ink, han));
  words('crate', 'SERENITY  03-K64', '宁静', 0.36, '#2A241C');
  words('medical', 'MEDICAL SUPPLIES', '医疗用品', 0.34, '#7A2E1C');
}

// A stencil from the sheet laid flat at c, `right` and `up` its axes, `w` by `h`.
function decal(into, name, c, right, up, w, h) {
  const [px, py, pw, ph] = CELLS[name];
  const trim = 4;  // pixels kept off its cell's edges, so the next cell never shows along them
  const [u0, u1] = [(px + trim) / SHEET, (px + pw - trim) / SHEET];
  const [v0, v1] = [1 - (py + ph - trim) / SHEET, 1 - (py + trim) / SHEET];
  const [wide, high] = [w * (1 - (2 * trim) / pw), h * (1 - (2 * trim) / ph)];
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + (right[d] * i * wide) / 2 + (up[d] * j * high) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

///////////////
// The walls
///////////////

// A wall of the bay: its dark backing plate, the mesh over it, and the lattice of braces over that,
// one X in a diamond to each bay between `posts` (u along the wall) and each tier between `tiers`
// (heights over o). `o` is the wall's foot at u = 0, U along it, n into the room. `holes` are cut
// from the plate and the mesh; `skip(u0, u1, v0)` leaves a bay of braces out.
function latticeWall(bins, { o, U, n, posts, tiers, holes = [], skip = () => false }) {
  const V = [0, 1, 0];
  const [u0, u1] = [posts[0], posts[posts.length - 1]];
  const [v0, v1] = [tiers[0], tiers[tiers.length - 1]];
  face(bins.backing, rectangle(u0, v0, u1, v1), holes, o, U, V, n);
  face(bins.mesh, rectangle(u0, v0, u1, v1), holes, add(o, scale(n, 0.025)), U, V, n);
  const point = (u, v) => add(add(o, scale(U, u)), [0, v, 0]);
  for (let i = 0; i < posts.length - 1; i += 1) {
    if (Math.abs(posts[i + 1] - posts[i]) < 0.3) continue;
    for (let j = 0; j < tiers.length - 1; j += 1) {
      if (skip(posts[i], posts[i + 1], tiers[j])) continue;
      lattice(bins.bar, point(posts[i], tiers[j]), point(posts[i + 1], tiers[j]), tiers[j + 1] - tiers[j], { every: 9, bar: 0.095, off: 0.07, toward: n });
    }
  }
}

function walls(bins) {
  // The lattice walls down both sides, the floor to the catwalks, braced in two tiers between the
  // ribs; the port one round the airlock's plate, braced over it.
  const [, , lockZ] = LOCK.at;
  const foreLock = lockZ + LOCK.panel;
  const aftLock = lockZ - LOCK.panel;
  const shuttleZ = LAYOUT.shuttles.z;
  const shuttleHalf = SHUTTLE_WAYS[0].span[0] / 2 + 0.13;
  const upperStations = [...STATIONS, shuttleZ - shuttleHalf, shuttleZ + shuttleHalf].sort((a, b) => b - a);
  for (const side of [-1, 1]) {
    const port = side > 0;
    const runs = port ? [[POCKET, -1.3, foreLock], [aftLock, -4.3, -5.8, -7.3, AFT]] : [[POCKET, ...RIBS, AFT]];
    const normal = [-side, 0, 0];
    for (const posts of runs) latticeWall(bins, {
      o: [side * SIDE, BAY, 0], U: [0, 0, 1], n: normal, posts, tiers: [0, 2.05, DECK],
    });
    if (port) latticeWall(bins, {
      o: [SIDE, BAY, 0], U: [0, 0, 1], n: normal, posts: [foreLock, aftLock], tiers: [LOCK.top, DECK],
    });
    for (let i = 0; i < upperStations.length - 1; i += 1) {
      const [z0, z1] = upperStations.slice(i, i + 2);
      if (Math.abs((z0 + z1) / 2 - shuttleZ) < shuttleHalf) continue;
      const a = [side * upper(z0), UP - 0.1, z0];
      const b = [side * upper(z1), UP - 0.1, z1];
      const along = unit(sub(b, a));
      const n = scale(unit(cross([0, 1, 0], along)), side);
      latticeWall(bins, { o: a, U: along, n, posts: [0, Math.hypot(b[0] - a[0], z1 - z0)], tiers: [0, CEIL - a[1]] });
      const middle = scale(add(a, b), 0.5);
      const fitting = add(add(middle, scale(n, 0.065)), [0, 1.2, 0]);
      drum(bins.rib, fitting, add(fitting, scale(n, 0.09)), 0.13, 12);
      disc(bins.edge, add(fitting, scale(n, 0.095)), n, 0.085, 20);
    }
    for (const z of RIBS) {
      const low = port && z < foreLock && z > aftLock ? LOCK.top : 0;
      block(bins.rib, [side * (SIDE - 0.045), (low + DECK) / 2, z], AXES, [0.08, (DECK - low) / 2, 0.095]);
      if (Math.abs(z - shuttleZ) > shuttleHalf) block(bins.rib, [side * (upper(z) - 0.07), (UP + CEIL) / 2, z], AXES, [0.08, (CEIL - UP) / 2, 0.095]);
    }
    for (const y of [2.05, 3.36]) {
      const runs = port && y < LOCK.top ? [[POCKET, foreLock + 0.08], [aftLock - 0.08, AFT]] : [[POCKET, AFT]];
      for (const [a, b] of runs) {
        const x = side * (SIDE - 0.14);
        rod(bins.pipe, [x, y, a], [x, y, b], 0.041, 8);
        for (const z of RIBS.filter((z) => z < a && z > b)) rod(bins.rib, [x, y, z - 0.045], [x, y, z + 0.045], 0.055, 8);
      }
    }
  }

  for (const z of RIBS) {
    block(bins.stringer, [0, CEIL - 0.16, z], AXES, [upper(z), 0.14, 0.065], ['+v']);
    block(bins.rib, [0, CEIL - 0.31, z], AXES, [upper(z) - 0.05, 0.023, 0.14]);
  }
  for (const x of [-2.2, 2.2]) block(bins.rib, [x, CEIL - 0.09, (FORE + AFT) / 2], AXES, [0.08, 0.09, (FORE - AFT) / 2], ['+v']);
  const roof = STATIONS.map((z) => [upper(z), z]);
  plate(bins.ceiling, [...roof, ...roof.slice().reverse().map(([x, z]) => [-x, z])], CEIL, -1);
  for (const z of [-2.05, -5.05, -7.3]) for (const x of [-1.55, 1.55]) {
    cube(bins.stringer, 1.08, 0.09, 0.36, x, CEIL - 0.15, z);
    cube(bins.diffuser, 0.88, 0.045, 0.19, x, CEIL - 0.211, z);
  }

  // The bulkhead the inner doors slide into, its face to the bay, braced either side of the opening,
  // and a heavy frame round the opening with hazard stripes at the foot of its jambs (frames 13, 14).
  latticeWall(bins, {
    o: [0, 0, POCKET], U: [1, 0, 0], n: [0, 0, -1],
    posts: [-SIDE, -OPENING.half - 0.3, OPENING.half + 0.3, SIDE],
    tiers: [0, 2.0, DECK],
    holes: [rectangle(-OPENING.half, 0, OPENING.half, OPENING.high)],
    skip: (a, b) => a < 0 && b > 0,
  });
  for (const s of [-1, 1]) {
    block(bins.rib, [s * (OPENING.half + 0.13), OPENING.high / 2, POCKET - 0.06], AXES, [0.13, OPENING.high / 2 + 0.13, 0.06], ['+w']);
    quad(bins.hazard, [[s * (OPENING.half + 0.03), 0.06, POCKET - 0.121], [s * (OPENING.half + 0.21), 0.06, POCKET - 0.121], [s * (OPENING.half + 0.21), 0.6, POCKET - 0.121], [s * (OPENING.half + 0.03), 0.6, POCKET - 0.121]], [0, 0, -1], [[0, 0], [0, 1], [1.6, 1], [1.6, 0]]);
    for (const y of [1.29, 2.63]) {
      const axes = [[Math.SQRT1_2, -Math.SQRT1_2, 0], [Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1]];
      block(bins.rib, [s * 3.19, y, POCKET - 0.061], axes, [0.18, 0.18, 0.045]);
      block(bins.diffuser, [s * 3.19, y, POCKET - 0.109], axes, [0.122, 0.122, 0.012]);
    }
  }
  block(bins.rib, [0, OPENING.high + 0.1, POCKET - 0.06], AXES, [OPENING.half + 0.26, 0.1, 0.06], ['+w']);
  // The way through the bulkhead to the cargo door: the pocket's sides, its head, and the forward
  // wall round the cargo door with the door's reveal out to the sill.
  for (const s of [-1, 1]) {
    quad(bins.rib, [[s * OPENING.half, 0, POCKET], [s * OPENING.half, 0, FORE], [s * OPENING.half, OPENING.high, FORE], [s * OPENING.half, OPENING.high, POCKET]], [-s, 0, 0]);
    quad(bins.rib, [[s * DOORWAY.half, 0, FORE], [s * DOORWAY.half, 0, 0], [s * DOORWAY.half, DOORWAY.high, 0], [s * DOORWAY.half, DOORWAY.high, FORE]], [-s, 0, 0]);
  }
  quad(bins.rib, [[-OPENING.half, OPENING.high, POCKET], [OPENING.half, OPENING.high, POCKET], [OPENING.half, OPENING.high, FORE], [-OPENING.half, OPENING.high, FORE]], [0, -1, 0]);
  quad(bins.rib, [[-DOORWAY.half, DOORWAY.high, FORE], [DOORWAY.half, DOORWAY.high, FORE], [DOORWAY.half, DOORWAY.high, 0], [-DOORWAY.half, DOORWAY.high, 0]], [0, -1, 0]);
  face(bins.backing, rectangle(-DOORWAY.half - 0.3, 0, DOORWAY.half + 0.3, DOORWAY.high + 0.3), [rectangle(-DOORWAY.half, 0, DOORWAY.half, DOORWAY.high)], [0, 0, FORE], [1, 0, 0], [0, 1, 0], [0, 0, -1]);
  // The forward wall over the forward catwalk, braced.
  latticeWall(bins, { o: [0, UP - 0.1, FORE], U: [1, 0, 0], n: [0, 0, -1], posts: span(-upper(FORE), upper(FORE), 6), tiers: [0, CEIL - UP + 0.1] });

  pressureBulkhead(bins);
}

const AFT_PRESSURE = { wide: LOW.half * 2, high: LOW.high, round: 2.15, foot: 8, rim: 0.12, deep: 0.31 };
const UPPER_PRESSURE = { wide: HIGH.half * 2, high: HIGH.high, round: 2.5, foot: 9, rim: 0.14, deep: 0.34 };
const alongWall = [1, 0, 0];
const upwards = [0, 1, 0];
const intoBay = [0, 0, 1];

function pressureBulkhead(bins) {
  const back = upper(AFT);
  const centerY = UP + 1.04;
  const outline = [[-SIDE, 0], [SIDE, 0], [SIDE, UP], [back, UP], [back, CEIL], [-back, CEIL], [-back, UP], [-SIDE, UP]];
  const lowerHole = pressureOutline(AFT_PRESSURE);
  const upperHole = pressureOutline(UPPER_PRESSURE).map(([x, y]) => [x, y + UP]);
  face(bins.pressure, outline, [lowerHole, upperHole], [0, 0, AFT], alongWall, upwards, intoBay);

  // The dies radiate from the upper hatch. Each panel sinks behind its four sloped shoulders.
  const p = (r, a, z) => [r * Math.cos(a), centerY + r * Math.sin(a), AFT + z];
  const radiusAtWall = (a) => {
    const [x, y] = [Math.cos(a), Math.sin(a)];
    return Math.min(SIDE / Math.abs(x), y > 0 ? (CEIL - centerY) / y : -centerY / y);
  };
  const maxRadius = (a) => radiusAtWall(a) - 0.13;
  for (let i = 0; i < 20; i += 1) {
    const a = TAU * i / 20 + 0.05;
    const b = TAU * (i + 1) / 20 - 0.05;
    for (let row = 0; row < 2; row += 1) {
      const limits = (a0, gap) => {
        const last = maxRadius(a0);
        const middle = 1.66 + (last - 1.66) * 0.54;
        const inner = row === 0 ? 1.66 : middle + 0.09;
        const outer = row === 0 ? middle : last;
        return [inner + gap, outer - gap];
      };
      if (Math.min(...[a, b].map(maxRadius)) < 1.95) continue;
      const [a0, a1] = limits(a, 0);
      const [b0, b1] = limits(b, 0);
      const rim = [p(a0, a, 0.09), p(a1, a, 0.09), p(b1, b, 0.09), p(b0, b, 0.09)];
      if (rim.some(([x, y]) => y < LOW.high + 0.16 && Math.abs(x) < LOW.half + 0.34)) continue;
      const [c0, c1] = limits(a + 0.025, 0.065);
      const [d0, d1] = limits(b - 0.025, 0.065);
      const inset = [p(c0, a + 0.025, 0.025), p(c1, a + 0.025, 0.025), p(d1, b - 0.025, 0.025), p(d0, b - 0.025, 0.025)];
      const sunk = i % 3 ? bins.inset : bins.pressure;
      quad(sunk, inset, intoBay);
      // Each shoulder is pressed, not folded: it rises from the plate outside the rim, rolls over and
      // eases down into the panel.
      const centre = scale(rim.reduce(add), 0.25);
      const ring = (corners, f, z) => corners.map((c) => [c[0] + (centre[0] - c[0]) * f, c[1] + (centre[1] - c[1]) * f, AFT + z]);
      const between = (f, z) => rim.map((c, k) => [c[0] + (inset[k][0] - c[0]) * f, c[1] + (inset[k][1] - c[1]) * f, AFT + z]);
      const rings = [ring(rim, -0.045, 0.002), ring(rim, -0.02, 0.07), between(0.1, 0.09), between(0.4, 0.078), between(0.8, 0.034), inset];
      const start = bins.pressLip.position.length;
      for (let row = 0; row < rings.length - 1; row += 1) {
        for (let k = 0; k < 4; k += 1) {
          const next = (k + 1) % 4;
          quad(bins.pressLip, [rings[row][k], rings[row][next], rings[row + 1][next], rings[row + 1][k]], intoBay);
        }
      }
      soften(bins.pressLip, start, 1.1);
    }
  }

  const point = (r, a, z) => [r * Math.cos(a), centerY + Math.min(CEIL - centerY - 0.025, r * Math.sin(a)), AFT + z];
  const stations = 72;
  const starts = new Map([bins.pressure, bins.pressLip, bins.inset].map((into) => [into, into.position.length]));
  for (const [inside, outside, depth, into] of [
    [1.23, 1.48, 0.074, bins.pressure], [1.48, 1.55, 0.122, bins.pressLip],
    [1.55, 1.59, 0.084, bins.inset], [1.59, 1.66, 0.11, bins.pressLip],
  ]) {
    for (let k = 0; k < stations; k += 1) {
      const [a, b] = [TAU * k / stations, TAU * (k + 1) / stations];
      quad(into, [point(inside, a, depth - 0.035), point(outside, a, depth), point(outside, b, depth), point(inside, b, depth - 0.035)], intoBay);
    }
  }
  for (let k = 0; k < 24; k += 1) {
    const at = point(1.525, TAU * (k + 0.5) / 24, 0.128);
    if (at[1] < CEIL - 0.06) drum(bins.bolt, add(at, [0, 0, -0.0115]), add(at, [0, 0, 0.0115]), 0.02, 10);
  }
  for (const [into, start] of starts) soften(into, start, 0.5);
  // The two sockets below the catwalk and the framed foot of the wall.
  for (const side of [-1, 1]) {
    const x = side * 1.11;
    cube(bins.stringer, 0.2, 0.72, 0.15, x, 0.41, AFT + 0.15);
    cube(bins.bolt, 0.13, 0.53, 0.025, x, 0.44, AFT + 0.237);
    cube(bins.amber, 0.045, 0.033, 0.018, x, 0.61, AFT + 0.256);
  }
}

///////////////
// The deck
///////////////

function deck(bins) {
  // The recessed runners meet the core vestibule without either surface crossing the seam.
  const [inner, outer] = LAYOUT.runner.edges;
  const end = LAYOUT.runner.landing;
  const ranges = [[-SIDE, -outer], [-inner, inner], [outer, SIDE]];
  for (const [a, b] of ranges) plate(bins.deck, rectangle(a, AFT, b, end), BAY);
  plate(bins.deck, rectangle(-SIDE, end, SIDE, POCKET), BAY);
  plate(bins.deck, rectangle(-DOORWAY.half, POCKET, DOORWAY.half, 0), BAY);
  plate(bins.deck, rectangle(-LOW.half, LOW.at[2] - 0.2, LOW.half, AFT), BAY);
  for (const side of [-1, 1]) {
    const [a, b] = [side * inner, side * outer].sort((x, y) => x - y);
    const width = outer - inner;
    const at = (x, z) => [x, BAY + 0.016, z];
    quad(bins.runner, [at(a, end), at(b, end), at(b, AFT), at(a, AFT)], [0, 1, 0],
      [[1, 0], [0, 0], [0, (AFT - end) / width], [1, (AFT - end) / width]]);
    for (const x of [a, b]) cube(bins.pressLip, 0.021, 0.026, end - AFT, x, BAY - 0.003, (end + AFT) / 2);
  }
  // The red square panels set in the plate (frame 20), clear of the strips, each in a dark seam.
  for (const [x, z] of [[1.75, -2.2], [-1.6, -6.6], [2.05, -5.3], [-1.9, -1.4], [-2.7, -8.0]]) {
    plate(bins.red, rectangle(x - 0.55, z - 0.55, x + 0.55, z + 0.55), BAY + 0.007);
    for (const [a, b] of [[[x - 0.58, z - 0.58], [x + 0.58, z - 0.58]], [[x + 0.58, z - 0.58], [x + 0.58, z + 0.58]], [[x + 0.58, z + 0.58], [x - 0.58, z + 0.58]], [[x - 0.58, z + 0.58], [x - 0.58, z - 0.58]]]) {
      const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
      block(bins.edge, [(a[0] + b[0]) / 2, BAY + 0.006, (a[1] + b[1]) / 2], [along, [0, 1, 0], cross(along, [0, 1, 0])], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 0.03, 0.006, 0.03], ['-v']);
    }
  }
  // The sill across the cargo door and the inner doors' opening, striped; the ramp's hinge.
  for (const side of [-1, 1]) hazardEdge(bins.hazard, [side * (outer + 0.12), -0.075], [side * (DOORWAY.half - 0.06), -0.075], BAY + 0.004, 0.15);
  rod(bins.stringer, [-DOORWAY.half + 0.1, -0.05, 0], [DOORWAY.half - 0.1, -0.05, 0], 0.06, 8);
  for (let i = 0; i < 9; i += 1) {
    const x = -DOORWAY.half + 0.25 + i * ((2 * DOORWAY.half - 0.5) / 8);
    rod(bins.rib, [x - 0.12, -0.05, 0], [x + 0.12, -0.05, 0], 0.09, 8);
  }
  // Tie-down rings let into the deck, and the bay's numbers by the stairs' feet.
  for (const z of [-2.0, -5.0, -8.0]) for (const x of [-1.2, 1.2]) rod(bins.rib, [x - 0.08, 0.02, z], [x + 0.08, 0.02, z], 0.02, 4);
  decal(bins.label, 'bay1', [2.4, BAY + 0.008, STAIR.foot + 0.55], [-1, 0, 0], [0, 0, 1], 0.6, 0.3);
  decal(bins.label, 'bay2', [-2.4, BAY + 0.008, STAIR.foot + 0.55], [-1, 0, 0], [0, 0, 1], 0.6, 0.3);
}

///////////////
// The catwalks and stairs
///////////////

function catwalks(bins) {
  const I = WALK.inner;
  const [s0, s1] = [WALK.side[0], WALK.side[1]];
  const edge = (z0, z1, s) => stationsIn(z0, z1).map((z) => [s * upper(z), z]);
  // The gratings: forward over the doors, along both walls, across the aft wall.
  const fore = edge(FORE, s0, 1);
  plate(bins.walkGrate, [...fore, ...fore.slice().reverse().map(([x, z]) => [-x, z])], UP);
  const aft = edge(s1, AFT, 1);
  plate(bins.walkGrate, [...aft, ...aft.slice().reverse().map(([x, z]) => [-x, z])], UP);
  for (const s of [-1, 1]) {
    const [z0, z1] = [LAYOUT.shuttles.z + 1.8, LAYOUT.shuttles.z - 1.8];
    const outside = [...edge(s0, z0, s), [s * 5.43, z0], [s * 5.43, z1], ...edge(z1, s1, s)];
    plate(bins.walkGrate, [[s * I, s0], ...outside, [s * I, s1]], UP);
    const barrier = s * (WALK.outer + 0.055);
    const gate = LAYOUT.shuttles.z;
    for (const opening of [-1, 1]) {
      const z = gate + opening * 0.325;
      const end = opening > 0 ? FORE : AFT;
      cube(bins.stringer, 0.073, 0.23, Math.abs(end - z), barrier, UP + 0.115, (end + z) / 2);
      cube(bins.stringer, 0.87, 0.20, 0.055, s * 5.08, UP + 0.10, z);
      cube(bins.stringer, 0.066, 0.20, 0.31, s * 5.51, UP + 0.10, gate + opening * 0.49);
    }
  }

  // The open edges: a channel under each and a kick plate over it, then the steel cable rails. One
  // run from the aft catwalk's port corner forward along the port catwalk, across the forward one
  // and back down the starboard; and across the aft catwalk between the stairs' heads.
  const e = 0.03;  // the rails stand just off the gratings' edge, over the drop, so no walked floor is under a cable
  const runs = [
    [[I - e, s1], [I - e, s0 + 0.08]],
    [[I + e, s0 - e], [-(I + e), s0 - e]],
    [[-(I - e), s0 + 0.08], [-(I - e), s1]],
    [[STAIR.x[0] - 0.03, s1 + e], [-(STAIR.x[0] - 0.03), s1 + e]],
  ];
  for (const points of runs) {
    pipe(bins.pipe, points.map(([x, z]) => [x, UP + 1.06, z]), 0.022, 6);
    for (let i = 0; i < points.length - 1; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      block(bins.stringer, [mid[0], UP - 0.11, mid[1]], [along, [0, 1, 0], cross(along, [0, 1, 0])], [long / 2 + 0.04, 0.11, 0.045]);
      block(bins.stringer, [mid[0], UP + 0.055, mid[1]], [along, upwards, cross(along, upwards)], [long / 2, 0.055, 0.01]);
      const count = Math.ceil(long / 1.35);
      const point = (f, y) => [a[0] + (b[0] - a[0]) * f, UP + y, a[1] + (b[1] - a[1]) * f];
      for (const h of [0.25, 0.52, 0.79]) rod(bins.cable, point(0, h), point(1, h), 0.007, 4);
      for (let k = 0; k < count; k += 1) {
        const from = k / count;
        const to = (k + 1) / count;
        rod(bins.pipe, point(from, 0.025), point(from, 1.06), 0.023, 5);
        if (k % 2 === 0) rod(bins.cable, point(from, 0.12), point(to, 0.99), 0.009, 4);
        rod(bins.pipe, point(from + 0.045 / long, 0.53), point(from + 0.13 / long, 0.53), 0.015, 4);
      }
      if (i === points.length - 2) rod(bins.pipe, point(1, 0.025), point(1, 1.06), 0.023, 5);
    }
  }

  // Under the gratings: joists out to the wall at every rib and a knee bracket from the lattice wall
  // up to each side catwalk's edge; beams across under the forward and aft catwalks.
  for (const s of [-1, 1]) {
    for (const z of RIBS) {
      if (z > s0 || z < s1) continue;
      rod(bins.stringer, [s * I, UP - 0.08, z], [s * (upper(z) - 0.02), UP - 0.08, z], 0.045, 4);
      rod(bins.stringer, [s * (I + 0.05), UP - 0.18, z], [s * (SIDE - 0.18), UP - 0.95, z], 0.04, 4);
    }
  }
  for (const z of [FORE - 0.1, (FORE + s0) / 2, (s1 + AFT) / 2, AFT + 0.1]) block(bins.stringer, [0, UP - 0.1, z], AXES, [upper(z), 0.1, 0.05], ['+v']);
  for (let x = -3.6; x <= 3.61; x += 1.2) {
    rod(bins.stringer, [x, UP - 0.06, FORE - 0.02], [x, UP - 0.06, s0], 0.04, 4);
    rod(bins.stringer, [x, UP - 0.06, s1], [x, UP - 0.06, AFT + 0.02], 0.04, 4);
  }

  // The two stairs, open steel treads on stringers, from their feet forward up to the aft catwalk;
  // cable rails on both sides, and hazard edges at the head and the foot.
  const mid = (STAIR.x[0] + STAIR.x[1]) / 2;
  const wide = STAIR.x[1] - STAIR.x[0];
  const height = (z) => (UP * (z - STAIR.foot)) / (STAIR.head - STAIR.foot);
  for (const s of [-1, 1]) {
    openStair(bins, s * mid, wide);
    for (const x of [s * (STAIR.x[0] + 0.03), s * (STAIR.x[1] - 0.03)]) {
      const posts = [0, 0.28, 0.52, 0.76, 1].map((f) => {
        const z = STAIR.foot + (STAIR.head - STAIR.foot) * f;
        return [x, height(z), z];
      });
      for (const p of posts) rod(bins.cable, p, add(p, [0, 1.0, 0]), 0.02, 5);
      pipe(bins.pipe, posts.map((p) => add(p, [0, 1.0, 0])), 0.03, 6);
      for (const k of [0.3, 0.55, 0.8]) pipe(bins.cable, posts.map((p) => add(p, [0, k, 0])), 0.008, 3);
    }
    hazardEdge(bins.hazard, [s * STAIR.x[0], STAIR.head - 0.07], [s * STAIR.x[1], STAIR.head - 0.07], UP + 0.006, 0.1);
    hazardEdge(bins.hazard, [s * STAIR.x[0], STAIR.foot + 0.08], [s * STAIR.x[1], STAIR.foot + 0.08], BAY + 0.005, 0.14);
    const x = s * (STAIR.x[1] + 0.11);
    const z = STAIR.foot - 0.08;
    pipe(bins.safety, [[x, 0.035, z + 0.28], [x, 0.74, z + 0.28], [x, 0.85, z + 0.17], [x, 0.85, z - 0.17], [x, 0.74, z - 0.28], [x, 0.035, z - 0.28]], 0.038, 7);
    for (const dz of [-0.28, 0.28]) cube(bins.rib, 0.13, 0.035, 0.13, x, 0.018, z + dz);
  }
}

function openStair(bins, x, wide) {
  const steps = stairSteps(UP - BAY);
  const run = (STAIR.head - STAIR.foot) / steps;
  const side = wide / 2;
  for (let i = 1; i < steps; i += 1) {
    const y = BAY + (UP - BAY) * i / steps;
    const z = STAIR.foot + run * i;
    const fore = z - run / 2;
    const aft = i === steps - 1 ? STAIR.head : z + run / 2;
    for (const [a, b, rail] of [[fore, fore - 0.037, bins.nosing], [aft + 0.025, aft, bins.stringer]]) {
      cube(rail, wide, 0.063, a - b, x, y - 0.0315, (a + b) / 2, ['+u', '-u']);
    }
    const corners = [[x - side, y, fore], [x + side, y, fore], [x + side, y, aft], [x - side, y, aft]];
    quad(bins.tread, corners, upwards);
  }
  for (const sideSign of [-1, 1]) {
    const u = x + sideSign * (side - 0.035);
    const start = [u, BAY - 0.23, STAIR.foot];
    const end = [u, UP - 0.29, STAIR.head];
    const axis = unit(sub(end, start));
    const rise = unit(cross(axis, alongWall));
    const middle = scale(add(start, end), 0.5);
    const half = Math.hypot(...sub(end, start)) / 2;
    const axes = [alongWall, rise, axis];
    block(bins.stringer, middle, axes, [0.035, 0.105, half]);
    for (const off of [-0.103, 0.103]) block(bins.nosing, add(middle, scale(rise, off)), axes, [0.055, 0.012, half - 0.035]);
  }
}

// The floor under each stair is cut away from where the stair stands a step over it: here the posts
// and braces that carry it on its inboard side, and crates and drums stowed under it.
function underStairs(bins) {
  const height = (z) => (UP * (z - STAIR.foot)) / (STAIR.head - STAIR.foot);
  const from = STAIR.foot + (0.2 / UP) * (STAIR.head - STAIR.foot);
  for (const s of [-1, 1]) {
    const x = s * (STAIR.x[0] + 0.04);
    const zs = span(from, STAIR.head, 5);
    for (let i = 0; i < zs.length - 1; i += 1) {
      const [z0, z1] = [zs[i], zs[i + 1]];
      const y1 = height(z1) - 0.24;
      rod(bins.stringer, [x, 0, z1], [x, y1, z1], 0.035, 5);
      if (i % 2 === 0) rod(bins.stringer, [x, 0.05, z0], [x, y1 - 0.05, z1], 0.022, 4);
    }
    const xUnder = s * (STAIR.x[0] + STAIR.x[1]) / 2;
    for (const z of [-6.6, -8.15]) {
      hardCase(bins, [xUnder, BAY, z], [0.69, 0.44, 0.76], s > 0 ? 'case' : 'crate');
      hardCase(bins, [xUnder + s * 0.025, 0.44, z - 0.04], [0.62, 0.32, 0.60], 'crate');
    }
    // A low steel curb along the inboard edge of the space under it, where the floor walked stops.
    const [k0, k1] = [STAIR.foot - 0.12, LAYOUT.bay.aft + 0.2];
    block(bins.stringer, [s * (STAIR.x[0] - 0.12), 0.12, (k0 + k1) / 2], AXES, [0.03, 0.12, (k0 - k1) / 2]);
  }
}

///////////////
// The doors off the bay, the airlock and the shuttle hatches
///////////////

function doorways(bins) {
  oval(bins.rim, LOW.at, 0, AFT_PRESSURE);
  oval(bins.rim, HIGH.at, 0, UPPER_PRESSURE);
  for (const y of [BAY, UP]) {
    for (const s of [-1, 1]) cube(bins.rib, 0.10, 0.25, 0.5, s * 0.54, y + 0.079, AFT - 0.14);
    for (let i = 0; i < 3; i += 1) {
      const z = AFT + 0.061 - i * 0.09;
      cube(bins.nosing, 0.86, 0.029 + i * 0.015, 0.076, 0, y + i * 0.007, z);
    }
  }
  plate(bins.walkGrate, rectangle(-0.66, HIGH.at[2] - 0.18, 0.66, AFT), UP);
  for (const side of [-1, 1]) {
    const x = side * 0.49;
    const y = UP + 0.21;
    cube(bins.rib, 0.22, 0.42, 0.24, x, y, AFT + 0.12);
  }
  pressureFrame(bins, LOCK, { ...lockOpening(), rim: 0.095, deep: 0.24 }, LOCK.panel, LOCK.top, bins.lockPlate);
  for (const [i, way] of SHUTTLE_WAYS.entries()) {
    const [x, y, z] = way.at;
    const side = Math.sign(x);
    const params = { wide: way.span[0], high: way.span[1], rim: 0.1, deep: 0.16, round: 2.5, foot: 16 };
    pressureFrame(bins, way, params, way.span[0] / 2 + 0.13, CEIL - UP, bins.pressure);
    decal(bins.label, i ? 'shuttle2' : 'shuttle1', [x - side * 0.005, y + 2.275, z], [0, 0, side], upwards, 0.49, 0.13);
    cube(bins.edge, 0.08, 0.13, 0.25, x - side * 0.07, y + 2.405, z);
    cube(bins.diffuser, 0.025, 0.05, 0.17, x - side * 0.12, y + 2.405, z);
    const out = side * upper(z);
    for (const dz of [-0.65, 0.65]) {
      const finish = z + dz;
      quad(bins.pressure, [[x, UP, finish], [out, UP, finish], [out, CEIL, finish], [x, CEIL, finish]], [0, 0, Math.sign(dz)]);
    }
  }
}

function lockOpening() {
  return { wide: LOCK.span[0], high: LOCK.span[1], round: 2.15, foot: 8, steps: 24 };
}

function pressureFrame(bins, way, params, half, high, skin) {
  const [x, y, z] = way.at;
  const s = Math.sign(x);
  const along = [0, 0, s];
  const normal = [-s, 0, 0];
  const sill = way.sill ?? 0;
  const opening = pressureOutline(params).map(([u, v]) => [u, v + sill]);
  face(skin, rectangle(-half, -0.024, half, high), [opening], way.at, along, upwards, normal);
  oval(bins.rim, [x - s * 0.02, y + sill, z], way.facing, params);
  for (const dz of [-half - 0.025, half + 0.025]) {
    cube(bins.rib, 0.084, high + 0.006, 0.055, x + s * 0.015, y + high / 2, z + dz);
    for (const dy of [0.25, high / 2, high - 0.23]) cube(bins.bolt, 0.021, 0.036, 0.035, x - s * 0.032, y + dy, z + dz);
  }
  if (way !== LOCK) return;

  oval(bins.nosing, [x - 0.077, y + sill, z], way.facing, { ...params, rim: 0.029, deep: 0.04 });
  oval(bins.rib, [x - 0.115, y + sill, z], way.facing, { ...params, rim: 0.016, deep: 0.023 });
  for (const [u, v] of pressureOutline({ ...params, steps: 12 })) {
    const mid = [x - 0.124, y + sill + v + 0.076 * (v - params.high / 2), z + u * 1.13];
    drum(bins.bolt, mid, add(mid, [-0.025, 0, 0]), 0.026, 5);
  }
  const panelZ = z + half + 0.13;
  cube(bins.edge, 0.11, 0.29, 0.22, x + 0.008, 1.43, panelZ);
  cube(bins.panel, 0.02, 0.23, 0.176, x - 0.057, 1.43, panelZ);
  for (const [h, bin] of [[1.49, bins.bulb], [1.39, bins.amber]]) cube(bin, 0.02, 0.042, 0.058, x - 0.073, h, panelZ - 0.035);
  drum(bins.edge, [x - 0.069, 1.43, panelZ + 0.04], [x - 0.105, 1.43, panelZ + 0.04], 0.042, 8);
}

function pressureLeaf(bins) {
  // The leaf stands open along the aft side of the passage. The handwheel stem and dog
  // bars remain visible from the bay with the leaf folded into its recess.
  const [x, y, z] = LOCK.at;
  const plane = [x + 0.42, y + 0.07, z - 0.60];
  const params = { ...lockOpening(), wide: 1.09, high: 2.15, rim: 0.028, deep: 0.07 };
  face(bins.lockPlate, pressureOutline(params), [], plane, alongWall, upwards, intoBay);
  oval(bins.rim, plane, 0, params);
  const center = add(plane, [-0.26, 1.18, 0.147]);
  drum(bins.rib, add(center, [0, 0, -0.025]), add(center, [0, 0, 0.043]), 0.084, 12);
  const rim = (a) => add(center, [Math.sin(a) * 0.173, Math.cos(a) * 0.173, 0.052]);
  pipe(bins.nosing, span(0, TAU, 28).map(rim), 0.021, 8);
  for (const a of [0, TAU / 3, TAU * 2 / 3]) rod(bins.nosing, add(center, [0, 0, 0.052]), rim(a), 0.016, 5);
  for (const dy of [0.55, 1.81]) rod(bins.rib, add(plane, [-0.48, dy, 0.046]), add(plane, [0.48, dy, 0.046]), 0.029, 5);
}

function sevenG(zone, materials, fills) {
  const bins = compartments();
  const [x, , z] = LOCK.at;
  const far = AIRLOCK_END;
  const side = 0.72;
  const ceiling = 2.43;
  const floor = AIRLOCK.shapes[0].floor;
  const first = x - 0.18;
  const last = x + 1.18;
  const opening = pressureOutline(lockOpening()).map(([u, v]) => [u, v + LOCK.sill]);
  face(bins.lockPlate, rectangle(-side, -0.02, side, LOCK.top), [opening], [x + 0.08, 0, z], [0, 0, 1], upwards, alongWall);
  const deckAt = (d, k) => [d, floor(d), z + k];
  for (const [a, b] of [[first, x], [x, last], [last, far]]) {
    quad(bins.deck, [deckAt(a, -side), deckAt(b, -side), deckAt(b, side), deckAt(a, side)], upwards);
    const lit = (d, k) => add(deckAt(d, k), [0, 0.012, 0]);
    quad(bins.walkGrate, [lit(a, -0.36), lit(b, -0.36), lit(b, 0.36), lit(a, 0.36)], upwards,
      [[0, a * 2], [0, b * 2], [1, b * 2], [1, a * 2]]);
  }
  for (const s of [-1, 1]) {
    const edge = z + s * side;
    quad(bins.inset, [[first, 0, edge], [far, 0, edge], [far, ceiling, edge], [first, ceiling, edge]], [0, 0, -s]);
    rod(bins.rib, [x, 0.03, edge + s * -0.08], [x, 2.27, edge + s * -0.08], 0.043, 5);
    for (const [a, b] of [[x + 0.09, x + 0.70], [x + 0.75, far - 0.05]]) padded(bins.inset, [(a + b) / 2, 1.37, edge], AXES, [(b - a) / 2, 0.93, 0.016], 0.015, 1);
    rod(bins.nosing, [first, 0.12, edge - 0.035 * s], [far, 0.32, edge - 0.035 * s], 0.032, 5);
  }
  plate(bins.pressure, rectangle(first, z - side, far, z + side), ceiling, -1);
  const recess = [[-0.39, 0.29], [0.39, 0.29], [0.39, 1.62], [0.24, 1.83], [-0.29, 1.83], [-0.39, 1.69]];
  face(bins.lockPlate, rectangle(-side, -0.02, side, ceiling), [recess], [far, 0, z], [0, 0, 1], upwards, [-1, 0, 0]);
  const recessAt = (u, v, depth) => [far + depth, v, z + u];
  for (let i = 0; i < recess.length; i += 1) {
    const a = recess[i];
    const b = recess[(i + 1) % recess.length];
    quad(bins.rib, [recessAt(...a, 0), recessAt(...b, 0), recessAt(...b, 0.32), recessAt(...a, 0.32)], [0, a[1] > 1 ? -1 : 1, -Math.sign(a[0])]);
  }
  face(bins.edge, recess, [], [far + 0.32, 0, z], [0, 0, 1], upwards, [-1, 0, 0]);
  cube(bins.panel, 0.05, 0.25, 0.46, far + 0.289, 0.94, z);
  for (const dz of [-0.11, 0.1]) cube(bins.amber, 0.015, 0.033, 0.045, far + 0.257, 0.97, z + dz);
  cube(bins.lockPlate, 0.041, 0.29, 1.25, far - 0.08, 1.99, z);
  decal(bins.label, 'sevenG', [far - 0.105, 1.99, z], [0, 0, 1], upwards, 0.78, 0.28);
  for (const dx of [0.22, 0.46, 0.72, 1.00]) {
    for (const side of [-1, 1]) cube(bins.diffuser, 0.14, 0.014, 0.078, x + dx, floor(x + dx) + 0.012, z + side * 0.30);
  }
  pressureLeaf(bins);
  pointLight(zone, [x + 0.57, 0.72, z + 0.16], '#D6DEF7', 3.4, 3.1);
  fills[AIRLOCK.id] = fill(zone, 0.23, '#BCCBE0', '#40454E');
  meshes(zone, bins, materials, AIRLOCK.id);
}

function compartments() {
  return Object.fromEntries([
    'deck', 'walkGrate', 'rib', 'rim', 'pressure', 'inset', 'lockPlate', 'nosing', 'panel', 'diffuser',
    'bulb', 'amber', 'label', 'edge', 'leather', 'case', 'crate', 'safety', 'brass', 'velvet', 'brocade',
  ].map((name) => [name, bin()]));
}

function pointLight(zone, at, color, power, reach) {
  const light = new THREE.PointLight(color, power, reach, 1.5);
  light.position.set(...at);
  zone.add(light);
}

function shuttle(zone, index, materials, fills) {
  const luxury = index === 0;
  const side = index ? -1 : 1;
  const [x, y, z] = SHUTTLE_WAYS[index].at;
  const bins = compartments();
  const p = (u, v, w) => [side * u, y + v, z + w];
  const box = (into, u, v, w, width, height, depth) => cube(into, width, height, depth, ...p(u, v, w));
  const panel = (into, points, n) => quad(into, points.map((v) => p(...v)), [side * n[0], n[1], n[2]]);
  const sill = 5.43;
  const inner = 5.34;
  const outer = 6.78;
  const ends = [-1.8, 1.8];
  const height = 2.37;
  const halfOpening = SHUTTLE_WAYS[index].span[0] / 2 + 0.12;
  const before = Math.abs(x);
  const floor = [side * sill, side * outer].sort((a, b) => a - b);
  plate(bins.deck, rectangle(floor[0], z + ends[0], floor[1], z + ends[1]), y);

  for (const w of ends) panel(bins.pressure, [[inner - 0.12, 0, w], [outer, 0, w], [outer, height, w], [inner - 0.12, height, w]], [0, 0, -Math.sign(w)]);
  for (const [a, b] of [[ends[0], -halfOpening], [halfOpening, ends[1]]]) {
    panel(bins.pressure, [[inner, 0, a], [inner, 0, b], [inner, height, b], [inner, height, a]], [1, 0, 0]);
  }
  const roof = [side * before, side * outer].sort((a, b) => a - b);
  plate(bins.pressure, rectangle(roof[0], z + ends[0], roof[1], z + ends[1]), y + height + 0.015, -1);
  panel(bins.inset, [[outer, 0, ends[0]], [outer, 0, ends[1]], [outer, 1.95, ends[1]], [outer, 1.95, ends[0]]], [-1, 0, 0]);
  panel(bins.pressure, [[outer, 1.95, ends[0]], [outer, 1.95, ends[1]], [6.49, height + 0.01, ends[1]], [6.49, height + 0.01, ends[0]]], [-1, -1, 0]);
  // The lining between the ribs: moulded panels, two up the wall and one on the slope over them.
  const slope = unit(sub(p(6.49, height + 0.01, 0), p(outer, 1.95, 0)));
  for (const [w, half] of [[-1.155, 0.355], [0, 0.68], [1.155, 0.355]]) {
    for (const [low, high] of [[0.09, 1.0], [1.05, 1.88]]) padded(bins.inset, p(outer, (low + high) / 2, w), AXES, [0.02, (high - low) / 2, half], 0.018, 1);
    padded(bins.pressure, p((outer + 6.49) / 2, 1.955 + (height - 1.94) / 2, w), [cross(slope, [0, 0, 1]), slope, [0, 0, 1]], [0.02, 0.215, half], 0.018, 1);
  }
  for (const w of [-1.57, -0.74, 0.74, 1.57]) {
    pipe(bins.rib, [p(outer - 0.02, 0.04, w), p(outer - 0.02, 1.92, w), p(6.47, height - 0.05, w), p(inner + 0.02, height - 0.05, w)], 0.031, 5);
  }
  box(bins.rib, 6.04, height - 0.07, 0, 0.28, 0.08, 2.9);
  for (const w of [-0.85, 0, 0.85]) box(luxury ? bins.amber : bins.diffuser, 6.04, height - 0.116, w, 0.14, 0.025, 0.45);
  box(bins.nosing, before - 0.022, -0.008, 0, 0.16, 0.016, 0.83);
  if (luxury) shuttleSalon(bins, p, box);
  else shuttleUtility(bins, p, box);
  pointLight(zone, p(6.04, 2.00, 0.17), luxury ? '#FFCAA2' : '#D2E4FA', luxury ? 6.4 : 5.5, 5.8);
  fills[SHUTTLES[index].id] = fill(zone, 0.62, luxury ? '#FFD4AD' : '#DFE6EA', '#6D6664');
  meshes(zone, bins, materials, SHUTTLES[index].id);
}

function shuttleSalon(bins, p, box) {
  // Red study at the aft end and a padded lounge under the gold-trimmed canopy.
  const x = p(6, 0, 0)[0];
  const z = p(6, 0, 0)[2];
  plate(bins.brocade, rectangle(x - 0.42, z - 1.47, x + 0.62, z + 1.45), UP + 0.011);
  for (const w of [-0.61, -0.12, 0.37, 0.86, 1.35]) {
    padded(bins.velvet, p(6.60, 0.37, w), AXES, [0.15, 0.115, 0.23], 0.055);
    padded(bins.velvet, p(6.68, 0.66, w), [[1, 0.16, 0], [-0.16, 1, 0], [0, 0, 1]], [0.075, 0.25, 0.231], 0.055);
    box(bins.brass, 6.58, 0.235, w, 0.25, 0.033, 0.46);
    padded(bins.brocade, p(6.66, 0.52, w + 0.10), AXES, [0.07, 0.095, 0.105], 0.05);
  }
  for (const w of [-1.49, 1.50]) box(bins.brass, 6.56, 0.43, w, 0.31, 0.10, 0.13);
  drum(bins.brass, p(6.53, 0.045, -1.11), p(6.53, 0.56, -1.11), 0.065, 10);
  drum(bins.brocade, p(6.53, 0.55, -1.11), p(6.53, 0.59, -1.11), 0.23, 16);
  drum(bins.brass, p(6.53, 0.595, -1.16), p(6.53, 0.615, -1.16), 0.105, 10);
  for (const [u, w] of [[6.52, -1.19], [6.46, -1.05], [6.60, -1.11]]) {
    drum(bins.case, p(u, 0.62, w), p(u, 0.678, w), 0.036, 7);
  }
  for (const w of [-1.36, -0.97, 1.21, 1.48]) {
    const top = p(6.62, 2.22, w);
    const corners = [[6.70, 0.83, w - 0.15], [6.70, 0.83, w + 0.13], [6.56, 2.22, w + 0.23], [6.56, 2.22, w - 0.23]];
    const start = bins.velvet.position.length;
    for (let i = 0; i < 30; i += 1) {
      const fold = (k) => {
        const f = k / 30;
        const a = add(corners[0], scale(sub(corners[1], corners[0]), f));
        const b = add(corners[3], scale(sub(corners[2], corners[3]), f));
        const off = -0.02 + 0.02 * Math.cos(PI * f * 6);
        return [p(a[0] + off, a[1], a[2]), p(b[0] + off, b[1], b[2])];
      };
      const [a, b] = fold(i);
      const [c, d] = fold(i + 1);
      quad(bins.velvet, [a, c, d, b], [-1, 0, 0]);
    }
    soften(bins.velvet, start, 1.2);
    rod(bins.brass, add(top, [0, 0.025, -0.26]), add(top, [0, 0.025, 0.26]), 0.015, 6);
    padded(bins.brass, p(6.64, 1.2, w - 0.005), AXES, [0.045, 0.018, 0.168], 0.014);
  }
  box(bins.brass, 6.67, 1.37, 0, 0.085, 0.53, 0.51);
  box(bins.brocade, 6.619, 1.37, 0, 0.014, 0.43, 0.42);
}

function shuttleUtility(bins, p, box) {
  for (const w of [0.47, 0.98, 1.40]) {
    box(bins.rib, 6.63, 0.25, w, 0.24, 0.12, 0.35);
    padded(bins.case, p(6.60, 0.364, w), AXES, [0.155, 0.06, 0.17], 0.04);
    padded(bins.case, p(6.71, 0.64, w), AXES, [0.05, 0.245, 0.17], 0.04);
    for (const offset of [-0.085, 0.085]) box(bins.safety, 6.647, 0.65, w + offset, 0.027, 0.42, 0.035);
  }
  for (const w of [-0.55, -0.11]) {
    padded(bins.pressure, p(6.64, 0.71, w), AXES, [0.125, 0.61, 0.195], 0.025);
    box(bins.edge, 6.501, 0.69, w, 0.021, 0.11, 0.18);
    for (const offset of [-0.14, 0.14]) box(bins.nosing, 6.499, 0.70, w + offset, 0.028, 1.20, 0.035);
  }
  padded(bins.panel, p(6.54, 0.60, -1.33), AXES, [0.21, 0.60, 0.335], 0.035);
  const axis = [-1, 0.58, 0];
  block(bins.rib, p(6.51, 1.26, -1.33), [axis, [0.58, 1, 0], [0, 0, 1]], [0.23, 0.027, 0.34]);
  for (let i = 0; i < 5; i += 1) {
    box(i % 3 === 0 ? bins.amber : bins.diffuser, 6.50, 1.31, -1.57 + i * 0.075, 0.031, 0.032, 0.040);
    box(bins.edge, 6.41, 1.37, -1.57 + i * 0.087, 0.041, 0.029, 0.043);
    box(bins.case, 6.38, 1.403, -1.57 + i * 0.087, 0.020, 0.021, 0.025);
  }
  box(bins.edge, 6.72, 1.66, -1.34, 0.065, 0.30, 0.57);
  for (const w of [-1.49, -1.20]) {
    box(bins.diffuser, 6.677, 1.67, w, 0.017, 0.15, 0.20);
    for (let i = 0; i < 4; i += 1) box(bins.panel, 6.664, 1.626 + i * 0.026, w, 0.01, 0.009, 0.164 - i * 0.025);
  }
  pipe(bins.nosing, [p(6.70, 1.89, -1.63), p(6.70, 2.02, -1.63), p(6.70, 2.02, -0.76), p(6.70, 1.82, -0.76)], 0.027, 6);
}

///////////////
// What is in the bay
///////////////

function mule(bins, [ax, , az], facing) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const p = ([x, y, z]) => [ax + x * c + z * s, y, az - x * s + z * c];
  const d = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
  // A fairing: a side view `corners` drawn out from x = a to b, its corners rounded and its edges
  // rolled over on both sides, as beaten sheet is.
  const prism = (into, corners, a, b) => {
    const profile = corners.flatMap((c, i) => {
      const [before, after] = [corners.at(i - 1), corners[(i + 1) % corners.length]];
      const toward = (o) => {
        const long = Math.hypot(o[0] - c[0], o[1] - c[1]);
        const f = Math.min(0.045, long * 0.3) / long;
        return [c[0] + (o[0] - c[0]) * f, c[1] + (o[1] - c[1]) * f];
      };
      const [u, v] = [toward(before), toward(after)];
      return [u, [0, 1].map((k) => (u[k] + 2 * c[k] + v[k]) / 4), v];
    });
    const outward = profile.map((_, i) => {
      const [before, after] = [profile.at(i - 1), profile[(i + 1) % profile.length]];
      const long = Math.hypot(after[0] - before[0], after[1] - before[1]);
      return [(after[1] - before[1]) / long, (before[0] - after[0]) / long];
    });
    const e = Math.min(0.022, (b - a) * 0.2);
    const drawn = (by) => profile.map(([z, y], i) => [z - outward[i][0] * by, y - outward[i][1] * by]);
    const from = into.position.length;
    const rings = [[a, e], [a + e * 0.3, e * 0.3], [a + e, 0], [b - e, 0], [b - e * 0.3, e * 0.3], [b, e]].map(([x, by]) => drawn(by).map(([z, y]) => [x, y, z]));
    for (const [ring, sign] of [[rings[0], -1], [rings.at(-1), 1]]) {
      face(into, ring.map(([, y, z]) => [z, y]), [], p([ring[0][0], 0, 0]), d([0, 0, 1]), upwards, d([sign, 0, 0]));
    }
    for (let row = 0; row < rings.length - 1; row += 1) {
      for (let i = 0; i < profile.length; i += 1) {
        const next = (i + 1) % profile.length;
        const [z, y] = [outward[i][0] + outward[next][0], outward[i][1] + outward[next][1]];
        quad(into, [rings[row][i], rings[row + 1][i], rings[row + 1][next], rings[row][next]].map(p), d([(row - 2) * 0.5, y, z]));
      }
    }
    soften(into, from, 0.75);
  };
  const box = (into, at, half, tilt = 0) => block(into, p(at), [
    d([1, 0, 0]), d([0, Math.cos(tilt), Math.sin(tilt)]), d([0, -Math.sin(tilt), Math.cos(tilt)]),
  ], half);
  const pad = (into, at, half, r, tilt = 0) => padded(into, p(at), [
    d([1, 0, 0]), d([0, Math.cos(tilt), Math.sin(tilt)]), d([0, -Math.sin(tilt), Math.cos(tilt)]),
  ], half, r);
  const beam = (into, a, b, r, sides = 6) => rod(into, p(a), p(b), r, sides);

  // The open floor, split forward booms and angular lift-unit fairings.
  prism(bins.edge, [[-0.88, 0.34], [-0.66, 0.27], [1.25, 0.3], [1.28, 0.51], [0.92, 0.59], [-0.60, 0.59]], -0.55, 0.55);
  box(bins.nosing, [0, 0.59, 0.27], [0.54, 0.03, 0.99]);
  const profile = [[-1.33, 0.19], [-1.19, 0.16], [-0.77, 0.30], [1.22, 0.48], [1.29, 0.78], [0.75, 0.78], [-0.65, 0.81], [-1.16, 0.95], [-1.31, 0.79]];
  for (const side of [-1, 1]) {
    const [a, b] = [side * 0.47, side * 0.735].sort((x, y) => x - y);
    prism(bins.mule, profile, a, b);
    const x = side * 0.604;
    prism(bins.nosing, [[-1.352, 0.21], [-1.303, 0.19], [-1.297, 0.78], [-1.327, 0.82]], a + 0.018, b - 0.018);
    box(bins.edge, [x, 0.54, -1.329], [0.086, 0.20, 0.012], 0.022);
    box(bins.bolt, [x, 0.57, -1.346], [0.041, 0.146, 0.008]);
    for (const offset of [-0.082, -0.04, 0, 0.04, 0.082]) {
      drum(bins.stringer, p([x + offset - 0.022, 0.20, -1.28]), p([x + offset + 0.022, 0.20, -1.28]), 0.054, 8);
    }
    beam(bins.pipe, [side * 0.55, 0.88, -0.73], [side * 0.59, 1.28, 0.70], 0.022);
    beam(bins.nosing, [side * 0.63, 0.54, 0.57], [side * 0.64, 0.91, 0.92], 0.034);
    beam(bins.nosing, [side * 0.45, 0.51, -0.73], [side * 0.12, 0.63, -1.13], 0.05, 5);
    decal(bins.label, 'mule', p([side * 0.742, 0.64, -0.44]), d([0, 0, -side]), upwards, 0.48, 0.14);
    drum(bins.edge, p([side * 0.55, 0.52, 0.91]), p([side * 0.55, 0.52, 1.32]), 0.214, 12);
    drum(bins.nosing, p([side * 0.55, 0.52, 1.26]), p([side * 0.55, 0.52, 1.337]), 0.158, 12);
    disc(bins.edge, p([side * 0.55, 0.52, 1.341]), d([0, 0, 1]), 0.111, 28);
  }
  prism(bins.pressLip, [[-1.25, 0.45], [-1.14, 0.39], [-0.82, 0.58], [-0.63, 0.82], [-0.79, 0.86]], -0.18, 0.18);
  for (const x of [-0.28, 0.28]) {
    for (const dx of [-0.185, 0.185]) beam(bins.nosing, [x + dx, 0.61, 0.10], [x + dx, 0.77, 0.18], 0.026, 5);
    pad(bins.leather, [x, 0.76, 0.22], [0.195, 0.058, 0.228], 0.045, -0.06);
    const frame = [[x - 0.19, 0.81, 0.39], [x - 0.16, 1.29, 0.53], [x - 0.105, 1.34, 0.543], [x + 0.105, 1.34, 0.543], [x + 0.16, 1.29, 0.53], [x + 0.19, 0.81, 0.39]];
    pipe(bins.mule, frame.map(p), 0.025, 6);
    quad(bins.seatMesh, [[x - 0.16, 0.83, 0.397], [x + 0.16, 0.83, 0.397], [x + 0.127, 1.28, 0.527], [x - 0.127, 1.28, 0.527]].map(p), d([0, 0, -1]));
    pad(bins.leather, [x, 1.257, 0.502], [0.103, 0.052, 0.038], 0.03, 0.24);
    pad(bins.panel, [x, 0.752, -0.58], [0.19, 0.056, 0.09], 0.028, 0.20);
    for (const dx of [-0.10, 0, 0.10]) box(dx ? bins.rib : bins.amber, [x + dx, 0.814, -0.57], [0.028, 0.011, 0.02]);
    const screen = [[x - 0.191, 0.82, -0.65], [x + 0.191, 0.82, -0.65], [x + 0.18, 1.13, -0.71], [x - 0.18, 1.13, -0.71]];
    quad(bins.windscreen, screen.map(p), d([0, 0, -1]));
    pipe(bins.mule, [...screen, screen[0]].map(p), 0.012, 5);
  }
  pipe(bins.pipe, [[-0.44, 0.98, -0.46], [-0.30, 1.025, -0.53], [-0.12, 0.98, -0.46]].map(p), 0.018, 6);
  beam(bins.nosing, [-0.28, 0.80, -0.61], [-0.30, 1.025, -0.53], 0.019);
  for (const x of [-0.42, -0.14]) beam(bins.leather, [x - 0.041, 0.99, -0.473], [x + 0.02, 0.998, -0.485], 0.026, 7);
  for (const x of [-0.49, 0.49]) beam(bins.nosing, [x, 0.71, 0.55], [x, 0.71, 1.24], 0.018);
}

// Jayne's weight bench by the port wall: a padded bench along the bay on its legs, the rack at its
// forward end with a loaded bar on it, and a pair of dumbbells on the deck beside it (frame 15).
function bench(bins, [bx, , bz]) {
  padded(bins.leather, [bx, 0.47, bz - 0.245], AXES, [0.174, 0.05, 0.438], 0.038);
  padded(bins.leather, [bx, 0.47, bz + 0.396], AXES, [0.166, 0.05, 0.176], 0.038);
  block(bins.edge, [bx, 0.38, bz - 0.1], AXES, [0.06, 0.04, 0.62]);
  for (const z of [bz - 0.62, bz + 0.42]) {
    rod(bins.edge, [bx - 0.22, 0.02, z], [bx + 0.22, 0.02, z], 0.03, 4);
    rod(bins.edge, [bx, 0.02, z], [bx, 0.36, z], 0.03, 4);
  }
  const rack = bz + 0.62;
  for (const x of [bx - 0.3, bx + 0.3]) {
    rod(bins.rib, [x, 0, rack], [x, 1.18, rack], 0.035, 5);
    rod(bins.nosing, [x, 0, rack - 0.25], [x, 0, rack + 0.2], 0.035, 4);
    rod(bins.nosing, [x, 1.12, rack], [x, 1.12, rack - 0.08], 0.02, 4);
  }
  rod(bins.edge, [bx - 0.3, 0.02, rack - 0.25], [bx + 0.3, 0.02, rack - 0.25], 0.03, 4);
  const bar = [rack - 0.06, 1.15];
  rod(bins.pipe, [bx - 0.85, bar[1], bar[0]], [bx + 0.85, bar[1], bar[0]], 0.015, 6);
  for (const s of [-1, 1]) {
    for (const [dx, r] of [[0.52, 0.22], [0.58, 0.16]]) {
      const out = bx + s * (dx + 0.05);
      drum(bins.edge, [bx + s * dx, bar[1], bar[0]], [out, bar[1], bar[0]], r, 14);
      const hoop = span(0, TAU, 28).map((a) => [out + s * 0.006, bar[1] + r * 0.89 * Math.cos(a), bar[0] + r * 0.89 * Math.sin(a)]);
      pipe(bins.bolt, hoop, 0.008, 3);
    }
  }
  for (const dz of [-0.2, 0.15]) {
    const [x, z] = [bx - 0.42, bz + dz];
    rod(bins.pipe, [x, 0.08, z - 0.14], [x, 0.08, z + 0.14], 0.015, 5);
    for (const e of [-0.12, 0.12]) drum(bins.edge, [x, 0.08, z + e - 0.03], [x, 0.08, z + e + 0.03], 0.08, 8);
  }
}

// A blow-moulded hard case, with a stepped lid, corner shields and inset sprung catches.
function hardCase(bins, [x, y, z], [w, h, d], material = 'crate') {
  const corners = (inset, at) => {
    const a = w / 2 - inset;
    const b = d / 2 - inset;
    const bevel = Math.min(a, b, 0.07);
    // Each corner turned in three steps about the middle of its bend.
    return [[1, -1, -1], [1, 1, 0], [-1, 1, 1], [-1, -1, 2]].flatMap(([sx, sz, quarter]) => [0, 1, 2, 3].map((k) => {
      const turn = (quarter + k / 3) * (PI / 2);
      return [x + sx * (a - bevel) + bevel * Math.cos(turn), y + at, z + sz * (b - bevel) + bevel * Math.sin(turn)];
    }));
  };
  const starts = [bins[material], bins.nosing].map((into) => [into, into.position.length]);
  const rings = [[0.038, 0.006], [0.012, 0.055], [0.012, h * 0.69], [0, h * 0.73],
    [0, h - 0.043], [0.011, h - 0.012], [0.038, h]].map(([inset, at]) => corners(inset, at));
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < rings[i].length; j += 1) {
      const next = (j + 1) % rings[i].length;
      const a = rings[i][j];
      const b = rings[i][next];
      quad(i === 2 ? bins.nosing : bins[material], [a, b, rings[i + 1][next], rings[i + 1][j]], [a[0] + b[0] - 2 * x, 0, a[2] + b[2] - 2 * z]);
    }
  }
  plate(bins[material], rings.at(-1).map(([u, , v]) => [u, v]), y + h);
  for (const [into, start] of starts) soften(into, start);
  for (const dx of [-w * 0.29, w * 0.29]) {
    cube(bins[material], 0.047, 0.024, d - 0.12, x + dx, y + h + 0.004, z);
    for (const side of [-1, 1]) {
      const edge = z + side * d / 2;
      cube(bins.edge, 0.089, h * 0.28, 0.025, x + dx, y + h * 0.71, edge + side * 0.002);
      cube(bins.nosing, 0.056, h * 0.18, 0.019, x + dx, y + h * 0.72, edge + side * 0.022);
    }
  }
  for (const side of [-1, 1]) for (const dz of [-d * 0.29, d * 0.29]) {
    cube(bins[material], 0.032, h * 0.48, 0.102, x + side * (w / 2 - 0.006), y + h * 0.27, z + dz);
  }
  for (const side of [-1, 1]) {
    const at = [x + side * w / 2, y + h * 0.62, z];
    pipe(bins.edge, [[side * 0.005, 0.026, -0.095], [side * 0.024, -0.018, -0.069],
      [side * 0.024, -0.018, 0.069], [side * 0.005, 0.026, 0.095]].map((p) => add(at, p)), 0.011, 4);
  }
}

function cargo(bins) {
  for (const [i, { at: [x, z], half: [hx, hz] }] of LAYOUT.crates.entries()) {
    const w = hx * 2 - 0.05;
    const d = hz * 2 - 0.05;
    hardCase(bins, [x, 0, z], [w, 0.55, d], i === 1 ? 'case' : 'crate');
    hardCase(bins, [x + 0.018, 0.55, z + 0.025], [w * 0.94, 0.48, d * 0.91], 'case');
    hardCase(bins, [x - 0.028, 1.03, z - d * 0.12], [w * 0.83, 0.31, d * 0.63]);
    hardCase(bins, [x + 0.005, 1.34, z - d * 0.15], [w * 0.53, 0.25, d * 0.44], 'case');
    if (i !== 1) {
      for (const dz of [-d * 0.23, d * 0.24]) {
        pipe(bins.straps, [[x - w * 0.51, 0.03, z + dz], [x - w * 0.51, 0.56, z + dz],
          [x - w * 0.36, 1.35, z + dz], [x - w * 0.2, 1.61, z + dz], [x + w * 0.24, 1.61, z + dz],
          [x + w * 0.48, 1.03, z + dz], [x + w * 0.51, 0.03, z + dz]], 0.018, 4);
      }
    }
    const side = Math.sign(x);
    decal(bins.label, i === 2 ? 'medical' : 'crate', [x - side * (w / 2 + 0.027), 0.26, z], [0, 0, side], upwards, d * 0.42, 0.093);
    if (!i) cargoCage(bins, x, z, hx + 0.035, hz + 0.035);
  }
  for (const side of [-1, 1]) {
    for (const [x, z, w, h, d] of [[3.77, -5.4, 0.85, 0.45, 0.78], [3.97, -7.4, 0.95, 0.6, 0.78], [3.88, -8.19, 0.85, 0.49, 0.64]]) {
      if (side > 0 && z === -5.4) continue;
      hardCase(bins, [side * x, 0, z], [w, h, d], side > 0 ? 'crate' : 'case');
      hardCase(bins, [side * (x + 0.025), h, z + 0.06], [w * 0.86, h * 0.79, d * 0.82], side > 0 ? 'case' : 'crate');
    }
  }
  crate({ crate: bins.wood, edge: bins.nosing }, 0.44, 0.54, 0.27, 0.91, UP, AFT + 0.17);
}

function cargoCage(bins, x, z, halfX, halfZ) {
  const height = 1.25;
  const corners = [[x - halfX, z - halfZ], [x + halfX, z - halfZ], [x + halfX, z + halfZ], [x - halfX, z + halfZ]];
  for (let i = 0; i < corners.length; i += 1) {
    const [a, b] = corners[i];
    const [c, d] = corners[(i + 1) % corners.length];
    const normal = unit([d - b, 0, a - c]);
    const left = [a, 0.13, b];
    const right = [c, 0.13, d];
    const sag = add([(a + c) / 2, height - 0.1, (b + d) / 2], normal, 0.028);
    const foot = add([(a + c) / 2, 0.13, (b + d) / 2], normal, 0.028);
    quad(bins.walkGrate, [left, foot, sag, [a, height, b]], normal);
    quad(bins.walkGrate, [foot, right, [c, height, d], sag], normal);
    rod(bins.nosing, [a, height, b], [c, height, d], 0.023, 5);
    rod(bins.nosing, [a, 0.08, b], [a, height, b], 0.032, 5);
    pipe(bins.straps, [[a, height - 0.02, b], sag, [c, height - 0.02, d]], 0.012, 4);
  }
  cube(bins.stringer, halfX * 2 + 0.08, 0.14, halfZ * 2 + 0.08, x, 0.07, z);
}

function oilDrum(bins, bottom, top) {
  const axis = unit(sub(top, bottom));
  const point = (f) => add(bottom, scale(sub(top, bottom), f));
  const radial = unit(cross(axis, [1, 0, 0]));
  const long = Math.hypot(...sub(top, bottom));
  const profile = [[0, 0], [0, 0.216], [0.014, 0.228], [0.052, 0.246], [0.20, 0.27], [0.39, 0.286], [0.67, 0.282], [0.85, 0.267], [0.965, 0.238], [1, 0.228]];
  turned(bins.drum, bottom, axis, profile.map(([f, r]) => [f * long, r]), 28);
  // The rolled hoops round it and the rim round its lid.
  for (const [f, r] of [[0.05, 0.243], [0.32, 0.282], [0.69, 0.28], [0.965, 0.238]]) {
    turned(bins.nosing, bottom, axis, [[-0.017, 0], [-0.011, 0.013], [0, 0.018], [0.011, 0.013], [0.017, 0]].map(([along, out]) => [f * long + along, r + out]), 28);
  }
  turned(bins.nosing, top, axis, [[-0.02, 0.23], [0.004, 0.23], [0.009, 0.222], [0.009, 0.205], [0.001, 0.198], [0.001, 0]], 28);
  disc(bins.edge, add(top, scale(axis, 0.006)), axis, 0.195, 28);
  const bung = add(top, scale(radial, 0.105));
  drum(bins.nosing, add(bung, scale(axis, 0.006)), add(bung, scale(axis, 0.023)), 0.032, 8);
}

// The hoist over the bay's middle, starboard of the shot's line: a trolley on a beam under the
// ceiling, its chain down to a spreader and two blue-grey drums slung under it (frame 16); a chain and hook hanging inside the
// cargo door from the forward catwalk (frame 12); and chains and a wire stretcher hung on the port
// wall aft of the airlock (frame 15).
function rigging(bins) {
  const [hx, hz] = [-2.0, -5.0];
  block(bins.rib, [hx, CEIL - 0.12, (FORE + AFT) / 2], AXES, [0.06, 0.12, (FORE - AFT) / 2 - 0.2], ['+v']);
  cube(bins.panel, 0.3, 0.22, 0.4, hx, CEIL - 0.35, hz);
  chain(bins.chain, [hx, CEIL - 0.46, hz], [hx, 3.85, hz]);
  hook(bins.chain, [hx, 3.85, hz]);
  const platform = 2.58;
  const half = 0.65;
  for (const z of [hz - 0.31, hz + 0.31]) cube(bins.nosing, 1.38, 0.068, 0.061, hx, platform - 0.038, z);
  for (const x of [hx - 0.64, hx, hx + 0.64]) cube(bins.rib, 0.057, 0.062, 0.66, x, platform - 0.034, hz);
  plate(bins.walkGrate, rectangle(hx - half, hz - 0.31, hx + half, hz + 0.31), platform + 0.006);
  for (const side of [-1, 1]) {
    const dx = hx + side * 0.32;
    oilDrum(bins, [dx, platform + 0.008, hz], [dx, 3.40, hz]);
    for (const z of [hz - 0.28, hz + 0.28]) rod(bins.chain, [hx, 3.82, hz], [hx + side * half, platform + 0.013, z], 0.018, 5);
    for (const z of [hz - 0.31, hz + 0.31]) rod(bins.rib, [hx + side * half, platform, z], [hx + side * half, platform + 0.23, z], 0.023, 5);
  }
  oilDrum(bins, [3.87, 0, -5.87], [3.87, 0.80, -5.87]);
  oilDrum(bins, [3.47, 0.282, -5.92], [3.47, 0.282, -5.14]);
  const winch = [4.02, 0.29, -4.91];
  cube(bins.edge, 0.62, 0.12, 0.45, winch[0], 0.07, winch[2]);
  drum(bins.rib, add(winch, [-0.19, 0, 0]), add(winch, [0.19, 0, 0]), 0.15, 12);
  for (const x of [-0.21, 0.21]) drum(bins.nosing, add(winch, [x, 0, 0]), add(winch, [x + 0.025, 0, 0]), 0.193, 12);
  for (let i = 0; i < 6; i += 1) {
    const x = -0.135 + i * 0.05;
    rod(bins.straps, add(winch, [x, 0, 0]), add(winch, [x + 0.024, 0, 0]), 0.162, 10);
  }
  chain(bins.chain, [0.75, DECK - 0.05, -0.95], [0.75, 2.45, -0.95]);
  hook(bins.chain, [0.75, 2.45, -0.95]);
  const lockZ = LOCK.at[2];
  for (const z of [lockZ - 1.15, lockZ - 1.34]) {
    chain(bins.chain, [SIDE - 0.12, 3.7, z], [SIDE - 0.12, 1.15, z], { link: 0.13, thick: 0.017 });
    cube(bins.rib, 0.1, 0.08, 0.08, SIDE - 0.08, 3.74, z);
  }
  // The wire stretcher: a long basket of rods, standing on its end against the wall.
  const [sz, sy0, sy1, basketHalf] = [lockZ - 0.99, 1.08, 3.38, 0.23];
  const x = SIDE - 0.15;
  pipe(bins.nosing, [[x, sy0, sz - basketHalf], [x, sy1, sz - basketHalf], [x, sy1 + 0.08, sz], [x, sy1, sz + basketHalf], [x, sy0, sz + basketHalf], [x, sy0 - 0.08, sz], [x, sy0, sz - basketHalf]], 0.018, 4);
  for (const y of span(sy0 + 0.1, sy1 - 0.1, 9)) pipe(bins.pipe, [[x, y, sz - basketHalf], [x + 0.1, y, sz - basketHalf * 0.6], [x + 0.12, y, sz + basketHalf * 0.6], [x, y, sz + basketHalf]], 0.008, 3);
  face(bins.net, rectangle(sz - basketHalf, sy0, sz + basketHalf, sy1), [], [x + 0.11, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);
  for (const y of [sy1 + 0.08, sy0 + 0.6]) rod(bins.rib, [SIDE - 0.02, y, sz], [x, y, sz], 0.025, 4);
}

///////////////
// The inner doors and the ramp's panel
///////////////

// One leaf of the inner doors, built about its middle: a tall grey plate, its panels picked out in
// ribs on both faces, a small lamp at head height by its meeting edge and hazard stripes across its
// foot (frame 14). `s` 1 for the port leaf.
function leaf(zone, s, paint, shared) {
  const group = new THREE.Group();
  group.name = `serenity-inner-door-${s > 0 ? 'port' : 'starboard'}`;
  zone.add(group);
  const [w, h, d] = [INNER.half + 0.02, INNER.high, 0.1];
  const into = { paint: bin(), rib: bin(), seam: bin(), bulb: bin(), shade: bin() };
  block(into.paint, [0, h / 2, 0], AXES, [w / 2, h / 2, d / 2]);
  for (const facing of [-1, 1]) {
    const z = facing * d / 2;
    for (const y of [0.63, 1.29, 2.68, 3.4]) {
      block(into.shade, [0, y, z + facing * 0.006], AXES, [w / 2 - 0.15, 0.065, 0.009]);
      block(into.rib, [0.014, y + 0.042, z + facing * 0.014], AXES, [w / 2 - 0.20, 0.024, 0.008]);
    }
    for (const x of [-s * (w / 2 - 0.038), s * (w / 2 - 0.09)]) {
      block(into.rib, [x, h / 2, z + facing * 0.012], AXES, [0.028, h / 2 - 0.038, 0.014]);
    }
    block(into.seam, [-s * (w / 2 - 0.075), h / 2, z + facing * 0.03], AXES, [0.012, h / 2 - 0.06, 0.005]);
    block(into.shade, [-s * (w / 2 - 0.43), 1.95, z + facing * 0.01], AXES, [0.30, 0.082, 0.02]);
    block(into.rib, [-s * (w / 2 - 0.41), 1.95, z + facing * 0.032], AXES, [0.239, 0.061, 0.014]);
    block(into.bulb, [-s * (w / 2 - 0.41), 1.95, z + facing * 0.048], AXES, [0.2, 0.039, 0.006]);
  }
  meshes(group, into, { paint, rib: shared.rib, seam: shared.rust, bulb: shared.bulb, shade: shared.shade }, `inner-${s > 0 ? 'port' : 'starboard'}`);
  return group;
}

// Where a leaf stands with the doors `ajar` open: shut against its fellow, or slid into its pocket.
const leafAt = (s, ajar) => s * (INNER.half / 2 + 0.01 + INNER.half * smooth(clamp(ajar / 0.5)));

// The ramp's panel: a slanted box of switches on a pedestal beside the inner doors, turned to whoever
// stands at it (frames 13, 18). Built facing +z, then turned.
function rampPanel(zone, shared, sheetMaterial) {
  const control = new THREE.Group();
  control.name = 'serenity-ramp-control';
  const [x, y, z] = LAYOUT.rampControl;
  const stand = AREAS.find((area) => area.id === 'bay').anchors.rampControl.at;
  control.position.set(x, 0, z);
  control.rotation.y = Math.atan2(stand[0] - x, stand[2] - z);
  zone.add(control);
  const foot = { panel: bin(), rib: bin() };
  block(foot.rib, [0, 0.025, 0], AXES, [0.2, 0.025, 0.2]);
  block(foot.panel, [0, (y - 0.15) / 2, 0], AXES, [0.06, (y - 0.15) / 2, 0.06]);
  meshes(control, foot, { panel: shared.panel, rib: shared.rib }, 'ramp-pedestal');
  const head = new THREE.Group();
  head.position.set(0, y, 0);
  head.rotation.x = -0.6;
  control.add(head);
  const top = { panel: bin(), rib: bin(), hazard: bin(), bulb: bin(), amber: bin(), label: bin() };
  block(top.panel, [0, 0, -0.05], AXES, [0.24, 0.17, 0.07]);
  block(top.rib, [0, 0, -0.045], AXES, [0.26, 0.19, 0.06], ['+w']);
  quad(top.hazard, [[-0.22, -0.16, 0.022], [0.22, -0.16, 0.022], [0.22, -0.12, 0.022], [-0.22, -0.12, 0.022]], [0, 0, 1], [[0, 0], [4, 0], [4, 1], [0, 1]]);
  decal(top.label, 'ramp', [-0.1, 0.1, 0.023], [1, 0, 0], [0, 1, 0], 0.16, 0.08);
  for (let k = 0; k < 4; k += 1) {
    cube(top.rib, 0.03, 0.05, 0.03, 0.05 + k * 0.05, 0.1, 0.03);
    cube(k % 2 ? top.amber : top.bulb, 0.02, 0.015, 0.006, 0.05 + k * 0.05, 0.055, 0.023);
  }
  cube(top.rib, 0.16, 0.12, 0.012, -0.1, -0.04, 0.026);
  meshes(head, top, { panel: shared.panel, rib: shared.rib, hazard: shared.hazard, bulb: shared.bulb, amber: shared.amber, label: sheetMaterial }, 'ramp-control');
  // The big button, which sinks when pressed, and the lamp beside it.
  const button = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.025], [0.052, -0.025], [0.047, 0.012], [0.043, 0.021], [0.034, 0.025], [0, 0.026]].map(([r, y]) => new THREE.Vector2(r, y)), 28), coat(std('#B8321E', { rough: 0.45, metal: 0.1, flat: false }), 'plastic'));
  button.rotation.x = PI / 2;
  button.position.set(-0.1, -0.04, 0.05);
  button.userData.rest = 0.05;
  head.add(button);
  const light = new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false });
  const pad = new THREE.Mesh(roundedBox(0.07, 0.03, 0.012, 0.005, 1), light);
  pad.position.set(0.12, -0.05, 0.025);
  head.add(pad);
  return { button, light };
}

///////////////
// The tub and the ball
///////////////

// The tub's mouth tipped toward the shooter: its axis, and the two ways across it.
const TIP = [0, Math.cos(TUB.tilt), Math.sin(TUB.tilt)];
const ACROSS = [[1, 0, 0], [0, -Math.sin(TUB.tilt), Math.cos(TUB.tilt)]];

// The tub: a round open metal band hung on two chains from the aft catwalk's rail, its mouth toward
// the free-throw spot (frame 21), rolled at both lips, riveted. Built about where the chains meet
// the rail, so a shot that rings off it rocks the whole of it.
function tub(zone, materials) {
  const group = new THREE.Group();
  group.name = 'serenity-hoop';
  group.position.set(...TUB.hang);
  zone.add(group);
  const local = (p) => sub(p, TUB.hang);
  const into = { tub: bin(), inside: bin(), rib: bin(), chain: bin() };
  const ring = (c, r, a) => add(c, add(scale(ACROSS[0], Math.cos(a) * r), scale(ACROSS[1], Math.sin(a) * r)));
  const mouth = RIM;
  const foot = sub(RIM, scale(TIP, TUB.deep));
  const steps = 40;
  for (let k = 0; k < steps; k += 1) {
    const [a0, a1] = [(k / steps) * TAU, ((k + 1) / steps) * TAU];
    const corners = [ring(mouth, TUB.r, a0), ring(foot, TUB.r, a0), ring(foot, TUB.r, a1), ring(mouth, TUB.r, a1)].map(local);
    const out = unit(add(scale(ACROSS[0], Math.cos((a0 + a1) / 2)), scale(ACROSS[1], Math.sin((a0 + a1) / 2))));
    const normals = [a0, a0, a1, a1].map((a) => add(scale(ACROSS[0], Math.cos(a)), scale(ACROSS[1], Math.sin(a))));
    quad(into.tub, corners, out, undefined, normals);
    const inner = [ring(mouth, TUB.r - 0.013, a0), ring(foot, TUB.r - 0.013, a0),
      ring(foot, TUB.r - 0.013, a1), ring(mouth, TUB.r - 0.013, a1)].map(local);
    quad(into.inside, inner, scale(out, -1), undefined, normals.map((n) => scale(n, -1)));
  }
  for (const c of [mouth, foot]) pipe(into.rib, Array.from({ length: steps + 1 }, (_, k) => local(ring(c, TUB.r + 0.012, (k / steps) * TAU))), 0.016, 4);
  for (let k = 0; k < 8; k += 1) cube(into.rib, 0.025, 0.025, 0.025, ...local(ring(sub(RIM, scale(TIP, TUB.deep / 2)), TUB.r + 0.008, (k / 8) * TAU + 0.2)));
  // The chains, from the rail down to lugs on each side of the mouth.
  for (const s of [-1, 1]) {
    const lug = ring(mouth, TUB.r + 0.03, s > 0 ? 0 : PI);
    cube(into.rib, 0.03, 0.08, 0.05, ...local(lug));
    chain(into.chain, local([s * TUB.chains, TUB.hang[1] - 0.02, TUB.hang[2]]), local(add(lug, [0, 0.04, 0])), { link: 0.09, thick: 0.012 });
    cube(into.rib, 0.06, 0.05, 0.06, ...local([s * TUB.chains, TUB.hang[1], TUB.hang[2]]));
  }
  meshes(group, into, materials, 'hoop');
  return group;
}

// The ball: orange, its black seams drawn on.
function ballMesh(zone) {
  const map = canvasTex(128, 64, (pen, w, h) => {
    pen.fillStyle = '#C8642A';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#231A14';
    pen.lineWidth = 2.5;
    for (const x of [0, w / 4, w / 2, (3 * w) / 4]) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(0, h / 2);
    pen.lineTo(w, h / 2);
    pen.stroke();
  });
  const material = coat(std('#FFFFFF', { rough: 0.7, metal: 0, flat: false }), 'ball');
  material.map = map;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 32, 20), material);
  ball.name = 'serenity-ball';
  ball.position.set(...BALL.rest);
  zone.add(ball);
  return ball;
}

// A shot from the line, worked out once for each of the two ways it can go: tossed up from where
// the ball lies to the release over the free-throw spot, arcing to the tub's mouth; a basket drops
// through the open tub, a miss rings off its front lip and away; it bounces and rolls back to where
// it lay. Every point is a function of the time alone.
// The ball's radius, where it lies, where it leaves the hand over the free-throw spot, the seconds of
// its arc and of the whole shot; the seconds it takes from the deck to the release; and gravity.
export const BALL = { r: 0.12, rest: [LAYOUT.hoop.ball[0], 0.12, LAYOUT.hoop.ball[1]], release: [0, 2.15, LAYOUT.hoop.spot[2]], arc: 1.1, seconds: 4.0 };
const TOSS = 0.45;
const G = 9.8;
const LIP = add(RIM, scale(ACROSS[1], TUB.r));  // the front of the tub's mouth, nearest the shooter
function flight(score) {
  const dt = 1 / 120;
  const frames = [];
  const [rx, ry, rz] = BALL.release;
  const target = score ? [RIM[0], RIM[1] + 0.02, RIM[2]] : [LIP[0] + 0.02, LIP[1] + 0.1, LIP[2] + 0.07];
  const T = BALL.arc;
  const v = [(target[0] - rx) / T, (target[1] - ry + (G / 2) * T * T) / T, (target[2] - rz) / T];
  const hit = TOSS + T;
  let after = null;
  for (let t = 0; t <= BALL.seconds + 1e-9; t += dt) {
    let at;
    if (t <= TOSS) {
      const f = t / TOSS;
      const up = 1 - (1 - f) * (1 - f);
      at = [BALL.rest[0] + (rx - BALL.rest[0]) * f, BALL.rest[1] + (ry - BALL.rest[1]) * up, BALL.rest[2] + (rz - BALL.rest[2]) * f];
    } else if (t <= hit) {
      const u = t - TOSS;
      at = [rx + v[0] * u, ry + v[1] * u - (G / 2) * u * u, rz + v[2] * u];
    } else {
      // Off the lip or through the tub, then free on the deck: bounces losing speed, then rolling.
      if (!after) {
        const vy = v[1] - G * T;
        after = { at: target.slice(), v: score ? [0, Math.max(vy, -3.5) * 0.6, 0.25] : [0.55, 2.4, 1.7] };
      }
      const [p, w] = [after.at, after.v];
      w[1] -= G * dt;
      for (const d of [0, 1, 2]) p[d] += w[d] * dt;
      if (p[1] < BALL.r) {
        p[1] = BALL.r;
        w[1] = Math.abs(w[1]) > 0.6 ? -w[1] * 0.55 : 0;
        w[0] *= 0.85;
        w[2] *= 0.85;
      }
      at = p.slice();
    }
    frames.push(at);
  }
  // Over the last stretch it rolls back to where it lay, so the next shot starts there too.
  const back = Math.round(1.1 / dt);
  const from = frames[frames.length - back - 1];
  for (let i = 0; i < back; i += 1) {
    const f = smooth((i + 1) / back);
    frames[frames.length - back + i] = [from[0] + (BALL.rest[0] - from[0]) * f, BALL.r + (from[1] - BALL.r) * (1 - f), from[2] + (BALL.rest[2] - from[2]) * f];
  }
  frames[frames.length - 1] = BALL.rest.slice();
  return { frames, dt, hit, score };
}
const SHOTS = { true: flight(true), false: flight(false) };

// Where the ball is at time t of a shot, and whether this one scores: even counts drop through,
// odd counts ring off the lip.
export const scores = (count) => (count ?? 0) % 2 === 0;
export function ballAt(t, count) {
  const { frames, dt } = SHOTS[scores(count)];
  const i = clamp(t / dt, 0, frames.length - 1);
  const [a, b] = [frames[Math.floor(i)], frames[Math.ceil(i)]];
  const f = i - Math.floor(i);
  return [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * f);
}

function shoot(own, p, state) {
  if (!own?.ball) return;
  const t = p * BALL.seconds;
  const count = state?.count ?? 0;
  const at = ballAt(t, count);
  own.ball.position.set(...at);
  own.ball.rotation.x = -t * 7;
  const since = t - SHOTS[scores(count)].hit;
  // A basket swings the tub a little on its chains as the ball drops through; a miss rocks it hard.
  const kick = scores(count) ? 0.025 : 0.07;
  own.hoop.rotation.x = since > 0 ? kick * Math.sin(since * (scores(count) ? 5 : 14)) * Math.exp(-since * 2.5) : 0;
}

///////////////
// Build
///////////////

// What each surface is made of close to: a photographed set (storyboard/wear/sets) over its own
// colour, under the freighter's grime; `chips` the share of its paint worn through to bare metal.
const COAT = { ship: 'serenity', room: 'room', ahead: 0, dirt: '#4A3E32', scale: 1.3, grime: 0.32, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.25, bare: '#9A968E' };
const COATS = {
  plate: { set: 'steel', setScale: 1.3, setStrength: [0.5, 1, 0.8], chips: 0.004 },          // painted plate and frames
  tread: { set: 'plate', setScale: 0.9, setStrength: [0.55, 1.5, 0.9], mirror: 0.3 },         // the deck's diamond plate
  steel: { set: 'steel', setScale: 0.6, setStrength: [0.7, 1.2, 1], mirror: 0.45, chips: 0.006 },
  bright: { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.7, grime: 0.25 },
  tube: { set: 'steel', setScale: 0.5, setStrength: [0.8, 1, 1], mirror: 0.3, chips: 0.008 },  // rails and pipes
  sheet: { set: 'metal', setScale: 0.8, setStrength: [0.7, 1.1, 0.9], chips: 0.02, mirror: 0.35 },  // the mule's and drums' painted sheet
  plastic: { set: 'plastic', setScale: 0.45, setStrength: [1.2, 2.4, 1.6], mirror: 0.3, chips: 0 },
  webbing: { set: 'canvas', setScale: 0.12, setStrength: [0.8, 1.8, 0.6], mirror: 0 },
  leather: { set: 'leather', setScale: 0.4, setStrength: [0.8, 3, 1.5], mirror: 0.3 },
  velvet: { set: 'suede', setScale: 0.35, setStrength: [0.35, 1.6, 0.7], mirror: 0, grime: 0.15 },
  ball: { set: 'leather', setScale: 0.14, setStrength: [0.3, 2, 0.8], mirror: 0.1, grime: 0.2 },
};
const coat = (material, kind) => wear(material, { ...COAT, ...COATS[kind] });

// The heaps this file builds into, by the shared material each is drawn in: paint of one colour, and
// where it is laid in plates a metre square (`plates`) the fine dark joint between them.
function wornPaint(color, { metal = 0.23, kind = 'plate', plates = false } = {}) {
  return coat(painted((pen, w, h) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, w, h);
    if (!plates) return;
    pen.fillStyle = 'rgba(16, 16, 18, 0.6)';
    pen.fillRect(0, 0, w, 0.7);
    pen.fillRect(0, 0, 0.7, h);
  }, plates ? [256, 256] : [16, 16], { rough: 0.73, metal, bump: plates ? 0.008 : 0, metre: true }), kind);
}

function perforations(pen, w, h, tread) {
  pen.fillStyle = tread ? '#636B6B' : '#535351';
  pen.fillRect(0, 0, w, h);
  const columns = tread ? 12 : 26;
  const rows = tread ? 12 : 26;
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < columns; col += 1) {
    const du = w / columns;
    const dv = h / rows;
    const u = (col + 0.53) * du;
    const v = (row + 0.5) * dv;
    if (tread) {
      pen.clearRect(u - du * 0.34, v - dv * 0.23, du * 0.68, dv * 0.46);
      continue;
    }
    pen.fillStyle = '#252727';
    pen.beginPath();
    pen.ellipse(u, v, du * 0.34, dv * 0.34, 0, 0, TAU);
    pen.fill();
  }
}

function walkway(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 22; i += 1) {
    const x = i * w / 22;
    const y = i * h / 22;
    pen.fillStyle = i % 2 ? '#525C5B' : '#748080';
    pen.fillRect(x, 0, w / 22 * 0.34, h);
    pen.fillRect(0, y, w, h / 22 * 0.26);
  }
}

function brocade(pen, w, h) {
  pen.fillStyle = '#762E32';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row += 1) for (let col = 0; col < 8; col += 1) {
    const x = (col + 0.5) * w / 8;
    const y = (row + 0.5) * h / 8;
    pen.strokeStyle = '#CF9853';
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(x - 4.5, y);
    pen.lineTo(x, y - 5);
    pen.lineTo(x + 4.5, y);
    pen.lineTo(x, y + 5);
    pen.closePath();
    pen.stroke();
  }
}

function cargoMaterials(shared) {
  const { rust, hazard, net, bulb, amber, cage, wood, brass } = shared;
  return {
    rust, hazard, net, bulb, amber, cage, wood, brass,
    ceiling: shared.bayWall,
    deck: wornPaint('#697175', { kind: 'tread', plates: true }),
    red: wornPaint('#873935', { metal: 0.14, kind: 'tread' }),
    runner: coat(rampGrating(), 'steel'),
    backing: wornPaint('#444747', { plates: true }),
    mesh: painted((pen, w, h) => perforations(pen, w, h, false), [256, 256], { metal: 0.22, bump: 0.012, metre: true }),
    bar: wornPaint('#767167'),
    rib: wornPaint('#737C7C'),
    stringer: wornPaint('#4B565A'),
    shade: coat(std('#363D40', { metal: 0.22, rough: 0.7, flat: false }), 'steel'),
    edge: coat(std('#4D5152', { metal: 0.2, rough: 0.65, flat: false }), 'steel'),
    nosing: wornPaint('#7F8A8C', { kind: 'steel' }),
    pressure: wornPaint('#697780', { plates: true }),
    inset: wornPaint('#53616A', { plates: true }),
    pressLip: wornPaint('#8A989F'),
    bolt: coat(std('#8E9697', { metal: 0.36, rough: 0.55, flat: false }), 'bright'),
    lockPlate: wornPaint('#B1A392', { plates: true }),
    rim: coat(std('#A59F8E', { metal: 0.32, rough: 0.58, flat: false }), 'steel'),
    safety: wornPaint('#AE5436', { kind: 'sheet' }),
    walkGrate: painted(walkway, [256, 256], { alpha: true, metre: true, metal: 0.19 }),
    tread: painted((pen, w, h) => perforations(pen, w, h, true), [192, 192], { alpha: true, metre: true, metal: 0.20 }),
    seatMesh: painted((pen, w, h) => perforations(pen, w, h, true), [192, 192], { alpha: true, metal: 0.1, color: '#CEBD80' }),
    crate: wornPaint('#788084', { kind: 'plastic' }),
    case: wornPaint('#596466', { kind: 'plastic' }),
    straps: wornPaint('#76624D', { kind: 'webbing' }),
    mule: wornPaint('#B39A66', { kind: 'sheet' }),
    windscreen: std('#91B2B8', { opacity: 0.27, rough: 0.22, metal: 0.07, side: THREE.DoubleSide }),
    drum: wornPaint('#748084', { kind: 'sheet' }),
    pipe: coat(std('#82786A', { metal: 0.28, rough: 0.55, flat: false }), 'tube'),
    cable: coat(std('#80776B', { metal: 0.26, rough: 0.58, flat: false }), 'tube'),
    chain: coat(std('#968778', { metal: 0.25, rough: 0.63, flat: false }), 'steel'),
    diffuser: std('#DBE4E2', { rough: 0.62, emissive: '#B5C9DD', ei: 0.82 }),
    panel: coat(std('#708087', { rough: 0.68, metal: 0.25, flat: false }), 'plastic'),
    leather: coat(std('#584E42', { rough: 0.85, flat: false }), 'leather'),
    velvet: coat(std('#802D3F', { rough: 0.92, flat: false }), 'velvet'),
    brocade: painted(brocade, [128, 128], { rough: 0.95, metal: 0, metre: true }),
  };
}

function triangles(group) {
  let count = 0;
  group.traverse((object) => {
    if (object.isMesh) count += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  return count;
}

export function build({ zones }) {
  const zone = zones.bay;
  const materials = cargoMaterials(surfaces());
  materials.label = coat(std('#FFFFFF', { rough: 0.8, metal: 0.05, flat: false }), 'plate');
  materials.label.map = canvasTex(SHEET, SHEET, sheet);
  materials.label.alphaTest = 0.42;
  const bins = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const plugs = [[LOW, 'zone:lower', 0.1], [HIGH, 'zone:afthall', 0.1]].map(([door, other, lift]) => plug(zone, door, other, lift));

  walls(bins);
  deck(bins);
  underStairs(bins);
  doorways(bins);
  mule(bins, LAYOUT.mule.at, LAYOUT.mule.facing);
  bench(bins, LAYOUT.bench.at);
  cargo(bins);
  rigging(bins);

  const [high1, high2, doorsLamp, aftLamp] = LAYOUT.bayLamps;
  const [standX, , standZ] = LAYOUT.aftStation;
  cube(bins.rib, 0.29, 0.06, 0.23, standX, 0.03, standZ);
  cube(bins.pressure, 0.12, 0.88, 0.14, standX, 0.46, standZ);
  cube(bins.panel, 0.37, 0.13, 0.25, standX, 0.93, standZ);
  for (const [offset, surface] of [[-0.105, bins.safety], [0, bins.diffuser], [0.105, bins.diffuser]]) {
    cube(surface, 0.043, 0.015, 0.046, standX + offset, 1.0, standZ + 0.03);
  }
  const highPort = [-1.35, high1[1], high1[2]];
  const highAft = [1.05, high2[1], high2[2]];
  lamp(zone, bins, highPort, '#FFD7AC', { power: 15, reach: 8.3, decay: 1.66, drop: CEIL - highPort[1] });
  lamp(zone, bins, highAft, '#BBCDE3', { power: 16, reach: 8.2, decay: 1.62, drop: CEIL - highAft[1] });
  lamp(zone, bins, doorsLamp, '#F1C49B', { power: 12, reach: 5.4, decay: 1.45, drop: DECK - doorsLamp[1] });
  const graze = [-1.14, UP - 0.48, aftLamp[2] + 1.95];
  pointLight(zone, graze, '#9BB5D6', 5.7, 6.2);
  cube(bins.diffuser, 0.15, 0.04, 0.09, 0.88, 2.76, AFT + 0.13);
  glow(zone, '#F3E0CA', 0.75, ...highPort, 0.15);

  for (const z of [-0.9, -1.47]) for (const side of [-1, 1]) {
    cube(bins.pressure, 0.21, 0.11, 0.24, side * 3.56, DECK - 0.09, z);
    cube(bins.diffuser, 0.15, 0.049, 0.17, side * 3.56, DECK - 0.15, z);
  }
  meshes(zone, bins, materials, 'cargo');

  const walkBins = Object.fromEntries(['walkGrate', 'tread', 'stringer', 'cable', 'pipe', 'hazard', 'nosing', 'safety', 'rib'].map((name) => [name, bin()]));
  catwalks(walkBins);
  const catwalk = Object.values(walkBins).reduce((sum, into) => sum + into.position.length / 9, 0);
  meshes(zone, walkBins, materials, 'cargo-catwalk');

  const paint = wornPaint('#868B8B');
  const leaves = [1, -1].map((s) => {
    const group = leaf(zone, s, paint, materials);
    group.position.set(leafAt(s, 0), 0, INNER.z);
    return { s, group };
  });
  const { button, light } = rampPanel(zone, materials, materials.label);
  const tubMetal = coat(std('#9DA2A3', { rough: 0.62, metal: 0.23, flat: false }), 'steel');
  const tubInside = coat(std('#747574', { rough: 0.74, metal: 0.17, flat: false }), 'steel');
  const hoop = tub(zone, { tub: tubMetal, inside: tubInside, rib: materials.nosing, chain: materials.chain });
  const ball = ballMesh(zone);
  const fills = { bay: fill(zone, 0.23, '#C4D3EA', '#484545') };
  // The small rooms are lined with moulded panels, so their paint shows no plate joints of its own.
  const lined = { ...materials, pressure: wornPaint('#697780'), inset: wornPaint('#53616A'), lockPlate: wornPaint('#B1A392') };
  sevenG(zones[AIRLOCK.id], lined, fills);
  SHUTTLES.forEach(({ id }, index) => shuttle(zones[id], index, lined, fills));
  const areaTriangles = {
    bay: triangles(zone) - catwalk,
    catwalk,
    ...Object.fromEntries(FITTED.map((id) => [id, triangles(zones[id])])),
  };
  return { leaves, button, light, hoop, ball, fills, plugs, ajar: 0, catwalk, areaTriangles };
}

///////////////
// What stands behind the two aft doors
///////////////

// A small dim room behind an oval door, so the doorway is never a hole onto nothing when the room it
// leads to is not drawn (frame 18). It fades out as the eye comes within a few metres, and is gone
// whenever the room beyond is drawn, so the way through is never walled.
function plug(zone, door, other, lift) {
  const [x, y, z] = door.at;
  const w = door.half - 0.14;
  const [y0, y1, z0, z1] = [y + lift, y + door.high - 0.12, z - 0.2, z - 1.4];
  const into = bin();
  quad(into, [[-w, y0, z1], [w, y0, z1], [w, y1, z1], [-w, y1, z1]], [0, 0, 1]);
  quad(into, [[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1]], [0, 1, 0]);
  quad(into, [[-w, y1, z0], [w, y1, z0], [w, y1, z1], [-w, y1, z1]], [0, -1, 0]);
  for (const s of [-1, 1]) quad(into, [[s * w, y0, z0], [s * w, y1, z0], [s * w, y1, z1], [s * w, y0, z1]], [-s, 0, 0]);
  cube(into, 0.7, 0.05, 0.08, 0, y1 - 0.03, z1 + 0.3);
  const material = coat(std('#9A9278', { rough: 0.7, metal: 0.2, flat: false }), 'plate');
  material.transparent = true;
  material.depthWrite = false;
  const made = mesh(zone, into, material, 'serenity-cargo-plug');
  let beyond;
  made.onBeforeRender = (renderer, scene, camera) => {
    beyond ??= scene.getObjectByName(other) ?? null;
    const near = Math.hypot(camera.position.x - x, camera.position.y - y - 1, camera.position.z - z);
    material.opacity = beyond?.visible ? 0 : clamp((near - 2.6) / 1.2);
  };
  return made;
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'cargo-ramp',
    part: 'serenity-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Cargo ramp: lower or raise it',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.button) own.button.position.z = own.button.userData.rest - 0.02 * Math.sin(PI * p);
    },
  },
  {
    id: 'cargo-hoop',
    part: 'serenity-hoop',
    kind: 'hoop',
    label: 'The tub: take a shot',
    seconds: BALL.seconds,
    move: (p, own, state) => shoot(own, p, state),
  },
];

// Slide the inner doors to `ajar`: apart into their pockets over the first half of the ramp's move.
function slide(own, ajar) {
  if (!own?.leaves) return;
  own.ajar = ajar;
  for (const { s, group } of own.leaves) group.position.x = leafAt(s, ajar);
}

// The ramp on the hull and the inner doors in the bay, with the doors `ajar` open (0 shut, 1 the
// ramp's tread on the deck). Called with the hull's parts and the room's, or, as serenity.js does
// once it has lowered the ramp itself, with this file's own parts alone.
export function doors(ajar, parts, room) {
  if (parts?.ramp) lower(parts, ajar);
  slide(room?.cargo ?? (parts?.leaves ? parts : null), ajar);
}

const AMBER = new THREE.Color('#FFB23A');
const GREEN = new THREE.Color('#5BFF8E');
const RED = new THREE.Color('#FF3A24');
const DARK = new THREE.Color('#3A2A10');

// The inner doors kept with the ramp, and the panel's lamp: amber and steady while the ramp is up,
// blinking while it moves, green once it is down, red in orbit, where it cannot be used.
export function idle(t, own, drive = {}) {
  if (!own?.light) return;
  gate(own.fills, drive);
  const ajar = drive.ajar ?? own.ajar ?? 0;
  if (ajar !== own.ajar) slide(own, ajar);
  let colour = AMBER;
  if (drive.outside === 'orbit') colour = RED;
  else if (ajar >= 0.99) colour = GREEN;
  else if (ajar > 0.01) colour = Math.floor(t * 4) % 2 ? AMBER : DARK;
  own.light.color.copy(colour);
}

///////////////
// Outside, while boarding
///////////////

// The cargo door's jambs lit from inside the hull: a column of amber lamps down the face of each jamb
// and a strip across the lintel, so the way in shows from the porch. The ramp's rams are the hull's
// own (hull.js), seen from the bay through the doorway too. In the hull's coordinates.
export function cockpit(g) {
  const warm = basic('#FFC870', { fog: false });
  const strip = basic('#FFE6B8', { fog: false });
  const into = { warm: bin(), strip: bin() };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) cube(into.warm, 0.05, 0.08, 0.02, s * 1.52, SILL[1] + 0.35 + i * 0.45, 3.12);
    cube(into.strip, 0.02, DOOR.high - 0.2, 0.05, s * (DOOR.half - 0.02), SILL[1] + DOOR.high / 2, 3.02, s > 0 ? ['+u'] : ['-u']);
  }
  cube(into.strip, 2 * DOOR.half - 0.2, 0.02, 0.05, 0, SILL[1] + DOOR.high - 0.02, 3.02, ['+v']);
  mesh(g, into.warm, warm, 'serenity-door-lamps');
  mesh(g, into.strip, strip, 'serenity-door-strips');
  return {};
}
