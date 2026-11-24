// The Trident's galley and crew quarters (design.md section 6; plan.js LAYOUT.galley, counter, stool,
// galleyDoor, lobby, booths, bunk and lamps).
//
// The galley, to starboard of the airlock and open to the bay (no frame shows one; a crewed survey
// ship would have it): a counter along the front bulkhead with a wood edge and a fiddle rail, grey
// cupboard and drawer fronts under it, a food warmer and a sink let into it, cupboards over it with a
// warm strip lamp beneath, a water heater on the bulkhead, a fold-down stool on its pedestal, a flank
// window, the crew's notice board, a stowed table and an extinguisher on the wall against the
// airlock, and one warm lamp in the ceiling.
//
// The crew quarters (frames 40, 41), behind the bay's aft hatch: a small lobby with lockers, a grab
// rail and a jacket on its hook, and a booth to either side, SURVEYOR to port and PILOT to
// starboard. Each is tall and narrow behind blue padded folding doors under its name plate, lined in
// quilted white padding studded with grey hook-and-loop squares, with a bunk along its aft wall under
// a green sleeping bag and its straps, a reading lamp on a gooseneck, a laptop on a wall bracket,
// stowage bags held by a cargo strap, tie-down cords, and a flank window over the bunk.
//
// Each booth's folding doors are a control (trident-booth-*): on each jamb a fold of two padded
// panels, the outer panel's free edge running in the head track, so the pair folds flat out of the
// doorway. A shut door's doorway has no floor (plan.js STATE.booths).
//
// What this file gives:
//   AREAS and DOORWAYS     the galley and the crew quarters; the galley's opening to the bay
//   build, controls, idle, cockpit   as rooms() in stock.js wants them
import { THREE, std, box, cyl, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECK, CEILING, PORTS, STATE, BUNKS, STOOL } from './plan.js';
import { surfaces, frame, rounded, rail, lamp, hitBox, placard, switches, hash, lit, LAMPS, SCREEN, FACE } from './kit.js';

export const AREAS = PLAN_AREAS.quarters;
export const DOORWAYS = PLAN_DOORWAYS.quarters;

const PI = Math.PI;
const F = DECK.main;       // the main deck's floor
const TOP = CEILING.main;  // and its ceiling
const G = LAYOUT.galley;
const C = LAYOUT.counter;
const D = LAYOUT.galleyDoor;
const O = LAYOUT.lobby;
const K = LAYOUT.bunk;
const DOOR_HIGH = 1.92;     // a booth's doorway, floor to head
const HINGE = 0.715;        // |x| of the line the booth doors hang on, just proud of the lobby wall
const READING = '#FFE7C6';  // the reading lamps' light on the quilting, warm but not amber

// [z, y] of the galley's flank window and the booths'.
const [GALLEY_PORT, BOOTH_PORT] = [PORTS.at[0], PORTS.at[3]];

const sideName = (booth) => booth.name.toLowerCase();
const ease = (p) => p * p * (3 - 2 * p);
const span = (a, b) => [Math.min(a, b), Math.max(a, b)];

///////////////
// Making
///////////////

// A box between two corners, each range in either order.
function slab(parent, material, [x0, x1], [y0, y1], [z0, z1]) {
  return box(parent, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, false);
}

// The way each facing lies in the room: [u, v], the directions a sheet's texture runs across and up.
const AXES = {
  '+x': [[0, 0, -1], [0, 1, 0]],
  '-x': [[0, 0, 1], [0, 1, 0]],
  '+z': [[1, 0, 0], [0, 1, 0]],
  '-z': [[-1, 0, 0], [0, 1, 0]],
  '+y': [[1, 0, 0], [0, 0, -1]],
  '-y': [[1, 0, 0], [0, 0, 1]],
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A flat sheet of wall, floor or ceiling facing `facing`, lying on the plane `at` along its own
// axis, from a0 to a1 and b0 to b1 along the other two (z and y for a wall across x, x and y for one
// across z, x and z for a floor). Its texture is laid in room metres, so the pieces of one wall
// meet pattern to pattern.
function sheet(parent, material, facing, at, [a0, a1], [b0, b1]) {
  const [U, V] = AXES[facing];
  const axis = facing[1];
  const point = (a, b) => (axis === 'x' ? [at, b, a] : axis === 'z' ? [a, b, at] : [a, at, b]);
  const corners = [point(a0, b0), point(a1, b0), point(a1, b1), point(a0, b1)].map((p) => ({ p, u: dot(p, U), v: dot(p, V) }));
  const us = corners.map((c) => c.u);
  const vs = corners.map((c) => c.v);
  const find = (u, v) => corners.find((c) => Math.abs(c.u - u) < 1e-9 && Math.abs(c.v - v) < 1e-9);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const order = [find(u0, v0), find(u1, v0), find(u1, v1), find(u0, v0), find(u1, v1), find(u0, v1)];
  const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((c) => c.p), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(order.flatMap(() => n), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((c) => [c.u, c.v]), 2));
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// A wall of sheets with openings cut in it: each hole { a: [a0, a1], b: [b0, b1] } on the wall's
// own axes, none overlapping along a.
function wall(parent, material, facing, at, a, b, holes = []) {
  const [lo, hi] = span(...a);
  let start = lo;
  for (const hole of [...holes].sort((p, q) => p.a[0] - q.a[0])) {
    if (hole.a[0] > start) sheet(parent, material, facing, at, [start, hole.a[0]], b);
    if (hole.b[0] > b[0]) sheet(parent, material, facing, at, hole.a, [b[0], hole.b[0]]);
    if (hole.b[1] < b[1]) sheet(parent, material, facing, at, hole.a, [hole.b[1], b[1]]);
    start = hole.a[1];
  }
  if (hi > start) sheet(parent, material, facing, at, [start, hi], b);
}

// A soft box w by h by d, its faces bowed out by `puff` in the middle: a stuffed bag, a pillow, a
// sleeping bag. `crease` ruffles the top by up to that much.
function puffed(w, h, d, puff, { seg = 4, crease = 0, seed = 1 } = {}) {
  const geometry = new THREE.BoxGeometry(w, h, d, seg, Math.max(1, Math.round(seg / 2)), seg);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [u, v, t] = [x / (w / 2), y / (h / 2), z / (d / 2)];
    const ruffle = v > 0.99 ? crease * Math.sin(u * 7.3 + seed) * Math.cos(t * 3.1 + seed * 2) : 0;
    p.setXYZ(i, x + puff * u * (1 - v * v) * (1 - t * t) * 0.6, y + puff * v * (1 - u * u) * (1 - t * t) + ruffle, z + puff * t * (1 - u * u) * (1 - v * v) * 0.6);
  }
  geometry.computeVertexNormals();
  return geometry;
}
function soft(parent, material, w, h, d, puff, x, y, z, o = {}) {
  const made = new THREE.Mesh(puffed(w, h, d, puff, o), material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A flat strap of webbing along the points, `wide` across and `thick` through, its width lying
// along x ('x': a strap over a bunk) or up the wall ('y': a strap round bags on a wall).
function strap(parent, material, points, wide, thick, across) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = new THREE.Vector3(...points[i]);
    const to = new THREE.Vector3(...points[i + 1]);
    const [w, h] = across === 'x' ? [wide, thick] : [thick, wide];
    const made = box(parent, w, h, from.distanceTo(to) + thick, material, 0, 0, 0, false);
    made.position.copy(from).lerp(to, 0.5);
    made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  }
}

// Everything that never moves, gathered into one mesh for each material and put into the zone: a
// zone of a few hundred parts drawn in a few dozen calls.
function merge(from, into) {
  from.updateMatrixWorld(true);
  const inverse = from.matrixWorld.clone().invert();
  const bins = new Map();
  from.traverse((child) => {
    if (!child.isMesh) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (!bins.has(child.material)) bins.set(child.material, []);
    bins.get(child.material).push(geometry);
  });
  for (const [material, list] of bins) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const g of list) {
      position.set(g.attributes.position.array, at * 3);
      normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    into.add(new THREE.Mesh(geometry, material));
  }
  from.removeFromParent();
}

///////////////
// Surfaces
///////////////

// A material drawn on a canvas, repeated every `tile` metres over a sheet; or drawn once over each
// face of a box when `tile` is 0.
function painted(draw, w, h, tile, rough = 0.9) {
  const map = canvasTex(w, h, draw);
  if (tile) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / tile, 1 / tile);
  }
  const made = std('#FFFFFF', { rough });
  made.map = map;
  return made;
}

