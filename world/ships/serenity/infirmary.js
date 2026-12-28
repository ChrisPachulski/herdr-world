// The lower deck, the aft hall and the engine room (design.md, "Lower deck, aft hall, engine room";
// frames 28, 29 and 32 to 39).
//
// Through the small oval door under the bay's aft catwalk is the lower deck. The common area is warm
// tan and amber (frames 33, 34): a mustard couch on a red rug with a white footlocker for a table,
// a red plastic stool with a mushroom lamp on it, an amber dome lamp hung over them with a net basket
// beside it, a heavy beam and a duct across the ceiling. The steep port stair rises aft through the
// deck overhead from an oval door at its foot, open treads between steel cables. To starboard the
// infirmary (frames 35, 36) behind its angled window, lit cyan from inside, its glass door in the
// window: white tile, the surgical table on its pedestal under a jointed lamp on a ceiling track,
// counters with glass-fronted cabinets over them and a cyan strip under each, the monitor, a
// microscope, a porthole. Aft, the short hall of the passenger dorms (frame 32): amber-paned doors,
// two shut to port and the open one to starboard, its bunk and table, and at the hall's end the big
// amber blind lit from behind.
//
// Upstairs, the aft hall (frames 28, 29, 37): blue-grey boxy panels, a grating floor, white tube
// lamps, ducts overhead; the galley's stair comes down along its starboard wall and the lower deck's
// up through its floor to port; at its aft end the oval door of the engine room. The engine room
// (frames 38, 39) is the round room in the rear section: red-brown iron ribbed in arches, lit mesh
// panels between the ribs, glass lamps hung from the vault, the big disc on the aft wall and before
// it the dark spoked core, turning about the ship's long axis over a glowing slot in the floor,
// fenced off by a grille. Kaylee's hammock is slung on the starboard side, the workbench and its
// lathe are to port, and by the door the engine's panel with the lever that spins the core up.
//
// Everything is in the room's coordinates (plan.js): the bay's floor at y = 0, the nose toward +z,
// port toward +x. The areas and doorways are the plan's, handed on as plan.js writes them.
import { THREE, basic, std, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL, DOORWAYS as WAYS, ADDITIONS, AFT_PASSAGE, AFT_SCREEN, LAYOUT, UP, BAY, GALLEY, wall } from './plan.js';
import { FACE, HAN, LAMPS, bin, quad, block, cube, rod, pipe, mesh, hitBox, lining, rib, section, stair, oval, pressureOutline, cableRail, plate, painted, grime, surfaces, fill, gate, ranked, sessionKey, STATE, WORD, EMPTY, blink, hash } from './kit.js';

export const AREAS = ALL.infirmary;
export const DOORWAYS = WAYS.infirmary;
export const FITTED = ADDITIONS.infirmary.areas.map(({ id }) => id);

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// Measures
///////////////

// The lower deck.
const FORE = LAYOUT.lower.fore;                                 // its forward wall, the bay's aft bulkhead from aft
const CEIL = LAYOUT.lower.ceiling;                              // its ceiling, under the aft hall's floor
const PORT = 3.55;                                              // the common area's port wall, and the aft hall's
const PANE = -0.93;                                             // the middle of the infirmary's window wall
const INF = LAYOUT.infirmary;
const IN = { x0: -4.15, fore: -9.15, aft: -12.45, ceiling: 3.0 };  // the infirmary's walls and its dropped ceiling of tiles
const GAP = INF.gap;                                            // its glass door in the window wall
const SLIDE = 1.20;                                             // how far the glass door slides aft to open
const BED = LAYOUT.medBed;
const PAD = 0.86;                                               // the surgical table's top
const MON = LAYOUT.medMonitor;
const TRACK = { y: IN.ceiling - 0.05, z: -11.55 };              // the lamp's track across the ceiling, at the bed's head
const DH = { port: 1.55, fore: LAYOUT.dormHall.z[0] };
const ROOM = { x0: -3.5, fore: -12.85, aft: -14.8, ceiling: 2.6 };  // the open dorm's walls
const P = LAYOUT.stair;                                         // the port stair, rising aft from the lower deck to the aft hall
const WELL = { x: 2.2, fore: P.foot + 0.2, back: -13.48 };      // the hole it climbs through, in the aft hall's floor
const STAIR_DOOR = { z: P.foot, x0: 1.9, half: 0.1 };           // the partition across its foot, with the oval door
const stairY = (z) => clamp((UP * (P.foot - z)) / (P.foot - P.head), BAY, UP);
const under = (z) => stairY(z) - 0.3;                          // the stair's underside

// The aft hall.
const AH = LAYOUT.aftHall;
const HALL = { star: -2.55, port: PORT, ceiling: UP + 2.6 };

// The engine room.
const E = LAYOUT.engine;
const CORE = LAYOUT.core;
const RIBS = [-14.95, -15.85, -16.75, -17.65, -18.55, -19.45, -20.2];
const TROUGH = { half: 0.54, low: UP - 0.35, glow: [-18.75, -20.2] }; // the machinery trough beneath the grating
const DISC = { at: [0, CORE.at[1] + 0.04, E.aft], r: [0.37, 1.39, 1.87] }; // the fixed rear housing
const H = LAYOUT.hammock;
const SAG = 0.5;
const W = LAYOUT.workbench;
const DESK = UP + 0.88;
const LEVER = LAYOUT.lever;
const PANEL = { x: [1.02, 1.62], z: [E.fore - 0.04, E.fore - 0.42], top: UP + 1.3 };  // the engine's panel by the door
const RUN = { up: 2, hold: 6, down: 4 };                                             // the lever's run: up to full spin, held, and back down

// The oval doors, as the plan's doorways place them.
const way = (id) => [...WAYS.cargo, ...WAYS.infirmary].find((doorway) => doorway.id === id);
const OVALS = {
  bayLower: { at: way('bay-lower').at, wide: 1.24, high: 2.24, rim: 0.16, deep: 0.28 },
  bayAft: { at: way('bay-aft').at, wide: 1.24, high: 2.14, rim: 0.16, deep: 0.28 },
  engine: { at: way('aft-engine').at, wide: 1.2, high: 2.1, rim: 0.2, deep: 0.32 },
  stair: { at: way('lower-aft').at, wide: 1.0, high: 2.3, rim: 0.14, deep: 0.24 },
};

///////////////
// Small makers
///////////////

// A heap of triangles for each material, made on first asking.
const heaps = () => new Proxy({}, { get: (made, name) => (typeof name === 'string' ? (made[name] ??= bin()) : undefined) });

// Every heap made into a mesh of its material, named serenity-<prefix>-<name>.
function lay(zone, made, materials, prefix) {
  for (const [name, into] of Object.entries(made)) {
    if (!materials[name]) throw new Error(`infirmary.js: no material ${name}`);
    mesh(zone, into, materials[name], `serenity-${prefix}-${name}`);
  }
}

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A turned piece about y, `high` tall, its rims rolled over to `r`: a knob, a foot, a hub, a jar.
function turned(top, bottom, high, r = 0.008, sides = 24) {
  const arc = (x, y, from) => [0, 1, 2, 3].map((k) => new THREE.Vector2(x - r + Math.cos(from + (k * PI) / 6) * r, y + Math.sin(from + (k * PI) / 6) * r));
  const outline = [new THREE.Vector2(0, -high / 2), ...arc(bottom, r - high / 2, -PI / 2), ...arc(top, high / 2 - r, 0), new THREE.Vector2(0, high / 2)];
  return smoothed(new THREE.LatheGeometry(outline, sides), 0.7);
}

// A box square to the room, as kit.js cube(), its edges and corners rolled over to `r`: for what
// stands within arm's reach.
function soft(into, w, h, d, x, y, z, r = 0.02) {
  const shape = roundedBox(w, h, d, Math.min(r, Math.min(w, h, d) * 0.45), 2);
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(shape.attributes.position.count * 2, 2));
  put(into, shape, [x, y, z]);
}

// A lamp's dome of radius r, open below.
const domed = (r) => new THREE.SphereGeometry(r, 28, 8, 0, TAU, 0, PI / 2);

// A run of points with every corner turned on a curve that starts `r` metres before it.
function bend(points, r, steps = 4) {
  return points.flatMap((p, i) => {
    if (i === 0 || i === points.length - 1) return [p];
    const [from, to] = [points[i - 1], points[i + 1]].map((q) => {
      const way = sub(q, p);
      const long = Math.hypot(...way);
      return p.map((v, d) => v + (way[d] * Math.min(r, long * 0.48)) / long);
    });
    return Array.from({ length: steps + 1 }, (_, k) => {
      const f = k / steps;
      return p.map((v, d) => (1 - f) ** 2 * from[d] + 2 * f * (1 - f) * v + f * f * to[d]);
    });
  });
}

// Smooth normals over a heap of flat patches, so a hung cloth is lit as one curve.
function soften(into, crease) {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  into.normal = Array.from(smoothed(geometry, crease).attributes.normal.array);
  geometry.dispose();
}

// A flat outline [[u, v], ...] (with holes) laid into the room by `at(u, v)`, facing `facing`.
function flat(into, points, at, facing, holes = []) {
  const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([u, v]) => new THREE.Vector2(u, v))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => at(p.getX(k), p.getY(k)));
    const order = dot(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...facing);
      into.uv.push(p.getX(index[i + k]), p.getY(index[i + k]));
    }
  }
  geometry.dispose();
}

// A wall across the room at z ([x, y] outline), and one along it at x ([z, y] outline).
const acrossZ = (into, points, z, facing, holes) => flat(into, points, (x, y) => [x, y, z], [0, 0, facing], holes);
const alongX = (into, points, x, facing, holes) => flat(into, points, (z, y) => [x, y, z], [facing, 0, 0], holes);
const box2 = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

// The faces lining a hole [[z, y], ...] through a wall along x from x0 to x1, each facing into it.
// The opening of an oval door as kit.js oval() draws its rim: [x, y] round it, its foot on y0.
const hole = (door) => pressureOutline(door).map(([u, v]) => [door.at[0] + u, door.at[1] + v]);

// The hull's section at z above `low`, closed across at `low`: a bulkhead's outline, [x, y].
function bulkhead(z, low) {
  const points = section(z, { low, count: 36 }).points;
  const w = wall(z, low);
  const out = [[-w, low], ...points, [w, low]];
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 1e-3);
}

// A round band about the z axis through `c` ([x, y]) of radius r from z0 to z1, its faces turned out
// (1) or in (-1); and a flat ring between radii r0 and r1 at z facing `facing`.
function band(into, [cx, cy], r, z0, z1, steps, out = 1) {
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [(TAU * k) / steps, (TAU * (k + 1)) / steps];
    const n = (t) => [Math.cos(t) * out, Math.sin(t) * out, 0];
    const p = (t, z) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, z];
    quad(into, [p(a, z0), p(b, z0), p(b, z1), p(a, z1)], n((a + b) / 2), undefined, [n(a), n(b), n(b), n(a)]);
  }
}
function ring(into, [cx, cy], r0, r1, z, steps, facing = 1) {
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [(TAU * k) / steps, (TAU * (k + 1)) / steps];
    const p = (t, r) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, z];
    quad(into, [p(a, r0), p(b, r0), p(b, r1), p(a, r1)], [0, 0, facing], [[k / steps, 0], [(k + 1) / steps, 0], [(k + 1) / steps, 1], [k / steps, 1]]);
  }
}

// A flat card `w` by `h` about `c`, `right` and `up` its axes, showing the part `uv` ([u0, v0, u1,
// v1]) of its material's picture.
function card(into, c, right, up, w, h, uv = [0, 0, 1, 1]) {
  const at = (s, t) => [0, 1, 2].map((d) => c[d] + (right[d] * s * w) / 2 + (up[d] * t * h) / 2);
  const [u0, v0, u1, v1] = uv;
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A picture of several parts, one under the other on one canvas: `cells` maps a name to [w, h, draw]
// in pixels. Lit (`lit`) or glowing. Returns the material and, for each name, the part it is.
function sheet(cells, o = {}) {
  const wide = Math.max(...Object.values(cells).map(([w]) => w));
  const tall = Object.values(cells).reduce((sum, [, h]) => sum + h, 0);
  const uv = {};
  let y = 0;
  for (const [name, [w, h]] of Object.entries(cells)) {
    uv[name] = [0, 1 - (y + h) / tall, w / wide, 1 - y / tall];
    y += h;
  }
  const draw = (pen) => {
    let top = 0;
    for (const [, [w, h, paint]] of Object.entries(cells)) {
      pen.save();
      pen.translate(0, top);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      paint(pen, w, h);
      pen.restore();
      top += h;
    }
  };
  const material = o.lit ? painted(draw, [wide, tall], { rough: o.rough ?? 0.7, metal: o.metal ?? 0.15, finish: o.finish }) : new THREE.MeshBasicMaterial({ map: canvasTex(wide, tall, draw), toneMapped: false });
  material.map.wrapS = material.map.wrapT = THREE.ClampToEdgeWrapping;
  if (o.side) material.side = o.side;
  return { material, uv };
}

// A cable rail up a stair along x, from its foot (z, y) to its head: posts, a top rail and cables
// strung parallel to the slope.
function slopedRail(rails, cables, x, [z0, y0], [z1, y1], { high = 1.0, posts = 5, strands = 3 } = {}) {
  const at = (f, h) => [x, y0 + (y1 - y0) * f + h, z0 + (z1 - z0) * f];
  for (let k = 0; k <= posts; k += 1) rod(rails, at(k / posts, 0), at(k / posts, high), 0.024, 5);
  pipe(rails, [at(0, high), at(1, high)], 0.026, 6);
  for (let j = 1; j < strands + 1; j += 1) rod(cables, at(0, (high * j) / (strands + 1)), at(1, (high * j) / (strands + 1)), 0.008, 3);
}

///////////////
// Painters
///////////////

// A small stencilled plate: its words fitted to it, and under them their Chinese.
const tag = (words, han = '', ground = '#C9BFA6', ink = '#2A241C') => (pen, w, h) => {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30, 26, 20, 0.55)';
  pen.lineWidth = Math.max(2, h * 0.05);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - pen.lineWidth * 2, h - pen.lineWidth * 2);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, words, w * 0.84, Math.round(han ? h * 0.4 : h * 0.58), FACE, 700);
  pen.fillText(words, w / 2, han ? h * 0.34 : h * 0.54);
  if (han) {
    pen.font = fitFont(pen, han, w * 0.84, Math.round(h * 0.32), HAN, 700);
    pen.fillText(han, w / 2, h * 0.74);
  }
  grime(pen, w, h, 0.4, 5, words.length * 3);
};

// A dorm door's upper half: small panes lit amber from the cabin behind, in dark wooden glazing bars
// (frame 32), one tall pane over two short.
function dormPanes(pen, w, h) {
  pen.fillStyle = '#3A2414';
  pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, h * 0.75);
  glow.addColorStop(0, '#FFD08A');
  glow.addColorStop(1, '#D9822E');
  const bar = w * 0.07;
  const cells = [[0, 0, 0.5, 0.62], [0.5, 0, 1, 0.62], [0, 0.62, 0.33, 1], [0.33, 0.62, 0.67, 1], [0.67, 0.62, 1, 1]];
  for (const [a, b, c, d] of cells) {
    pen.fillStyle = glow;
    pen.fillRect(a * w + bar / 2, b * h + bar / 2, (c - a) * w - bar, (d - b) * h - bar);
  }
  pen.fillStyle = 'rgba(255, 240, 210, 0.25)';
  for (const [a, b, c] of cells) pen.fillRect(a * w + bar, b * h + bar, (c - a) * w * 0.3, 3);
}

// A dorm door's lower half: a wooden panel with a lattice of small rectangles.
function dormLattice(pen, w, h) {
  pen.fillStyle = '#7A4F2C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4E3018';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  pen.strokeStyle = '#A87442';
  pen.lineWidth = w * 0.035;
  const [x0, y0, x1, y1] = [w * 0.14, h * 0.12, w * 0.86, h * 0.88];
  pen.strokeRect(x0, y0, x1 - x0, y1 - y0);
  for (const f of [0.33, 0.67]) {
    pen.beginPath();
    pen.moveTo(x0 + (x1 - x0) * f, y0);
    pen.lineTo(x0 + (x1 - x0) * f, y1);
    pen.stroke();
  }
  for (const f of [0.25, 0.5, 0.75]) {
    pen.beginPath();
    pen.moveTo(x0, y0 + (y1 - y0) * f);
    pen.lineTo(x1, y0 + (y1 - y0) * f);
    pen.stroke();
  }
  grime(pen, w, h, 0.6, 6, 13);
}

// The big amber blind lit from behind (frames 33, 34): slats in rows, light between them, brightest
// in the middle.
function blind(pen, w, h) {
  const g = pen.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, h * 0.7);
  g.addColorStop(0, '#FFC77E');
  g.addColorStop(0.6, '#E4913E');
  g.addColorStop(1, '#8E4E1E');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  const rows = 26;
  for (let k = 0; k < rows; k += 1) {
    const y = (k * h) / rows;
    pen.fillStyle = 'rgba(70, 34, 10, 0.55)';
    pen.fillRect(0, y + (h / rows) * 0.72, w, (h / rows) * 0.28);
    pen.fillStyle = 'rgba(255, 236, 196, 0.35)';
    pen.fillRect(0, y, w, 2);
  }
  pen.fillStyle = 'rgba(60, 30, 10, 0.6)';
  for (const f of [0.03, 0.97]) pen.fillRect(w * f - 3, 0, 6, h);
}

// The rug under the couch: red and orange with a border and a lozenge.
function rug(pen, w, h) {
  pen.fillStyle = '#9E2E1C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#D9772E';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.fillStyle = '#C5521F';
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.18);
  pen.lineTo(w * 0.82, h * 0.5);
  pen.lineTo(w * 0.5, h * 0.82);
  pen.lineTo(w * 0.18, h * 0.5);
  pen.fill();
  pen.fillStyle = '#5E1A10';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.5, w * 0.08, 0, TAU);
  pen.fill();
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(40, 10, 4, 0.18)' : 'rgba(240, 150, 70, 0.14)';
    pen.fillRect(w * hash(i + 5), h * hash(i + 91), 3, 2);
  }
}

