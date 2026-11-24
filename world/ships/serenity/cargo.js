// The cargo bay and its catwalks, as the show built the set (frames 12 to 21): walked into up the
// ramp, through the two tall grey inner doors that slide apart into the walls, into a two-storey
// hall in the belly. Its walls are flat steel braced in X inside a diamond lattice over dark mesh,
// ribbed every metre and a half, under a beamed ceiling that is the galley's floor; the deck is
// grey plate with red square panels and two yellow-edged grating strips down its middle. A catwalk
// runs right round it at the upper deck, over the doors, along both walls past the two shuttle
// hatches and across the aft wall, all on steel cable rails; a steel stair comes down each side
// wall from the aft catwalk. The aft wall is flat lattice with a great round bulkhead over the aft
// catwalk, and two small oval doors on the centreline, one over the other: to the lower deck at the
// floor and to the aft hall off the catwalk. In the port wall stands the 7G airlock, an oval
// pressure door in a heavy rim. On the floor the crates under their nets, the mule parked by the
// starboard wall nose to the doors, Jayne's weight bench, two drums hung on the hoist, chains and a
// wire stretcher on the wall, and the tub the crew shoot at, hung on chains from the aft rail.
//
// This file builds all of that, the ramp's panel on its pedestal, and the shot at the tub; it slides
// the inner doors as the ramp opens (doors), and hangs the lit jambs round the cargo door outside
// the hull while boarding (cockpit).
//
// Everything in the room is in the room's coordinates (plan.js): the bay's floor at y = 0, the
// middle of the cargo door's sill at the origin, the nose toward +z, port toward +x.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, UP, BAY, GROW, EYE, wall } from './plan.js';
import { SILL, DOOR, lower } from './hull.js';
import {
  bin, block, cube, rod, pipe, quad, plate, mesh, meshes, stair, crate, net, lamp, hazardEdge, hatchFace,
  surfaces, unit, fill, gate, oval, lattice, cableRail, LAMPS, FACE, HAN, COLOURS,
} from './kit.js';

export const AREAS = ALL.cargo;
export const DOORWAYS = WAYS.cargo;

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
const HATCH = { z: LAYOUT.shuttles.z, wide: 1.0, high: 2.05 };         // the shuttle hatches off the side catwalks
const LOW = LAYOUT.lowerDoor;                                          // the small oval door to the lower deck
const HIGH = LAYOUT.aftDoor;                                           // the oval door off the aft catwalk to the aft hall
const RIM = LAYOUT.hoop.rim;                                           // the tub's mouth
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// The 7G airlock: its oval, the raised sill it stands on, and the plate it is set in (z from fore to
// aft, and its top).
const LOCK = { ...LAYOUT.airlock, wide: 1.6, high: 2.3, sill: 0.25, frame: [-4.45, -6.75], top: 3.0 };
// The round bulkhead over the aft catwalk, about the aft door: its middle [x, y] and its radii.
const ROUND = { c: [0, HIGH.at[1] + HIGH.high / 2], inner: 1.3, outer: 2.3 };
// The tub: its radius and depth, its mouth tipped toward the shooter, the rail it hangs from and how
// far apart its chains are there.
const TUB = { r: 0.42, deep: 0.28, tilt: 0.62, hang: [0, UP + 1.05, WALK.aft[0]], chains: 0.46 };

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
const STATIONS = [FORE, ...RIBS, AFT];
const reach = (z) => Math.min(wall(z, UP + 0.3), wall(z, UP + EYE + 0.1));
const OUT = STATIONS.map((z) => Math.max(SIDE, reach(z) + 0.05));
function upper(z) {
  for (let i = 0; i < STATIONS.length - 1; i += 1) {
    const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
    if (z <= z0 + 1e-9 && z >= z1 - 1e-9) return OUT[i] + ((OUT[i + 1] - OUT[i]) * (z - z0)) / (z1 - z0);
  }
  return z > FORE ? OUT[0] : OUT[OUT.length - 1];
}
// The stations of the upper wall from z0 to z1, both ends included.
const stationsIn = (z0, z1) => [z0, ...STATIONS.filter((z) => z < z0 - 1e-6 && z > z1 + 1e-6), z1];

// The outline of an oval pressure door `wide` by `high` with its foot at y0, as kit.js oval() draws
// its opening, as [u, y] points round it (u across the door from its middle).
function ovalOutline(wide, high, y0, steps = 28, round = 3.2) {
  return Array.from({ length: steps }, (_, k) => {
    const a = (TAU * k) / steps;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [(wide / 2) * Math.sign(c) * Math.abs(c) ** (2 / round), y0 + high / 2 + (high / 2) * Math.sign(s) * Math.abs(s) ** (2 / round)];
  });
}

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