// The galley's liner: padded white panels 0.6 m square between stitched seams (a 1.2 m tile).
function drawPadding(pen, w, h) {
  const s = w / 2;
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const [cx, cy] = [i * s + s / 2, j * s + s / 2];
      const shade = pen.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.78);
      shade.addColorStop(0, '#F2F1EB');
      shade.addColorStop(1, '#D6D5CC');
      pen.fillStyle = shade;
      pen.fillRect(i * s, j * s, s, s);
      pen.strokeStyle = '#C3C2B9';
      pen.lineWidth = 1;
      pen.setLineDash([5, 4]);
      pen.strokeRect(i * s + 9, j * s + 9, s - 18, s - 18);
      pen.setLineDash([]);
    }
  }
  pen.strokeStyle = '#A9A89F';
  pen.lineWidth = 3;
  for (let k = 0; k <= 2; k += 1) {
    pen.beginPath();
    pen.moveTo(k * s, 0);
    pen.lineTo(k * s, h);
    pen.moveTo(0, k * s);
    pen.lineTo(w, k * s);
    pen.stroke();
  }
}

// The booths' quilting (frame 40): white cells 0.15 m square, stitched, with grey hook-and-loop
// squares on them where things are stuck (a 0.6 m tile).
function drawQuilt(pen, w, h) {
  const n = 4;
  const s = w / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [cx, cy] = [i * s + s / 2, j * s + s / 2];
      const shade = pen.createRadialGradient(cx - s * 0.1, cy - s * 0.1, s * 0.05, cx, cy, s * 0.75);
      shade.addColorStop(0, '#F4F3EE');
      shade.addColorStop(1, '#D9D8D0');
      pen.fillStyle = shade;
      pen.fillRect(i * s, j * s, s, s);
      if ((i + 2 * j) % 4 === 1) {
        const q = s * 0.36;
        pen.fillStyle = '#C9C6B9';
        pen.fillRect(cx - q / 2, cy - q / 2, q, q);
        pen.strokeStyle = '#A9A698';
        pen.lineWidth = 2;
        pen.strokeRect(cx - q / 2, cy - q / 2, q, q);
      }
    }
  }
  pen.strokeStyle = '#BDBCB3';
  pen.lineWidth = 2;
  pen.setLineDash([4, 3]);
  for (let k = 0; k <= n; k += 1) {
    pen.beginPath();
    pen.moveTo(k * s, 0);
    pen.lineTo(k * s, h);
    pen.moveTo(0, k * s);
    pen.lineTo(w, k * s);
    pen.stroke();
  }
  pen.setLineDash([]);
}

// The galley's floor: grey non-slip sheet with raised diamonds (a 0.4 m tile).
function drawTread(pen, w, h) {
  pen.fillStyle = '#5B6268';
  pen.fillRect(0, 0, w, h);
  const s = w / 8;
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      const [cx, cy] = [i * s + (j % 2 ? s / 2 : 0), j * s + s / 2];
      pen.fillStyle = '#727A81';
      pen.beginPath();
      pen.moveTo(cx, cy - s * 0.3);
      pen.lineTo(cx + s * 0.18, cy);
      pen.lineTo(cx, cy + s * 0.3);
      pen.lineTo(cx - s * 0.18, cy);
      pen.fill();
    }
  }
}

// One panel of a booth's padded folding door (frame 41): deep blue padding, rows of stitching and
// a white piped edge, drawn once over each face of the panel.
function drawDoor(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, '#163F94');
  shade.addColorStop(0.5, '#2459BE');
  shade.addColorStop(1, '#163F94');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5C88D8';
  pen.lineWidth = 2;
  pen.setLineDash([5, 4]);
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.12, (h * k) / 6);
    pen.lineTo(w * 0.88, (h * k) / 6);
    pen.stroke();
  }
  pen.strokeRect(w * 0.16, h * 0.02, w * 0.68, h * 0.96);
  pen.setLineDash([]);
  pen.strokeStyle = '#F1F1EC';
  pen.lineWidth = Math.max(3, w * 0.07);
  pen.strokeRect(2, 2, w - 4, h - 4);
}

// The sleeping bag's top (frame 40): pale green nylon quilted in channels across it, white tabs,
// the zip along its side.
function drawBag(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#7FA876');
  shade.addColorStop(0.5, '#9CC392');
  shade.addColorStop(1, '#7AA271');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let x = 20; x < w; x += 38) {
    pen.strokeStyle = '#5F8757';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, h * 0.08);
    pen.lineTo(x + 6, h * 0.92);
    pen.stroke();
    pen.strokeStyle = '#B7D9AC';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x + 5, h * 0.08);
    pen.lineTo(x + 11, h * 0.92);
    pen.stroke();
  }
  pen.fillStyle = '#EEF0E6';
  for (const [x, y] of [[0.18, 0.3], [0.46, 0.7], [0.72, 0.36], [0.9, 0.62]]) pen.fillRect(w * x, h * y, w * 0.035, h * 0.12);
  pen.strokeStyle = '#4E5F4A';
  pen.lineWidth = 3;
  pen.setLineDash([3, 3]);
  pen.beginPath();
  pen.moveTo(0, h * 0.94);
  pen.lineTo(w, h * 0.94);
  pen.stroke();
  pen.setLineDash([]);
}

// The quarters' deck: blue carpet, flecked (a 0.5 m tile).
function drawCarpet(pen, w, h) {
  pen.fillStyle = '#34476E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = hash(k * 3 + 1) > 0.5 ? '#4A5E88' : '#26355A';
    pen.fillRect(hash(k) * w, hash(k + 0.5) * h, 2, 2);
  }
}

let made = null;
function materials() {
  if (made) return made;
  made = {
    padding: painted(drawPadding, 256, 256, 1.2),
    quilt: painted(drawQuilt, 256, 256, 0.6),
    tread: painted(drawTread, 128, 128, 0.4, 0.8),
    carpet: painted(drawCarpet, 128, 128, 0.5, 0.95),
    carcass: std('#767D84', { rough: 0.6, metal: 0.2 }),
    under: lit('#7C766C'),
    laptop: std('#A9AFB5', { rough: 0.5, metal: 0.15, emissive: '#34383D' }),  // a glow of its own, so its underside reads from the bunk
    shade: std('#5E646B', { rough: 0.5, metal: 0.15, emissive: '#2A2E33' }),
    door: painted(drawDoor, 48, 560, 0),
    bag: painted(drawBag, 512, 128, 0, 0.75),
    worktop: std('#C4C8CA', { rough: 0.45 }),
    steel: std('#B4BAC0', { rough: 0.3, metal: 0.7 }),
    basin: std('#59616A', { rough: 0.35, metal: 0.6 }),
    glassDark: std('#141A20', { rough: 0.15, metal: 0.4 }),
    white: std('#EFEFEA', { rough: 0.7 }),
    mattress: std('#E2E3DE', { rough: 0.95 }),
    base: std('#C7C9C6', { rough: 0.7 }),
    trim: std('#D3D3CC', { rough: 0.7 }),
    webbing: std('#3A3E44', { rough: 0.9 }),
    navy: std('#24407E', { rough: 0.85, emissive: '#0D1833' }),
    cloth: std('#DCDBD2', { rough: 0.95, emissive: '#3C3B36' }),
    pouch: std('#4A4F57', { rough: 0.9 }),
    jacket: std('#1F2C4A', { rough: 0.95 }),
    lining: std('#E8EEE2', { rough: 0.9 }),
    extinguisher: std('#C42B22', { rough: 0.45, metal: 0.2 }),
    warm: lit(LAMPS.warm),
    tell: lit(LAMPS.green),
    heaterOn: lit(LAMPS.amber),
    heaterOff: std('#5A4420', { rough: 0.5 }),
  };
  return made;
}

///////////////
// Drawn faces
///////////////

// A plate's lettering, fitted to `wide` pixels and no taller than `tall`.
function letter(pen, words, x, y, wide, tall, { color = '#14171C', align = 'left', weight = 700 } = {}) {
  const size = fitFont(pen, words, wide, tall, FACE, weight, 1);
  text(pen, words, x, y, { font: `${weight} ${size}px ${FACE}`, color, align, base: 'middle', track: '1px' });
}

// A booth's name plate (frame 41): a navy patch with a gold border, the ship's own mark (a
// three-tined fork in a ring) and the berth's name.
const namePlate = (name) => (pen, w, h) => {
  pen.fillStyle = '#1C2C5A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E3B53A';
  pen.lineWidth = h * 0.07;
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
  const [cx, cy, r] = [h * 0.6, h / 2, h * 0.28];
  pen.lineWidth = h * 0.05;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx, cy + r * 0.75);
  pen.lineTo(cx, cy - r * 0.6);
  for (const dx of [-0.42, 0.42]) {
    pen.moveTo(cx + dx * r, cy - r * 0.6);
    pen.lineTo(cx + dx * r, cy - r * 0.05);
    pen.lineTo(cx, cy + r * 0.1);
  }
  pen.stroke();
  letter(pen, name, (h * 1.05 + w - h * 0.2) / 2, h * 0.53, w - h * 1.45, h * 0.5, { color: '#F4F1E4', align: 'center' });
};