// The common area's wall panel: a small green screen, rows of switches and lamps.
function commPanel(pen, w, h) {
  pen.fillStyle = '#3C3A34';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#12261A';
  pen.fillRect(w * 0.08, h * 0.12, w * 0.4, h * 0.5);
  pen.strokeStyle = '#7CFFB0';
  pen.lineWidth = 2;
  for (let k = 0; k < 4; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.11, h * (0.2 + k * 0.1));
    pen.lineTo(w * (0.2 + 0.24 * hash(k + 4)), h * (0.2 + k * 0.1));
    pen.stroke();
  }
  const lamps = ['#FF6B3A', '#FFD45A', '#7CFFB0', '#86CBFF'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      pen.fillStyle = '#1E1D1A';
      pen.fillRect(w * (0.56 + c * 0.1), h * (0.14 + r * 0.17), w * 0.07, h * 0.12);
      pen.fillStyle = lamps[(r + c) % 4];
      pen.fillRect(w * (0.575 + c * 0.1), h * (0.16 + r * 0.17), w * 0.04, h * 0.05);
    }
  }
  pen.fillStyle = '#8A8478';
  for (let c = 0; c < 6; c += 1) pen.fillRect(w * (0.1 + c * 0.14), h * 0.76, w * 0.06, h * 0.12);
  grime(pen, w, h, 0.5, 6, 21);
}

// The infirmary's porthole glass: dark, a cold sheen across it.
function porthole(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#22384A');
  g.addColorStop(0.45, '#0A121A');
  g.addColorStop(1, '#04070A');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(200, 235, 255, 0.35)';
  pen.beginPath();
  pen.ellipse(w * 0.32, h * 0.3, w * 0.18, h * 0.05, -0.7, 0, TAU);
  pen.fill();
}

// The cyan wash a strip lamp throws down the wall under it: bright at the top, gone at the bottom.
function wash(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(120, 186, 203, 0.35)');
  g.addColorStop(0.45, 'rgba(120, 186, 203, 0.15)');
  g.addColorStop(1, 'rgba(120, 186, 203, 0)');
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  // It fades out toward its ends too, so no edge of it stands on the wall.
  const ends = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, a] of [[0, 0], [0.18, 1], [0.82, 1], [1, 0]]) ends.addColorStop(at, `rgba(0, 0, 0, ${a})`);
  pen.globalCompositeOperation = 'destination-in';
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// The aft hall's fuse box: breakers in rows, wires in from the top.
function fusePanel(pen, w, h) {
  pen.fillStyle = '#B8B6AC';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3C38';
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) pen.fillRect(w * (0.1 + c * 0.21), h * (0.3 + r * 0.2), w * 0.14, h * 0.14);
  pen.fillStyle = '#E8E2CC';
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) pen.fillRect(w * (0.14 + c * 0.21), h * (0.33 + r * 0.2 + ((r + c) % 2 ? 0 : 0.05)), w * 0.06, h * 0.04);
  pen.fillStyle = '#2A241C';
  pen.font = fitFont(pen, 'AUX 4', w * 0.6, Math.round(h * 0.12), FACE, 700);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('AUX 4', w * 0.5, h * 0.14);
  grime(pen, w, h, 0.4, 8, 41);
}

// The engine room's mesh panels, lit from behind (frame 38): a salmon glow through a fine grid.
function meshGlow(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.75);
  g.addColorStop(0, '#F0A285');
  g.addColorStop(1, '#8A4232');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40, 14, 8, 0.75)';
  const n = 16;
  for (let i = 0; i <= n; i += 1) {
    pen.fillRect((i * w) / n - 1.5, 0, 3, h);
    pen.fillRect(0, (i * h) / n - 1.5, w, 3);
  }
  pen.strokeStyle = '#2A120A';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(0, 0, w, h);
}

// The engine's panel: two gauges (their needles are separate), a row of lamps and the lever's
// label.
function enginePanel(pen, w, h) {
  pen.fillStyle = '#4C3426';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1E140C';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, w - 10, h - 10);
  for (const [cx, label] of [[0.28, 'SPIN'], [0.72, 'PRESS']]) {
    const [x, y, r] = [w * cx, h * 0.42, w * 0.18];
    pen.fillStyle = '#E8DFC4';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#B0703A';
    pen.lineWidth = r * 0.14;
    pen.stroke();
    pen.strokeStyle = '#2A241C';
    pen.lineWidth = 2;
    for (let k = 0; k <= 8; k += 1) {
      const a = PI * 0.75 + (k / 8) * PI * 1.5;
      pen.beginPath();
      pen.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68);
      pen.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
      pen.stroke();
    }
    pen.strokeStyle = '#C0392B';
    pen.lineWidth = r * 0.12;
    pen.beginPath();
    pen.arc(x, y, r * 0.78, PI * 1.95, PI * 2.25);
    pen.stroke();
    pen.fillStyle = '#E2D6B6';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, label, w * 0.36, Math.round(h * 0.1), FACE, 700);
    pen.fillText(label, x, y + r * 1.4);
  }
  const lamps = ['#FFB347', '#7CFFB0', '#FF6B5A', '#FFD45A'];
  lamps.forEach((c, k) => {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(w * (0.2 + k * 0.2), h * 0.86, h * 0.035, 0, TAU);
    pen.fill();
  });
  grime(pen, w, h, 0.5, 10, 9);
}

// Kaylee's hammock: broad stripes of red, yellow, green and blue, worn.
function stripes(pen, w, h) {
  const colours = ['#B8402E', '#E0B04A', '#4E8A4A', '#3E5E8E', '#D9763A', '#7A3A5E'];
  const n = 12;
  for (let i = 0; i < n; i += 1) {
    pen.fillStyle = colours[i % colours.length];
    pen.fillRect((i * w) / n, 0, w / n + 1, h);
  }
  for (let i = 0; i < 120; i += 1) {
    pen.fillStyle = 'rgba(30, 20, 10, 0.15)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 71), 4, 2);
  }
}

// The med monitor's face under its trace: the patient's numbers, and the sessions aboard, whoever
// needs the owner first; or how to begin when there is no space.
function monitorFace(pen, w, h, list, empty) {
  pen.fillStyle = '#0B1A22';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16313E';
  pen.fillRect(0, 0, w, h * 0.14);
  pen.textBaseline = 'middle';
  pen.textAlign = 'left';
  pen.fillStyle = '#9FD6FF';
  pen.font = fitFont(pen, 'MEDICAL  VITALS', w * 0.7, Math.round(h * 0.09), FACE, 700);
  pen.fillText('MEDICAL  VITALS', w * 0.04, h * 0.07);
  pen.font = `700 ${Math.round(h * 0.08)}px ${HAN}`;
  pen.textAlign = 'right';
  pen.fillText('医疗', w * 0.96, h * 0.07);
  pen.fillStyle = '#7CFFB0';
  pen.font = `700 ${Math.round(h * 0.13)}px ${FACE}`;
  pen.fillText('72', w * 0.96, h * 0.25);
  pen.fillStyle = '#86CBFF';
  pen.fillText('98%', w * 0.96, h * 0.4);
  pen.fillStyle = '#5E7F8E';
  pen.font = `600 ${Math.round(h * 0.055)}px ${FACE}`;
  pen.fillText('HR', w * 0.79, h * 0.25);
  pen.fillText('O2', w * 0.79, h * 0.4);
  pen.fillStyle = '#16313E';
  pen.fillRect(0, h * 0.5, w, 2);
  pen.textAlign = 'left';
  const rows = 4;
  const row = (h * 0.46) / rows;
  if (empty) {
    pen.fillStyle = '#EFE3A6';
    EMPTY.forEach((line, i) => {
      pen.font = fitFont(pen, line, w * 0.9, Math.round(row * 0.6), FACE, 700);
      pen.fillText(line, w * 0.05, h * 0.6 + i * row);
    });
    return;
  }
  if (!list.length) {
    pen.fillStyle = '#5E7F8E';
    pen.font = fitFont(pen, 'NO SESSIONS ABOARD', w * 0.9, Math.round(row * 0.55), FACE, 700);
    pen.fillText('NO SESSIONS ABOARD', w * 0.05, h * 0.6);
    return;
  }
  list.slice(0, rows).forEach((entry, i) => {
    const y = h * 0.53 + row * (i + 0.5);
    const hue = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = hue;
    pen.beginPath();
    pen.arc(w * 0.06, y, row * 0.2, 0, TAU);
    pen.fill();
    const word = WORD[entry.status] ?? WORD.unknown;
    pen.textAlign = 'right';
    pen.font = `700 ${Math.round(row * 0.42)}px ${FACE}`;
    const room = w * 0.96 - pen.measureText(word).width - w * 0.13;
    pen.fillText(word, w * 0.96, y);
    pen.textAlign = 'left';
    pen.fillStyle = '#DDEBF2';
    const name = String(entry.name ?? entry.key ?? '');
    pen.font = fitFont(pen, name, Math.max(40, room), Math.round(row * 0.5), FACE, 600);
    let shown = name;
    while (shown.length > 1 && pen.measureText(shown).width > room) shown = shown.slice(0, -1);
    pen.fillText(shown, w * 0.11, y);
  });
  if (list.length > rows) {
    pen.fillStyle = '#5E7F8E';
    pen.font = `600 ${Math.round(row * 0.36)}px ${FACE}`;
    pen.fillText(`+${list.length - rows} MORE`, w * 0.11, h * 0.985);
  }
}

// One beat of the heart trace, white on black so the screen's colour tints it.
function trace(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#FFFFFF';
  pen.lineWidth = 3;
  pen.lineJoin = 'round';
  pen.beginPath();
  const base = h * 0.62;
  const beat = [[0, 0], [0.18, 0], [0.22, -0.1], [0.26, 0], [0.32, 0], [0.34, 0.12], [0.37, -0.55], [0.4, 0.22], [0.43, 0], [0.52, 0], [0.58, -0.16], [0.64, 0], [1, 0]];
  beat.forEach(([x, y], i) => {
    if (i) pen.lineTo(x * w, base + y * h);
    else pen.moveTo(x * w, base + y * h);
  });
  pen.stroke();
}

// The slot under the core: an amber glow, brightest in the middle.
function slotGlow(pen, w, h) {
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.55);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.5, '#B8B8B8');
  g.addColorStop(1, '#303030');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

///////////////
// The lower deck: the common area
///////////////

// The deck's shell: the floor, the ceiling with the stair's hole, the forward wall with the oval door
// from the bay and the sloped haunch over it, the port wall, the wall aft of the common area round
// the stair, the shaft the stair climbs, the partition with the oval door at the stair's foot.
function lowerShell(b) {
  const deck = box2(PANE + 0.05, PORT, FORE, DH.fore);
  plate(b.deck, deck, BAY);
  // The ceiling's outline goes round the stair's hole, which runs out to its aft and port edges: a
  // hole cut to the edge or past it left a sheet of ceiling lying over the stair.
  plate(b.commonPanel, [[PANE + 0.05, FORE], [PORT, FORE], [PORT, WELL.fore], [WELL.x, WELL.fore], [WELL.x, DH.fore], [PANE + 0.05, DH.fore]], CEIL, -1);
  // The slab's edges round the stair's hole, between the ceiling and the aft hall's floor.
  quad(b.tan, [[WELL.x, CEIL, WELL.fore], [PORT, CEIL, WELL.fore], [PORT, UP, WELL.fore], [WELL.x, UP, WELL.fore]], [0, 0, -1]);
  quad(b.tan, [[WELL.x, CEIL, WELL.fore], [WELL.x, CEIL, WELL.back], [WELL.x, UP, WELL.back], [WELL.x, UP, WELL.fore]], [1, 0, 0]);
  // The forward wall, with the oval door from the bay; a sloped haunch along its top.
  acrossZ(b.tan, box2(PANE + 0.05, PORT, BAY, CEIL), FORE, -1, [hole(OVALS.bayLower)]);
  const haunch = [[PANE + 0.05, 3.25, FORE - 0.002], [PORT, 3.25, FORE - 0.002], [PORT, CEIL - 0.002, FORE - 0.55], [PANE + 0.05, CEIL - 0.002, FORE - 0.55]];
  quad(b.tan, haunch, [0, -0.64, -0.77]);
  for (const side of [-1, 1]) cube(b.commonTrim, 0.16, 0.22, 0.31, side * 0.51, 0.11, FORE - 0.255);
  // The port wall, on up the stair's shaft to the aft hall's floor.
  alongX(b.tan, box2(FORE, P.head, BAY, UP), PORT, -1);
  // Aft of the common area to port: round the stair as it passes over, and the shaft's inboard wall.
  acrossZ(b.tan, [[DH.port, BAY], [PORT, BAY], [PORT, CEIL], [PORT - 0.08, CEIL], [PORT - 0.08, under(DH.fore)], [WELL.x, under(DH.fore)], [WELL.x, CEIL], [DH.port, CEIL]], DH.fore, 1);
  alongX(b.tan, [[DH.fore, under(DH.fore)], [P.head, under(P.head)], [P.head, UP], [DH.fore, UP]], WELL.x, 1);
  // The partition across the stair's foot, its oval door, and its end.
  const door = hole(OVALS.stair);
  for (const s of [-1, 1]) acrossZ(b.tan, box2(STAIR_DOOR.x0, PORT, BAY, CEIL), STAIR_DOOR.z - s * STAIR_DOOR.half, s, [door]);
  quad(b.tan, [[STAIR_DOOR.x0, BAY, STAIR_DOOR.z + STAIR_DOOR.half], [STAIR_DOOR.x0, BAY, STAIR_DOOR.z - STAIR_DOOR.half], [STAIR_DOOR.x0, CEIL, STAIR_DOOR.z - STAIR_DOOR.half], [STAIR_DOOR.x0, CEIL, STAIR_DOOR.z + STAIR_DOOR.half]], [-1, 0, 0]);
  oval(b.rim, [OVALS.stair.at[0], BAY, STAIR_DOOR.z], 0, OVALS.stair);
  // Skirting along the forward and port walls; the heavy beam across the ceiling and its brackets;
  // a duct down the forward starboard corner and a pipe along the ceiling to it.
  cube(b.rib, PORT - PANE - 0.06, 0.12, 0.03, (PANE + PORT) / 2, 0.06, FORE - 0.015);
  cube(b.rib, 0.03, 0.12, FORE - P.foot - 0.2, PORT - 0.015, 0.06, (FORE + STAIR_DOOR.z + 0.1) / 2);
  cube(b.tan, WELL.x - PANE - 0.06, 0.3, 0.32, (PANE + WELL.x) / 2, CEIL - 0.15, -10.85, ['+v']);
  quad(b.commonPanel, [[PORT - 0.02, 2.37, FORE - 0.05], [PORT - 0.02, 2.37, STAIR_DOOR.z + 0.10], [PORT - 0.66, CEIL, STAIR_DOOR.z + 0.10], [PORT - 0.66, CEIL, FORE - 0.05]], [-1, -0.25, 0]);
  rod(b.commonTrim, [-0.81, CEIL - 0.20, -10.82], [2.11, CEIL - 0.20, -11.54], 0.105, 4);
  rod(b.pipe, [-0.68, 2.46, -9.65], [0.94, 3.48, -11.13], 0.082, 8);
  const [left, right] = dormEdges;
  const throat = DH.fore + 0.07;
  for (const [x, side] of [[left, -1], [right, 1]]) {
    const arch = [[x, 0.015], [x - side * 0.02, 1.90], [x - side * 0.24, 2.34], [x, 2.57]];
    for (const [z, face] of [[throat, 1], [throat - 0.18, -1]]) acrossZ(b.commonTrim, arch, z, face);
    rod(b.tin, [x, 0.11, throat], [x, 1.90, throat], 0.035, 4);
    rod(b.tin, [x, 1.90, throat], [x - side * 0.25, 2.37, throat], 0.035, 4);
  }
  cube(b.commonTrim, right - left + 0.21, 0.25, 0.28, (left + right) / 2, 2.47, throat);
  cube(b.aftSteel, right - left, 0.037, 0.30, (left + right) / 2, 2.37, throat);
  const fascia = [[PANE + 0.03, 2.39], [left - 0.06, 2.39], [left + 0.12, 2.62],
    [right - 0.11, 2.62], [WELL.x, 2.50], [WELL.x, CEIL], [PANE + 0.03, CEIL]];
  acrossZ(b.commonPanel, fascia, throat - 0.08, 1);
  for (const [x, hand] of [[left - 0.12, -1], [right + 0.12, 1]]) {
    const outer = x + hand * 0.33;
    const knee = [[outer, 1.89], [x, 2.64], [x + hand * 0.27, 3.18], [outer + hand * 0.23, 3.18]];
    acrossZ(b.commonPanel, knee, throat + 0.03, 1);
    rod(b.commonTrim, [outer, 1.89, throat + 0.06], [x, 2.64, throat + 0.06], 0.085, 4);
  }
  cube(b.commonTrim, WELL.x - PANE - 0.02, 0.30, 0.31, (PANE + WELL.x) / 2, CEIL - 0.19, -11.52);
  cube(b.rail, WELL.x - PANE - 0.05, 0.045, 0.32, (PANE + WELL.x) / 2, CEIL - 0.36, -11.52);
  cube(b.rib, WELL.x - PANE - 0.06, 0.04, 0.34, (PANE + WELL.x) / 2, CEIL - 0.31, -10.85);
  pipe(b.pipe, [[-0.6, 0, FORE - 0.16], [-0.6, 2.4, FORE - 0.16], [-0.25, 3.3, -9.6], [0.6, 3.62, -10.6], [1.7, 3.62, -12.3]], 0.09, 8);
  for (const [x, z] of [[-0.6, FORE - 0.16], [0.18, -10.3]]) cube(b.rib, 0.24, 0.04, 0.24, x, x < 0 ? 0.02 : CEIL - 0.02, z);
}