// A drum from a to b: its side and both its ends.
function drum(into, a, b, r, sides = 12) {
  rod(into, a, b, r, sides);
  const axis = sub(b, a);
  disc(into, b, axis, r, sides);
  disc(into, a, scale(axis, -1), r, sides, [0, 1, 0]);  // the lower lid shaded as if it faced the lamps, not the dark floor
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
    const ends = [add(c, scale(axis, -link / 2)), add(c, scale(s, link * 0.3)), add(c, scale(axis, link / 2)), add(c, scale(s, -link * 0.3))];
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
  shuttle1: [0, 0, 256, 512],
  shuttle2: [256, 0, 256, 512],
  ramp: [512, 0, 256, 128],
  sevenG: [768, 0, 256, 256],
  nostep: [512, 128, 256, 128],
  bay1: [512, 256, 256, 128],
  bay2: [768, 256, 256, 128],
  lock: [512, 384, 256, 128],
  crate: [0, 768, 512, 128],
  fragile: [512, 768, 512, 128],
  medical: [0, 896, 512, 128],
  hold: [512, 896, 512, 128],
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
  cell('shuttle1', (w, h) => hatchFace(pen, w, h, 'SHUTTLE 1', '一号穿梭机'));
  cell('shuttle2', (w, h) => hatchFace(pen, w, h, 'SHUTTLE 2', '二号穿梭机'));
  cell('ramp', (w, h) => {
    plaque(pen, w, h, '#2C2A26', '#8A8478');
    fitted(pen, 'RAMP', w / 2, h * 0.36, w, h * 0.42, '#E8E0C8', '舱门');
  });
  // The 7G: black stencil on the worn cream panel by the airlock, its warning over it (frame 15).
  cell('sevenG', (w, h) => {
    plaque(pen, w, h, '#B9AF98', '#5A5448');
    fitted(pen, '危 险', w / 2, h * 0.24, w * 0.8, h * 0.17, '#7A2E1C');
    fitted(pen, '7G', w / 2, h * 0.62, w, h * 0.46, '#26231E');
  });
  cell('nostep', (w, h) => {
    plaque(pen, w, h, '#D9A21B', '#26241F');
    fitted(pen, 'NO STEP', w / 2, h * 0.5, w, h * 0.5, '#26241F');
  });
  cell('bay1', (w, h) => fitted(pen, 'C-01', w / 2, h * 0.5, w, h * 0.62, '#D9CFAE'));
  cell('bay2', (w, h) => fitted(pen, 'C-02', w / 2, h * 0.5, w, h * 0.62, '#D9CFAE'));
  cell('lock', (w, h) => {
    plaque(pen, w, h, '#3A3832', '#8A8478');
    fitted(pen, 'AIRLOCK', w / 2, h * 0.5, w, h * 0.46, '#D8D0B8');
  });
  const words = (name, line, han, size, ink) => cell(name, (w, h) => fitted(pen, line, w / 2, h * (han ? 0.34 : 0.5), w, h * size, ink, han));
  words('crate', 'SERENITY  03-K64', '宁静', 0.36, '#2A241C');
  words('fragile', 'FRAGILE  ·  THIS SIDE UP', '易碎', 0.32, '#2A241C');
  words('medical', 'MEDICAL SUPPLIES', '医疗用品', 0.34, '#7A2E1C');
  words('hold', 'HOLD 3  ·  KEEP DRY', '', 0.4, '#2A241C');
}

// A stencil from the sheet laid flat at c, `right` and `up` its axes, `w` by `h`.
function decal(into, name, c, right, up, w, h) {
  const [px, py, pw, ph] = CELLS[name];
  const [u0, u1] = [px / SHEET, (px + pw) / SHEET];
  const [v0, v1] = [1 - (py + ph) / SHEET, 1 - py / SHEET];
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + (right[d] * i * w) / 2 + (up[d] * j * h) / 2);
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
      lattice(bins.bar, point(posts[i], tiers[j]), point(posts[i + 1], tiers[j]), tiers[j + 1] - tiers[j], { every: 9, bar: 0.07, off: 0.07, toward: n });
    }
  }
}