// A laptop's screen: a survey track over the ground's contours, and the readings beside it.
const laptopScreen = (seed, label, lines) => (pen, w, h) => {
  pen.fillStyle = SCREEN.glass;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#123049';
  pen.fillRect(0, 0, w, h * 0.13);
  letter(pen, label, w * 0.03, h * 0.066, w * 0.6, h * 0.09, { color: SCREEN.caption });
  const map = [w * 0.03, h * 0.17, w * 0.6, h * 0.78];
  pen.strokeStyle = SCREEN.rule;
  pen.lineWidth = 1;
  pen.strokeRect(...map);
  for (let k = 0; k < 6; k += 1) {
    pen.strokeStyle = k % 2 ? '#2F7F6A' : '#3E9C83';
    pen.lineWidth = 1.5;
    pen.beginPath();
    for (let a = 0; a <= 24; a += 1) {
      const t = (a / 24) * PI * 2;
      const r = (0.1 + k * 0.065) * (1 + 0.18 * Math.sin(t * 3 + seed + k));
      const x = map[0] + map[2] * (0.45 + r * Math.cos(t) * 1.1);
      const y = map[1] + map[3] * (0.5 + r * Math.sin(t) * 1.3);
      if (a) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
  }
  pen.strokeStyle = SCREEN.amber;
  pen.lineWidth = 2;
  pen.beginPath();
  for (let k = 0; k < 5; k += 1) {
    const y = map[1] + map[3] * (0.15 + k * 0.17);
    pen.moveTo(map[0] + map[2] * (k % 2 ? 0.92 : 0.08), y);
    pen.lineTo(map[0] + map[2] * (k % 2 ? 0.08 : 0.92), y);
  }
  pen.stroke();
  lines.forEach((line, i) => {
    letter(pen, line, w * 0.67, h * (0.26 + i * 0.17), w * 0.3, h * 0.1, { color: i ? SCREEN.dim : SCREEN.green, weight: 600 });
  });
};

// The laptop's keys, seen from above.
function drawKeys(pen, w, h) {
  pen.fillStyle = '#2C3036';
  pen.fillRect(0, 0, w, h);
  const [cols, rows] = [12, 5];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      pen.fillStyle = '#4A5058';
      pen.fillRect(w * 0.06 + (c * w * 0.88) / cols + 1, h * 0.06 + (r * h * 0.56) / rows + 1, (w * 0.88) / cols - 2, (h * 0.56) / rows - 2);
    }
  }
  pen.fillStyle = '#3A3F46';
  pen.fillRect(w * 0.36, h * 0.7, w * 0.28, h * 0.24);
}

// The galley's notice board: the meal hours, the watch, and what to stow before lift.
function drawNotice(pen, w, h) {
  pen.fillStyle = '#F3EFE2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1F2F5C';
  pen.fillRect(0, 0, w, h * 0.17);
  letter(pen, 'GALLEY  TR-05', w * 0.05, h * 0.085, w * 0.9, h * 0.11, { color: '#F3EFE2' });
  const rows = [['MEALS', '0700  1300  1900'], ['WATCH', 'SURVEYOR 06-18'], ['', 'PILOT 18-06'], ['HOT WATER', '85 C'], ['BEFORE LIFT', 'STOW ALL ITEMS']];
  rows.forEach(([key, value], i) => {
    const y = h * (0.28 + i * 0.145);
    if (key) letter(pen, key, w * 0.05, y, w * 0.36, h * 0.085, { color: '#7A2E22' });
    letter(pen, value, w * 0.44, y, w * 0.52, h * 0.085, { color: '#22262C', weight: 600 });
    pen.fillStyle = '#D4CFBE';
    pen.fillRect(w * 0.05, y + h * 0.06, w * 0.9, 1);
  });
}

// A round gauge on a dark plate: the water heater's temperature.
function drawGauge(pen, w, h) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, w * 0.42];
  pen.fillStyle = '#F1F0EA';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.fill();
  pen.strokeStyle = '#1A1D21';
  pen.lineWidth = 2;
  for (let k = 0; k <= 8; k += 1) {
    const a = PI * 0.75 + (k / 8) * PI * 1.5;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    pen.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    pen.stroke();
  }
  pen.strokeStyle = '#C8322A';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.cos(PI * 1.9) * r * 0.8, cy + Math.sin(PI * 1.9) * r * 0.8);
  pen.stroke();
}

// The food warmer's display: its temperature in amber digits.
function drawWarmer(pen, w, h) {
  pen.fillStyle = '#101418';
  pen.fillRect(0, 0, w, h);
  letter(pen, 'WARM 65', w * 0.08, h * 0.52, w * 0.84, h * 0.7, { color: SCREEN.amber });
}

// A net pouch held to the wall over what is stowed in it: packets, a torch, a flannel.
const drawNet = (seed) => (pen, w, h) => {
  pen.fillStyle = '#CFCEC5';
  pen.fillRect(0, 0, w, h);
  const colours = ['#C8642E', '#3C6FB8', '#B9BEC4', '#E7E2C8', '#5B8F5A', '#8A6A48'];
  for (let k = 0; k < 7; k += 1) {
    const c = colours[Math.floor(hash(seed * 31 + k) * colours.length)];
    const x = w * (0.05 + hash(seed + k * 7) * 0.62);
    const y = h * (0.12 + hash(seed * 3 + k) * 0.5);
    pen.fillStyle = c;
    pen.fillRect(x, y, w * (0.14 + hash(k + seed) * 0.16), h * (0.2 + hash(k * 5 + seed) * 0.2));
  }
  pen.strokeStyle = '#2B2E33';
  pen.lineWidth = 2;
  for (let k = -h; k < w + h; k += w / 9) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k + h, 0);
    pen.lineTo(k, h);
    pen.stroke();
  }
  pen.strokeStyle = '#F1F1EC';
  pen.lineWidth = Math.max(4, h * 0.06);
  pen.strokeRect(2, 2, w - 4, h - 4);
};

// Cards held to the quilting with tape: the ground the ship surveyed, a ringed planet, a list.
const drawCards = (seed) => (pen, w, h) => {
  pen.fillStyle = '#E4E3DC';
  pen.fillRect(0, 0, w, h);
  const card = (x, y, cw, ch, turn, paint) => {
    pen.save();
    pen.translate(x + cw / 2, y + ch / 2);
    pen.rotate(turn);
    pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
    pen.fillRect(-cw / 2 + 3, -ch / 2 + 3, cw, ch);
    pen.fillStyle = '#FBFAF4';
    pen.fillRect(-cw / 2, -ch / 2, cw, ch);
    paint(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10);
    pen.restore();
  };
  card(w * 0.04, h * 0.08, w * 0.42, h * 0.5, -0.05, (x, y, cw, ch) => {
    const sky = pen.createLinearGradient(0, y, 0, y + ch);
    sky.addColorStop(0, '#7FA9D6');
    sky.addColorStop(1, '#E7D3A8');
    pen.fillStyle = sky;
    pen.fillRect(x, y, cw, ch);
    pen.fillStyle = '#5A5F66';
    pen.beginPath();
    pen.moveTo(x, y + ch);
    for (let k = 0; k <= 6; k += 1) pen.lineTo(x + (cw * k) / 6, y + ch * (0.45 + 0.3 * hash(seed + k)));
    pen.lineTo(x + cw, y + ch);
    pen.fill();
  });
  card(w * 0.52, h * 0.14, w * 0.42, h * 0.48, 0.06, (x, y, cw, ch) => {
    pen.fillStyle = '#0D1420';
    pen.fillRect(x, y, cw, ch);
    pen.fillStyle = seed % 2 ? '#C98E4C' : '#6FA3C9';
    pen.beginPath();
    pen.arc(x + cw / 2, y + ch / 2, ch * 0.28, 0, PI * 2);
    pen.fill();
    pen.strokeStyle = '#E8DDBE';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.ellipse(x + cw / 2, y + ch / 2, ch * 0.45, ch * 0.1, -0.3, 0, PI * 2);
    pen.stroke();
  });
  card(w * 0.22, h * 0.6, w * 0.5, h * 0.34, 0.02, (x, y, cw, ch) => {
    pen.fillStyle = '#9097A0';
    for (let k = 0; k < 4; k += 1) pen.fillRect(x, y + (ch * (k + 0.3)) / 4.4, cw * (0.6 + 0.35 * hash(seed + k * 3)), 2);
  });
  pen.fillStyle = 'rgba(240, 230, 190, 0.75)';
  for (const [x, y] of [[0.2, 0.06], [0.7, 0.12], [0.45, 0.58]]) pen.fillRect(w * x, h * y, w * 0.1, h * 0.04);
};

// A mirror: pale sky reflected in it, in a thin frame.
function drawMirror(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, '#E6EEF3');
  shade.addColorStop(0.55, '#AEBDC8');
  shade.addColorStop(1, '#D6E0E7');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6E757C';
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
}

// A ceiling vent: a grey grille of slots.
function drawVent(pen, w, h) {
  pen.fillStyle = '#9AA0A6';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3B4046';
  for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.1, h * (0.12 + k * 0.11), w * 0.8, h * 0.05);
}