// Upholstery: a soft-edged pad, fullest in the middle of its broad faces and drawn in toward its
// seams, tilted back by `tilt`.
function cushion(into, at, size, radius, tilt = 0, segments = 6) {
  const shape = new THREE.BoxGeometry(1, 1, 1, segments, segments, segments);
  const position = shape.attributes.position;
  const half = size.map((v) => v / 2);
  const thin = half.indexOf(Math.min(...half));
  for (let i = 0; i < position.count; i += 1) {
    // The points crowd toward the edges, where the pad turns.
    const s = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.sin(v * PI));
    const p = s.map((v, d) => v * half[d]);
    const c = p.map((v, d) => clamp(v, radius - half[d], half[d] - radius));
    const out = sub(p, c);
    const long = Math.hypot(...out);
    const q = c.map((v, d) => v + (radius * out[d]) / long);
    q[thin] *= 1 - 0.09 * s.reduce((sum, v, d) => sum + (d === thin ? 0 : v ** 4), 0);
    position.setXYZ(i, ...q);
  }
  put(into, smoothed(shape, 1.1), at, [tilt, 0, 0]);
}

function commonBlind(b, glow) {
  const [x, z, floor, height] = [2.49, DH.fore + 0.034, 0.12, 2.37];
  const width = (y) => 0.95 - 0.26 * (y - floor) / (height - floor);
  for (let i = 0; i < 24; i += 1) {
    const y = floor + (i + 0.5) * (height - floor) / 24;
    const edge = width(y);
    card(glow.into, [x, y, z - 0.012], [1, 0, 0], [0, 1, 0], 2 * edge, 0.087, glow.uv.blind);
    block(b.blindSlat, [x, y - 0.012, z + 0.004], [[1, 0, 0], [0, 0.87, -0.5], [0, 0.5, 0.87]], [edge, 0.019, 0.03]);
  }
  for (const s of [-1, 1]) rod(b.commonTrim, [x + s * width(floor), floor, z], [x + s * width(height), height, z], 0.051, 4);
  cube(b.commonTrim, 2 * width(height) + 0.12, 0.092, 0.08, x, height, z);
  cube(b.commonTrim, 2 * width(floor) + 0.10, 0.12, 0.08, x, floor, z);
  // Pools of blind light extend out from the slats over the floor.
  for (let i = 0; i < 13; i += 1) {
    const k = i / 12;
    const left = 1.62 - 0.56 * k;
    const front = z + 0.09 + k * 1.04;
    quad(b.blindSpill, [[left, 0.006, front], [3.37, 0.006, front], [3.37, 0.006, front + 0.028], [left, 0.006, front + 0.028]], [0, 1, 0]);
  }
}

// The common area's furniture (frames 33, 34): the mustard couch on its chrome sled, cushions and
// arms; the white footlocker before it; the rug; the red stool with its mushroom lamp; the dome
// lamp hung from the ceiling over the couch and the net basket beside it; the wall panel by the door;
// the stencil by the stair.
function commonArea(b, lit, glow, woven) {
  const [cx, cz] = LAYOUT.couch.at;
  const [hx, hz] = LAYOUT.couch.half;
  // The chrome sled it stands on.
  for (const s of [-1, 1]) pipe(b.tin, bend([[cx + s * (hx - 0.08), 0.02, cz + hz - 0.05], [cx + s * (hx - 0.08), 0.02, cz - hz + 0.05], [cx + s * (hx - 0.08), 0.3, cz - hz + 0.08]], 0.07), 0.018, 10);
  // Seat, back and arms, soft and rounded.
  soft(b.leather, hx * 2 - 0.2, 0.16, hz * 2 - 0.12, cx, 0.24, cz + 0.02, 0.045);
  for (const k of [-1, 1]) {
    cushion(b.leather, [cx + k * (hx / 2 - 0.05), 0.39, cz + 0.07], [0.64, 0.16, 0.44], 0.065);
    cushion(b.leather, [cx + k * (hx / 2 - 0.05), 0.66, cz - hz + 0.13], [0.66, 0.53, 0.21], 0.075, 0.20);
  }
  for (const s of [-1, 1]) {
    pipe(b.tin, bend([[cx + s * 0.76, 0.14, cz + 0.25], [cx + s * 0.76, 0.50, cz + 0.25], [cx + s * 0.76, 0.5, cz - 0.24]], 0.07), 0.018, 10);
    cushion(b.leatherDark, [cx + s * 0.74, 0.49, cz], [0.14, 0.15, 0.53], 0.053);
  }
  // The lounge chair fits the footlocker footprint beside the sofa.
  const [ac, az] = LAYOUT.lowTable.at;
  for (const side of [-1, 1]) {
    const x = ac + side * 0.32;
    pipe(b.tin, bend([[x, 0.05, az - 0.16], [x, 0.05, az + 0.25], [x, 0.55, az + 0.24], [x, 0.56, az - 0.19]], 0.08), 0.019, 10);
    cushion(b.leatherDark, [x, 0.55, az], [0.11, 0.12, 0.43], 0.044);
  }
  cushion(b.leatherDark, [ac, 0.40, az + 0.026], [0.63, 0.20, 0.49], 0.08);
  cushion(b.leather, [ac, 0.75, az - 0.17], [0.62, 0.66, 0.17], 0.074, 0.21);
  for (const dx of [-0.19, 0, 0.19]) put(b.leatherDark, new THREE.SphereGeometry(0.018, 10, 6), [ac + dx, 0.81, az - 0.056], [0.21, 0, 0], [1, 1, 0.5]);
  // The footlocker: white, its lid's lip, its latches and handles.
  const [tx, tz] = [ac, az + 0.13];
  const [tw, td] = [0.23, 0.145];
  soft(b.offWhite, tw * 2, 0.22, td * 2, tx, 0.58, tz, 0.022);
  soft(b.tin, tw * 2 + 0.02, 0.034, td * 2 + 0.02, tx, 0.71, tz, 0.015);
  for (const s of [-1, 1]) {
    cube(b.tin, 0.06, 0.08, 0.02, tx + s * tw * 0.55, 0.65, tz + td + 0.01);
    cube(b.dark, 0.07, 0.03, 0.03, tx + s * tw * 0.4, 0.575, tz + td + 0.015);
  }
  // The rug.
  card(woven.into, [cx, 0.004, (cz + tz) / 2 + 0.05], [1, 0, 0], [0, 0, -1], 2.2, 1.7, woven.uv.rug);
  const stool = [1.98, -12.3];
  put(b.redPlastic, turned(0.19, 0.203, 0.06, 0.02, 32), [stool[0], 0.39, stool[1]]);
  for (const [dx, dz] of [[0.136, 0.075], [-0.136, 0.075], [0, -0.146]]) {
    rod(b.redPlastic, [stool[0] + dx * 1.2, 0.015, stool[1] + dz * 1.2], [stool[0] + dx, 0.38, stool[1] + dz], 0.029, 6);
  }
  rod(b.lampWhite, [stool[0], 0.42, stool[1]], [stool[0], 0.72, stool[1]], 0.021, 6);
  put(b.lampWhite, domed(0.143), [stool[0], 0.724, stool[1]], [0, 0, 0], [1, 0.46, 1]);
  put(b.lampGlow, new THREE.CircleGeometry(0.139, 28), [stool[0], 0.723, stool[1]], [PI / 2, 0, 0]);
  commonBlind(b, glow);
  // The dome lamp over the couch on its bent arm from the ceiling, and the net basket beside it.
  const dome = [1.30, 2.24, -12.18];
  pipe(b.tin, bend([[1.65, CEIL, -12.45], [1.65, 3.15, -12.45], [dome[0], dome[1] + 0.16, dome[2]]], 0.2), 0.02, 10);
  put(b.lampAmber, domed(0.3), dome, [0, 0, 0], [1, 0.5, 1]);  // the orange dome
  put(b.lampGlow, new THREE.CircleGeometry(0.29, 28), [dome[0], dome[1] - 0.002, dome[2]], [PI / 2, 0, 0]);
  put(b.basket, new THREE.SphereGeometry(0.26, 18, 12), [1.74, 2.62, -12.42], [0, 0, 0], [1, 1.15, 0.8]);
  rod(b.cable, [1.74, 2.86, -12.42], [1.74, CEIL, -12.44], 0.008, 3);
  // The wall panel by the door from the bay, and the stencil by the stair's door.
  cube(b.panel, 0.62, 0.42, 0.06, 1.35, 1.55, FORE - 0.03);
  card(lit.into, [1.35, 1.55, FORE - 0.062], [-1, 0, 0], [0, 1, 0], 0.56, 0.36, lit.uv.comm);
  card(lit.into, [2.7, 2.62, STAIR_DOOR.z + STAIR_DOOR.half + 0.003], [1, 0, 0], [0, 1, 0], 0.46, 0.13, lit.uv.deck);
  // The comm panel's lit screen, glowing a little over its picture.
  card(glow.into, [1.27, 1.6, FORE - 0.064], [-1, 0, 0], [0, 1, 0], 0.22, 0.17, glow.uv.screen);
}

// The port stair: open grating treads on stringers as kit.js makes a stair, a cable rail up its
// inboard side and a hand rail along the wall (frame 34); a hazard edge at its foot.
function lowerStair(b) {
  const x = (P.x[0] + P.x[1]) / 2;
  stair(b, [x, BAY, P.foot], [x, UP, P.head], P.x[1] - P.x[0], { rails: [false, false] });
  slopedRail(b.rail, b.cable, P.x[0] - 0.02, [P.foot - 0.1, 0.1], [P.head + 0.15, UP - 0.05], { posts: 5 });
  pipe(b.rail, [[PORT - 0.07, 1.0, P.foot - 0.3], [PORT - 0.07, UP + 0.9, P.head - 0.1]], 0.022, 6);
  for (const z of [P.foot - 0.6, -11.6, -13.2]) rod(b.rail, [PORT - 0.07, stairY(z) + 0.92, z], [PORT, stairY(z) + 0.92, z], 0.014, 4);
}

///////////////
// The lower deck: the infirmary
///////////////

const MED_OVAL = { wide: 1.13, high: 2.18, rim: 0.11, deep: 0.22, round: 3.3, foot: 7, steps: 24 };
const insidePane = (y, z, deep = 0) => [-1.14 + 0.134 * Math.min(y, 2.58) + deep, y, z];

// The two observation lights are angled into the bulkhead. The pressure-door pocket stays vertical.
function windowWall(b, lit) {
  const middle = (GAP[0] + GAP[1]) / 2;
  const aperture = pressureOutline(MED_OVAL).map(([u, v]) => [middle + u, v]);
  const left = GAP[0] + 0.17;
  const right = GAP[1] - 0.17;
  for (const [side, x] of [[1, PANE + 0.015], [-1, PANE - 0.045]]) {
    alongX(b[side > 0 ? 'commonPanel' : 'medWall'], box2(left, right, -0.025, IN.ceiling), x, side, [aperture]);
  }
  // The rim stands 1 cm back from the steel lip's opening all round: in one plane with it the two flickered.
  oval(b.medRim, [PANE - 0.011, -0.01, middle], PI / 2, { ...MED_OVAL, wide: MED_OVAL.wide + 0.02, high: MED_OVAL.high + 0.02, rim: MED_OVAL.rim - 0.01 });
  oval(b.tin, [PANE - 0.011, 0, middle], PI / 2, { ...MED_OVAL, rim: 0.031, deep: 0.235 });
  const ends = [
    [FORE, left, [[-9.25, 1.04], [-9.95, 1.04], [-10.015, 2.45], [-9.54, 2.45]]],
    [right, DH.fore, [[-11.44, 1.04], [-12.38, 1.04], [-12.16, 2.45], [-11.46, 2.45]]],
  ];
  for (const [start, end, pane] of ends) {
    const wall = box2(start, end, BAY, IN.ceiling);
    for (const s of [1, -1]) {
      const depth = s > 0 ? 0.015 : -0.045;
      flat(b[s > 0 ? 'commonPanel' : 'medWall'], wall, (z, y) => insidePane(y, z, depth), [s, 0, 0], [pane]);
    }
    for (let i = 0; i < pane.length; i += 1) {
      const [za, ya] = pane[i];
      const [zb, yb] = pane[(i + 1) % pane.length];
      const a = insidePane(ya, za, 0.02);
      const c = insidePane(yb, zb, 0.02);
      rod(b.medRim, a, c, 0.071, 14);
      put(b.medRim, new THREE.SphereGeometry(0.071, 14, 10), a);
      rod(b.tin, insidePane(ya, za, 0.081), insidePane(yb, zb, 0.081), 0.017, 5);
    }
    flat(b.observation, pane, (z, y) => insidePane(y, z), [1, 0, 0]);
    const [, , last, first] = pane;
    rod(b.cyan, insidePane(first[1] - 0.064, first[0], -0.035), insidePane(last[1] - 0.064, last[0], -0.035), 0.018, 5);
  }
  for (const z of [left, right, DH.fore]) {
    const [a, c] = [insidePane(0, z, 0.02), insidePane(IN.ceiling, z, 0.02)];
    quad(b.commonTrim, [a, [PANE + 0.02, 0, z], [PANE + 0.02, IN.ceiling, z], c], [0, 0, z === right ? 1 : -1]);
  }
  // The heel of the terminal post shows beside the dorm passage where its floor stops.
  cube(b.commonTrim, 0.32, 0.9, 0.09, -0.78, 0.45, DH.fore + 0.08);
  cube(b.commonPanel, 0.18, CEIL - IN.ceiling, FORE - DH.fore, PANE - 0.12, (CEIL + IN.ceiling) / 2, (FORE + DH.fore) / 2);
  cube(b.tin, 0.035, 0.045, 2.15, PANE + 0.105, 2.22, middle - SLIDE / 2);
  card(lit.into, [PANE + 0.019, 2.54, middle], [0, 0, -1], [0, 1, 0], 0.63, 0.17, lit.uv.infirmary);
}