function walls(bins) {
  // The lattice walls down both sides, the floor to the catwalks, braced in two tiers between the
  // ribs; the port one round the airlock's plate, braced over it.
  const [f0, f1] = LOCK.frame;
  for (const s of [-1, 1]) {
    const port = s > 0;
    latticeWall(bins, {
      o: [s * SIDE, 0, 0], U: [0, 0, 1], n: [-s, 0, 0],
      posts: port ? [POCKET, -1.3, -2.8, -4.3, f0, f1, -7.3, AFT] : [POCKET, ...RIBS, AFT],
      tiers: [0, 2.1, DECK],
      holes: port ? [rectangle(f1, 0, f0, LOCK.top)] : [],
      skip: (a, b) => port && Math.max(a, b) <= f0 + 1e-6 && Math.min(a, b) >= f1 - 1e-6,
    });
    if (port) lattice(bins.bar, [SIDE, LOCK.top, f0], [SIDE, LOCK.top, f1], DECK - LOCK.top, { every: 9, bar: 0.07, off: 0.07, toward: [-1, 0, 0] });
    // The upper walls over the side catwalks, a run between each two ribs; the shuttle hatch's bay
    // has no braces over the hatch.
    for (let i = 0; i < STATIONS.length - 1; i += 1) {
      const [z0, z1] = [STATIONS[i], STATIONS[i + 1]];
      const [a, b] = [[s * upper(z0), UP - 0.1, z0], [s * upper(z1), UP - 0.1, z1]];
      const along = unit(sub(b, a));
      const n = scale(unit(cross([0, 1, 0], along)), s);
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const hatched = z0 > HATCH.z && z1 < HATCH.z;
      latticeWall(bins, { o: a, U: along, n, posts: [0, long], tiers: [0, CEIL - (UP - 0.1)], skip: () => hatched });
    }
  }

  // Ribs: a heavy post at every rib on both walls, floor to ceiling, stepping out over the catwalks;
  // a beam across the ceiling at each, and two along it.
  for (const z of RIBS) {
    for (const s of [-1, 1]) {
      const low = s > 0 && z < f0 && z > f1 ? LOCK.top : 0;
      block(bins.rib, [s * (SIDE - 0.1), (low + DECK) / 2, z], AXES, [0.08, (DECK - low) / 2, 0.11]);
      block(bins.rib, [s * (upper(z) - 0.1), (UP + CEIL) / 2, z], AXES, [0.08, (CEIL - UP) / 2, 0.11]);
    }
    block(bins.rib, [0, CEIL - 0.14, z], AXES, [upper(z), 0.14, 0.09], ['+v']);
  }
  for (const x of [-2.2, 2.2]) block(bins.rib, [x, CEIL - 0.09, (FORE + AFT) / 2], AXES, [0.08, 0.09, (FORE - AFT) / 2], ['+v']);
  // Two pipes along each lower wall over the braces, as the set has (frame 16).
  for (const s of [-1, 1]) {
    for (const y of [2.1, 3.3]) {
      const runs = s > 0 && y < LOCK.top ? [[POCKET - 0.05, f0 - 0.05], [f1 + 0.05, AFT + 0.05]] : [[POCKET - 0.05, AFT + 0.05]];
      for (const [z0, z1] of runs) rod(bins.pipe, [s * (SIDE - 0.14), y, z0], [s * (SIDE - 0.14), y, z1], 0.045, 6);
    }
  }

  // The ceiling: the galley's underside, a flat plate between the upper walls.
  const roof = STATIONS.map((z) => [upper(z), z]);
  plate(bins.ceiling, [...roof, ...roof.slice().reverse().map(([x, z]) => [-x, z])], CEIL, -1);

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

  // The aft wall: flat lattice round the two oval doors, and the round bulkhead over the aft
  // catwalk about the upper one (frame 18).
  const back = upper(AFT);
  const outline = [[-SIDE, 0], [SIDE, 0], [SIDE, UP], [back, UP], [back, CEIL], [-back, CEIL], [-back, UP], [-SIDE, UP]];
  const holes = [ovalOutline(LOW.half * 2, LOW.high, LOW.at[1]), ovalOutline(HIGH.half * 2, HIGH.high, HIGH.at[1])];
  face(bins.backing, outline, holes, [0, 0, AFT], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const at = (x, y) => [x, y, AFT];
  const brace = (x0, x1, y0, y1) => lattice(bins.bar, at(x0, y0), at(x1, y0), y1 - y0, { every: 9, bar: 0.07, off: 0.07, toward: [0, 0, 1] });
  for (const s of [-1, 1]) {
    brace(s * 2.45, s * SIDE, 0, 2.1);
    brace(s * 2.45, s * SIDE, 2.1, DECK);
    brace(s * 0.9, s * 2.45, 0, 2.6);
    brace(s * 2.45, s * back, UP, CEIL);
    face(bins.mesh, rectangle(Math.min(s * 0.9, s * SIDE), 0, Math.max(s * 0.9, s * SIDE), 2.6), [], [0, 0, AFT + 0.025], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    face(bins.mesh, rectangle(Math.min(s * 2.45, s * SIDE), 2.6, Math.max(s * 2.45, s * SIDE), DECK), [], [0, 0, AFT + 0.025], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  }
  roundBulkhead(bins);
}

// The round bulkhead: a great disc of plate about the aft door, its rings and its spokes, cut off
// by the ceiling over it (frame 18).
function roundBulkhead(bins) {
  const [cx, cy] = ROUND.c;
  const top = CEIL - 0.03;
  const p = (r, a, z) => [cx + Math.cos(a) * r, Math.min(top, cy + Math.sin(a) * r), z];
  const steps = 40;
  for (let k = 0; k < steps; k += 1) {
    const [a0, a1] = [(k / steps) * TAU, ((k + 1) / steps) * TAU];
    const z = AFT + 0.04;
    quad(bins.round, [p(ROUND.inner, a0, z), p(ROUND.outer, a0, z), p(ROUND.outer, a1, z), p(ROUND.inner, a1, z)], [0, 0, 1]);
  }
  for (const [r, thick] of [[ROUND.outer, 0.075], [(ROUND.inner + ROUND.outer) / 2, 0.035], [ROUND.inner, 0.08]]) {
    const ring = Array.from({ length: steps + 1 }, (_, k) => p(r, (k / steps) * TAU, AFT + 0.08));
    for (let k = 0; k < steps; k += 1) if (ring[k][1] < top - 1e-6 || ring[k + 1][1] < top - 1e-6) rod(bins.rib, ring[k], ring[k + 1], thick, 4);
  }
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU + PI / 16;
    const [i, o] = [p(ROUND.inner + 0.06, a, AFT + 0.07), p(ROUND.outer - 0.06, a, AFT + 0.07)];
    if (o[1] >= top - 1e-6) continue;
    const along = unit(sub(o, i));
    block(bins.rib, scale(add(i, o), 0.5), [along, [0, 0, 1], cross([0, 0, 1], along)], [Math.hypot(...sub(o, i)) / 2, 0.035, 0.07]);
  }
}

///////////////
// The deck
///////////////

function deck(bins) {
  // The plate, wall to wall from the bulkhead to the aft wall, and the vestibule out to the sill.
  plate(bins.deck, rectangle(-SIDE, AFT, SIDE, POCKET), BAY);
  plate(bins.deck, rectangle(-DOORWAY.half, POCKET, DOORWAY.half, 0), BAY);
  // The two grating strips down the middle, each a grating over a dark channel between yellow
  // edges, from the inner doors to the aft wall (frames 18, 19).
  for (const s of [-1, 1]) {
    const [x0, x1] = [s * 0.2, s * 0.72];
    plate(bins.edge, rectangle(Math.min(x0, x1), AFT, Math.max(x0, x1), POCKET - 0.2), BAY + 0.003);
    plate(bins.grating, rectangle(Math.min(x0, x1), AFT, Math.max(x0, x1), POCKET - 0.2), BAY + 0.012);
    for (const x of [x0, x1]) hazardEdge(bins.hazard, [x, POCKET - 0.2], [x, AFT], BAY + 0.006, 0.05);
  }
  // The red square panels set in the plate (frame 20), clear of the strips, each in a dark seam.
  for (const [x, z] of [[1.75, -2.2], [-1.6, -6.6], [2.05, -5.3], [-1.9, -1.4], [-2.7, -8.0]]) {
    plate(bins.red, rectangle(x - 0.55, z - 0.55, x + 0.55, z + 0.55), BAY + 0.004);
    for (const [a, b] of [[[x - 0.58, z - 0.58], [x + 0.58, z - 0.58]], [[x + 0.58, z - 0.58], [x + 0.58, z + 0.58]], [[x + 0.58, z + 0.58], [x - 0.58, z + 0.58]], [[x - 0.58, z + 0.58], [x - 0.58, z - 0.58]]]) {
      const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
      block(bins.edge, [(a[0] + b[0]) / 2, BAY + 0.006, (a[1] + b[1]) / 2], [along, [0, 1, 0], cross(along, [0, 1, 0])], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 0.03, 0.006, 0.03], ['-v']);
    }
  }
  // The sill across the cargo door and the inner doors' opening, striped; the ramp's hinge.
  hazardEdge(bins.hazard, [-DOORWAY.half, -0.075], [DOORWAY.half, -0.075], BAY + 0.004, 0.15);
  hazardEdge(bins.hazard, [-OPENING.half, POCKET - 0.1], [OPENING.half, POCKET - 0.1], BAY + 0.004, 0.18);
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
  plate(bins.grating, [...fore, ...fore.slice().reverse().map(([x, z]) => [-x, z])], UP);
  const aft = edge(s1, AFT, 1);
  plate(bins.grating, [...aft, ...aft.slice().reverse().map(([x, z]) => [-x, z])], UP);
  for (const s of [-1, 1]) plate(bins.grating, [[s * I, s0], ...edge(s0, s1, s), [s * I, s1]], UP);

  // The open edges: a channel under each and a kick plate over it, then the steel cable rails. One
  // run from the aft catwalk's port corner forward along the port catwalk, across the forward one
  // and back down the starboard; and across the aft catwalk between the stairs' heads.
  const e = 0.03;  // the rails stand just off the gratings' edge, over the drop, so no walked floor is under a cable
  const runs = [[[I - e, s1], [I - e, s0 - e], [-(I - e), s0 - e], [-(I - e), s1]], [[STAIR.x[0] - 0.05, s1 + e], [-(STAIR.x[0] - 0.05), s1 + e]]];
  for (const points of runs) {
    cableRail(bins.cable, points, UP, { high: 1.05, every: 1.3, strands: 4, post: 0.026, cable: 0.008 });
    pipe(bins.pipe, points.map(([x, z]) => [x, UP + 1.06, z]), 0.03, 6);
    for (let i = 0; i < points.length - 1; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      block(bins.stringer, [mid[0], UP - 0.11, mid[1]], [along, [0, 1, 0], cross(along, [0, 1, 0])], [long / 2 + 0.04, 0.11, 0.045]);
      block(bins.stringer, [mid[0], UP + 0.1, mid[1]], [along, [0, 1, 0], cross(along, [0, 1, 0])], [long / 2, 0.1, 0.01]);  // the kick plate, a toe's height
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
  const stairBins = { tread: bins.tread, stringer: bins.stringer, rail: bins.pipe };
  const mid = (STAIR.x[0] + STAIR.x[1]) / 2;
  const wide = STAIR.x[1] - STAIR.x[0];
  const height = (z) => (UP * (z - STAIR.foot)) / (STAIR.head - STAIR.foot);
  for (const s of [-1, 1]) {
    stair(stairBins, [s * mid, BAY, STAIR.foot], [s * mid, UP, STAIR.head], wide, { rise: 0.21, rails: [false, false] });
    for (const x of [s * (STAIR.x[0] + 0.03), s * (STAIR.x[1] - 0.03)]) {
      const posts = [0.04, 0.28, 0.52, 0.76, 0.97].map((f) => {
        const z = STAIR.foot + (STAIR.head - STAIR.foot) * f;
        return [x, height(z), z];
      });
      for (const p of posts) rod(bins.cable, p, add(p, [0, 1.0, 0]), 0.026, 5);
      pipe(bins.pipe, posts.map((p) => add(p, [0, 1.0, 0])), 0.03, 6);
      for (const k of [0.3, 0.55, 0.8]) pipe(bins.cable, posts.map((p) => add(p, [0, k, 0])), 0.008, 3);
    }
    hazardEdge(bins.hazard, [s * STAIR.x[0], STAIR.head - 0.07], [s * STAIR.x[1], STAIR.head - 0.07], UP + 0.006, 0.1);
    hazardEdge(bins.hazard, [s * STAIR.x[0], STAIR.foot + 0.08], [s * STAIR.x[1], STAIR.foot + 0.08], BAY + 0.005, 0.14);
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
    // Under the starboard stair, crates; under the port one the airlock stands, kept clear.
    const c = (s * (STAIR.x[0] + STAIR.x[1])) / 2;
    if (s < 0) {
      crate(bins, 0.7, 1.1, 0.9, c, 0, -5.4, 0.04 * s);
      crate({ crate: bins.case, edge: bins.edge }, 0.6, 0.6, 0.7, c, 1.1, -5.45, -0.12 * s);
      crate({ crate: bins.case, edge: bins.edge }, 0.7, 0.9, 0.8, c, 0, -6.45, -0.05 * s);
    }
    for (const [dz, r] of [[-7.5, 0.3], [-8.15, 0.3]]) drum(bins.drum, [c, 0, dz], [c, 0.85, dz], r, 12);
    // A low steel curb along the inboard edge of the space under it, where the floor walked stops.
    const [k0, k1] = [STAIR.foot - 0.12, LAYOUT.bay.aft + 0.2];
    block(bins.stringer, [s * (STAIR.x[0] - 0.12), 0.12, (k0 + k1) / 2], AXES, [0.03, 0.12, (k0 - k1) / 2]);
  }
}

///////////////
// The doors off the bay, the airlock and the shuttle hatches
///////////////

function doorways(bins) {
  // The two small oval doors through the aft wall, one over the other, in their thick rims, proud of
  // the lattice; striped sills.
  oval(bins.rim, LOW.at, 0, { wide: LOW.half * 2, high: LOW.high, rim: 0.17, deep: 0.36 });
  oval(bins.rim, HIGH.at, 0, { wide: HIGH.half * 2, high: HIGH.high, rim: 0.17, deep: 0.36 });
  // The sill's raised cheeks either side, through the wall's thickness.
  for (const [door, y, z0] of [[LOW, BAY, AFT + 0.28], [HIGH, UP, AFT + 0.35]]) {
    for (const s of [-1, 1]) block(bins.rib, [s * 0.5, y + 0.12, (z0 + door.at[2] - 0.38) / 2], AXES, [0.05, 0.12, (z0 - door.at[2] + 0.38) / 2]);
  }
  hazardEdge(bins.hazard, [-LOW.half + 0.1, AFT + 0.12], [LOW.half - 0.1, AFT + 0.12], BAY + 0.006, 0.12);
  hazardEdge(bins.hazard, [-HIGH.half + 0.1, AFT + 0.12], [HIGH.half - 0.1, AFT + 0.12], UP + 0.008, 0.12);

  // The 7G airlock in the port wall: its oval in a heavy rim through a plate of its own, bolted, a
  // wheel boss over it, a lamp box by it, and the lock's small chamber seen through it (frame 15).
  const [lx, , lz] = LOCK.at;
  const [f0, f1] = LOCK.frame;
  const hole = ovalOutline(LOCK.wide, LOCK.high, LOCK.sill).map(([u, v]) => [lz + u, v]);
  face(bins.lockPlate, rectangle(f1, 0, f0, LOCK.top), [hole], [SIDE - 0.04, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);
  for (const z of [f0 - 0.06, f1 + 0.06]) block(bins.rib, [SIDE - 0.08, LOCK.top / 2, z], AXES, [0.05, LOCK.top / 2, 0.06]);
  block(bins.rib, [SIDE - 0.08, LOCK.top - 0.06, (f0 + f1) / 2], AXES, [0.05, 0.06, (f0 - f1) / 2]);
  oval(bins.rim, [lx - 0.06, LOCK.sill, lz], LOCK.facing, { wide: LOCK.wide, high: LOCK.high, rim: 0.24, deep: 0.36 });
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU;
    const [u, v] = [Math.cos(a) * (LOCK.wide / 2 + 0.12), LOCK.sill + LOCK.high / 2 + Math.sin(a) * (LOCK.high / 2 + 0.12)];
    cube(bins.bolt, 0.06, 0.06, 0.06, lx - 0.27, v, lz + u);
  }
  const boss = [SIDE - 0.1, LOCK.sill + LOCK.high + 0.36, lz];
  disc(bins.rib, boss, [-1, 0, 0], 0.13, 14);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.4;
    rod(bins.pipe, add(boss, [-0.03, 0, 0]), add(boss, [-0.03, Math.sin(a) * 0.12, Math.cos(a) * 0.12]), 0.012, 3);
  }
  cube(bins.panel, 0.08, 0.32, 0.22, SIDE - 0.08, 1.45, f0 - 0.28);
  cube(bins.bulb, 0.02, 0.06, 0.06, SIDE - 0.125, 1.53, f0 - 0.28);
  cube(bins.amber, 0.02, 0.04, 0.12, SIDE - 0.125, 1.4, f0 - 0.28);
  decal(bins.label, 'sevenG', [SIDE - 0.045, 2.72, lz + 0.66], [0, 0, 1], [0, 1, 0], 0.4, 0.4);
  decal(bins.label, 'lock', [SIDE - 0.045, 2.78, lz - 0.55], [0, 0, 1], [0, 1, 0], 0.56, 0.28);
  // The chamber: a short box beyond the door, dim, its far wall stencilled 7G as the set's was.
  const [c0, c1, deep] = [lz + 0.95, lz - 0.95, SIDE + 1.1];
  const roof = LOCK.sill + LOCK.high + 0.1;
  plate(bins.chamber, rectangle(SIDE, c1, deep, c0), LOCK.sill);
  plate(bins.chamber, rectangle(SIDE, c1, deep, c0), roof, -1);
  quad(bins.chamber, [[deep, LOCK.sill, c1], [deep, LOCK.sill, c0], [deep, roof, c0], [deep, roof, c1]], [-1, 0, 0]);
  for (const z of [c0, c1]) quad(bins.chamber, [[SIDE, LOCK.sill, z], [deep, LOCK.sill, z], [deep, roof, z], [SIDE, roof, z]], [0, 0, z > lz ? -1 : 1]);
  cube(bins.bulb, 0.5, 0.03, 0.08, deep - 0.4, roof - 0.02, lz);
  decal(bins.label, 'sevenG', [deep - 0.01, LOCK.sill + 1.7, lz + 0.25], [0, 0, 1], [0, 1, 0], 0.5, 0.5);

  // The shuttle hatches off the side catwalks: a rounded door in a rust-red frame in the upper wall,
  // its name over it, a lamp over that and a step up into it.
  for (const s of [-1, 1]) {
    const name = s > 0 ? 'shuttle1' : 'shuttle2';
    const [y0, y1] = [UP + 0.05, UP + HATCH.high];
    const x = s * (upper(HATCH.z) - 0.05);
    const [z0, z1] = [HATCH.z - HATCH.wide / 2, HATCH.z + HATCH.wide / 2];
    decal(bins.label, name, [x, (y0 + y1) / 2, HATCH.z], [0, 0, s], [0, 1, 0], HATCH.wide, y1 - y0);
    for (const z of [z0 - 0.09, z1 + 0.09]) block(bins.rust, [x - s * 0.03, (y0 + y1) / 2 + 0.04, z], AXES, [0.08, (y1 - y0) / 2 + 0.13, 0.09]);
    block(bins.rust, [x - s * 0.03, y1 + 0.1, HATCH.z], AXES, [0.08, 0.09, HATCH.wide / 2 + 0.18]);
    block(bins.rib, [x - s * 0.2, UP + 0.083, HATCH.z], AXES, [0.18, 0.08, HATCH.wide / 2 + 0.05]);
    cube(bins.bulb, 0.06, 0.12, 0.22, x - s * 0.05, y1 + 0.3, HATCH.z);
  }
}

///////////////
// What is in the bay
///////////////

// The mule: the crew's hover-cart, a drab olive tub on its skirt, a bench for two behind a dash with
// its steering bar, a flat bed behind them with a crate lashed in it, two thrusters at the back and
// lamps in the nose. Built in its own measures, nose toward -z, then turned to `facing` at `at`.
function mule(bins, [ax, , az], facing) {
  const [c, s] = [Math.cos(facing), Math.sin(facing)];
  const P = ([x, y, z]) => [ax + x * c + z * s, y, az - x * s + z * c];
  const D = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
  const box3 = (into, center, half, tilt = 0) => block(into, P(center), [D([1, 0, 0]), D([0, Math.cos(tilt), -Math.sin(tilt)]), D([0, Math.sin(tilt), Math.cos(tilt)])], half);
  // The skirt and the tub.
  box3(bins.edge, [0, 0.16, 0.05], [0.76, 0.14, 1.3]);
  box3(bins.mule, [0, 0.5, 0.15], [0.72, 0.22, 1.18]);
  // The nose: sloped down to a grille with two lamps in it.
  box3(bins.mule, [0, 0.55, -1.12], [0.7, 0.2, 0.22], 0.5);
  box3(bins.edge, [0, 0.42, -1.3], [0.52, 0.12, 0.04]);
  for (const x of [-0.5, 0.5]) box3(bins.bulb, [x, 0.46, -1.33], [0.09, 0.06, 0.02]);
  // The dash with its lamps, the steering bar on its column, the bench and its back.
  box3(bins.mule, [0, 0.88, -0.72], [0.7, 0.16, 0.12], -0.35);
  box3(bins.panel, [0, 0.98, -0.66], [0.5, 0.06, 0.02], -0.35);
  for (const x of [-0.3, -0.1, 0.1]) box3(bins.amber, [x, 0.99, -0.645], [0.04, 0.025, 0.01], -0.35);
  rod(bins.pipe, P([0.18, 0.8, -0.66]), P([0.18, 1.12, -0.5]), 0.03, 5);
  rod(bins.pipe, P([-0.1, 1.12, -0.48]), P([0.46, 1.12, -0.48]), 0.025, 5);
  box3(bins.leather, [0, 0.82, -0.12], [0.62, 0.08, 0.24]);
  box3(bins.leather, [0, 1.08, 0.12], [0.62, 0.22, 0.06], -0.15);
  // The roll bar over the bench.
  pipe(bins.edge, [P([-0.7, 0.75, 0.24]), P([-0.62, 1.55, 0.24]), P([0.62, 1.55, 0.24]), P([0.7, 0.75, 0.24])], 0.04, 6);
  // The bed: its floor, low sides, a crate lashed in it.
  box3(bins.rib, [0, 0.73, 0.78], [0.68, 0.02, 0.5]);
  for (const x of [-0.7, 0.7]) rod(bins.mule, P([x, 0.88, 0.25]), P([x, 0.88, 1.3]), 0.035, 5);
  rod(bins.mule, P([-0.7, 0.88, 1.3]), P([0.7, 0.88, 1.3]), 0.035, 5);
  const [cx, , cz] = P([0, 0, 0.8]);
  crate({ crate: bins.case, edge: bins.edge }, 0.7, 0.45, 0.6, cx, 0.75, cz, facing);
  // The thrusters at the back, and the hand rail along each side.
  for (const x of [-0.42, 0.42]) {
    drum(bins.edge, P([x, 0.45, 1.25]), P([x, 0.45, 1.5]), 0.2, 10);
    disc(bins.stringer, P([x, 0.45, 1.505]), D([0, 0, 1]), 0.13, 10);
  }
  for (const x of [-0.74, 0.74]) rod(bins.pipe, P([x, 0.72, -0.6]), P([x, 0.72, 1.1]), 0.025, 4);
}

// Jayne's weight bench by the port wall: a padded bench along the bay on its legs, the rack at its
// forward end with a loaded bar on it, and a pair of dumbbells on the deck beside it (frame 15).
function bench(bins, [bx, , bz]) {
  block(bins.leather, [bx, 0.47, bz - 0.1], AXES, [0.16, 0.05, 0.62]);
  block(bins.edge, [bx, 0.38, bz - 0.1], AXES, [0.06, 0.04, 0.62]);
  for (const z of [bz - 0.62, bz + 0.42]) {
    rod(bins.edge, [bx - 0.22, 0.02, z], [bx + 0.22, 0.02, z], 0.03, 4);
    rod(bins.edge, [bx, 0.02, z], [bx, 0.36, z], 0.03, 4);
  }
  const rack = bz + 0.62;
  for (const x of [bx - 0.3, bx + 0.3]) {
    rod(bins.edge, [x, 0, rack], [x, 1.18, rack], 0.035, 5);
    rod(bins.edge, [x, 0, rack - 0.25], [x, 0, rack + 0.2], 0.035, 4);
    rod(bins.edge, [x, 1.12, rack], [x, 1.12, rack - 0.08], 0.02, 4);
  }
  rod(bins.edge, [bx - 0.3, 0.02, rack - 0.25], [bx + 0.3, 0.02, rack - 0.25], 0.03, 4);
  const bar = [rack - 0.06, 1.15];
  rod(bins.pipe, [bx - 0.85, bar[1], bar[0]], [bx + 0.85, bar[1], bar[0]], 0.015, 6);
  for (const s of [-1, 1]) {
    for (const [dx, r] of [[0.52, 0.22], [0.58, 0.16]]) drum(bins.edge, [bx + s * dx, bar[1], bar[0]], [bx + s * (dx + 0.05), bar[1], bar[0]], r, 14);
  }
  for (const dz of [-0.2, 0.15]) {
    const [x, z] = [bx - 0.42, bz + dz];
    rod(bins.pipe, [x, 0.08, z - 0.14], [x, 0.08, z + 0.14], 0.015, 5);
    for (const e of [-0.12, 0.12]) drum(bins.edge, [x, 0.08, z + e - 0.03], [x, 0.08, z + e + 0.03], 0.08, 8);
  }
}

// The crates the plan fences off, stacked under their nets, with their stencils (frames 16, 18).
function cargo(bins) {
  for (const [i, { at: [x, z], half: [hx, hz] }] of LAYOUT.crates.entries()) {
    const green = { crate: bins.case, edge: bins.edge };
    const d = hz * 2 - 0.06;
    // Clear of a stair's treads where one rises beside it.
    const besideStair = z < STAIR.head && z > STAIR.foot - 0.3;
    const w = besideStair ? Math.min(hx * 2 - 0.06, 2 * (STAIR.x[0] - 0.06 - Math.abs(x))) : hx * 2 - 0.06;
    crate(bins, w, 1.0, d, x, 0, z);
    crate(i % 2 ? bins : green, w * 0.8, 0.8, d * 0.55, x, 1.0, z - d * 0.2, 0.05);
    crate(green, w * 0.7, 0.55, d * 0.4, x + 0.05, 1.0, z + d * 0.3, -0.08);
    net(bins.net, w, 1.8, d, x, 0, z);
    const facing = x > 0 ? -1 : 1;
    const toward = z > -5 ? -1 : 1;
    decal(bins.label, i === 2 ? 'medical' : 'crate', [x + facing * (w / 2 + 0.012), 0.55, z], [0, 0, -facing], [0, 1, 0], d * 0.9, d * 0.225);
    decal(bins.label, i === 1 ? 'hold' : 'fragile', [x, 0.6, z + toward * (d / 2 + 0.012)], [toward, 0, 0], [0, 1, 0], w * 0.9, w * 0.225);
  }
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
  rod(bins.stringer, [hx - 0.55, 3.62, hz], [hx + 0.55, 3.62, hz], 0.04, 5);
  for (const s of [-1, 1]) {
    rod(bins.cable, [hx, 3.75, hz], [hx + s * 0.5, 3.64, hz], 0.012, 3);
    const dx = hx + s * 0.36;
    rod(bins.cable, [hx + s * 0.5, 3.6, hz], [dx, 3.42, hz], 0.012, 3);
    drum(bins.drum, [dx, 2.55, hz], [dx, 3.4, hz], 0.29, 14);
    for (const y of [2.75, 3.2]) rod(bins.rib, [dx, y, hz], [dx, y + 0.03, hz], 0.3, 14);
  }
  chain(bins.chain, [0.75, DECK - 0.05, -0.95], [0.75, 2.45, -0.95]);
  hook(bins.chain, [0.75, 2.45, -0.95]);
  for (const z of [-6.95, -7.15]) {
    chain(bins.chain, [SIDE - 0.12, 3.7, z], [SIDE - 0.12, 1.15, z], { link: 0.13, thick: 0.017 });
    cube(bins.rib, 0.1, 0.08, 0.08, SIDE - 0.08, 3.74, z);
  }
  // The wire stretcher: a long basket of rods, standing on its end against the wall.
  const [sz, sy0, sy1, half] = [-8.05, 1.2, 3.3, 0.3];
  const x = SIDE - 0.2;
  pipe(bins.pipe, [[x, sy0, sz - half], [x, sy1, sz - half], [x, sy1 + 0.08, sz], [x, sy1, sz + half], [x, sy0, sz + half], [x, sy0 - 0.08, sz], [x, sy0, sz - half]], 0.018, 4);
  for (const y of span(sy0 + 0.1, sy1 - 0.1, 9)) pipe(bins.pipe, [[x, y, sz - half], [x + 0.1, y, sz - half * 0.6], [x + 0.12, y, sz + half * 0.6], [x, y, sz + half]], 0.008, 3);
  face(bins.net, rectangle(sz - half, sy0, sz + half, sy1), [], [x + 0.11, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]);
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
  const into = { paint: bin(), rib: bin(), hazard: bin(), bulb: bin(), shade: bin() };
  block(into.paint, [0, h / 2, 0], AXES, [w / 2, h / 2, d / 2]);
  for (const facing of [-1, 1]) {
    const z = facing * (d / 2 + 0.02);
    for (const y of [0.7, 2.6, 3.4]) block(into.rib, [0, y, z], AXES, [w / 2 - 0.05, 0.04, 0.02]);
    for (const x of [-(w / 2 - 0.06), w / 2 - 0.06, -s * 0.2]) block(into.rib, [x, h / 2, z], AXES, [0.04, h / 2 - 0.03, 0.02]);
    const zx = z + facing * 0.022;
    quad(into.hazard, [[-w / 2 + 0.04, 0.05, zx], [w / 2 - 0.04, 0.05, zx], [w / 2 - 0.04, 0.35, zx], [-w / 2 + 0.04, 0.35, zx]], [0, 0, facing], [[0, 0], [w * 2.5, 0], [w * 2.5, 1], [0, 1]]);
    block(into.shade, [-s * (w / 2 - 0.3), 1.95, z + facing * 0.02], AXES, [0.14, 0.08, 0.03]);
    block(into.bulb, [-s * (w / 2 - 0.3), 1.95, z + facing * 0.052], AXES, [0.1, 0.045, 0.004]);
  }
  meshes(group, into, { paint, rib: shared.rib, hazard: shared.hazard, bulb: shared.bulb, shade: shared.shade }, `inner-${s > 0 ? 'port' : 'starboard'}`);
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
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.05, 14), std('#B8321E', { rough: 0.45, metal: 0.1, flat: false }));
  button.rotation.x = PI / 2;
  button.position.set(-0.1, -0.04, 0.05);
  button.userData.rest = 0.05;
  head.add(button);
  const light = new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.012), light);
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
  const into = { tub: bin(), rib: bin(), chain: bin() };
  const ring = (c, r, a) => add(c, add(scale(ACROSS[0], Math.cos(a) * r), scale(ACROSS[1], Math.sin(a) * r)));
  const mouth = RIM;
  const foot = sub(RIM, scale(TIP, TUB.deep));
  const steps = 24;
  for (let k = 0; k < steps; k += 1) {
    const [a0, a1] = [(k / steps) * TAU, ((k + 1) / steps) * TAU];
    const corners = [ring(mouth, TUB.r, a0), ring(foot, TUB.r, a0), ring(foot, TUB.r, a1), ring(mouth, TUB.r, a1)].map(local);
    const out = unit(add(scale(ACROSS[0], Math.cos((a0 + a1) / 2)), scale(ACROSS[1], Math.sin((a0 + a1) / 2))));
    quad(into.tub, corners, out);
    quad(into.tub, corners, scale(out, -1));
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
  const material = std('#FFFFFF', { rough: 0.7, metal: 0, flat: false });
  material.map = map;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 14, 10), material);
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