// A pouch rack on the galley's aft wall: drink pouches, each with its coloured cap.
function drawPouches(pen, w, h) {
  pen.fillStyle = '#C9C8BF';
  pen.fillRect(0, 0, w, h);
  const caps = ['#C8322A', '#3A6FC4', '#F2C230', '#3E7A4A'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const x = w * (0.04 + c * 0.16);
      const y = h * (0.06 + r * 0.32);
      pen.fillStyle = '#D9DDE0';
      pen.fillRect(x, y + h * 0.05, w * 0.13, h * 0.22);
      pen.fillStyle = '#A9AFB5';
      pen.fillRect(x, y + h * 0.2, w * 0.13, h * 0.02);
      pen.fillStyle = caps[(r * 6 + c) % caps.length];
      pen.fillRect(x + w * 0.045, y, w * 0.04, h * 0.05);
    }
    pen.fillStyle = '#2B2E33';
    pen.fillRect(0, h * (0.3 + r * 0.32), w, h * 0.025);
  }
}

// A small grey switch plate with one rocker.
function drawSwitch(pen, w, h) {
  pen.fillStyle = '#8C9399';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A2E33';
  pen.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.5);
  pen.fillStyle = '#E4E4DC';
  pen.fillRect(w * 0.38, h * 0.24, w * 0.24, h * 0.2);
}

///////////////
// Fittings both rooms share
///////////////

// A flank window on a wall facing `s` along x (+1: +x): its black bolted frame, and the clear pane
// marked as a window (world/outside.js), named `name`. `fixed` takes the frame and the bolts.
function flankWindow(zone, fixed, mats, x, s, [z, y], name) {
  const ry = s * PI / 2;
  const rim = frame(fixed, PORTS.w, PORTS.h, PORTS.corner, 0.06, 0.05, mats.frame, x, y, z);
  rim.rotation.y = ry;
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PORTS.w, PORTS.h, PORTS.corner), 4), mats.glass);
  pane.position.set(x - s * 0.012, y, z);
  pane.rotation.y = ry;
  pane.name = name;
  pane.userData.outside = 'window';
  zone.add(pane);
  const [hw, hh] = [PORTS.w / 2 + 0.03, PORTS.h / 2 + 0.03];
  const bolts = [[-hw, -0.15], [-hw, 0], [-hw, 0.15], [hw, -0.15], [hw, 0], [hw, 0.15], [-0.1, -hh], [0.1, -hh], [-0.1, hh], [0.1, hh]];
  for (const [u, v] of bolts) {
    const bolt = cyl(fixed, 0.009, 0.009, 0.014, mats.dark, x + s * 0.055, y + v, z - s * u, 6, false);
    bolt.rotation.z = PI / 2;
  }
  return pane;
}

// A round grab rail between two points, on standoffs reaching `out` back to the wall.
function grabRail(fixed, mats, from, to, out) {
  rail(fixed, [from, to], 0.016, mats.hatch);
  for (const k of [0.08, 0.92]) {
    const p = from.map((v, i) => v + (to[i] - v) * k);
    rail(fixed, [p, p.map((v, i) => v - out[i])], 0.01, mats.track);
  }
}

// A fire extinguisher in its wall bracket, its foot at [x, y, z].
function extinguisher(fixed, own, [x, y, z]) {
  cyl(fixed, 0.055, 0.055, 0.36, own.extinguisher, x, y + 0.18, z, 12, false);
  cyl(fixed, 0.03, 0.05, 0.05, own.extinguisher, x, y + 0.385, z, 10, false);
  box(fixed, 0.05, 0.06, 0.04, own.webbing, x, y + 0.43, z, false);
  rail(fixed, [[x + 0.02, y + 0.43, z], [x + 0.06, y + 0.3, z], [x + 0.06, y + 0.12, z]], 0.008, own.webbing);
  for (const h of [0.1, 0.28]) box(fixed, 0.122, 0.02, 0.122, own.webbing, x, y + h, z, false);
}

///////////////
// The galley
///////////////