// The infirmary (frames 35, 36): tile floor, walls and dropped ceiling; counters along the forward
// and aft walls with glass-fronted cabinets over them and the cyan strip and its wash under each;
// the surgical table on its pedestal; the track for the lamp; the porthole; a microscope and jars;
// the vent along the foot of the walls; the light panel.
function infirmary(b, lit, glow) {
  const { x0, fore, aft, ceiling } = IN;
  const xi = PANE - 0.05;
  // Smooth pale panels on the floor and walls; the tiles only overhead (frames 35, 36).
  plate(b.medWall, box2(x0, xi, fore, aft), BAY);
  plate(b.medWall, box2(xi, PANE + 0.05, GAP[0] + 0.12, GAP[1] - 0.12), BAY + 0.002);
  plate(b.tile, [[x0, fore], [xi, fore], [xi, aft], [x0, aft]], ceiling, -1);
  alongX(b.medWall, box2(fore, aft, BAY, ceiling), x0, 1);
  acrossZ(b.medWall, box2(x0, xi, BAY, ceiling), fore, -1);
  acrossZ(b.medWall, box2(x0, xi, BAY, ceiling), aft, 1);
  // The vent along the foot of the walls.
  cube(b.dark, 0.02, 0.12, fore - aft, x0 + 0.01, 0.07, (fore + aft) / 2);
  // The light panel and the lamp's track on the ceiling.
  cube(b.bulb, 1.1, 0.01, 0.55, -2.0, ceiling - 0.006, -10.0);
  cube(b.tin, 1.2, 0.03, 0.63, -2.0, ceiling - 0.012, -10.0, ['+v']);
  cube(b.tin, xi - x0 - 0.3, 0.07, 0.1, (x0 + xi) / 2, TRACK.y, TRACK.z);
  // Counters: white doors and drawers, a steel top; one along each end wall.
  const counter = (xa, xb, zw, out) => {
    const zf = zw + out * 0.46;
    cube(b.white, xb - xa, 0.86, 0.46, (xa + xb) / 2, 0.47, (zw + zf) / 2);
    cube(b.dark, xb - xa - 0.04, 0.08, 0.02, (xa + xb) / 2, 0.04, zf + out * 0.01);
    cube(b.tin, xb - xa + 0.03, 0.04, 0.5, (xa + xb) / 2, 0.92, (zw + zf) / 2 + out * 0.02);
    const n = Math.max(2, Math.round((xb - xa) / 0.5));
    for (let i = 0; i < n; i += 1) {
      const x = xa + ((i + 0.5) * (xb - xa)) / n;
      cube(b.blueGrey, (xb - xa) / n - 0.06, 0.006, 0.01, x, 0.66, zf + out * 0.006);
      cube(b.blueGrey, 0.006, 0.56, 0.01, x + (xb - xa) / n / 2 - 0.003, 0.4, zf + out * 0.006);
      cube(b.tin, 0.1, 0.02, 0.025, x, 0.74, zf + out * 0.016);
    }
  };
  counter(-2.95, -1.2, fore, -1);
  counter(x0 + 0.05, -1.15, aft, 1);
  // Over them the cabinets (their doors move; cabinetDoors), the cyan strip under each and its wash
  // down the wall.
  const fronts = [];
  const cabinet = (xa, xb, zw, out, ya, yb) => {
    const zf = zw + out * 0.34;
    const [mx, mz, wide, tall] = [(xa + xb) / 2, (zw + zf) / 2, xb - xa, yb - ya];
    for (const y of [ya + 0.015, yb - 0.015]) cube(b.white, wide, 0.03, 0.34, mx, y, mz);
    for (const x of [xa + 0.015, xb - 0.015]) cube(b.white, 0.03, tall, 0.34, x, (ya + yb) / 2, mz);
    cube(b.blue, wide - 0.06, tall - 0.06, 0.01, mx, (ya + yb) / 2, zw + out * 0.012);
    cube(b.tin, wide - 0.06, 0.015, 0.3, mx, (ya + yb) / 2, mz);
    for (const k of [0, 1]) {
      const y = k ? (ya + yb) / 2 + 0.008 : ya + 0.03;
      const n = Math.round(wide / 0.11);
      for (let i = 0; i < n; i += 1) {
        const pick = hash(i * 7.3 + k * 3.1 + xa * 5);
        const x = xa + 0.08 + (i * (wide - 0.16)) / Math.max(1, n - 1);
        const z = mz + (hash(i + k * 9.7) - 0.5) * 0.1;
        const tallness = 0.12 + 0.12 * pick;
        if (pick < 0.5) {
          put(b[pick < 0.22 ? 'brass' : 'white'], new THREE.CylinderGeometry(0.032, 0.032, tallness, 14, 1, true), [x, y + tallness / 2, z]);
          put(b.tin, new THREE.CylinderGeometry(0.026, 0.033, 0.018, 14), [x, y + tallness + 0.009, z]);
        }
        else if (pick < 0.85) soft(b[pick < 0.68 ? 'blue' : 'white'], 0.08, tallness * 0.8, 0.1, x, y + tallness * 0.4, z, 0.016);
      }
    }
    cube(b.cyan, wide - 0.1, 0.02, 0.04, mx, ya - 0.012, zf - out * 0.08);
    card(glow.into, [mx, ya - 0.3, zw + out * 0.006], [out, 0, 0], [0, 1, 0], wide - 0.04, 0.56, glow.uv.wash);
    fronts.push({ x0: xa, x1: xb, y0: ya, y1: yb, zf, out });
  };
  cabinet(-2.9, -1.3, fore, -1, 1.42, 2.32);
  cabinet(-4.05, -2.75, aft, 1, 1.42, 2.32);
  cabinet(-2.6, -1.25, aft, 1, 1.42, 2.32);
  // The surgical chair (frame 36): a base, a pedestal with its crank, and on its frame a padded
  // reclining chair in dark red-brown leather: seat, tilted back and headrest, a leg rest falling
  // away, padded arms on steel posts.
  const [bx, bz] = BED.at;
  soft(b.tin, 0.62, 0.05, 0.9, bx, 0.025, bz, 0.02);
  put(b.tin, new THREE.CylinderGeometry(0.12, 0.16, 0.62, 32, 1, true), [bx, 0.36, bz]);
  put(b.tin, turned(0.17, 0.21, 0.05, 0.018, 32), [bx, 0.07, bz]);
  soft(b.dark, 0.3, 0.12, 0.3, bx, 0.72, bz, 0.03);
  rod(b.tin, [bx + 0.15, 0.45, bz + 0.1], [bx + 0.32, 0.55, bz + 0.1], 0.012, 4);
  soft(b.tin, 0.5, 0.05, 0.7, bx, 0.78, bz, 0.02);
  cushion(b.chair, [bx, PAD + 0.02, bz - 0.05], [0.60, 0.16, 0.65], 0.058);
  cushion(b.chair, [bx, PAD + 0.36, bz - 0.55], [0.58, 0.78, 0.17], 0.067, 0.62);
  for (const x of [bx - 0.12, bx + 0.12]) {
    soft(b.dark, 0.11, 0.119, 0.15, x, PAD + 0.58, bz - 0.68, 0.028);
    pipe(b.tin, bend([[x, PAD + 0.57, bz - 0.66], [x, PAD + 0.67, bz - 0.80],
      [x, PAD + 0.78, bz - 0.83]], 0.06), 0.029, 12);
  }
  cushion(b.chair, [bx, PAD + 0.78, bz - 0.83], [0.41, 0.23, 0.18], 0.065, 0.62);
  cushion(b.chair, [bx, PAD - 0.12, bz + 0.45], [0.55, 0.14, 0.56], 0.053, 0.28);
  const cloth = [0.24, 0.42, 0.60, 0.73].map((z, i) => {
    const y = PAD - 0.035 - (z - 0.45) * Math.tan(0.28);
    const fold = [0.008, 0.024, 0.012, -0.013][i];
    return [[bx - 0.288, y - 0.008, bz + z], [bx - 0.115, y + 0.014 + fold, bz + z], [bx + 0.270, y + 0.003, bz + z], [bx + 0.306, y - 0.085, bz + z]];
  });
  // Drawn as one curved cloth through those points.
  const curve = (points, n) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints(n).map((p) => p.toArray());
  const lengths = cloth.map((row) => curve(row, 15));
  const weave = lengths[0].map((_, col) => curve(lengths.map((row) => row[col]), 12));
  const drape = bin();
  for (let col = 1; col < weave.length; col += 1) for (let row = 1; row < weave[col].length; row += 1) {
    quad(drape, [weave[col - 1][row - 1], weave[col][row - 1], weave[col][row], weave[col - 1][row]], [0, 1, 0]);
  }
  soften(drape, 1.2);
  for (const key of ['position', 'normal', 'uv']) b.sheet[key].push(...drape[key]);
  for (const s of [-1, 1]) {
    rod(b.tin, [bx + s * 0.37, PAD - 0.05, bz - 0.1], [bx + s * 0.37, PAD + 0.19, bz - 0.1], 0.018, 5);
    cushion(b.chair, [bx + s * 0.37, PAD + 0.22, bz - 0.12], [0.10, 0.076, 0.42], 0.032);           // the arms
  }
  // The porthole in the hull's wall, and a microscope, jars and a tray of instruments on the aft
  // counter.
  const port = [x0 + 0.02, 1.84, -11.20];
  put(b.rim, new THREE.TorusGeometry(0.178, 0.026, 10, 40), port, [0, PI / 2, 0]);
  const glass = new THREE.CircleGeometry(0.177, 40);  // the glass round, inside the rim: its picture taken from the middle of the porthole's cell
  const [u0, v0, u1, v1] = lit.uv.porthole;
  const uv = glass.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  put(lit.into, glass, [x0 + 0.03, port[1], port[2]], [0, PI / 2, 0]);
  const scope = [-3.55, 0.94, aft + 0.25];
  cube(b.white, 0.2, 0.04, 0.26, scope[0], scope[1] + 0.02, scope[2]);
  rod(b.pipe, [scope[0], scope[1], scope[2] - 0.08], [scope[0], scope[1] + 0.36, scope[2] - 0.06], 0.025, 6);
  block(b.pipe, [scope[0], scope[1] + 0.3, scope[2] + 0.0], [[1, 0, 0], [0, Math.cos(0.5), Math.sin(0.5)], [0, -Math.sin(0.5), Math.cos(0.5)]], [0.03, 0.12, 0.03]);
  cube(b.tin, 0.12, 0.015, 0.12, scope[0], scope[1] + 0.14, scope[2] + 0.04);
  for (const [x, h] of [[-3.1, 0.18], [-2.95, 0.12], [-2.0, 0.22]]) {
    put(b.blue, turned(0.05, 0.05, h, 0.01, 20), [x, 0.94 + h / 2, aft + 0.22]);
    put(b.tin, turned(0.043, 0.043, 0.024, 0.006, 20), [x, 0.952 + h, aft + 0.22]);
  }
  cube(b.tin, 0.4, 0.02, 0.26, -1.6, 0.95, aft + 0.24);
  for (let k = 0; k < 4; k += 1) rod(b.brass, [-1.74 + k * 0.09, 0.97, aft + 0.17], [-1.72 + k * 0.09, 0.97, aft + 0.32], 0.006, 3);
  // Small instrument cart, folded drape, and a second run of cyan under the wall soffit.
  const [tx, tz] = [x0 + 0.36, fore - 0.265];
  for (const dx of [-0.13, 0.13]) for (const dz of [-0.21, 0.21]) {
    rod(b.tin, [tx + dx, 0.11, tz + dz], [tx + dx, 0.74, tz + dz], 0.014, 5);
    put(b.dark, turned(0.035, 0.035, 0.05, 0.012, 18), [tx + dx, 0.08, tz + dz], [0, 0, PI / 2]);
  }
  for (const y of [0.26, 0.74]) soft(b.tin, 0.34, 0.045, 0.49, tx, y, tz, 0.018);
  soft(b.sheet, 0.18, 0.05, 0.21, tx, 0.78, tz + 0.055, 0.02);
  cube(b.cyan, 0.028, 0.025, fore - aft - 0.24, x0 + 0.09, 2.49, (fore + aft) / 2);
  cube(b.medWall, 0.20, 0.21, fore - aft, x0 + 0.092, 2.61, (fore + aft) / 2);
  card(glow.into, [x0 + 0.006, 2.21, (fore + aft) / 2], [0, 0, -1], [0, 1, 0], fore - aft - 0.24, 0.55, glow.uv.wash);
  return fronts;
}

// A cabinet's glass doors, each a pane in a white frame: the one to the right fixed, the one to the
// left on the track in front of it, sliding over it to open. Each cabinet is a part worked.
function cabinetDoors(zone, s, fronts) {
  return fronts.map(({ x0, x1, y0, y1, zf, out }, i) => {
    const part = new THREE.Group();
    part.name = `serenity-cabinet-${i + 1}`;
    zone.add(part);
    const mx = (x0 + x1) / 2;
    const pane = (into, frame, a, b, z) => {
      quad(into, [[a, y0 + 0.03, z], [b, y0 + 0.03, z], [b, y1 - 0.03, z], [a, y1 - 0.03, z]], [0, 0, out]);
      for (const x of [a + 0.015, b - 0.015]) cube(frame, 0.03, y1 - y0, 0.02, x, (y0 + y1) / 2, z);
      for (const y of [y0 + 0.015, y1 - 0.015]) cube(frame, b - a, 0.03, 0.02, (a + b) / 2, y, z);
      cube(frame, 0.012, 0.12, 0.02, b - 0.06, (y0 + y1) / 2, z + out * 0.015);
    };
    const fixed = { glass: bin(), frame: bin() };
    pane(fixed.glass, fixed.frame, mx, x1, zf);
    mesh(part, fixed.glass, s.glass, '');
    mesh(part, fixed.frame, s.white, '');
    const slide = new THREE.Group();
    part.add(slide);
    const moving = { glass: bin(), frame: bin() };
    pane(moving.glass, moving.frame, x0, mx, zf + out * 0.025);
    mesh(slide, moving.glass, s.glass, '');
    mesh(slide, moving.frame, s.white, '');
    hitBox(part, '', x1 - x0, y1 - y0, 0.08, mx, (y0 + y1) / 2, zf + out * 0.03);
    return { slide, travel: mx - x0 - 0.04, open: 0 };
  });
}

// The jointed lamp on its track (frame 35): a carriage, a post down, an arm on a joint and two dome
// lamps on its end. Folded up under the ceiling; it swings down over the table while someone sits
// on it.
function lampArm(zone, s, own) {
  const pivot = new THREE.Group();
  pivot.position.set(BED.at[0], TRACK.y - 0.32, TRACK.z);
  zone.add(pivot);
  const fixed = { tin: bin(), white: bin() };
  cube(fixed.tin, 0.22, 0.08, 0.16, BED.at[0], TRACK.y - 0.06, TRACK.z);
  cube(fixed.tin, 0.20, 0.07, 0.11, BED.at[0], TRACK.y - 0.14, TRACK.z + 0.09);
  rod(fixed.tin, [BED.at[0], TRACK.y - 0.08, TRACK.z], [BED.at[0], TRACK.y - 0.32, TRACK.z], 0.035, 8);
  mesh(zone, fixed.tin, s.tin, 'serenity-lamp-post');
  const arm = { tin: bin(), white: bin(), glow: bin() };
  put(arm.tin, turned(0.06, 0.06, 0.14, 0.012, 24), [0, 0, 0], [0, 0, PI / 2]);
  for (const x of [-0.048, 0.048]) cube(arm.tin, 0.034, 0.051, 0.42, x, 0.013, 0.22);
  cube(arm.tin, 0.12, 0.09, 0.09, 0, 0.013, 0.43);
  rod(arm.tin, [0, 0, 0.44], [0, 0, 0.75], 0.03, 6);
  rod(arm.tin, [0, 0, 0.75], [0.25, -0.05, 0.95], 0.025, 6);
  rod(arm.tin, [0, 0, 0.75], [-0.22, -0.05, 0.9], 0.025, 6);
  for (const [x, z, r] of [[0.25, 0.95, 0.167], [-0.21, 0.9, 0.142]]) {
    put(arm.white, domed(r), [x, -0.08, z], [0, 0, 0], [1, 0.6, 1]);
    put(arm.glow, new THREE.CircleGeometry(r * 0.92, 28), [x, -0.082, z], [PI / 2, 0, 0]);
  }
  mesh(pivot, arm.tin, s.tin, 'serenity-lamp-arm');
  mesh(pivot, arm.white, s.white, 'serenity-lamp-domes');
  const lit = basic('#BFD8E6');
  mesh(pivot, arm.glow, lit, 'serenity-lamp-faces');
  own.arm = { pivot, lit };
  pose(own.arm, 0);
}
const FOLDED = 0.27;                                            // at rest, hung down over the chair, its domes at head height
const REACHED = 0.66;                                           // swung lower, its lamps a metre over the pad
function pose(arm, down) {
  arm.pivot.rotation.x = FOLDED + (REACHED - FOLDED) * ease(clamp(down, 0, 1));
}

// The oval leaf retracts beside the opening as the owner approaches either side.
function glassDoor(zone, s) {
  const door = new THREE.Group();
  door.position.x = PANE + 0.12;
  zone.add(door);
  const z = (GAP[0] + GAP[1]) / 2;
  const shape = pressureOutline({ ...MED_OVAL, wide: 1.10, high: 2.15 });
  const rim = bin();
  const body = bin();
  const glass = bin();
  const glazing = [[z - 0.42, 1.15], [z + 0.42, 1.15], [z + 0.42, 1.76], [z - 0.42, 1.76]];
  for (const side of [-1, 1]) alongX(body, shape.map(([u, v]) => [z + u, v + 0.012]), side * 0.007, side, [glazing]);
  alongX(glass, glazing, 0, 1);
  oval(rim, [0, 0.012, z], PI / 2, { ...MED_OVAL, wide: 1.10, high: 2.15, rim: 0.018, deep: 0.047 });
  for (const side of [-1, 1]) rod(rim, [side * 0.068, 0.82, z + 0.41], [side * 0.068, 1.08, z + 0.41], 0.024, 6);
  mesh(door, body, s.medDoor, 'serenity-infirmary-door-leaf');
  mesh(door, rim, s.medRim, 'serenity-infirmary-door-rim');
  mesh(door, glass, s.observation, 'serenity-infirmary-door-glass');
  return door;
}

///////////////
// The lower deck: the passenger dorms
///////////////

// Warm light shows through the small upper panes and the dark lower screen of each slid-back leaf.
function dormLeaf(b, panes, lit, x, z, side, trim) {
  const right = [0, 0, side];
  card(panes.into, [x - side * 0.017, 1.56, z], right, [0, 1, 0], trim - 0.05, 0.83, panes.uv.panes);
  card(lit.into, [x - side * 0.017, 0.67, z], right, [0, 1, 0], trim - 0.05, 0.88, lit.uv.lattice);
  for (const dz of [-trim / 2, trim / 2]) cube(b.wood, 0.06, 2.03, 0.038, x, 1.015, z + dz);
  for (const y of [0.23, 1.13, 1.99]) cube(b.wood, 0.06, 0.038, trim, x, y, z);
  cube(b.brass, 0.055, 0.14, 0.035, x - side * 0.018, 1.04, z - trim * 0.27);
}

const addedBerths = ADDITIONS.infirmary.areas.filter(({ id }) => id.startsWith('passenger-'));
const dormFrames = ADDITIONS.infirmary.doorways.filter(({ id }) => id.startsWith('door-passenger-'));
const dormEdges = [-0.85, 1.54];
const dormRoof = 2.58;
const berthOpening = 0.57;

function bunkPair(b, x, z, side, length) {
  for (const y of [0.34, 1.34]) {
    cube(b.wood, 0.70, 0.12, length, x, y, z);
    cube(b.mattress, 0.63, 0.14, length - 0.07, x, y + 0.12, z);
    cube(b.blanket, 0.64, 0.025, length * 0.62, x, y + 0.198, z - length * 0.14);
    cushion(b.linen, [x, y + 0.225, z + length * 0.32], [0.54, 0.09, 0.3], 0.044, 0, 5);
    cube(b.lampGlow, 0.035, 0.045, 0.29, x + side * 0.34, y + 0.5, z + length * 0.29);
  }
  const railX = x - side * 0.325;
  for (const dz of [-0.69, -0.42]) cube(b.tin, 0.026, 1.29, 0.032, railX, 0.68, z + dz);
  for (const y of [0.22, 0.49, 0.76, 1.03, 1.30]) cube(b.tin, 0.032, 0.026, 0.27, railX, y, z - 0.555);
}