// The heaps this file builds into, by the shared material each is drawn in.
const MATERIAL = {
  deck: 'deck', red: 'rust', grating: 'grating', backing: 'stringer', mesh: 'mesh', bar: 'lattice', rib: 'rib', ceiling: 'bayWall',
  round: 'rim', rim: 'rim', lockPlate: 'rim', chamber: 'bayWall', bolt: 'rib', rust: 'rust', hazard: 'hazard', crate: 'crate',
  case: 'crateGreen', edge: 'edge', net: 'net', mule: 'mule', tread: 'tread', stringer: 'stringer', cable: 'cable', pipe: 'pipe',
  panel: 'panel', leather: 'leather', bulb: 'bulb', amber: 'amber', shade: 'shade', cage: 'cage', chain: 'cable', drum: 'blueGrey',
};
const CATWALK = ['grating', 'tread', 'stringer', 'cable', 'pipe', 'hazard'];  // the heaps the catwalks and stairs build into

export function build({ zones }) {
  const zone = zones.bay;
  const shared = surfaces();
  const materials = Object.fromEntries(Object.entries(MATERIAL).map(([name, key]) => [name, shared[key]]));
  // The deck is plain plate with a few red panels let into it (frame 20), not a panel to every metre.
  materials.red = std(COLOURS.redPanel, { rough: 0.8, metal: 0.2 });
  // The airlock's plate, the pale worn cream the set's was (frame 15), so it shows behind the stair.
  materials.lockPlate = std('#A29882', { rough: 0.6, metal: 0.35 });
  materials.chamber = std('#8E8870', { rough: 0.7, metal: 0.2, emissive: '#2E2A1E' });
  const plugs = [[LOW, 'zone:lower', 0.1], [HIGH, 'zone:afthall', 0.1]].map(([door, other, lift]) => plug(zone, door, other, lift));
  const sheetMaterial = std('#FFFFFF', { rough: 0.8, metal: 0.1, flat: false });
  sheetMaterial.map = canvasTex(SHEET, SHEET, sheet);
  sheetMaterial.alphaTest = 0.4;
  const bins = Object.fromEntries(Object.keys(MATERIAL).map((name) => [name, bin()]));
  bins.label = bin();
  const count = () => CATWALK.reduce((sum, name) => sum + bins[name].position.length / 9, 0);
  walls(bins);
  deck(bins);
  const before = count();
  catwalks(bins);
  const catwalk = count() - before;
  underStairs(bins);
  doorways(bins);
  mule(bins, LAYOUT.mule.at, LAYOUT.mule.facing);
  bench(bins, LAYOUT.bench.at);
  cargo(bins);
  rigging(bins);
  // The lamps: two caged work lamps under the galley's floor, one under the forward catwalk over the
  // inner doors, and one low over the door to the lower deck on a bracket from the aft wall.
  const [high1, high2, doorsLamp, aftLamp] = LAYOUT.bayLamps;
  for (const at of [high1, high2]) lamp(zone, bins, at, LAMPS.bay, { power: 15, reach: 11, decay: 1.4, drop: CEIL - at[1] });
  for (const [at, size, bright] of [[high1, 2.6, 0.45], [high2, 2.6, 0.45], [doorsLamp, 1.4, 0.35], [aftLamp, 1.3, 0.35]]) glow(zone, LAMPS.bay, size, at[0], at[1] - 0.18, at[2], bright);
  lamp(zone, bins, doorsLamp, LAMPS.bay, { power: 6, reach: 8, decay: 1.4, drop: DECK - doorsLamp[1] });
  lamp(zone, bins, aftLamp, LAMPS.bay, { power: 5, reach: 7.5, decay: 1.4, drop: 0 });
  rod(bins.cage, [aftLamp[0], aftLamp[1] + 0.02, aftLamp[2]], [aftLamp[0], aftLamp[1] + 0.02, AFT], 0.02, 4);
  meshes(zone, Object.fromEntries(Object.entries(bins).filter(([name]) => name !== 'label')), materials, 'cargo');
  mesh(zone, bins.label, sheetMaterial, 'serenity-cargo-labels');

  // The moving parts.
  const paint = std('#7C7B74', { rough: 0.6, metal: 0.35 });
  const leaves = [1, -1].map((s) => {
    const group = leaf(zone, s, paint, shared);
    group.position.set(leafAt(s, 0), 0, INNER.z);
    return { s, group };
  });
  const { button, light } = rampPanel(zone, shared, sheetMaterial);
  const tubMetal = std('#B9AE9C', { rough: 0.5, metal: 0.55, flat: false, side: THREE.DoubleSide });
  const hoopGroup = tub(zone, { tub: tubMetal, rib: shared.rib, chain: shared.cable });
  const ball = ballMesh(zone);
  const fills = { bay: fill(zone, 0.3, '#B4B0A6', '#2C2924') };
  return { leaves, button, light, hoop: hoopGroup, ball, fills, plugs, ajar: 0, catwalk };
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
  const material = std('#9A9278', { rough: 0.7, metal: 0.2, emissive: '#3A321E' });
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