function galley(zone, mats, own) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const [x0, x1] = G.x;    // the starboard wall, the wall against the airlock
  const [zf, za] = G.z;    // the front bulkhead, the bay's forward bulkhead
  const face = za + 0.04;  // the galley's face of the bay's bulkhead
  const front = C.z[1];    // the counter's front
  const top = C.top;

  // The shell: the non-slip floor, padded ceiling and walls, the flank window's opening and the
  // doorway to the bay.
  sheet(fixed, own.tread, '+y', F, [x0, x1], [za, zf]);
  sheet(fixed, own.padding, '-y', TOP, [x0, x1], [za, zf]);
  wall(fixed, own.padding, '-z', zf, [x0, x1], [F, TOP]);
  wall(fixed, own.padding, '-x', x1, [za, zf], [F, TOP]);
  const [wz, wy] = GALLEY_PORT;
  wall(fixed, own.padding, '+x', x0, [za, zf], [F, TOP], [{ a: [wz - PORTS.w / 2, wz + PORTS.w / 2], b: [wy - PORTS.h / 2, wy + PORTS.h / 2] }]);
  wall(fixed, own.padding, '+z', face, [x0, x1], [F, TOP], [{ a: [D.x - D.half, D.x + D.half], b: [F, F + D.high] }]);
  slab(fixed, mats.panelDark, [x0, x1], [F, F + 0.08], [face, face + 0.012]);  // kick strips along the walls
  slab(fixed, mats.panelDark, [x1 - 0.012, x1], [F, F + 0.08], [za, zf]);
  own.window = flankWindow(zone, fixed, mats, x0, 1, GALLEY_PORT, 'trident-galley-window');

  // The opening to the bay: a pale lined reveal through the bulkhead, trimmed on both faces, a
  // threshold strip, and GALLEY beside it on the bay's side.
  const [d0, d1] = [D.x - D.half, D.x + D.half];
  const head = F + D.high;
  for (const [a, b] of [[d0 - 0.05, d0], [d1, d1 + 0.05]]) slab(fixed, own.trim, [a, b], [F, head + 0.05], [za - 0.09, face + 0.02]);
  slab(fixed, own.trim, [d0 - 0.05, d1 + 0.05], [head, head + 0.05], [za - 0.09, face + 0.02]);
  for (const z of [za - 0.1, face + 0.025]) {
    for (const [a, b] of [[d0 - 0.11, d0 - 0.04], [d1 + 0.04, d1 + 0.11]]) slab(fixed, mats.panel, [a, b], [F, head + 0.11], [z - 0.008, z + 0.008]);
    slab(fixed, mats.panel, [d0 - 0.11, d1 + 0.11], [head + 0.04, head + 0.11], [z - 0.008, z + 0.008]);
  }
  slab(fixed, mats.track, [d0, d1], [F, F + 0.01], [za - 0.1, face + 0.03]);
  placard(zone, 'GALLEY', 0.36, 0.1, { ground: '#1F2F5C', ink: '#F2F2EC', x: d1 + 0.34, y: F + 1.5, z: za - 0.026, ry: PI });

  // The counter along the front bulkhead: a recessed kick, the carcass, grey fronts, a grey
  // worktop with its wood edge, and a fiddle rail on posts along the front.
  const [cx0, cx1] = C.x;
  slab(fixed, mats.panelDark, [cx0, cx1], [F, F + 0.1], [zf, front + 0.08]);
  slab(fixed, mats.panelDark, [cx0, cx1], [F + 0.1, top - 0.04], [zf, front + 0.02]);
  slab(fixed, mats.panel, [cx1 - 0.015, cx1], [F + 0.1, top - 0.04], [zf, front + 0.02]);
  slab(fixed, own.worktop, [cx0, cx1], [top - 0.04, top], [zf, front - 0.02]);
  slab(fixed, mats.wood, [cx0, cx1 + 0.03], [top - 0.05, top + 0.006], [front - 0.02, front - 0.055]);
  slab(fixed, mats.wood, [cx1, cx1 + 0.03], [top - 0.05, top + 0.006], [zf, front - 0.02]);
  rail(fixed, [[cx0 + 0.04, top + 0.05, front - 0.035], [cx1 - 0.04, top + 0.05, front - 0.035]], 0.008, own.steel);
  for (let k = 0; k <= 4; k += 1) {
    const x = cx0 + 0.04 + ((cx1 - cx0 - 0.08) * k) / 4;
    rail(fixed, [[x, top, front - 0.035], [x, top + 0.05, front - 0.035]], 0.007, own.steel);
  }
  // The fronts, section by section from the starboard wall: a cupboard under a drawer, the food
  // warmer, the cupboard under the sink, a stack of three drawers.
  const fz = [front + 0.02, front];
  const door = (a, b, y0, y1) => {
    slab(fixed, mats.panel, [a + 0.004, b - 0.004], [y0, y1], fz);
    const hy = y1 - y0 > 0.3 ? y1 - 0.05 : (y0 + y1) / 2;
    const hx = (a + b) / 2;
    slab(fixed, own.steel, [hx - 0.07, hx + 0.07], [hy - 0.008, hy + 0.008], [front, front - 0.022]);
  };
  const rows = { drawer: [top - 0.2, top - 0.05], door: [F + 0.12, top - 0.22] };
  for (const a of [cx0, cx0 + 1.2]) {
    door(a, a + 0.6, ...rows.drawer);
    door(a, a + 0.6, ...rows.door);
  }
  for (const [y0, y1] of [[F + 0.12, F + 0.36], [F + 0.38, F + 0.6], [F + 0.62, top - 0.05]]) door(cx0 + 1.8, cx1, y0, y1);
  const warmer = [cx0 + 0.6, cx0 + 1.2];
  slab(fixed, mats.panelDark, [warmer[0] + 0.004, warmer[1] - 0.004], [F + 0.12, top - 0.05], [front + 0.02, front - 0.004]);
  slab(fixed, own.glassDark, [warmer[0] + 0.07, warmer[1] - 0.07], [F + 0.3, F + 0.6], [front - 0.004, front - 0.01]);
  slab(fixed, own.steel, [warmer[0] + 0.12, warmer[1] - 0.12], [F + 0.63, F + 0.645], [front - 0.004, front - 0.03]);
  sign(zone, 0.16, 0.045, drawWarmer, { x: warmer[0] + 0.19, y: top - 0.1, z: front - 0.006, ry: PI, ppm: 900, fog: false });
  for (const dx of [0.36, 0.46]) {
    const knob = cyl(fixed, 0.018, 0.02, 0.025, mats.dark, warmer[0] + dx, top - 0.1, front - 0.016, 10, false);
    knob.rotation.x = PI / 2;
  }
  // The sink let into the worktop and its tap, and what stands on the counter: a board with a
  // meal pouch on it, two mugs.
  const sink = { x: cx0 + 1.5, z: -2.9 };
  slab(fixed, own.basin, [sink.x - 0.2, sink.x + 0.2], [top, top + 0.003], [sink.z - 0.16, sink.z + 0.16]);
  for (const s of [-1, 1]) {
    slab(fixed, own.steel, [sink.x - 0.21, sink.x + 0.21], [top, top + 0.012], [sink.z + s * 0.16, sink.z + s * 0.175]);
    slab(fixed, own.steel, [sink.x + s * 0.2, sink.x + s * 0.215], [top, top + 0.012], [sink.z - 0.16, sink.z + 0.16]);
  }
  cyl(fixed, 0.025, 0.025, 0.004, mats.dark, sink.x, top + 0.004, sink.z, 10, false);
  rail(fixed, [[sink.x, top, zf - 0.07], [sink.x, top + 0.3, zf - 0.07], [sink.x, top + 0.3, zf - 0.21], [sink.x, top + 0.24, zf - 0.24]], 0.012, own.steel);
  slab(fixed, own.steel, [sink.x + 0.01, sink.x + 0.09], [top + 0.16, top + 0.175], [zf - 0.065, zf - 0.085]);
  slab(fixed, mats.wood, [cx0 + 0.75, cx0 + 1.07], [top, top + 0.016], [-2.75, -3.0]);
  soft(fixed, own.steel, 0.13, 0.02, 0.17, 0.008, cx0 + 0.88, top + 0.026, -2.86);
  for (const [x, z] of [[cx1 - 0.22, -2.8], [cx1 - 0.12, -2.86]]) {
    cyl(fixed, 0.038, 0.034, 0.095, own.white, x, top + 0.048, z, 12, false);
    cyl(fixed, 0.03, 0.03, 0.002, mats.dark, x, top + 0.096, z, 10, false);
    slab(fixed, own.white, [x + 0.036, x + 0.058], [top + 0.025, top + 0.075], [z - 0.006, z + 0.006]);
  }

  // The cupboards over the counter, labelled, their underside lit by the warm strip lamp along
  // it, and mugs hung on hooks beneath.
  const up = { x: [-2.45, cx1], y: [3.35, 3.95], z: [zf, -2.95] };
  slab(fixed, own.carcass, up.x, up.y, up.z);
  const third = (up.x[1] - up.x[0]) / 3;
  ['CUPS', 'MEALS', 'SPARES'].forEach((words, k) => {
    const [a, b] = [up.x[0] + k * third, up.x[0] + (k + 1) * third];
    slab(fixed, mats.panel, [a + 0.005, b - 0.005], [up.y[0] + 0.01, up.y[1] - 0.01], [up.z[1], up.z[1] - 0.02]);
    slab(fixed, own.steel, [(a + b) / 2 - 0.08, (a + b) / 2 + 0.08], [up.y[0] + 0.04, up.y[0] + 0.056], [up.z[1] - 0.02, up.z[1] - 0.04]);
    placard(zone, words, 0.2, 0.055, { x: (a + b) / 2, y: up.y[1] - 0.08, z: up.z[1] - 0.022, ry: PI });
  });
  sheet(fixed, own.under, '-y', up.y[0] - 0.002, up.x, [up.z[1], up.z[0]]);
  slab(fixed, own.warm, [up.x[0] + 0.05, up.x[1] - 0.05], [up.y[0] - 0.012, up.y[0]], [up.z[1] + 0.05, up.z[1] + 0.08]);
  for (let k = 0; k < 4; k += 1) {
    const x = -2.2 + k * 0.14;
    rail(fixed, [[x, up.y[0], -2.75], [x, up.y[0] - 0.05, -2.75]], 0.004, own.steel);
    cyl(fixed, 0.036, 0.032, 0.085, k % 2 ? own.white : mats.hatch, x, up.y[0] - 0.1, -2.75, 10, false);
  }

  // The water heater on the bulkhead over the counter's starboard end: a steel tank on two bands,
  // its tap over the worktop, the gauge, the heating lamp (idle), the hot and cold pipes to the
  // ceiling and its plate.
  const tank = { x: -2.78, z: zf - 0.17, y: [2.95, 3.55], r: 0.14 };
  cyl(fixed, tank.r, tank.r, tank.y[1] - tank.y[0], own.steel, tank.x, (tank.y[0] + tank.y[1]) / 2, tank.z, 16, false);
  cyl(fixed, 0.08, tank.r, 0.05, own.steel, tank.x, tank.y[1] + 0.025, tank.z, 16, false);
  cyl(fixed, tank.r, 0.09, 0.04, own.steel, tank.x, tank.y[0] - 0.02, tank.z, 16, false);
  for (const y of [tank.y[0] + 0.06, tank.y[1] - 0.04]) {
    cyl(fixed, tank.r + 0.008, tank.r + 0.008, 0.03, mats.dark, tank.x, y, tank.z, 16, false);
    slab(fixed, mats.dark, [tank.x - 0.03, tank.x + 0.03], [y - 0.015, y + 0.015], [zf, tank.z]);
  }
  rail(fixed, [[tank.x, tank.y[0] - 0.04, tank.z - 0.06], [tank.x, tank.y[0] - 0.08, tank.z - 0.12], [tank.x, top + 0.1, tank.z - 0.12]], 0.011, own.steel);
  slab(fixed, mats.dark, [tank.x - 0.035, tank.x + 0.035], [tank.y[0] - 0.08, tank.y[0] - 0.05], [tank.z - 0.12, tank.z - 0.16]);
  sign(zone, 0.09, 0.09, drawGauge, { x: tank.x, y: 3.27, z: tank.z - tank.r - 0.006, ry: PI, ppm: 900, fog: false });
  own.heaterLamp = box(zone, 0.03, 0.03, 0.012, own.heaterOn, tank.x, 3.15, tank.z - tank.r - 0.004, false);
  placard(zone, 'HOT WATER', 0.15, 0.05, { ground: '#F2C230', x: tank.x, y: 3.41, z: tank.z - tank.r - 0.006, ry: PI });
  for (const [dx, material] of [[-0.06, mats.red], [0.06, mats.hatch]]) rail(fixed, [[tank.x + dx, tank.y[1] + 0.04, tank.z + 0.04], [tank.x + dx, tank.y[1] + 0.12, zf - 0.04], [tank.x + dx, TOP, zf - 0.04]], 0.013, material);

  // The fold-down stool at STOOL: a floor plate, a pedestal with a foot ring, the hinge head, the
  // padded seat folded down and its yellow release tab.
  const [sx, sz] = LAYOUT.stool;
  cyl(fixed, 0.17, 0.18, 0.016, mats.dark, sx, F + 0.008, sz, 16, false);
  cyl(fixed, 0.034, 0.034, 0.56, own.steel, sx, F + 0.29, sz, 10, false);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.011, 6, 18), own.steel);
  ring.rotation.x = PI / 2;
  ring.position.set(sx, F + 0.24, sz);
  fixed.add(ring);
  for (const a of [0, 2.1, 4.2]) rail(fixed, [[sx, F + 0.24, sz], [sx + Math.cos(a) * 0.15, F + 0.24, sz + Math.sin(a) * 0.15]], 0.007, own.steel);
  slab(fixed, mats.dark, [sx - 0.07, sx + 0.07], [F + 0.55, F + 0.6], [sz - 0.05, sz + 0.05]);
  cyl(fixed, 0.2, 0.2, 0.022, mats.dark, sx, F + 0.61, sz, 18, false);
  cyl(fixed, 0.19, 0.2, 0.06, mats.seat, sx, F + 0.65, sz, 18, false);
  slab(fixed, mats.handle, [sx - 0.02, sx + 0.02], [F + 0.565, F + 0.585], [sz + 0.05, sz + 0.11]);
  hitBox(zone, 'trident-stool', 0.5, 0.8, 0.5, sx, F + 0.4, sz);

  // The wall against the airlock: the notice board, a grab rail, the table folded flat on its
  // hinge, the extinguisher.
  sign(zone, 0.6, 0.45, drawNotice, { x: x1 - 0.006, y: 3.18, z: -3.2, ry: -PI / 2, ppm: 420, fog: false });
  grabRail(fixed, mats, [x1 - 0.06, 3.62, -2.85], [x1 - 0.06, 3.62, -4.35], [-0.06, 0, 0]);
  const table = { z: [-3.65, -4.3], y: [2.35, 2.85] };
  slab(fixed, mats.panel, [x1 - 0.035, x1], table.y, table.z);
  for (const y of table.y) slab(fixed, mats.wood, [x1 - 0.04, x1], [y - 0.012, y + 0.012], table.z);
  for (const z of table.z) slab(fixed, mats.wood, [x1 - 0.04, x1], table.y, [z - 0.012, z + 0.012]);
  rail(fixed, [[x1 - 0.02, table.y[0] - 0.01, table.z[0]], [x1 - 0.02, table.y[0] - 0.01, table.z[1]]], 0.012, own.steel);
  for (const z of [table.z[0] - 0.08, table.z[1] + 0.08]) slab(fixed, mats.handle, [x1 - 0.06, x1 - 0.035], [table.y[1] - 0.06, table.y[1] - 0.02], [z - 0.02, z + 0.02]);
  placard(zone, 'TABLE', 0.14, 0.045, { x: x1 - 0.042, y: (table.y[0] + table.y[1]) / 2, z: (table.z[0] + table.z[1]) / 2, ry: -PI / 2 });
  extinguisher(fixed, own, [x1 - 0.08, F + 0.06, -4.48]);
  placard(zone, 'FIRE', 0.12, 0.05, { ground: '#C8322A', ink: '#F2F2EC', x: x1 - 0.006, y: F + 0.72, z: -4.48, ry: -PI / 2 });

  // The aft wall either side of the opening: the drink pouches in their rack over a ledge, the
  // waste flap.
  sign(zone, 0.7, 0.45, drawPouches, { x: -0.75, y: 3.05, z: face + 0.006, ppm: 360, fog: false });
  slab(fixed, mats.panelDark, [-1.11, -0.39], [2.78, 2.8], [face, face + 0.06]);
  slab(fixed, mats.panel, [-2.95, -2.45], [F + 0.08, F + 0.6], [face, face + 0.02]);
  slab(fixed, own.steel, [-2.78, -2.62], [F + 0.52, F + 0.536], [face + 0.02, face + 0.04]);
  placard(zone, 'WASTE', 0.18, 0.05, { x: -2.7, y: F + 0.4, z: face + 0.022 });

  // The ceiling: the lamp's housing and its warm lens over the stool, a vent and a smoke head.
  const [lx, ly, lz] = LAYOUT.lamps.galley[0];
  slab(fixed, mats.panelDark, [lx - 0.32, lx + 0.32], [TOP - 0.05, TOP], [lz - 0.14, lz + 0.14]);
  slab(fixed, own.warm, [lx - 0.29, lx + 0.29], [TOP - 0.056, TOP - 0.05], [lz - 0.11, lz + 0.11]);
  sign(zone, 0.3, 0.22, drawVent, { x: -0.55, y: TOP - 0.004, z: -4.15, rx: PI / 2, ppm: 300, fog: false });
  cyl(fixed, 0.05, 0.055, 0.03, own.white, -2.5, TOP - 0.015, -4.2, 12, false);
  lamp(zone, [lx, ly, lz], LAMPS.warm, { power: 4.5, distance: 5.5, lens: false });
  zone.add(new THREE.HemisphereLight('#FFF1DC', '#8C8276', 0.4));

  merge(fixed, zone);
}