// Each room has its own opening. The sill and the frame straddle the plan's zone boundary.
function dormRun(b, panes, lit, fore, aft, frames, first = false) {
  const [left, right] = dormEdges;
  plate(b.deck, box2(left, right, fore, aft), BAY);
  plate(b.commonPanel, box2(left, right, fore, aft), dormRoof, -1);
  for (const side of [-1, 1]) {
    const x = side < 0 ? left : right;
    const doors = frames.filter(({ at }) => Math.sign(at[0]) === side).map(({ at }) => at[2]);
    if (first && side < 0) doors.push(-13.8);
    const outline = [[fore, BAY]];
    const pockets = [];
    for (const z of doors) {
      const wide = first && side < 0 ? 0.86 : berthOpening * 2;
      outline.push([z + wide / 2, BAY], [z + wide / 2, 2.05], [z - wide / 2, 2.05], [z - wide / 2, BAY]);
      cube(b.commonTrim, 0.037, 0.085, wide + 0.04, x + side * 0.10, 2.071, z);
      for (const end of [-1, 1]) {
        acrossZ(b.commonPanel, box2(x, x + side * 0.12, BAY, 2.05), z + end * wide / 2, -end);
      }
      const leafZ = z + (first ? 0.83 : -0.72);
      const half = first ? 0.23 : 0.115;
      pockets.push(box2(leafZ - half, leafZ + half, 0.23, 2.02));
      dormLeaf(b, panes, lit, x + side * 0.035, leafZ, side, 2 * half + 0.045);
      for (const z0 of [leafZ - half, leafZ + half]) {
        acrossZ(b.commonTrim, box2(x, x + side * 0.095, 0.23, 2.02), z0, Math.sign(leafZ - z0));
      }
      // Amber handles and the short inset track mark the opening without narrowing the aisle.
      card(panes.into, [x - side * 0.003, 2.20, z - 0.21], [0, 0, side], [0, 1, 0], 0.26, 0.044, panes.uv.panes);
    }
    outline.push([aft, BAY], [aft, dormRoof], [fore, dormRoof]);
    alongX(b.commonPanel, outline, x, -side, pockets);
  }
  for (const z of span(fore - 0.6, aft + 0.55, first ? 1 : 4)) {
    cube(b.commonTrim, right - left, 0.075, 0.12, (left + right) / 2, dormRoof - 0.035, z);
    cube(b.lampGlow, 0.42, 0.018, 0.07, 0.37, dormRoof - 0.08, z);
  }
}

function dorms(b, panes, lit) {
  dormRun(b, panes, lit, DH.fore, -14.70, dormFrames.slice(0, 1), true);
  // The existing starboard room retains its table, open leaf and two stacked berths.
  const [x0, x1] = [ROOM.x0, dormEdges[0]];
  const z = -13.8;
  plate(b.deck, box2(x0, x1, ROOM.fore, ROOM.aft), BAY);
  plate(b.tan, box2(x0, x1, ROOM.fore, ROOM.aft), dormRoof, -1);
  alongX(b.tan, box2(ROOM.fore, ROOM.aft, BAY, dormRoof), x0, 1);
  for (const [a, normal] of [[ROOM.fore, -1], [ROOM.aft, 1]]) {
    acrossZ(b.tan, box2(x0, x1, BAY, dormRoof), a, normal);
    alongX(b.tan, box2(a, z + 0.43 * -normal, BAY, dormRoof), x1 - 0.002, -1);
  }
  alongX(b.tan, box2(z + 0.43, z - 0.43, 2.05, dormRoof), x1 - 0.002, -1);
  bunkPair(b, x0 + 0.48, z, -1, 1.78);
  cube(b.wood, 0.38, 0.075, 0.33, -1.65, 0.65, -13.08);
  cube(b.tin, 0.04, 0.65, 0.035, -1.75, 0.325, -13.08);
  cube(b.offWhite, 0.23, 0.021, 0.23, -1.65, 0.70, -13.08);
  card(panes.into, [x0 + 0.012, 2.12, z], [0, 0, -1], [0, 1, 0], 1.31, 0.3, panes.uv.panes);
}

function passengerCorridor(b, panes, lit) {
  const [fore, aft] = [-14.70, -21.58];
  dormRun(b, panes, lit, fore, aft, dormFrames.slice(1));
  acrossZ(b.commonPanel, box2(...dormEdges, BAY, dormRoof), aft, 1);
  cube(b.wood, 1.26, 0.035, 0.16, 0.35, 0.023, aft + 0.055);
  card(panes.into, [0.35, 1.32, aft + 0.006], [1, 0, 0], [0, 1, 0], 1.16, 1.68, panes.uv.blind);
}

function passengerRoom(b, panes, area) {
  const [px, , z] = area.spawn.at;
  const side = Math.sign(px);
  const x0 = side < 0 ? dormEdges[0] : dormEdges[1];
  const end = side < 0 ? -2.80 : 3.50;
  const [fore, aft] = [z + 0.851, z - 0.851];
  plate(b.deck, box2(x0, end, fore, aft), BAY);
  plate(b.commonPanel, box2(x0, end, fore, aft), dormRoof, -1);
  for (const [a, facing] of [[fore, -1], [aft, 1]]) acrossZ(b.commonPanel, box2(x0, end, BAY, dormRoof), a, facing);
  alongX(b.commonPanel, box2(fore, aft, BAY, dormRoof), end, -side);
  for (const sideZ of [-1, 1]) {
    const jamb = z + sideZ * berthOpening;
    const near = x0 + side * 0.018;
    const far = x0 + side * 0.13;
    for (const normal of [-1, 1]) {
      acrossZ(b.commonTrim, box2(near, far, 0.02, 1.58), jamb, normal);
      acrossZ(b.commonTrim, box2(x0 - side * 0.22, far, 0.02, 0.132), jamb, normal);
    }
    cube(b.commonTrim, 0.18, 0.16, 0.105, x0 + side * 0.09, 0.08, z + sideZ * 0.51);
  }
  for (const [a, inner] of [[fore, z + berthOpening], [aft, z - berthOpening]]) {
    alongX(b.commonPanel, box2(a, inner, BAY, dormRoof), x0 + side * 0.002, side);
  }
  alongX(b.commonPanel, box2(z - berthOpening, z + berthOpening, 2.05, dormRoof), x0 + side * 0.002, side);
  const x = end - side * 0.53;
  bunkPair(b, x, z, side, 1.63);
  card(panes.into, [end - side * 0.007, 2.15, z], [0, 0, side], [0, 1, 0], 1.19, 0.33, panes.uv.panes);
  cube(b.commonTrim, 0.08, 0.04, 1.24, end - side * 0.03, 1.967, z);
  cube(b.warmPanel, 0.43, 0.016, 0.12, x - side * 0.33, dormRoof - 0.015, z);
  cube(b.commonTrim, 0.13, 0.55, 0.67, end - side * 0.064, 0.56, z);
}

///////////////
// The aft hall
///////////////

// Grates sit over a recessed backing, with a blue return just inside each deck edge.
function passageDeck(b, x0, x1, fore, aft, y) {
  const run = box2(x0, x1, fore, aft);
  plate(b.aftFloor, run, y - 0.035);
  plate(b.grating, run, y);
  for (const x of [x0 + 0.045, x1 - 0.045]) {
    cube(b.blueLine, 0.038, 0.008, fore - aft, x, y - 0.002, (fore + aft) / 2);
    cube(b.aftSteel, 0.06, 0.025, fore - aft, x + Math.sign(x - (x0 + x1) / 2) * 0.04, y - 0.014, (fore + aft) / 2);
  }
}

function wallDoor(b, wall, start, end, low, high, x, facing, [options, z]) {
  const cut = pressureOutline(options).map(([u, v]) => [z + u, low + v]);
  alongX(b[wall], box2(start, end, low - 0.08, high), x, facing, [cut]);
  oval(b.aftRim, [x, low, z], PI / 2, options);
}

function tubeLamp(b, x, y, z, side) {
  cube(b.aftRim, 0.07, 0.98, 0.084, x, y, z);
  rod(b.tube, [x + side * 0.04, y - 0.40, z], [x + side * 0.04, y + 0.40, z], 0.021, 6);
  for (const h of [-0.45, 0.45]) cube(b.aftSteel, 0.085, 0.12, 0.1, x + side * 0.02, y + h, z);
}

function passageBay(b, lit, x, y, z, side, length) {
  cube(b.aftFloor, 0.045, 0.55, length, x, y + 1.67, z);
  cube(b.mesh, 0.012, 0.52, length - 0.04, x + side * 0.025, y + 1.67, z);
  cube(b.aftSteel, 0.12, 0.26, length, x + side * 0.055, y + 1.2, z);
  for (const dz of [-length / 6, length / 6]) cube(b.aftRim, 0.016, 0.26, 0.016, x + side * 0.12, y + 1.2, z + dz);
  cube(b.aftPanels, 0.13, 0.46, length, x + side * 0.045, y + 0.78, z - 0.01);
  quad(b.aftSteel, [[x + side * 0.12, y, z - length / 2], [x + side * 0.12, y, z + length / 2], [x, y + 0.50, z + length / 2], [x, y + 0.50, z - length / 2]], [side, 0, 0]);
  card(lit.into, [x + side * 0.115, y + 0.81, z], [0, 0, -side], [0, 1, 0], 0.21, 0.21, lit.uv.fuse);
}

// `end`: where a rib stops against a wall short of its port leg.
function passageRib(b, center, y, z, half, end = null) {
  const edges = [
    [center - half, y + 1.95, z], [center - half + 0.27, y + 2.30, z],
    ...(end === null ? [[center + half - 0.27, y + 2.30, z], [center + half, y + 1.95, z]] : [[end, y + 2.30, z]]),
  ];
  // One pressed frame, its corners turned on a curve and its long edges rolled over.
  const run = bend(edges, 0.16, 6);
  const across = run.map((p, i) => {
    const [from, to] = [run[Math.max(0, i - 1)], run[Math.min(run.length - 1, i + 1)]];
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [-(to[1] - from[1]) / len, (to[0] - from[0]) / len];
  });
  const profile = [];
  for (const [su, sv, turn] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 3; k += 1) {
    const f = ((turn + k / 3) * PI) / 2;
    profile.push({ at: [su * 0.042 + 0.018 * Math.cos(f), sv * 0.052 + 0.018 * Math.sin(f)], n: [Math.cos(f), Math.sin(f)] });
  }
  const point = (i, [u, v]) => [run[i][0] + across[i][0] * u, run[i][1] + across[i][1] * u, z + v];
  const facing = (i, [u, v]) => [across[i][0] * u, across[i][1] * u, v];
  for (let i = 1; i < run.length; i += 1) profile.forEach((p, k) => {
    const q = profile[(k + 1) % profile.length];
    const mid = facing(i, [p.n[0] + q.n[0], p.n[1] + q.n[1]]);
    quad(b.aftSteel, [point(i - 1, p.at), point(i, p.at), point(i, q.at), point(i - 1, q.at)], mid, undefined, [facing(i - 1, p.n), facing(i, p.n), facing(i, q.n), facing(i - 1, q.n)]);
  });
  for (const [i, way] of [[0, 1], [run.length - 1, -1]]) {
    const out = [across[i][1] * -way, across[i][0] * way, 0];
    for (let k = 1; k < profile.length - 1; k += 1) quad(b.aftSteel, [point(i, profile[0].at), point(i, profile[k].at), point(i, profile[k + 1].at), point(i, profile[0].at)], out);
  }
}

// The level run from the galley carries on into a screened descent that turns at the bottom.
function upperHall(b, lit) {
  const { x: [left, right], center, fore, landing, foot, stairFoot, sill, side, turn, turnFore } = AFT_PASSAGE;
  const [x0, x1] = [left - 0.02, right + 0.02];
  const y = GALLEY;
  const roof = y + 2.43;
  const end = foot - 0.13;
  passageDeck(b, x0, x1, sill.aft, landing, y);
  passageDeck(b, center - sill.half, center + sill.half, fore, sill.aft, y + sill.rise);
  acrossZ(b.aftSteel, box2(center - sill.half, center + sill.half, y, y + sill.rise), sill.aft, -1);
  stair(b, [center, UP, stairFoot], [center, y, landing], 1.13, { rails: [false, false] });
  plate(b.aftFloor, box2(x0, x1, stairFoot + 0.110, end), UP);
  plate(b.aftFloor, box2(center - 0.52, left - 0.33, turnFore, foot), UP - 0.002);
  wallDoor(b, 'aftPanels', fore, landing, y, roof, x0, 1, [{ wide: 1.04, high: 2.05, rim: 0.095, deep: 0.066, foot: 9, steps: 16 }, side[2]]);
  alongX(b.aftPanels, box2(fore, landing, UP - 0.09, y - 0.08), x0, -1);
  alongX(b.aftPanels, box2(fore, landing, y - 0.08, roof), x1, -1);
  const bottom = { wide: 0.83, high: 2.10, rim: 0.05, deep: 0.10, steps: 16 };
  const aperture = pressureOutline(bottom).map(([u, v]) => [turn + u, UP + v]);
  const turnWall = left + 0.03;
  const sideWall = [[landing, UP - 0.08], [end, UP - 0.08], [end, UP + 2.43], [landing, roof]];
  for (const normal of [-1, 1]) {
    alongX(b.aftPanels, sideWall, turnWall + normal * 0.024, normal, [aperture]);
  }
  alongX(b.aftPanels, [[landing, UP - 0.08], [end, UP - 0.08], [end, UP + 2.43], [landing, roof]], x1, -1);
  oval(b.aftRim, [turnWall, UP, turn], PI / 2, bottom);
  acrossZ(b.aftSteel, box2(turnWall, left - 0.18, UP + 0.002, UP + 0.26), turn + 0.30, -1);
  const topAt = (z) => y + 2.43 - (y - UP) * clamp((landing - z) / (landing - foot), 0, 1);
  for (const [a, d] of [[fore, landing], [landing, foot], [foot, end]]) {
    quad(b.aftPanels, [[x0, topAt(a), a], [x1, topAt(a), a], [x1, topAt(d), d], [x0, topAt(d), d]], [0, -1, 0]);
  }
  acrossZ(b.aftPanels, box2(x0, x1, UP - 0.08, UP + 2.43), end, 1);
  for (const z of [fore - 0.26, -9.78, -10.55, landing - 0.91, foot + 0.33]) passageRib(b, center, topAt(z) - 2.43, z, 0.69);
  passageBay(b, lit, x1 - 0.003, y, -9.73, -1, 0.63);
  tubeLamp(b, x1 - 0.043, y + 1.18, -9.31, -1);
  tubeLamp(b, x0 + 0.043, y + 1.18, -10.76, 1);
  cube(b.coolLens, 0.64, 0.024, 0.27, center, roof - 0.021, -9.54);
  for (const [x, r] of [[x1 - 0.22, 0.126], [x1 - 0.40, 0.055]]) {
    const run = [fore + 0.015, landing + 0.17, landing - 0.08, foot + 0.3];
    pipe(b.aftDuct, bend(run.map((z) => [x, topAt(z) - 0.26, z]), 0.06), r, 20);
    for (let z = fore - 0.12; z > landing + 0.18; z -= 0.23) {
      band(b.aftSteel, [x, roof - 0.26], r + 0.012, z - 0.018, z + 0.018, 20);
      for (const end of [-1, 1]) ring(b.aftSteel, [x, roof - 0.26], r - 0.01, r + 0.012, z + end * 0.018, 20, end);
    }
  }
  cube(b.blueLine, 0.05, 0.72, 0.035, center, UP + 1.43, end + 0.04);
}

function sideRecess(b, lit) {
  const [x, y, z] = AFT_PASSAGE.side;
  const [edge, fore, aft] = [AFT_PASSAGE.serviceWall, -9.23, -10.85];
  const rim = x - 0.02;
  plate(b.aftFloor, box2(edge, rim, fore, aft), y);
  plate(b.aftPanels, box2(edge, rim, fore, aft), y + 2.28, -1);
  alongX(b.aftPanels, box2(fore, aft, y, y + 2.28), edge, 1);
  for (const [p, facing] of [[fore, -1], [aft, 1]]) acrossZ(b.aftPanels, box2(edge, rim, y, y + 2.28), p, facing);
  for (const e of [0.67, 1.25, 1.82]) cube(b.aftSteel, 0.055, 0.22, 1.2, edge + 0.025, y + e, z);
  const chair = AFT_PASSAGE.serviceChair;
  cube(b.aftRim, 0.30, 0.08, 0.35, chair[0], y + 0.46, chair[1]);
  cushion(b.chair, [chair[0] - 0.16, y + 0.76, chair[1]], [0.11, 0.49, 0.38], 0.045);
  for (const dz of [-0.15, 0.15]) pipe(b.tin, bend([[chair[0] + 0.11, y + 0.04, chair[1] + dz], [chair[0] - 0.10, y + 0.04, chair[1] + dz], [chair[0] - 0.10, y + 0.46, chair[1] + dz]], 0.06), 0.016, 10);
  card(lit.into, [edge + 0.066, y + 1.5, z + 0.32], [0, 0, -1], [0, 1, 0], 0.25, 0.28, lit.uv.fuse);
  cube(b.coolLens, 0.6, 0.025, 0.17, x - 0.55, y + 2.263, z);
  for (const sign of [-1, 1]) {
    const jamb = z + sign * 0.374;
    const end = z + sign * 0.84;
    alongX(b.aftPanels, box2(jamb, end, y + 0.06, y + 1.6), x - 0.124, -1);
    alongX(b.aftPanels, box2(jamb, end, y + 0.06, y + 1.6), x - 0.127, 1);
  }
  acrossZ(b.aftSteel, box2(x - 0.025, x + 0.16, y + 0.015, y + 0.33), z - 0.53, 1);
}

// The mid-deck approach from the cargo catwalk has the lower stair well off to port.
function aftHall(b, lit) {
  const [fore, aft, y] = [AH.fore, AH.aft, UP];
  const { star, port } = HALL;
  const roof = y + 2.43;
  const well = box2(P.x[0] + 0.14, P.x[1] - 0.14, WELL.fore, P.head + 0.15);
  const [passageLeft, passageRight] = AFT_PASSAGE.x;
  const upperWell = box2(passageLeft - 0.012, passageRight + 0.045, AFT_PASSAGE.landing + 0.08, AFT_PASSAGE.foot);
  const left = star + 0.09;
  plate(b.aftFloor, box2(left, -0.53, fore, aft), y);
  plate(b.aftFloor, box2(0.53, port, fore, aft), y, 1, [well, box2(0.66, passageRight + 0.01, AFT_PASSAGE.landing, AFT_PASSAGE.foot)]);
  passageDeck(b, -0.53, 0.53, fore, E.fore, y);
  plate(b.aftPanels, box2(star, port, fore, aft), roof, -1, [well, upperWell]);
  alongX(b.aftPanels, box2(fore, aft, y, roof), star, 1);
  alongX(b.aftPanels, box2(fore, aft, y, roof), port, -1);
  const screen = AFT_SCREEN;
  cube(b.aftPanels, 0.09, roof - y, screen.fore - screen.aft, screen.x, (roof + y) / 2, (screen.fore + screen.aft) / 2);
  for (const z of [screen.fore, screen.aft]) {
    cube(b.aftSteel, 0.1, roof - y, 0.09, screen.x, (roof + y) / 2, z);
  }
  cube(b.aftSteel, 0.12, 0.18, screen.fore - screen.aft, screen.x, y + 0.09, (screen.fore + screen.aft) / 2);
  cube(b.aftPanels, 0.035, 0.70, 0.46, screen.returnX, y + 0.35, screen.returnZ + 0.02);
  cube(b.aftSteel, screen.x - screen.returnX, 0.70, 0.035, (screen.x + screen.returnX) / 2, y + 0.35, screen.returnZ);
  cube(b.aftPanels, 0.64, 0.29, 0.24, 2.66, roof - 0.145, screen.aft - 0.34);
  acrossZ(b.aftPanels, box2(left, port, y - 0.055, roof), fore, -1, [hole(OVALS.bayAft)]);
  acrossZ(b.aftPanels, box2(star, port, y - 0.055, roof), aft, 1, [hole(OVALS.engine)]);
  acrossZ(b.aftPanels, box2(-1.23, -0.69, y - 0.055, roof), aft - 0.12, 1);
  oval(b.aftRim, OVALS.engine.at, 0, OVALS.engine);
  // The steel lip starts 1 cm back from the rim's opening all round: in one plane with it the two flickered.
  const [ex, ey, ez] = OVALS.engine.at;
  oval(b.aftSteel, [ex, ey - 0.01, ez], 0, { ...OVALS.engine, wide: OVALS.engine.wide + 0.02, high: OVALS.engine.high + 0.02, rim: 0.051, deep: OVALS.engine.deep + 0.016 });
  for (let z = fore - 0.42; z > aft + 0.26; z -= 0.92) {
    // Alongside the upper passage's stair the hall's ceiling, its ribs and lamps end at its wall.
    const stops = (at) => at < AFT_PASSAGE.landing && at > AFT_PASSAGE.foot - 0.2;
    passageRib(b, 0.35, y, z, 1.35, stops(z) ? passageLeft - 0.02 : null);
    const [x0, x1] = [-0.13, stops(z - 0.23) ? passageLeft - 0.02 : 0.69];
    cube(b.coolLens, x1 - x0, 0.026, 0.22, (x0 + x1) / 2, roof - 0.025, z - 0.23);
  }
  for (const z of [-10.45, -11.63, -12.81]) passageBay(b, lit, port - 0.05, y, z, -1, 0.95);
  for (const z of [-9.85, -10.95, -12.06]) passageBay(b, lit, left - 0.146, y, z, 1, 0.64);
  for (const [x, z, side] of [[-0.96, -10.55, 1], [1.02, aft + 0.07, -1]]) tubeLamp(b, x, y + 1.42, z, side);
  put(b.coolLens, new THREE.CircleGeometry(0.12, 28), [0.80, roof - 0.031, -10.0], [PI / 2, 0, 0]);
  // The upper passage's foot from the hall's side: its end wall and its port wall, which face inward.
  const foot = AFT_PASSAGE.foot - 0.135;
  const side = passageRight + 0.025;
  acrossZ(b.aftPanels, box2(passageLeft + 0.006, side, y, roof), foot, -1);
  alongX(b.aftPanels, box2(AFT_PASSAGE.landing, foot, y, roof), side, 1);
  cube(b.aftSteel, side - passageLeft - 0.12, 0.14, 0.02, (side + passageLeft + 0.12) / 2, y + 0.07, foot - 0.01);
  // Kept over the well so the pipes frame the approach without crossing either stair.
  const pipeWall = passageLeft + 0.03;
  alongX(b.aftPanels, box2(fore - 0.26, AFT_PASSAGE.landing, y - 0.02, roof), pipeWall, -1);
  for (const [h, r, name] of [[2.03, 0.083, 'aftDuct'], [1.68, 0.049, 'aftSteel'], [1.18, 0.066, 'pipe']]) {
    const x = passageLeft - 0.08;                     // clear of the passage's wall, on the hall's side of it, and of the turn's door
    rod(b[name], [x, y + h, -9.77], [x, y + h, AFT_PASSAGE.turn + 0.52], r, 20);
    put(b[name], new THREE.CircleGeometry(r, 20), [x, y + h, -9.768]);
    for (const z of [-9.94, -11.32, AFT_PASSAGE.turn + 0.64]) {
      band(b.aftRim, [x, y + h], r + 0.015, z - 0.038, z + 0.038, 20);
      for (const end of [-1, 1]) ring(b.aftRim, [x, y + h], r - 0.01, r + 0.015, z + end * 0.038, 20, end);
    }
  }
  cableRail(b.rail, [[port - 0.03, WELL.fore - 0.03], [WELL.x - 0.085, WELL.fore - 0.03], [WELL.x - 0.085, WELL.back + 0.24]], y, { every: 1.3, strands: 2 });
  for (const side of [-1, 1]) {
    const x = side * 0.615;
    cube(b.aftSteel, 0.16, 0.15, 0.66, x, y + 0.075, (AH.aft + E.fore) / 2);
    cube(b.aftRim, 0.14, 0.23, 0.32, side * 0.52, y + 0.115, AH.fore - 0.255);
    cube(b.aftRim, 0.12, 0.20, 0.39, side * 0.52, y + 0.100, E.fore - 0.035);
  }
  cube(b.aftRim, 0.21, 0.22, 0.30, -0.51, y + 0.11, aft + 0.14);
  card(lit.into, [0, y + 2.33, aft + 0.005], [1, 0, 0], [0, 1, 0], 0.63, 0.14, lit.uv.engine);
}

///////////////
// The engine room
///////////////

// The engine room's shell: the iron round it all and the arched ribs; the bulkheads fore, with the
// oval door, and aft; the floor, solid plate either side of a grating over the trough down the
// middle, the trough glowing under the core.
function engineShell(b) {
  lining(b.iron, E.fore, E.aft, { low: UP - 0.35, step: 0.61, count: 36 });
  for (const z of RIBS) rib(b.ironRib, z, { deep: 0.20, wide: 0.24, low: UP - 0.16, count: 34 });
  acrossZ(b.iron, bulkhead(E.fore, UP - 0.35), E.fore, -1, [hole(OVALS.engine)]);
  acrossZ(b.iron, bulkhead(E.aft, UP - 0.35), E.aft, 1);
  const edge = (s, z0, z1) => span(z0, z1, 8).map((z) => [s * (wall(z, UP) - 0.02), z]);
  const t = TROUGH.half;
  plate(b.deck, [...edge(-1, E.fore, E.aft), [-t, E.aft], [-t, E.fore]], UP);
  plate(b.deck, [[t, E.fore], [t, E.aft], ...edge(1, E.aft, E.fore)], UP);
  plate(b.grating, box2(-t, t, E.fore, E.aft), UP);
  plate(b.dark, [[-t, E.fore], [t, E.fore], [t, TROUGH.glow[0]], [-t, TROUGH.glow[0]]], TROUGH.low);
  plate(b.dark, [[-t, TROUGH.glow[1]], [t, TROUGH.glow[1]], [t, E.aft], [-t, E.aft]], TROUGH.low);
  for (const s of [-1, 1]) quad(b.dark, [[s * t, TROUGH.low, E.fore], [s * t, TROUGH.low, E.aft], [s * t, UP, E.aft], [s * t, UP, E.fore]], [-s, 0, 0]);
  for (const side of [-1, 1]) {
    cube(b.ironRib, 0.095, 0.055, E.fore - E.aft - 0.12, side * t, UP - 0.012, (E.fore + E.aft) / 2);
    rod(b.copper, [side * 0.37, TROUGH.low + 0.11, E.fore - 0.25],
      [side * 0.37, TROUGH.low + 0.11, E.aft + 0.25], 0.05, 6);
  }
  for (const z of [-15.6, -16.9, -18.2, -18.73]) cube(b.ironRib, 2 * t, 0.065, 0.10, 0, UP - 0.033, z);
}

// The disc on the aft wall (frame 38): a thick ring, the recessed face within it, spokes across the
// face to a hub, bolts round the ring.
function disc(b) {
  const [cx, cy, z] = DISC.at;
  const [hub, face, outer] = DISC.r;
  const lip = z + 0.57;
  ring(b.ironRib, [cx, cy], face, outer, lip, 72);
  ring(b.aftSteel, [cx, cy], outer - 0.15, outer - 0.09, lip + 0.014, 72);
  band(b.ironRib, [cx, cy], outer, z + 0.02, lip, 72, 1);
  band(b.dark, [cx, cy], face, z + 0.05, lip, 72, -1);
  ring(b.dark, [cx, cy], hub, face, z + 0.05, 72);
  for (let k = 0; k < 8; k += 1) {
    const a = (k * TAU) / 8 + PI / 8;
    block(b.dark, [cx + Math.cos(a) * (face + hub) / 2, cy + Math.sin(a) * (face + hub) / 2, z + 0.08], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(face - hub) / 2, 0.06, 0.04]);
  }
  put(b.brass, new THREE.CylinderGeometry(hub, hub + 0.05, 0.2, 40, 1, true), [cx, cy, z + 0.1], [PI / 2, 0, 0]);
  put(b.dark, new THREE.CircleGeometry(hub, 40), [cx, cy, z + 0.2]);
  for (let k = 0; k < 12; k += 1) {
    const a = (k * TAU) / 12;
    cube(b.rotorEdge, 0.081, 0.077, 0.047, cx + Math.cos(a) * (face + outer) / 2, cy + Math.sin(a) * (face + outer) / 2, lip + 0.019);
  }
}

// The mesh panels between the ribs, lit from behind, high on both sides; their frames.
function meshPanels(b, glow) {
  for (const [low, high] of [[UP + 0.22, UP + 0.97], [UP + 2.52, UP + 3.48]]) for (let i = 0; i < RIBS.length - 1; i += 1) {
    const [za, zb] = [RIBS[i] - 0.17, RIBS[i + 1] + 0.17];
    for (const s of [-1, 1]) {
      const pick = (z) => [low, (low + high) / 2, high].map((y) => [s * (wall(z, y) - 0.17), y]);
      const [pa, pb] = [pick(za), pick(zb)];
      const n = Math.min(pa.length, pb.length);
      if (n < 2) continue;
      const [u0, v0, u1, v1] = glow.uv.mesh;
      for (let k = 0; k < n - 1; k += 1) {
        const [f0, f1] = [k / (n - 1), (k + 1) / (n - 1)];
        const corners = [[...pa[k], za], [...pb[k], zb], [...pb[k + 1], zb], [...pa[k + 1], za]];
        const mid = [(pa[k][0] + pb[k + 1][0]) / 2, (pa[k][1] + pb[k + 1][1]) / 2];
        quad(glow.into, corners, [-mid[0], 5.35 - mid[1], 0], [[u0, v0 + (v1 - v0) * f0], [u1, v0 + (v1 - v0) * f0], [u1, v0 + (v1 - v0) * f1], [u0, v0 + (v1 - v0) * f1]]);
      }
      for (const p of [pa[0], pa[n - 1]]) {
        const q = p === pa[0] ? pb[0] : pb[n - 1];
        rod(b.ironRib, [p[0], p[1], za], [q[0], q[1], zb], 0.05, 4);
      }
    }
  }
}

// The glass lamps hung from the vault (frame 38): a cap, a cage round a glass globe, a bulb in it,
// and the rod or bracket it hangs on.
function globes(b) {
  const at = [[0, 7.79, -17.86], [1.49, 7.38, -18.11], [-1.49, 7.38, -18.11]];
  for (const [x, y, z] of at) {
    put(b.globe, new THREE.SphereGeometry(0.24, 24, 16), [x, y, z], [0, 0, 0], [1, 1.25, 1]);
    put(b.bulb, new THREE.SphereGeometry(0.055, 14, 10), [x, y, z], [0, 0, 0], [1, 1.5, 1]);
    put(b.dark, turned(0.1, 0.2, 0.14, 0.02, 24), [x, y + 0.33, z]);
    for (let k = 0; k < 4; k += 1) {
      const a = (k * TAU) / 4 + 0.4;
      pipe(b.cage, bend([[x + Math.cos(a) * 0.18, y + 0.28, z + Math.sin(a) * 0.18], [x + Math.cos(a) * 0.28, y - 0.03, z + Math.sin(a) * 0.28], [x, y - 0.33, z]], 0.28, 6), 0.008, 6);
    }
    const top = [x, y + 0.4, z];
    if (Math.abs(x) < 0.5) rod(b.cage, top, [x, 9.3, z], 0.015, 4);
    else pipe(b.ironRib, [top, [x, y + 0.8, z], [Math.sign(x) * (wall(z, y + 0.8) - 0.3), y + 0.8, z]], 0.04, 5);
  }
}

// Pipes along both walls, cables slung across the vault, boxes of gear on the walls with their lamps,
// a valve wheel by the door.
function fittings(b) {
  for (const s of [-1, 1]) {
    const run = span(E.fore - 0.1, E.aft + 0.2, 6);
    pipe(b.copper, run.map((z) => [s * (wall(z, 6.95) - 0.34), 6.95, z]), 0.075, 6);
    pipe(b.pipe, run.map((z) => [s * (wall(z, 5.0) - 0.35), 5.0, z]), 0.06, 6);
  }
  for (const [z, sag] of [[-16.3, 0.5], [-17.2, 0.35], [-18.9, 0.6]]) {
    const ends = [-2.8, 2.8];
    pipe(b.cable, span(0, 1, 16).map((f) => [ends[0] + (ends[1] - ends[0]) * f, 8.4 - sag * Math.sin(PI * f), z + 0.2 * (f - 0.5)]), 0.016, 4);
  }
  for (const [s, z, y] of [[-1, -15.4, 5.55], [1, -19.0, 5.75], [-1, -19.0, 6.0]]) {
    const x = s * (wall(z, y) - 0.42);
    soft(b.panel, 0.3, 0.42, 0.5, x, y, z, 0.035);
    for (let k = 0; k < 3; k += 1) put(b.lampAmber, turned(0.024, 0.028, 0.022, 0.008, 18), [x - s * 0.156, y + 0.12, z - 0.15 + k * 0.15], [0, 0, (s * PI) / 2]);
    cube(b.dark, 0.012, 0.16, 0.36, x - s * 0.156, y - 0.06, z);
  }
  put(b.brass, new THREE.TorusGeometry(0.16, 0.02, 10, 36), [-1.4, UP + 1.4, E.fore - 0.12]);
  rod(b.brass, [-1.56, UP + 1.4, E.fore - 0.12], [-1.24, UP + 1.4, E.fore - 0.12], 0.012, 4);
  pipe(b.copper, bend([[-1.4, UP, E.fore - 0.12], [-1.4, UP + 2.6, E.fore - 0.12], [-0.9, UP + 3.0, E.fore - 0.12]], 0.2), 0.05, 14);
}