///////////////
// The crew quarters
///////////////

// A booth's folding doors (frame 41): on each jamb a leaf of two padded panels, the inner hung on
// the jamb, the outer hinged to it with its free edge in the head track. Opening, each leaf first
// folds out of the doorway into a pair standing square to the wall, then the pair swings on round
// its jamb to lie flat against the lobby's wall beside the opening, clear of where the feet go.
// `set(o)`: 0 shut, 1 open.
function foldingDoors(zone, own, s, [z0, z1]) {
  const x = s * HINGE;
  const thick = 0.035;
  const wide = (Math.abs(z1 - z0) / 2 - 0.002) / 2;
  const tall = DOOR_HIGH - 0.03;
  const jambs = [{ z: z0, d: Math.sign(z1 - z0) }, { z: z1, d: Math.sign(z0 - z1) }];
  const panel = () => {
    const made = new THREE.Mesh(new THREE.BoxGeometry(wide, tall, thick), own.door);
    zone.add(made);
    return made;
  };
  const panels = jambs.map(() => [panel(), panel()]);
  const put = (mesh, [ax, az], [bx, bz]) => {
    mesh.position.set((ax + bx) / 2, F + 0.015 + tall / 2, (az + bz) / 2);
    mesh.rotation.y = Math.atan2(-(bz - az), bx - ax);
  };
  const set = (o) => {
    const k = Math.min(1, Math.max(0, o));
    const fold = ease(Math.min(1, k * 2));          // the leaf folding up, 0 to 1
    const swing = ease(Math.max(0, k * 2 - 1));     // the folded pair swinging back to the wall, 0 to 1
    const turn = (PI / 2) * (fold + swing * 0.96);  // the inner panel's turn from shut
    jambs.forEach(({ z, d }, i) => {
      // A point `along` the doorway toward its middle and `off` out into the lobby, from the jamb.
      const at = (along, off) => [x - s * off, z + d * along];
      const [c, n] = [Math.cos(turn), Math.sin(turn)];
      const lift = thick * Math.max(Math.sin(fold * PI / 2), swing);  // the outer panel lies on the inner one's face
      const knee = [wide * c, wide * n];
      put(panels[i][0], at(0, 0), at(...knee));
      if (swing > 0) put(panels[i][1], at(knee[0] + n * lift, knee[1] - c * lift), at(n * lift, -c * lift));
      else put(panels[i][1], at(knee[0] + lift, knee[1]), at(2 * wide * c + lift, 0));
    });
  };
  return { panels, set };
}