// The core (frame 39): a dark iron wheel with a thick tyre, six broad spokes and a hub, turning about
// the ship's long axis on its shaft; a rust-red face to its tyre and brass bolts, so it stands out
// against the disc behind; the grille that fences it; the glowing slot under it.
function core(zone, b, s, own) {
  const [x, y, z] = CORE.at;
  const r = CORE.r;
  const half = 0.50;
  const wheel = new THREE.Group();
  wheel.position.set(x, y, z);
  zone.add(wheel);
  const p = { dark: bin(), case: bin(), metal: bin() };
  band(p.dark, [0, 0], r, -half, half - 0.055, 72, 1);
  for (const end of [-1, 1]) {
    const z0 = end * (half - 0.081);
    const z1 = end * half;
    band(p.case, [0, 0], r + 0.024, Math.min(z0, z1), Math.max(z0, z1), 72, 1);
    ring(p.case, [0, 0], r - 0.06, r + 0.024, z1 + end * 0.002, 72, end);
  }
  for (let i = 0; i < 20; i += 1) {
    const a = TAU * i / 20;
    const out = [Math.cos(a), Math.sin(a), 0];
    block(p.case, [out[0] * r, out[1] * r, -0.01], [out, [-out[1], out[0], 0], [0, 0, 1]], [0.021, 0.037, 0.37]);
  }
  band(p.dark, [0, 0], r - 0.26, -half, half, 72, -1);
  ring(p.dark, [0, 0], r - 0.26, r - 0.06, half, 72, 1);
  ring(p.dark, [0, 0], r - 0.26, r - 0.06, -half, 72, -1);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * TAU) / 6;
    const mid = (r - 0.26 + 0.32) / 2;
    block(p.dark, [Math.cos(a) * mid, Math.sin(a) * mid, 0], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(r - 0.26 - 0.32) / 2 + 0.02, 0.13, half * 0.7]);
    for (const end of [-1, 1]) block(p.case, [Math.cos(a) * mid, Math.sin(a) * mid, end * (half * 0.7 + 0.005)], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [(r - 0.26 - 0.32) / 2 - 0.04, 0.04, 0.006]);
  }
  put(p.dark, turned(0.38, 0.38, half * 2 + 0.07, 0.02, 40), [0, 0, 0], [PI / 2, 0, 0]);
  put(p.case, turned(0.26, 0.26, half * 2 + 0.14, 0.016, 36), [0, 0, 0], [PI / 2, 0, 0]);
  for (const end of [-1, 1]) {
    ring(p.metal, [0, 0], 0.17, 0.225, end * (half + 0.072), 36, end);
    ring(p.dark, [0, 0], 0.09, 0.155, end * (half + 0.074), 32, end);
  }
  for (let k = 0; k < 16; k += 1) {
    const a = (k * TAU) / 16;
    for (const end of [-1, 1]) put(p.metal, new THREE.CylinderGeometry(0.024, 0.024, 0.018, 6), [Math.cos(a) * (r - 0.13), Math.sin(a) * (r - 0.13), end * (half + 0.02)], [PI / 2, a, 0]);
  }
  band(p.dark, [0, 0], r - 0.16, -half + 0.09, half - 0.083, 72, -1);
  ring(p.dark, [0, 0], 0.38, r - 0.16, -0.39, 72, 1);
  mesh(wheel, p.dark, own.coreIron, 'serenity-core-iron');
  mesh(wheel, p.case, s.rotorEdge, 'serenity-core-edge');
  mesh(wheel, p.metal, s.aftSteel, 'serenity-core-fasteners');
  // Its shaft's bearings, on frames from the floor.
  for (const end of [-1, 1]) {
    const zf = z + end * (half - 0.045);
    put(b.rotorEdge, turned(0.22, 0.26, 0.08, 0.016, 32), [x, y, zf], [PI / 2, 0, 0]);
    for (const side of [-1, 1]) rod(b.ironRib, [x + side * 0.85, UP, zf], [x + side * 0.18, y - 0.2, zf], 0.06, 5);
  }
  // The grille round it.
  const [rx, rz] = [CORE.rail[0], 0.75];
  // Fixed grille bridge behind the drum and low supports either side of the trough.
  const bridgeZ = E.aft + 0.56;
  cube(b.dark, 3.86, 0.40, 0.078, 0, y - 0.25, bridgeZ);
  cube(b.mesh, 3.80, 0.36, 0.035, 0, y - 0.25, bridgeZ + 0.06);
  for (const dy of [-0.45, -0.05]) cube(b.aftSteel, 3.94, 0.062, 0.10, 0, y + dy, bridgeZ + 0.06);
  for (const side of [-1, 1]) {
    rod(b.ironRib, [side * 1.59, UP, bridgeZ - 0.035], [side * 1.29, y - 0.46, bridgeZ], 0.091, 5);
    cube(b.rotorEdge, 0.27, 0.47, 0.28, side * 1.88, y - 0.25, bridgeZ + 0.08);
  }
  const fence = [[x + rx, z - rz], [x + rx, z + rz], [x - rx, z + rz], [x - rx, z - rz]];
  for (let i = 0; i < fence.length - 1; i += 1) {
    const [[ax, az], [cx, cz]] = [fence[i], fence[i + 1]];
    pipe(b.ironRib, [[ax, UP + 1.0, az], [cx, UP + 1.0, cz]], 0.035, 5);
    pipe(b.ironRib, [[ax, UP + 0.3, az], [cx, UP + 0.3, cz]], 0.025, 5);
    rod(b.ironRib, [ax, UP, az], [ax, UP + 1.0, az], 0.035, 5);
    const long = Math.hypot(cx - ax, cz - az);
    const along = [(cx - ax) / long, 0, (cz - az) / long];
    block(b.mesh, [(ax + cx) / 2, UP + 0.65, (az + cz) / 2], [along, [0, 1, 0], [-along[2], 0, along[0]]], [long / 2, 0.34, 0.006]);
  }
  rod(b.ironRib, [fence[3][0], UP, fence[3][1]], [fence[3][0], UP + 1.0, fence[3][1]], 0.035, 5);
  // The slot under it, glowing through the grating.
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(TROUGH.half * 2, TROUGH.glow[0] - TROUGH.glow[1]), new THREE.MeshBasicMaterial({ color: '#FFB347', map: canvasTex(64, 64, slotGlow), toneMapped: false }));
  slot.rotation.x = -PI / 2;
  slot.position.set(0, TROUGH.low + 0.005, (TROUGH.glow[0] + TROUGH.glow[1]) / 2);
  zone.add(slot);
  for (const zg of TROUGH.glow) quad(b.dark, [[-TROUGH.half, TROUGH.low, zg], [TROUGH.half, TROUGH.low, zg], [TROUGH.half, UP, zg], [-TROUGH.half, UP, zg]], [0, 0, zg === TROUGH.glow[0] ? -1 : 1]);
  const light = new THREE.PointLight('#F6B180', 4.0, 9, 1.4);
  light.position.set(-1.1, UP + 0.52, z + rz + 0.7);
  zone.add(light);
  Object.assign(own, { drum: wheel, pit: slot.material, light });
}

// Kaylee's hammock (frame 38): two posts with brackets to the hull, ropes from their hooks to the
// striped canvas slung between, a pillow in it. The canvas and what is in it hang in a group that
// sways.
function hammock(zone, b, s) {
  const [x, top, zm] = H.at;
  const [za, zb] = H.ends;
  const hook = top + 0.35;
  for (const z of [za, zb]) {
    pipe(b.pipe, [[x, UP, z], [x, hook + 0.5, z]], 0.045, 14);
    put(b.pipe, new THREE.SphereGeometry(0.045, 14, 8), [x, hook + 0.5, z]);
    pipe(b.pipe, [[x, hook + 0.45, z], [-(wall(z, hook + 0.45) - 0.1), hook + 0.45, z]], 0.03, 6);
    cube(b.ironRib, 0.2, 0.03, 0.2, x, UP + 0.015, z);
  }
  const slung = new THREE.Group();
  slung.position.set(x, hook, zm);
  zone.add(slung);
  const into = { canvas: bin(), rope: bin(), pillow: bin() };
  const long = Math.abs(za - zb) - 0.5;
  const [u, v] = [28, 8];
  const at = (i, j) => {
    const f = i / u;
    const g = j / v - 0.5;
    const width = 0.18 + 0.72 * Math.sqrt(Math.sin(PI * f));
    const drop = 0.25 + SAG * Math.sin(PI * f) + 0.1 * Math.sin(PI * f) * Math.cos(PI * g);
    return [g * width, -drop, (f - 0.5) * long];
  };
  for (let i = 0; i < u; i += 1) {
    for (let j = 0; j < v; j += 1) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const uv = [[j / v, i / u], [j / v, (i + 1) / u], [(j + 1) / v, (i + 1) / u], [(j + 1) / v, i / u]];
      quad(into.canvas, c, [0, 1, 0], uv);
      quad(into.canvas, c, [0, -1, 0], uv);
    }
  }
  for (const end of [-1, 1]) {
    const tip = [0, 0, end * (Math.abs(za - zb) / 2 - 0.06)];
    for (let j = 0; j <= v; j += 2) rod(into.rope, tip, at(end > 0 ? u : 0, j), 0.008, 3);
  }
  soften(into.canvas, 1);
  cushion(into.pillow, [0, -0.38, -long / 2 + 0.35], [0.42, 0.144, 0.26], 0.07);
  const cloth = painted(stripes, [128, 32], { rough: 0.95, metal: 0 });
  mesh(slung, into.canvas, cloth, 'serenity-hammock-canvas');
  mesh(slung, into.rope, s.pipe, 'serenity-hammock-rope');
  mesh(slung, into.pillow, s.linen, 'serenity-hammock-pillow');
  hitBox(zone, 'serenity-hammock', 0.9, 0.5, long, x, hook - 0.55, zm);
  return slung;
}

// The workbench along the port side (frame 38): a heavy cabinet with a steel top, a lathe on it
// with its headstock, chuck, bed and tailstock and their handwheels, a red toolbox and wrenches; a
// board of tools on the hull over it.
function workbench(b) {
  const [bx, bz] = W.at;
  const [hx, hz] = W.half;
  const [x0, x1] = [bx - hx, bx + hx + 0.15];
  const mx = (x0 + x1) / 2;
  cube(b.engine, x1 - x0, DESK - UP - 0.05, hz * 2, mx, (UP + DESK - 0.05) / 2, bz);
  for (const dz of [-0.59, 0.02, 0.58]) {
    cube(b.engine, 0.041, 0.55, 0.43, x0 - 0.011, UP + 0.45, bz + dz);
    cube(b.tin, 0.033, 0.035, 0.23, x0 - 0.04, UP + 0.58, bz + dz);
    cube(b.dark, 0.032, 0.08, 0.18, x0 - 0.039, UP + 0.70, bz + dz);
  }
  soft(b.tin, x1 - x0 + 0.04, 0.05, hz * 2 + 0.04, mx, DESK - 0.025, bz, 0.02);
  const lathe = [mx - 0.05, DESK, bz];
  soft(b.panel, 0.32, 0.14, 1.2, lathe[0], DESK + 0.07, bz, 0.035);
  soft(b.panel, 0.4, 0.38, 0.36, lathe[0], DESK + 0.19, bz + 0.45, 0.05);
  put(b.tin, turned(0.1, 0.1, 0.12, 0.012, 28), [lathe[0], DESK + 0.25, bz + 0.21], [PI / 2, 0, 0]);
  soft(b.panel, 0.2, 0.22, 0.18, lathe[0], DESK + 0.25, bz - 0.45, 0.045);
  rod(b.tin, [lathe[0], DESK + 0.25, bz - 0.36], [lathe[0], DESK + 0.25, bz + 0.15], 0.012, 5);
  for (const [z, r] of [[bz - 0.56, 0.08], [bz + 0.65, 0.1]]) put(b.brass, new THREE.TorusGeometry(r, 0.012, 10, 28), [lathe[0], DESK + 0.22, z]);
  soft(b.redPlastic, 0.28, 0.16, 0.4, x1 - 0.18, DESK + 0.08, bz - 0.7, 0.03);
  for (let k = 0; k < 3; k += 1) rod(b.tin, [x0 + 0.1, DESK + 0.008, bz - 0.2 + k * 0.08], [x0 + 0.13, DESK + 0.008, bz + 0.05 + k * 0.09], 0.01, 4);
  const wx = wall(bz, DESK + 0.7) - 0.18;
  for (const dz of [-0.62, -0.50, -0.39]) {
    rod(b.tin, [lathe[0] - 0.05, DESK + 0.09, bz + dz], [lathe[0] - 0.05, DESK + 0.32, bz + dz], 0.018, 6);
    cube(b.brass, 0.08, 0.035, 0.06, lathe[0] - 0.05, DESK + 0.32, bz + dz);
  }
  soft(b.offWhite, 0.17, 0.12, 0.24, x0 + 0.09, DESK + 0.065, bz + 0.65, 0.018);
  cube(b.rust, 0.15, 0.015, 0.22, x0 + 0.085, DESK + 0.127, bz + 0.65);
  cube(b.panel, 0.03, 0.7, 1.4, wx, DESK + 0.7, bz, ['+u']);
  for (let k = 0; k < 7; k += 1) {
    const z = bz - 0.6 + k * 0.2;
    rod(b.tin, [wx - 0.02, DESK + 0.95, z], [wx - 0.02, DESK + 0.52 + 0.1 * hash(k + 3), z + 0.02], 0.012, 4);
  }
}

// The engine's panel by the door: its pedestal, the face of gauges and lamps (whose needles are
// separate), and the lever on its front, which is worked.
function panelSet(zone, b, lit, s, own) {
  const [x0, x1] = PANEL.x;
  const [z0, z1] = PANEL.z;
  const mx = (x0 + x1) / 2;
  soft(b.panel, x1 - x0, PANEL.top - UP, z0 - z1, mx, (UP + PANEL.top) / 2, (z0 + z1) / 2, 0.01);
  cube(b.brass, x1 - x0 + 0.03, 0.03, z0 - z1 + 0.03, mx, PANEL.top + 0.015, (z0 + z1) / 2);
  const face = [mx, UP + 1.02, z1 - 0.004];
  card(lit.into, face, [-1, 0, 0], [0, 1, 0], x1 - x0 - 0.04, 0.5, lit.uv.panel);
  const needles = [0.28, 0.72].map((f) => {
    const pivot = new THREE.Group();
    pivot.position.set(x1 - 0.02 - f * (x1 - x0 - 0.04), face[1] + 0.25 - 0.42 * 0.5, z1 - 0.012);
    zone.add(pivot);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.075, 0.004), s.rust);
    needle.position.y = 0.032;
    pivot.add(needle);
    return pivot;
  });
  // The lever, out of a slot in the pedestal's front, its grip red.
  cube(b.dark, 0.06, 0.3, 0.02, LEVER[0], UP + 0.62, z1 - 0.008);
  const lever = new THREE.Group();
  lever.name = 'serenity-spin-lever';
  lever.position.set(LEVER[0], UP + 0.62, z1 - 0.02);
  zone.add(lever);
  const arm = { tin: bin(), red: bin() };
  const grip = [0, LEVER[1] - lever.position.y, LEVER[2] - lever.position.z];
  rod(arm.tin, [0, 0, 0], grip, 0.022, 12);
  put(arm.red, turned(0.035, 0.035, 0.14, 0.014, 20), grip, [0, 0, PI / 2]);
  mesh(lever, arm.tin, s.tin, 'serenity-spin-lever-arm');
  mesh(lever, arm.red, own.red, 'serenity-spin-lever-grip');
  hitBox(lever, 'serenity-spin-lever-reach', 0.26, 0.6, 0.3, 0, grip[1] / 2, grip[2] / 2);
  return { lever, needles };
}

///////////////
// Finishes
///////////////

// What each surface made here is close to, in kit.js's terms: a photographed set over its colour,
// under the grime of a hard-used freighter; the infirmary's own surfaces are kept cleaner.
const BASE = { ship: 'serenity', room: 'room', ahead: 0, dirt: '#4A3E32', scale: 1.3, grime: 0.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.25, bare: '#9A968E' };
const PLATED = { set: 'steel', setScale: 1.5, setStrength: [0.45, 0.9, 0.8], chips: 0.004 };
const BARE = { set: 'steel', setScale: 0.7, setStrength: [0.7, 1.2, 1], mirror: 0.5, chips: 0.006 };
const BRUSHED = { set: 'metal', setScale: 0.35, setStrength: [1.2, 1.6, 1], mirror: 0.7, grime: 0.25 };
const MOULDED = { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.2, 1.5], mirror: 0.3, grime: 0.2 };
const CLINIC = { ...MOULDED, setScale: 0.8, grime: 0.14, mirror: 0.35 };
const HIDE = { set: 'leather', setScale: 0.5, setStrength: [0.8, 3, 1.5], mirror: 0.35 };
const WOVEN = { set: 'canvas', setScale: 0.3, setStrength: [0.7, 1.6, 0.6], mirror: 0, grime: 0.2 };
const WEAR = {
  red: MOULDED, redPlastic: { ...MOULDED, setScale: 0.4, mirror: 0.45 }, lampWhite: MOULDED, lampAmber: MOULDED, offWhite: MOULDED,
  aftDuct: BRUSHED, aftSteel: BARE, aftRim: BARE, aftFloor: { set: 'grit', setScale: 0.8, setStrength: [0.6, 1, 0.8] },
  medWall: CLINIC, medDoor: CLINIC, medRim: { ...BRUSHED, grime: 0.15, mirror: 0.5 },
  commonPanel: { ...PLATED, setStrength: [0.3, 0.8, 0.8], fill: 0.6, tint: '#FFE0C0' }, commonTrim: { ...BARE, fill: 0.7, tint: '#FFE0C0' },
  blindSlat: { set: 'veneer', setScale: 0.6, setStrength: [3, 1, 1.2], mirror: 0.15 },
  leather: HIDE, leatherDark: HIDE, chair: { ...HIDE, setScale: 0.4, grime: 0.15, fill: 0.5 },
  sheet: WOVEN, mattress: WOVEN, linen: WOVEN,
  rotorEdge: { ...BARE, mirror: 0.7 }, coreIron: { ...BARE, mirror: 0.55, fill: 1.4 },
};

///////////////
// Build
///////////////

export function build({ zones }) {
  const s = surfaces();
  const own = { now: 0, last: null, angle: 0, level: 0, kickAt: -Infinity, throw: 0, open: 0, down: 0, seated: false, sitAt: null, key: null };
  own.red = std('#A32A1E', { rough: 0.45, metal: 0.1, flat: false });
  own.coreIron = std('#323638', { rough: 0.48, metal: 0.38, flat: false });
  const materials = {
    ...s,
    red: own.red,
    aftDuct: std('#7D8C8C', { rough: 0.52, metal: 0.24, flat: false }),
    aftPanels: painted((pen, w, h) => {
      pen.fillStyle = '#354D55';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#283F47';
      pen.lineWidth = 1.4;
      pen.strokeRect(1, 1, w - 2, h - 2);
      grime(pen, w, h, 0.08, 4, 3);
    }, [96, 96], { rough: 0.72, metal: 0.11, metre: true }),
    aftFloor: std('#3B4449', { rough: 0.72, metal: 0.12, flat: false }),
    aftRim: std('#3E535A', { rough: 0.58, metal: 0.17, flat: false }),
    aftSteel: std('#879A9D', { rough: 0.52, metal: 0.27, flat: false }),
    blueLine: basic('#80A9C7'),
    coolLens: basic('#A8CBD7'),
    warmPanel: basic('#8F5D3F'),
    medWall: std('#B9BFBC', { rough: 0.58, metal: 0.04, flat: false }),
    medRim: std('#697C84', { rough: 0.44, metal: 0.18, flat: false }),
    medDoor: std('#8D999B', { rough: 0.6, metal: 0.1, flat: false }),
    observation: basic('#79BDD0', { opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    offWhite: std('#CDC7B8', { rough: 0.8, flat: false }),
    commonPanel: std('#8E8880', { rough: 0.73, metal: 0.12, flat: false }),
    commonTrim: std('#5D574B', { rough: 0.66, metal: 0.19, flat: false }),
    blindSlat: std('#BB8856', { rough: 0.73, flat: false }),
    blindSpill: basic('#E38D40', { opacity: 0.32, depthWrite: false }),
    basket: painted((pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      pen.strokeStyle = '#A66E40';
      pen.lineWidth = 2;
      for (let i = -h; i < w + h; i += 8) for (const d of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(i, 0);
        pen.lineTo(i + d * h, h);
        pen.stroke();
      }
    }, [64, 64], { alpha: true, rough: 0.84 }),
    globe: std('#9F9583', { rough: 0.32, opacity: 0.42, flat: false }),
    rotorEdge: std('#3B4144', { rough: 0.51, metal: 0.32, flat: false }),
    leatherDark: std('#926034', { rough: 0.61, flat: false }),
    redPlastic: std('#B8261A', { rough: 0.35, metal: 0, flat: false }),
    leather: std('#B98A44', { rough: 0.62, metal: 0.05, flat: false }),
    chair: std('#713D38', { rough: 0.5, metal: 0.05, flat: false }),  // the surgical chair's red-brown leather
    lampWhite: std('#EDE2C8', { rough: 0.5, metal: 0, flat: false }),
    lampGlow: basic('#FFC77E'),
    lampAmber: std('#C88443', { rough: 0.55, emissive: '#D78235', ei: 0.38, flat: false }),
    sheet: std('#C9D6DE', { rough: 0.9, metal: 0, side: THREE.DoubleSide, flat: false }),
    linen: std('#E6EAEA', { rough: 0.85, flat: false }),
    mattress: std('#CDC7B8', { rough: 0.9, flat: false }),
    tube: basic('#F2F6F4'),
    ironRib: painted((pen, w, h) => {
      pen.fillStyle = '#5A2E20';
      pen.fillRect(0, 0, w, h);
      grime(pen, w, h, 0, 14, 5);
    }, [64, 64], { rough: 0.6, metal: 0.35, metre: true }),
  };
  for (const [name, how] of Object.entries(WEAR)) wear(materials[name] ?? own[name], { ...BASE, ...how });

  // The lower deck: the common area, the infirmary and the dorms, each into heaps of its own so the
  // check's count can be read area by area before serenity.js joins the zone's.
  const lower = zones.lower;
  const lit = sheet({
    comm: [160, 104, commPanel],
    lattice: [96, 120, dormLattice],
    porthole: [96, 96, porthole],
    infirmary: [256, 70, tag('INFIRMARY', '医务室', '#E6EAEA', '#2E4E66')],
    deck: [200, 56, tag('DECK 3 AFT', '', '#C9A35A')],
  }, { lit: true });
  const woven = sheet({ rug: [256, 200, rug] }, { lit: true, rough: 0.95, metal: 0, finish: 'cloth' });
  const glow = sheet({ panes: [96, 120, dormPanes], blind: [160, 240, blind], screen: [64, 48, (pen, w, h) => {
    pen.fillStyle = '#0E2A18';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#7CFFB0';
    for (let k = 0; k < 4; k += 1) pen.fillRect(w * 0.1, h * (0.2 + k * 0.18), w * (0.3 + 0.5 * hash(k + 9)), 3);
  }] });
  const washSheet = sheet({ wash: [64, 64, wash] });
  washSheet.material.transparent = true;
  washSheet.material.depthWrite = false;
  washSheet.material.blending = THREE.AdditiveBlending;
  washSheet.material.opacity = 0.44;
  const common = heaps();
  const infirm = heaps();
  const dorm = heaps();
  const L = { into: bin(), uv: lit.uv };
  const G = { into: bin(), uv: glow.uv };
  const Wsh = { into: bin(), uv: washSheet.uv };
  const LI = { into: bin(), uv: lit.uv };
  const GD = { into: bin(), uv: glow.uv };
  const LD = { into: bin(), uv: lit.uv };
  lowerShell(common);
  const RG = { into: bin(), uv: woven.uv };
  commonArea(common, L, G, RG);
  lowerStair(common);
  windowWall(infirm, LI);
  const fronts = infirmary(infirm, LI, Wsh);
  dorms(dorm, GD, LD);
  const [ix, , iz] = LAYOUT.lowerLamps[0];
  const cool = new THREE.PointLight(LAMPS.infirmary, 1.85, 6.1, 1.28);
  cool.position.set(ix, IN.ceiling - 0.25, iz);
  lower.add(cool);
  const warm = new THREE.PointLight('#FFD4A2', 4.9, 9, 1.35);
  warm.position.set(1.36, 2.37, -11.85);
  lower.add(warm);
  lay(lower, common, materials, 'lower-common');
  lay(lower, infirm, materials, 'lower-infirmary');
  lay(lower, dorm, materials, 'lower-dorms');
  mesh(lower, L.into, lit.material, 'serenity-lower-common-signs');
  mesh(lower, RG.into, woven.material, 'serenity-lower-common-rug');
  mesh(lower, G.into, glow.material, 'serenity-lower-common-glow');
  mesh(lower, LI.into, lit.material, 'serenity-lower-infirmary-signs');
  mesh(lower, Wsh.into, washSheet.material, 'serenity-lower-infirmary-wash');
  mesh(lower, GD.into, glow.material, 'serenity-lower-dorms-glow');
  mesh(lower, LD.into, lit.material, 'serenity-lower-dorms-signs');
  lampArm(lower, s, own);
  own.door = glassDoor(lower, materials);
  own.cabinets = cabinetDoors(lower, s, fronts);
  cabinetsShut.fill(true);
  hitBox(lower, 'serenity-medbed', BED.half[0] * 2, 0.4, BED.half[1] * 2, BED.at[0], PAD - 0.1, BED.at[1]);
  // The monitor: its casing on an arm from the forward wall, its face with the sessions, the trace.
  const cbins = { white: bin(), tin: bin() };
  soft(cbins.white, 0.82, 0.6, 0.07, MON[0], MON[1], MON[2] + 0.055, 0.026);
  rod(cbins.tin, [MON[0], MON[1], MON[2] + 0.09], [MON[0], MON[1], IN.fore - 0.02], 0.03, 6);
  mesh(lower, cbins.white, s.white, 'serenity-lower-infirmary-monitor-case');
  mesh(lower, cbins.tin, s.tin, 'serenity-lower-infirmary-monitor-mount');
  const screen = canvasTex(320, 220, (pen, w, h) => monitorFace(pen, w, h, [], false));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.52), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }));
  face.name = 'serenity-med-monitor';
  face.position.set(MON[0], MON[1], MON[2] + 0.015);
  face.rotation.y = PI;
  lower.add(face);
  const line = canvasTex(256, 64, trace);
  line.wrapS = THREE.RepeatWrapping;
  line.repeat.x = 2;
  const pulse = new THREE.MeshBasicMaterial({ map: line, color: '#7CFFB0', toneMapped: false });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.17), pulse);
  strip.position.set(MON[0] + 0.07, MON[1] + 0.1, MON[2] + 0.012);
  strip.rotation.y = PI;
  lower.add(strip);
  Object.assign(own, { screen, line, pulse });

  // The passenger deck extends past the furnished junction.
  const corridor = zones['dorm-extension'];
  const db = heaps();
  const dl = { into: bin(), uv: lit.uv };
  const dg = { into: bin(), uv: glow.uv };
  passengerCorridor(db, dg, dl);
  lay(corridor, db, materials, 'passenger-passage');
  mesh(corridor, dl.into, lit.material, 'serenity-passenger-passage-screens');
  mesh(corridor, dg.into, glow.material, 'serenity-passenger-passage-panes');
  const passengerLight = new THREE.PointLight('#FFD6A6', 3.0, 8, 1.4);
  passengerLight.position.set(0.35, 2.24, -17.2);
  corridor.add(passengerLight);
  for (const room of addedBerths) {
    const zone = zones[room.id];
    const db = heaps();
    const dg = { into: bin(), uv: glow.uv };
    passengerRoom(db, dg, room);
    lay(zone, db, materials, room.id);
    mesh(zone, dg.into, glow.material, 'serenity-passenger-berth-panes');
  }

  // The two aft approaches share the landing beside engineering.
  const { aft, 'aft-upper': upper, 'aft-service': service } = zones;
  const aftLit = sheet({ fuse: [128, 160, fusePanel], engine: [240, 62, tag('ENGINE ROOM', '引擎室', '#7A4026', '#E8DCC0')] }, { lit: true });
  const ab = heaps();
  const AL = { into: bin(), uv: aftLit.uv };
  aftHall(ab, AL);
  lay(aft, ab, materials, 'aft');
  mesh(aft, AL.into, aftLit.material, 'serenity-aft-signs');
  const ub = heaps();
  const UL = { into: bin(), uv: aftLit.uv };
  upperHall(ub, UL);
  lay(upper, ub, materials, 'upper-passage');
  mesh(upper, UL.into, aftLit.material, 'serenity-upper-passage-signs');
  const guide = new THREE.PointLight('#B0D1EE', 2.5, 12, 1.15);
  guide.position.set(AFT_PASSAGE.center, GALLEY + 1.96, -9.9);
  upper.add(guide);
  const recess = heaps();
  const RL = { into: bin(), uv: aftLit.uv };
  sideRecess(recess, RL);
  lay(service, recess, materials, 'aft-recess');
  mesh(service, RL.into, aftLit.material, 'serenity-aft-recess-signs');

  // The engine room.
  const engine = zones.engine;
  const engLit = sheet({ panel: [200, 170, enginePanel] }, { lit: true });
  const engGlow = sheet({ mesh: [128, 128, meshGlow] });
  const eb = heaps();
  const EL = { into: bin(), uv: engLit.uv };
  const EG = { into: bin(), uv: engGlow.uv };
  engineShell(eb);
  disc(eb);
  meshPanels(eb, EG);
  globes(eb);
  fittings(eb);
  core(engine, eb, materials, own);
  own.slung = hammock(engine, eb, materials);
  workbench(eb);
  Object.assign(own, panelSet(engine, eb, EL, s, own));
  const work = new THREE.PointLight('#7D8DEF', 20, 11, 1.19);
  work.position.set(-0.94, UP + 1.85, E.fore - 0.58);
  engine.add(work);
  lay(engine, eb, materials, 'engine');
  mesh(engine, EL.into, engLit.material, 'serenity-engine-signs');
  mesh(engine, EG.into, engGlow.material, 'serenity-engine-mesh-glow');

  own.fills = {
    lower: fill(lower, 0.69, '#E5D5C1', '#514741'),
    aft: fill(aft, 0.78, '#A3C8DF', '#334455'),
    'aft-upper': fill(upper, 0.49, '#A7C5D8', '#304451'),
    'aft-service': fill(service, 0.54, '#A7C5D8', '#304451'),
    'dorm-extension': fill(corridor, 0.56, '#D7B788', '#3B2B25'),
    engine: fill(engine, 0.67, '#DFC0A6', '#62506B'),
  };
  for (const room of addedBerths) own.fills[room.id] = fill(zones[room.id], 0.68, '#D7B788', '#4E372D');
  return own;
}

///////////////
// Controls, and every frame aboard
///////////////

// The med bed's seat: on its edge facing out through the glass, and where the owner stands after.
const MEDBED = {
  eye: [BED.at[0] + BED.half[0] + 0.05, PAD + 0.7, BED.at[1] + 0.1],
  look: [3.0, 1.35, BED.at[1] + 0.1],
  stand: [-1.65, BAY, BED.at[1]],
};
// The hammock's: lying back in it, the core turning in view.
const HAMMOCK = {
  eye: [H.at[0] + 0.05, H.at[1] + 0.35, H.at[2] + 0.35],
  look: [CORE.at[0], CORE.at[1] - 0.1, CORE.at[2] - 0.3],
  stand: [-1.95, UP, H.at[2]],
};

// What the lever's and the cabinets' tips read: tip() is handed nothing, so whether the core is
// running up and whether each cabinet is shut are kept here.
let running = false;
const cabinetsShut = [true, true, true];

export const controls = [
  {
    id: 'lower-medbed', part: 'serenity-medbed', kind: 'seat', act: 'sit', label: 'Med bed: sit on its edge', seconds: 0.2,
    seat: MEDBED,
    move: (p, own, state) => {
      if (!own?.arm || state.count === own.bedCount) return;
      own.bedCount = state.count;
      const feet = own.feet;
      const at = feet ? [feet.x, feet.z] : null;
      const still = own.sitAt && at && Math.hypot(at[0] - own.sitAt[0], at[1] - own.sitAt[1]) < 1e-3;
      own.seated = !(own.seated && still);
      own.sitAt = own.seated ? at : null;
    },
  },
  ...['the cabinet over the forward counter', 'the cabinet aft by the hull', 'the cabinet aft by the glass'].map((name, i) => ({
    id: `lower-cabinet-${i + 1}`,
    part: `serenity-cabinet-${i + 1}`,
    kind: 'cabinet',
    label: `Infirmary: slide open ${name}`,
    seconds: 0.7,
    tip: () => `Infirmary: slide ${cabinetsShut[i] ? 'open' : 'shut'} ${name}`,
    move: (p, own, state) => {
      const cabinet = own?.cabinets?.[i];
      if (!cabinet) return;
      cabinetsShut[i] = !state.on;
      cabinet.open = state.on ? p : 1 - p;
      cabinet.slide.position.x = cabinet.travel * ease(cabinet.open);
    },
  })),
  { id: 'lower-monitor', part: 'serenity-med-monitor', kind: 'screen', act: 'sessions', label: 'Infirmary monitor: the sessions aboard', seconds: 0.4 },
  {
    id: 'engine-spin', part: 'serenity-spin-lever', kind: 'lever', label: 'Engine: spin up the core', seconds: 0.4,
    tip: () => (running ? 'Engine: the core is running up' : 'Engine: spin up the core'),
    move: (p, own, state) => {
      if (!own?.drum || state.count === own.spinCount) return;
      own.spinCount = state.count;
      own.kickAt = own.now;
    },
  },
  { id: 'engine-hammock', part: 'serenity-hammock', kind: 'seat', act: 'sit', label: 'Hammock: lie back', seat: HAMMOCK },
];

// How hard the lever runs the core, `since` seconds after it was thrown: up, held, and down again.
export function kickLevel(since) {
  if (!(since >= 0)) return 0;
  if (since < RUN.up) return ease(since / RUN.up);
  if (since < RUN.up + RUN.hold) return 1;
  if (since < RUN.up + RUN.hold + RUN.down) return 1 - ease((since - RUN.up - RUN.hold) / RUN.down);
  return 0;
}

// How hard the drive runs the core, by what the ship is doing: still on her berth, rising as she
// lifts, full through a burn, easing as she comes out of it, ticking over in orbit.
export function flightLevel(drive = {}) {
  const flight = clamp(drive.flight ?? 0, 0, 1);
  switch (drive.phase) {
    case 'lift': return 0.6 * flight;
    case 'jump': return 1;
    case 'drop': return 0.45 + 0.55 * flight;
    case 'orbit': return 0.3;
    case 'land': return 0.6 * flight;
    default: return 0;
  }
}

const DIM = new THREE.Color('#5A2A08');
const BRIGHT = new THREE.Color('#FFC46A');
const GREEN = new THREE.Color('#7CFFB0');
const ALARM = new THREE.Color('#FF5A4A');

// Every frame: the core turns as fast as the drive or the lever runs it, the slot under it and its
// light glow with it, the lever stands thrown while it runs and the needles read it; the hammock
// sways with the ship; the glass door slides open for anyone near it; the lamp swings down while
// someone sits on the table; the monitor's trace runs, red while a session waits on the owner, and
// its list is drawn again when the sessions change; each room's faint fill is on only while the
// owner is in it.
export function idle(t, own, drive = {}) {
  if (!own?.drum) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.now = t;
  own.feet = drive.feet ?? null;
  gate(own.fills, drive);
  // The core.
  const since = t - own.kickAt;
  running = since >= 0 && since < RUN.up + RUN.hold + RUN.down;
  const aim = Math.max(flightLevel(drive), kickLevel(since));
  own.level += (aim - own.level) * Math.min(1, dt * 2.5);
  const level = own.level;
  own.angle = (own.angle + dt * (0.35 + 7.5 * level)) % TAU;
  own.drum.rotation.z = own.angle;
  const flicker = 0.04 * Math.sin(t * 13.7) + 0.03 * Math.sin(t * 7.1 + 1.3);
  own.pit.color.copy(DIM).lerp(BRIGHT, clamp(0.35 + 0.65 * level + flicker, 0, 1));
  own.light.intensity = 4 + 4.5 * level + 2 * flicker;
  own.throw += ((running ? 1 : 0) - own.throw) * Math.min(1, dt * 6);
  own.lever.rotation.x = 0.5 - 1.0 * ease(own.throw);
  own.needles[0].rotation.z = 2.1 - 4.2 * level;
  own.needles[1].rotation.z = 1.4 - 2.6 * level - 0.05 * Math.sin(t * 1.7);
  own.slung.rotation.z = 0.025 * Math.sin(t * 0.7) + 0.05 * (drive.shake ?? 0) * Math.sin(t * 5.3);
  // The infirmary's pressure door.
  const feet = drive.feet;
  const near = !!feet && (feet.y ?? 0) < 1 && Math.hypot(feet.x - (PANE + 0.12), feet.z - (GAP[0] + GAP[1]) / 2) < 2.1;
  own.open = clamp(own.open + (near ? 5.5 : -1.4) * dt, 0, 1);
  own.door.position.z = -SLIDE * ease(own.open);
  // The lamp, down while someone sits on the table: getting up moves the feet off where they were.
  if (own.seated && feet && own.sitAt && Math.hypot(feet.x - own.sitAt[0], feet.z - own.sitAt[1]) > 1e-3) {
    own.seated = false;
    own.sitAt = null;
  }
  own.down = clamp(own.down + (own.seated ? 1 : -1) * dt * 0.8, 0, 1);
  pose(own.arm, own.down);
  own.arm.lit.color.set(own.down > 0.95 ? '#FFF6E0' : '#BFD8E6');
  // The monitor.
  own.line.offset.x = (t * 0.45) % 1;
  own.pulse.color.copy(blink(t, drive.cloister, 0.2) ? ALARM : GREEN);
  const key = sessionKey(drive);
  if (key !== own.key) {
    own.key = key;
    const pen = own.screen.image?.getContext?.('2d');
    if (pen) {
      monitorFace(pen, own.screen.image.width, own.screen.image.height, drive.empty ? [] : ranked(drive.sessions), !!drive.empty);
      own.screen.needsUpdate = true;
    }
  }
}