function quarters(zone, mats, own) {
  const fixed = new THREE.Group();
  zone.add(fixed);
  const [lx0, lx1] = O.x;
  const [lf, la] = O.z;  // the lobby's forward face (the bay's aft bulkhead) and its aft wall
  const H = LAYOUT.aftHatch;

  // The lobby: carpet, padded ceiling and walls, the opening of the bay's aft hatch (its surround is
  // the bay's) and the booths' doorways.
  sheet(fixed, own.carpet, '+y', F, O.x, [la, lf]);
  sheet(fixed, own.padding, '-y', TOP, O.x, [la, lf]);
  wall(fixed, own.padding, '-z', lf, O.x, [F, TOP], [{ a: [H.x - H.half, H.x + H.half], b: [F, F + H.high] }]);
  wall(fixed, own.padding, '+z', la, O.x, [F, TOP]);
  for (const b of LAYOUT.booths) wall(fixed, own.padding, b.s > 0 ? '-x' : '+x', b.s > 0 ? lx1 : lx0, [la, lf], [F, TOP], [{ a: span(...b.door), b: [F, F + DOOR_HIGH] }]);
  for (const x of [lx0, lx1]) slab(fixed, mats.panelDark, [x - 0.012, x + 0.012], [F, F + 0.08], [la, lf]);
  slab(fixed, mats.panelDark, O.x, [F, F + 0.08], [la, la + 0.012]);

  // The lobby's aft wall: three lockers, the jacket on its hook, a grab rail, the lighting panel
  // and its plate, the extinguisher; a warm strip lamp down the ceiling.
  const lw = (lx1 - lx0 - 0.12) / 3;
  ['LINEN', 'O2 MASKS', 'SPARES'].forEach((words, k) => {
    const a = lx0 + 0.06 + k * lw;
    slab(fixed, mats.panel, [a + 0.006, a + lw - 0.006], [3.3, 3.98], [la, la + 0.025]);
    slab(fixed, mats.handle, [a + lw / 2 - 0.03, a + lw / 2 + 0.03], [3.36, 3.39], [la + 0.025, la + 0.04]);
    placard(zone, words, lw * 0.8, 0.055, { x: a + lw / 2, y: 3.88, z: la + 0.027 });
  });
  const coat = { x: -0.33, y: 3.2, z: la + 0.07 };
  rail(fixed, [[coat.x, coat.y + 0.04, la], [coat.x, coat.y + 0.04, coat.z], [coat.x, coat.y + 0.07, coat.z + 0.01]], 0.007, own.steel);
  rail(fixed, [[coat.x - 0.07, coat.y - 0.06, coat.z], [coat.x, coat.y + 0.03, coat.z], [coat.x + 0.07, coat.y - 0.06, coat.z]], 0.005, own.webbing);
  soft(fixed, own.jacket, 0.38, 0.6, 0.08, 0.03, coat.x, coat.y - 0.36, coat.z, { seg: 4, crease: 0.01, seed: 3 });
  slab(fixed, own.jacket, [coat.x - 0.09, coat.x + 0.09], [coat.y - 0.1, coat.y - 0.04], [coat.z - 0.03, coat.z + 0.045]);
  slab(fixed, own.cloth, [coat.x - 0.004, coat.x + 0.004], [coat.y - 0.64, coat.y - 0.08], [coat.z + 0.05, coat.z + 0.054]);
  for (const s of [-1, 1]) {
    const sleeve = cyl(fixed, 0.045, 0.05, 0.5, own.jacket, coat.x + s * 0.2, coat.y - 0.36, coat.z + 0.01, 8, false);
    sleeve.rotation.z = s * 0.12;
  }
  grabRail(fixed, mats, [0.06, F + 1.0, la + 0.07], [lx1 - 0.1, F + 1.0, la + 0.07], [0, 0, 0.07]);
  sign(zone, 0.24, 0.2, (pen, w, h) => switches(pen, w, h, { seed: 41, title: 'QTRS' }), { x: 0.4, y: 3.05, z: la + 0.006, ppm: 500, fog: false });
  placard(zone, 'CREW QUARTERS', 0.3, 0.06, { x: 0.4, y: 3.21, z: la + 0.006 });
  extinguisher(fixed, own, [0.45, F + 0.06, la + 0.08]);
  slab(fixed, mats.panelDark, [-0.06, 0.06], [TOP - 0.03, TOP], [la + 0.2, lf - 0.2]);
  slab(fixed, own.warm, [-0.04, 0.04], [TOP - 0.036, TOP - 0.03], [la + 0.22, lf - 0.22]);

  // Each booth.
  own.booths = [];
  LAYOUT.booths.forEach((b, i) => {
    const s = b.s;
    const X = (v) => s * v;  // a distance out from the middle, on this booth's side
    const [inner, outer] = [X(0.8), X(3.0)];
    const [bf, ba] = b.z;                                // the booth's forward and aft walls
    const facing = s > 0 ? ['+x', '-x'] : ['-x', '+x'];  // the inner wall's face, the outer wall's
    const door = span(...b.door);

    // The shell, quilted all round: the doorway in the inner wall, the window in the outer.
    sheet(fixed, own.carpet, '+y', F, b.x, [ba, bf]);
    sheet(fixed, own.quilt, '-y', TOP, b.x, [ba, bf]);
    wall(fixed, own.quilt, facing[0], inner, [ba, bf], [F, TOP], [{ a: door, b: [F, F + DOOR_HIGH] }]);
    const [wz, wy] = BOOTH_PORT;
    wall(fixed, own.quilt, facing[1], outer, [ba, bf], [F, TOP], [{ a: [wz - PORTS.w / 2, wz + PORTS.w / 2], b: [wy - PORTS.h / 2, wy + PORTS.h / 2] }]);
    wall(fixed, own.quilt, '-z', bf, b.x, [F, TOP]);
    wall(fixed, own.quilt, '+z', ba, b.x, [F, TOP]);
    const pane = flankWindow(zone, fixed, mats, outer, -s, BOOTH_PORT, `trident-booth-window-${sideName(b)}`);

    // The doorway: a white lining between the lobby's wall and the booth's, a threshold strip, the
    // name plate over it on the lobby's side, and the folding doors.
    const lining = span(X(0.725), X(0.825));
    for (const [a, c] of [[door[0] - 0.035, door[0]], [door[1], door[1] + 0.035]]) slab(fixed, own.trim, lining, [F, F + DOOR_HIGH + 0.035], [a, c]);
    slab(fixed, own.trim, lining, [F + DOOR_HIGH, F + DOOR_HIGH + 0.035], [door[0] - 0.035, door[1] + 0.035]);
    slab(fixed, mats.track, lining, [F, F + 0.008], door);
    sign(zone, 0.5, 0.16, namePlate(b.name), { x: X(0.745), y: F + DOOR_HIGH + 0.15, z: (door[0] + door[1]) / 2, ry: -s * PI / 2, ppm: 600, fog: false });
    const doors = foldingDoors(zone, own, s, b.door);
    doors.set(STATE.booths[i] ? 1 : 0);
    hitBox(zone, `trident-booth-${sideName(b)}`, 0.2, 1.8, door[1] - door[0], X(0.76), F + 1.0, (door[0] + door[1]) / 2);

    // The bunk along the aft wall: its base with two drawers, the mattress and its padded lee
    // rail, the green sleeping bag with its hood and two restraint straps, the pillow at the
    // outboard end where the head lies.
    const bz = [ba, K.z[0] - 0.02];
    slab(fixed, own.base, span(X(0.81), X(2.99)), [F, F + 0.42], bz);
    for (const [a, c] of [[1.05, 1.85], [2.0, 2.8]]) {
      slab(fixed, mats.panelDark, span(X(a - 0.012), X(c + 0.012)), [F + 0.068, F + 0.372], [bz[1], bz[1] + 0.006]);
      slab(fixed, own.trim, span(X(a), X(c)), [F + 0.08, F + 0.36], [bz[1], bz[1] + 0.018]);
      slab(fixed, own.webbing, span(X((a + c) / 2 - 0.06), X((a + c) / 2 + 0.06)), [F + 0.3, F + 0.33], [bz[1] + 0.018, bz[1] + 0.03]);
    }
    slab(fixed, own.mattress, span(X(0.83), X(2.97)), [F + 0.42, F + 0.55], [ba + 0.01, bz[1] - 0.01]);
    slab(fixed, own.mattress, span(X(0.86), X(2.94)), [F + 0.5, F + 0.66], [bz[1] - 0.005, bz[1] + 0.035]);
    const bag = soft(fixed, own.bag, 1.55, 0.13, 0.42, 0.065, X((0.9 + 2.45) / 2), F + 0.62, -10.24, { seg: 12, crease: 0.04, seed: i + 1 });  // lofted and rumpled, not a slab
    bag.rotation.y = s > 0 ? 0 : PI;
    const flap = soft(fixed, own.bag, 0.34, 0.05, 0.4, 0.03, X(2.22), F + 0.7, -10.25, { seg: 4, crease: 0.02, seed: i + 7 });  // its top turned back at the open mouth
    flap.rotation.z = s * 0.18;
    // Lived in: two pouches clipped to the aft wall over the bunk, and a jacket hung by its collar on a strap.
    soft(fixed, own.webbing, 0.22, 0.16, 0.07, 0.025, X(2.25), F + 0.98, ba + 0.045, { seg: 2 });
    soft(fixed, own.lining, 0.18, 0.13, 0.06, 0.02, X(1.98), F + 1.0, ba + 0.04, { seg: 2 });
    const jacket = soft(fixed, mats.panelDark, 0.42, 0.5, 0.06, 0.03, X(0.98), F + 1.05, ba + 0.05, { seg: 4, crease: 0.02, seed: i + 11 });
    jacket.rotation.z = s * 0.05;
    slab(fixed, own.webbing, span(X(0.96), X(1.0)), [F + 1.28, F + 1.42], [ba, ba + 0.012]);
    soft(fixed, own.lining, 0.12, 0.1, 0.44, 0.03, X(2.42), F + 0.61, -10.24, { seg: 3 });
    for (const a of [1.25, 2.05]) {
      strap(fixed, own.webbing, [[X(a), F + 0.5, -10.47], [X(a), F + 0.66, -10.41], [X(a), F + 0.69, -10.24], [X(a), F + 0.66, -10.07], [X(a), F + 0.5, -10.01]], 0.045, 0.006, 'x');
      slab(fixed, own.steel, span(X(a - 0.032), X(a + 0.032)), [F + 0.69, F + 0.705], [-10.27, -10.21]);
    }
    soft(fixed, own.white, 0.27, 0.07, 0.4, 0.025, X(2.82), F + 0.6, -10.25, { seg: 4 });
    hitBox(zone, `trident-bunk-${sideName(b)}`, 1.2, 0.6, 0.6, X(2.2), K.top, (K.z[0] + K.z[1]) / 2);

    // The aft wall over the bunk (frame 40): the laptop open on its bracket, the blue stowage bag
    // and the white one held by a cargo strap, a dark wash kit, tie-down cords crossed over the
    // quilting.
    const wallZ = ba;
    const lap = { x: X(1.55), y: 3.06, z: [wallZ + 0.06, wallZ + 0.29] };
    slab(fixed, mats.dark, span(X(1.5), X(1.6)), [lap.y - 0.14, lap.y - 0.01], [wallZ, wallZ + 0.012]);
    for (const dx of [-0.12, 0.12]) slab(fixed, own.shade, span(X(1.55 + dx - 0.01), X(1.55 + dx + 0.01)), [lap.y - 0.03, lap.y - 0.01], [wallZ, lap.z[1] - 0.02]);
    slab(fixed, own.laptop, span(X(1.38), X(1.72)), [lap.y - 0.01, lap.y + 0.006], lap.z);
    sign(zone, 0.32, 0.2, drawKeys, { x: lap.x, y: lap.y + 0.0065, z: (lap.z[0] + lap.z[1]) / 2, rx: -PI / 2, ppm: 600, fog: false });
    const lid = new THREE.Group();
    lid.position.set(lap.x, lap.y + 0.006, lap.z[0] + 0.005);
    lid.rotation.x = -0.2;
    fixed.add(lid);
    box(lid, 0.34, 0.23, 0.01, own.laptop, 0, 0.115, 0, false);
    const lines = s > 0 ? ['SWATH 14/22', 'DEPTH 412 M', 'GAIN 0.8'] : ['FUEL 82 PCT', 'ORBIT 3 OF 5', 'NEXT BURN T-41'];
    sign(lid, 0.31, 0.2, laptopScreen(i + 2, s > 0 ? 'SURVEY LINES' : 'FLIGHT PLAN', lines), { x: 0, y: 0.115, z: 0.0055, ppm: 900, fog: false });
    soft(fixed, own.navy, 0.42, 0.24, 0.15, 0.04, X(1.08), 3.8, wallZ + 0.08, { seed: i + 4 });
    sign(zone, 0.1, 0.05, (pen, w, h) => {
      pen.fillStyle = '#F2F2EC';
      pen.fillRect(0, 0, w, h);
      letter(pen, s > 0 ? 'SURV-2' : 'PLT-1', w * 0.08, h * 0.52, w * 0.84, h * 0.7);
    }, { x: X(1.08), y: 3.74, z: wallZ + 0.185, ppm: 600, fog: false });
    soft(fixed, own.cloth, 0.4, 0.28, 0.14, 0.05, X(2.0), 3.78, wallZ + 0.075, { seed: i + 7 });
    strap(fixed, own.webbing, [[X(0.84), 3.78, wallZ + 0.008], [X(0.9), 3.78, wallZ + 0.17], [X(1.3), 3.78, wallZ + 0.2], [X(1.8), 3.78, wallZ + 0.19], [X(2.22), 3.78, wallZ + 0.16], [X(2.3), 3.78, wallZ + 0.008]], 0.04, 0.006, 'y');
    slab(fixed, own.steel, span(X(1.52), X(1.6)), [3.75, 3.81], [wallZ + 0.198, wallZ + 0.212]);
    for (const a of [0.84, 2.3]) slab(fixed, own.steel, span(X(a - 0.02), X(a + 0.02)), [3.74, 3.82], [wallZ, wallZ + 0.014]);
    soft(fixed, own.pouch, 0.2, 0.12, 0.08, 0.025, X(2.78), 3.62, wallZ + 0.045, { seed: i + 9 });
    for (const [a, c] of [[[1.95, 2.62], [2.9, 3.42]], [[1.95, 3.42], [2.9, 2.62]]]) {
      rail(fixed, [[X(a[0]), a[1], wallZ + 0.012], [X(c[0]), c[1], wallZ + 0.012]], 0.004, own.webbing);
      for (const [u, v] of [a, c]) slab(fixed, own.steel, span(X(u - 0.015), X(u + 0.015)), [v - 0.015, v + 0.015], [wallZ, wallZ + 0.02]);
    }

    // The inner wall over the bunk: cards taped to the quilting and the lamp's switch with its
    // green tell-tale. The outer wall ahead of the window: a net pouch of odds and ends.
    const toInner = facing[0] === '+x' ? PI / 2 : -PI / 2;
    sign(zone, 0.42, 0.34, drawCards(i + 1), { x: inner + s * 0.006, y: 3.35, z: -10.22, ry: toInner, ppm: 420, fog: false });
    sign(zone, 0.07, 0.1, drawSwitch, { x: inner + s * 0.006, y: 2.86, z: -10.02, ry: toInner, ppm: 600, fog: false });
    box(zone, 0.008, 0.012, 0.012, own.tell, inner + s * 0.008, 2.94, -10.02, false);
    sign(zone, 0.36, 0.42, drawNet(i + 3), { x: outer - s * 0.006, y: 2.78, z: -9.42, ry: -toInner, ppm: 360, fog: false });

    // The forward wall: a tall garment bag on a strap, a mirror, a grab rail.
    soft(fixed, own.cloth, 0.38, 1.3, 0.08, 0.035, X(2.62), 3.0, bf - 0.045, { seed: i + 11 });
    slab(fixed, own.webbing, span(X(2.43), X(2.81)), [3.3, 3.34], [bf - 0.105, bf - 0.111]);
    rail(fixed, [[X(2.62), 3.65, bf - 0.045], [X(2.62), 3.72, bf - 0.01]], 0.006, own.steel);
    sign(zone, 0.28, 0.36, drawMirror, { x: X(1.55), y: 3.4, z: bf - 0.006, ry: PI, ppm: 300, fog: false });
    grabRail(fixed, mats, [X(1.1), 2.95, bf - 0.07], [X(2.15), 2.95, bf - 0.07], [0, 0, -0.07]);

    // The reading lamp on its gooseneck from the ceiling, its warm lens lit; the booth's point
    // light is the lamp's (plan.js LAYOUT.lamps.bunks). A vent beside it.
    const [ax, ay, az] = LAYOUT.lamps.bunks[i];
    slab(fixed, mats.panelDark, [ax - 0.05, ax + 0.05], [TOP - 0.012, TOP], [az - 0.17, az - 0.07]);
    rail(fixed, [[ax, TOP, az - 0.12], [ax, TOP - 0.13, az - 0.1], [ax, ay + 0.1, az - 0.04], [ax, ay + 0.045, az]], 0.007, mats.dark);
    const shade = cyl(fixed, 0.03, 0.05, 0.08, own.shade, ax, ay + 0.01, az, 12, false);
    shade.rotation.x = 0.35;
    const lens = cyl(zone, 0.042, 0.042, 0.004, own.warm, ax, ay - 0.03, az + 0.012, 12, false);
    lens.rotation.x = 0.35;
    glow(zone, LAMPS.warm, 0.22, ax, ay - 0.05, az + 0.02, 0.5);
    lamp(zone, [ax, ay, az], READING, { power: 3.2, distance: 4.5, lens: false });
    sign(zone, 0.26, 0.2, drawVent, { x: X(2.55), y: TOP - 0.004, z: -9.5, rx: PI / 2, ppm: 300, fog: false });

    own.booths.push({ pane, doors });
  });
  zone.add(new THREE.HemisphereLight('#FFF1DC', '#8C8276', 0.42));

  merge(fixed, zone);
}

///////////////
// The piece
///////////////

export function build({ zones }) {
  const mats = surfaces();
  const own = { ...materials() };
  galley(zones.galley, mats, own);
  quarters(zones.bunks, mats, own);
  return { heaterLamp: own.heaterLamp, galleyWindow: own.window, booths: own.booths };
}

export const controls = [
  { id: 'trident-stool', part: 'trident-stool', kind: 'seat', act: 'sit', label: 'Galley stool: sit', seat: { eye: STOOL.eye, look: STOOL.look, stand: STOOL.stand } },
  ...LAYOUT.booths.flatMap((b, i) => [
    { id: `trident-bunk-${sideName(b)}`, part: `trident-bunk-${sideName(b)}`, kind: 'seat', act: 'sit', label: `${b.name} bunk: lie down`, seat: { eye: BUNKS[i].eye, look: BUNKS[i].look, stand: BUNKS[i].stand } },
    {
      id: `trident-booth-${sideName(b)}`,
      part: `trident-booth-${sideName(b)}`,
      kind: 'door',
      label: `${b.name} booth: open or shut`,
      tip: () => `${b.name} booth: ${STATE.booths[i] ? 'shut' : 'open'} the doors`,
      seconds: 1.1,
      // A click shuts the open doors, the next opens them; the doorway has no floor once they are
      // shut, and has it back once they are open.
      move: (p, own, state) => {
        const open = !state.on;
        if (p >= 1) STATE.booths[i] = open;
        own?.booths?.[i]?.doors.set(open ? p : 1 - p);
      },
    },
  ]),
];

// The water heater's lamp is lit while it heats: six seconds in every ten.
export function idle(t, own) {
  if (!own?.heaterLamp || !made) return;
  own.heaterLamp.material = t % 10 < 6 ? made.heaterOn : made.heaterOff;
}

export function cockpit() {
  return {};
}
